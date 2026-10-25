"use client";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleHelp,
  Coffee,
  CreditCard,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { BrandMark } from "./brand";
const icons = [
  LayoutDashboard,
  UtensilsCrossed,
  LayoutGrid,
  Package,
  ChartNoAxesCombined,
  Users,
];
export function Chart({ monthly = false }: { monthly?: boolean }) {
  return (
    <div className="chart-wrap">
      <div className="chart-y">
        <span>60k</span>
        <span>40k</span>
        <span>20k</span>
        <span>0</span>
      </div>
      <div className="chart-main">
        <svg
          viewBox="0 0 600 150"
          preserveAspectRatio="none"
          role="img"
          aria-label={
            monthly
              ? "Sample monthly revenue trend rising"
              : "Sample weekly revenue trend rising"
          }
        >
          <defs>
            <linearGradient
              id={monthly ? "area-month" : "area-week"}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#3b82f6" stopOpacity=".22" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={
              monthly
                ? "M0 125 C40 125 50 72 90 85S140 130 180 83S230 90 270 62S320 98 360 49S420 69 450 37S550 50 600 5V150H0Z"
                : "M0 125 C30 124 40 99 65 105S100 120 130 85S170 102 200 69S240 75 270 82S310 54 345 60S390 19 420 36S460 63 490 33S550 42 600 6V150H0Z"
            }
            fill={`url(#${monthly ? "area-month" : "area-week"})`}
          />
          <path
            d={
              monthly
                ? "M0 125 C40 125 50 72 90 85S140 130 180 83S230 90 270 62S320 98 360 49S420 69 450 37S550 50 600 5"
                : "M0 125 C30 124 40 99 65 105S100 120 130 85S170 102 200 69S240 75 270 82S310 54 345 60S390 19 420 36S460 63 490 33S550 42 600 6"
            }
            fill="none"
            stroke="#3b82f6"
            strokeWidth="3"
          />
        </svg>
        <div className="chart-x">
          {(monthly
            ? ["Week 1", "Week 2", "Week 3", "Week 4"]
            : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
          ).map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Dashboard({ interactive = false }: { interactive?: boolean }) {
  const [monthly, setMonthly] = useState(false);
  return (
    <div
      className="dashboard ui-window"
      aria-label="Restaurant dashboard concept with illustrative data"
    >
      <aside className="dash-sidebar">
        <div className="mini-brand">
          <BrandMark />
          <b>
            TexZora<span>Restaurant POS</span>
          </b>
        </div>
        <div className="workspace-avatar">
          <span>O</span>
          <div>
            Olive & Oak<small>Sample restaurant</small>
          </div>
          <ChevronDown size={12} />
        </div>
        <small className="side-label">WORKSPACE</small>
        {[
          "Overview",
          "Point of Sale",
          "Tables & Kitchen",
          "Inventory",
          "Reports",
          "Team",
        ].map((label, i) => {
          const Icon = icons[i];
          return (
            <div
              key={label}
              className={`side-item ${i === 0 ? "selected" : ""}`}
            >
              <Icon size={15} />
              <span>{label}</span>
              {i === 2 && <em>8</em>}
            </div>
          );
        })}
        <div className="sidebar-bottom">
          <div className="side-item">
            <CircleHelp size={15} />
            Help & support
          </div>
          <div className="side-item">
            <Settings size={15} />
            Settings
          </div>
          <div className="profile">
            <span>AJ</span>
            <div>
              Alex James<small>Workspace owner</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="dash-content">
        <div className="dash-topbar">
          <span>
            Workspace <span className="muted">/</span> <b>Overview</b>
          </span>
          <div>
            <span className="demo-pill">DEMO PREVIEW</span>
            <Bell size={15} />
            <span className="tiny-avatar">AJ</span>
          </div>
        </div>
        <div className="dash-body">
          <div className="dash-greeting">
            <div>
              <h3>A little clarity. A better business.</h3>
              <p>Here’s how Olive & Oak is doing today.</p>
            </div>
            <span className="ui-date">
              Oct 19 – 25, 2026 <ChevronDown size={12} />
            </span>
          </div>
          <div className="metric-grid">
            {[
              [
                "Total revenue",
                monthly ? "LKR 1,284,600" : "LKR 284,600",
                "12.8%",
                CreditCard,
              ],
              ["Orders served", monthly ? "1,624" : "342", "8.2%", ShoppingBag],
              [
                "Average order",
                monthly ? "LKR 791" : "LKR 832",
                "4.6%",
                ChartNoAxesCombined,
              ],
            ].map(([label, value, change, Icon]) => {
              const MetricIcon = Icon as typeof CreditCard;
              return (
                <div className="metric" key={String(label)}>
                  <div>
                    {String(label)}
                    <MetricIcon size={14} />
                  </div>
                  <strong>{String(value)}</strong>
                  <small>
                    <ArrowUpRight size={11} />
                    {String(change)} <span>vs. previous period</span>
                  </small>
                </div>
              );
            })}
          </div>
          <div className="dashboard-lower">
            <div className="revenue-panel">
              <div className="panel-title">
                <b>Revenue overview</b>
                {interactive ? (
                  <div className="period-switch">
                    <button
                      aria-pressed={!monthly}
                      onClick={() => setMonthly(false)}
                    >
                      Week
                    </button>
                    <button
                      aria-pressed={monthly}
                      onClick={() => setMonthly(true)}
                    >
                      Month
                    </button>
                  </div>
                ) : (
                  <span className="legend-dot">This week</span>
                )}
              </div>
              <Chart monthly={monthly} />
            </div>
            <div className="popular-panel">
              <div className="panel-title">
                <b>Popular dishes</b>
                <span className="muted">This week</span>
              </div>
              {[
                ["Grilled chicken bowl", "84 orders", 0],
                ["Margherita pizza", "62 orders", 1],
                ["Iced latte", "48 orders", 2],
              ].map(([name, count, variant]) => (
                <div className="popular-dish" key={String(name)}>
                  <FoodArt variant={Number(variant)} />
                  <div>
                    <b>{name}</b>
                    <small>{count}</small>
                  </div>
                  <ArrowUpRight size={12} />
                </div>
              ))}
            </div>
          </div>
          <div className="dash-bottom">
            <span>
              <span className="status-dot" /> A connected view of your day
            </span>
            <span>Illustrative data · Product in development</span>
          </div>
        </div>
      </div>
    </div>
  );
}
export function FoodArt({ variant = 0 }: { variant?: number }) {
  return (
    <svg
      className={`food-art food-${variant}`}
      viewBox="0 0 100 80"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="50" cy="65" rx="32" ry="6" fill="#243b2810" />
      {variant === 2 ? (
        <>
          <path
            d="M37 19h28l-4 45H41z"
            fill="#f6e8cf"
            stroke="#fff"
            strokeWidth="2"
          />
          <path d="m39 35 3 27h18l2-27" fill="#bb8966" />
          <path d="m40 24 2 11h20l1-11" fill="#dbc5aa" />
          <path d="m57 8-6 39" stroke="#263d2f" strokeWidth="3" />
          <path
            d="m42 25 7 2 2-6m3 9 7-2"
            stroke="#fff"
            strokeOpacity=".6"
            strokeWidth="4"
          />
        </>
      ) : (
        <>
          <ellipse cx="50" cy="43" rx="35" ry="27" fill="#fff" />
          <ellipse
            cx="50"
            cy="43"
            rx="28"
            ry="21"
            fill={variant === 1 ? "#d8953c" : "#e4e7d5"}
          />
          {variant === 1 ? (
            <>
              <ellipse cx="50" cy="43" rx="24" ry="18" fill="#e95c42" />
              <path
                d="m35 34 8-3 3 7-7 6-9-2m21-8 9-3 6 7-8 4m-9 4 7 3-3 8-11-3"
                fill="#ffe7a3"
              />
              <path
                d="m43 36 4 9-8-2m20 3 4 8-8-2M56 29l-3 7-3-6"
                fill="#427148"
              />
            </>
          ) : (
            <>
              <path
                d="m28 40 9-15 11 9 10-10 12 14-5 18-23 5-14-12"
                fill="#719558"
              />
              <path d="m36 35 12-4 17 12-5 12-18-3-10-9" fill="#db9c58" />
              <path
                d="m40 35 17 14m-12-16 17 13m-22-4 13 12"
                stroke="#a96934"
                strokeWidth="2"
              />
              <circle cx="32" cy="47" r="5" fill="#e76f49" />
              <circle cx="67" cy="39" r="5" fill="#e76f49" />
              <path d="m48 58 6-6 7 5-6 5" fill="#f3d475" />
            </>
          )}
        </>
      )}
    </svg>
  );
}
const dishes = [
  { name: "Grilled chicken bowl", price: 1450, category: "Mains", variant: 0 },
  { name: "Margherita pizza", price: 1850, category: "Mains", variant: 1 },
  { name: "Iced latte", price: 650, category: "Drinks", variant: 2 },
  { name: "Garden harvest bowl", price: 1250, category: "Mains", variant: 0 },
  { name: "Classic cappuccino", price: 550, category: "Drinks", variant: 2 },
  { name: "Wood-fired flatbread", price: 1150, category: "Mains", variant: 1 },
];
export function PosPreview({ compact = false }: { compact?: boolean }) {
  const [category, setCategory] = useState("All items");
  const [cart, setCart] = useState([0, 2]);
  const [done, setDone] = useState(false);
  const total = cart.reduce((sum, index) => sum + dishes[index].price, 0);
  return (
    <div className={`pos-preview ui-window ${compact ? "compact-pos" : ""}`}>
      <div className="pos-top">
        <div>
          <UtensilsCrossed size={17} />
          <b>Olive & Oak</b>
          <span className="demo-pill">DEMO</span>
        </div>
        <span>Table 04 · Dine in</span>
      </div>
      <div className="pos-layout">
        <div className="pos-menu">
          <div className="pos-menu-heading">
            <h4>Made for good service.</h4>
            <Search size={15} />
          </div>
          <div className="category-tabs" aria-label="Sample menu categories">
            {["All items", "Mains", "Drinks"].map((c) => (
              <button
                key={c}
                aria-pressed={c === category}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="dish-grid">
            {dishes
              .filter(
                (d) => category === "All items" || d.category === category,
              )
              .map((d) => (
                <button
                  className="dish-card"
                  key={d.name}
                  aria-label={`Add ${d.name} to demo order`}
                  onClick={() => {
                    setCart([...cart, dishes.indexOf(d)]);
                    setDone(false);
                  }}
                >
                  <div className="dish-art">
                    <FoodArt variant={d.variant} />
                    <span>
                      <Plus size={12} />
                    </span>
                  </div>
                  <b>{d.name}</b>
                  <small>LKR {d.price.toLocaleString("en-US")}</small>
                </button>
              ))}
          </div>
        </div>
        <div className="order-panel">
          <h4>
            Current order <span>#{done ? "005" : "004"}</span>
          </h4>
          <span className="order-tag">
            Table 04 <span>2 guests</span>
          </span>
          <div className="order-items">
            {cart.length === 0 ? (
              <p className="muted">Add an item to start a demo order.</p>
            ) : (
              cart.map((index, i) => (
                <div key={i}>
                  <span>{dishes[index].name}</span>
                  <b>{dishes[index].price.toLocaleString("en-US")}</b>
                  <button
                    aria-label={`Remove ${dishes[index].name} item ${i + 1}`}
                    onClick={() => setCart(cart.filter((_, n) => n !== i))}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="order-total">
            <span>
              Total <b>LKR {total.toLocaleString("en-US")}</b>
            </span>
            <button
              disabled={cart.length === 0}
              onClick={() => {
                setDone(true);
                setCart([]);
              }}
            >
              Complete demo order <ArrowUpRight size={13} />
            </button>
            <small role="status">
              {done
                ? "Demo completed. No payment was taken."
                : "Interactive concept · No real payments"}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
export function KitchenPreview() {
  return (
    <div className="kitchen-preview ui-window">
      <div className="pos-top">
        <div>
          <UtensilsCrossed size={17} />
          <b>Kitchen display</b>
        </div>
        <span className="demo-pill">DEMO PREVIEW</span>
      </div>
      <div className="kitchen-body">
        <div className="kitchen-title">
          <h4>
            A little more flow.
            <br />A lot less back-and-forth.
          </h4>
          <span className="status-dot" />
        </div>
        <div className="ticket-grid">
          {[
            ["New orders", "04", "2 min", "amber"],
            ["Preparing", "08", "6 min", "blue"],
            ["Ready to serve", "02", "Just now", "green"],
          ].map(([label, table, time, color], i) => (
            <div className={`kitchen-ticket ${color}`} key={label}>
              <span className="ticket-state">● {label}</span>
              <div>
                <b>Table {table}</b>
                <small>{time}</small>
              </div>
              <p>
                {i === 0
                  ? "2× Grilled chicken bowl"
                  : i === 1
                    ? "1× Margherita pizza"
                    : "2× Iced latte"}
              </p>
              <p>
                {i === 0
                  ? "1× Iced latte"
                  : i === 1
                    ? "2× Garden harvest bowl"
                    : "1× Wood-fired flatbread"}
              </p>
              <span className="ticket-note">
                {i === 0
                  ? "No onions · Extra dressing"
                  : i === 1
                    ? "Allergy note: no nuts"
                    : "Pickup counter"}
              </span>
            </div>
          ))}
        </div>
        <div className="stock-card">
          <span className="stock-icon">
            <Package size={22} />
          </span>
          <div>
            <b>A clearer view of your ingredients</b>
            <span>
              Avocado <em>Low stock</em>
            </span>
          </div>
          <div className="stock-value">
            2.4 <small>kg remaining</small>
          </div>
        </div>
      </div>
    </div>
  );
}
export function InsightsPreview() {
  return (
    <div className="insights-preview ui-window">
      <div className="pos-top">
        <div>
          <ChartNoAxesCombined size={18} />
          <b>Business insights</b>
        </div>
        <span className="demo-pill">DEMO PREVIEW</span>
      </div>
      <div className="insights-body">
        <div className="insight-stats">
          <div>
            <span>Revenue this month</span>
            <strong>LKR 1,284,600</strong>
            <small>
              <ArrowUpRight size={12} /> 12.8% <span>vs. last month</span>
            </small>
          </div>
          <div
            className="bar-chart"
            aria-label="Illustrative weekly sales chart"
          >
            {[45, 65, 54, 81, 64, 97, 78].map((v, i) => (
              <div key={i}>
                <span style={{ height: `${v}%` }} />
                <small>{["M", "T", "W", "T", "F", "S", "S"][i]}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="access-panel">
          <div className="panel-title">
            <b>
              <Users size={15} /> A role for every responsibility
            </b>
            <span className="muted">Sample access</span>
          </div>
          {[
            ["Owner", "Full workspace access"],
            ["Manager", "Operations & reports"],
            ["Cashier", "Orders & checkout"],
          ].map(([role, access], i) => (
            <div className="role-row" key={role}>
              <span className={`role-avatar role-${i}`}>{role[0]}</span>
              <b>{role}</b>
              <span>{access}</span>
              <Check size={14} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export function PhonePreview() {
  return (
    <div className="phone-preview">
      <div className="phone-island" />
      <div className="phone-top">
        <BrandMark />
        <span className="tiny-avatar">AJ</span>
      </div>
      <span className="phone-eyebrow">YOUR BUSINESS, AT A GLANCE</span>
      <h4>
        Good afternoon,
        <br />
        Alex.
      </h4>
      <div className="phone-revenue">
        <span>Today’s revenue</span>
        <strong>LKR 48,250</strong>
        <small>
          <ArrowUpRight size={12} />
          12.8% from yesterday
        </small>
      </div>
      <div className="phone-chart">
        {[40, 63, 49, 75, 61, 90, 80].map((v, i) => (
          <span key={i} style={{ height: `${v}%` }} />
        ))}
      </div>
      <div className="phone-summary">
        <div>
          <ShoppingBag size={15} />
          <strong>58</strong>
          <span>Orders</span>
        </div>
        <div>
          <Coffee size={15} />
          <strong>12</strong>
          <span>Tables</span>
        </div>
      </div>
      <div className="phone-alert">
        <ArrowDownLeft size={15} />
        <span>
          All your branches.
          <br />
          <b>One clear picture.</b>
        </span>
      </div>
      <span className="phone-demo">CONCEPT PREVIEW</span>
    </div>
  );
}
