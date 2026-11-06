package cloud.texzora.platform;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pos/{slug}/branches/{branch}")
public class PosFloorPlanController {
  private final PosFloorPlanService floorPlan;
  public PosFloorPlanController(PosFloorPlanService floorPlan) { this.floorPlan=floorPlan; }
  @GetMapping("/floor-plan") Object plan(@PathVariable String slug,@PathVariable UUID branch,HttpServletRequest request,Authentication auth) {
    return floorPlan.plan(request,slug,auth.getName(),branch);
  }
  @PostMapping("/floors") Object createFloor(@PathVariable String slug,@PathVariable UUID branch,@Valid @RequestBody PosFloorPlanService.FloorInput input,HttpServletRequest request,Authentication auth) {
    return floorPlan.saveFloor(request,slug,auth.getName(),branch,null,input);
  }
  @PutMapping("/floors/{id}") Object updateFloor(@PathVariable String slug,@PathVariable UUID branch,@PathVariable UUID id,@Valid @RequestBody PosFloorPlanService.FloorInput input,HttpServletRequest request,Authentication auth) {
    return floorPlan.saveFloor(request,slug,auth.getName(),branch,id,input);
  }
  @PostMapping("/tables") Object createTable(@PathVariable String slug,@PathVariable UUID branch,@Valid @RequestBody PosFloorPlanService.TableInput input,HttpServletRequest request,Authentication auth) {
    return floorPlan.saveTable(request,slug,auth.getName(),branch,null,input);
  }
  @PutMapping("/tables/{id}") Object updateTable(@PathVariable String slug,@PathVariable UUID branch,@PathVariable UUID id,@Valid @RequestBody PosFloorPlanService.TableInput input,HttpServletRequest request,Authentication auth) {
    return floorPlan.saveTable(request,slug,auth.getName(),branch,id,input);
  }
}
