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
public class SubscriptionController {
  private final PlanRepository plans;
  private final SubscriptionRepository subscriptions;
  private final AuditService audit;

  public SubscriptionController(
      PlanRepository plans, SubscriptionRepository subscriptions, AuditService audit) {
    this.plans = plans;
    this.subscriptions = subscriptions;
    this.audit = audit;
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
}
