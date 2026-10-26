package cloud.texzora.platform;

import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
  @Bean
  PasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecurityContextRepository contexts() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  @org.springframework.core.annotation.Order(1)
  SecurityFilterChain posSecurity(HttpSecurity http, SecurityContextRepository contexts) throws Exception {
    return http.securityMatcher("/api/v1/pos/**")
        .authorizeHttpRequests(a -> a.requestMatchers("/api/v1/pos/*/context", "/api/v1/pos/*/auth/csrf", "/api/v1/pos/*/auth/login", "/api/v1/pos/*/auth/activate").permitAll()
            .anyRequest().hasRole("POS_OWNER"))
        .securityContext(c -> c.securityContextRepository(contexts))
        .formLogin(f -> f.disable()).httpBasic(b -> b.disable())
        .exceptionHandling(e -> e.authenticationEntryPoint((q,s,x) -> s.sendError(401))
            .accessDeniedHandler((q,s,x) -> s.sendError(403)))
        .build();
  }

  @Bean
  SecurityFilterChain security(
      HttpSecurity http, SecurityContextRepository contexts, AdminIdentityRepository admins)
      throws Exception {
    return http.addFilterBefore(
            new ActiveAdminFilter(admins),
            org.springframework.security.web.access.intercept.AuthorizationFilter.class)
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/public/**",
                        "/api/auth/csrf",
                        "/api/auth/login",
                        "/api/auth/recover",
                        "/api/auth/reset",
                        "/api/auth/activate",
                        "/api/health")
                    .permitAll()
                    .requestMatchers("/api/admin/**", "/api/auth/me")
                    .hasAnyRole("SUPER_ADMIN", "SUPPORT")
                    .anyRequest()
                    .denyAll())
        .securityContext(c -> c.securityContextRepository(contexts))
        .csrf(c -> c.ignoringRequestMatchers("/api/public/leads"))
        .formLogin(f -> f.disable())
        .httpBasic(b -> b.disable())
        .logout(
            l ->
                l.logoutUrl("/api/auth/logout")
                    .invalidateHttpSession(true)
                    .deleteCookies("TEXZORA_SESSION")
                    .logoutSuccessHandler(
                        (q, s, a) -> {
                          s.setContentType("application/json");
                          s.getWriter().write("{\"ok\":true}");
                        }))
        .exceptionHandling(
            e ->
                e.authenticationEntryPoint(
                        (q, s, x) -> {
                          s.setStatus(401);
                          s.setContentType("application/json");
                          s.getWriter().write("{\"message\":\"Please sign in.\"}");
                        })
                    .accessDeniedHandler(
                        (q, s, x) -> {
                          s.setStatus(403);
                          s.setContentType("application/json");
                          s.getWriter()
                              .write("{\"message\":\"Access denied or security token expired.\"}");
                        }))
        .headers(h -> h.frameOptions(f -> f.deny()).contentTypeOptions(c -> {}))
        .build();
  }
}
