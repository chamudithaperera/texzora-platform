package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}/branches/{branch}")
public class PosInventoryController {
  private final PosInventoryService inventory;

  public PosInventoryController(PosInventoryService inventory) { this.inventory = inventory; }

  @GetMapping("/ingredients")
  Object list(@PathVariable String slug, @PathVariable UUID branch, HttpServletRequest request, Authentication authentication) {
    return inventory.list(request, slug, authentication.getName(), branch);
  }

  @PostMapping("/ingredients")
  Object create(@PathVariable String slug, @PathVariable UUID branch,
      @Valid @RequestBody PosInventoryService.IngredientInput input,
      HttpServletRequest request, Authentication authentication) {
    return inventory.create(request, slug, authentication.getName(), branch, input);
  }

  @PutMapping("/ingredients/{id}")
  Object update(@PathVariable String slug, @PathVariable UUID branch, @PathVariable UUID id,
      @Valid @RequestBody PosInventoryService.IngredientInput input,
      HttpServletRequest request, Authentication authentication) {
    return inventory.update(request, slug, authentication.getName(), branch, id, input);
  }

  @PostMapping("/ingredients/{id}/adjust")
  Object adjust(@PathVariable String slug, @PathVariable UUID branch, @PathVariable UUID id,
      @Valid @RequestBody PosInventoryService.AdjustmentInput input,
      HttpServletRequest request, Authentication authentication) {
    return inventory.adjust(request, slug, authentication.getName(), branch, id, input);
  }

  @GetMapping("/stock-movements")
  Object movements(@PathVariable String slug, @PathVariable UUID branch,
      HttpServletRequest request, Authentication authentication) {
    return inventory.movements(request, slug, authentication.getName(), branch);
  }
}
