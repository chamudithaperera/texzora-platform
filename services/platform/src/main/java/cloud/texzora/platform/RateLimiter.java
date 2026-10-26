package cloud.texzora.platform;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RateLimiter {
  @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 3600000)
  public void cleanup() {
    db.update("DELETE FROM rate_bucket WHERE expires_at < now() - interval '1 day'");
  }

  private final JdbcTemplate db;

  public RateLimiter(JdbcTemplate db) {
    this.db = db;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = RateExceeded.class)
  public void check(String key, int limit) {
    Integer hits =
        db.queryForObject(
            "INSERT INTO rate_bucket(bucket_key,hits,expires_at) VALUES (?,1,now()+interval '15 minutes') ON CONFLICT(bucket_key) DO UPDATE SET hits=CASE WHEN rate_bucket.expires_at<now() THEN 1 ELSE rate_bucket.hits+1 END, expires_at=CASE WHEN rate_bucket.expires_at<now() THEN now()+interval '15 minutes' ELSE rate_bucket.expires_at END RETURNING hits",
            Integer.class,
            key);
    // Commit over-limit counters too; the exception is deliberately outside this transaction
    // boundary in caller.
    if (hits != null && hits > limit) throw new RateExceeded();
  }

  public static class RateExceeded extends RuntimeException {}
}
