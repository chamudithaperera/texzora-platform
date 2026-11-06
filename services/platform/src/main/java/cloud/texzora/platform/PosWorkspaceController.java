package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}/branches/{branch}/workspace")
public class PosWorkspaceController {
  private final PosWorkspaceService workspace;

  public PosWorkspaceController(PosWorkspaceService workspace) {
    this.workspace = workspace;
  }

  @GetMapping
  Object read(@PathVariable String slug, @PathVariable UUID branch,
      HttpServletRequest request, Authentication authentication) {
    return workspace.read(request, slug, authentication.getName(), branch);
  }

  @PutMapping("/{namespace}")
  Object write(@PathVariable String slug, @PathVariable UUID branch,
      @PathVariable String namespace, @Valid @RequestBody PosWorkspaceService.WorkspaceInput input,
      HttpServletRequest request, Authentication authentication) {
    return workspace.write(request, slug, authentication.getName(), branch, namespace, input);
  }
}
