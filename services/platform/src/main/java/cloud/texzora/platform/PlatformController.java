package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PlatformController {
  @org.springframework.beans.factory.annotation.Autowired RequestClient requestClient;
  final PlanRepository plans;
  final TenantRepository tenants;
  final LeadRepository leads;
  final SubscriptionRepository subscriptions;
  final AuditEventRepository events;
  final PlatformSettingRepository settings;
  final AdminIdentityRepository admins;
  final OwnerMembershipRepository memberships;
  final OwnerIdentityRepository owners;
  final ProvisioningService provisioning;
  final AuditService audit;
  final RateLimiter rates;
  final Secrets secrets;
  final org.springframework.security.crypto.password.PasswordEncoder encoder;

  public PlatformController(
      PlanRepository p,
      TenantRepository t,
      LeadRepository l,
      SubscriptionRepository s,
      AuditEventRepository e,
      PlatformSettingRepository st,
      AdminIdentityRepository a,
      OwnerMembershipRepository m,
      OwnerIdentityRepository o,
      ProvisioningService pr,
      AuditService au,
      RateLimiter r,
      Secrets sec,
      org.springframework.security.crypto.password.PasswordEncoder en) {
    plans = p;
    tenants = t;
    leads = l;
    subscriptions = s;
    events = e;
    settings = st;
    admins = a;
    memberships = m;
    owners = o;
    provisioning = pr;
    audit = au;
    rates = r;
    secrets = sec;
    encoder = en;
  }

  @GetMapping("/health")
  Map<String, String> health() {
    return Map.of("status", "up");
  }

  @GetMapping("/public/plans")
  List<Map<String, Object>> publicPlans() {
    return plans.findAll().stream()
        .filter(p -> p.publicVisible && p.pricePublished && "ACTIVE".equals(p.status))
        .sorted(Comparator.comparingInt(p -> p.displayOrder))
        .map(
            p -> {
              Map<String, Object> m = new LinkedHashMap<>();
              m.put("id", p.id);
              m.put("name", p.name);
              m.put("monthlyPrice", p.monthlyPrice);
              m.put("annualPrice", p.annualPrice);
              m.put("features", p.features);
              m.put("branchLimit", p.branchLimit);
              m.put("userLimit", p.userLimit);
              m.put("terminalLimit", p.terminalLimit);
              return m;
            })
        .toList();
  }

  record Demo(
      @NotBlank @Size(max = 120) String fullName,
      @NotBlank @Size(max = 120) String restaurantName,
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 40) String phone,
      @NotBlank @Size(max = 200) String location,
      @Min(1) @Max(10000) int branches,
      @Size(max = 100) String interestedPlan,
      @Size(max = 4000) String message,
      @Size(max = 200) String website,
      long startedAt) {}

  @PostMapping("/public/leads")
  @Transactional
  Map<String, Object> demo(@Valid @RequestBody Demo d, HttpServletRequest req) {
    rates.check("demo:" + requestClient.address(req), 5);
    if ((d.website != null && !d.website.isBlank())
        || d.startedAt > System.currentTimeMillis() - 2000
        || d.startedAt < System.currentTimeMillis() - 86400000)
      throw new Problem(400, "Please reload the form and try again.");
    Lead l = new Lead();
    l.fullName = d.fullName;
    l.restaurantName = d.restaurantName;
    l.email = d.email.toLowerCase(Locale.ROOT);
    l.phone = d.phone;
    l.location = d.location;
    l.branches = d.branches;
    l.interestedPlan = d.interestedPlan;
    l.message = d.message;
    l.status = "NEW";
    l.notes = "";
    leads.saveAndFlush(l);
    audit.record("Demo Requested", null, l.id.toString());
    return Map.of("id", l.id, "message", "Your demo request has been saved. We’ll be in touch.");
  }

  @GetMapping("/admin/overview")
  Map<String, Object> overview() {
    var all = tenants.findAll();
    var subs = subscriptions.findAll();
    LocalDate today = LocalDate.now(java.time.ZoneOffset.UTC);
    var effective =
        subs.stream()
            .filter(s -> !s.startDate.isAfter(today) && !s.endDate.isBefore(today))
            .toList();
    BigDecimal mrr =
        effective.stream()
            .filter(s -> s.status.equals("ACTIVE") && s.agreedPrice != null)
            .map(
                s ->
                    s.billingCycle.equals("ANNUAL")
                        ? s.agreedPrice.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP)
                        : s.agreedPrice)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    var out = new LinkedHashMap<String, Object>();
    out.put("totalRestaurants", all.size());
    out.put(
        "registrations",
        java.util.stream.IntStream.range(0, 14)
            .mapToObj(
                i -> {
                  var day = today.minusDays(13 - i);
                  return Map.of(
                      "date",
                      day.toString(),
                      "count",
                      all.stream()
                          .filter(
                              t ->
                                  t.createdAt
                                      .atZone(java.time.ZoneOffset.UTC)
                                      .toLocalDate()
                                      .equals(day))
                          .count());
                })
            .toList());
    out.put("activeRestaurants", all.stream().filter(t -> t.status.equals("ACTIVE")).count());
    out.put("trialAccounts", effective.stream().filter(s -> s.status.equals("TRIAL")).count());
    out.put("suspendedRestaurants", all.stream().filter(t -> t.status.equals("SUSPENDED")).count());
    out.put(
        "activeSubscriptions", effective.stream().filter(s -> s.status.equals("ACTIVE")).count());
    out.put("monthlyRecurringRevenue", mrr);
    out.put(
        "pendingDemoRequests",
        leads.findAll().stream().filter(l -> l.status.equals("NEW")).count());
    out.put(
        "recentClients",
        all.stream()
            .sorted(Comparator.comparing((Tenant t) -> t.createdAt).reversed())
            .limit(5)
            .toList());
    out.put(
        "recentActivities",
        events.findAll().stream()
            .sorted(Comparator.comparing((AuditEvent e) -> e.createdAt).reversed())
            .limit(8)
            .toList());
    out.put(
        "expirations",
        subs.stream()
            .filter(s -> !s.endDate.isBefore(today) && s.endDate.isBefore(today.plusDays(30)))
            .toList());
    return out;
  }

  @GetMapping("/admin/systems")
  List<Map<String, String>> systems() {
    return List.of(
        Map.of(
            "id", "restaurant-pos", "name", "Restaurant POS", "status", "AVAILABLE_FOR_MANAGEMENT"),
        Map.of("id", "hr", "name", "HR Management", "status", "COMING_LATER"),
        Map.of("id", "retail", "name", "Retail POS", "status", "COMING_LATER"));
  }

  @GetMapping("/admin/clients")
  Map<String, Object> clients(
      @RequestParam(defaultValue = "") String search,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "createdAt") String sort,
      @RequestParam(defaultValue = "desc") String direction,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "10") int size) {
    var list =
        tenants.findAll().stream()
            .filter(
                t ->
                    (t.restaurantName + " " + t.email + " " + t.slug + " " + t.ownerName)
                            .toLowerCase(Locale.ROOT)
                            .contains(search.toLowerCase(Locale.ROOT))
                        && (status.isBlank() || t.status.equals(status)))
            .sorted(
                sort.equals("restaurantName")
                    ? Comparator.comparing(t -> t.restaurantName)
                    : Comparator.comparing(t -> t.createdAt))
            .toList();
    if (direction.equals("desc")) {
      list = new ArrayList<>(list);
      Collections.reverse(list);
    }
    int limit = Math.max(1, Math.min(100, size));
    int from = Math.min(list.size(), Math.max(0, page) * limit);
    return Map.of(
        "items",
        list.subList(from, Math.min(list.size(), from + limit)),
        "total",
        list.size(),
        "page",
        Math.max(0, page));
  }

  @GetMapping("/admin/slugs/{slug}")
  Map<String, Object> slug(@PathVariable String slug) {
    String normalized = ProvisioningService.normalizeSlug(slug);
    return Map.of("slug", normalized, "available", provisioning.available(normalized));
  }

  @PostMapping("/admin/clients")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  Map<String, Object> create(
      @Valid @RequestBody ProvisioningService.CreateClient c,
      @RequestHeader("Idempotency-Key") String key) {
    return provisioning.create(c, key);
  }

  @GetMapping("/admin/clients/{id}")
  Map<String, Object> client(@PathVariable UUID id) {
    var t = tenants.findById(id).orElseThrow(() -> new Problem(404, "Restaurant not found."));
    return Map.of(
        "tenant",
        t,
        "subscription",
        subscriptions.findAll().stream().filter(s -> s.tenantId.equals(id)).toList(),
        "memberships",
        memberships.findAll().stream()
            .filter(m -> m.tenantId.equals(id))
            .map(
                m -> {
                  var o = owners.findById(m.ownerId).orElseThrow();
                  return Map.of(
                      "id",
                      o.id,
                      "name",
                      t.ownerName,
                      "email",
                      o.email,
                      "username",
                      o.username,
                      "status",
                      o.status,
                      "role",
                      m.role);
                })
            .toList(),
        "activity",
        events.findAll().stream()
            .filter(e -> id.equals(e.tenantId))
            .sorted(Comparator.comparing((AuditEvent e) -> e.createdAt).reversed())
            .toList());
  }

  record ClientEdit(
      @NotBlank @Size(max = 120) String restaurantName,
      @NotBlank @Email String email,
      @NotBlank @Size(max = 40) String phone,
      @NotBlank @Size(max = 500) String address,
      @NotBlank @Size(max = 100) String city,
      @NotBlank @Size(max = 100) String country,
      @Min(0) long version) {}

  @PutMapping("/admin/clients/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Tenant edit(@PathVariable UUID id, @Valid @RequestBody ClientEdit d) {
    var t = tenants.findById(id).orElseThrow(() -> new Problem(404, "Restaurant not found."));
    if (t.version != d.version) throw new Problem(409, "This record has changed. Reload it.");
    t.restaurantName = d.restaurantName;
    t.email = d.email;
    t.phone = d.phone;
    t.address = d.address;
    t.city = d.city;
    t.country = d.country;
    audit.record("Client Updated", id, "Profile fields updated");
    return tenants.save(t);
  }

  record Status(@Pattern(regexp = "PREPARED|ACTIVE|SUSPENDED|ARCHIVED") @NotNull String status) {}

  @PostMapping("/admin/clients/{id}/status")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Tenant status(@PathVariable UUID id, @Valid @RequestBody Status d) {
    var t = tenants.findById(id).orElseThrow(() -> new Problem(404, "Restaurant not found."));
    t.status = d.status;
    audit.record(
        d.status.equals("SUSPENDED")
            ? "Account Suspended"
            : d.status.equals("ACTIVE") ? "Account Reactivated" : "Account Status Changed",
        id,
        d.status);
    return tenants.save(t);
  }

  @PostMapping("/admin/clients/{id}/invitation")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Map<String, String> invite(@PathVariable UUID id) {
    var member =
        memberships.findAll().stream()
            .filter(m -> m.tenantId.equals(id) && m.role.equals("OWNER"))
            .findFirst()
            .orElseThrow(() -> new Problem(404, "Owner not found."));
    return Map.of("activationToken", provisioning.issueInvitation(member.ownerId));
  }

  @GetMapping("/admin/plans")
  List<Plan> plans() {
    return plans.findAll().stream().sorted(Comparator.comparingInt(p -> p.displayOrder)).toList();
  }

  record PlanInput(
      @NotBlank @Size(max = 80) String name,
      @DecimalMin("0") BigDecimal monthlyPrice,
      @DecimalMin("0") BigDecimal annualPrice,
      @Size(max = 5000) String features,
      @Min(1) int branchLimit,
      @Min(1) int userLimit,
      @Min(1) int terminalLimit,
      @Pattern(regexp = "DRAFT|ACTIVE|ARCHIVED") @NotNull String status,
      @Min(0) int displayOrder,
      boolean publicVisible,
      boolean pricePublished,
      @Min(0) long version) {}

  @PostMapping("/admin/plans")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Plan newPlan(@Valid @RequestBody PlanInput d) {
    return savePlan(new Plan(), d);
  }

  @PutMapping("/admin/plans/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Plan updatePlan(@PathVariable UUID id, @Valid @RequestBody PlanInput d) {
    var p = plans.findById(id).orElseThrow(() -> new Problem(404, "Plan not found."));
    if (p.version != d.version) throw new Problem(409, "This plan has changed. Reload it.");
    return savePlan(p, d);
  }

  private Plan savePlan(Plan p, PlanInput d) {
    p.name = d.name;
    p.monthlyPrice = d.monthlyPrice;
    p.annualPrice = d.annualPrice;
    p.features = d.features;
    p.branchLimit = d.branchLimit;
    p.userLimit = d.userLimit;
    p.terminalLimit = d.terminalLimit;
    p.status = d.status;
    p.displayOrder = d.displayOrder;
    p.publicVisible = d.publicVisible;
    p.pricePublished = d.pricePublished;
    audit.record("Plan Updated", null, p.name + "; published=" + p.pricePublished);
    return plans.save(p);
  }

  @GetMapping("/admin/subscriptions")
  List<Subscription> subscriptions() {
    return subscriptions.findAll();
  }

  record SubscriptionInput(
      @NotNull UUID planId,
      @Pattern(regexp = "MONTHLY|ANNUAL") @NotNull String billingCycle,
      @NotNull LocalDate startDate,
      @NotNull LocalDate endDate,
      @Pattern(regexp = "TRIAL|ACTIVE|SUSPENDED|EXPIRED|CANCELLED") @NotNull String status,
      @Min(0) @Max(90) int trialDays,
      @Size(max = 2000) String featureAllowances,
      @Min(0) long version) {}

  @PutMapping("/admin/subscriptions/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Subscription subscription(@PathVariable UUID id, @Valid @RequestBody SubscriptionInput d) {
    var s =
        subscriptions.findById(id).orElseThrow(() -> new Problem(404, "Subscription not found."));
    if (s.version != d.version) throw new Problem(409, "This subscription has changed. Reload it.");
    var p = plans.findById(d.planId).orElseThrow(() -> new Problem(400, "Plan not found."));
    if (!p.status.equals("ACTIVE")
        || d.endDate.isBefore(d.startDate)
        || d.startDate.plusDays(d.trialDays).isAfter(d.endDate))
      throw new Problem(400, "Check plan status, dates and trial length.");
    s.planId = p.id;
    s.billingCycle = d.billingCycle;
    s.startDate = d.startDate;
    s.endDate = d.endDate;
    s.status = d.status;
    s.trialDays = d.trialDays;
    s.featureAllowances = d.featureAllowances;
    s.agreedPrice = d.billingCycle.equals("ANNUAL") ? p.annualPrice : p.monthlyPrice;
    audit.record("Subscription Changed", s.tenantId, "Plan " + p.id + "; status " + s.status);
    return subscriptions.save(s);
  }

  @GetMapping("/admin/leads")
  List<Lead> leads(
      @RequestParam(defaultValue = "") String search,
      @RequestParam(defaultValue = "") String status) {
    return leads.findAll().stream()
        .filter(
            l ->
                (l.restaurantName + " " + l.fullName + " " + l.email)
                        .toLowerCase(Locale.ROOT)
                        .contains(search.toLowerCase(Locale.ROOT))
                    && (status.isBlank() || l.status.equals(status)))
        .sorted(Comparator.comparing((Lead l) -> l.createdAt).reversed())
        .toList();
  }

  record LeadInput(
      @Pattern(regexp = "NEW|CONTACTED|QUALIFIED|DEMO_SCHEDULED|CONVERTED|CLOSED") @NotNull
          String status,
      @Size(max = 10000) String notes,
      @Min(0) long version) {}

  @PutMapping("/admin/leads/{id}")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Lead lead(@PathVariable UUID id, @Valid @RequestBody LeadInput d) {
    var l = leads.findById(id).orElseThrow(() -> new Problem(404, "Lead not found."));
    if (l.version != d.version) throw new Problem(409, "Lead changed. Reload it.");
    if (d.status.equals("CONVERTED") && l.convertedTenantId == null)
      throw new Problem(400, "Convert this lead through restaurant onboarding first.");
    l.status = d.status;
    l.notes = d.notes;
    audit.record("Lead Updated", null, l.id.toString() + "; " + l.status);
    return leads.save(l);
  }

  @PostMapping("/admin/leads/{id}/convert")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  Map<String, Object> convert(
      @PathVariable UUID id,
      @Valid @RequestBody ProvisioningService.CreateClient c,
      @RequestHeader("Idempotency-Key") String key) {
    var l = leads.findById(id).orElseThrow(() -> new Problem(404, "Lead not found."));
    if (l.convertedTenantId != null) {
      var prior = tenants.findById(l.convertedTenantId).orElseThrow();
      if (!key.equals(prior.idempotencyKey))
        throw new Problem(409, "This lead is already converted.");
      return provisioning.create(c, key);
    }
    var result = provisioning.create(c, key);
    var t = (Tenant) result.get("tenant");
    l.convertedTenantId = t.id;
    l.status = "CONVERTED";
    leads.save(l);
    audit.record("Lead Converted", t.id, l.id.toString());
    return result;
  }

  @GetMapping("/admin/activities")
  List<AuditEvent> activities(
      @RequestParam(defaultValue = "") String search,
      @RequestParam(defaultValue = "") String type,
      @RequestParam(required = false) UUID tenantId) {
    return events.findAll().stream()
        .filter(
            e ->
                (e.eventType + " " + e.actor + " " + e.metadata)
                        .toLowerCase(Locale.ROOT)
                        .contains(search.toLowerCase(Locale.ROOT))
                    && (type.isBlank() || e.eventType.equals(type))
                    && (tenantId == null || tenantId.equals(e.tenantId)))
        .sorted(Comparator.comparing((AuditEvent e) -> e.createdAt).reversed())
        .toList();
  }

  @GetMapping("/admin/settings")
  List<PlatformSetting> settings() {
    return settings.findAll();
  }

  record SettingInput(
      @Pattern(regexp = "platform_name|support_email|onboarding_note") @NotNull String key,
      @NotNull @Size(max = 2000) String value) {}

  @PutMapping("/admin/settings")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  PlatformSetting setting(@Valid @RequestBody SettingInput d) {
    var s =
        settings.findAll().stream()
            .filter(x -> x.settingKey.equals(d.key))
            .findFirst()
            .orElseGet(PlatformSetting::new);
    s.settingKey = d.key;
    s.settingValue = d.value;
    audit.record("Settings Updated", null, d.key);
    return settings.save(s);
  }

  @GetMapping("/admin/users")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  List<AdminIdentity> users() {
    return admins.findAll();
  }

  record AdminInput(
      @Email @NotBlank String email,
      @NotBlank @Pattern(regexp = "[a-zA-Z0-9_.-]{3,40}") String username,
      @Size(min = 16, max = 72) @NotNull String password,
      @Pattern(regexp = "[A-Z2-7]{32,64}") @NotNull String totpSecret,
      @Pattern(regexp = "SUPER_ADMIN|SUPPORT") @NotNull String role) {}

  @PostMapping("/admin/users")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  AdminIdentity admin(@Valid @RequestBody AdminInput d) {
    var a = new AdminIdentity();
    a.email = d.email.toLowerCase(Locale.ROOT);
    a.username = d.username.toLowerCase(Locale.ROOT);
    a.passwordHash = encoder.encode(d.password);
    a.totpSecret = secrets.encrypt(d.totpSecret);
    a.role = d.role;
    a.enabled = true;
    a.lastTotpStep = -1;
    audit.record("Admin Created", null, a.email + "; MFA required");
    return admins.save(a);
  }

  record AdminStatus(boolean enabled) {}

  @PostMapping("/admin/users/{id}/status")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  AdminIdentity adminStatus(
      @PathVariable UUID id,
      @Valid @RequestBody AdminStatus d,
      org.springframework.security.core.Authentication auth) {
    var a = admins.findById(id).orElseThrow(() -> new Problem(404, "Admin not found."));
    if (a.email.equals(auth.getName()))
      throw new Problem(400, "You cannot disable your own account.");
    a.enabled = d.enabled;
    audit.record("Admin Status Changed", null, a.email + "; enabled=" + a.enabled);
    return admins.save(a);
  }
}
