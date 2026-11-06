package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}")
public class PosCustomerController {
  private final PosCustomerService customers;

  public PosCustomerController(PosCustomerService customers) {
    this.customers = customers;
  }

  @GetMapping("/customers")
  Object customers(@PathVariable String slug, HttpServletRequest request, Authentication authentication) {
    return customers.list(request, slug, authentication.getName());
  }

  @PostMapping("/customers")
  Object createCustomer(@PathVariable String slug, @Valid @RequestBody PosCustomerService.CustomerInput input,
      HttpServletRequest request, Authentication authentication) {
    return customers.saveCustomer(request, slug, authentication.getName(), null, input);
  }

  @PutMapping("/customers/{id}")
  Object updateCustomer(@PathVariable String slug, @PathVariable UUID id,
      @Valid @RequestBody PosCustomerService.CustomerInput input,
      HttpServletRequest request, Authentication authentication) {
    return customers.saveCustomer(request, slug, authentication.getName(), id, input);
  }

  @GetMapping("/customer-groups")
  Object groups(@PathVariable String slug, HttpServletRequest request, Authentication authentication) {
    return customers.groups(request, slug, authentication.getName());
  }

  @PostMapping("/customer-groups")
  Object createGroup(@PathVariable String slug, @Valid @RequestBody PosCustomerService.GroupInput input,
      HttpServletRequest request, Authentication authentication) {
    return customers.saveGroup(request, slug, authentication.getName(), null, input);
  }

  @PutMapping("/customer-groups/{id}")
  Object updateGroup(@PathVariable String slug, @PathVariable UUID id,
      @Valid @RequestBody PosCustomerService.GroupInput input,
      HttpServletRequest request, Authentication authentication) {
    return customers.saveGroup(request, slug, authentication.getName(), id, input);
  }
}
