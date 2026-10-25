"use client";

import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ChefHat,
  Monitor,
  Package,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";

const modules = [
  {
    name: "POS & Billing",
    icon: Monitor,
    kind: "receipt",
    href: "#fast-billing",
    detail: "From the first tap to a smoother checkout.",
  },
  {
    name: "Menus & Recipes",
    icon: BookOpen,
    kind: "menu",
    href: "#menu-management",
    detail: "Every recipe, variation and extra in one place.",
  },
  {
    name: "Inventory",
    icon: Package,
    kind: "stock",
    href: "#ingredient-inventory",
    detail: "A clearer picture of the ingredients behind every plate.",
  },
  {
    name: "Purchasing",
    icon: ShoppingCart,
    kind: "supply",
    href: "#ingredient-inventory",
    detail: "A connected vision for purchases and ingredient stock.",
  },
  {
    name: "Kitchen & Tables",
    icon: ChefHat,
    kind: "kitchen",
    href: "#kitchen-operations",
    detail: "From the table to the kitchen, a shared rhythm for service.",
  },
  {
    name: "Staff & Access",
    icon: ShieldCheck,
    kind: "access",
    href: "#staff-access",
    detail: "The right workspace view for each responsibility.",
  },
  {
    name: "Reports & Insights",
    icon: ChartNoAxesCombined,
    kind: "reports",
    href: "#business-insights",
    detail: "Turn everyday activity into a more useful perspective.",
  },
];
export const HERO_MODULE_COUNT = modules.length;

function ModuleActivity({ kind }: { kind: string }) {
  if (kind === "receipt")
    return (
      <div className="activity-receipt">
        <i />
        <i />
        <i />
        <span />
      </div>
    );
  if (kind === "menu")
    return (
      <div className="activity-menu">
        <i />
        <i />
        <i />
        <i />
      </div>
    );
  if (kind === "stock" || kind === "reports")
    return (
      <div className={`activity-bars ${kind === "stock" ? "stock-bars" : ""}`}>
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    );
  if (kind === "supply")
    return (
      <div className="activity-supply">
        <i />
        <span />
        <i />
        <span />
        <i />
      </div>
    );
  if (kind === "kitchen")
    return (
      <div className="activity-kitchen">
        <span />
        <i />
        <i />
        <i />
      </div>
    );
  return (
    <div className="activity-access">
      <i />
      <i />
      <i />
    </div>
  );
}

export function HeroModules({
  activeIndex,
  paused,
}: {
  activeIndex: number;
  paused: boolean;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const selected = focusIndex ?? hoverIndex ?? activeIndex;
  const active = modules[selected];
  return (
    <div className="network-modules module-system" data-paused={paused}>
      <h2 className="sr-only">Restaurant POS capabilities</h2>
      <div className="module-rail-heading">
        <span>
          <i />
          THE TEXZORA ECOSYSTEM
        </span>
        <span>ONE FLOW. SEVEN POSSIBILITIES.</span>
      </div>
      <ol
        className="module-rail"
        aria-label="Explore the seven planned Restaurant POS capabilities"
        onPointerLeave={() => setHoverIndex(null)}
      >
        {modules.map(({ name, icon: Icon, kind, href }, index) => (
          <li
            className={`module-node ${selected === index ? "is-active" : ""}`}
            key={name}
            style={{ "--module-order": index } as CSSProperties}
          >
            <a
              className="module-card"
              href={href}
              onPointerEnter={() => setHoverIndex(index)}
              onFocus={() => setFocusIndex(index)}
              onBlur={() => setFocusIndex(null)}
              aria-label={`Explore ${name}`}
            >
              <div className="module-card-top">
                <span>0{index + 1}</span>
                <span className="module-node-light" />
              </div>
              <div className="module-icon-wrap">
                <span className="module-orbit" />
                <Icon className="module-icon" size={27} strokeWidth={1.35} />
                <span className="module-spark" />
              </div>
              <div className="module-activity" aria-hidden="true">
                <ModuleActivity kind={kind} />
              </div>
              <h3>{name}</h3>
              <span className="module-card-action">
                Explore
                <ArrowUpRight size={10} />
              </span>
              <span className="module-scan" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
      <div className="module-focus-caption" aria-live="off">
        <span className="module-caption-index">
          0{selected + 1}
          <span>/ 07</span>
        </span>
        <div className="module-caption-copy" key={selected}>
          <strong>{active.name}</strong>
          <p>{active.detail}</p>
        </div>
        <span className="module-caption-hint">
          EXPLORE A MODULE <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  );
}
