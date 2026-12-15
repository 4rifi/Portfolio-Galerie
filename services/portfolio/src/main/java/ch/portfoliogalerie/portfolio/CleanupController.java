package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@RestController
class CleanupController {
    private final Cleanup cleanup;
    private final String secret;

    CleanupController(Cleanup cleanup, @Value("${CRON_SECRET:}") String secret) {
        this.cleanup = cleanup;
        this.secret = secret;
    }

    @GetMapping("/api/cron/cleanup")
    Map<String, Integer> clean(@RequestHeader(value = "Authorization", defaultValue = "") String authorization) {
        if (secret.length() < 32 || !MessageDigest.isEqual(("Bearer " + secret).getBytes(StandardCharsets.UTF_8),
                authorization.getBytes(StandardCharsets.UTF_8))) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return Map.of("removed", cleanup.purge());
    }
}
