package cloud.texzora.platform;

import static cloud.texzora.platform.Errors.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PosSalesService {
  private final PosAccess access; private final JdbcTemplate db; private final AuditService audit;
  private final ObjectMapper json; private final Secrets secrets;
  public PosSalesService(PosAccess access,JdbcTemplate db,AuditService audit,ObjectMapper json,Secrets secrets) { this.access=access;this.db=db;this.audit=audit;this.json=json;this.secrets=secrets; }
  public record CategoryInput(@NotBlank @Size(max=100) String name,boolean archived,@Min(0) long version) {}
  public record ItemInput(@NotNull UUID categoryId,@NotBlank @Size(max=120) String name,@NotNull @Size(max=500) String description,@NotNull @DecimalMin("0") @DecimalMax("99999999.99") @Digits(integer=8,fraction=2) BigDecimal price,@Size(max=10000) String iconUrl,JsonNode mediumPrice,JsonNode largePrice,@Size(max=50) List<@Valid AddOnInput> addOns,@Size(max=100) List<@Valid RecipeInput> recipe,boolean available,boolean archived,@Min(0) long version) {}
  public record AddOnInput(@NotNull UUID id,@NotBlank @Size(max=100) String name,@NotNull @DecimalMin("0") @DecimalMax("99999999.99") @Digits(integer=8,fraction=2) BigDecimal price) {}
  public record RecipeInput(@NotNull UUID ingredientId,@NotNull @DecimalMin("0.001") @Digits(integer=11,fraction=3) BigDecimal quantity) {}
  public record SelectedAddOn(@NotNull UUID addOnId,@Min(1) @Max(999) int quantity,@NotNull @DecimalMin("0") @DecimalMax("99999999.99") @Digits(integer=8,fraction=2) BigDecimal unitPrice) {}
  public record SettingsInput(@NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal taxRate,@NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal serviceRate,@Min(0) long version) {}
  public enum MenuSize { REGULAR, MEDIUM, LARGE }
  public record LineInput(@NotNull UUID itemId,@Min(1) @Max(999) int quantity,@Min(0) long version,MenuSize size,@Size(max=50) List<@Valid SelectedAddOn> addOns) {
    public LineInput { if(size==null) size=MenuSize.REGULAR; if(addOns==null) addOns=List.of(); }
  }
  private BigDecimal optionalPrice(JsonNode value) {
    if(value==null || value.isNull()) return null;
    if(!value.isNumber() && !value.isTextual()) throw new Problem(400,"Invalid size price.");
    try {
      String text=value.asText();
      if(!text.matches("[0-9]+(\\.[0-9]{1,2})?")) throw new NumberFormatException();
      BigDecimal amount=new BigDecimal(text);
      if(amount.compareTo(new BigDecimal("99999999.99"))>0) throw new NumberFormatException();
      return amount;
    } catch(NumberFormatException ex) { throw new Problem(400,"Size prices must be nonnegative amounts with at most two decimal places."); }
  }
  public record QuoteInput(@NotEmpty @Size(max=100) List<@Valid LineInput> lines,@Min(0) long settingsVersion) {}
  public enum OrderType { DINE_IN, TAKEAWAY, DELIVERY, COUNTER }
  public record PaymentInput(@NotNull @Valid QuoteInput quote,@NotNull @DecimalMin("0") @DecimalMax("999999999999.99") @Digits(integer=12,fraction=2) BigDecimal expectedTotal,@NotNull @DecimalMin("0") @DecimalMax("999999999999.99") @Digits(integer=12,fraction=2) BigDecimal tendered,OrderType orderType,@Size(max=100) String tableName,UUID customerId) {
    public PaymentInput { if(orderType==null) orderType=OrderType.TAKEAWAY; }
  }
  record Scope(Tenant tenant,OwnerIdentity owner) {}
  private Scope scope(HttpServletRequest req,String slug,String principal) {
    var tenant=access.tenant(req,slug);var owner=access.member(tenant,principal);
    db.queryForObject("select set_config('texzora.tenant_id',?,true)",String.class,tenant.id.toString());
    db.update("insert into pos_settings(tenant_id) values (?) on conflict do nothing",tenant.id);
    return new Scope(tenant,owner);
  }
  private void branch(UUID tenant,UUID branch) {
    if(db.queryForObject("select count(*) from branch where tenant_id=? and id=?",Integer.class,tenant,branch)!=1) throw new Problem(404,"Branch not found.");
  }
  private Map<String,Object> one(String sql,Object...args) {
    var rows=db.queryForList(sql,args);if(rows.size()!=1)throw new Problem(404,"Record not found.");return itemRow(rows.get(0));
  }
  private Map<String,Object> itemRow(Map<String,Object> row) {
    if(row.get("addOns") instanceof String value) {
      try { row.put("addOns",json.readTree(value)); } catch(Exception ex) { throw new IllegalStateException(ex); }
    }
    return row;
  }
  private String addOnsJson(List<AddOnInput> addOns) {
    var ids=new HashSet<UUID>();var normalized=new ArrayList<Map<String,Object>>();
    for(var extra:addOns) {
      if(!ids.add(extra.id))throw new Problem(400,"Extra IDs must be unique.");
      normalized.add(Map.of("id",extra.id,"name",extra.name.trim(),"price",money(extra.price)));
    }
    return encode(normalized);
  }
  private List<AddOnInput> savedAddOns(Object value) {
    try { return Arrays.asList(json.readValue(value.toString(),AddOnInput[].class)); }
    catch(Exception ex) { throw new IllegalStateException(ex); }
  }
  private static final String CATEGORY="select id,name,archived,version from pos_category where tenant_id=?";
  private static final String ITEM="select id,category_id as \"categoryId\",name,description,icon_url as \"iconUrl\",add_ons::text as \"addOns\",price::text as price,medium_price::text as \"mediumPrice\",large_price::text as \"largePrice\",available,archived,version from pos_item where tenant_id=?";
  private Map<String,Object> itemWithRecipe(UUID tenant,UUID id) {
    var item=one(ITEM+" and id=?",tenant,id);
    item.put("recipe",db.queryForList("select r.ingredient_id as \"ingredientId\",i.name,i.unit,r.quantity::text as quantity " +
        "from pos_recipe_component r join pos_ingredient i on i.tenant_id=r.tenant_id and i.id=r.ingredient_id " +
        "where r.tenant_id=? and r.item_id=? order by lower(i.name),i.id",tenant,id));
    return item;
  }
  private Map<String,Object> settings(UUID tenant) { return one("select tax_rate::text as \"taxRate\",service_rate::text as \"serviceRate\",version from pos_settings where tenant_id=?",tenant); }
  public Object menu(HttpServletRequest req,String slug,String principal) {
    var s=scope(req,slug,principal);var items=db.queryForList(ITEM+" order by name,id",s.tenant.id).stream().map(this::itemRow).toList();
    var recipes=db.queryForList("select r.item_id as \"itemId\",r.ingredient_id as \"ingredientId\",i.name,i.unit,r.quantity::text as quantity " +
        "from pos_recipe_component r join pos_ingredient i on i.tenant_id=r.tenant_id and i.id=r.ingredient_id " +
        "where r.tenant_id=? order by lower(i.name),i.id",s.tenant.id);
    var byItem=new HashMap<UUID,List<Map<String,Object>>>();
    for(var recipe:recipes)byItem.computeIfAbsent((UUID)recipe.get("itemId"),ignored->new ArrayList<>()).add(recipe);
    for(var item:items)item.put("recipe",byItem.getOrDefault((UUID)item.get("id"),List.of()));
    return Map.of("categories",db.queryForList(CATEGORY+" order by name,id",s.tenant.id),"items",items);
  }
  public Object category(HttpServletRequest req,String slug,String principal,UUID id,CategoryInput in) {
    var s=scope(req,slug,principal);
    if(id==null){id=UUID.randomUUID();db.update("insert into pos_category(id,tenant_id,name,archived) values (?,?,?,?)",id,s.tenant.id,in.name.trim(),in.archived);}
    else if(db.update("update pos_category set name=?,archived=?,version=version+1 where tenant_id=? and id=? and version=?",in.name.trim(),in.archived,s.tenant.id,id,in.version)!=1)throw new Problem(409,"Category changed or unavailable. Reload and try again.");
    audit.record("POS Category Updated",s.tenant.id,id.toString());return one(CATEGORY+" and id=?",s.tenant.id,id);
  }
  public Object item(HttpServletRequest req,String slug,String principal,UUID id,ItemInput in) {
    var s=scope(req,slug,principal);
    one(CATEGORY+" and id=? for share",s.tenant.id,in.categoryId);
    var medium=optionalPrice(in.mediumPrice);var large=optionalPrice(in.largePrice);
    String extras=in.addOns==null?"[]":addOnsJson(in.addOns);
    if(id==null){id=UUID.randomUUID();db.update("insert into pos_item(id,tenant_id,category_id,name,description,price,icon_url,medium_price,large_price,add_ons,available,archived) values (?,?,?,?,?,?,?,?,?,?::jsonb,?,?)",id,s.tenant.id,in.categoryId,in.name.trim(),in.description.trim(),in.price,in.iconUrl,medium,large,extras,in.available,in.archived);}
    else if(db.update("update pos_item set category_id=?,name=?,description=?,price=?,icon_url=coalesce(?,icon_url),medium_price=case when ? then ? else medium_price end,large_price=case when ? then ? else large_price end,add_ons=case when ? then ?::jsonb else add_ons end,available=?,archived=?,version=version+1 where tenant_id=? and id=? and version=?",in.categoryId,in.name.trim(),in.description.trim(),in.price,in.iconUrl,in.mediumPrice!=null,medium,in.largePrice!=null,large,in.addOns!=null,extras,in.available,in.archived,s.tenant.id,id,in.version)!=1)throw new Problem(409,"Item changed or unavailable. Reload and try again.");
    if(in.recipe!=null) {
      var ids=new HashSet<UUID>();
      for(var component:in.recipe) {
        if(!ids.add(component.ingredientId))throw new Problem(400,"Recipe ingredients must be unique.");
        Integer found=db.queryForObject("select count(*) from pos_ingredient where tenant_id=? and id=? and active",Integer.class,s.tenant.id,component.ingredientId);
        if(found==null||found!=1)throw new Problem(404,"Recipe ingredient not found.");
      }
      db.update("delete from pos_recipe_component where tenant_id=? and item_id=?",s.tenant.id,id);
      for(var component:in.recipe)db.update("insert into pos_recipe_component(id,tenant_id,item_id,ingredient_id,quantity) values (?,?,?,?,?)",
          UUID.randomUUID(),s.tenant.id,id,component.ingredientId,component.quantity);
    }
    audit.record("POS Item Updated",s.tenant.id,id.toString());return itemWithRecipe(s.tenant.id,id);
  }
  public Object settings(HttpServletRequest req,String slug,String principal){return settings(scope(req,slug,principal).tenant.id);}
  public Object settings(HttpServletRequest req,String slug,String principal,SettingsInput in){
    var s=scope(req,slug,principal);
    if(db.update("update pos_settings set tax_rate=?,service_rate=?,version=version+1 where tenant_id=? and version=?",in.taxRate,in.serviceRate,s.tenant.id,in.version)!=1)throw new Problem(409,"Settings changed. Reload and try again.");
    audit.record("POS Charges Updated",s.tenant.id,"Tax and service rates updated");return settings(s.tenant.id);
  }
  private Map<String,Object> calculate(UUID tenant,QuoteInput input) {
    var settings=one("select * from pos_settings where tenant_id=? for share",tenant);
    if(((Number)settings.get("version")).longValue()!=input.settingsVersion)throw new Problem(409,"Charges changed. Reload the menu and review your totals.");
    var lines=new ArrayList<Map<String,Object>>();BigDecimal subtotal=BigDecimal.ZERO;
    var ids=new HashSet<String>();
    // Stable lock order prevents checkout deadlocks across item sets.
    for(var line:input.lines.stream().sorted(Comparator.comparing(l->l.itemId.toString())).toList()){
      var item=one("select i.id,i.name,i.add_ons::text,i.price,i.medium_price,i.large_price,i.version,i.available,i.archived,c.archived as category_archived from pos_item i join pos_category c on c.tenant_id=i.tenant_id and c.id=i.category_id where i.tenant_id=? and i.id=? for share of i,c",tenant,line.itemId);
      if(!Boolean.TRUE.equals(item.get("available"))||Boolean.TRUE.equals(item.get("archived"))||Boolean.TRUE.equals(item.get("category_archived"))||((Number)item.get("version")).longValue()!=line.version)throw new Problem(409,"Menu changed or an item is unavailable. Reload the menu and review your cart.");
      var price=(BigDecimal)item.get(switch(line.size) { case REGULAR -> "price";case MEDIUM -> "medium_price";case LARGE -> "large_price"; });
      if(price==null)throw new Problem(409,"Selected size is no longer available. Reload the menu.");
      var definitions=new HashMap<UUID,AddOnInput>();
      for(var extra:savedAddOns(item.get("add_ons"))) definitions.put(extra.id,extra);
      var selectedIds=new HashSet<UUID>();var snapshots=new ArrayList<Map<String,Object>>();
      BigDecimal effectivePrice=price;
      for(var extra:line.addOns.stream().sorted(Comparator.comparing(e->e.addOnId.toString())).toList()) {
        if(!selectedIds.add(extra.addOnId))throw new Problem(400,"Combine duplicate extras into one quantity.");
        var definition=definitions.get(extra.addOnId);
        if(definition==null)throw new Problem(409,"An extra is no longer available for this menu item. Reload the menu.");
        effectivePrice=effectivePrice.add(extra.unitPrice.multiply(BigDecimal.valueOf(extra.quantity)));
        snapshots.add(Map.of("id",extra.addOnId,"name",definition.name,"quantity",extra.quantity,"defaultPrice",money(definition.price),"unitPrice",money(extra.unitPrice),"overridden",definition.price.compareTo(extra.unitPrice)!=0));
      }
      String identity=line.itemId+":"+line.size+":"+encode(snapshots);
      if(!ids.add(identity))throw new Problem(400,"Combine identical meal configurations into one line.");
      var total=effectivePrice.multiply(BigDecimal.valueOf(line.quantity));subtotal=subtotal.add(total);
      lines.add(Map.of("itemId",line.itemId,"name",item.get("name"),"size",line.size.name(),"quantity",line.quantity,"baseUnitPrice",money(price),"addOns",snapshots,"unitPrice",money(effectivePrice),"lineTotal",money(total),"version",line.version));
    }
    var tax=subtotal.multiply((BigDecimal)settings.get("tax_rate")).movePointLeft(2).setScale(2,RoundingMode.HALF_UP);
    var service=subtotal.multiply((BigDecimal)settings.get("service_rate")).movePointLeft(2).setScale(2,RoundingMode.HALF_UP);
    var total=subtotal.add(tax).add(service);
    if(total.signum()<=0||total.compareTo(new BigDecimal("999999999999.99"))>0)throw new Problem(400,"Sale total must be positive and within the supported amount.");
    return Map.of("lines",lines,"subtotal",money(subtotal),"tax",money(tax),"serviceCharge",money(service),"total",money(total),"taxRate",settings.get("tax_rate").toString(),"serviceRate",settings.get("service_rate").toString(),"currency","LKR");
  }
  public Object quote(HttpServletRequest req,String slug,String principal,UUID branch,QuoteInput in){var s=scope(req,slug,principal);branch(s.tenant.id,branch);return calculate(s.tenant.id,in);}
  private String encode(Object value){try{return json.writeValueAsString(value);}catch(Exception e){throw new IllegalStateException(e);}}
  private Object decode(String value){try{return json.readValue(value,Map.class);}catch(Exception e){throw new IllegalStateException(e);}}
  private static String money(BigDecimal value){return value.setScale(2,RoundingMode.HALF_UP).toPlainString();}
  public Object pay(HttpServletRequest req,String slug,String principal,UUID branch,UUID key,PaymentInput input){
    var s=scope(req,slug,principal);branch(s.tenant.id,branch);
    db.update("insert into pos_receipt_counter(tenant_id,branch_id) values (?,?) on conflict do nothing",s.tenant.id,branch);
    var counter=one("select next_number from pos_receipt_counter where tenant_id=? and branch_id=? for update",s.tenant.id,branch);
    String hash=secrets.hash(encode(input));
    var existing=db.queryForList("select request_hash,receipt::text from pos_sale where tenant_id=? and branch_id=? and idempotency_key=?",s.tenant.id,branch,key);
    if(!existing.isEmpty()){
      if(!hash.equals(existing.get(0).get("request_hash")))throw new Problem(409,"This checkout key belongs to a different sale.");
      return decode((String)existing.get(0).get("receipt"));
    }
    var quote=calculate(s.tenant.id,input.quote);var total=new BigDecimal((String)quote.get("total"));
    if(total.compareTo(input.expectedTotal)!=0)throw new Problem(409,"Total changed. Review the new quote before paying.");
    if(input.tendered.compareTo(total)<0)throw new Problem(400,"Tendered cash is less than the sale total.");
    String customerName="Walk-in Customer";
    if(input.customerId!=null) {
      var customer=db.queryForList("select name from pos_customer where tenant_id=? and id=? and active for share",s.tenant.id,input.customerId);
      if(customer.size()!=1)throw new Problem(404,"Customer not found.");customerName=(String)customer.get(0).get("name");
    }
    var change=input.tendered.subtract(total);UUID id=UUID.randomUUID();UUID ticketId=UUID.randomUUID();long number=((Number)counter.get("next_number")).longValue();
    var details=one("select name,address from branch where tenant_id=? and id=?",s.tenant.id,branch);
    var receipt=new LinkedHashMap<String,Object>(quote);
    receipt.put("id",id);receipt.put("branchId",branch);receipt.put("receiptNumber",String.format("R-%06d",number));receipt.put("kitchenTicketId",ticketId);receipt.put("kitchenTicketNumber",String.format("KOT-%06d",number));receipt.put("createdAt",Instant.now().toString());
    receipt.put("restaurantName",s.tenant.restaurantName);receipt.put("restaurantAddress",s.tenant.address);receipt.put("phone",s.tenant.phone);receipt.put("logo",s.tenant.logoData==null?"":s.tenant.logoData);
    receipt.put("branchName",details.get("name"));receipt.put("branchAddress",details.get("address"));receipt.put("cashier",s.owner.username);receipt.put("customerId",input.customerId==null?"":input.customerId);receipt.put("customerName",customerName);receipt.put("orderType",input.orderType.name());receipt.put("tableName",input.tableName==null?"":input.tableName.trim());receipt.put("paymentMethod","CASH");receipt.put("tendered",money(input.tendered));receipt.put("change",money(change));
    db.update("insert into pos_sale(id,tenant_id,branch_id,receipt_number,idempotency_key,request_hash,cashier_id,customer_id,subtotal,tax,service_charge,total,receipt) values (?,?,?,?,?,?,?,?,?,?,?,?,?::jsonb)",id,s.tenant.id,branch,number,key,hash,s.owner.id,input.customerId,new BigDecimal((String)quote.get("subtotal")),new BigDecimal((String)quote.get("tax")),new BigDecimal((String)quote.get("serviceCharge")),total,encode(receipt));
    db.update("insert into pos_kitchen_ticket(id,tenant_id,branch_id,sale_id,ticket_number,table_name,order_type,station) values (?,?,?,?,?,?,?,'Hot kitchen')",
        ticketId,s.tenant.id,branch,id,number,input.tableName==null||input.tableName.isBlank()?null:input.tableName.trim(),input.orderType.name());
    for(var line:(List<?>)quote.get("lines")){
      var l=(Map<?,?>)line;UUID saleLineId=UUID.randomUUID();
      db.update("insert into pos_sale_line(id,tenant_id,sale_id,item_id,name,size,quantity,unit_price,line_total,base_unit_price,add_ons) values (?,?,?,?,?,?,?,?,?,?,?::jsonb)",saleLineId,s.tenant.id,id,l.get("itemId"),l.get("name"),l.get("size"),l.get("quantity"),new BigDecimal(l.get("unitPrice").toString()),new BigDecimal(l.get("lineTotal").toString()),new BigDecimal(l.get("baseUnitPrice").toString()),encode(l.get("addOns")));
      var notes=new ArrayList<String>();
      for(var value:(List<?>)l.get("addOns")){var extra=(Map<?,?>)value;notes.add(extra.get("quantity")+"× "+extra.get("name"));}
      String lineName=l.get("name")+("REGULAR".equals(l.get("size"))?"":" ("+l.get("size")+")");
      String note=String.join(", ",notes);if(note.length()>500)note=note.substring(0,500);
      db.update("insert into pos_kitchen_ticket_line(id,tenant_id,ticket_id,sale_line_id,name,quantity,note) values (?,?,?,?,?,?,?)",
          UUID.randomUUID(),s.tenant.id,ticketId,saleLineId,lineName,l.get("quantity"),note);
    }
    var consumption=db.queryForList("select r.ingredient_id,sum(r.quantity*l.quantity) as quantity,i.unit_cost " +
        "from pos_sale_line l join pos_recipe_component r on r.tenant_id=l.tenant_id and r.item_id=l.item_id " +
        "join pos_ingredient i on i.tenant_id=r.tenant_id and i.id=r.ingredient_id " +
        "where l.tenant_id=? and l.sale_id=? group by r.ingredient_id,i.unit_cost order by r.ingredient_id",s.tenant.id,id);
    for(var value:consumption) {
      UUID ingredient=(UUID)value.get("ingredient_id");BigDecimal quantity=(BigDecimal)value.get("quantity");
      db.update("insert into pos_stock_balance(tenant_id,branch_id,ingredient_id) values (?,?,?) on conflict do nothing",s.tenant.id,branch,ingredient);
      if(db.update("update pos_stock_balance set quantity=quantity-?,version=version+1,updated_at=now() " +
          "where tenant_id=? and branch_id=? and ingredient_id=? and quantity>=?",quantity,s.tenant.id,branch,ingredient,quantity)!=1)
        throw new Problem(409,"Insufficient ingredient stock. Restock inventory and retry checkout.");
      db.update("insert into pos_stock_movement(id,tenant_id,branch_id,ingredient_id,movement_type,quantity,unit_cost," +
              "reference_type,reference_id,note,created_by) values (?,?,?,?,'SALE_CONSUMPTION',?,?,'SALE',?,'Recipe consumption',?)",
          UUID.randomUUID(),s.tenant.id,branch,ingredient,quantity.negate(),value.get("unit_cost"),id,s.owner.id);
    }
    db.update("insert into pos_cash_payment(id,tenant_id,sale_id,amount,tendered,change) values (?,?,?,?,?,?)",UUID.randomUUID(),s.tenant.id,id,total,input.tendered,change);
    if(input.customerId!=null)db.update("update pos_customer set visit_count=visit_count+1,lifetime_spend=lifetime_spend+?,last_visit_at=now(),version=version+1,updated_at=now() where tenant_id=? and id=?",
        total,s.tenant.id,input.customerId);
    db.update("update pos_receipt_counter set next_number=next_number+1 where tenant_id=? and branch_id=?",s.tenant.id,branch);
    var overrides=new ArrayList<Map<String,Object>>();
    for(var value:(List<?>)quote.get("lines")) {
      var line=(Map<?,?>)value;
      for(var extra:(List<?>)line.get("addOns")) if(Boolean.TRUE.equals(((Map<?,?>)extra).get("overridden")))
        overrides.add(Map.of("itemId",line.get("itemId"),"size",line.get("size"),"mealQuantity",line.get("quantity"),"extra",extra));
    }
    audit.record("POS Cash Sale Completed",s.tenant.id,encode(Map.of("saleId",id,"extraPriceOverrides",overrides)));return receipt;
  }
  public Object dashboard(HttpServletRequest req,String slug,String principal,UUID branch) {
    var s=scope(req,slug,principal);branch(s.tenant.id,branch);
    var zone=ZoneId.of("Asia/Colombo");var today=LocalDate.now(zone);
    var monday=today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    var rows=db.queryForList("select (created_at at time zone 'Asia/Colombo')::date as day,coalesce(receipt->>'orderType','TAKEAWAY') as type,count(*) as orders,sum(total) as total from pos_sale where tenant_id=? and branch_id=? and created_at>=? and created_at<? group by day,type",s.tenant.id,branch,Timestamp.from(monday.atStartOfDay(zone).toInstant()),Timestamp.from(today.plusDays(1).atStartOfDay(zone).toInstant()));
    var daily=new ArrayList<Map<String,Object>>();var types=new ArrayList<Map<String,Object>>();
    BigDecimal todayTotal=BigDecimal.ZERO;long todayCount=0;
    for(int i=0;i<7;i++) {
      var date=monday.plusDays(i);BigDecimal total=BigDecimal.ZERO;long count=0;
      for(var row:rows) if(date.toString().equals(row.get("day").toString())) { total=total.add((BigDecimal)row.get("total"));count+=((Number)row.get("orders")).longValue(); }
      daily.add(Map.of("date",date.toString(),"total",money(total),"orderCount",count));
      if(date.equals(today)) { todayTotal=total;todayCount=count; }
    }
    for(var type:OrderType.values()) {
      BigDecimal total=BigDecimal.ZERO;long count=0;
      for(var row:rows) if(today.toString().equals(row.get("day").toString()) && type.name().equals(row.get("type"))) { total=total.add((BigDecimal)row.get("total"));count+=((Number)row.get("orders")).longValue(); }
      types.add(Map.of("type",type.name(),"total",money(total),"orderCount",count));
    }
    return Map.of("timeZone",zone.toString(),"today",today.toString(),"weekStart",monday.toString(),"dailySales",daily,"orderTypes",types,"todayTotals",Map.of("total",money(todayTotal),"orderCount",todayCount,"averageOrderValue",todayCount==0?"0.00":money(todayTotal.divide(BigDecimal.valueOf(todayCount),2,RoundingMode.HALF_UP))));
  }
  public Object history(HttpServletRequest req,String slug,String principal,UUID branch,int page){
    var s=scope(req,slug,principal);branch(s.tenant.id,branch);if(page<0||page>100000)throw new Problem(400,"Invalid page.");
    return Map.of("items",db.queryForList("select id,receipt_number as \"receiptNumber\",created_at as \"createdAt\",total::text as total from pos_sale where tenant_id=? and branch_id=? order by created_at desc,id desc limit 20 offset ?",s.tenant.id,branch,page*20),"page",page,"total",db.queryForObject("select count(*) from pos_sale where tenant_id=? and branch_id=?",Long.class,s.tenant.id,branch));
  }
  public Object receipt(HttpServletRequest req,String slug,String principal,UUID branch,UUID id,boolean key){
    var s=scope(req,slug,principal);branch(s.tenant.id,branch);
    var row=one("select receipt::text from pos_sale where tenant_id=? and branch_id=? and "+(key?"idempotency_key":"id")+"=?",s.tenant.id,branch,id);return decode((String)row.get("receipt"));
  }
}
