package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.mock.web.MockHttpServletRequest;
import jakarta.servlet.http.Cookie;

import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PortfolioControllerTest extends PortfolioTestDatabase {
    private MockMvc mvc;
    private PortfolioStore store;
    private Cookie session;

    @BeforeEach
    void createController() throws Exception {
        store = openStore();
        mvc = MockMvcBuilders.standaloneSetup(new PortfolioController(store, accounts)).build();
        var login = accounts.signIn(new MockHttpServletRequest(), creator.id(), creator.login());
        session = new Cookie(login.getName(), login.getValue());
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
            .andExpect(jsonPath("$.siteId").value(orbit.siteId().toString()))
            .andExpect(jsonPath("$.canManage").value(false));
        mvc.perform(get("/api/portfolios/" + orbit.slug()).cookie(session))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.canManage").value(true));
        mvc.perform(get("/api/portfolios/unknown")).andExpect(status().isNotFound());
    }

    @Test
    void rejectsAnInvalidDraftBeforeLookingUpTheWebsite() throws Exception {
        mvc.perform(post("/api/portfolios")
                .cookie(session)
                .header("Origin", GALLERY.toString())
                .header("X-Gallery-Action", "1")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"siteId\":\"" + UUID.randomUUID() + "\",\"title\":\"Orbit\",\"repositoryUrl\":\"javascript:alert(1)\"}"))
            .andExpect(status().isBadRequest());
    }

    private Portfolio publish(String title, String tag) throws Exception {
        var draft = new PortfolioDraft(UUID.randomUUID(), title, "", List.of(tag), List.of(), "", "", "");
        registerFolder(store, draft.siteId());
        return store.publish(creator, draft.validate());
    }
}
