package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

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
public class ClientController {
  private final TenantRepository tenants;
  private final SubscriptionRepository subscriptions;
  private final AuditEventRepository events;
  private final OwnerMembershipRepository memberships;
  private final OwnerIdentityRepository owners;
  private final ProvisioningService provisioning;
  private final AuditService audit;
  private final OwnerInvitations invitations;

  public ClientController(
      TenantRepository tenants,
      SubscriptionRepository subscriptions,
      AuditEventRepository events,
      OwnerMembershipRepository memberships,
      OwnerIdentityRepository owners,
      ProvisioningService provisioning,
      AuditService audit,
      OwnerInvitations invitations) {
    this.tenants = tenants;
    this.subscriptions = subscriptions;
    this.events = events;
    this.memberships = memberships;
    this.owners = owners;
    this.provisioning = provisioning;
    this.audit = audit;
    this.invitations = invitations;
  }

  @GetMapping("/admin/clients")
  Map<String, Object> clients(
      @RequestParam(defaultValue = "") String search,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "createdAt") String sort,
      @RequestParam(defaultValue = "desc") String direction,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "10") int size) {
    if (page < 0 || page > 1000000) throw new Problem(400, "Choose a valid page.");
    var order =
        org.springframework.data.domain.Sort.by(
                direction.equals("desc")
                    ? org.springframework.data.domain.Sort.Direction.DESC
                    : org.springframework.data.domain.Sort.Direction.ASC,
                sort.equals("restaurantName") ? "restaurantName" : "createdAt")
            .and(org.springframework.data.domain.Sort.by("id"));
    var result =
        tenants.search(
            search,
            status,
            org.springframework.data.domain.PageRequest.of(
                page, Math.max(1, Math.min(100, size)), order));
    return Map.of("items", result.getContent(), "total", result.getTotalElements(), "page", page);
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
  OwnerInvitations.Invitation invite(@PathVariable UUID id) {
    var member =
        memberships.findAll().stream()
            .filter(m -> m.tenantId.equals(id) && m.role.equals("OWNER"))
            .findFirst()
            .orElseThrow(() -> new Problem(404, "Owner not found."));
    return invitations.issue(id, member.ownerId);
  }
}
