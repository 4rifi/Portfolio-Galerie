package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class PortfolioStoreTest {
    private static final URI WEBSITE = URI.create("http://127.0.0.1:3213/sites/example/");

    @TempDir
    Path workspace;

    private final ObjectMapper json = JsonMapper.builder().build();
    private PortfolioStore store;

    @BeforeEach
    void createStore() throws IOException {
        store = new PortfolioStore(json, workspace.toString());
    }

    @Test
    void buildsTheSlugFromTheTitle() throws IOException {
        var site = UUID.randomUUID();

        var portfolio = store.publish(draft(site, "Form und Fläche"), WEBSITE);

        assertThat(portfolio.slug()).isEqualTo("form-und-flache-" + site);
        assertThat(portfolio.siteUrl()).isEqualTo(WEBSITE);
    }

    @Test
    void fallsBackToAGenericSlugWhenTheTitleHasNoLetters() throws IOException {
        var site = UUID.randomUUID();

        assertThat(store.publish(draft(site, "!!!"), WEBSITE).slug()).isEqualTo("portfolio-" + site);
    }

    @Test
    void keepsTheFirstEntryWhenASiteIsPublishedTwice() throws IOException {
        var site = UUID.randomUUID();
        var first = store.publish(draft(site, "Orbit Studio"), WEBSITE);

        var second = store.publish(draft(site, "Ein anderer Titel"), WEBSITE);

        assertThat(second).isEqualTo(first);
        assertThat(store.list()).containsExactly(first);
    }

    @Test
    void listsTheNewestEntryFirstAndKeepsEntriesAcrossRestarts() throws IOException {
        var older = new Portfolio(
            "older", UUID.randomUUID(), "Älter", "", List.of(), List.of(), "", "", "",
            WEBSITE, Instant.parse("2025-01-01T00:00:00Z")
        );
        json.writeValue(workspace.resolve(older.siteId() + ".json").toFile(), older);
        var newer = store.publish(draft(UUID.randomUUID(), "Neuer"), WEBSITE);

        var restarted = new PortfolioStore(json, workspace.toString());

        assertThat(restarted.list()).containsExactly(newer, older);
        try (var files = Files.list(workspace)) {
            assertThat(files).allMatch(file -> file.toString().endsWith(".json"));
        }
    }

    private static PortfolioDraft draft(UUID site, String title) {
        return new PortfolioDraft(site, title, "", List.of("Webdesign"), List.of(), "", "", "").validate();
    }
}
