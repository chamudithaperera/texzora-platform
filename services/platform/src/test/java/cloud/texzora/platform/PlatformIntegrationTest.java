package cloud.texzora.platform;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
    properties = {
      "spring.datasource.url=${TEST_DATABASE_URL:jdbc:postgresql://127.0.0.1:55432/texzora_test}",
      "spring.datasource.username=${TEST_DATABASE_USER:texzora}",
      "spring.datasource.password=${TEST_DATABASE_PASSWORD:}",
      "spring.flyway.url=${TEST_DATABASE_URL:jdbc:postgresql://127.0.0.1:55432/texzora_test}",
      "spring.flyway.user=${TEST_DATABASE_USER:texzora}",
      "spring.flyway.password=${TEST_DATABASE_PASSWORD:}",
      "texzora.encryption-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      "texzora.bootstrap-email=",
      "texzora.mail-from=security@example.test",
      "server.servlet.session.cookie.secure=false"
    })
@AutoConfigureMockMvc
class PlatformIntegrationTest {
  @org.springframework.test.context.bean.override.mockito.MockitoBean
  org.springframework.mail.javamail.JavaMailSender mail;

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;
  @Autowired PlanRepository plans;
  @Autowired AdminIdentityRepository admins;
  @Autowired TenantRepository tenants;
  @Autowired AuditEventRepository audit;
  @Autowired OwnerIdentityRepository owners;
  @Autowired PasswordEncoder encoder;
  @Autowired Secrets secrets;
  @Autowired RateLimiter rates;
  static final String EMAIL = "admin@example.test", SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  Plan plan;

  @BeforeEach
  void setup() {
    org.mockito.Mockito.reset(mail);
    db.execute(
        "TRUNCATE owner_membership,hostname_reservation,branch,subscription,lead,audit_event,one_time_token,owner_identity,tenant,admin_identity,plan,platform_setting,rate_bucket,spring_session CASCADE");
    var a = new AdminIdentity();
    a.email = EMAIL;
    a.username = "testadmin";
    a.passwordHash = encoder.encode("integration-password-only");
    a.totpSecret = secrets.encrypt(SECRET);
    a.enabled = true;
    a.role = "SUPER_ADMIN";
    a.lastTotpStep = -1;
    admins.save(a);
    plan = new Plan();
    plan.name = "Test plan";
    plan.monthlyPrice = new java.math.BigDecimal("4900");
    plan.annualPrice = new java.math.BigDecimal("49000");
    plan.features = "Billing\nInventory";
    plan.branchLimit = 1;
    plan.userLimit = 3;
    plan.terminalLimit = 1;
    plan.status = "ACTIVE";
    plan = plans.save(plan);
  }

  Map<String, Object> client(String slug) {
    var c = new LinkedHashMap<String, Object>();
    c.put("restaurantName", "Integration Restaurant");
    c.put("restaurantType", "Cafe");
    c.put("email", "business@example.test");
    c.put("phone", "+94000000000");
    c.put("address", "Test address");
    c.put("city", "Colombo");
    c.put("country", "Sri Lanka");
    c.put("logoData", "");
    c.put("ownerName", "Test Owner");
    c.put("ownerEmail", slug + "@example.test");
    c.put("ownerUsername", slug);
    c.put("ownerPhone", "");
    c.put("slug", slug);
    c.put("planId", plan.id);
    c.put("billingCycle", "MONTHLY");
    c.put("startDate", LocalDate.now().toString());
    c.put("endDate", LocalDate.now().plusMonths(1).toString());
    c.put("trialDays", 0);
    c.put("featureAllowances", "");
    return c;
  }

  String body(Object v) throws Exception {
    return json.writeValueAsString(v);
  }

  @Test
  void protectedApisAndCsrf() throws Exception {
    mvc.perform(get("/api/admin/clients")).andExpect(status().isUnauthorized());
    mvc.perform(
            post("/api/admin/plans")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .contentType("application/json")
                .content("{}"))
        .andExpect(status().isForbidden());
  }

  @Test
  void draftsNeverLeakPublicly() throws Exception {
    mvc.perform(get("/api/public/plans"))
        .andExpect(status().isOk())
        .andExpect(content().json("[]"));
    plan.publicVisible = true;
    plan = plans.save(plan);
    mvc.perform(get("/api/public/plans")).andExpect(content().json("[]"));
    plan.pricePublished = true;
    plan = plans.save(plan);
    mvc.perform(get("/api/public/plans"))
        .andExpect(jsonPath("$[0].monthlyPrice").value(4900))
        .andExpect(jsonPath("$[0].pricePublished").doesNotExist());
    plan.status = "DRAFT";
    plan = plans.save(plan);
    mvc.perform(get("/api/public/plans")).andExpect(content().json("[]"));
  }

  @Test
  void demoPersistsAndAppearsAsLead() throws Exception {
    var d =
        Map.of(
            "fullName",
            "Test Contact",
            "restaurantName",
            "Test Cafe",
            "email",
            "lead@example.test",
            "phone",
            "+94000000000",
            "location",
            "Colombo",
            "branches",
            2,
            "interestedPlan",
            "Starter",
            "message",
            "Integration test",
            "website",
            "",
            "startedAt",
            System.currentTimeMillis() - 5000);
    mvc.perform(post("/api/public/leads").contentType("application/json").content(body(d)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").exists());
    assertEquals(1, db.queryForObject("SELECT count(*) FROM lead", Integer.class));
    mvc.perform(get("/api/admin/leads").with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(jsonPath("$[0].status").value("NEW"));
    assertEquals("Demo Requested", audit.findAll().get(0).eventType);
  }

  @Test
  void demoRejectsSpamAndInvalidFields() throws Exception {
    mvc.perform(post("/api/public/leads").contentType("application/json").content("{}"))
        .andExpect(status().isBadRequest());
    var d =
        Map.of(
            "fullName",
            "Bot",
            "restaurantName",
            "Bot Cafe",
            "email",
            "bot@example.test",
            "phone",
            "1",
            "location",
            "Here",
            "branches",
            1,
            "website",
            "spam",
            "startedAt",
            System.currentTimeMillis() - 5000);
    mvc.perform(post("/api/public/leads").contentType("application/json").content(body(d)))
        .andExpect(status().isBadRequest());
    assertEquals(0, db.queryForObject("SELECT count(*) FROM lead", Integer.class));
  }

  @Test
  void provisioningIsAtomicIdempotentAndHostnameUnique() throws Exception {
    String key = UUID.randomUUID().toString();
    var c = client("test-cafe");
    var result =
        mvc.perform(
                post("/api/admin/clients")
                    .with(user(EMAIL).roles("SUPER_ADMIN"))
                    .with(csrf())
                    .header("Idempotency-Key", key)
                    .contentType("application/json")
                    .content(body(c)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.tenant.provisioningStatus").value("PREPARED_FOR_PHASE_3"))
            .andExpect(jsonPath("$.activationToken").exists())
            .andExpect(jsonPath("$.activationUrl").value(org.hamcrest.Matchers.startsWith("https://restaurantpos.texzora.cloud/test-cafe/activate#token=")))
            .andExpect(jsonPath("$.expiresAt").exists())
            .andExpect(jsonPath("$.tenant.requestHash").doesNotExist())
            .andReturn();
    mvc.perform(
            post("/api/admin/clients")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", key)
                .contentType("application/json")
                .content(body(c)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.replayed").value(true))
        .andExpect(jsonPath("$.activationToken").doesNotExist());
    mvc.perform(
            post("/api/admin/clients")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content(body(c)))
        .andExpect(status().isConflict());
    assertEquals(1, tenants.count());
    for (String table :
        List.of(
            "owner_identity",
            "owner_membership",
            "branch",
            "subscription",
            "one_time_token"))
      assertEquals(1, db.queryForObject("SELECT count(*) FROM " + table, Integer.class));
    String raw =
        json.readTree(result.getResponse().getContentAsString()).get("activationToken").asText();
    assertFalse(
        db.queryForObject("SELECT token_hash FROM one_time_token", String.class).equals(raw));
    mvc.perform(
            post("/api/v1/pos/test-cafe/auth/activate").header("Host", "restaurantpos.texzora.cloud")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("token", raw, "password", "owner-new-password-only"))))
        .andExpect(status().isOk());
    assertTrue(encoder.matches("owner-new-password-only", owners.findAll().get(0).passwordHash));
    mvc.perform(
            post("/api/v1/pos/test-cafe/auth/activate").header("Host", "restaurantpos.texzora.cloud")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("token", raw, "password", "owner-new-password-only"))))
        .andExpect(status().isBadRequest());
  }

  @Test
  void invalidSubscriptionRollsBackProvisioning() throws Exception {
    var c = client("invalid-cafe");
    c.put("endDate", LocalDate.now().minusDays(1).toString());
    mvc.perform(
            post("/api/admin/clients")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content(body(c)))
        .andExpect(status().isBadRequest());
    assertEquals(0, tenants.count());
    assertEquals(0, owners.count());
  }

  @Test
  void databaseFailureRollsBackWholeTenant() throws Exception {
    var owner = new OwnerIdentity();
    owner.email = "rollback-cafe@example.test";
    owner.username = "rollback-cafe";
    owner.status = "INVITED";
    owners.save(owner);
    mvc.perform(
            post("/api/admin/clients")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content(body(client("rollback-cafe"))))
        .andExpect(status().isConflict());
    assertEquals(0, tenants.count());
    assertEquals(0, db.queryForObject("SELECT count(*) FROM branch", Integer.class));
  }

  @Test
  void rolePermissionsAndDisabledSession() throws Exception {
    var a = admins.findAll().get(0);
    a.role = "SUPPORT";
    a = admins.save(a);
    mvc.perform(get("/api/admin/clients").with(user(EMAIL).roles("SUPPORT")))
        .andExpect(status().isOk());
    mvc.perform(
            post("/api/admin/clients")
                .with(user(EMAIL).roles("SUPPORT"))
                .with(csrf())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType("application/json")
                .content(body(client("support-test"))))
        .andExpect(status().isForbidden());
    a.enabled = false;
    a = admins.save(a);
    mvc.perform(get("/api/admin/clients").with(user(EMAIL).roles("SUPPORT")))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void passwordLoginAcceptsEmailAndUsernameAndCreatesAuthenticatedSession() throws Exception {
    mvc.perform(post("/api/auth/login").contentType("application/json")
            .content(body(Map.of("identity", EMAIL, "password", "integration-password-only"))))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(body(Map.of("identity", EMAIL, "password", "wrong"))))
        .andExpect(status().isUnauthorized());
    assertEquals(1, db.queryForObject("SELECT hits FROM rate_bucket WHERE bucket_key=?",
        Integer.class, "login-id:" + secrets.hash(EMAIL)));
    for (String identity : List.of(EMAIL.toUpperCase(Locale.ROOT), "TESTADMIN")) {
      var login = mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
              .content(body(Map.of("identity", identity, "password", "integration-password-only"))))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.role").value("SUPER_ADMIN"))
          .andExpect(jsonPath("$.mfaRequired").doesNotExist()).andReturn();
      var session = login.getResponse().getCookies();
      mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isOk())
          .andExpect(jsonPath("$.email").value(EMAIL));
      mvc.perform(post("/api/auth/logout").cookie(session).with(csrf()))
          .andExpect(status().isOk());
      }
    mvc.perform(post("/api/auth/mfa").with(csrf()).contentType("application/json")
            .content(body(Map.of("code", "123456")))).andExpect(status().isUnauthorized());
    assertTrue(audit.findAll().stream().anyMatch(e -> e.eventType.equals("Admin Login")
        && e.metadata.equals("Password verified")));
    var identity = admins.findAll().get(0);
    identity.enabled = false;
    admins.save(identity);
    mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(body(Map.of("identity", EMAIL, "password", "integration-password-only"))))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void newAdministratorDoesNotNeedAuthenticatorProvisioning() throws Exception {
    mvc.perform(post("/api/admin/users").with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
            .contentType("application/json").content(body(Map.of(
                "email", "support@example.test", "username", "support.user",
                "password", "support-password-only", "role", "SUPPORT"))))
        .andExpect(status().isOk()).andExpect(jsonPath("$.totpSecret").doesNotExist());
    var login = mvc.perform(post("/api/auth/login").with(csrf()).contentType("application/json")
            .content(body(Map.of("identity", "support.user", "password", "support-password-only"))))
        .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("SUPPORT")).andReturn();
    mvc.perform(get("/api/auth/me").cookie(login.getResponse().getCookies()))
        .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("SUPPORT"));
  }

  @Test
  void subscriptionUpdatesAndAudits() throws Exception {
    var result =
        mvc.perform(
                post("/api/admin/clients")
                    .with(user(EMAIL).roles("SUPER_ADMIN"))
                    .with(csrf())
                    .header("Idempotency-Key", UUID.randomUUID().toString())
                    .contentType("application/json")
                    .content(body(client("renew-cafe"))))
            .andExpect(status().isOk())
            .andReturn();
    String id =
        json.readTree(result.getResponse().getContentAsString()).get("tenant").get("id").asText();
    String subId =
        db.queryForObject("SELECT id FROM subscription WHERE tenant_id=?::uuid", String.class, id);
    var input =
        Map.of(
            "planId",
            plan.id,
            "billingCycle",
            "ANNUAL",
            "startDate",
            LocalDate.now().toString(),
            "endDate",
            LocalDate.now().plusYears(1).toString(),
            "status",
            "ACTIVE",
            "trialDays",
            0,
            "featureAllowances",
            "test",
            "version",
            0);
    mvc.perform(
            put("/api/admin/subscriptions/" + subId)
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .contentType("application/json")
                .content(body(input)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.agreedPrice").value(49000));
    assertTrue(audit.findAll().stream().anyMatch(e -> e.eventType.equals("Subscription Changed")));
    mvc.perform(get("/api/admin/overview").with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(jsonPath("$.monthlyRecurringRevenue").value(4083.33));
  }

  @Test
  void reservedAndNormalizedSlugs() throws Exception {
    assertEquals("my-cafe", ProvisioningService.normalizeSlug(" MY-CAFE "));
    for (String slug : List.of("admin", "ab", "-bad", "bad-", "bad--slug", "bad.name"))
      assertThrows(Errors.Problem.class, () -> ProvisioningService.normalizeSlug(slug));
    mvc.perform(get("/api/admin/slugs/new-cafe").with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(jsonPath("$.available").value(true));
  }

  @Test
  void rateLimitPersistsRejectedAttempts() {
    rates.check("test", 1);
    assertThrows(RateLimiter.RateExceeded.class, () -> rates.check("test", 1));
    assertEquals(
        2,
        db.queryForObject("SELECT hits FROM rate_bucket WHERE bucket_key='test'", Integer.class));
  }

  @Test
  void leadConversionKeepsIdentityAndSupportsSafeRetry() throws Exception {
    var lead = new Lead();
    lead.fullName = "Test Lead";
    lead.restaurantName = "Conversion Cafe";
    lead.email = "convert@example.test";
    lead.phone = "1";
    lead.location = "Colombo";
    lead.branches = 1;
    lead.status = "QUALIFIED";
    db.update(
        "INSERT INTO lead(id,created_at,version,full_name,restaurant_name,email,phone,location,branches,status) VALUES (?,now(),0,?,?,?,?,?,1,'QUALIFIED')",
        lead.id,
        lead.fullName,
        lead.restaurantName,
        lead.email,
        lead.phone,
        lead.location);
    String key = UUID.randomUUID().toString();
    var payload = body(client("convert-cafe"));
    mvc.perform(
            post("/api/admin/leads/" + lead.id + "/convert")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", key)
                .contentType("application/json")
                .content(payload))
        .andExpect(status().isOk());
    assertEquals(
        "CONVERTED",
        db.queryForObject("SELECT status FROM lead WHERE id=?", String.class, lead.id));
    mvc.perform(
            post("/api/admin/leads/" + lead.id + "/convert")
                .with(user(EMAIL).roles("SUPER_ADMIN"))
                .with(csrf())
                .header("Idempotency-Key", key)
                .contentType("application/json")
                .content(payload))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.replayed").value(true));
    assertEquals(1, tenants.count());
  }

  @Test
  void tokenExpiryAndPasswordResetPreserveIdentity() throws Exception {
    var identity = admins.findAll().get(0);
    String raw = secrets.token();
    db.update(
        "INSERT INTO one_time_token(id,created_at,version,token_hash,identity_id,purpose,expires_at,used) VALUES (?,now(),0,?,?,'ADMIN_RESET',now()-interval '1 hour',false)",
        UUID.randomUUID(),
        secrets.hash(raw),
        identity.id);
    mvc.perform(
            post("/api/auth/reset")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("token", raw, "password", "changed-password-test-only"))))
        .andExpect(status().isBadRequest());
    db.update(
        "UPDATE one_time_token SET expires_at=now()+interval '30 minutes' WHERE token_hash=?",
        secrets.hash(raw));
    mvc.perform(
            post("/api/auth/reset")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("token", raw, "password", "changed-password-test-only"))))
        .andExpect(status().isOk());
    var updated = admins.findById(identity.id).orElseThrow();
    assertTrue(encoder.matches("changed-password-test-only", updated.passwordHash));
    assertEquals(identity.totpSecret, updated.totpSecret);
    mvc.perform(
            post("/api/auth/reset")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("token", raw, "password", "changed-password-test-only"))))
        .andExpect(status().isBadRequest());
  }

  @Test
  void concurrentSubdomainRequestsCannotCreateTwoTenants() throws Exception {
    var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
    try {
      java.util.concurrent.Callable<Integer> attempt =
          () ->
              mvc.perform(
                      post("/api/admin/clients")
                          .with(user(EMAIL).roles("SUPER_ADMIN"))
                          .with(csrf())
                          .header("Idempotency-Key", UUID.randomUUID().toString())
                          .contentType("application/json")
                          .content(body(client("race-cafe"))))
                  .andReturn()
                  .getResponse()
                  .getStatus();
      var futures = pool.invokeAll(List.of(attempt, attempt));
      var statuses = new ArrayList<Integer>();
      for (var f : futures) statuses.add(f.get());
      Collections.sort(statuses);
      assertEquals(List.of(200, 409), statuses);
      assertEquals(1, tenants.count());
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void forwardedIpCannotBeSpoofedWithoutTrustedIngress() {
    var req = new org.springframework.mock.web.MockHttpServletRequest();
    req.setRemoteAddr("127.0.0.1");
    req.addHeader("X-Texzora-Client-IP", "192.0.2.3");
    assertEquals("127.0.0.1", new RequestClient("").address(req));
    assertEquals("192.0.2.3", new RequestClient("127.0.0.1/32").address(req));
  }

  @Test
  void recoveryDeliversHashedExpiringTokenAndDoesNotRevealAccounts() throws Exception {
    var known =
        mvc.perform(
                post("/api/auth/recover")
                    .with(csrf())
                    .contentType("application/json")
                    .content(body(Map.of("email", EMAIL))))
            .andExpect(status().isOk())
            .andReturn();
    var captured =
        org.mockito.ArgumentCaptor.forClass(org.springframework.mail.SimpleMailMessage.class);
    org.mockito.Mockito.verify(mail).send(captured.capture());
    String raw = captured.getValue().getText().split("#reset=")[1].split("\\n")[0].trim();
    assertEquals(
        secrets.hash(raw),
        db.queryForObject("SELECT token_hash FROM one_time_token", String.class));
    assertFalse(db.queryForObject("SELECT used FROM one_time_token", Boolean.class));
    org.mockito.Mockito.reset(mail);
    var unknown =
        mvc.perform(
                post("/api/auth/recover")
                    .with(csrf())
                    .contentType("application/json")
                    .content(body(Map.of("email", "unknown@example.test"))))
            .andExpect(status().isOk())
            .andReturn();
    assertEquals(
        known.getResponse().getContentAsString(), unknown.getResponse().getContentAsString());
    org.mockito.Mockito.verifyNoInteractions(mail);
  }

  @Test
  void recoveryDeliveryFailureInvalidatesTheToken() throws Exception {
    org.mockito.Mockito.doThrow(
            new org.springframework.mail.MailSendException("Test SMTP unavailable"))
        .when(mail)
        .send(org.mockito.ArgumentMatchers.any(org.springframework.mail.SimpleMailMessage.class));
    mvc.perform(
            post("/api/auth/recover")
                .with(csrf())
                .contentType("application/json")
                .content(body(Map.of("email", EMAIL))))
        .andExpect(status().isOk());
    assertTrue(db.queryForObject("SELECT used FROM one_time_token", Boolean.class));
  }

  @Test
  void clientsSearchSortAndPaginationRunAgainstStoredData() throws Exception {
    for (String name : List.of("Zulu", "Alpha", "Bravo")) {
      var c = client(name.toLowerCase() + "-cafe");
      c.put("restaurantName", name);
      mvc.perform(
              post("/api/admin/clients")
                  .with(user(EMAIL).roles("SUPER_ADMIN"))
                  .with(csrf())
                  .header("Idempotency-Key", UUID.randomUUID().toString())
                  .contentType("application/json")
                  .content(body(c)))
          .andExpect(status().isOk());
    }
    mvc.perform(
            get("/api/admin/clients?sort=restaurantName&direction=asc&size=1&page=1")
                .with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[0].restaurantName").value("Bravo"))
        .andExpect(jsonPath("$.total").value(3));
    mvc.perform(
            get("/api/admin/clients?search=ALPHA&status=PREPARED")
                .with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.total").value(1))
        .andExpect(jsonPath("$.items[0].slug").value("alpha-cafe"));
    mvc.perform(get("/api/admin/clients?status=SUSPENDED").with(user(EMAIL).roles("SUPER_ADMIN")))
        .andExpect(jsonPath("$.total").value(0));
  }


  @Test
  void posOwnerSessionIsTenantBoundAndRechecked() throws Exception {
    var receipt = mvc.perform(post("/api/admin/clients").with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
        .header("Idempotency-Key", UUID.randomUUID().toString()).contentType("application/json").content(body(client("pizzapalace"))))
        .andExpect(status().isOk()).andReturn();
    var token = json.readTree(receipt.getResponse().getContentAsString()).get("activationToken").asText();
    mvc.perform(post("/api/v1/pos/pizzapalace/auth/activate").header("Host", "restaurantpos.texzora.cloud").with(csrf()).contentType("application/json")
        .content(body(Map.of("token", token, "password", "owner-test-password-only")))).andExpect(status().isOk());
    mvc.perform(get("/api/v1/pos/pizzapalace/context").header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.restaurantName").value("Integration Restaurant"))
        .andExpect(jsonPath("$.ownerEmail").doesNotExist());
    mvc.perform(get("/api/v1/pos/context").header("Host", "restaurantpos.texzora.cloud")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/pos/pizzapalace/context").header("Host", "evil.test").header("X-Forwarded-Host", "pizzapalace.restaurantpos.texzora.cloud"))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/pos/unknown/context").header("Host", "restaurantpos.texzora.cloud")).andExpect(status().isNotFound());
    mvc.perform(post("/api/v1/pos/pizzapalace/auth/login").header("Host", "restaurantpos.texzora.cloud")
        .contentType("application/json").content(body(Map.of("identity", "pizzapalace", "password", "owner-test-password-only"))))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/pos/pizzapalace/auth/login").with(csrf()).header("Host", "restaurantpos.texzora.cloud")
        .contentType("application/json").content(body(Map.of("identity", "pizzapalace", "password", "wrong"))))
        .andExpect(status().isUnauthorized());
    var login = mvc.perform(post("/api/v1/pos/pizzapalace/auth/login").with(csrf()).header("Host", "restaurantpos.texzora.cloud")
        .contentType("application/json").content(body(Map.of("identity", "pizzapalace", "password", "owner-test-password-only"))))
        .andExpect(status().isOk()).andReturn();
    var session = login.getResponse().getCookie("TEXZORA_SESSION");
    assertNotNull(session);
    mvc.perform(get("/api/v1/pos/pizzapalace/me").cookie(session).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.branches.length()").value(1));
    mvc.perform(post("/api/admin/clients").with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
        .header("Idempotency-Key", UUID.randomUUID().toString()).contentType("application/json").content(body(client("cafegreen"))))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/pos/cafegreen/me").cookie(session).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/pos/cafegreen/auth/logout").cookie(session).with(csrf()).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/pos/pizzapalace/me").cookie(session).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/pos/pizzapalace/me").with(user(EMAIL).roles("SUPER_ADMIN")).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isForbidden());
    var tenant = tenants.findAll().stream().filter(t -> t.slug.equals("pizzapalace")).findFirst().orElseThrow();
    db.update("update subscription set status='SUSPENDED' where tenant_id=?", tenant.id);
    mvc.perform(get("/api/v1/pos/pizzapalace/me").cookie(session).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isForbidden());
    db.update("update subscription set status='ACTIVE' where tenant_id=?", tenant.id);
    tenant.status = "SUSPENDED"; tenants.save(tenant);
    mvc.perform(get("/api/v1/pos/pizzapalace/me").cookie(session).header("Host", "restaurantpos.texzora.cloud"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isUnauthorized());
  }

  com.fasterxml.jackson.databind.JsonNode provisionOwner(String slug) throws Exception {
    var result = mvc.perform(post("/api/admin/clients").with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
        .header("Idempotency-Key", UUID.randomUUID().toString()).contentType("application/json").content(body(client(slug))))
        .andExpect(status().isOk()).andReturn();
    return json.readTree(result.getResponse().getContentAsString());
  }

  org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder activateOwner(String slug, String token, String password) throws Exception {
    return post("/api/v1/pos/"+slug+"/auth/activate").header("Host", "restaurantpos.texzora.cloud").with(csrf())
        .contentType("application/json").content(body(Map.of("token", token, "password", password)));
  }

  @Test
  void activationIsTenantBoundOneUseAndNeverAuthenticates() throws Exception {
    var pizza = provisionOwner("pizzapalace");
    provisionOwner("cafegreen");
    String token = pizza.get("activationToken").asText();
    mvc.perform(activateOwner("cafegreen", token, "correct-owner-password" )).andExpect(status().isBadRequest());
    assertEquals(2, owners.findAll().stream().filter(o -> "INVITED".equals(o.status) && o.passwordHash == null).count());
    mvc.perform(post("/api/auth/activate").with(csrf()).contentType("application/json")
        .content(body(Map.of("token", token, "password", "correct-owner-password")))).andExpect(status().isGone());
    var result = mvc.perform(activateOwner("pizzapalace", token, "correct-owner-password")).andExpect(status().isOk()).andReturn();
    var cookie = result.getResponse().getCookie("TEXZORA_SESSION");
    var unauthenticated = get("/api/v1/pos/pizzapalace/me").header("Host", "restaurantpos.texzora.cloud");
    if (cookie != null) unauthenticated.cookie(cookie);
    mvc.perform(unauthenticated).andExpect(status().isUnauthorized());
    mvc.perform(activateOwner("pizzapalace", token, "changed-owner-password")).andExpect(status().isBadRequest());
    var owner = owners.findAll().stream().filter(o -> o.username.equals("pizzapalace")).findFirst().orElseThrow();
    assertTrue(encoder.matches("correct-owner-password", owner.passwordHash));
    mvc.perform(post("/api/admin/clients/"+pizza.get("tenant").get("id").asText()+"/invitation")
        .with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())).andExpect(status().isConflict());
    for (String identity : List.of("pizzapalace", "pizzapalace@example.test")) {
      mvc.perform(post("/api/v1/pos/pizzapalace/auth/login").with(csrf()).header("Host", "restaurantpos.texzora.cloud")
          .contentType("application/json").content(body(Map.of("identity", identity, "password", "correct-owner-password"))))
          .andExpect(status().isOk());
    }
  }

  @Test
  void expiredReplacedAndInvalidPasswordsCannotConsumeInvitation() throws Exception {
    var pizza = provisionOwner("pizzapalace");
    String token = pizza.get("activationToken").asText();
    mvc.perform(activateOwner("pizzapalace", token, "short")).andExpect(status().isBadRequest());
    mvc.perform(activateOwner("pizzapalace", token, "é".repeat(37))).andExpect(status().isBadRequest());
    assertFalse(db.queryForObject("select used from one_time_token where token_hash=?", Boolean.class, secrets.hash(token)));
    mvc.perform(post("/api/v1/pos/pizzapalace/auth/activate").header("Host", "restaurantpos.texzora.cloud")
        .contentType("application/json").content(body(Map.of("token",token,"password","correct-owner-password"))))
        .andExpect(status().isForbidden());
    var replacement = mvc.perform(post("/api/admin/clients/"+pizza.get("tenant").get("id").asText()+"/invitation")
        .with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())).andExpect(status().isOk())
        .andExpect(jsonPath("$.activationUrl").value(org.hamcrest.Matchers.startsWith("https://restaurantpos.texzora.cloud/pizzapalace/activate#token=")))
        .andReturn();
    String next = json.readTree(replacement.getResponse().getContentAsString()).get("activationToken").asText();
    mvc.perform(activateOwner("pizzapalace", token, "correct-owner-password")).andExpect(status().isBadRequest());
    db.update("update one_time_token set expires_at=now()-interval '1 minute' where token_hash=?", secrets.hash(next));
    mvc.perform(activateOwner("pizzapalace", next, "correct-owner-password")).andExpect(status().isBadRequest());
    assertNull(owners.findAll().get(0).passwordHash);
  }

  @Test
  void concurrentActivationHasExactlyOneWinner() throws Exception {
    String token = provisionOwner("pizzapalace").get("activationToken").asText();
    var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
    var start = new java.util.concurrent.CountDownLatch(1);
    try {
      java.util.concurrent.Callable<Integer> activate = () -> {
        start.await();
        return mvc.perform(activateOwner("pizzapalace", token, "concurrent-owner-password")).andReturn().getResponse().getStatus();
      };
      var first = pool.submit(activate); var second = pool.submit(activate); start.countDown();
      var statuses = new ArrayList<>(List.of(first.get(15, java.util.concurrent.TimeUnit.SECONDS), second.get(15, java.util.concurrent.TimeUnit.SECONDS)));
      Collections.sort(statuses); assertEquals(List.of(200, 400), statuses);
      assertEquals(1, db.queryForObject("select count(*) from audit_event where event_type='Owner Activated'", Integer.class));
    } finally { pool.shutdownNow(); }
  }

  @Test
  void legacyActivationMigrationBackfillsOnlyUnambiguousOwners() throws Exception {
    // Exercise the actual migration in a private schema on the disposable test database.
    String migration;
    try (var stream = getClass().getResourceAsStream("/db/migration/V3__tenant_bound_owner_activation.sql")) {
      migration = new String(java.util.Objects.requireNonNull(stream).readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
    }
    final String sql = migration;
    db.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) connection -> {
      String schema = "activation_migration_" + UUID.randomUUID().toString().replace("-", "");
      try (var statement = connection.createStatement()) {
        statement.execute("create schema " + schema);
        try {
          statement.execute("set search_path to " + schema);
          statement.execute("create table tenant(id uuid primary key); create table owner_membership(owner_id uuid,tenant_id uuid,role text); create table one_time_token(id uuid primary key,identity_id uuid,purpose text,used boolean default false)");
          var a=UUID.randomUUID(); var b=UUID.randomUUID(); var single=UUID.randomUUID(); var ambiguous=UUID.randomUUID();
          statement.execute("insert into tenant values ('"+a+"'),('"+b+"')");
          statement.execute("insert into owner_membership values ('"+single+"','"+a+"','OWNER'),('"+ambiguous+"','"+a+"','OWNER'),('"+ambiguous+"','"+b+"','OWNER')");
          var valid=UUID.randomUUID(); var invalid=UUID.randomUUID(); var reset=UUID.randomUUID();
          statement.execute("insert into one_time_token(id,identity_id,purpose) values ('"+valid+"','"+single+"','OWNER_ACTIVATION'),('"+invalid+"','"+ambiguous+"','OWNER_ACTIVATION'),('"+reset+"','"+single+"','ADMIN_RESET')");
          statement.execute(sql);
          try (var rows=statement.executeQuery("select tenant_id,used from one_time_token where id='"+valid+"'")) {
            assertTrue(rows.next()); assertEquals(a,rows.getObject(1)); assertFalse(rows.getBoolean(2));
          }
          try (var rows=statement.executeQuery("select tenant_id,used from one_time_token where id='"+invalid+"'")) {
            assertTrue(rows.next()); assertNull(rows.getObject(1)); assertTrue(rows.getBoolean(2));
          }
          try (var rows=statement.executeQuery("select tenant_id,used from one_time_token where id='"+reset+"'")) {
            assertTrue(rows.next()); assertNull(rows.getObject(1)); assertFalse(rows.getBoolean(2));
          }
        } finally { statement.execute("set search_path to public"); statement.execute("drop schema " + schema + " cascade"); }
      }
      return null;
    });
  }

  @Test
  void catalogTermsOverrideSubmittedDatesAndAllowPaidRenewal() throws Exception {
    plan.billingPeriod="TRIAL"; plan=plans.save(plan);
    var input=client("trial-cafe"); input.put("trialDays",90); input.put("endDate",LocalDate.now().plusYears(20).toString());
    var result=mvc.perform(post("/api/admin/clients").with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
        .header("Idempotency-Key",UUID.randomUUID().toString()).contentType("application/json").content(body(input)))
        .andExpect(status().isOk()).andReturn();
    var tenantId=UUID.fromString(json.readTree(result.getResponse().getContentAsString()).get("tenant").get("id").asText());
    var subscription=db.queryForMap("select * from subscription where tenant_id=?",tenantId);
    assertEquals(7,subscription.get("trial_days"));
    assertEquals(LocalDate.now().plusDays(6),((java.sql.Date)subscription.get("end_date")).toLocalDate());
    assertEquals(new java.math.BigDecimal("0.00"),subscription.get("agreed_price"));
    plan.billingPeriod="ANNUAL"; plan=plans.save(plan);
    var renewal=new LinkedHashMap<String,Object>();
    renewal.put("planId",plan.id);renewal.put("startDate","2027-01-31");renewal.put("trialDays",7);renewal.put("status","ACTIVE");renewal.put("version",subscription.get("version"));
    mvc.perform(put("/api/admin/subscriptions/"+subscription.get("id")).with(user(EMAIL).roles("SUPER_ADMIN")).with(csrf())
        .contentType("application/json").content(body(renewal)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.billingCycle").value("ANNUAL"))
        .andExpect(jsonPath("$.endDate").value("2028-02-06"));
  }

  @Test
  void lifecycleExpiresTrialsWithoutReactivatingSuspensions() throws Exception {
    var receipt=provisionOwner("expire-cafe");
    var tenant=UUID.fromString(receipt.get("tenant").get("id").asText());
    db.update("update subscription set start_date=?,end_date=?,trial_days=7,status='TRIAL' where tenant_id=?",LocalDate.now().minusDays(10),LocalDate.now().minusDays(4),tenant);
    new SubscriptionLifecycle(db).refresh();
    assertEquals("EXPIRED",db.queryForObject("select status from subscription where tenant_id=?",String.class,tenant));
    db.update("update subscription set status='SUSPENDED' where tenant_id=?",tenant);
    new SubscriptionLifecycle(db).refresh();
    assertEquals("SUSPENDED",db.queryForObject("select status from subscription where tenant_id=?",String.class,tenant));
  }

  @Test
  void catalogMigrationSavesSevenPrivateActivePlansAndPreservesExisting() throws Exception {
    final String migration;
    try(var stream=getClass().getResourceAsStream("/db/migration/V4__restaurant_plan_catalog.sql")) {
      migration=new String(Objects.requireNonNull(stream).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8);
    }
    db.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) connection -> {
      String schema="plan_migration_"+UUID.randomUUID().toString().replace("-", "");
      try(var statement=connection.createStatement()) {
        statement.execute("create schema "+schema);
        try {
          statement.execute("create table "+schema+".plan (like public.plan including all)");
          statement.execute("insert into "+schema+".plan select * from public.plan");
          statement.execute("alter table "+schema+".plan drop column billing_period, drop column catalog_key");
          statement.execute("set search_path to "+schema+", public");
          statement.execute(migration);
          try(var rows=statement.executeQuery("select count(*),count(*) filter(where status='ACTIVE' and not public_visible and not price_published) from plan where catalog_key is not null")) {
            assertTrue(rows.next());assertEquals(7,rows.getInt(1));assertEquals(7,rows.getInt(2));
          }
          try(var rows=statement.executeQuery("select count(*) from plan where catalog_key is null")) { assertTrue(rows.next());assertEquals(1,rows.getInt(1)); }
        } finally { statement.execute("set search_path to public");statement.execute("drop schema "+schema+" cascade"); }
      }
      return null;
    });
  }

  @Test
  void pathTenantResolutionRejectsHostAndHeaderSpoofing() throws Exception {
    provisionOwner("testrest");
    mvc.perform(get("/api/v1/pos/testrest/context").header("Host", "restaurantpos.texzora.cloud")).andExpect(status().isOk());
    for (String host : List.of("evil.test", "testrest.restaurantpos.texzora.cloud"))
      mvc.perform(get("/api/v1/pos/testrest/context").header("Host", host)).andExpect(status().isBadRequest());
    for (String header : List.of("X-Tenant-ID", "X-Tenant-Slug", "X-Restaurant-Slug", "X-Forwarded-Host"))
      mvc.perform(get("/api/v1/pos/testrest/context").header("Host", "restaurantpos.texzora.cloud").header(header, "other-tenant")).andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/pos/unknown/context").header("Host", "restaurantpos.texzora.cloud")).andExpect(status().isNotFound());
    mvc.perform(get("/api/public/pos/tls-authorization").param("domain", "testrest.restaurantpos.texzora.cloud")).andExpect(status().isNotFound());
    assertEquals(0, db.queryForObject("select count(*) from hostname_reservation", Integer.class));
  }
  record PosFixture(String slug,UUID tenant,UUID owner,UUID branch,String principal) {}
  PosFixture posFixture(String slug) throws Exception {
    var r=provisionOwner(slug);var tenant=UUID.fromString(r.get("tenant").get("id").asText());
    UUID owner=db.queryForObject("select owner_id from owner_membership where tenant_id=?",UUID.class,tenant);
    db.update("update owner_identity set status='ACTIVE' where id=?",owner);
    UUID branch=db.queryForObject("select id from branch where tenant_id=?",UUID.class,tenant);
    return new PosFixture(slug,tenant,owner,branch,"pos:"+tenant+":"+owner);
  }
  org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder posCall(PosFixture f,String method,String path,Object input) throws Exception {
    var call=org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(org.springframework.http.HttpMethod.valueOf(method),"/api/v1/pos/"+f.slug+"/"+path)
      .header("Host","restaurantpos.texzora.cloud").with(user(f.principal).roles("POS_OWNER"));
    if(input!=null)call.with(csrf()).contentType("application/json").content(body(input));return call;
  }
  com.fasterxml.jackson.databind.JsonNode posJson(PosFixture f,String method,String path,Object input) throws Exception {
    return json.readTree(mvc.perform(posCall(f,method,path,input)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
  }
  @Test void posWorkspacePersistsByTenantAndBranchWithOptimisticVersions() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    String root="branches/"+f.branch+"/workspace";
    assertEquals(0,posJson(f,"GET",root,null).get("states").size());
    var tables=List.of(Map.of("id","table-1","name","Table 1","floor","Ground Floor","status","available","guests",0));
    var created=posJson(f,"PUT",root+"/tables",Map.of("payload",tables,"version",0));
    assertEquals(1,created.get("version").asLong());
    assertEquals("Table 1",posJson(f,"GET",root,null).get("states").get("tables").get("payload").get(0).get("name").asText());
    mvc.perform(posCall(f,"PUT",root+"/tables",Map.of("payload",List.of(),"version",0))).andExpect(status().isConflict());
    var updated=posJson(f,"PUT",root+"/tables",Map.of("payload",List.of(),"version",1));
    assertEquals(2,updated.get("version").asLong());
    mvc.perform(posCall(f,"PUT",root+"/unknown",Map.of("payload",List.of(),"version",0))).andExpect(status().isNotFound());
    mvc.perform(posCall(f,"PUT",root+"/staff",Map.of("payload",Map.of("forged",true),"version",0))).andExpect(status().isBadRequest());
    mvc.perform(posCall(other,"GET",root,null)).andExpect(status().isNotFound());
    assertEquals(0,posJson(other,"GET","branches/"+other.branch+"/workspace",null).get("states").size());
  }
  @Test void posCustomersAndGroupsAreTenantScopedAndVersioned() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    assertEquals(0,posJson(f,"GET","customers",null).get("items").size());
    var group=posJson(f,"POST","customer-groups",Map.of(
        "name","VIP","description","Frequent guests","discountRate","7.50","active",true,"version",0));
    String groupId=group.get("id").asText();
    var input=new HashMap<String,Object>();
    input.put("name","Ada Guest");input.put("email","ADA@EXAMPLE.TEST");input.put("phone","0771234567");
    input.put("address","Colombo");input.put("notes","Window table");input.put("groupId",groupId);
    input.put("active",true);input.put("version",0);
    var customer=posJson(f,"POST","customers",input);String customerId=customer.get("id").asText();
    assertEquals("ada@example.test",customer.get("email").asText());
    assertEquals("VIP",customer.get("groupName").asText());
    assertEquals("0.00",customer.get("spent").asText());assertEquals(0,customer.get("visits").asInt());
    input.put("name","Ada Updated");
    var updated=posJson(f,"PUT","customers/"+customerId,input);
    assertEquals(1,updated.get("version").asLong());assertEquals("Ada Updated",updated.get("name").asText());
    mvc.perform(posCall(f,"PUT","customers/"+customerId,input)).andExpect(status().isConflict());
    input.put("version",1);input.put("name","Duplicate Email");
    mvc.perform(posCall(f,"POST","customers",input)).andExpect(status().isConflict());
    assertEquals(1,posJson(f,"GET","customers",null).get("items").size());
    assertEquals(0,posJson(other,"GET","customers",null).get("items").size());
    mvc.perform(posCall(other,"PUT","customers/"+customerId,input)).andExpect(status().isNotFound());
    mvc.perform(posCall(other,"PUT","customer-groups/"+groupId,Map.of(
        "name","Forged","description","","discountRate","0","active",true,"version",0))).andExpect(status().isConflict());
  }
  @Test void posSuppliersAndPurchaseOrdersCalculateReceiveAndIsolate() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    var ingredient=posJson(f,"POST","branches/"+f.branch+"/ingredients",Map.of(
        "name","Tomatoes","category","Produce","unit","kg","reorderLevel","2.000","unitCost","80.00",
        "initialQuantity","1.000","active",true,"version",0));
    String ingredientId=ingredient.get("id").asText();
    var supplier=posJson(f,"POST","suppliers",Map.of(
        "name","Fresh Foods","contactPerson","Sam","email","ORDERS@FRESH.TEST","phone","0112345678",
        "address","Colombo","taxNumber","VAT-1","notes","Morning delivery","active",true,"version",0));
    assertEquals("orders@fresh.test",supplier.get("email").asText());
    String supplierId=supplier.get("id").asText();
    var trackedLine=new HashMap<String,Object>();trackedLine.put("ingredientId",ingredientId);
    trackedLine.put("description","Tomatoes");trackedLine.put("quantity","2.500");trackedLine.put("unitCost","100.00");
    var lines=List.of(
        trackedLine,
        Map.of("description","Cheese","quantity","3.000","unitCost","250.00"));
    var input=Map.of("supplierId",supplierId,"orderDate","2026-11-06","expectedDate","2026-11-07",
        "taxRate","10.00","notes","Kitchen stock","lines",lines);
    String path="branches/"+f.branch+"/purchases";
    var purchase=posJson(f,"POST",path,input);String purchaseId=purchase.get("id").asText();
    assertEquals("PO-000001",purchase.get("number").asText());
    assertEquals("1000.00",purchase.get("subtotal").asText());assertEquals("100.00",purchase.get("tax").asText());
    assertEquals("1100.00",purchase.get("total").asText());assertEquals(2,purchase.get("itemCount").asInt());
    assertEquals(1,posJson(f,"GET",path,null).get("items").size());
    assertEquals(0,posJson(other,"GET","branches/"+other.branch+"/purchases",null).get("items").size());
    mvc.perform(posCall(other,"GET",path,null)).andExpect(status().isNotFound());
    var received=posJson(f,"POST",path+"/"+purchaseId+"/receive",Map.of());
    assertEquals("RECEIVED",received.get("status").asText());
    assertEquals(received.get("lines").get(0).get("quantity").asText(),received.get("lines").get(0).get("receivedQuantity").asText());
    mvc.perform(posCall(f,"POST",path+"/"+purchaseId+"/receive",Map.of())).andExpect(status().isConflict());
    var stocked=posJson(f,"GET","branches/"+f.branch+"/ingredients",null).get("items").get(0);
    assertEquals("3.500",stocked.get("quantity").asText());
    assertEquals(1,db.queryForObject("select count(*) from pos_stock_movement where movement_type='PURCHASE_RECEIPT'",Integer.class));
    mvc.perform(posCall(f,"POST",path+"/"+purchaseId+"/cancel",Map.of())).andExpect(status().isConflict());
    mvc.perform(posCall(f,"POST",path,Map.of("supplierId",supplierId,"orderDate","2026-11-07","expectedDate","2026-11-06",
        "taxRate","0","notes","","lines",lines))).andExpect(status().isBadRequest());
    assertEquals(1,db.queryForObject("select count(*) from pos_purchase",Integer.class));
  }
  @Test void posInventoryLedgerAdjustsStockAndIsolatesTenants() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    String root="branches/"+f.branch+"/ingredients";
    var created=posJson(f,"POST",root,Map.of(
        "name","Mozzarella","category","Dairy","unit","kg","reorderLevel","3.000","unitCost","900.00",
        "initialQuantity","10.000","active",true,"version",0));
    String id=created.get("id").asText();assertEquals("10.000",created.get("quantity").asText());
    assertEquals(1,posJson(f,"GET","branches/"+f.branch+"/stock-movements",null).get("items").size());
    var received=posJson(f,"POST",root+"/"+id+"/adjust",Map.of("quantity","2.500","reason","MANUAL_RECEIPT","note","Delivery"));
    assertEquals("12.500",received.get("quantity").asText());
    var corrected=posJson(f,"POST",root+"/"+id+"/adjust",Map.of("quantity","-1.000","reason","COUNT_CORRECTION","note","Count"));
    assertEquals("11.500",corrected.get("quantity").asText());
    var wasted=posJson(f,"POST",root+"/"+id+"/adjust",Map.of("quantity","-0.500","reason","WASTE","note","Spoilage"));
    assertEquals("11.000",wasted.get("quantity").asText());
    mvc.perform(posCall(f,"POST",root+"/"+id+"/adjust",Map.of("quantity","-99","reason","COUNT_CORRECTION","note","Invalid"))).andExpect(status().isConflict());
    mvc.perform(posCall(f,"POST",root+"/"+id+"/adjust",Map.of("quantity","1","reason","WASTE","note","Invalid"))).andExpect(status().isBadRequest());
    assertEquals(4,posJson(f,"GET","branches/"+f.branch+"/stock-movements",null).get("items").size());
    assertEquals(0,posJson(other,"GET","branches/"+other.branch+"/ingredients",null).get("items").size());
    mvc.perform(posCall(other,"POST","branches/"+other.branch+"/ingredients/"+id+"/adjust",Map.of("quantity","1","reason","MANUAL_RECEIPT","note","Forged"))).andExpect(status().isNotFound());
  }
  @Test void posRecipesPersistAndConsumeStockExactlyOnce() throws Exception {
    var f=posFixture("pizzapalace");
    var ingredient=posJson(f,"POST","branches/"+f.branch+"/ingredients",Map.of(
        "name","Pizza Dough","category","Prep","unit","pcs","reorderLevel","1.000","unitCost","120.00",
        "initialQuantity","5.000","active",true,"version",0));
    String ingredientId=ingredient.get("id").asText();
    UUID category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Pizza","archived",false,"version",0)).get("id").asText());
    var itemInput=new HashMap<String,Object>(menuItem(category,"1000.00",0));
    itemInput.put("recipe",List.of(Map.of("ingredientId",ingredientId,"quantity","1.500")));
    var item=posJson(f,"POST","menu/items",itemInput);String itemId=item.get("id").asText();
    assertEquals(ingredientId,item.get("recipe").get(0).get("ingredientId").asText());
    assertEquals("1.500",posJson(f,"GET","menu",null).get("items").get(0).get("recipe").get(0).get("quantity").asText());
    var quote=Map.of("lines",List.of(Map.of("itemId",itemId,"quantity",2,"version",0)),"settingsVersion",0);
    var payment=Map.of("quote",quote,"expectedTotal","2000.00","tendered","2000.00");
    UUID key=UUID.randomUUID();
    String sales="branches/"+f.branch+"/sales";
    mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk());
    var board=posJson(f,"GET","branches/"+f.branch+"/kitchen-tickets",null);assertEquals(1,board.get("items").size());
    var kitchenTicket=board.get("items").get(0);String kitchenId=kitchenTicket.get("id").asText();assertEquals(1,kitchenTicket.get("lines").size());
    var preparing=posJson(f,"PUT","branches/"+f.branch+"/kitchen-tickets/"+kitchenId,Map.of("status","PREPARING","version",0));
    assertEquals("PREPARING",preparing.get("status").asText());
    mvc.perform(posCall(f,"PUT","branches/"+f.branch+"/kitchen-tickets/"+kitchenId,Map.of("status","READY","version",0))).andExpect(status().isConflict());
    posJson(f,"PUT","branches/"+f.branch+"/kitchen-tickets/"+kitchenId,Map.of("status","READY","version",1));
    posJson(f,"PUT","branches/"+f.branch+"/kitchen-tickets/"+kitchenId,Map.of("status","COMPLETED","version",2));
    assertEquals(0,posJson(f,"GET","branches/"+f.branch+"/kitchen-tickets",null).get("items").size());
    var stocked=posJson(f,"GET","branches/"+f.branch+"/ingredients",null).get("items").get(0);
    assertEquals("2.000",stocked.get("quantity").asText());
    assertEquals("-3.000",posJson(f,"GET","branches/"+f.branch+"/stock-movements",null).get("items").get(0).get("quantity").asText());
    mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk());
    assertEquals("2.000",posJson(f,"GET","branches/"+f.branch+"/ingredients",null).get("items").get(0).get("quantity").asText());
    mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",UUID.randomUUID())).andExpect(status().isConflict());
    assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));
    assertEquals(1,db.queryForObject("select count(*) from pos_stock_movement where movement_type='SALE_CONSUMPTION'",Integer.class));
  }
  @Test void posFloorPlanPersistsVersionsAndTenantScope() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");String root="branches/"+f.branch;
    assertEquals(0,posJson(f,"GET",root+"/floor-plan",null).get("floors").size());
    var floor=posJson(f,"POST",root+"/floors",Map.of("name","Ground Floor","sortOrder",0,"active",true,"version",0));
    String floorId=floor.get("id").asText();
    var input=new HashMap<String,Object>();input.put("floorId",floorId);input.put("name","Table 01");input.put("capacity",4);
    input.put("status","AVAILABLE");input.put("active",true);input.put("version",0);
    var table=posJson(f,"POST",root+"/tables",input);String tableId=table.get("id").asText();
    assertEquals("Ground Floor",table.get("floor").asText());assertEquals("AVAILABLE",table.get("status").asText());
    input.put("status","OCCUPIED");
    var occupied=posJson(f,"PUT",root+"/tables/"+tableId,input);
    assertEquals("OCCUPIED",occupied.get("status").asText());assertEquals(1,occupied.get("version").asLong());
    mvc.perform(posCall(f,"PUT",root+"/tables/"+tableId,input)).andExpect(status().isConflict());
    var plan=posJson(f,"GET",root+"/floor-plan",null);assertEquals(1,plan.get("floors").size());assertEquals(1,plan.get("tables").size());
    assertEquals(0,posJson(other,"GET","branches/"+other.branch+"/floor-plan",null).get("tables").size());
    input.put("version",1);
    mvc.perform(posCall(other,"POST","branches/"+other.branch+"/tables",input)).andExpect(status().isNotFound());
    mvc.perform(posCall(other,"GET",root+"/floor-plan",null)).andExpect(status().isNotFound());
  }
  Map<String,Object> menuItem(UUID category,String price,long version) {
    return Map.of("categoryId",category,"name","Coffee","description","Fresh coffee","price",price,"available",true,"archived",false,"version",version);
  }
  @Test void posMenuPersistsFoodIconAcrossCreateEditAndReload() throws Exception {
    var f=posFixture("pizzapalace");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    var input=new HashMap<String,Object>(menuItem(category,"19.99",0));
    String icon="https://api.iconify.design/emojione/hamburger.svg";
    input.put("iconUrl",icon);
    var item=posJson(f,"POST","menu/items",input);
    assertEquals(icon,item.get("iconUrl").asText());
    assertEquals(icon,db.queryForObject("select icon_url from pos_item where id=?",String.class,UUID.fromString(item.get("id").asText())));
    assertEquals(icon,posJson(f,"GET","menu",null).get("items").get(0).get("iconUrl").asText());
    String fallback="data:image/svg+xml;base64,PHN2Zy8+";
    input.put("iconUrl",fallback);
    var edited=posJson(f,"PUT","menu/items/"+item.get("id").asText(),input);
    assertEquals(fallback,edited.get("iconUrl").asText());
    assertEquals(fallback,posJson(f,"GET","menu",null).get("items").get(0).get("iconUrl").asText());
    posJson(f,"PUT","menu/items/"+item.get("id").asText(),menuItem(category,"20.00",1));
    assertEquals(fallback,posJson(f,"GET","menu",null).get("items").get(0).get("iconUrl").asText());
  }
  @Test void posSizePricesPersistClearAndPreserveOmittedFields() throws Exception {
    var f=posFixture("pizzapalace");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    var input=new HashMap<String,Object>(menuItem(category,"19.99",0));
    input.put("mediumPrice","24.99");input.put("largePrice","29.99");
    var item=posJson(f,"POST","menu/items",input);String path="menu/items/"+item.get("id").asText();
    assertEquals("24.99",item.get("mediumPrice").asText());assertEquals("29.99",item.get("largePrice").asText());
    assertEquals("29.99",posJson(f,"GET","menu",null).get("items").get(0).get("largePrice").asText());
    var preserved=posJson(f,"PUT",path,menuItem(category,"20.00",0));
    assertEquals("24.99",preserved.get("mediumPrice").asText());assertEquals("29.99",preserved.get("largePrice").asText());
    input.put("version",1);input.put("mediumPrice",null);input.put("largePrice","0");
    var cleared=posJson(f,"PUT",path,input);
    assertTrue(cleared.get("mediumPrice").isNull());assertEquals("0.00",cleared.get("largePrice").asText());
    for(String invalid:List.of("-1","1.001","100000000","")) {
      input.put("mediumPrice",invalid);
      mvc.perform(posCall(f,"POST","menu/items",input)).andExpect(status().isBadRequest());
    }
    input.remove("price");mvc.perform(posCall(f,"POST","menu/items",input)).andExpect(status().isBadRequest());
  }
  @Test void posMixedSizeSaleSnapshotsPricesValidatesSizesAndRetries() throws Exception {
    var f=posFixture("pizzapalace");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    var input=new HashMap<String,Object>(menuItem(category,"19.99",0));input.put("largePrice","29.99");
    var item=posJson(f,"POST","menu/items",input);String id=item.get("id").asText();
    String quotes="branches/"+f.branch+"/quotes",sales="branches/"+f.branch+"/sales";
    var regular=Map.of("itemId",id,"quantity",1,"version",0);
    var large=Map.of("itemId",id,"size","LARGE","quantity",2,"version",0);
    var quoteInput=Map.of("lines",List.of(regular,large),"settingsVersion",0);
    var quote=posJson(f,"POST",quotes,quoteInput);assertEquals("79.97",quote.get("total").asText());
    assertEquals("REGULAR",quote.get("lines").get(0).get("size").asText());
    mvc.perform(posCall(f,"POST",quotes,Map.of("lines",List.of(regular,regular),"settingsVersion",0))).andExpect(status().isBadRequest());
    mvc.perform(posCall(f,"POST",quotes,Map.of("lines",List.of(Map.of("itemId",id,"size","MEDIUM","quantity",1,"version",0)),"settingsVersion",0))).andExpect(status().isConflict());
    mvc.perform(posCall(f,"POST",quotes,Map.of("lines",List.of(Map.of("itemId",id,"size","XL","quantity",1,"version",0)),"settingsVersion",0))).andExpect(status().isBadRequest());
    var payment=Map.of("quote",quoteInput,"expectedTotal","79.97","tendered","100.00");UUID key=UUID.randomUUID();
    var sale=json.readTree(mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    assertEquals("20.03",sale.get("change").asText());assertEquals("LARGE",sale.get("lines").get(1).get("size").asText());
    assertEquals("29.99",sale.get("lines").get(1).get("unitPrice").asText());
    assertEquals(2,db.queryForObject("select count(*) from pos_sale_line where item_id=?",Integer.class,UUID.fromString(id)));
    assertEquals(2,db.queryForObject("select quantity from pos_sale_line where item_id=? and size='LARGE'",Integer.class,UUID.fromString(id)));
    input.put("largePrice",null);posJson(f,"PUT","menu/items/"+id,input);
    mvc.perform(posCall(f,"POST",quotes,quoteInput)).andExpect(status().isConflict());
    mvc.perform(posCall(f,"POST",quotes,Map.of("lines",List.of(Map.of("itemId",id,"size","LARGE","quantity",1,"version",1)),"settingsVersion",0))).andExpect(status().isConflict());
    var saved=posJson(f,"GET",sales+"/"+sale.get("id").asText(),null);
    assertEquals("29.99",saved.get("lines").get(1).get("unitPrice").asText());
    mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(sale.get("id").asText()));
    assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));
  }
  @Test void posMenuExtrasPersistValidateAndPreserveOmittedValues() throws Exception {
    var f=posFixture("pizzapalace");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    UUID cheese=UUID.randomUUID();
    var input=new HashMap<String,Object>(menuItem(category,"1000",0));
    input.put("addOns",List.of(Map.of("id",cheese,"name"," Cheese ","price","200.00")));
    var created=posJson(f,"POST","menu/items",input);String path="menu/items/"+created.get("id").asText();
    assertEquals("Cheese",created.get("addOns").get(0).get("name").asText());
    assertEquals("200.00",posJson(f,"GET","menu",null).get("items").get(0).get("addOns").get(0).get("price").asText());
    var preserved=posJson(f,"PUT",path,menuItem(category,"1000",0));assertEquals(cheese.toString(),preserved.get("addOns").get(0).get("id").asText());
    input.put("version",1);input.put("addOns",List.of(Map.of("id",cheese,"name","Cheese","price","0")));
    assertEquals("0.00",posJson(f,"PUT",path,input).get("addOns").get(0).get("price").asText());
    for(String price:List.of("-1","0.001","")) {
      input.put("addOns",List.of(Map.of("id",cheese,"name","Cheese","price",price)));
      mvc.perform(posCall(f,"POST","menu/items",input)).andExpect(status().isBadRequest());
    }
    input.put("addOns",List.of(Map.of("id",cheese,"name"," ","price","200")));
    mvc.perform(posCall(f,"POST","menu/items",input)).andExpect(status().isBadRequest());
    var duplicate=Map.of("id",cheese,"name","Cheese","price","200");input.put("addOns",List.of(duplicate,duplicate));
    mvc.perform(posCall(f,"POST","menu/items",input)).andExpect(status().isBadRequest());
    input.put("version",2);input.put("addOns",List.of());
    assertTrue(posJson(f,"PUT",path,input).get("addOns").isEmpty());
  }
  @Test void posMealConfigurationsSnapshotExtrasAndAuditOrderOnlyOverrides() throws Exception {
    var f=posFixture("pizzapalace");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    UUID cheese=UUID.randomUUID(),sausage=UUID.randomUUID();
    var input=new HashMap<String,Object>(menuItem(category,"1000",0));input.put("largePrice","1500");
    input.put("addOns",List.of(Map.of("id",cheese,"name","Cheese","price","200"),Map.of("id",sausage,"name","Sausage","price","200")));
    String id=posJson(f,"POST","menu/items",input).get("id").asText();
    String quotes="branches/"+f.branch+"/quotes",sales="branches/"+f.branch+"/sales";
    var cheeseSelection=Map.of("addOnId",cheese,"quantity",1,"unitPrice","200");
    var sausageSelection=Map.of("addOnId",sausage,"quantity",2,"unitPrice","150");
    var largeCheese=Map.of("itemId",id,"size","LARGE","quantity",1,"version",0,"addOns",List.of(cheeseSelection));
    var largePlain=Map.of("itemId",id,"size","LARGE","quantity",1,"version",0);
    var regularSausage=Map.of("itemId",id,"size","REGULAR","quantity",2,"version",0,"addOns",List.of(sausageSelection));
    var quoteInput=Map.of("lines",List.of(largeCheese,largePlain,regularSausage),"settingsVersion",0);
    var quote=posJson(f,"POST",quotes,quoteInput);assertEquals("5800.00",quote.get("total").asText());
    assertEquals("1000.00",quote.get("lines").get(2).get("baseUnitPrice").asText());
    assertEquals("1300.00",quote.get("lines").get(2).get("unitPrice").asText());
    mvc.perform(posCall(f,"POST",quotes,Map.of("lines",List.of(largeCheese,largeCheese),"settingsVersion",0))).andExpect(status().isBadRequest());
    for(Object extra:List.of(Map.of("addOnId",UUID.randomUUID(),"quantity",1,"unitPrice","200"),Map.of("addOnId",cheese,"quantity",0,"unitPrice","200"),Map.of("addOnId",cheese,"quantity",1,"unitPrice","-1"),Map.of("addOnId",cheese,"quantity",1,"unitPrice","1.001"))) {
      var bad=Map.of("lines",List.of(Map.of("itemId",id,"quantity",1,"version",0,"addOns",List.of(extra))),"settingsVersion",0);
      int status=extra instanceof Map<?,?> m && m.get("quantity").equals(1) && m.get("unitPrice").equals("200")?409:400;
      mvc.perform(posCall(f,"POST",quotes,bad)).andExpect(status().is(status));
    }
    var duplicateExtras=Map.of("lines",List.of(Map.of("itemId",id,"quantity",1,"version",0,"addOns",List.of(cheeseSelection,cheeseSelection))),"settingsVersion",0);
    mvc.perform(posCall(f,"POST",quotes,duplicateExtras)).andExpect(status().isBadRequest());
    assertEquals("200.00",posJson(f,"GET","menu",null).get("items").get(0).get("addOns").get(1).get("price").asText());
    UUID key=UUID.randomUUID();var payment=Map.of("quote",quoteInput,"expectedTotal","5800.00","tendered","6000.00");
    var sale=json.readTree(mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    assertEquals("200.00",sale.get("change").asText());
    var snapshot=sale.get("lines").get(2).get("addOns").get(0);
    assertEquals(2,snapshot.get("quantity").asInt());assertEquals("150.00",snapshot.get("unitPrice").asText());assertEquals("200.00",snapshot.get("defaultPrice").asText());assertTrue(snapshot.get("overridden").asBoolean());
    assertEquals(3,db.queryForObject("select count(*) from pos_sale_line",Integer.class));
    assertEquals("150.00",json.readTree(db.queryForObject("select add_ons::text from pos_sale_line where size='REGULAR'",String.class)).get(0).get("unitPrice").asText());
    assertEquals("1000.00",db.queryForObject("select base_unit_price::text from pos_sale_line where size='REGULAR'",String.class));
    var auditData=json.readTree(db.queryForObject("select metadata from audit_event where event_type='POS Cash Sale Completed'",String.class));
    assertEquals(1,auditData.get("extraPriceOverrides").size());
    input.put("addOns",List.of());posJson(f,"PUT","menu/items/"+id,input);
    mvc.perform(posCall(f,"POST",quotes,quoteInput)).andExpect(status().isConflict());
    mvc.perform(posCall(f,"POST",sales,payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(sale.get("id").asText()));
    var saved=posJson(f,"GET",sales+"/"+sale.get("id").asText(),null);
    assertEquals("Sausage",saved.get("lines").get(2).get("addOns").get(0).get("name").asText());
    assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));
  }
  @Test void posDashboardAggregatesSavedSalesByBranchLocalDayAndOrderType() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    var zone=ZoneId.of("Asia/Colombo");var today=LocalDate.now(zone);var monday=today.with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    UUID second=UUID.randomUUID();db.update("insert into branch(id,created_at,tenant_id,name,address) values (?,now(),?,'Second','Test')",second,f.tenant);
    String endpoint="branches/"+f.branch+"/dashboard";
    var empty=posJson(f,"GET",endpoint,null);assertEquals(7,empty.get("dailySales").size());assertEquals("0.00",empty.get("todayTotals").get("total").asText());
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","archived",false,"version",0)).get("id").asText());
    var item=posJson(f,"POST","menu/items",menuItem(category,"10.00",0));
    String[] types={"DINE_IN","TAKEAWAY","DELIVERY","COUNTER","COUNTER"};
    var dates=List.of(today.atStartOfDay(zone).toInstant(),today.atTime(23,59,59).atZone(zone).toInstant(),monday.atStartOfDay(zone).toInstant(),monday.atStartOfDay(zone).toInstant().minusSeconds(1),today.plusDays(1).atStartOfDay(zone).toInstant());
    for(int i=0;i<types.length;i++) {
      var quote=Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",i+1,"version",0)),"settingsVersion",0);
      var payment=Map.of("quote",quote,"expectedTotal",String.valueOf((i+1)*10),"tendered","100","orderType",types[i]);
      var sale=json.readTree(mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",payment).header("Idempotency-Key",UUID.randomUUID())).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
      assertEquals(types[i],sale.get("orderType").asText());
      db.update("update pos_sale set created_at=? where id=?",java.sql.Timestamp.from(dates.get(i)),UUID.fromString(sale.get("id").asText()));
    }
    var result=posJson(f,"GET",endpoint,null);
    assertEquals(monday.toString(),result.get("weekStart").asText());assertEquals("Asia/Colombo",result.get("timeZone").asText());
    boolean isMonday=today.equals(monday);
    assertEquals(isMonday?3:2,result.get("todayTotals").get("orderCount").asInt());
    assertEquals(isMonday?"60.00":"30.00",result.get("todayTotals").get("total").asText());
    assertEquals(isMonday?"20.00":"15.00",result.get("todayTotals").get("averageOrderValue").asText());
    assertEquals(1,result.get("orderTypes").get(0).get("orderCount").asInt());assertEquals(1,result.get("orderTypes").get(1).get("orderCount").asInt());assertEquals(0,result.get("orderTypes").get(3).get("orderCount").asInt());
    var weekly=java.math.BigDecimal.ZERO;for(var day:result.get("dailySales"))weekly=weekly.add(new java.math.BigDecimal(day.get("total").asText()));
    assertEquals(new java.math.BigDecimal("60.00"),weekly);
    assertEquals(0,posJson(f,"GET","branches/"+second+"/dashboard",null).get("todayTotals").get("orderCount").asInt());
    mvc.perform(posCall(other,"GET",endpoint,null)).andExpect(status().isNotFound());
    var branchPayment=Map.of("quote",Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",1,"version",0)),"settingsVersion",0),"expectedTotal","10","tendered","10");
    mvc.perform(posCall(f,"POST","branches/"+second+"/sales",branchPayment).header("Idempotency-Key",UUID.randomUUID())).andExpect(status().isOk()).andExpect(jsonPath("$.orderType").value("TAKEAWAY"));
    assertEquals(1,posJson(f,"GET","branches/"+second+"/dashboard",null).get("todayTotals").get("orderCount").asInt());
    assertEquals(isMonday?3:2,posJson(f,"GET",endpoint,null).get("todayTotals").get("orderCount").asInt());
  }
  @Test void posCashSaleSnapshotsChargesAndRetriesAtomically() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    var category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Drinks","archived",false,"version",0)).get("id").asText());
    var item=posJson(f,"POST","menu/items",menuItem(category,"19.99",0));
    posJson(f,"PUT","settings",Map.of("taxRate","12.50","serviceRate","10.00","version",0));
    var quoteInput=Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",3,"version",0)),"settingsVersion",1);
    var quote=posJson(f,"POST","branches/"+f.branch+"/quotes",quoteInput);
    assertEquals("59.97",quote.get("subtotal").asText());assertEquals("7.50",quote.get("tax").asText());assertEquals("6.00",quote.get("serviceCharge").asText());assertEquals("73.47",quote.get("total").asText());
    var payment=Map.of("quote",quoteInput,"expectedTotal","73.47","tendered","100.00");UUID key=UUID.randomUUID();
    var result=mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andReturn();
    var receipt=json.readTree(result.getResponse().getContentAsString());assertEquals("26.53",receipt.get("change").asText());assertEquals("R-000001",receipt.get("receiptNumber").asText());
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",payment).header("Idempotency-Key",key)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(receipt.get("id").asText()));
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",Map.of("quote",quoteInput,"expectedTotal","73.47","tendered","200.00")).header("Idempotency-Key",key)).andExpect(status().isConflict());
    assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));assertEquals(1,db.queryForObject("select count(*) from pos_cash_payment",Integer.class));
    posJson(f,"PUT","menu/items/"+item.get("id").asText(),menuItem(category,"25.00",0));
    var saved=posJson(f,"GET","branches/"+f.branch+"/sales/"+receipt.get("id").asText(),null);
    assertEquals("19.99",saved.get("lines").get(0).get("unitPrice").asText());assertEquals("73.47",saved.get("total").asText());
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",payment).header("Idempotency-Key",UUID.randomUUID())).andExpect(status().isConflict());
    mvc.perform(posCall(other,"GET","branches/"+f.branch+"/sales/"+receipt.get("id").asText(),null)).andExpect(status().isNotFound());
    mvc.perform(posCall(other,"PUT","menu/items/"+item.get("id").asText(),menuItem(category,"1.00",1))).andExpect(status().isNotFound());
    assertEquals(0,posJson(other,"GET","menu",null).get("items").size());
    var freshInput=Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",1,"version",1)),"settingsVersion",1);
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",Map.of("quote",freshInput,"expectedTotal","30.63","tendered","1.00")).header("Idempotency-Key",UUID.randomUUID())).andExpect(status().isBadRequest());
    assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));
    db.update("update subscription set status='SUSPENDED' where tenant_id=?",f.tenant);
    mvc.perform(posCall(f,"GET","menu",null)).andExpect(status().isForbidden());
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/quotes",freshInput)).andExpect(status().isForbidden());
  }
  @Test void posConcurrentCheckoutAndRlsPoolContext() throws Exception {
    var f=posFixture("pizzapalace");var other=posFixture("cafegreen");
    UUID category=UUID.fromString(posJson(f,"POST","menu/categories",Map.of("name","Food","version",0,"archived",false)).get("id").asText());
    var item=posJson(f,"POST","menu/items",menuItem(category,"0.05",0));
    posJson(f,"PUT","settings",Map.of("taxRate","10","serviceRate","10","version",0));
    var quoteInput=Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",1,"version",0)),"settingsVersion",1);
    assertEquals("0.07",posJson(f,"POST","branches/"+f.branch+"/quotes",quoteInput).get("total").asText());
    UUID key=UUID.randomUUID();var payment=Map.of("quote",quoteInput,"expectedTotal","0.07","tendered","1.00");
    var pool=java.util.concurrent.Executors.newFixedThreadPool(2);var start=new java.util.concurrent.CountDownLatch(1);
    try{
      java.util.concurrent.Callable<Integer> pay=()->{start.await();return mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",payment).header("Idempotency-Key",key)).andReturn().getResponse().getStatus();};
      var a=pool.submit(pay);var b=pool.submit(pay);start.countDown();assertEquals(200,a.get(20,java.util.concurrent.TimeUnit.SECONDS));assertEquals(200,b.get(20,java.util.concurrent.TimeUnit.SECONDS));
      assertEquals(1,db.queryForObject("select count(*) from pos_sale",Integer.class));
    }finally{pool.shutdownNow();}
    db.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) connection->{
      connection.setAutoCommit(false);
      try(var statement=connection.createStatement()){
        statement.execute("set local role texzora_runtime");
        new RuntimeDatabaseGuard(new JdbcTemplate(new org.springframework.jdbc.datasource.SingleConnectionDataSource(connection,true)),true).afterPropertiesSet();
        try(var rows=statement.executeQuery("select count(*) from pos_sale")){rows.next();assertEquals(0,rows.getInt(1));}
        statement.execute("select set_config('texzora.tenant_id','"+f.tenant+"',true)");
        try(var rows=statement.executeQuery("select count(*) from pos_sale")){rows.next();assertEquals(1,rows.getInt(1));}
        statement.execute("select set_config('texzora.tenant_id','"+other.tenant+"',true)");
        try(var rows=statement.executeQuery("select count(*) from pos_sale")){rows.next();assertEquals(0,rows.getInt(1));}
        var save=connection.setSavepoint();assertThrows(java.sql.SQLException.class,()->statement.execute("delete from pos_sale"));connection.rollback(save);
        save=connection.setSavepoint();assertThrows(java.sql.SQLException.class,()->statement.execute("insert into pos_category(id,tenant_id,name) values ('"+UUID.randomUUID()+"','"+f.tenant+"','Forbidden')"));connection.rollback(save);
        connection.rollback();statement.execute("set local role texzora_runtime");
        try(var rows=statement.executeQuery("select count(*) from pos_sale")){rows.next();assertEquals(0,rows.getInt(1));}
        try(var rows=statement.executeQuery("select rolsuper,rolbypassrls from pg_roles where rolname=current_user")){rows.next();assertFalse(rows.getBoolean(1));assertFalse(rows.getBoolean(2));}
        connection.rollback();
      }finally{connection.setAutoCommit(true);}
      return null;
    });
  }

  @Test void posRejectsInvalidAndStaleMenuRequestsWithoutRecordingSales() throws Exception {
    var f=posFixture("pizzapalace");var cat=posJson(f,"POST","menu/categories",Map.of("name","Drinks","version",0,"archived",false));
    UUID category=UUID.fromString(cat.get("id").asText());var item=posJson(f,"POST","menu/items",menuItem(category,"50.00",0));
    mvc.perform(posCall(f,"PUT","settings",Map.of("taxRate","100.01","serviceRate","0","version",0))).andExpect(status().isBadRequest());
    for(Object quantity:List.of(0,-1,1000,1.5)){
      var input=Map.of("lines",List.of(Map.of("itemId",item.get("id").asText(),"quantity",quantity,"version",0)),"settingsVersion",0);
      mvc.perform(posCall(f,"POST","branches/"+f.branch+"/quotes",input)).andExpect(status().isBadRequest());
    }
    var lines=List.of(Map.of("itemId",item.get("id").asText(),"quantity",1,"version",0));var input=Map.of("lines",lines,"settingsVersion",0);
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/sales",Map.of("quote",input,"expectedTotal","50.00","tendered","100.00"))).andExpect(status().isBadRequest());
    posJson(f,"PUT","settings",Map.of("taxRate","5","serviceRate","0","version",0));
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/quotes",input)).andExpect(status().isConflict());
    posJson(f,"PUT","menu/categories/"+category,Map.of("name","Drinks","version",0,"archived",true));
    mvc.perform(posCall(f,"POST","branches/"+f.branch+"/quotes",Map.of("lines",lines,"settingsVersion",1))).andExpect(status().isConflict());
    mvc.perform(posCall(f,"PUT","menu/categories/"+category,Map.of("name","Drinks","version",0,"archived",false))).andExpect(status().isConflict());
    assertEquals(0,db.queryForObject("select count(*) from pos_sale",Integer.class));
  }

}
