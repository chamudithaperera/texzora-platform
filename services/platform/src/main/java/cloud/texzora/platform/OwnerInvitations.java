package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OwnerInvitations {
  private final EntityManager em;
  private final Secrets secrets;
  private final AuditService audit;
  private final String domain;
  private final String protocol;
  private final String port;

  public OwnerInvitations(EntityManager em, Secrets secrets, AuditService audit,
      @Value("${texzora.pos-domain:restaurantpos.texzora.cloud}") String domain,
      @Value("${texzora.pos-public-protocol:https}") String protocol,
      @Value("${texzora.pos-public-port:}") String port) {
    this.em = em; this.secrets = secrets; this.audit = audit;
    this.domain = domain; this.protocol = protocol; this.port = port;
    if (!Set.of("http", "https").contains(protocol) || !port.matches("[0-9]{0,5}"))
      throw new IllegalArgumentException("Invalid POS public URL configuration");
  }

  public String hostname(String slug) { return slug + "." + domain; }

  public record Invitation(String activationToken, String activationUrl, Instant expiresAt) {}

  @Transactional
  public Invitation issue(UUID tenantId, UUID ownerId) {
    // Serialize issuance and activation on the identity, always before locking tokens.
    var owner = em.find(OwnerIdentity.class, ownerId, LockModeType.PESSIMISTIC_WRITE);
    if (owner == null) throw new Problem(404, "Owner not found.");
    if (!"INVITED".equals(owner.status))
      throw new Problem(409, "This owner is already active or unavailable. Use restaurant sign-in.");
    var membership = em.createQuery("select count(m) from OwnerMembership m where m.tenantId=:tenant and m.ownerId=:owner and m.role='OWNER'", Long.class)
        .setParameter("tenant", tenantId).setParameter("owner", ownerId).getSingleResult();
    if (membership != 1) throw new Problem(404, "Owner membership not found.");
    var hosts = em.createQuery("select h.hostname from HostnameReservation h where h.tenantId=:tenant", String.class)
        .setParameter("tenant", tenantId).getResultList();
    if (hosts.size() != 1 || !hosts.get(0).matches("[a-z][a-z0-9-]{2,39}\\." + java.util.regex.Pattern.quote(domain)))
      throw new Problem(409, "Restaurant hostname is not configured.");
    em.createQuery("update OneTimeToken t set t.used=true, t.version=t.version+1 where t.identityId=:owner and t.purpose='OWNER_ACTIVATION' and t.used=false")
        .setParameter("owner", ownerId).executeUpdate();
    var token = new OneTimeToken();
    String raw = secrets.token();
    token.tokenHash = secrets.hash(raw); token.identityId = ownerId; token.tenantId = tenantId;
    token.purpose = "OWNER_ACTIVATION"; token.expiresAt = Instant.now().plusSeconds(86400);
    em.persist(token);
    audit.record("Owner Invitation Created", tenantId, "Expires in 24 hours; token omitted");
    return new Invitation(raw, protocol + "://" + hosts.get(0) + (port.isBlank() ? "" : ":" + port) + "/activate#token=" + raw, token.expiresAt);
  }
}
