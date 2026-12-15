package ch.portfoliogalerie.portfolio;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/sites")
class SiteController {
    private final Accounts accounts;
    private final PortfolioStore store;
    private final SiteClient client;
    private final boolean folders;

    SiteController(Accounts accounts, PortfolioStore store, SiteClient client,
                   @Value("${gallery.folders-enabled}") boolean folders) {
        this.accounts = accounts;
        this.store = store;
        this.client = client;
        this.folders = folders;
    }

    @GetMapping("/{id}")
    PortfolioStore.Site get(@PathVariable UUID id, HttpServletRequest request) {
        return store.visible(id, accounts.current(request));
    }

    @PostMapping
    ResponseEntity<PortfolioStore.Site> register(HttpServletRequest request) throws IOException {
        var actor = accounts.mutation(request);
        String type = String.valueOf(request.getContentType()).split(";", 2)[0].strip().toLowerCase(Locale.ROOT);
        boolean link = type.equals("application/json");
        if (!link && (!folders || !Set.of("application/zip", "application/x-zip-compressed", "application/octet-stream").contains(type))) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        }
        int limit = link ? 8192 : 12 * 1024 * 1024;
        byte[] bytes = request.getInputStream().readNBytes(limit + 1);
        if (bytes.length > limit) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        var site = client.register(bytes, type);
        store.register(actor, site);
        return ResponseEntity.created(URI.create("/api/sites/" + site.siteId())).body(site);
    }
}
