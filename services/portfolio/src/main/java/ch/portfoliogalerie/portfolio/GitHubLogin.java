package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

@Component
class GitHubLogin {
    record Identity(String id, String login) {}

    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
    private final ObjectMapper json;
    private final String client;
    private final String secret;
    private final String callback;

    GitHubLogin(ObjectMapper json, Accounts accounts, @Value("${gallery.github-id}") String client,
                @Value("${gallery.github-secret}") String secret) {
        this.json = json;
        this.client = client;
        this.secret = secret;
        this.callback = accounts.origin().resolve("/api/auth/github/callback").toString();
    }

    boolean configured() {
        return !client.isBlank() && !secret.isBlank();
    }

    URI start(String state, String verifier) {
        return URI.create("https://github.com/login/oauth/authorize?client_id=" + encoded(client)
            + "&redirect_uri=" + encoded(callback) + "&state=" + state
            + "&code_challenge=" + Accounts.digest(verifier) + "&code_challenge_method=S256");
    }

    Identity redeem(String code, String verifier) throws IOException, InterruptedException {
        String form = "client_id=" + encoded(client) + "&client_secret=" + encoded(secret)
            + "&redirect_uri=" + encoded(callback) + "&code=" + encoded(code) + "&code_verifier=" + encoded(verifier);
        var exchange = HttpRequest.newBuilder(URI.create("https://github.com/login/oauth/access_token"))
            .timeout(TIMEOUT).header("Accept", "application/json").header("Content-Type", "application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(form)).build();
        var response = http.send(exchange, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) throw new IOException("GitHub authorization failed.");
        var token = json.readTree(response.body()).path("access_token").asString("");
        if (token.isBlank()) throw new IOException("GitHub authorization was declined.");

        // Only read the public identity. Never persist the provider's access token.
        var userRequest = HttpRequest.newBuilder(URI.create("https://api.github.com/user"))
            .header("Authorization", "Bearer " + token).header("Accept", "application/vnd.github+json")
            .header("User-Agent", "Portfolio-Galerie").timeout(TIMEOUT).GET().build();
        var user = http.send(userRequest, HttpResponse.BodyHandlers.ofString());
        if (user.statusCode() != 200) throw new IOException("GitHub identity unavailable.");
        var profile = json.readTree(user.body());
        long id = profile.path("id").asLong(0);
        String login = profile.path("login").asString("");
        if (id <= 0 || login.isBlank() || login.length() > 120) throw new IOException("GitHub identity invalid.");
        return new Identity(Long.toString(id), login);
    }

    private static String encoded(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
