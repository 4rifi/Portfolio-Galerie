package ch.portfoliogalerie.website;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ArchiveStoreTest {
    @TempDir
    Path workspace;

    @Test
    void acceptsASiteWithSubpagesAndAssets() throws IOException {
        var store = new ArchiveStore(workspace.toString());
        var id = store.save(zip(Map.of(
            "index.html", "<a href='work/'>Work</a>",
            "work/index.html", "<h1>Work</h1>",
            "styles/main.css", "body { color: #111; }"
        )));

        assertThat(Files.readString(store.site(id).resolve("work/index.html"))).contains("<h1>Work</h1>");
        assertThat(store.site(id).resolve("styles/main.css")).isRegularFile();
    }

    @Test
    void acceptsAnArchiveWithOneEnclosingFolder() throws IOException {
        var store = new ArchiveStore(workspace.toString());
        var id = store.save(zip(Map.of(
            "portfolio/index.html", "<h1>Portfolio</h1>",
            "portfolio/project.html", "<h1>Project</h1>",
            "__MACOSX/._portfolio", "Ignore archive metadata"
        )));

        assertThat(store.site(id).resolve("index.html")).isRegularFile();
        assertThat(store.site(id).resolve("project.html")).isRegularFile();
    }

    @Test
    void leavesNoPublishedSiteWhenIndexIsMissing() throws IOException {
        var store = new ArchiveStore(workspace.toString());

        assertThatThrownBy(() -> store.save(zip(Map.of("other.html", "<h1>Page</h1>"))))
            .isInstanceOf(ResponseStatusException.class).hasMessageContaining("index.html");

        try (var sites = Files.list(workspace)) {
            assertThat(sites).isEmpty();
        }
    }

    private ByteArrayInputStream zip(Map<String, String> files) throws IOException {
        var content = new ByteArrayOutputStream();
        try (var archive = new ZipOutputStream(content)) {
            for (var file : files.entrySet()) {
                archive.putNextEntry(new ZipEntry(file.getKey()));
                archive.write(file.getValue().getBytes(StandardCharsets.UTF_8));
                archive.closeEntry();
            }
        }
        return new ByteArrayInputStream(content.toByteArray());
    }
}
