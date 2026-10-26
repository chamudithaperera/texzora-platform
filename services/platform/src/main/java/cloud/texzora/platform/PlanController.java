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
public class PlanController {
  private final PlanRepository plans;
  private final AuditService audit;

  public PlanController(PlanRepository plans, AuditService audit) {
    this.plans = plans;
    this.audit = audit;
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
      @Min(0) long version,
      @Pattern(regexp = "TRIAL|MONTHLY|ANNUAL") String billingPeriod) {}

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
    if (p.catalogKey != null && !Objects.equals(p.billingPeriod, d.billingPeriod))
      throw new Problem(400, "Catalog plan billing periods cannot be changed. Choose the matching monthly or yearly plan.");
    p.billingPeriod = d.billingPeriod;
    p.name = d.name;
    p.monthlyPrice = "TRIAL".equals(p.billingPeriod) ? BigDecimal.ZERO : d.monthlyPrice;
    p.annualPrice = "TRIAL".equals(p.billingPeriod) ? null : d.annualPrice;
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
}
