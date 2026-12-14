package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PortfolioStoreTest {
    @TempDir
    Path directory;

    private PortfolioStore openStore() throws IOException {
        return new PortfolioStore(new ObjectMapper(), directory.toString(), URI.create("http://127.0.0.1:3223"));
    }

    @Test
    void readsExistingFolderPortfoliosWithoutALinkFlag() throws IOException {
        Files.writeString(directory.resolve("existing.json"), """
            {
              "slug":"studio", "siteId":"2374c45e-d359-40e0-ab76-1c1c7fb6a5e8",
              "title":"Studio", "description":"", "tags":[], "socialLinks":[],
              "repositoryUrl":"", "originalUrl":"https://example.net/", "prompt":"",
              "siteUrl":"http://127.0.0.1:3213/sites/2374c45e-d359-40e0-ab76-1c1c7fb6a5e8/",
              "publishedAt":"2026-01-01T00:00:00Z"
            }
            """);
        var existing = openStore().list().getFirst();
        assertFalse(existing.linked());
        assertEquals("http://127.0.0.1:3223/sites/" + existing.siteId() + "/", existing.siteUrl().toString());
        assertEquals("https://example.net/", existing.originalUrl());
    }

    @Test
    void usesTheRegisteredUrlEvenWhenADifferentOriginalWasSubmitted() throws IOException {
        var store = openStore();
        var draft = new PortfolioDraft(UUID.randomUUID(), "Studio", null, null, null,
            null, "https://other.example/", null).validate();
        var url = URI.create("https://example.org/work?year=2026#project");
        var saved = store.publish(draft, url, true);
        assertTrue(saved.linked());
        assertEquals(url.toString(), saved.originalUrl());
        assertEquals(saved, store.publish(draft, url, true));
        assertEquals(saved, openStore().list().getFirst());
    }
}
