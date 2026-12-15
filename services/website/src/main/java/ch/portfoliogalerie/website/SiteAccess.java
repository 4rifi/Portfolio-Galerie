package ch.portfoliogalerie.website;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

@Component
class SiteAccess implements WebMvcConfigurer, HandlerInterceptor {
    private final byte[] key;
    private final URI portfolios;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    SiteAccess(@Value("${gallery.service-key}") String key, @Value("${gallery.portfolio-url}") URI portfolios) {
        if (key.length() < 32) throw new IllegalArgumentException("Missing or weak service key.");
        this.key = key.getBytes(StandardCharsets.UTF_8);
        this.portfolios = portfolios;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this);
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod method) || method.getBeanType() != WebsiteController.class) return true;
        String supplied = request.getHeader("X-Gallery-Service");
        if (supplied != null && MessageDigest.isEqual(key, supplied.getBytes(StandardCharsets.UTF_8))) return true;
        if (method.getMethod().getName().equals("serve")
                && request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE) instanceof Map<?, ?> params
                && published(String.valueOf(params.get("id")))) return true;
        throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    private boolean published(String raw) {
        try {
            UUID id = UUID.fromString(raw);
            var request = HttpRequest.newBuilder(portfolios.resolve("/api/sites/" + id))
                .timeout(Duration.ofSeconds(5)).GET().build();
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode() == 200;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        } catch (IllegalArgumentException | IOException ignored) {
            // Fail closed if visibility cannot be established.
        }
        return false;
    }
}
