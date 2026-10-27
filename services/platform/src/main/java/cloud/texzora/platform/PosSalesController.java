package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}")
public class PosSalesController {
  private final PosSalesService sales;
  public PosSalesController(PosSalesService sales) { this.sales=sales; }
  @GetMapping("/menu") Object menu(@PathVariable String slug,HttpServletRequest req,Authentication auth) { return sales.menu(req,slug,auth.getName()); }
  @PostMapping("/menu/categories") Object category(@PathVariable String slug,@Valid @RequestBody PosSalesService.CategoryInput input,HttpServletRequest req,Authentication auth) { return sales.category(req,slug,auth.getName(),null,input); }
  @PutMapping("/menu/categories/{id}") Object category(@PathVariable String slug,@PathVariable UUID id,@Valid @RequestBody PosSalesService.CategoryInput input,HttpServletRequest req,Authentication auth) { return sales.category(req,slug,auth.getName(),id,input); }
  @PostMapping("/menu/items") Object item(@PathVariable String slug,@Valid @RequestBody PosSalesService.ItemInput input,HttpServletRequest req,Authentication auth) { return sales.item(req,slug,auth.getName(),null,input); }
  @PutMapping("/menu/items/{id}") Object item(@PathVariable String slug,@PathVariable UUID id,@Valid @RequestBody PosSalesService.ItemInput input,HttpServletRequest req,Authentication auth) { return sales.item(req,slug,auth.getName(),id,input); }
  @GetMapping("/settings") Object settings(@PathVariable String slug,HttpServletRequest req,Authentication auth) { return sales.settings(req,slug,auth.getName()); }
  @PutMapping("/settings") Object settings(@PathVariable String slug,@Valid @RequestBody PosSalesService.SettingsInput input,HttpServletRequest req,Authentication auth) { return sales.settings(req,slug,auth.getName(),input); }
  @PostMapping("/branches/{branch}/quotes") Object quote(@PathVariable String slug,@PathVariable UUID branch,@Valid @RequestBody PosSalesService.QuoteInput input,HttpServletRequest req,Authentication auth) { return sales.quote(req,slug,auth.getName(),branch,input); }
  @PostMapping("/branches/{branch}/sales") Object pay(@PathVariable String slug,@PathVariable UUID branch,@RequestHeader("Idempotency-Key") UUID key,@Valid @RequestBody PosSalesService.PaymentInput input,HttpServletRequest req,Authentication auth) { return sales.pay(req,slug,auth.getName(),branch,key,input); }
  @GetMapping("/branches/{branch}/dashboard") Object dashboard(@PathVariable String slug,@PathVariable UUID branch,HttpServletRequest req,Authentication auth) { return sales.dashboard(req,slug,auth.getName(),branch); }
  @GetMapping("/branches/{branch}/sales") Object history(@PathVariable String slug,@PathVariable UUID branch,@RequestParam(defaultValue="0") int page,HttpServletRequest req,Authentication auth) { return sales.history(req,slug,auth.getName(),branch,page); }
  @GetMapping("/branches/{branch}/sales/by-key/{key}") Object byKey(@PathVariable String slug,@PathVariable UUID branch,@PathVariable UUID key,HttpServletRequest req,Authentication auth) { return sales.receipt(req,slug,auth.getName(),branch,key,true); }
  @GetMapping("/branches/{branch}/sales/{id}") Object receipt(@PathVariable String slug,@PathVariable UUID branch,@PathVariable UUID id,HttpServletRequest req,Authentication auth) { return sales.receipt(req,slug,auth.getName(),branch,id,false); }
}
