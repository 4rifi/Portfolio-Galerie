package ch.portfoliogalerie.portfolio;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.util.List;
import java.util.UUID;

record PortfolioDraft(
    UUID siteId,
    String title,
    String description,
    List<String> tags,
    List<String> socialLinks,
    String repositoryUrl,
    String originalUrl,
    String prompt
) {
    PortfolioDraft validate() {
        String name = text(title, 80);
        if (siteId == null || name.isBlank()) {
            throw invalid("A website upload and title are required.");
        }

        return new PortfolioDraft(
            siteId, name, text(description, 400),
            list(tags, 6).stream().map(tag -> text(tag, 24)).filter(tag -> !tag.isBlank()).distinct().toList(),
            list(socialLinks, 5).stream().map(PortfolioDraft::url).filter(link -> !link.isBlank()).distinct().toList(),
            url(repositoryUrl), url(originalUrl), text(prompt, 4000)
        );
    }

    private static String text(String value, int maxLength) {
        String cleaned = value == null ? "" : value.strip();
        if (cleaned.length() > maxLength) {
            throw invalid("A field exceeds its maximum length.");
        }
        return cleaned;
    }

    private static List<String> list(List<String> values, int maxItems) {
        if (values == null) {
            return List.of();
        }
        if (values.size() > maxItems) {
            throw invalid("Too many tags or social links.");
        }
        return values;
    }

    private static String url(String value) {
        String cleaned = text(value, 2048);
        if (cleaned.isBlank()) {
            return "";
        }

        URI uri;
        try {
            uri = URI.create(cleaned);
        } catch (IllegalArgumentException exception) {
            throw invalid("Use a complete HTTP or HTTPS link.");
        }
        if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
            || uri.getHost() == null || uri.getUserInfo() != null) {
            throw invalid("Use a complete HTTP or HTTPS link.");
        }
        return uri.toString();
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
