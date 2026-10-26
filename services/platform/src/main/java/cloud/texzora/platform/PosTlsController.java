package cloud.texzora.platform;

import jakarta.persistence.EntityManager;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Caddy's on-demand certificate permission check; never permits arbitrary customer input. */
@RestController
public class PosTlsController {
  private final EntityManager em;
  private final String domain;
  public PosTlsController(EntityManager em,
      @Value("${texzora.pos-domain:restaurantpos.texzora.cloud}") String domain) {
    this.em = em;
    this.domain = domain;
  }

  @GetMapping("/api/public/pos/tls-authorization")
  @Transactional(readOnly=true)
  public ResponseEntity<Void> authorize(@RequestParam(defaultValue="") String domain) {
    String hostname = domain.toLowerCase(Locale.ROOT);
    if (hostname.length() > 253 || !hostname.matches("[a-z][a-z0-9-]{2,39}\\." + java.util.regex.Pattern.quote(this.domain)))
      return ResponseEntity.status(403).build();
    Long allowed = em.createQuery("select count(h) from HostnameReservation h, Tenant t where h.tenantId=t.id and h.hostname=:hostname and t.status in ('PREPARED','ACTIVE','SUSPENDED') and t.provisioningStatus in ('PREPARED_FOR_PHASE_3','READY','ACTIVE')", Long.class)
        .setParameter("hostname", hostname).getSingleResult();
    // Suspended/expired subscriptions still need HTTPS to display a clear access message.
    return ResponseEntity.status(allowed == 1 ? 200 : 403).build();
  }
}
