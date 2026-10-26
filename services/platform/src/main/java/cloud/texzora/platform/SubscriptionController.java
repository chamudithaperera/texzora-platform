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
      @Pattern(regexp = "MONTHLY|ANNUAL") String billingCycle,
      @NotNull LocalDate startDate,
      LocalDate endDate,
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
    if (!p.status.equals("ACTIVE")) throw new Problem(400, "Choose an active plan.");
    var term = SubscriptionTerms.calculate(p, d.startDate, d.trialDays, d.billingCycle, d.endDate);
    s.planId = p.id;
    s.billingCycle = term.cycle();
    s.startDate = d.startDate;
    s.endDate = term.endDate();
    s.status = d.status;
    if (Set.of("ACTIVE", "TRIAL").contains(s.status)) {
      s.status = SubscriptionTerms.currentStatus(d.startDate, term);
    }
    s.trialDays = term.trialDays();
    s.featureAllowances = d.featureAllowances;
    s.agreedPrice = term.price();
    audit.record("Subscription Changed", s.tenantId, "Plan " + p.id + "; status " + s.status);
    return subscriptions.save(s);
  }
}
