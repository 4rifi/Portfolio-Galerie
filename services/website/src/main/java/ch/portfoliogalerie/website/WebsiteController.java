package ch.portfoliogalerie.website;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.UUID;

@RestController
class WebsiteController {
    private final ArchiveStore archives;
    private final WebsiteLinks links;
    private final URI origin;

    WebsiteController(ArchiveStore archives, WebsiteLinks links, @Value("${gallery.website-origin}") URI origin) {
        this.archives = archives;
        this.links = links;
        this.origin = origin;
    }

    @PostMapping(path = "/api/sites", consumes = {"application/zip", "application/x-zip-compressed", "application/octet-stream"})
    ResponseEntity<Site> upload(HttpServletRequest request) throws IOException {
        UUID id = archives.save(request.getInputStream());
        return ResponseEntity.created(URI.create("/api/sites/" + id)).body(describe(id));
    }

    @PostMapping(path = "/api/sites", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Site> link(@RequestBody WebsiteLink input) throws IOException {
        URI url = WebsiteLinks.parse(input.url());
        UUID id = links.save(url);
        return ResponseEntity.created(URI.create("/api/sites/" + id)).body(new Site(id, url, true));
    }

    @DeleteMapping("/internal/sites/{id}")
    ResponseEntity<Void> delete(@PathVariable UUID id) throws IOException {
        archives.delete(id);
        links.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/sites/{id}")
    Site get(@PathVariable UUID id) throws IOException {
        var url = links.find(id);
        if (url.isPresent()) return new Site(id, url.get(), true);
        archives.site(id);
        return describe(id);
    }

    @GetMapping({"/sites/{id}", "/sites/{id}/{*asset}"})
    ResponseEntity<FileSystemResource> serve(
        @PathVariable UUID id,
        @PathVariable(required = false) String asset,
        HttpServletRequest request
    ) throws IOException {
        Path root = archives.site(id);
        String relative = asset == null ? "" : asset.replaceFirst("^/", "");
        Path target = root.resolve(relative).normalize();

        if (!target.startsWith(root)) {
            throw missingFile();
        }

        if (Files.isDirectory(target)) {
            if (!request.getRequestURI().endsWith("/")) {
                return ResponseEntity.status(HttpStatus.MOVED_PERMANENTLY)
                    .location(URI.create(request.getRequestURI() + "/")).build();
            }
            target = target.resolve("index.html");
        } else if (!Files.isRegularFile(target) && !target.getFileName().toString().contains(".")) {
            target = target.resolveSibling(target.getFileName() + ".html");
        }

        if (!Files.isRegularFile(target)) {
            throw missingFile();
        }

        String allowed = describe(id).siteUrl().toString();
        String policy = "sandbox allow-scripts; default-src 'none'; "
            + "script-src " + allowed + " 'unsafe-inline'; "
            + "style-src " + allowed + " 'unsafe-inline'; "
            + "img-src " + allowed + " data: blob:; "
            + "font-src " + allowed + " data:; media-src " + allowed + "; "
            + "connect-src " + allowed + "; base-uri 'none'; form-action 'none'";

        return ResponseEntity.ok()
            .contentLength(Files.size(target))
            .contentType(contentType(target))
            .header("Content-Security-Policy", policy)
            .header("X-Content-Type-Options", "nosniff")
            .header("Referrer-Policy", "no-referrer")
            .header(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
            .body(new FileSystemResource(target));
    }

    private Site describe(UUID id) {
        return new Site(id, origin.resolve("/sites/" + id + "/"), false);
    }

    private MediaType contentType(Path path) {
        String filename = path.getFileName().toString().toLowerCase(Locale.ROOT);
        if (filename.endsWith(".js") || filename.endsWith(".mjs")) {
            return MediaType.parseMediaType("text/javascript");
        }
        return MediaTypeFactory.getMediaType(filename).orElse(MediaType.APPLICATION_OCTET_STREAM);
    }

    private ResponseStatusException missingFile() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found.");
    }

    record WebsiteLink(String url) {}
    record Site(UUID siteId, URI siteUrl, boolean linked) {}
}
