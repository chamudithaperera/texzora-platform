"use client";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { cents, decimal, lkr } from "@/lib/money";

type Category = {
  id: string;
  name: string;
  archived: boolean;
  version: number;
};
type Item = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  available: boolean;
  archived: boolean;
  version: number;
};
type Settings = { taxRate: string; serviceRate: string; version: number };
type Line = { itemId: string; quantity: number; version: number };
type Quote = {
  lines: {
    itemId: string;
    name: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }[];
  subtotal: string;
  tax: string;
  serviceCharge: string;
  total: string;
  taxRate: string;
  serviceRate: string;
  currency: string;
};
type Receipt = Quote & {
  id: string;
  branchId: string;
  receiptNumber: string;
  createdAt: string;
  restaurantName: string;
  restaurantAddress: string;
  branchName: string;
  branchAddress: string;
  phone: string;
  cashier: string;
  tendered: string;
  change: string;
  logo: string;
};
type Pending = {
  key: string;
  payload: {
    quote: { lines: Line[]; settingsVersion: number };
    expectedTotal: string;
    tendered: string;
  };
};
type Member = {
  username: string;
  restaurantName: string;
  branches: { id: string; name: string }[];
};
type History = {
  items: {
    id: string;
    receiptNumber: number;
    createdAt: string;
    total: string;
  }[];
  total: number;
  page: number;
};
export default function SalesPos() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [member, setMember] = useState<Member>();
  const [branch, setBranch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [settings, setSettings] = useState<Settings>();
  const [catalogReady, setCatalogReady] = useState(false);
  const [cart, setCart] = useState<Line[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [tab, setTab] = useState("Sell");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [quote, setQuote] = useState<Quote>();
  const [tendered, setTendered] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const [history, setHistory] = useState<History>();
  const [page, setPage] = useState(0);
  const [editItem, setEditItem] = useState<Partial<Item>>();
  const [editCategory, setEditCategory] = useState<Partial<Category>>();
  const [confirmation, setConfirmation] = useState<{ branch?: string }>();
  useEffect(() => {
    if (!editItem && !editCategory && !receipt && !confirmation) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".pos-dialog");
    const controls = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]",
        ) || [],
      );
    controls()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setEditItem(undefined);
        setEditCategory(undefined);
        setReceipt(undefined);
        setConfirmation(undefined);
      }
      if (e.key !== "Tab") return;
      const fields = controls();
      const first = fields[0],
        last = fields.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [editItem, editCategory, receipt, confirmation, busy]);
  const storageKey = `texzora-pos:${slug}:${branch}`;
  const request = useCallback(
    async (
      path: string,
      body?: object,
      method?: "POST" | "PUT",
      key?: string,
    ) => {
      try {
        return await api(slug, path, body, method, key);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace(`/${slug}`);
        }
        throw e;
      }
    },
    [slug, router],
  );
  const refresh = useCallback(async () => {
    const [menu, config] = await Promise.all([
      request("menu"),
      request("settings"),
    ]);
    setCategories(menu.categories);
    setItems(menu.items);
    setSettings(config);
    setCatalogReady(true);
    return menu;
  }, [request]);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const user = await request("me");
        if (!live) return;
        setMember(user);
        const remembered = sessionStorage.getItem(
          `texzora-pos:${slug}:active-branch`,
        );
        setBranch(
          user.branches.find((b: { id: string }) => b.id === remembered)?.id ||
            user.branches[0]?.id ||
            "",
        );
        await refresh();
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    })();
    const update = () => setOnline(navigator.onLine);
    const timer = setTimeout(update, 0);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [request, refresh, slug]);
  useEffect(() => {
    if (!branch) return;
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
        setCart(Array.isArray(saved.cart) ? saved.cart : []);
        setPending(saved.pending);
        setQuote(undefined);
        setReceipt(undefined);
      } catch {
        setCart([]);
        setPending(undefined);
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [branch, storageKey]);
  useEffect(() => {
    if (hydrated && branch)
      sessionStorage.setItem(storageKey, JSON.stringify({ cart, pending }));
  }, [cart, pending, hydrated, branch, storageKey]);
  useEffect(() => {
    if (tab !== "Sales History" || !branch) return;
    let live = true;
    void request(`branches/${branch}/sales?page=${page}`)
      .then((result) => {
        if (live) setHistory(result);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [tab, branch, page, request, receipt]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const switchBranch = (target: string) => {
    sessionStorage.removeItem(storageKey);
    setHydrated(false);
    setCart([]);
    setQuote(undefined);
    setBranch(target);
    setPage(0);
    sessionStorage.setItem(`texzora-pos:${slug}:active-branch`, target);
  };
  const subtotal = cart.reduce(
    (sum, line) =>
      sum +
      cents(String(items.find((i) => i.id === line.itemId)?.price || "0")) *
        BigInt(line.quantity),
    0n,
  );
  const changeQty = (id: string, amount: number) => {
    setQuote(undefined);
    setCart((lines) =>
      lines
        .map((l) =>
          l.itemId === id
            ? { ...l, quantity: Math.min(999, l.quantity + amount) }
            : l,
        )
        .filter((l) => l.quantity > 0),
    );
  };
  const complete = (sale: Receipt) => {
    setReceipt(sale);
    setCart([]);
    setPending(undefined);
    setQuote(undefined);
    setTendered("");
    sessionStorage.removeItem(storageKey);
  };
  const pay = () =>
    run(async () => {
      if (!online) throw new Error("Reconnect before accepting cash.");
      let attempt = pending;
      if (!attempt) {
        if (!quote || !settings) throw new Error("Review a quote first.");
        if (cents(tendered) < cents(quote.total))
          throw new Error("Tendered cash is less than the total.");
        attempt = {
          key: crypto.randomUUID(),
          payload: {
            quote: { lines: cart, settingsVersion: settings.version },
            expectedTotal: quote.total,
            tendered: decimal(cents(tendered)),
          },
        };
        setPending(attempt);
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({ cart, pending: attempt }),
        );
      }
      try {
        complete(
          await request(
            `branches/${branch}/sales`,
            attempt.payload,
            "POST",
            attempt.key,
          ),
        );
      } catch (e) {
        if (e instanceof ApiError && [400, 409, 422].includes(e.status)) {
          setPending(undefined);
          setQuote(undefined);
          await refresh();
        }
        throw e;
      }
    });
  if (!member || !catalogReady)
    return (
      <main className="login">
        <section className="card">
          <h1>{error ? "Unable to open POS" : "Opening POS…"}</h1>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {error && (
            <button onClick={() => location.reload()}>Retry connection</button>
          )}
          <a href={`/${slug}`}>Return to sign-in</a>
        </section>
      </main>
    );
  return (
    <main className="pos-app">
      <header className="pos-header">
        <div>
          <p className="brand">
            TEXZORA <span>RESTAURANT POS</span>
          </p>
          <h1>{member.restaurantName}</h1>
        </div>
        <div className="pos-account">
          <span>
            {member.username} · {online ? "Online" : "Offline"}
          </span>
          <label>
            Branch
            <select
              value={branch}
              disabled={busy || !!pending}
              aria-label="Branch"
              onChange={(e) => {
                const target = e.target.value;
                if (cart.length) {
                  setConfirmation({ branch: target });
                  e.target.value = branch;
                  return;
                }
                switchBranch(target);
              }}
            >
              {member.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="secondary"
            disabled={busy || !!pending}
            onClick={() =>
              void run(async () => {
                await request("auth/logout", {});
                for (let n = sessionStorage.length - 1; n >= 0; n--) {
                  const key = sessionStorage.key(n);
                  if (key?.startsWith(`texzora-pos:${slug}:`))
                    sessionStorage.removeItem(key);
                }
                router.replace(`/${slug}`);
              })
            }
          >
            Sign out
          </button>
        </div>
      </header>
      <nav className="pos-nav" aria-label="POS sections">
        {["Sell", "Menu", "Sales History", "Settings"].map((name) => (
          <button
            key={name}
            aria-current={tab === name ? "page" : undefined}
            onClick={() => {
              setTab(name);
              setError("");
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      {error && (
        <p className="error pos-message" role="alert">
          {error}
        </p>
      )}
      {!online && (
        <p className="notice pos-message" role="status">
          You are offline. Your cart is kept on this device; reconnect to save
          changes or accept payment.
        </p>
      )}
      {pending && (
        <section className="notice pos-message" role="status">
          <strong>Checkout needs confirmation.</strong> Keep the cash and cart
          unchanged until this attempt is resolved.{" "}
          <button disabled={busy || !online} onClick={() => void pay()}>
            Check / retry same payment
          </button>
          <button
            className="secondary"
            disabled={busy || !online}
            onClick={() =>
              void run(async () => {
                try {
                  complete(
                    await request(
                      `branches/${branch}/sales/by-key/${pending.key}`,
                    ),
                  );
                } catch (e) {
                  if (e instanceof ApiError && e.status === 404)
                    throw new Error(
                      "No completed sale found yet. Retry the same payment safely.",
                    );
                  throw e;
                }
              })
            }
          >
            Find saved receipt
          </button>
        </section>
      )}
      {tab === "Sell" && (
        <div className="pos-grid">
          <section className="pos-panel">
            <div className="panel-heading">
              <h2>Counter / takeaway</h2>
              <button
                className="secondary"
                disabled={busy || !online}
                onClick={() =>
                  void run(async () => {
                    const menu = await refresh();
                    setQuote(undefined);
                    setCart((lines) =>
                      lines.map((l) => ({
                        ...l,
                        version:
                          menu.items.find((i: Item) => i.id === l.itemId)
                            ?.version ?? l.version,
                      })),
                    );
                  })
                }
              >
                Reload menu
              </button>
            </div>
            <label>
              Search menu
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items…"
              />
            </label>
            <div className="category-tabs">
              <button
                className={!category ? "selected" : ""}
                onClick={() => setCategory("")}
              >
                All items
              </button>
              {categories
                .filter((c) => !c.archived)
                .map((c) => (
                  <button
                    key={c.id}
                    className={category === c.id ? "selected" : ""}
                    onClick={() => setCategory(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
            </div>
            {!items.some((i) => !i.archived) && (
              <div className="empty">
                <h3>Add your first item</h3>
                <p>Create a category and add your menu to start selling.</p>
                <button onClick={() => setTab("Menu")}>Set up menu</button>
              </div>
            )}
            <div className="product-grid">
              {items
                .filter(
                  (i) =>
                    !i.archived &&
                    !categories.find((c) => c.id === i.categoryId)?.archived &&
                    (!category || i.categoryId === category) &&
                    `${i.name} ${i.description}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                )
                .map((item) => (
                  <button
                    className="product"
                    key={item.id}
                    disabled={!item.available || !!pending || !!quote || busy}
                    onClick={() => {
                      const old = cart.find((l) => l.itemId === item.id);
                      if (old) changeQty(item.id, 1);
                      else
                        setCart([
                          ...cart,
                          {
                            itemId: item.id,
                            quantity: 1,
                            version: item.version,
                          },
                        ]);
                    }}
                  >
                    <strong>{item.name}</strong>
                    <span>{item.description}</span>
                    <b>{lkr(String(item.price))}</b>
                    {!item.available && <small>Unavailable</small>}
                  </button>
                ))}
            </div>
          </section>
          <aside className="pos-panel cart-panel">
            <div className="panel-heading">
              <h2>Current sale</h2>
              <button
                className="secondary"
                disabled={!cart.length || !!pending || busy}
                onClick={() => setConfirmation({})}
              >
                Clear
              </button>
            </div>
            {!cart.length && (
              <p className="muted">Choose items to start a sale.</p>
            )}
            {cart.map((line) => {
              const item = items.find((i) => i.id === line.itemId);
              return (
                <div className="cart-line" key={line.itemId}>
                  <strong>{item?.name || "Unavailable item"}</strong>
                  <span>
                    {lkr(
                      decimal(
                        cents(String(item?.price || "0")) *
                          BigInt(line.quantity),
                      ),
                    )}
                  </span>
                  <div className="quantity">
                    <button
                      aria-label={`Decrease ${item?.name}`}
                      disabled={!!pending || busy || !!quote}
                      onClick={() => changeQty(line.itemId, -1)}
                    >
                      −
                    </button>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="1"
                        max="999"
                        value={line.quantity}
                        disabled={!!pending || busy || !!quote}
                        onChange={(e) => {
                          const qty = Number(e.target.value);
                          if (Number.isInteger(qty) && qty >= 1 && qty <= 999) {
                            setCart(
                              cart.map((l) =>
                                l.itemId === line.itemId
                                  ? { ...l, quantity: qty }
                                  : l,
                              ),
                            );
                            setQuote(undefined);
                          }
                        }}
                      />
                    </label>
                    <button
                      aria-label={`Increase ${item?.name}`}
                      disabled={!!pending || busy || !!quote}
                      onClick={() => changeQty(line.itemId, 1)}
                    >
                      +
                    </button>
                    <button
                      className="secondary"
                      disabled={!!pending || busy || !!quote}
                      onClick={() => {
                        setCart(cart.filter((l) => l.itemId !== line.itemId));
                        setQuote(undefined);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
            <div className="totals">
              <p>
                <span>Item subtotal</span>
                <strong>{lkr(quote?.subtotal || decimal(subtotal))}</strong>
              </p>
              {quote && (
                <>
                  <p>
                    <span>Tax ({quote.taxRate}%)</span>
                    <strong>{lkr(quote.tax)}</strong>
                  </p>
                  <p>
                    <span>Service ({quote.serviceRate}%)</span>
                    <strong>{lkr(quote.serviceCharge)}</strong>
                  </p>
                  <p className="grand-total">
                    <span>Total</span>
                    <strong>{lkr(quote.total)}</strong>
                  </p>
                </>
              )}
              {!quote && (
                <small>
                  Tax and service charge are confirmed in the server quote.
                </small>
              )}
            </div>
            {!quote && !pending && (
              <button
                disabled={
                  !cart.length || busy || !online || !settings || !branch
                }
                onClick={() =>
                  void run(async () => {
                    setQuote(
                      await request(`branches/${branch}/quotes`, {
                        lines: cart,
                        settingsVersion: settings!.version,
                      }),
                    );
                    setTendered("");
                  })
                }
              >
                Review cash payment
              </button>
            )}
            {quote && !pending && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void pay();
                }}
              >
                <p className="notice">
                  Total confirmed. Count cash before recording payment.
                </p>
                <label>
                  Cash tendered (LKR)
                  <input
                    inputMode="decimal"
                    value={tendered}
                    onChange={(e) => setTendered(e.target.value)}
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    required
                  />
                </label>
                <p>
                  Change:{" "}
                  {(() => {
                    try {
                      return cents(tendered) >= cents(quote.total)
                        ? lkr(decimal(cents(tendered) - cents(quote.total)))
                        : "Cash is below total";
                    } catch {
                      return "Enter cash amount";
                    }
                  })()}
                </p>
                <button type="submit" disabled={busy || !online}>
                  {busy ? "Recording payment…" : "Confirm cash received"}
                </button>
                <button
                  className="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setQuote(undefined)}
                >
                  Back to cart
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
      {tab === "Menu" && (
        <section className="pos-panel">
          <div className="panel-heading">
            <h2>Your menu</h2>
            <div className="inline-actions">
              <button
                disabled={busy || !online}
                onClick={() =>
                  setEditCategory({ name: "", archived: false, version: 0 })
                }
              >
                Add category
              </button>
              <button
                disabled={
                  busy || !online || !categories.some((c) => !c.archived)
                }
                onClick={() =>
                  setEditItem({
                    name: "",
                    description: "",
                    price: "0.00",
                    categoryId: categories.find((c) => !c.archived)?.id,
                    available: true,
                    archived: false,
                    version: 0,
                  })
                }
              >
                Add item
              </button>
            </div>
          </div>
          <h3>Categories</h3>
          <div className="category-tabs">
            {categories.map((c) => (
              <button key={c.id} onClick={() => setEditCategory(c)}>
                {c.name}
                {c.archived ? " · Archived" : ""}
              </button>
            ))}
          </div>
          <div className="menu-list">
            {items.map((i) => (
              <div className="menu-row" key={i.id}>
                <div>
                  <strong>{i.name}</strong>
                  <p>
                    {categories.find((c) => c.id === i.categoryId)?.name} ·{" "}
                    {lkr(String(i.price))} ·{" "}
                    {i.archived
                      ? "Archived"
                      : i.available
                        ? "Available"
                        : "Unavailable"}
                  </p>
                </div>
                <button className="secondary" onClick={() => setEditItem(i)}>
                  Edit item
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === "Settings" && settings && (
        <section className="pos-panel settings-panel">
          <h2>Charges</h2>
          <p>
            Currency: LKR. Prices exclude charges. Tax and service charge are
            each calculated on the item subtotal, rounded separately to two
            decimals.
          </p>
          <form
            key={settings.version}
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void run(async () => {
                setSettings(
                  await request(
                    "settings",
                    {
                      taxRate: form.get("taxRate"),
                      serviceRate: form.get("serviceRate"),
                      version: settings.version,
                    },
                    "PUT",
                  ),
                );
                setQuote(undefined);
              });
            }}
          >
            <label>
              Tax (%)
              <input
                name="taxRate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                defaultValue={settings.taxRate}
                required
              />
            </label>
            <label>
              Service charge (%)
              <input
                name="serviceRate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                defaultValue={settings.serviceRate}
                required
              />
            </label>
            <button disabled={busy || !online || !!pending}>
              Save charges
            </button>
          </form>
        </section>
      )}
      {tab === "Sales History" && (
        <section className="pos-panel">
          <h2>Sales history</h2>
          <p className="muted">Completed cash sales for the selected branch.</p>
          {history?.items.length === 0 && <p>No completed sales yet.</p>}
          <div className="menu-list">
            {history?.items.map((s) => (
              <div className="menu-row" key={s.id}>
                <div>
                  <strong>R-{String(s.receiptNumber).padStart(6, "0")}</strong>
                  <p>
                    {new Date(s.createdAt).toLocaleString()} · {lkr(s.total)}
                  </p>
                </div>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () =>
                      setReceipt(
                        await request(`branches/${branch}/sales/${s.id}`),
                      ),
                    )
                  }
                >
                  View receipt
                </button>
              </div>
            ))}
          </div>
          <div className="inline-actions">
            <button
              className="secondary"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>Page {page + 1}</span>
            <button
              className="secondary"
              disabled={!history || (page + 1) * 20 >= history.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </section>
      )}
      {confirmation && (
        <div className="dialog-backdrop">
          <section
            className="pos-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Clear cart confirmation"
          >
            <h2>Clear current cart?</h2>
            <p>
              {confirmation.branch
                ? "Changing branch clears the current cart. No sale will be recorded."
                : "This removes all items from the current cart. No sale will be recorded."}
            </p>
            <div className="inline-actions">
              <button
                onClick={() => {
                  if (confirmation.branch) switchBranch(confirmation.branch);
                  else {
                    setCart([]);
                    setQuote(undefined);
                  }
                  setConfirmation(undefined);
                }}
              >
                {confirmation.branch ? "Clear cart and switch" : "Clear cart"}
              </button>
              <button
                className="secondary"
                onClick={() => setConfirmation(undefined)}
              >
                Keep cart
              </button>
            </div>
          </section>
        </div>
      )}
      {editCategory && (
        <div className="dialog-backdrop">
          <section
            className="pos-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Category editor"
          >
            <h2>{editCategory.id ? "Edit category" : "Add category"}</h2>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run(async () => {
                  await request(
                    `menu/categories${editCategory.id ? `/${editCategory.id}` : ""}`,
                    {
                      name: data.get("name"),
                      archived: data.get("archived") === "on",
                      version: editCategory.version || 0,
                    },
                    editCategory.id ? "PUT" : "POST",
                  );
                  setEditCategory(undefined);
                  await refresh();
                });
              }}
            >
              <label>
                Name
                <input
                  autoFocus
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={editCategory.name}
                />
              </label>
              <label className="check">
                <input
                  name="archived"
                  type="checkbox"
                  defaultChecked={editCategory.archived}
                />
                Archived
              </label>
              <button disabled={busy || !online}>Save category</button>
              <button
                type="button"
                className="secondary"
                onClick={() => setEditCategory(undefined)}
              >
                Cancel
              </button>
            </form>
          </section>
        </div>
      )}
      {editItem && (
        <div className="dialog-backdrop">
          <section
            className="pos-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Item editor"
          >
            <h2>{editItem.id ? "Edit item" : "Add item"}</h2>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run(async () => {
                  await request(
                    `menu/items${editItem.id ? `/${editItem.id}` : ""}`,
                    {
                      name: data.get("name"),
                      description: data.get("description"),
                      categoryId: data.get("categoryId"),
                      price: data.get("price"),
                      available: data.get("available") === "on",
                      archived: data.get("archived") === "on",
                      version: editItem.version || 0,
                    },
                    editItem.id ? "PUT" : "POST",
                  );
                  setEditItem(undefined);
                  await refresh();
                });
              }}
            >
              <label>
                Name
                <input
                  autoFocus
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editItem.name}
                />
              </label>
              <label>
                Description
                <input
                  name="description"
                  maxLength={500}
                  defaultValue={editItem.description}
                />
              </label>
              <label>
                Category
                <select name="categoryId" defaultValue={editItem.categoryId}>
                  {categories
                    .filter((c) => !c.archived || c.id === editItem.categoryId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Price (LKR)
                <input
                  name="price"
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                  defaultValue={editItem.price}
                />
              </label>
              <label className="check">
                <input
                  name="available"
                  type="checkbox"
                  defaultChecked={editItem.available}
                />
                Available for sale
              </label>
              <label className="check">
                <input
                  name="archived"
                  type="checkbox"
                  defaultChecked={editItem.archived}
                />
                Archived
              </label>
              <button disabled={busy || !online}>Save item</button>
              <button
                type="button"
                className="secondary"
                onClick={() => setEditItem(undefined)}
              >
                Cancel
              </button>
            </form>
          </section>
        </div>
      )}
      {receipt && (
        <div className="dialog-backdrop receipt-backdrop">
          <section
            className="pos-dialog receipt"
            role="dialog"
            aria-modal="true"
            aria-label="Sale receipt"
          >
            {receipt.logo && (
              <Image
                src={receipt.logo}
                alt="Restaurant logo"
                width={64}
                height={64}
                unoptimized
              />
            )}
            <h2>{receipt.restaurantName}</h2>
            <p>
              {receipt.branchName}
              <br />
              {receipt.branchAddress || receipt.restaurantAddress}
              <br />
              {receipt.phone}
            </p>
            <h3>{receipt.receiptNumber}</h3>
            <p>
              {new Date(receipt.createdAt).toLocaleString()}
              <br />
              Cashier: {receipt.cashier} · Takeaway · Cash
            </p>
            {receipt.lines.map((l) => (
              <div className="receipt-line" key={l.itemId}>
                <span>
                  {l.name} × {l.quantity}
                  <small>{lkr(l.unitPrice)} each</small>
                </span>
                <strong>{lkr(l.lineTotal)}</strong>
              </div>
            ))}
            <div className="totals">
              <p>
                <span>Subtotal</span>
                <strong>{lkr(receipt.subtotal)}</strong>
              </p>
              <p>
                <span>Tax ({receipt.taxRate}%)</span>
                <strong>{lkr(receipt.tax)}</strong>
              </p>
              <p>
                <span>Service ({receipt.serviceRate}%)</span>
                <strong>{lkr(receipt.serviceCharge)}</strong>
              </p>
              <p>
                <span>Total</span>
                <strong>{lkr(receipt.total)}</strong>
              </p>
              <p>
                <span>Cash received</span>
                <strong>{lkr(receipt.tendered)}</strong>
              </p>
              <p>
                <span>Change</span>
                <strong>{lkr(receipt.change)}</strong>
              </p>
            </div>
            <div className="receipt-actions">
              <button onClick={() => window.print()}>Print / Save PDF</button>
              <button
                className="secondary"
                onClick={() => setReceipt(undefined)}
              >
                Close receipt
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
