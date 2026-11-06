package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}/branches/{branch}/kitchen-tickets")
public class PosKitchenController {
  private final PosKitchenService kitchen;
  public PosKitchenController(PosKitchenService kitchen){this.kitchen=kitchen;}
  @GetMapping Object list(@PathVariable String slug,@PathVariable UUID branch,HttpServletRequest request,Authentication auth){
    return kitchen.list(request,slug,auth.getName(),branch);
  }
  @PutMapping("/{id}") Object transition(@PathVariable String slug,@PathVariable UUID branch,@PathVariable UUID id,
      @Valid @RequestBody PosKitchenService.TransitionInput input,HttpServletRequest request,Authentication auth){
    return kitchen.transition(request,slug,auth.getName(),branch,id,input);
  }
}
