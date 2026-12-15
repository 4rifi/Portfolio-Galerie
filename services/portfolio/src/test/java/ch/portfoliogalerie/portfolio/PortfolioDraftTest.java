package ch.portfoliogalerie.portfolio;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PortfolioDraftTest {
    private static final UUID SITE = UUID.fromString("4aeb81f9-cb39-4282-875a-35e5001d7d08");

    @Test
    void trimsTextAndCleansUpTagsAndLinks() {
        var draft = new PortfolioDraft(
            SITE, "  Orbit Studio  ", " Motion design ",
            List.of("Webdesign", " ", "Webdesign", " Interaktiv "),
            List.of("https://github.com/orbit", "", "https://github.com/orbit"),
            " https://github.com/orbit/site ", "", null
        ).validate();

        assertThat(draft.title()).isEqualTo("Orbit Studio");
        assertThat(draft.description()).isEqualTo("Motion design");
        assertThat(draft.tags()).containsExactly("Webdesign", "Interaktiv");
        assertThat(draft.socialLinks()).containsExactly("https://github.com/orbit");
        assertThat(draft.repositoryUrl()).isEqualTo("https://github.com/orbit/site");
        assertThat(draft.originalUrl()).isEmpty();
        assertThat(draft.prompt()).isEmpty();
    }

    @Test
    void requiresAnUploadedSiteAndATitle() {
        assertRejected(new PortfolioDraft(null, "Orbit Studio", null, null, null, null, null, null));
        assertRejected(new PortfolioDraft(SITE, "   ", null, null, null, null, null, null));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "javascript:alert(1)",
        "ftp://example.com/site",
        "mailto:hello@example.com",
        "https://user:secret@example.com",
        "https:///missing-host",
        "not a link",
    })
    void rejectsLinksThatAreNotPlainHttpOrHttps(String link) {
        assertRejected(draftWith(List.of(), List.of(link)));
        assertRejected(new PortfolioDraft(SITE, "Orbit Studio", null, null, null, link, null, null));
    }

    @Test
    void limitsTagsLinksAndTextLength() {
        assertRejected(draftWith(List.of("1", "2", "3", "4", "5", "6", "7"), List.of()));
        assertRejected(draftWith(List.of("x".repeat(25)), List.of()));
        assertRejected(draftWith(List.of(), List.of(
            "https://a.ch", "https://b.ch", "https://c.ch", "https://d.ch", "https://e.ch", "https://f.ch"
        )));
        assertRejected(new PortfolioDraft(SITE, "x".repeat(81), null, null, null, null, null, null));
    }

    @Test
    void acceptsValuesAtTheLimits() {
        var draft = new PortfolioDraft(
            SITE, "x".repeat(80), "x".repeat(400),
            List.of("1", "2", "3", "4", "5", "x".repeat(24)),
            List.of("https://a.ch", "https://b.ch", "https://c.ch", "https://d.ch", "http://e.ch"),
            null, null, "x".repeat(4000)
        ).validate();

        assertThat(draft.tags()).hasSize(6);
        assertThat(draft.socialLinks()).hasSize(5);
    }

    private static PortfolioDraft draftWith(List<String> tags, List<String> socialLinks) {
        return new PortfolioDraft(SITE, "Orbit Studio", null, tags, socialLinks, null, null, null);
    }

    private static void assertRejected(PortfolioDraft draft) {
        assertThatThrownBy(draft::validate)
            .isInstanceOfSatisfying(ResponseStatusException.class,
                error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
