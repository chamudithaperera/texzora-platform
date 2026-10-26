package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ActivityController {
  private final AuditEventRepository events;

  public ActivityController(AuditEventRepository events) {
    this.events = events;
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
}
