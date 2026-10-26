package cloud.texzora.platform;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SubscriptionLifecycle {
  private final JdbcTemplate db;
  public SubscriptionLifecycle(JdbcTemplate db) { this.db = db; }

  @org.springframework.scheduling.annotation.Scheduled(fixedDelay=60000, initialDelay=60000)
  @Transactional
  public void refresh() {
    // Same UTC date boundary as POS authorization. Never reactivate suspended/cancelled accounts.
    db.update("update subscription set status='EXPIRED',version=version+1 where status in ('ACTIVE','TRIAL') and end_date < (now() at time zone 'UTC')::date");
    db.update("update subscription set status='ACTIVE',version=version+1 where status='TRIAL' and start_date + trial_days <= (now() at time zone 'UTC')::date and end_date >= (now() at time zone 'UTC')::date");
  }
}
