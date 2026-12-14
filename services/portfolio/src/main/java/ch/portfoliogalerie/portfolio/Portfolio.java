package ch.portfoliogalerie.portfolio;

import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

record Portfolio(
    String slug,
    UUID siteId,
    String title,
    String description,
    List<String> tags,
    List<String> socialLinks,
    String repositoryUrl,
    String originalUrl,
    String prompt,
    URI siteUrl,
    Instant publishedAt,
    Boolean linked
) {
    Portfolio {
        // Records saved before URL submissions only contain folder uploads.
        linked = Boolean.TRUE.equals(linked);
    }
}
