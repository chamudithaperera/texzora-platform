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
@RequestMapping("/api/v1/pos")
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
  public Map<String,Object> context(HttpServletRequest req) {
    var t=access.tenant(req);
    return Map.of("restaurantName",t.restaurantName,"slug",t.slug,"logo",t.logoData==null?"":t.logoData);
  }
  @GetMapping("/auth/csrf")
  public Map<String,String> csrf(CsrfToken token) { return Map.of("token",token.getToken()); }

  @PostMapping("/auth/login")
  @Transactional
  public Map<String,Object> login(@Valid @RequestBody AuthController.Login input, HttpServletRequest req, HttpServletResponse res) {
    var t=access.tenant(req);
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
  public Map<String,Object> me(HttpServletRequest req, Authentication auth) {
    var t=access.tenant(req); var o=access.member(t,auth.getName());
    var branches=em.createQuery("select b from Branch b where b.tenantId=:tenant",Branch.class).setParameter("tenant",t.id).getResultList();
    return Map.of("username",o.username,"restaurantName",t.restaurantName,"role","OWNER","branches",branches);
  }
  @PostMapping("/auth/logout")
  public Map<String,Boolean> logout(HttpServletRequest req) {
    if(req.getSession(false)!=null) req.getSession().invalidate();
    SecurityContextHolder.clearContext(); return Map.of("ok",true);
  }
}
