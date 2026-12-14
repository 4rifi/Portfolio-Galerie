package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Component
class PortfolioStore {
    private final Path directory;
    private final ObjectMapper json;

    PortfolioStore(ObjectMapper json, @Value("${gallery.root}") String root) throws IOException {
        this.json = json;
        directory = Files.createDirectories(Path.of(root).toAbsolutePath().normalize());
    }

    synchronized Portfolio publish(PortfolioDraft draft, URI website, boolean linked) throws IOException {
        Path path = directory.resolve(draft.siteId() + ".json");
        if (Files.isRegularFile(path)) {
            return json.readValue(path.toFile(), Portfolio.class);
        }
        String prefix = Normalizer.normalize(draft.title(), Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "")
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (prefix.isEmpty()) {
            prefix = "portfolio";
        }
        var entry = new Portfolio(
            prefix + "-" + draft.siteId(), draft.siteId(), draft.title(), draft.description(),
            draft.tags(), draft.socialLinks(), draft.repositoryUrl(), linked ? website.toASCIIString() : draft.originalUrl(),
            draft.prompt(), website, Instant.now(), linked
        );

        Path temporary = Files.createTempFile(directory, ".portfolio-", ".tmp");
        try {
            json.writeValue(temporary.toFile(), entry);
            Files.move(temporary, path, StandardCopyOption.ATOMIC_MOVE);
            return entry;
        } finally {
            Files.deleteIfExists(temporary);
        }
    }

    List<Portfolio> list() throws IOException {
        List<Portfolio> entries = new ArrayList<>();
        try (var paths = Files.list(directory)) {
            for (Path path : paths.filter(file -> file.getFileName().toString().endsWith(".json")).toList()) {
                entries.add(json.readValue(path.toFile(), Portfolio.class));
            }
        }
        entries.sort(Comparator.comparing(Portfolio::publishedAt).reversed());
        return entries;
    }
}
