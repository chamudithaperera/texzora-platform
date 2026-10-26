package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PublicController {
  private final PlanRepository plans;
  private final LeadRepository leads;
  private final AuditService audit;
  private final RateLimiter rates;
  private final RequestClient requestClient;

  public PublicController(
      PlanRepository plans,
      LeadRepository leads,
      AuditService audit,
      RateLimiter rates,
      RequestClient requestClient) {
    this.plans = plans;
    this.leads = leads;
    this.audit = audit;
    this.rates = rates;
    this.requestClient = requestClient;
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
}
