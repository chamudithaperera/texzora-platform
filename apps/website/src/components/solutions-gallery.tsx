"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Grid2X2, Home, Pause, Play, Store, Users, UtensilsCrossed } from "lucide-react";
import { FoodArt } from "./product-ui";

type DemoKind = "billing" | "inventory" | "menu" | "kitchen" | "staff" | "reports";
const capabilities: { kind: DemoKind; name: string; lead: string; tail: string; href: string; title: string }[] = [
  { kind: "billing", name: "POS & Billing", lead: "Keep service moving with ", tail: "Build orders, handle modifiers and simplify checkout.", href: "#fast-billing", title: "Point of Sale" },
  { kind: "inventory", name: "Inventory & Purchasing", lead: "Plan ahead with ", tail: "A clearer view of ingredients, purchases and low stock.", href: "#ingredient-inventory", title: "Ingredient Inventory" },
  { kind: "menu", name: "Menus & Recipes", lead: "Make every detail yours with ", tail: "Organise your dishes, ingredients and extras in one place.", href: "#menu-management", title: "Menu & Recipes" },
  { kind: "kitchen", name: "Kitchen & Tables", lead: "Bring your team together with ", tail: "Connect the floor, the kitchen and every order in between.", href: "#kitchen-operations", title: "Kitchen Display" },
  { kind: "staff", name: "Staff Management", lead: "Give people a focused workspace with ", tail: "Defined roles and access for each responsibility.", href: "#staff-access", title: "Team & Permissions" },
  { kind: "reports", name: "Reports & Analytics", lead: "See the bigger picture with ", tail: "Turn everyday activity into useful business insights.", href: "#business-insights", title: "Business Overview" },
];

function DemoBilling() {
  return <div className="sg-billing">
    <div><div className="sg-demo-tabs"><b>All items</b><span>Mains</span><span>Drinks</span></div>
      <div className="sg-food-grid">{["Grilled chicken bowl", "Margherita pizza", "Iced latte", "Garden harvest bowl"].map((name, i) => <div key={name}><div className="sg-food-art"><FoodArt variant={i} /></div><strong>{name}</strong><span>LKR {['1,450', '1,850', '650', '1,250'][i]}</span></div>)}</div>
    </div>
    <div className="sg-bill"><strong>Order #104</strong><small>Table 04 · Dine in</small><div><span>Chicken bowl</span><b>1,450</b></div><div><span>Iced latte</span><b>650</b></div><div className="sg-bill-total"><span>Total</span><b>LKR 2,100</b></div><span className="sg-fake-button">Complete order <ArrowRight size={12} /></span><p>Sample checkout</p></div>
  </div>;
}
function DemoInventory() {
  const ingredients = [["Avocado", "2.4 kg", "Low stock"], ["Chicken breast", "18.5 kg", "In stock"], ["Basmati rice", "42 kg", "In stock"], ["Fresh milk", "8 litres", "Reorder soon"], ["Coffee beans", "12.6 kg", "In stock"]];
  return <><div className="sg-metrics"><div><span>Ingredients tracked</span><strong>128</strong><small>Across your menu</small></div><div><span>Needs attention</span><strong className="sg-amber">03</strong><small>Low-stock ingredients</small></div></div>
    <div className="sg-table"><div className="sg-table-head"><span>Ingredient</span><span>Available</span><span>Status</span></div>{ingredients.map(([name, amount, status], i) => <div className="sg-stock-row" key={name} style={{"--row": i} as CSSProperties}><strong>{name}</strong><span>{amount}</span><em className={status === "In stock" ? "sg-green-tag" : "sg-amber-tag"}>{status}</em></div>)}</div>
    <div className="sg-stock-footer"><Check size={12} /> A clearer picture of your stockroom</div>
  </>;
}
function DemoMenu() {
  return <><div className="sg-menu-toolbar"><strong>Your menu</strong><span className="sg-blue-tag">12 dishes</span><span>Categories <ChevronDown size={10} /></span></div>
    <div className="sg-menu-grid">{["Chicken bowl", "Margherita", "Iced latte"].map((name, i) => <div key={name}><div className="sg-menu-food"><FoodArt variant={i} /></div><strong>{name}</strong><span>{i === 2 ? "Drinks" : "Mains"}</span><small>Recipe configured <Check size={9} /></small></div>)}</div>
    <div className="sg-recipe"><div><strong>Grilled chicken bowl</strong><span>Recipe & modifiers</span></div><p><span>Rice <b>150 g</b></span><span>Chicken <b>120 g</b></span><span>Greens <b>50 g</b></span></p><div className="sg-modifiers"><span>+ Extra dressing</span><span>No onions</span><span>Extra chicken</span></div></div>
  </>;
}
function DemoKitchen() {
  return <div className="sg-kitchen">{["New orders", "Preparing", "Ready to serve"].map((stage, i) => <div className="sg-kitchen-lane" key={stage}><h4><i />{stage}<span>{i === 0 ? '2' : '1'}</span></h4><div className="sg-ticket"><div><strong>Table 0{[4,8,2][i]}</strong><small>{["Just now", "6 min", "Ready"][i]}</small></div><p>{["2× Chicken bowl", "1× Margherita pizza", "2× Iced latte"][i]}</p><p>{["1× Iced latte", "2× Garden bowl", "1× Flatbread"][i]}</p><span>{["No onions", "Allergy: no nuts", "Pickup counter"][i]}</span><i className="sg-ticket-progress" /></div>{i === 0 && <div className="sg-ticket sg-ticket-secondary"><strong>Table 07</strong><p>1× Garden bowl</p><p>2× Cappuccino</p></div>}</div>)}</div>;
}
function DemoStaff() {
  return <><div className="sg-metrics"><div><span>Team members</span><strong>12</strong><small>One connected team</small></div><div><span>Defined roles</span><strong>03</strong><small>Access with purpose</small></div></div>
    <div className="sg-team-table"><div className="sg-team-head"><span>Team member</span><span>Role</span><span>Access</span></div>{["Owner", "Manager", "Cashier", "Kitchen"].map((role, i) => <div className="sg-team-row" key={role}><span className="sg-person"><i>{['AJ','SK','NP','DM'][i]}</i><span><strong>{['Alex James','Sam Kim','Noah Patel','Dana Miller'][i]}</strong><small>Sample team member</small></span></span><span>{role}</span><span className="sg-access"><Check size={11} /> {i < 2 ? "Workspace" : "Assigned tools"}</span></div>)}</div>
  </>;
}
function DemoReports() {
  return <><div className="sg-metrics"><div><span>Revenue this week</span><strong>LKR 284,600</strong><small className="sg-positive">↗ 12.8% vs. previous period</small></div><div><span>Orders served</span><strong>342</strong><small>Illustrative figures</small></div></div>
    <div className="sg-chart-title"><strong>Sales overview</strong><span>This week <ChevronDown size={10} /></span></div><div className="sg-chart"><div className="sg-chart-axis"><span>60k</span><span>40k</span><span>20k</span><span>0</span></div><div className="sg-bars">{[42,64,52,78,62,95,81].map((h, i) => <div key={i}><i style={{height:`${h}%`, "--bar": i} as CSSProperties} /><span>{['M','T','W','T','F','S','S'][i]}</span></div>)}</div></div><div className="sg-report-note"><span className="sg-blue-tag">All branches</span><span>A connected view of the bigger picture</span></div>
  </>;
}
function DemoWindow({ kind, title }: { kind: DemoKind; title: string }) {
  return <div className={`sg-window sg-window-${kind}`} aria-hidden="true">
    <div className="sg-window-top"><span><Home size={11} /><i>/</i> Workspace <i>/</i><strong>{title}</strong></span><span className="sg-demo-label">DEMO</span></div>
    <div className="sg-window-toolbar"><span>{kind === "kitchen" ? "Today’s service" : "Olive & Oak"}<ChevronDown size={10} /></span><span>{kind === "reports" ? "This week" : "Main branch"}<ChevronDown size={10} /></span><span className="sg-window-menu">···</span></div>
    <div className="sg-window-body">
      {kind === "billing" ? <DemoBilling /> : kind === "inventory" ? <DemoInventory /> : kind === "menu" ? <DemoMenu /> : kind === "kitchen" ? <DemoKitchen /> : kind === "staff" ? <DemoStaff /> : <DemoReports />}
    </div>
  </div>;
}

export function SolutionsGallery({ restaurantUrl }: { restaurantUrl: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let inView = false;
    const update = () => setRunning(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, { threshold: 0.05 });
    observer.observe(section);
    document.addEventListener("visibilitychange", update);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);
  return <section ref={sectionRef} className="section solutions-section solutions-gallery" id="products" data-paused={paused || !running}>
    <div className="container">
      <div className="section-topline" data-reveal><span className="eyebrow">OUR SOLUTIONS</span><span className="section-index">02 / PURPOSE IN EVERY PRODUCT</span></div>
      <div className="sg-heading" data-reveal><h2>Everyday work.<br /><span>Beautifully connected.</span></h2><p>Explore the Restaurant POS experience we’re designing. From the first order to the bigger business picture.</p></div>
      <div className="sg-intro-line"><span><i />RESTAURANT POS · IN DEVELOPMENT</span><a href={restaurantUrl} target="_blank" rel="noopener noreferrer">Explore Restaurant POS <ArrowUpRight size={14} /></a></div>
      <div className="sg-capability-grid">
        {capabilities.map(({kind, name, lead, tail, href, title}, index) => <a className="sg-capability" href={href} key={kind} aria-label={`Explore ${name}`} style={{"--card": index} as CSSProperties}>
          <h3>{lead}<strong>{name}.</strong><span>{tail}</span></h3>
          <div className="sg-preview"><DemoWindow kind={kind} title={title} /></div>
          <span className="sg-card-arrow" aria-hidden="true"><ArrowUpRight size={16} /></span>
        </a>)}
      </div>
      <div className="sg-gallery-footer"><p>Original concept interfaces · Illustrative data · Planned capabilities</p><button type="button" onClick={()=>setPaused(value=>!value)} aria-pressed={paused}>{paused ? <Play size={12} /> : <Pause size={12} />}{paused ? "Play previews" : "Pause previews"}</button></div>
      <div className="sg-roadmap"><div className="sg-roadmap-heading"><span className="eyebrow">THE NEXT POSSIBILITIES</span><p>A glimpse of our future roadmap.</p></div><div className="sg-roadmap-grid">{[{icon:Store,name:"Retail POS",description:"For the places we discover."},{icon:Grid2X2,name:"Hotel Management",description:"For the places we stay."},{icon:Users,name:"Gym Management",description:"For the places we grow."}].map(({icon:Icon,name,description})=><article key={name}><div><Icon size={23} strokeWidth={1.4} /><span>PLANNED</span></div><h3>{name}</h3><p>{description}</p></article>)}</div><p className="sg-roadmap-note"><UtensilsCrossed size={12} /> Starting with restaurants. Future release dates are not announced.</p></div>
    </div>
  </section>;
}
