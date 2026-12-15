package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Component
class PortfolioStore implements ApplicationRunner {
    record Site(UUID siteId, URI siteUrl, boolean linked) {}
    record Entry(Portfolio portfolio, String creatorId, String creatorLogin, String stage,
                 boolean moderated, boolean blocked, Instant expiresAt) {}

    private static final String VISIBLE = """
        FROM gallery_sites s LEFT JOIN gallery_users u ON u.id = s.user_id
        WHERE s.stage = 'PUBLIC' AND (u.blocked IS NULL OR u.blocked = FALSE)
        """;
    private static final Duration DRAFT_LIFETIME = Duration.ofDays(1);
    private static final Duration TRASH_LIFETIME = Duration.ofDays(7);

    private final JdbcTemplate db;
    private final ObjectMapper json;
    private final URI websiteOrigin;
    private final Path legacy;
    private final int dailyLinkLimit;

    PortfolioStore(JdbcTemplate db, ObjectMapper json, @Value("${gallery.root}") String root,
                   @Value("${gallery.website-origin}") URI websiteOrigin,
                   @Value("${gallery.import-legacy}") boolean importLegacy,
                   @Value("${gallery.daily-link-limit:0}") int dailyLinkLimit) {
        this.db = db;
        this.json = json;
        this.websiteOrigin = websiteOrigin;
        this.legacy = importLegacy ? Path.of(root) : null;
        this.dailyLinkLimit = dailyLinkLimit;
    }

    @Override
    @Transactional(rollbackFor = IOException.class)
    public void run(ApplicationArguments args) throws IOException {
        if (legacy == null || !Files.isDirectory(legacy)) return;
        try (var paths = Files.list(legacy)) {
            for (Path path : paths.filter(file -> file.getFileName().toString().endsWith(".json")).toList()) {
                Portfolio saved = json.readValue(path.toFile(), Portfolio.class);
                // An import marker keeps a restored backup from republishing a purged site.
                if (db.queryForObject("SELECT COUNT(*) FROM gallery_imports WHERE site_id = ?",
                        Integer.class, saved.siteId()) != 0) continue;
                db.update("INSERT INTO gallery_imports(site_id) VALUES (?)", saved.siteId());
                db.update("""
                    INSERT INTO gallery_sites(site_id, site_url, linked, stage, slug, payload, created_at, published_at)
                    VALUES (?, ?, ?, 'PUBLIC', ?, ?, ?, ?)
                    """, saved.siteId(), saved.siteUrl().toASCIIString(), saved.linked(), saved.slug(),
                    json.writeValueAsString(saved), saved.publishedAt().toEpochMilli(), saved.publishedAt().toEpochMilli());
            }
        }
    }

    private URI folder(UUID id) {
        return websiteOrigin.resolve("/sites/" + id + "/");
    }

    private Portfolio read(ResultSet row, int index) throws SQLException {
        Portfolio saved = json.readValue(row.getString("payload"), Portfolio.class);
        if (saved.linked() || folder(saved.siteId()).equals(saved.siteUrl())) return saved;
        return new Portfolio(saved.slug(), saved.siteId(), saved.title(), saved.description(), saved.tags(),
            saved.socialLinks(), saved.repositoryUrl(), saved.originalUrl(), saved.prompt(), folder(saved.siteId()),
            saved.publishedAt(), false);
    }

    List<Portfolio> list() {
        return db.query("SELECT s.payload " + VISIBLE + " ORDER BY s.published_at DESC, s.slug", this::read);
    }

    Portfolio detail(String slug) {
        return db.query("SELECT s.payload " + VISIBLE + " AND s.slug = ?", this::read, slug)
            .stream().findFirst().orElseThrow(PortfolioStore::missing);
    }

    boolean isCreator(Accounts.User actor, UUID id) {
        return db.queryForObject("SELECT COUNT(*) FROM gallery_sites WHERE site_id = ? AND user_id = ?",
            Integer.class, id, actor.id()) == 1;
    }

    @Transactional
    void register(Accounts.User actor, Site site) {
        Instant now = Instant.now();
        if (site.linked() && dailyLinkLimit > 0) {
            // Serialize the quota check across instances. Prepared drafts also consume rendering resources.
            if (Boolean.TRUE.equals(db.queryForObject("SELECT blocked FROM gallery_users WHERE id = ? FOR UPDATE",
                    Boolean.class, actor.id()))) throw Accounts.forbidden();
            int count = db.queryForObject("""
                SELECT COUNT(*) FROM gallery_sites WHERE user_id = ? AND linked = TRUE AND created_at > ?
                """, Integer.class, actor.id(), now.minus(Duration.ofDays(1)).toEpochMilli());
            if (count >= dailyLinkLimit) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        }
        db.update("""
            INSERT INTO gallery_sites (site_id, site_url, linked, user_id, stage, created_at, expires_at)
            VALUES (?, ?, ?, ?, 'DRAFT', ?, ?)
            """, site.siteId(), site.siteUrl().toASCIIString(), site.linked(), actor.id(), now.toEpochMilli(),
            now.plus(DRAFT_LIFETIME).toEpochMilli());
    }

    private Site site(ResultSet row, int index) throws SQLException {
        UUID id = row.getObject("site_id", UUID.class);
        boolean linked = row.getBoolean("linked");
        return new Site(id, linked ? URI.create(row.getString("site_url")) : folder(id), linked);
    }

    Site visible(UUID id, Accounts.User actor) {
        return db.query("""
            SELECT s.* FROM gallery_sites s LEFT JOIN gallery_users u ON u.id = s.user_id
            WHERE s.site_id = ? AND (u.blocked IS NULL OR u.blocked = FALSE)
            AND (s.stage = 'PUBLIC' OR (s.stage = 'DRAFT' AND s.user_id = ? AND s.expires_at > ?))
            """, this::site, id, actor == null ? "" : actor.id(), System.currentTimeMillis())
            .stream().findFirst().orElseThrow(PortfolioStore::missing);
    }

    @Transactional
    Portfolio publish(Accounts.User actor, PortfolioDraft draft) {
        record Source(Site site, Portfolio existing) {}
        Source source = db.query("""
            SELECT * FROM gallery_sites WHERE site_id = ? AND user_id = ?
            AND (stage = 'PUBLIC' OR (stage = 'DRAFT' AND expires_at > ?)) FOR UPDATE
            """, (row, index) -> new Source(site(row, index), "PUBLIC".equals(row.getString("stage")) ? read(row, index) : null),
            draft.siteId(), actor.id(), System.currentTimeMillis()).stream().findFirst().orElseThrow(PortfolioStore::missing);
        if (source.existing() != null) return source.existing();
        String prefix = Normalizer.normalize(draft.title(), Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        String slug = (prefix.isEmpty() ? "portfolio" : prefix) + "-" + draft.siteId();
        Portfolio entry = entry(slug, draft, source.site(), Instant.ofEpochMilli(System.currentTimeMillis()));
        db.update("""
            UPDATE gallery_sites SET stage = 'PUBLIC', slug = ?, payload = ?, published_at = ?, expires_at = NULL
            WHERE site_id = ?
            """, slug, json.writeValueAsString(entry), entry.publishedAt().toEpochMilli(), draft.siteId());
        return entry;
    }

    private Portfolio entry(String slug, PortfolioDraft draft, Site site, Instant publishedAt) {
        return new Portfolio(slug, site.siteId(), draft.title(), draft.description(), draft.tags(), draft.socialLinks(),
            draft.repositoryUrl(), site.linked() ? site.siteUrl().toASCIIString() : draft.originalUrl(), draft.prompt(),
            site.siteUrl(), publishedAt, site.linked());
    }

    private Entry managed(ResultSet row, int index) throws SQLException {
        Long expiry = row.getObject("expires_at", Long.class);
        return new Entry(read(row, index), row.getString("user_id"), row.getString("login"), row.getString("stage"),
            row.getBoolean("moderated"), row.getBoolean("blocked"), expiry == null ? null : Instant.ofEpochMilli(expiry));
    }

    List<Entry> manage(Accounts.User actor) {
        return db.query("""
            SELECT s.*, u.login, u.blocked FROM gallery_sites s LEFT JOIN gallery_users u ON u.id = s.user_id
            WHERE (s.user_id = ? OR ? = TRUE) AND (s.stage IN ('PUBLIC', 'HIDDEN')
            OR (s.stage = 'TRASH' AND s.expires_at > ?)) ORDER BY s.published_at DESC
            """, this::managed, actor.id(), actor.owner(), System.currentTimeMillis());
    }

    private Entry lock(Accounts.User actor, String slug) {
        Entry entry = db.query("""
            SELECT s.*, NULL AS login, FALSE AS blocked FROM gallery_sites s
            WHERE s.slug = ? AND (s.user_id = ? OR ? = TRUE)
            AND (s.stage IN ('PUBLIC', 'HIDDEN') OR (s.stage = 'TRASH' AND s.expires_at > ?)) FOR UPDATE
            """, this::managed, slug, actor.id(), actor.owner(), System.currentTimeMillis())
            .stream().findFirst().orElseThrow(PortfolioStore::missing);
        if (entry.moderated() && !actor.owner()) throw Accounts.forbidden();
        return entry;
    }

    @Transactional
    Portfolio update(Accounts.User actor, String slug, PortfolioDraft draft) {
        Entry current = lock(actor, slug);
        Portfolio saved = current.portfolio();
        if (!draft.siteId().equals(saved.siteId()) || current.stage().equals("TRASH")) throw conflict();
        var updated = entry(slug, draft, new Site(saved.siteId(), saved.siteUrl(), saved.linked()), saved.publishedAt());
        db.update("UPDATE gallery_sites SET payload = ? WHERE slug = ?", json.writeValueAsString(updated), slug);
        return updated;
    }

    @Transactional
    void change(Accounts.User actor, String slug, String action) {
        Entry entry = lock(actor, slug);
        String stage = entry.stage();
        boolean moderated = entry.moderated();
        Long expiry = null;
        switch (action) {
            case "hide", "show" -> {
                actor.requireOwner();
                if (stage.equals("TRASH")) throw conflict();
                moderated = action.equals("hide");
                stage = moderated ? "HIDDEN" : "PUBLIC";
            }
            case "delete" -> {
                if (stage.equals("TRASH")) throw conflict();
                moderated = moderated || !actor.id().equals(entry.creatorId());
                stage = "TRASH";
                expiry = Instant.now().plus(TRASH_LIFETIME).toEpochMilli();
            }
            case "restore" -> {
                if (!stage.equals("TRASH")) throw conflict();
                stage = moderated ? "HIDDEN" : "PUBLIC";
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown action.");
        }
        db.update("UPDATE gallery_sites SET stage = ?, moderated = ?, expires_at = ? WHERE slug = ?",
            stage, moderated, expiry, slug);
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Portfolio not found.");
    }

    private static ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "This action is not available for the current state.");
    }
}
