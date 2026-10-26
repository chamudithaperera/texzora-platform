import {
  LayoutDashboard,
  UtensilsCrossed,
  LayoutGrid,
  Package,
  BarChart3,
  Users,
  Search,
  ArrowUpRight,
  ChevronDown,
  Check,
  Bell,
} from "lucide-react";
const icons = [
  LayoutDashboard,
  UtensilsCrossed,
  LayoutGrid,
  Package,
  BarChart3,
  Users,
];
const dishes = [
  ["Grilled chicken bowl", "Mains", "1,450"],
  ["Margherita pizza", "Mains", "1,650"],
  ["Iced latte", "Drinks", "750"],
  ["Garden salad", "Sides", "950"],
];
function Food({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true">
      <ellipse cx="80" cy="85" rx="48" ry="5" fill="#000" opacity=".04" />
      {index % 4 === 2 ? (
        <>
          <path d="M64 25h33l-5 60H70Z" fill="#c4a48b" />
          <path d="M66 34h29l-4 47H71Z" fill="#a87c56" />
          <path d="M85 10h4l-4 64h-4Z" fill="#6c8177" />
          <ellipse cx="80" cy="26" rx="17" ry="4" fill="#dfd0ba" />
        </>
      ) : (
        <>
          <ellipse cx="80" cy="55" rx="48" ry="32" fill="#e7e6df" />
          <ellipse cx="80" cy="52" rx="45" ry="30" fill="#fff" />
          {index % 4 === 1 ? (
            <>
              <ellipse cx="80" cy="51" rx="33" ry="23" fill="#e5b66c" />
              <ellipse cx="80" cy="50" rx="29" ry="20" fill="#d76d48" />
              {[0, 1, 2, 3, 4].map((i) => (
                <ellipse
                  key={i}
                  cx={62 + (i % 3) * 15}
                  cy={42 + Math.floor(i / 3) * 18}
                  rx="6"
                  ry="5"
                  fill="#f2e8c9"
                />
              ))}
            </>
          ) : (
            <>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <ellipse
                  key={i}
                  cx={57 + (i % 4) * 15}
                  cy={40 + Math.floor(i / 4) * 20}
                  rx="12"
                  ry="7"
                  transform={`rotate(${i * 30} ${57 + (i % 4) * 15} ${40 + Math.floor(i / 4) * 20})`}
                  fill={
                    i % 3 === 0
                      ? "#87a376"
                      : i % 3 === 1
                        ? "#b8c896"
                        : "#d7ad7c"
                  }
                />
              ))}
              <path
                d="M66 40l25 20M69 34l25 20M63 47l22 18"
                stroke="#d49c68"
                strokeWidth="7"
                strokeLinecap="round"
              />
            </>
          )}
        </>
      )}
    </svg>
  );
}
export function Preview({
  kind = "billing",
  hero = false,
}: {
  kind?: string;
  hero?: boolean;
}) {
  return (
    <div
      className={`software ${hero ? "software-hero" : ""}`}
      aria-label={`Illustrative ${kind} interface. Planned functionality, sample data.`}
    >
      {hero && (
        <aside className="software-sidebar">
          <strong>
            Restaurant<span>POS</span>
          </strong>
          <small>WORKSPACE</small>
          {[
            "Overview",
            "Point of sale",
            "Tables & floor",
            "Kitchen orders",
            "Inventory",
            "Reports",
          ].map((x, i) => {
            const Icon = icons[i];
            return (
              <div key={x} className={i === 1 ? "selected" : ""}>
                <Icon size={14} />
                {x}
              </div>
            );
          })}
          <small className="software-sidebar-bottom">
            DESIGN PREVIEW · PHASE 3
          </small>
        </aside>
      )}
      <div className="software-content">
        <div className="software-top">
          <span>
            Workspace <i>/</i>{" "}
            <b>
              {kind === "billing"
                ? "Point of sale"
                : kind === "inventory"
                  ? "Ingredient inventory"
                  : kind === "menu"
                    ? "Menu & recipes"
                    : kind === "kitchen"
                      ? "Kitchen orders"
                      : kind === "tables"
                        ? "Floor management"
                        : kind === "staff"
                          ? "Team & permissions"
                          : kind === "branches"
                            ? "Branch overview"
                            : "Restaurant dashboard"}
            </b>
          </span>
          <span className="preview-mark">CONCEPT PREVIEW</span>
        </div>
        <div className="software-toolbar">
          <span>
            Olive & Oak <ChevronDown size={9} />
          </span>
          <span>
            Main branch <ChevronDown size={9} />
          </span>
          <Bell size={12} />
        </div>
        <div className="software-body">
          {kind === "billing" || kind === "menu" ? (
            <div className={kind === "billing" ? "pos-layout" : "menu-layout"}>
              <div>
                <div className="preview-tabs">
                  <b>All items</b>
                  <span>Mains</span>
                  <span>Drinks</span>
                  <Search size={12} />
                </div>
                <div className="dish-grid">
                  {dishes.map(([name, category, price], i) => (
                    <div key={name}>
                      <div className="dish-art">
                        <Food index={i} />
                      </div>
                      <strong>{name}</strong>
                      <small>
                        {kind === "menu" ? category : `LKR ${price}`}
                      </small>
                      {kind === "menu" && (
                        <span className="recipe-label">
                          Recipe configured <Check size={9} />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              {kind === "billing" && (
                <div className="order-preview">
                  <div>
                    <strong>Order #104</strong>
                    <small>Table 04 · Dine-in</small>
                  </div>
                  <div>
                    <span>
                      Chicken bowl <small>× 1</small>
                    </span>
                    <b>1,450</b>
                  </div>
                  <div>
                    <span>
                      Iced latte <small>× 2</small>
                    </span>
                    <b>1,500</b>
                  </div>
                  <div className="order-total">
                    <span>
                      Total <small>LKR</small>
                    </span>
                    <b>2,950</b>
                  </div>
                  <div className="fake-button">
                    Complete order <ArrowUpRight size={12} />
                  </div>
                  <small>Sample interface</small>
                </div>
              )}
            </div>
          ) : kind === "kitchen" ? (
            <div className="kitchen-lanes">
              {["New orders", "Preparing", "Ready to serve"].map((x, i) => (
                <div key={x}>
                  <h4>
                    {x} <span>01</span>
                  </h4>
                  <article>
                    <strong>
                      #{104 + i} <small>Table 0{4 + i}</small>
                    </strong>
                    <p>
                      1 × Chicken bowl
                      <br />2 × Iced latte
                    </p>
                    <small>Dine-in · Sample order</small>
                    <div className="ticket-line" />
                  </article>
                </div>
              ))}
            </div>
          ) : kind === "tables" ? (
            <>
              <div className="preview-tabs">
                <b>Main floor</b>
                <span>Terrace</span>
              </div>
              <div className="floor-grid">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className={i === 2 ? "occupied" : ""}>
                    <span>Table 0{i + 1}</span>
                    <small>{i === 2 ? "Occupied" : "Available"}</small>
                  </div>
                ))}
              </div>
            </>
          ) : kind === "staff" ? (
            <div className="preview-table">
              {[
                ["Team member", "Role", "Access"],
                ["A. Perera", "Manager", "Full workspace"],
                ["N. Silva", "Cashier", "Billing only"],
                ["S. Fernando", "Kitchen", "Kitchen orders"],
              ].map((row, i) => (
                <div key={i}>
                  {row.map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
              ))}
            </div>
          ) : kind === "inventory" ? (
            <>
              <div className="preview-metrics">
                <div>
                  <small>Ingredients tracked</small>
                  <strong>128</strong>
                  <small>Across your menu</small>
                </div>
                <div>
                  <small>Needs attention</small>
                  <strong>03</strong>
                  <small>Low-stock ingredients</small>
                </div>
              </div>
              <div className="preview-table">
                {[
                  ["Ingredient", "Available", "Status"],
                  ["Avocado", "2.4 kg", "Low stock"],
                  ["Chicken breast", "18.5 kg", "In stock"],
                  ["Coffee beans", "8.2 kg", "In stock"],
                ].map((row, i) => (
                  <div key={i}>
                    {row.map((x) => (
                      <span key={x}>{x}</span>
                    ))}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="preview-metrics">
                <div>
                  <small>
                    {kind === "branches"
                      ? "Connected branches"
                      : "Today’s revenue"}
                  </small>
                  <strong>{kind === "branches" ? "03" : "LKR 84,250"}</strong>
                  <small>Illustrative data</small>
                </div>
                <div>
                  <small>
                    {kind === "branches" ? "Team members" : "Orders completed"}
                  </small>
                  <strong>{kind === "branches" ? "24" : "58"}</strong>
                  <small>Sample overview</small>
                </div>
              </div>
              <div
                className="bar-chart"
                aria-label="Illustrative activity chart"
              >
                {[32, 48, 41, 67, 54, 83, 72, 91, 69, 84, 96, 80].map(
                  (h, i) => (
                    <i key={i} style={{ height: `${h}%` }} />
                  ),
                )}
              </div>
              <div className="chart-labels">
                <span>MON</span>
                <span>TUE</span>
                <span>WED</span>
                <span>THU</span>
                <span>FRI</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
