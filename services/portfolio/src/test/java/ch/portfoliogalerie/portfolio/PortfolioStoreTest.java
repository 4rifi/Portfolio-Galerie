package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.server.ResponseStatusException;
import jakarta.servlet.http.Cookie;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertNull;

class PortfolioStoreTest {
    @TempDir
    Path directory;
    private JdbcTemplate db;
    private Accounts accounts;
    private final Accounts.User owner = new Accounts.User("1", "Owner", true);
    private final Accounts.User creator = new Accounts.User("2", "Creator", false);
    private final Accounts.User other = new Accounts.User("3", "Owner", false);

    @BeforeEach
    void database() {
        String postgres = System.getenv("GALLERY_TEST_POSTGRES");
        String url = postgres == null ? "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1" : postgres;
        var dataSource = new DriverManagerDataSource(url);
        db = new JdbcTemplate(dataSource);
        if (postgres != null) {
            String schema = "test_" + UUID.randomUUID().toString().replace("-", "");
            db.execute("CREATE SCHEMA " + schema);
            dataSource.setSchema(schema);
        }
        new ResourceDatabasePopulator(new ClassPathResource("schema.sql")).execute(dataSource);
        accounts = new Accounts(db, "1", URI.create("https://gallery.example"), "github", "1");
        for (var actor : java.util.List.of(owner, creator, other)) {
            db.update("INSERT INTO gallery_users(id, login) VALUES (?, ?)", actor.id(), actor.login());
        }
    }

    private PortfolioStore openStore() throws IOException {
        var store = new PortfolioStore(db, new ObjectMapper(), directory.toString(), URI.create("http://127.0.0.1:3223"), true, 0);
        store.run(null);
        return store;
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
        assertTrue(openStore().manage(creator).isEmpty());
        assertEquals(1, openStore().manage(owner).size());
        db.update("DELETE FROM gallery_sites WHERE site_id = ?", existing.siteId());
        assertTrue(openStore().list().isEmpty());
    }

    @Test
    void usesTheRegisteredUrlEvenWhenADifferentOriginalWasSubmitted() throws IOException {
        var store = openStore();
        var draft = new PortfolioDraft(UUID.randomUUID(), "Studio", null, null, null,
            null, "https://other.example/", null).validate();
        var url = URI.create("https://example.org/work?year=2026#project");
        store.register(creator, new PortfolioStore.Site(draft.siteId(), url, true));
        assertThrows(ResponseStatusException.class, () -> store.visible(draft.siteId(), null));
        assertThrows(ResponseStatusException.class, () -> store.publish(other, draft));
        var saved = store.publish(creator, draft);
        assertTrue(saved.linked());
        assertEquals(url.toString(), saved.originalUrl());
        assertEquals(saved, store.publish(creator, draft));
        assertEquals(saved, openStore().list().getFirst());
    }

    @Test
    void protectsOwnershipAndModerationAcrossTransitions() throws IOException {
        var store = openStore();
        UUID id = UUID.randomUUID();
        var draft = new PortfolioDraft(id, "Work", "", null, null, "", "", "").validate();
        store.register(creator, new PortfolioStore.Site(id, URI.create("https://example.org"), true));
        var saved = store.publish(creator, draft);
        String slug = saved.slug();
        assertThrows(ResponseStatusException.class, () -> store.change(other, slug, "delete"));
        assertThrows(ResponseStatusException.class, () -> store.update(other, slug, draft));
        var change = new PortfolioDraft(id, "New", "", null, null, "", "", "").validate();
        assertEquals("New", store.update(creator, slug, change).title());
        assertEquals(saved.publishedAt(), store.detail(slug).publishedAt());
        store.change(owner, slug, "hide");
        assertThrows(ResponseStatusException.class, () -> store.publish(creator, draft));
        assertThrows(ResponseStatusException.class, () -> store.update(creator, slug, draft));
        assertThrows(ResponseStatusException.class, () -> store.detail(slug));
        store.change(owner, slug, "delete");
        assertThrows(ResponseStatusException.class, () -> store.change(creator, slug, "restore"));
        store.change(owner, slug, "restore");
        assertTrue(store.list().isEmpty());
        store.change(owner, slug, "show");
        store.change(creator, slug, "delete");
        assertTrue(store.manage(creator).getFirst().expiresAt().isAfter(java.time.Instant.now().plusSeconds(6 * 86400)));
        db.update("UPDATE gallery_sites SET expires_at = 0 WHERE site_id = ?", id);
        assertThrows(ResponseStatusException.class, () -> store.change(owner, slug, "restore"));
        assertTrue(store.manage(owner).isEmpty());
    }

    @Test
    void limitsCostlyUrlDraftsPerAccountOverARollingDay() {
        var store = new PortfolioStore(db, new ObjectMapper(), directory.toString(), URI.create("https://example.org"), false, 1);
        var first = new PortfolioStore.Site(UUID.randomUUID(), URI.create("https://example.org/1"), true);
        var second = new PortfolioStore.Site(UUID.randomUUID(), URI.create("https://example.org/2"), true);
        store.register(creator, first);
        assertEquals(429, assertThrows(ResponseStatusException.class, () -> store.register(creator, second)).getStatusCode().value());
        store.register(other, second);
        db.update("UPDATE gallery_sites SET created_at = 0 WHERE site_id = ?", first.siteId());
        store.register(creator, new PortfolioStore.Site(UUID.randomUUID(), first.siteUrl(), true));
        assertEquals(3, db.queryForObject("SELECT COUNT(*) FROM gallery_sites", Integer.class));
    }

    @Test
    void retriesIncompleteRemovalsAndPreservesLiveSites() throws IOException {
        var store = openStore();
        var expired = new PortfolioStore.Site(UUID.randomUUID(), URI.create("https://example.org"), true);
        var live = new PortfolioStore.Site(UUID.randomUUID(), URI.create("https://example.net"), true);
        store.register(creator, expired);
        store.register(creator, live);
        db.update("UPDATE gallery_sites SET expires_at = 0 WHERE site_id = ?", expired.siteId());
        var client = new SiteClient(new ObjectMapper(), URI.create("https://a.example"), URI.create("https://b.example"), "x".repeat(32)) {
            private boolean failed;

            @Override
            void remove(UUID id) {
                assertEquals(expired.siteId(), id);
                if (!failed) {
                    failed = true;
                    throw new IllegalStateException("Storage offline");
                }
            }
        };
        var cleanup = new Cleanup(db, client, false);
        assertEquals(0, cleanup.purge());
        assertEquals("PURGING", db.queryForObject("SELECT stage FROM gallery_sites WHERE site_id = ?", String.class, expired.siteId()));
        assertThrows(ResponseStatusException.class, () -> store.visible(expired.siteId(), creator));
        assertEquals(0, cleanup.purge());
        db.update("UPDATE gallery_sites SET expires_at = 0 WHERE site_id = ?", expired.siteId());
        assertEquals(1, cleanup.purge());
        assertEquals(live, store.visible(live.siteId(), creator));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM gallery_sites", Integer.class));
    }

    @Test
    void verifiesOAuthStateAndPkceAndOnlyRedirectsToGalleryPages() {
        var provider = new GitHubLogin(new ObjectMapper(), accounts, "test-id", "test-secret") {
            private String redeemed;
            @Override Identity redeem(String code, String verifier) {
                assertEquals("test-code", code);
                redeemed = verifier;
                return new Identity(owner.id(), owner.login());
            }
        };
        var controller = new AuthController(accounts, provider, false);
        var start = controller.start("https://other.example/");
        String flowCookie = start.getHeaders().getFirst("Set-Cookie").split(";")[0].split("=", 2)[1];
        String[] flow = flowCookie.split("\\.");
        assertEquals("galerie", flow[2]);
        String query = start.getHeaders().getLocation().getQuery();
        assertTrue(query.contains("code_challenge=" + Accounts.digest(flow[1])));
        assertFalse(query.contains(flow[1]));
        assertFalse(query.contains("test-secret"));
        var request = new MockHttpServletRequest();
        request.setCookies(new Cookie("__Host-gallery_oauth", flowCookie));
        var invalid = controller.callback(Accounts.randomToken(), "test-code", request, new MockHttpServletResponse());
        assertEquals("/admin?login=failed", invalid.getHeaders().getLocation().toString());
        assertNull(provider.redeemed);
        var response = new MockHttpServletResponse();
        var valid = controller.callback(flow[0], "test-code", request, response);
        assertEquals("/galerie", valid.getHeaders().getLocation().toString());
        assertEquals(flow[1], provider.redeemed);
        assertEquals(2, response.getHeaders("Set-Cookie").size());
        var session = response.getCookie("__Host-gallery_session");
        assertTrue(session.getSecure());
        request.setCookies(session);
        assertEquals(owner, accounts.require(request));
    }

    @Test
    void matchesStableIdsAndRevokesSessionsOnBlock() {
        var request = new MockHttpServletRequest();
        var cookie = accounts.signIn(request, other.id(), owner.login());
        assertTrue(cookie.isSecure() && cookie.isHttpOnly());
        assertEquals("Lax", cookie.getSameSite());
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM gallery_sessions WHERE digest = ?", Integer.class, cookie.getValue()));
        request.setCookies(new Cookie(cookie.getName(), cookie.getValue()));
        assertEquals(other, accounts.require(request));
        assertThrows(ResponseStatusException.class, () -> accounts.mutation(request));
        request.addHeader("Origin", "https://gallery.example");
        request.addHeader("X-Gallery-Action", "1");
        assertEquals(other, accounts.mutation(request));
        assertThrows(ResponseStatusException.class, () -> accounts.block(other, creator.id(), true));
        assertThrows(ResponseStatusException.class, () -> accounts.block(owner, owner.id(), true));
        accounts.block(owner, other.id(), true);
        accounts.block(owner, other.id(), false);
        assertNull(accounts.current(request));
        assertThrows(IllegalArgumentException.class, () -> new Accounts(db, "", URI.create("https://gallery.example"), "demo", ""));
        assertThrows(IllegalArgumentException.class, () -> new Accounts(db, "", URI.create("http://localhost:3210"), "demo", "1"));
    }
}
