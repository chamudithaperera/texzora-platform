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
public class LeadController {
  private final TenantRepository tenants;
  private final LeadRepository leads;
  private final ProvisioningService provisioning;
  private final AuditService audit;

  public LeadController(
      TenantRepository tenants,
      LeadRepository leads,
      ProvisioningService provisioning,
      AuditService audit) {
    this.tenants = tenants;
    this.leads = leads;
    this.provisioning = provisioning;
    this.audit = audit;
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
}
