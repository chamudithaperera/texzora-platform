import { LockKeyhole, ShoppingBag, UsersRound, UtensilsCrossed } from "lucide-react";

const products = [
  { id: "restaurant-pos", name: "Restaurant POS", icon: UtensilsCrossed, available: true },
  { id: "hr", name: "HR Management", icon: UsersRound, available: false },
  { id: "retail", name: "Retail POS", icon: ShoppingBag, available: false },
];

/** Product navigation for the shared platform sections; only released products can be selected. */
export function ProductArea({ section, children }: { section: string; children: React.ReactNode }) {
  const panelId = `${section}-restaurant-pos-panel`;
  return (
    <>
      <div className="product-subnav">
        <span className="eyebrow">PRODUCTS</span>
        <div className="product-subtabs" role="tablist" aria-label={`${section} by product`}>
          {products.map(({ id, name, icon: Icon, available }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`${section}-${id}-tab`}
              aria-selected={available}
              aria-controls={available ? panelId : undefined}
              disabled={!available}
              title={available ? `${name} ${section}` : `${name} — coming soon`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{name}</span>
              {!available && <span className="product-unavailable"><LockKeyhole size={11} aria-hidden="true" /> Coming soon</span>}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={`${section}-restaurant-pos-tab`} tabIndex={0} className="product-panel">
        {children}
      </div>
    </>
  );
}
