package ch.portfoliogalerie.website;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Component
class WebsiteLinks {
    private static final Set<String> LOCAL_SUFFIXES = Set.of("localhost", "local", "internal", "lan", "home", "arpa", "onion");
    private final Path links;
    @Value("${gallery.stateless-links:false}")
    private boolean stateless;

    WebsiteLinks(@Value("${gallery.root}") String root) throws IOException {
        links = Files.createDirectories(Path.of(root).resolve(".links"));
    }

    static URI parse(String input) {
        if (input == null || input.isBlank() || input.length() > 2048) throw invalid();
        URI uri;
        try {
            uri = URI.create(input.strip());
        } catch (IllegalArgumentException exception) {
            throw invalid();
        }
        boolean https = "https".equalsIgnoreCase(uri.getScheme());
        if ((!https && !"http".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null
            || uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != (https ? 443 : 80))) {
            throw invalid();
        }
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        String suffix = host.substring(host.lastIndexOf('.') + 1);
        if (!host.contains(".") || !suffix.matches("[a-z][a-z0-9-]*") || LOCAL_SUFFIXES.contains(suffix)) {
            throw invalid();
        }
        return uri;
    }

    UUID save(URI url) throws IOException {
        UUID id = UUID.randomUUID();
        // The portfolio database is the durable source of truth for URL-only deployments.
        if (stateless) return id;
        Path temporary = Files.createTempFile(links, ".link-", ".tmp");
        try {
            Files.writeString(temporary, url.toASCIIString());
            Files.move(temporary, links.resolve(id.toString()), StandardCopyOption.ATOMIC_MOVE);
            return id;
        } finally {
            Files.deleteIfExists(temporary);
        }
    }

    void delete(UUID id) throws IOException {
        Files.deleteIfExists(links.resolve(id.toString()));
    }

    Optional<URI> find(UUID id) throws IOException {
        Path path = links.resolve(id.toString());
        return Files.isRegularFile(path) ? Optional.of(parse(Files.readString(path))) : Optional.empty();
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use a public HTTP or HTTPS website address.");
    }
}
