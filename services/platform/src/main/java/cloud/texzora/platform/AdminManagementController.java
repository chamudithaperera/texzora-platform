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
public class AdminManagementController {
  private final AdminIdentityRepository admins;
  private final AuditService audit;
  private final Secrets secrets;
  private final org.springframework.security.crypto.password.PasswordEncoder encoder;

  public AdminManagementController(
      AdminIdentityRepository admins,
      AuditService audit,
      Secrets secrets,
      org.springframework.security.crypto.password.PasswordEncoder encoder) {
    this.admins = admins;
    this.audit = audit;
    this.secrets = secrets;
    this.encoder = encoder;
  }

  @GetMapping("/admin/users")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  List<AdminIdentity> users() {
    return admins.findAll();
  }

  record AdminInput(
      @Email @NotBlank String email,
      @NotBlank @Pattern(regexp = "[a-zA-Z0-9_.-]{3,40}") String username,
      @Size(min = 16, max = 72) @NotNull String password,
      @Pattern(regexp = "[A-Z2-7]{32,64}") @NotNull String totpSecret,
      @Pattern(regexp = "SUPER_ADMIN|SUPPORT") @NotNull String role) {}

  @PostMapping("/admin/users")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  AdminIdentity admin(@Valid @RequestBody AdminInput d) {
    var a = new AdminIdentity();
    a.email = d.email.toLowerCase(Locale.ROOT);
    a.username = d.username.toLowerCase(Locale.ROOT);
    a.passwordHash = encoder.encode(d.password);
    a.totpSecret = secrets.encrypt(d.totpSecret);
    a.role = d.role;
    a.enabled = true;
    a.lastTotpStep = -1;
    audit.record("Admin Created", null, a.email + "; MFA required");
    return admins.save(a);
  }

  record AdminStatus(boolean enabled) {}

  @PostMapping("/admin/users/{id}/status")
  @PreAuthorize("hasRole('SUPER_ADMIN')")
  @Transactional
  AdminIdentity adminStatus(
      @PathVariable UUID id,
      @Valid @RequestBody AdminStatus d,
      org.springframework.security.core.Authentication auth) {
    var a = admins.findById(id).orElseThrow(() -> new Problem(404, "Admin not found."));
    if (a.email.equals(auth.getName()))
      throw new Problem(400, "You cannot disable your own account.");
    a.enabled = d.enabled;
    audit.record("Admin Status Changed", null, a.email + "; enabled=" + a.enabled);
    return admins.save(a);
  }
}
