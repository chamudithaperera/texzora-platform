package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Resolve only an exact reserved hostname; forwarded headers never establish tenant identity. */
@Service
public class PosAccess {
  private final EntityManager em;
  private final String domain;
  public PosAccess(EntityManager em, @Value("${texzora.pos-domain:restaurantpos.texzora.cloud}") String domain) {
    this.em = em;
    this.domain = domain;
  }

  public Tenant tenant(HttpServletRequest request) {
    String host = request.getHeader("Host");
    if (host == null || !host.toLowerCase(Locale.ROOT).matches("[a-z][a-z0-9-]{2,39}\\." + java.util.regex.Pattern.quote(domain)))
      throw new Problem(400, "Use a registered restaurant hostname.");
    var matches = em.createQuery("select t from Tenant t, HostnameReservation h where h.tenantId=t.id and h.hostname=:host", Tenant.class)
        .setParameter("host", host.toLowerCase(Locale.ROOT)).getResultList();
    if (matches.size() != 1) throw new Problem(404, "Restaurant not found.");
    var tenant = matches.get(0);
    if (!Set.of("PREPARED", "ACTIVE").contains(tenant.status)) throw new Problem(403, "Restaurant access is suspended.");
    // PREPARED_FOR_PHASE_3 is the existing transactional provisioning result, not a new registry.
    if (!Set.of("PREPARED_FOR_PHASE_3", "READY", "ACTIVE").contains(tenant.provisioningStatus))
      throw new Problem(403, "Restaurant provisioning is incomplete.");
    var today = LocalDate.now(ZoneOffset.UTC);
    Long subscriptions = em.createQuery("select count(s) from Subscription s where s.tenantId=:tenant and s.status in ('ACTIVE','TRIAL') and s.startDate<=:today and s.endDate>=:today", Long.class)
        .setParameter("tenant", tenant.id).setParameter("today", today).getSingleResult();
    if (subscriptions != 1) throw new Problem(403, "An active subscription is required.");
    return tenant;
  }

  public OwnerIdentity member(Tenant tenant, String principal) {
    if (principal == null || !principal.startsWith("pos:")) throw new Problem(401, "Please sign in.");
    String[] parts = principal.split(":");
    if (parts.length != 3 || !parts[1].equals(tenant.id.toString())) throw new Problem(403, "Session belongs to another restaurant.");
    var owners = em.createQuery("select o from OwnerIdentity o, OwnerMembership m where m.ownerId=o.id and m.tenantId=:tenant and o.id=:owner and o.status='ACTIVE' and m.role='OWNER'", OwnerIdentity.class)
        .setParameter("tenant", tenant.id).setParameter("owner", UUID.fromString(parts[2])).getResultList();
    if (owners.size() != 1) throw new Problem(403, "Restaurant membership is inactive.");
    return owners.get(0);
  }
}
