package cloud.texzora.platform;

import static org.junit.jupiter.api.Assertions.*;
import java.time.LocalDate;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class SubscriptionTermsTest {
  @Test void freeTrialAlwaysHasExactlySevenDays() {
    var plan = new Plan(); plan.billingPeriod="TRIAL";
    var term = SubscriptionTerms.calculate(plan,LocalDate.of(2026,10,26),90,"ANNUAL",LocalDate.of(2099,1,1));
    assertEquals(7,term.trialDays()); assertEquals(LocalDate.of(2026,11,1),term.endDate());
    assertEquals(BigDecimal.ZERO,term.price());
  }
  @Test void paidTermsAddTrialBeforeCalendarTermAndClampMonthEnds() {
    var plan = new Plan(); plan.billingPeriod="MONTHLY";
    assertEquals(LocalDate.of(2026,2,27),SubscriptionTerms.calculate(plan,LocalDate.of(2026,1,31),0,null,null).endDate());
    assertEquals(LocalDate.of(2026,3,6),SubscriptionTerms.calculate(plan,LocalDate.of(2026,1,31),7,null,null).endDate());
    plan.billingPeriod="ANNUAL";
    assertEquals(LocalDate.of(2025,2,27),SubscriptionTerms.calculate(plan,LocalDate.of(2024,2,29),0,null,null).endDate());
    assertEquals(LocalDate.of(2027,11,1),SubscriptionTerms.calculate(plan,LocalDate.of(2026,10,26),7,null,null).endDate());
  }
}
