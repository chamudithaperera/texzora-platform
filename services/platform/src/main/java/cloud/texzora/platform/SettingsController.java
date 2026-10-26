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
public class SettingsController {
  private final PlatformSettingRepository settings;
  private final AuditService audit;

  public SettingsController(PlatformSettingRepository settings, AuditService audit) {
    this.settings = settings;
    this.audit = audit;
  }

  @GetMapping("/admin/settings")
  List<PlatformSetting> settings() {
    return settings.findAll();
  }

  record SettingInput(
      @Pattern(regexp = "platform_name|support_email|onboarding_note") @NotNull String key,
      @NotNull @Size(max = 2000) String value) {}

  @PutMapping("/admin/settings")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  PlatformSetting setting(@Valid @RequestBody SettingInput d) {
    var s =
        settings.findAll().stream()
            .filter(x -> x.settingKey.equals(d.key))
            .findFirst()
            .orElseGet(PlatformSetting::new);
    s.settingKey = d.key;
    s.settingValue = d.value;
    audit.record("Settings Updated", null, d.key);
    return settings.save(s);
  }
}
