package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PortfolioControllerTest {
    private static final URI UNUSED_GATEWAY = URI.create("http://127.0.0.1:9");

    @TempDir
    Path workspace;

    private MockMvc mvc;
    private PortfolioStore store;

    @BeforeEach
    void createController() throws Exception {
        ObjectMapper json = JsonMapper.builder().build();
        store = new PortfolioStore(json, workspace.toString());
        mvc = MockMvcBuilders.standaloneSetup(new PortfolioController(store, json, UNUSED_GATEWAY)).build();
    }

    @Test
    void filtersByTagIgnoringCase() throws Exception {
        publish("Orbit Studio", "Interaktiv");
        publish("Form und Fläche", "Editorial");

        mvc.perform(get("/api/portfolios").param("tag", "interaktiv"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].title").value("Orbit Studio"));
    }

    @Test
    void findsAPortfolioBySlugAndAnswers404ForUnknownSlugs() throws Exception {
        var orbit = publish("Orbit Studio", "Interaktiv");

        mvc.perform(get("/api/portfolios/" + orbit.slug()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.siteId").value(orbit.siteId().toString()));
        mvc.perform(get("/api/portfolios/unknown")).andExpect(status().isNotFound());
    }

    @Test
    void rejectsAnInvalidDraftBeforeLookingUpTheWebsite() throws Exception {
        mvc.perform(post("/api/portfolios")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"siteId\":\"" + UUID.randomUUID() + "\",\"title\":\"Orbit\",\"repositoryUrl\":\"javascript:alert(1)\"}"))
            .andExpect(status().isBadRequest());
    }

    private Portfolio publish(String title, String tag) throws Exception {
        var draft = new PortfolioDraft(UUID.randomUUID(), title, "", List.of(tag), List.of(), "", "", "");
        return store.publish(draft.validate(), URI.create("http://127.0.0.1:3213/sites/" + draft.siteId() + "/"));
    }
}
