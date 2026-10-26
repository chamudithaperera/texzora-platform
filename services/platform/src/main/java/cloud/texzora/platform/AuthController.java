package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import jakarta.persistence.EntityManager;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  @org.springframework.beans.factory.annotation.Autowired RequestClient requestClient;
  private final AdminIdentityRepository admins;
  private final OwnerIdentityRepository owners;
  private final OneTimeTokenRepository tokens;
  private final PasswordEncoder encoder;
  private final Secrets secrets;
  private final RateLimiter rates;
  private final SecurityContextRepository contexts;
  private final AuditService audit;
  private final EntityManager em;
  private final JavaMailSender mail;

  @Value("${texzora.admin-url}")
  String adminUrl;

  @Value("${texzora.mail-from}")
  String mailFrom;

  public AuthController(
      AdminIdentityRepository a,
      OwnerIdentityRepository o,
      OneTimeTokenRepository t,
      PasswordEncoder p,
      Secrets s,
      RateLimiter r,
      SecurityContextRepository c,
      AuditService audit,
      EntityManager em,
      JavaMailSender m) {
    admins = a;
    owners = o;
    tokens = t;
    encoder = p;
    secrets = s;
    rates = r;
    contexts = c;
    this.audit = audit;
    this.em = em;
    mail = m;
  }

  record Login(
      @NotBlank @Size(max = 254) String identity, @NotBlank @Size(max = 100) String password) {}

  record Mfa(@Pattern(regexp = "[0-9]{6}") @NotNull String code) {}

  record Recovery(@Email @NotBlank String email) {}

  record Reset(@NotBlank String token, @Size(min = 12, max = 72) @NotNull String password) {}

  @GetMapping("/csrf")
  public Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  @PostMapping("/login")
  public Map<String, Object> login(@Valid @RequestBody Login input, HttpServletRequest req) {
    rates.check("login-ip:" + requestClient.address(req), 30);
    rates.check("login-id:" + secrets.hash(input.identity.toLowerCase()), 10);
    var found =
        admins.findAll().stream()
            .filter(
                a ->
                    a.email.equalsIgnoreCase(input.identity)
                        || a.username.equalsIgnoreCase(input.identity))
            .findFirst();
    String hash =
        found
            .map(a -> a.passwordHash)
            .orElse("$2a$12$WQzqfEf6EVRlmVB56BtxG.3yVfnxJ0gpPZKHk.f3L0QVMm6pgtFJm");
    if (!encoder.matches(input.password, hash) || found.isEmpty() || !found.get().enabled)
      throw new Problem(401, "The credentials could not be verified.");
    if (req.getSession(false) != null) req.getSession().invalidate();
    var session = req.getSession(true);
    session.setAttribute("pendingAdmin", found.get().id.toString());
    session.setAttribute("pendingUntil", Instant.now().plusSeconds(300).getEpochSecond());
    return Map.of("mfaRequired", true);
  }

  @PostMapping("/mfa")
  @Transactional
  public Map<String, Object> mfa(
      @Valid @RequestBody Mfa input, HttpServletRequest req, HttpServletResponse res) {
    rates.check("mfa:" + requestClient.address(req), 15);
    var session = req.getSession(false);
    if (session == null
        || session.getAttribute("pendingAdmin") == null
        || (Long) session.getAttribute("pendingUntil") < Instant.now().getEpochSecond())
      throw new Problem(401, "Your login has expired. Please sign in again.");
    var a =
        em.find(
            AdminIdentity.class,
            UUID.fromString((String) session.getAttribute("pendingAdmin")),
            jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
    if (a == null || !a.enabled) throw new Problem(401, "Account unavailable.");
    long step =
        Secrets.totpStep(
            secrets.decrypt(a.totpSecret),
            input.code,
            a.lastTotpStep,
            Instant.now().getEpochSecond());
    if (step < 0) throw new Problem(401, "The verification code is invalid or was already used.");
    a.lastTotpStep = step;
    admins.saveAndFlush(a);
    session.invalidate();
    req.getSession(true);
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            a.email, null, List.of(new SimpleGrantedAuthority("ROLE_" + a.role))));
    SecurityContextHolder.setContext(context);
    contexts.saveContext(context, req, res);
    audit.record("Admin Login", null, "MFA verified");
    return Map.of("email", a.email, "role", a.role);
  }

  @GetMapping("/me")
  public Map<String, Object> me(org.springframework.security.core.Authentication auth) {
    return Map.of(
        "email",
        auth.getName(),
        "role",
        auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", ""));
  }

  @PostMapping("/recover")
  @Transactional
  public Map<String, Object> recover(@Valid @RequestBody Recovery input, HttpServletRequest req) {
    rates.check("recover:" + requestClient.address(req), 5);
    var a =
        admins.findAll().stream()
            .filter(x -> x.email.equalsIgnoreCase(input.email) && x.enabled)
            .findFirst();
    if (a.isPresent() && !mailFrom.isBlank()) {
      var t = new OneTimeToken();
      String raw = secrets.token();
      t.identityId = a.get().id;
      t.tokenHash = secrets.hash(raw);
      t.purpose = "ADMIN_RESET";
      t.expiresAt = Instant.now().plusSeconds(1800);
      tokens.save(t);
      var message = new SimpleMailMessage();
      message.setFrom(mailFrom);
      message.setTo(a.get().email);
      message.setSubject("Reset your Texzora password");
      message.setText(
          "Open this one-time link within 30 minutes: "
              + adminUrl
              + "/?reset="
              + raw
              + "\nMFA remains required.");
      try {
        mail.send(message);
      } catch (Exception ignored) {
        t.used = true;
        tokens.save(t);
      }
    }
    return Map.of(
        "message",
        "If an eligible account exists, recovery instructions will be sent to its email address.");
  }

  @PostMapping("/reset")
  @Transactional
  public Map<String, Boolean> reset(@Valid @RequestBody Reset input, HttpServletRequest req) {
    rates.check("reset:" + requestClient.address(req), 10);
    var t = takeToken(input.token, "ADMIN_RESET");
    var a = admins.findById(t.identityId).orElseThrow(() -> new Problem(400, "Invalid link."));
    a.passwordHash = encoder.encode(input.password);
    admins.save(a);
    em.createNativeQuery("DELETE FROM spring_session WHERE principal_name = :email")
        .setParameter("email", a.email)
        .executeUpdate();
    audit.record("Admin Password Reset", null, "All sessions revoked; MFA retained");
    return Map.of("ok", true);
  }

  @PostMapping("/activate")
  @Transactional
  public Map<String, Object> activate(@Valid @RequestBody Reset input, HttpServletRequest req) {
    rates.check("activate:" + requestClient.address(req), 10);
    var t = takeToken(input.token, "OWNER_ACTIVATION");
    var o = owners.findById(t.identityId).orElseThrow(() -> new Problem(400, "Invalid link."));
    o.passwordHash = encoder.encode(input.password);
    o.status = "ACTIVE";
    owners.save(o);
    audit.record("Owner Activated", null, "Phase 3 POS access remains unavailable");
    return Map.of(
        "ok",
        true,
        "message",
        "Your account is activated. The restaurant POS application will be available in Phase 3.");
  }

  private OneTimeToken takeToken(String raw, String purpose) {
    var list =
        em.createQuery("select t from OneTimeToken t where t.tokenHash=:hash", OneTimeToken.class)
            .setParameter("hash", secrets.hash(raw))
            .setLockMode(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
            .getResultList();
    if (list.isEmpty()) throw new Problem(400, "This link is invalid or expired.");
    var t = list.get(0);
    if (t.used || !t.purpose.equals(purpose) || t.expiresAt.isBefore(Instant.now()))
      throw new Problem(400, "This link is invalid or expired.");
    t.used = true;
    tokens.save(t);
    return t;
  }
}

@Component
class BootstrapAdmin implements CommandLineRunner {
  private final AdminIdentityRepository admins;
  private final PasswordEncoder passwords;
  private final Secrets secrets;

  @Value("${texzora.bootstrap-email}")
  String email;

  @Value("${texzora.bootstrap-password}")
  String password;

  @Value("${texzora.bootstrap-totp}")
  String totp;

  BootstrapAdmin(AdminIdentityRepository a, PasswordEncoder p, Secrets s) {
    admins = a;
    passwords = p;
    secrets = s;
  }

  public void run(String... args) {
    if (admins.count() != 0 || email.isBlank()) return;
    if (password.length() < 16 || password.length() > 72 || !totp.matches("[A-Z2-7]{32,64}"))
      throw new IllegalStateException(
          "Bootstrap requires a 16–72 character password and a 32+ character Base32 MFA secret");
    var a = new AdminIdentity();
    a.email = email.toLowerCase(Locale.ROOT);
    a.username = email.toLowerCase(Locale.ROOT);
    a.passwordHash = passwords.encode(password);
    a.totpSecret = secrets.encrypt(totp);
    a.role = "SUPER_ADMIN";
    a.enabled = true;
    a.lastTotpStep = -1;
    admins.save(a);
  }
}
