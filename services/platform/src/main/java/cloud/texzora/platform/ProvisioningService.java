package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProvisioningService {
  static final Set<String> RESERVED =
      Set.of(
          "www",
          "admin",
          "api",
          "app",
          "mail",
          "support",
          "help",
          "status",
          "billing",
          "restaurantpos",
          "texzora",
          "test",
          "demo",
          "root",
          "login",
          "static",
          "assets",
          "system",
          "localhost",
          "security",
          "autodiscover");
  final TenantRepository tenants;
  final PlanRepository plans;
  final SubscriptionRepository subscriptions;
  final OwnerIdentityRepository owners;
  final OwnerMembershipRepository memberships;
  final BranchRepository branches;
  final HostnameReservationRepository hostnames;
  final OneTimeTokenRepository tokens;
  final AuditService audit;
  final Secrets secrets;

  public ProvisioningService(
      TenantRepository t,
      PlanRepository p,
      SubscriptionRepository s,
      OwnerIdentityRepository o,
      OwnerMembershipRepository m,
      BranchRepository b,
      HostnameReservationRepository h,
      OneTimeTokenRepository token,
      AuditService a,
      Secrets sec) {
    tenants = t;
    plans = p;
    subscriptions = s;
    owners = o;
    memberships = m;
    branches = b;
    hostnames = h;
    tokens = token;
    audit = a;
    secrets = sec;
  }

  public record CreateClient(
      @NotBlank @Size(max = 120) String restaurantName,
      @NotBlank @Size(max = 80) String restaurantType,
      @Email @NotBlank @Size(max = 254) String email,
      @NotBlank @Size(max = 40) String phone,
      @NotBlank @Size(max = 500) String address,
      @NotBlank @Size(max = 100) String city,
      @NotBlank @Size(max = 100) String country,
      @Size(max = 280000) String logoData,
      @NotBlank @Size(max = 120) String ownerName,
      @Email @NotBlank @Size(max = 254) String ownerEmail,
      @Pattern(regexp = "[a-zA-Z0-9_.-]{3,40}") @NotNull String ownerUsername,
      @Size(max = 40) String ownerPhone,
      @NotBlank String slug,
      @NotNull UUID planId,
      @Pattern(regexp = "MONTHLY|ANNUAL") @NotNull String billingCycle,
      @NotNull LocalDate startDate,
      @NotNull LocalDate endDate,
      @Min(0) @Max(90) int trialDays,
      @Size(max = 2000) String featureAllowances) {}

  public static String normalizeSlug(String slug) {
    String s = slug.trim().toLowerCase(Locale.ROOT);
    if (!s.matches("[a-z][a-z0-9-]{2,39}")
        || s.endsWith("-")
        || s.contains("--")
        || RESERVED.contains(s))
      throw new Problem(
          400, "Use 3–40 lowercase letters, numbers or single hyphens. This name may be reserved.");
    return s;
  }

  public boolean available(String slug) {
    String s = normalizeSlug(slug);
    return tenants.findAll().stream().noneMatch(t -> t.slug.equals(s));
  }

  @Transactional
  public Map<String, Object> create(CreateClient c, String key) {
    if (key == null || !key.matches("[a-zA-Z0-9-]{16,80}"))
      throw new Problem(400, "A valid idempotency key is required.");
    String fingerprint = secrets.hash(c.toString());
    var existing = tenants.findAll().stream().filter(t -> key.equals(t.idempotencyKey)).findFirst();
    if (existing.isPresent()) {
      if (!fingerprint.equals(existing.get().requestHash))
        throw new Problem(409, "The retry key belongs to a different request.");
      return Map.of("tenant", existing.get(), "replayed", true);
    }
    String slug = normalizeSlug(c.slug);
    if (!available(slug)) throw new Problem(409, "This subdomain is already reserved.");
    Plan plan =
        plans.findById(c.planId).orElseThrow(() -> new Problem(400, "Choose a valid plan."));
    if (!plan.status.equals("ACTIVE"))
      throw new Problem(400, "This plan is not active. Activate a plan first.");
    if (c.endDate.isBefore(c.startDate) || c.startDate.plusDays(c.trialDays).isAfter(c.endDate))
      throw new Problem(400, "Check subscription dates and trial length.");
    if (c.logoData != null
        && !c.logoData.isBlank()
        && !c.logoData.matches("data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+"))
      throw new Problem(400, "Use a PNG, JPEG or WebP logo under 200 KB.");
    if (c.logoData != null
        && !c.logoData.isBlank()
        && java.util.Base64.getDecoder()
                .decode(c.logoData.substring(c.logoData.indexOf(",") + 1))
                .length
            > 200000) throw new Problem(400, "Logo must be under 200 KB.");
    Tenant t = new Tenant();
    t.restaurantName = c.restaurantName.trim();
    t.restaurantType = c.restaurantType;
    t.email = c.email.toLowerCase(Locale.ROOT);
    t.phone = c.phone;
    t.address = c.address;
    t.city = c.city;
    t.country = c.country;
    t.logoData = c.logoData;
    t.slug = slug;
    t.ownerName = c.ownerName;
    t.ownerEmail = c.ownerEmail.toLowerCase(Locale.ROOT);
    t.ownerUsername = c.ownerUsername.toLowerCase(Locale.ROOT);
    t.ownerPhone = c.ownerPhone;
    t.status = "PREPARED";
    t.provisioningStatus = "PREPARED_FOR_PHASE_3";
    t.idempotencyKey = key;
    t.requestHash = fingerprint;
    tenants.saveAndFlush(t);
    OwnerIdentity owner = new OwnerIdentity();
    owner.email = t.ownerEmail;
    owner.username = t.ownerUsername;
    owner.status = "INVITED";
    owners.saveAndFlush(owner);
    var member = new OwnerMembership();
    member.tenantId = t.id;
    member.ownerId = owner.id;
    member.role = "OWNER";
    memberships.save(member);
    var branch = new Branch();
    branch.tenantId = t.id;
    branch.name = "Primary branch";
    branch.address = t.address;
    branches.save(branch);
    var hostname = new HostnameReservation();
    hostname.tenantId = t.id;
    hostname.hostname = slug + ".restaurantpos.texzora.cloud";
    hostnames.save(hostname);
    var sub = new Subscription();
    sub.tenantId = t.id;
    sub.planId = plan.id;
    sub.billingCycle = c.billingCycle;
    sub.startDate = c.startDate;
    sub.endDate = c.endDate;
    sub.trialDays = c.trialDays;
    sub.featureAllowances = c.featureAllowances;
    sub.status = c.trialDays > 0 ? "TRIAL" : "ACTIVE";
    sub.agreedPrice = c.billingCycle.equals("ANNUAL") ? plan.annualPrice : plan.monthlyPrice;
    subscriptions.save(sub);
    String raw = issueInvitation(owner.id);
    audit.record("Client Created", t.id, "Prepared for Phase 3; no POS deployment");
    audit.record("Plan Assigned", t.id, plan.id.toString());
    return Map.of("tenant", t, "activationToken", raw, "replayed", false);
  }

  public String issueInvitation(UUID ownerId) {
    tokens.findAll().stream()
        .filter(
            t -> t.identityId.equals(ownerId) && t.purpose.equals("OWNER_ACTIVATION") && !t.used)
        .forEach(
            t -> {
              t.used = true;
              tokens.save(t);
            });
    var token = new OneTimeToken();
    String raw = secrets.token();
    token.tokenHash = secrets.hash(raw);
    token.identityId = ownerId;
    token.purpose = "OWNER_ACTIVATION";
    token.expiresAt = Instant.now().plusSeconds(86400);
    tokens.save(token);
    audit.record("Owner Invitation Created", null, "Expires in 24 hours; token omitted");
    return raw;
  }
}
