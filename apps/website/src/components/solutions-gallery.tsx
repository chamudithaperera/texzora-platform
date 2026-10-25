"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, ArrowUpRight, Building2, ChevronDown, Dumbbell, Home, Package, Pause, Play, Store, Users } from "lucide-react";
import { FoodArt } from "./product-ui";

type ProductKind = "restaurant" | "hr" | "retail" | "hotel" | "gym" | "inventory";
const products: { kind: ProductKind; name: string; description: string; title: string }[] = [
  { kind: "restaurant", name: "Restaurant POS", description: "Orders, billing, kitchen, stock and reports. A connected system built around your restaurant.", title: "Restaurant POS" },
  { kind: "hr", name: "HR Management", description: "A placeholder for a people-focused system, from employee records to everyday HR workflows.", title: "People & HR" },
  { kind: "retail", name: "Retail POS", description: "A placeholder for a point-of-sale system designed around shops and retail businesses.", title: "Retail Workspace" },
  { kind: "hotel", name: "Hotel Management", description: "A placeholder for a hospitality system covering rooms, guests and daily operations.", title: "Hotel Workspace" },
  { kind: "gym", name: "Gym Management", description: "A placeholder for a fitness system bringing members, plans and activities together.", title: "Fitness Workspace" },
  { kind: "inventory", name: "Inventory Management", description: "A placeholder for a stock system that helps businesses organise products and purchases.", title: "Stock Workspace" },
];

function DemoBilling() {
  return <div className="sg-billing">
    <div><div className="sg-demo-tabs"><b>All items</b><span>Mains</span><span>Drinks</span></div>
      <div className="sg-food-grid">{["Grilled chicken bowl", "Margherita pizza", "Iced latte", "Garden harvest bowl"].map((name, i) => <div key={name}><div className="sg-food-art"><FoodArt variant={i} /></div><strong>{name}</strong><span>LKR {['1,450', '1,850', '650', '1,250'][i]}</span></div>)}</div>
    </div>
    <div className="sg-bill"><strong>Order #104</strong><small>Table 04 · Dine in</small><div><span>Chicken bowl</span><b>1,450</b></div><div><span>Iced latte</span><b>650</b></div><div className="sg-bill-total"><span>Total</span><b>LKR 2,100</b></div><span className="sg-fake-button">Complete order <ArrowRight size={12} /></span><p>Sample checkout</p></div>
  </div>;
}
function PlaceholderContent({ kind }: { kind: Exclude<ProductKind, "restaurant"> }) {
  const iconMap = { hr: Users, retail: Store, hotel: Building2, gym: Dumbbell, inventory: Package };
  const titleMap = { hr: "Employee directory", retail: "Product catalogue", hotel: "Rooms & bookings", gym: "Members & plans", inventory: "Stock overview" };
  const Icon = iconMap[kind];
  return <div className={`sg-placeholder-ui sg-placeholder-${kind}`}>
    <div className="sg-placeholder-title"><span><Icon size={17} /><strong>{titleMap[kind]}</strong></span><span>Example layout</span></div>
    <div className="sg-placeholder-summary">{[0,1,2].map(i=><div key={i}><span className="sg-skeleton" /><b className="sg-skeleton" /><i className="sg-skeleton" /></div>)}</div>
    {kind === "hotel" ? <div className="sg-placeholder-calendar">{Array.from({length:28},(_,i)=><span key={i} className={i % 6 < 2 ? "is-booked" : ""}><i /></span>)}</div> : kind === "retail" ? <div className="sg-placeholder-catalogue">{[0,1,2,3,4,5].map(i=><div key={i}><Package size={22} strokeWidth={1} /><span className="sg-skeleton" /><small className="sg-skeleton" /></div>)}</div> : <div className="sg-placeholder-rows">{[0,1,2,3].map(i=><div key={i}><span className="sg-placeholder-avatar"><Icon size={14} /></span><span><i className="sg-skeleton" /><small className="sg-skeleton" /></span><b className="sg-skeleton" /><em className="sg-skeleton" /></div>)}</div>}
    <p>Placeholder interface · Product details not yet defined</p>
  </div>;
}
function ProductWindow({ kind, title }: { kind: ProductKind; title: string }) {
  return <div className={`sg-window sg-window-${kind}`} aria-hidden="true">
    <div className="sg-window-top"><span><Home size={11} /><i>/</i> TexZora <i>/</i><strong>{title}</strong></span><span className="sg-demo-label">{kind === "restaurant" ? "DEMO" : "PLACEHOLDER"}</span></div>
    <div className="sg-window-toolbar"><span>{kind === "restaurant" ? "Olive & Oak" : "Sample workspace"}<ChevronDown size={10} /></span><span>Overview<ChevronDown size={10} /></span><span className="sg-window-menu">···</span></div>
    <div className="sg-window-body">{kind === "restaurant" ? <DemoBilling /> : <PlaceholderContent kind={kind} />}</div>
  </div>;
}
function ProductCardContent({ product }: { product: (typeof products)[number] }) {
  return <>
    <span className={`sg-product-status ${product.kind === "restaurant" ? "sg-product-status-primary" : ""}`}>{product.kind === "restaurant" ? "IN DEVELOPMENT" : "PLACEHOLDER SYSTEM"}</span>
    <h3 id={`sg-product-${product.kind}`}><strong>{product.name}</strong><span>{product.description}</span></h3>
    <div className="sg-preview"><ProductWindow kind={product.kind} title={product.title} /></div>
    {product.kind === "restaurant" && <span className="sg-card-arrow" aria-hidden="true"><ArrowUpRight size={16} /></span>}
  </>;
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
      <div className="section-topline" data-reveal><span className="eyebrow">OUR SOLUTIONS</span><span className="section-index">02 / THE TEXZORA PRODUCT FAMILY</span></div>
      <div className="sg-heading" data-reveal><h2>One platform.<br /><span>Many business systems.</span></h2><p>TexZora Cloud creates POS, HR and other business software. Each system is built around a different way of working.</p></div>
      <div className="sg-intro-line"><span><i />PURPOSE-BUILT PRODUCTS BY TEXZORA CLOUD</span></div>
      <div className="sg-capability-grid sg-product-grid">
        {products.map((product, index) => product.kind === "restaurant" ? <a className="sg-capability sg-product-card" href={restaurantUrl} target="_blank" rel="noopener noreferrer" key={product.kind} aria-label="Explore Restaurant POS" style={{"--card": index} as CSSProperties}><ProductCardContent product={product} /></a> : <article className="sg-capability sg-product-card sg-placeholder-card" key={product.kind} aria-labelledby={`sg-product-${product.kind}`} style={{"--card": index} as CSSProperties}><ProductCardContent product={product} /></article>)}
      </div>
      <div className="sg-gallery-footer"><p>Restaurant POS is in development. Other systems shown are placeholders.</p><button type="button" onClick={()=>setPaused(value=>!value)} aria-pressed={paused}>{paused ? <Play size={12} /> : <Pause size={12} />}{paused ? "Play previews" : "Pause previews"}</button></div>
    </div>
  </section>;
}
