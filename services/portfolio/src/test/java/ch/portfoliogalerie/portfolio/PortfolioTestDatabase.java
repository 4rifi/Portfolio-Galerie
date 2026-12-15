package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

abstract class PortfolioTestDatabase {
    static final URI GALLERY = URI.create("https://gallery.example");
    static final URI WEBSITE = URI.create("http://127.0.0.1:3223");

    @TempDir
    Path directory;
    JdbcTemplate db;
    Accounts accounts;
    final Accounts.User owner = new Accounts.User("1", "Owner", true);
    final Accounts.User creator = new Accounts.User("2", "Creator", false);
    final Accounts.User other = new Accounts.User("3", "Owner", false);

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
        accounts = new Accounts(db, "1", GALLERY, "github", "1");
        for (var actor : List.of(owner, creator, other)) {
            db.update("INSERT INTO gallery_users(id, login) VALUES (?, ?)", actor.id(), actor.login());
        }
    }

    PortfolioStore openStore() throws IOException {
        var store = new PortfolioStore(db, new ObjectMapper(), directory.toString(), WEBSITE, true, 0);
        store.run(null);
        return store;
    }

    URI registerFolder(PortfolioStore store, UUID site) {
        URI url = WEBSITE.resolve("/sites/" + site + "/");
        store.register(creator, new PortfolioStore.Site(site, url, false));
        return url;
    }
}
