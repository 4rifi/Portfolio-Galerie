package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;

@Component
class SiteClient {
    private final URI websites;
    private final URI previews;
    private final String key;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    SiteClient(ObjectMapper json, @Value("${gallery.site-service}") URI websites,
               @Value("${gallery.preview-service}") URI previews, @Value("${gallery.service-key}") String key) {
        if (key.length() < 32) throw new IllegalArgumentException("Missing or weak service key.");
        this.websites = base(websites);
        this.previews = base(previews);
        this.key = key;
        this.json = json;
    }

    private URI base(URI endpoint) {
        return endpoint.toString().endsWith("/") ? endpoint : URI.create(endpoint + "/");
    }

    private HttpResponse<String> send(HttpRequest.Builder request) {
        try {
            return http.send(request.timeout(Duration.ofSeconds(30)).header("X-Gallery-Service", key).build(),
                HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException exception) {
            throw unavailable();
        }
    }

    PortfolioStore.Site register(byte[] bytes, String type) {
        var result = send(HttpRequest.newBuilder(websites.resolve("api/sites"))
            .header("Content-Type", type).POST(HttpRequest.BodyPublishers.ofByteArray(bytes)));
        if (result.statusCode() == 400) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the website address or folder.");
        }
        if (result.statusCode() != 201) throw unavailable();
        return json.readValue(result.body(), PortfolioStore.Site.class);
    }

    void remove(UUID id) {
        if (send(HttpRequest.newBuilder(previews.resolve("internal/previews/" + id)).DELETE()).statusCode() != 204
            || send(HttpRequest.newBuilder(websites.resolve("internal/sites/" + id)).DELETE()).statusCode() != 204) {
            throw unavailable();
        }
    }

    private ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "A gallery service is unavailable.");
    }
}
