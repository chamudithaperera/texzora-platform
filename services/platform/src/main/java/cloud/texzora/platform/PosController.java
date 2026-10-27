package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}")
public class PosController {
  private final PosAccess access;
  private final EntityManager em;
  private final PasswordEncoder passwords;
  private final SecurityContextRepository contexts;
  private final RateLimiter rates;
  private final RequestClient clients;
  private final Secrets secrets;
  private final AuditService audit;
  public PosController(PosAccess access, EntityManager em, PasswordEncoder passwords, SecurityContextRepository contexts, RateLimiter rates, RequestClient clients, Secrets secrets, AuditService audit) {
    this.access=access; this.em=em; this.passwords=passwords; this.contexts=contexts;
    this.rates=rates; this.clients=clients; this.secrets=secrets; this.audit=audit;
  }
  @GetMapping("/context")
  @Transactional(readOnly=true)
  public Map<String,Object> context(@PathVariable String slug, HttpServletRequest req) {
    var t=access.tenant(req, slug);
    return Map.of("restaurantName",t.restaurantName,"slug",t.slug,"logo",t.logoData==null?"":t.logoData);
  }
  @GetMapping("/auth/csrf")
  public Map<String,String> csrf(@PathVariable String slug, HttpServletRequest req, CsrfToken token) { access.tenant(req, slug); return Map.of("token",token.getToken()); }

  record Activation(
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=128) String token,
      @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=72) String password) {}

  @PostMapping("/auth/activate")
  @Transactional
  public Map<String,Object> activate(@PathVariable String slug, @Valid @RequestBody Activation input, HttpServletRequest req) {
    rates.check("pos-activate-ip:"+clients.address(req), 20);
    var tenant = access.tenant(req, slug);
    rates.check("pos-activate-tenant:"+tenant.id, 10);
    int bytes = input.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
    if (bytes < 12 || bytes > 72) throw new Problem(400, "Password must contain 12–72 UTF-8 bytes.");
    String hash = secrets.hash(input.token());
    // Read only the identity ID before the common owner-first lock order used by issuance.
    var ids = em.createQuery("select t.identityId from OneTimeToken t where t.tokenHash=:hash and t.purpose='OWNER_ACTIVATION'", UUID.class)
        .setParameter("hash", hash).getResultList();
    if (ids.size() != 1) throw new Problem(400, "This activation link is invalid or expired. Ask your administrator for a replacement.");
    var owner = em.find(OwnerIdentity.class, ids.get(0), jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
    var tokens = em.createQuery("select t from OneTimeToken t where t.tokenHash=:hash", OneTimeToken.class)
        .setParameter("hash", hash).setLockMode(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE).getResultList();
    var token = tokens.get(0);
    if (owner == null || token.used || !token.expiresAt.isAfter(java.time.Instant.now()) || !tenant.id.equals(token.tenantId))
      throw new Problem(400, "This activation link is invalid or expired. Ask your administrator for a replacement.");
    Long membership = em.createQuery("select count(m) from OwnerMembership m where m.ownerId=:owner and m.tenantId=:tenant and m.role='OWNER'", Long.class)
        .setParameter("owner", owner.id).setParameter("tenant", tenant.id).getSingleResult();
    if (membership != 1) throw new Problem(400, "This activation link is invalid or expired.");
    if (!"INVITED".equals(owner.status)) throw new Problem(409, "This owner is already active or unavailable. Use restaurant sign-in.");
    owner.passwordHash = passwords.encode(input.password());
    owner.status = "ACTIVE";
    token.used = true;
    audit.record("Owner Activated", tenant.id, "Owner password created; no authenticated session issued");
    return Map.of("ok", true, "message", "Password created. Please sign in.");
  }

  @PostMapping("/auth/login")
  @Transactional
  public Map<String,Object> login(@PathVariable String slug, @Valid @RequestBody AuthController.Login input, HttpServletRequest req, HttpServletResponse res) {
    var t=access.tenant(req, slug);
    rates.check("pos-login-ip:"+clients.address(req),30);
    rates.check("pos-login-id:"+secrets.hash(t.id+":"+input.identity().toLowerCase(Locale.ROOT)),10);
    var found=em.createQuery("select o from OwnerIdentity o, OwnerMembership m where m.ownerId=o.id and m.tenantId=:tenant and (lower(o.email)=:identity or lower(o.username)=:identity) and m.role='OWNER'",OwnerIdentity.class)
        .setParameter("tenant",t.id).setParameter("identity",input.identity().toLowerCase(Locale.ROOT)).getResultList();
    String fallback="$2a$12$WQzqfEf6EVRlmVB56BtxG.3yVfnxJ0gpPZKHk.f3L0QVMm6pgtFJm";
    var owner=found.isEmpty()?null:found.get(0);
    boolean verified=passwords.matches(input.password(),owner==null||owner.passwordHash==null?fallback:owner.passwordHash);
    if (!verified || owner==null || !"ACTIVE".equals(owner.status)) throw new Problem(401,"The credentials could not be verified.");
    if(req.getSession(false)!=null) req.getSession().invalidate();
    req.getSession(true);
    var context=SecurityContextHolder.createEmptyContext();
    context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated("pos:"+t.id+":"+owner.id,null,List.of(new SimpleGrantedAuthority("ROLE_POS_OWNER"))));
    SecurityContextHolder.setContext(context);
    contexts.saveContext(context,req,res);
    audit.record("POS Owner Login",t.id,"Owner password verified");
    return Map.of("username",owner.username,"restaurantName",t.restaurantName);
  }
  @GetMapping("/me")
  @Transactional(readOnly=true)
  public Map<String,Object> me(@PathVariable String slug, HttpServletRequest req, Authentication auth) {
    var t=access.tenant(req, slug); var o=access.member(t,auth.getName());
    var branches=em.createQuery("select b from Branch b where b.tenantId=:tenant",Branch.class).setParameter("tenant",t.id).getResultList();
    return Map.of("username",o.username,"restaurantName",t.restaurantName,"role","OWNER","logo",t.logoData==null?"":t.logoData,"branches",branches);
  }
  @PostMapping("/auth/logout")
  public Map<String,Boolean> logout(@PathVariable String slug, HttpServletRequest req, Authentication auth) {
    access.member(access.tenant(req, slug), auth.getName());
    if(req.getSession(false)!=null) req.getSession().invalidate();
    SecurityContextHolder.clearContext(); return Map.of("ok",true);
  }
}
