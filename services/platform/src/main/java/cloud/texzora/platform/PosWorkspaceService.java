package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists editable branch workspace data while the richer restaurant
 * ledgers are introduced module by module. Completed sales and payments do
 * not pass through this store.
 */
@Service
@Transactional
public class PosWorkspaceService {
  static final Set<String> NAMESPACES = Set.of(
      "tables", "tickets", "ingredients", "purchases", "customers", "staff");
  private static final int MAX_ITEMS = 2_000;
  private static final int MAX_BYTES = 512 * 1024;

  public record WorkspaceInput(@NotNull JsonNode payload, @Min(0) long version) {}

  private final PosAccess access;
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final AuditService audit;

  public PosWorkspaceService(PosAccess access, JdbcTemplate db, ObjectMapper json, AuditService audit) {
    this.access = access;
    this.db = db;
    this.json = json;
    this.audit = audit;
  }

  record Scope(Tenant tenant) {}

  private Scope scope(HttpServletRequest request, String slug, String principal, UUID branch) {
    var tenant = access.tenant(request, slug);
    access.member(tenant, principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)", String.class, tenant.id.toString());
    Integer found = db.queryForObject(
        "select count(*) from branch where tenant_id=? and id=?", Integer.class, tenant.id, branch);
    if (found == null || found != 1) throw new Problem(404, "Branch not found.");
    return new Scope(tenant);
  }

  private static void namespace(String namespace) {
    if (!NAMESPACES.contains(namespace)) throw new Problem(404, "Workspace not found.");
  }

  public Object read(HttpServletRequest request, String slug, String principal, UUID branch) {
    var scope = scope(request, slug, principal, branch);
    var states = new LinkedHashMap<String, Object>();
    for (var row : db.queryForList(
        "select namespace,version,payload::text as payload,updated_at as \"updatedAt\" " +
            "from pos_workspace_state where tenant_id=? and branch_id=? order by namespace",
        scope.tenant.id, branch)) {
      try {
        states.put((String) row.get("namespace"), Map.of(
            "version", row.get("version"),
            "payload", json.readTree((String) row.get("payload")),
            "updatedAt", row.get("updatedAt")));
      } catch (Exception error) {
        throw new IllegalStateException("Stored POS workspace JSON is invalid.", error);
      }
    }
    return Map.of("branchId", branch, "states", states);
  }

  public Object write(HttpServletRequest request, String slug, String principal, UUID branch,
      String namespace, WorkspaceInput input) {
    namespace(namespace);
    var scope = scope(request, slug, principal, branch);
    if (!input.payload.isArray()) throw new Problem(400, "Workspace payload must be a list.");
    if (input.payload.size() > MAX_ITEMS) throw new Problem(400, "Workspace contains too many records.");
    final String encoded;
    try {
      encoded = json.writeValueAsString(input.payload);
    } catch (Exception error) {
      throw new Problem(400, "Workspace payload is invalid.");
    }
    if (encoded.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_BYTES)
      throw new Problem(413, "Workspace payload is too large.");

    int changed;
    if (input.version == 0) {
      changed = db.update(
          "insert into pos_workspace_state(tenant_id,branch_id,namespace,version,payload) " +
              "values (?,?,?,1,?::jsonb) on conflict do nothing",
          scope.tenant.id, branch, namespace, encoded);
    } else {
      changed = db.update(
          "update pos_workspace_state set payload=?::jsonb,version=version+1,updated_at=now() " +
              "where tenant_id=? and branch_id=? and namespace=? and version=?",
          encoded, scope.tenant.id, branch, namespace, input.version);
    }
    if (changed != 1) throw new Problem(409, "Workspace changed on another device. Reload and try again.");

    var row = db.queryForMap(
        "select version,payload::text as payload,updated_at as \"updatedAt\" " +
            "from pos_workspace_state where tenant_id=? and branch_id=? and namespace=?",
        scope.tenant.id, branch, namespace);
    audit.record("POS Workspace Updated", scope.tenant.id, namespace + ":" + branch);
    try {
      return Map.of(
          "namespace", namespace,
          "version", row.get("version"),
          "payload", json.readTree((String) row.get("payload")),
          "updatedAt", row.get("updatedAt"));
    } catch (Exception error) {
      throw new IllegalStateException("Stored POS workspace JSON is invalid.", error);
    }
  }
}
