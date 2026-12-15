package ch.portfoliogalerie.portfolio;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
class Accounts {
    record User(String id, String login, boolean owner) {
        void requireOwner() {
            if (!owner) throw forbidden();
        }
    }
    record Member(String id, String login, boolean owner, boolean blocked) {}

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Duration LIFETIME = Duration.ofDays(7);
    private final JdbcTemplate db;
    private final Set<String> ownerIds;
    private final URI origin;
    private final boolean demo;
    private final boolean local;

    Accounts(JdbcTemplate db, @Value("${gallery.owner-ids}") String owners,
             @Value("${gallery.public-origin}") URI origin, @Value("${gallery.auth-mode}") String mode,
             @Value("${VERCEL:}") String vercel) {
        this.db = db;
        this.origin = origin;
        local = "http".equals(origin.getScheme()) && List.of("localhost", "127.0.0.1").contains(origin.getHost());
        demo = "demo".equals(mode);
        if (!Set.of("github", "demo").contains(mode) || (demo && (!local || !vercel.isBlank()))
                || (!local && !"https".equals(origin.getScheme())) || (!vercel.isBlank() && local)
                || origin.getHost() == null || !origin.getPath().isEmpty() || origin.getQuery() != null
                || origin.getUserInfo() != null || origin.getFragment() != null) {
            throw new IllegalArgumentException("Use an HTTPS gallery origin without a path. Demo accounts are loopback-only.");
        }
        ownerIds = demo ? Set.of("demo-owner") : Arrays.stream(owners.split(",")).map(String::strip)
            .filter(id -> !id.isEmpty()).collect(Collectors.toUnmodifiableSet());
        if (!demo && ownerIds.stream().anyMatch(id -> !id.matches("[1-9][0-9]{0,19}"))) {
            throw new IllegalArgumentException("Owner IDs must be numeric GitHub IDs.");
        }
    }

    boolean demo() { return demo; }
    URI origin() { return origin; }

    static String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return encode(bytes);
    }

    static String digest(String token) {
        try {
            return encode(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String cookieName(String purpose) {
        return (local ? "gallery_" + origin.getPort() + "_" : "__Host-gallery_") + purpose;
    }

    ResponseCookie cookie(String purpose, String token, Duration lifetime) {
        return ResponseCookie.from(cookieName(purpose), token).path(local ? "/api" : "/").httpOnly(true)
            .secure(!local).sameSite("Lax").maxAge(lifetime).build();
    }

    String readCookie(HttpServletRequest request, String purpose) {
        if (request.getCookies() == null) return "";
        for (Cookie cookie : request.getCookies()) {
            if (cookie.getName().equals(cookieName(purpose))) return cookie.getValue();
        }
        return "";
    }

    void checkAction(HttpServletRequest request) {
        String from = request.getHeader("Origin");
        boolean accepted = origin.toString().equals(from) || (local && ("http://localhost:" + origin.getPort()).equals(from))
            || (local && ("http://127.0.0.1:" + origin.getPort()).equals(from));
        if (!accepted || !"1".equals(request.getHeader("X-Gallery-Action"))) throw forbidden();
    }

    User current(HttpServletRequest request) {
        String token = readCookie(request, "session");
        if (token.isEmpty()) return null;
        return db.query("""
            SELECT u.id, u.login FROM gallery_sessions s JOIN gallery_users u ON u.id = s.user_id
            WHERE s.digest = ? AND s.expires_at > ? AND u.blocked = FALSE
            """, (row, index) -> {
                String id = row.getString(1);
                return new User(id, row.getString(2), ownerIds.contains(id));
            }, digest(token), System.currentTimeMillis()).stream()
            .filter(user -> demo == user.id().startsWith("demo-")).findFirst().orElse(null);
    }

    User require(HttpServletRequest request) {
        User user = current(request);
        if (user == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in first.");
        return user;
    }

    User mutation(HttpServletRequest request) {
        checkAction(request);
        return require(request);
    }

    @Transactional
    ResponseCookie signIn(HttpServletRequest request, String id, String login) {
        if (demo != id.startsWith("demo-")) throw forbidden();
        if (db.update("UPDATE gallery_users SET login = ? WHERE id = ?", login, id) == 0) {
            db.update("INSERT INTO gallery_users(id, login) VALUES(?, ?)", id, login);
        }
        if (Boolean.TRUE.equals(db.queryForObject("SELECT blocked FROM gallery_users WHERE id = ? FOR UPDATE", Boolean.class, id))) {
            throw forbidden();
        }
        logout(request);
        String token = randomToken();
        db.update("INSERT INTO gallery_sessions(digest, user_id, expires_at) VALUES (?, ?, ?)",
            digest(token), id, Instant.now().plus(LIFETIME).toEpochMilli());
        return cookie("session", token, LIFETIME);
    }

    ResponseCookie logout(HttpServletRequest request) {
        String old = readCookie(request, "session");
        if (!old.isEmpty()) db.update("DELETE FROM gallery_sessions WHERE digest = ?", digest(old));
        return cookie("session", "", Duration.ZERO);
    }

    List<Member> members(User actor) {
        actor.requireOwner();
        return db.query("SELECT id, login, blocked FROM gallery_users ORDER BY login", (row, index) ->
            new Member(row.getString(1), row.getString(2), ownerIds.contains(row.getString(1)), row.getBoolean(3)));
    }

    @Transactional
    void block(User actor, String id, boolean blocked) {
        actor.requireOwner();
        if (ownerIds.contains(id)) throw forbidden();
        if (db.update("UPDATE gallery_users SET blocked = ? WHERE id = ?", blocked, id) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (blocked) db.update("DELETE FROM gallery_sessions WHERE user_id = ?", id);
    }

    static ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied.");
    }
}
