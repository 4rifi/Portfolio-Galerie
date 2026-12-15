package ch.portfoliogalerie.portfolio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

@Component
class Cleanup {
    private static final System.Logger LOG = System.getLogger(Cleanup.class.getName());
    private final JdbcTemplate db;
    private final SiteClient client;
    private final boolean scheduled;

    Cleanup(JdbcTemplate db, SiteClient client, @Value("${gallery.local-cleanup:true}") boolean scheduled) {
        this.db = db;
        this.client = client;
        this.scheduled = scheduled;
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 3_600_000)
    void hourly() {
        if (scheduled) purge();
    }

    int purge() {
        long now = System.currentTimeMillis();
        db.update("DELETE FROM gallery_sessions WHERE expires_at <= ?", now);
        int deleted = 0;
        var ids = db.queryForList("""
            SELECT site_id FROM gallery_sites WHERE stage IN ('DRAFT','TRASH','PURGING')
            AND expires_at <= ? ORDER BY expires_at LIMIT 50
            """, UUID.class, now);
        for (UUID id : ids) {
            // Claim a short lease. A failed or interrupted deletion can be retried by a later job.
            if (db.update("""
                UPDATE gallery_sites SET stage = 'PURGING', expires_at = ?
                WHERE site_id = ? AND stage IN ('DRAFT','TRASH','PURGING') AND expires_at <= ?
                """, System.currentTimeMillis() + Duration.ofMinutes(10).toMillis(), id, now) == 0) continue;
            try {
                client.remove(id);
                deleted += db.update("DELETE FROM gallery_sites WHERE site_id = ? AND stage = 'PURGING'", id);
            } catch (RuntimeException exception) {
                LOG.log(System.Logger.Level.WARNING, "Site cleanup will retry for " + id);
            }
        }
        return deleted;
    }
}
