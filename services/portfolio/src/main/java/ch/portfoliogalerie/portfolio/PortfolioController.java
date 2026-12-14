package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/portfolios")
class PortfolioController {
    private final PortfolioStore store;
    private final ObjectMapper json;
    private final URI gateway;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

    PortfolioController(PortfolioStore store, ObjectMapper json, @Value("${gallery.gateway-url}") URI gateway) {
        this.store = store;
        this.json = json;
        this.gateway = gateway;
    }

    @GetMapping
    List<Portfolio> list(@RequestParam(required = false) String tag) throws IOException {
        return store.list().stream()
            .filter(portfolio -> tag == null || portfolio.tags().stream().anyMatch(tag::equalsIgnoreCase))
            .toList();
    }

    @GetMapping("/{slug}")
    Portfolio detail(@PathVariable String slug) throws IOException {
        return store.list().stream()
            .filter(portfolio -> portfolio.slug().equals(slug))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portfolio not found."));
    }

    @PostMapping
    ResponseEntity<Portfolio> publish(@RequestBody PortfolioDraft draft) throws IOException {
        PortfolioDraft validated = draft.validate();
        Site site = loadSite(validated.siteId());
        Portfolio portfolio = store.publish(validated, site.siteUrl(), site.linked());
        return ResponseEntity.created(URI.create("/api/portfolios/" + portfolio.slug())).body(portfolio);
    }

    private Site loadSite(UUID id) {
        URI endpoint = gateway.resolve("/api/sites/" + id);
        HttpRequest request = HttpRequest.newBuilder(endpoint).timeout(Duration.ofSeconds(4)).GET().build();
        try {
            var response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 404) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The uploaded website could not be found.");
            }
            if (response.statusCode() == 200) {
                return json.readValue(response.body(), Site.class);
            }
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The website service is unavailable.", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The website lookup was interrupted.", exception);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The website service is unavailable.");
    }

    private record Site(UUID siteId, URI siteUrl, boolean linked) {}
}
