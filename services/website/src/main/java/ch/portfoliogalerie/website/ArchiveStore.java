package ch.portfoliogalerie.website;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.Comparator;
import java.util.UUID;
import java.util.zip.ZipException;
import java.util.zip.ZipFile;

@Component
class ArchiveStore {
    private static final long MAX_UPLOAD = 12L * 1024 * 1024;
    private static final long MAX_CONTENT = 48L * 1024 * 1024;
    private static final int MAX_ENTRIES = 1_024;
    private static final System.Logger LOG = System.getLogger(ArchiveStore.class.getName());

    private final Path directory;

    ArchiveStore(@Value("${gallery.root}") String root) throws IOException {
        directory = Files.createDirectories(Path.of(root).toAbsolutePath().normalize());
    }

    UUID save(InputStream input) throws IOException {
        UUID siteId = UUID.randomUUID();
        Path working = Files.createTempDirectory(directory, ".upload-");
        try {
            Path archive = working.resolve("site.zip");
            copyWithLimit(input, archive, MAX_UPLOAD);
            Path extracted = Files.createDirectory(working.resolve("files"));
            extract(archive, extracted);
            Path site = findSiteRoot(extracted);
            Files.move(site, directory.resolve(siteId.toString()), StandardCopyOption.ATOMIC_MOVE);
            return siteId;
        } catch (ZipException exception) {
            throw invalid("The file could not be read as a ZIP archive.");
        } finally {
            cleanUp(working);
        }
    }

    void delete(UUID id) throws IOException {
        Path location = directory.resolve(id.toString());
        if (Files.notExists(location)) return;
        try (var paths = Files.walk(location)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
        }
    }

    Path site(UUID siteId) {
        Path path = directory.resolve(siteId.toString());
        if (!Files.isDirectory(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Website not found.");
        }
        return path;
    }

    private void extract(Path archive, Path extracted) throws IOException {
        long remaining = MAX_CONTENT;
        try (ZipFile zip = new ZipFile(archive.toFile())) {
            if (zip.size() > MAX_ENTRIES) {
                throw invalid("The ZIP contains too many files.");
            }
            var entries = zip.entries();
            while (entries.hasMoreElements()) {
                var entry = entries.nextElement();
                String name = entry.getName();
                if (name.startsWith("__MACOSX/") || name.equals("__MACOSX")) {
                    continue;
                }
                Path target = validatedPath(extracted, name);
                if (target == null) {
                    continue;
                }
                if (entry.isDirectory()) {
                    Files.createDirectories(target);
                    continue;
                }
                Files.createDirectories(target.getParent());
                if (Files.exists(target)) {
                    throw invalid("The ZIP contains duplicate file paths.");
                }
                try (InputStream stream = zip.getInputStream(entry)) {
                    remaining -= copyWithLimit(stream, target, remaining);
                }
            }
        }
    }

    private Path validatedPath(Path extracted, String name) {
        if (name.isBlank() || name.startsWith("/") || name.indexOf('\\') >= 0) {
            throw invalid("The ZIP contains an invalid file path.");
        }
        for (String segment : name.split("/")) {
            if (segment.equals(".") || segment.equals("..") || segment.indexOf(':') >= 0) {
                throw invalid("The ZIP contains an invalid file path.");
            }
            if (segment.startsWith(".")) {
                return null;
            }
        }
        Path target;
        try {
            target = extracted.resolve(name).normalize();
        } catch (IllegalArgumentException exception) {
            throw invalid("The ZIP contains an invalid file path.");
        }
        if (!target.startsWith(extracted) || target.equals(extracted)) {
            throw invalid("The ZIP contains an invalid file path.");
        }
        return target;
    }

    private Path findSiteRoot(Path extracted) throws IOException {
        if (Files.isRegularFile(extracted.resolve("index.html"))) {
            return extracted;
        }
        try (var entries = Files.list(extracted)) {
            var children = entries.limit(2).toList();
            if (children.size() == 1 && Files.isRegularFile(children.getFirst().resolve("index.html"))) {
                return children.getFirst();
            }
        }
        throw invalid("Add index.html at the root of the ZIP or in its single site folder.");
    }

    private long copyWithLimit(InputStream input, Path output, long limit) throws IOException {
        try (var stream = Files.newOutputStream(output, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE)) {
            long count = 0;
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                count += read;
                if (count > limit) {
                    throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "The ZIP exceeds the upload or extraction limit.");
                }
                stream.write(buffer, 0, read);
            }
            return count;
        }
    }

    private void cleanUp(Path working) {
        try (var paths = Files.walk(working)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
                Files.deleteIfExists(path);
            }
        } catch (IOException exception) {
            LOG.log(System.Logger.Level.WARNING, "Could not remove temporary upload files.", exception);
        }
    }

    private ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
