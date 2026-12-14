package ch.portfoliogalerie.website;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class WebsiteControllerTest {
    @TempDir
    Path workspace;

    @Test
    void servesAnUploadedWebsiteAndItsProjectSubpage() throws Exception {
        var archives = new ArchiveStore(workspace.toString());
        var controller = new WebsiteController(archives, new WebsiteLinks(workspace.toString()), URI.create("http://127.0.0.1:3213"));
        var mvc = MockMvcBuilders.standaloneSetup(controller).build();

        var archive = new ByteArrayOutputStream();
        try (var zip = new ZipOutputStream(archive)) {
            for (var file : Map.of(
                "index.html", "<a href='work/'>Project</a>",
                "work/index.html", "<h1>Project</h1>",
                "style.css", "body { margin: 0; }"
            ).entrySet()) {
                zip.putNextEntry(new ZipEntry(file.getKey()));
                zip.write(file.getValue().getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
        }

        var upload = mvc.perform(post("/api/sites").contentType("application/zip").content(archive.toByteArray()))
            .andExpect(status().isCreated()).andReturn().getResponse();
        String location = upload.getHeader("Location");
        assertThat(location).startsWith("/api/sites/");
        String site = location.replace("/api/sites/", "/sites/");

        mvc.perform(get(location)).andExpect(status().isOk()).andExpect(jsonPath("$.linked").value(false));
        mvc.perform(get(site)).andExpect(status().isMovedPermanently());
        mvc.perform(get(site + "/")).andExpect(status().isOk())
            .andExpect(content().string("<a href='work/'>Project</a>"));
        mvc.perform(get(site + "/work/")).andExpect(status().isOk())
            .andExpect(content().string("<h1>Project</h1>"));
        mvc.perform(get(site + "/style.css")).andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith("text/css"));
    }

    @Test
    void retainsLinkedAddressesAcrossRestartsAndDoesNotServeThemAsFiles() throws Exception {
        String root = workspace.toString();
        var archives = new ArchiveStore(root);
        URI origin = URI.create("http://127.0.0.1:3213");
        var controller = new WebsiteController(archives, new WebsiteLinks(root), origin);
        var mvc = MockMvcBuilders.standaloneSetup(controller).build();
        String url = "https://example.org/my-work/?view=full#about";
        String location = mvc.perform(post("/api/sites").contentType("application/json")
                .content("{\"url\":\"" + url + "\"}"))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.linked").value(true))
            .andReturn().getResponse().getHeader("Location");
        var restored = MockMvcBuilders.standaloneSetup(new WebsiteController(archives, new WebsiteLinks(root), origin)).build();
        restored.perform(get(location)).andExpect(status().isOk()).andExpect(jsonPath("$.siteUrl").value(url));
        restored.perform(get(location.replace("/api/sites/", "/sites/"))).andExpect(status().isNotFound());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "file:///index.html", "data:text/html,hello", "javascript:bad()", "http://localhost",
        "http://127.0.0.1", "https://[::1]/", "https://example.org:8080/", "https://a:b@example.org", "https://demo.local"})
    void rejectsUnsupportedLinks(String url) {
        assertThatThrownBy(() -> WebsiteLinks.parse(url))
            .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
            .hasMessageContaining("400");
    }
}
