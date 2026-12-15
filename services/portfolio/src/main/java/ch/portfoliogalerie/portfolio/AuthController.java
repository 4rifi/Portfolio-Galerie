package ch.portfoliogalerie.portfolio;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    record Session(Accounts.User user, String mode, boolean foldersEnabled) {}
    record DemoChoice(String account) {}

    private final Accounts accounts;
    private final GitHubLogin github;
    private final boolean folders;
    private static final Map<String, String> DEMO_USERS = Map.of(
        "owner", "Demo Owner", "creator", "Demo Creator", "visitor", "Demo Designer");

    AuthController(Accounts accounts, GitHubLogin github, @Value("${gallery.folders-enabled}") boolean folders) {
        this.accounts = accounts;
        this.github = github;
        this.folders = folders;
    }

    @GetMapping("/session")
    Session session(HttpServletRequest request) {
        String mode = accounts.demo() ? "demo" : github.configured() ? "github" : "disabled";
        return new Session(accounts.current(request), mode, folders);
    }

    @PostMapping("/demo")
    ResponseEntity<Void> demo(HttpServletRequest request, @RequestBody DemoChoice choice) {
        if (!accounts.demo()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        accounts.checkAction(request);
        if (choice.account() == null || !DEMO_USERS.containsKey(choice.account())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var cookie = accounts.signIn(request, "demo-" + choice.account(), DEMO_USERS.get(choice.account()));
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie.toString()).build();
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request) {
        accounts.checkAction(request);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, accounts.logout(request).toString()).build();
    }

    @GetMapping("/github")
    ResponseEntity<Void> start(@RequestParam(defaultValue = "/galerie") String next) {
        requireGitHub();
        String state = Accounts.randomToken();
        String verifier = Accounts.randomToken();
        String target = List.of("/hochladen", "/admin", "/galerie").contains(next) ? next.substring(1) : "galerie";
        var cookie = accounts.cookie("oauth", state + "." + verifier + "." + target, Duration.ofMinutes(10));
        return ResponseEntity.status(HttpStatus.FOUND).location(github.start(state, verifier))
            .header(HttpHeaders.SET_COOKIE, cookie.toString()).build();
    }

    @GetMapping("/github/callback")
    ResponseEntity<Void> callback(@RequestParam(defaultValue = "") String state, @RequestParam(defaultValue = "") String code,
                                  HttpServletRequest request, HttpServletResponse response) {
        requireGitHub();
        String[] flow = accounts.readCookie(request, "oauth").split("\\.");
        response.addHeader(HttpHeaders.SET_COOKIE, accounts.cookie("oauth", "", Duration.ZERO).toString());
        if (flow.length != 3 || !state.matches("[a-zA-Z0-9_-]{43}") || !state.equals(flow[0]) || code.isBlank()
                || !List.of("hochladen", "galerie", "admin").contains(flow[2])) return redirect("/admin?login=failed");
        try {
            var identity = github.redeem(code, flow[1]);
            var session = accounts.signIn(request, identity.id(), identity.login());
            response.addHeader(HttpHeaders.SET_COOKIE, session.toString());
            return redirect("/" + flow[2]);
        } catch (ResponseStatusException denied) {
            return redirect("/admin?login=blocked");
        } catch (IOException exception) {
            return redirect("/admin?login=failed");
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return redirect("/admin?login=failed");
        }
    }

    private void requireGitHub() {
        if (accounts.demo() || !github.configured()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private ResponseEntity<Void> redirect(String path) {
        return ResponseEntity.status(HttpStatus.SEE_OTHER).location(URI.create(path)).build();
    }
}
