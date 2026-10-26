package cloud.texzora.platform;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Recheck enabled identities on every privileged request so disabling an admin revokes existing
 * access.
 */
public class ActiveAdminFilter extends OncePerRequestFilter {
  private final AdminIdentityRepository admins;

  public ActiveAdminFilter(AdminIdentityRepository admins) {
    this.admins = admins;
  }

  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if ((req.getRequestURI().startsWith("/api/admin/")
            || req.getRequestURI().equals("/api/auth/me"))
        && auth != null
        && auth.isAuthenticated()
        && !auth.getName().equals("anonymousUser")) {
      var identity =
          admins.findAll().stream()
              .filter(a -> a.email.equals(auth.getName()) && a.enabled)
              .findFirst();
      if (identity.isEmpty()
          || auth.getAuthorities().stream()
              .noneMatch(a -> a.getAuthority().equals("ROLE_" + identity.get().role))) {
        if (req.getSession(false) != null) req.getSession().invalidate();
        SecurityContextHolder.clearContext();
        res.setStatus(401);
        res.setContentType("application/json");
        res.getWriter()
            .write(
                "{\"message\":\"Your administrator access has changed. Please sign in again.\"}");
        return;
      }
    }
    chain.doFilter(req, res);
  }
}
