package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}")
public class PosPurchasingController {
  private final PosPurchasingService purchasing;

  public PosPurchasingController(PosPurchasingService purchasing) {
    this.purchasing = purchasing;
  }

  @GetMapping("/suppliers")
  Object suppliers(@PathVariable String slug, HttpServletRequest request, Authentication authentication) {
    return purchasing.suppliers(request, slug, authentication.getName());
  }

  @PostMapping("/suppliers")
  Object createSupplier(@PathVariable String slug, @Valid @RequestBody PosPurchasingService.SupplierInput input,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.saveSupplier(request, slug, authentication.getName(), null, input);
  }

  @PutMapping("/suppliers/{id}")
  Object updateSupplier(@PathVariable String slug, @PathVariable UUID id,
      @Valid @RequestBody PosPurchasingService.SupplierInput input,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.saveSupplier(request, slug, authentication.getName(), id, input);
  }

  @GetMapping("/branches/{branch}/purchases")
  Object purchases(@PathVariable String slug, @PathVariable UUID branch,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.list(request, slug, authentication.getName(), branch);
  }

  @PostMapping("/branches/{branch}/purchases")
  Object create(@PathVariable String slug, @PathVariable UUID branch,
      @Valid @RequestBody PosPurchasingService.PurchaseInput input,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.create(request, slug, authentication.getName(), branch, input);
  }

  @PostMapping("/branches/{branch}/purchases/{id}/receive")
  Object receive(@PathVariable String slug, @PathVariable UUID branch, @PathVariable UUID id,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.receive(request, slug, authentication.getName(), branch, id);
  }

  @PostMapping("/branches/{branch}/purchases/{id}/cancel")
  Object cancel(@PathVariable String slug, @PathVariable UUID branch, @PathVariable UUID id,
      HttpServletRequest request, Authentication authentication) {
    return purchasing.cancel(request, slug, authentication.getName(), branch, id);
  }
}
