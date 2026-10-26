package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class OverviewController {
  private final TenantRepository tenants;
  private final LeadRepository leads;
  private final SubscriptionRepository subscriptions;
  private final AuditEventRepository events;

  public OverviewController(
      TenantRepository tenants,
      LeadRepository leads,
      SubscriptionRepository subscriptions,
      AuditEventRepository events) {
    this.tenants = tenants;
    this.leads = leads;
    this.subscriptions = subscriptions;
    this.events = events;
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
}
