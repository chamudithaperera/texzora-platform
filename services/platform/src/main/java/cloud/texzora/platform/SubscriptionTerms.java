package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/** End dates are inclusive; renewal/expiry is the following date at midnight UTC. */
public final class SubscriptionTerms {
  private SubscriptionTerms() {}
  public record Term(String cycle, int trialDays, LocalDate endDate, BigDecimal price) {}

  public static String currentStatus(LocalDate start, Term term) {
    var today = LocalDate.now(java.time.ZoneOffset.UTC);
    if (term.endDate().isBefore(today)) return "EXPIRED";
    return term.trialDays() > 0 && start.plusDays(term.trialDays()).isAfter(today) ? "TRIAL" : "ACTIVE";
  }

  public static Term calculate(Plan plan, LocalDate start, int trial, String requestedCycle, LocalDate requestedEnd) {
    if (start == null || trial < 0 || trial > 90) throw new Problem(400, "Check start date and trial days.");
    if ("TRIAL".equals(plan.billingPeriod)) return new Term("MONTHLY", 7, start.plusDays(6), BigDecimal.ZERO);
    String cycle = plan.billingPeriod == null ? requestedCycle : plan.billingPeriod;
    if (!"MONTHLY".equals(cycle) && !"ANNUAL".equals(cycle)) throw new Problem(400, "Select a billing cycle.");
    LocalDate end = requestedEnd;
    if (plan.billingPeriod != null) {
      LocalDate paidStart = start.plusDays(trial);
      end = (cycle.equals("ANNUAL") ? paidStart.plusYears(1) : paidStart.plusMonths(1)).minusDays(1);
    }
    if (end == null || end.isBefore(start) || start.plusDays(trial).isAfter(end))
      throw new Problem(400, "Check subscription dates and trial length.");
    return new Term(cycle, trial, end, cycle.equals("ANNUAL") ? plan.annualPrice : plan.monthlyPrice);
  }
}
