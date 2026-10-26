package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Resolve the path slug against the tenant registry; headers never select a tenant. */
@Service
public class PosAccess {
  private final EntityManager em;
  private final String domain;
  public PosAccess(EntityManager em, @Value("${texzora.pos-domain:restaurantpos.texzora.cloud}") String domain) {
    this.em = em;
    this.domain = domain;
  }

  public Tenant tenant(HttpServletRequest request, String slug) {
    String host = request.getHeader("Host");
    if (host == null || !host.equalsIgnoreCase(domain))
      throw new Problem(400, "Use the restaurant POS product hostname.");
    for (String header : List.of("X-Tenant-ID", "X-Tenant-Slug", "X-Restaurant-Slug", "X-Forwarded-Host")) {
      if (request.getHeader(header) != null) throw new Problem(400, "Conflicting routing headers.");
    }
    if (slug == null || !slug.equals(ProvisioningService.normalizeSlug(slug)))
      throw new Problem(400, "Invalid restaurant slug.");
    var matches = em.createQuery("select t from Tenant t where t.slug=:slug", Tenant.class)
        .setParameter("slug", slug).getResultList();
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
