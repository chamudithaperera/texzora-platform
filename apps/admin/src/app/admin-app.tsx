"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Layers,
  Users,
  CreditCard,
  Inbox,
  Activity,
  ShieldCheck,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ChevronRight,
  Plus,
  Eye,
  EyeOff,
  ArrowLeft,
  UtensilsCrossed,
  Building2,
} from "lucide-react";
import {
  TexzoraLogo,
  EmptyState,
  FormField,
  StatusBadge,
} from "@texzora/ui/components";
import { api, type Row } from "@texzora/ui/api";
import { ClientWizard } from "./client-wizard";
import {
  Plans,
  Subscriptions,
  Leads,
  Activities,
  SettingsPanel,
  AdminUsers,
  ClientDetails,
} from "./modules";
const nav = [
  ["Dashboard", "/", LayoutDashboard],
  ["Systems", "/systems", Layers],
  ["Clients", "/clients", Users],
  ["Subscriptions", "/subscriptions", CreditCard],
  ["Leads", "/leads", Inbox],
  ["Activities", "/activities", Activity],
  ["Admin Users", "/users", ShieldCheck],
  ["Settings", "/settings", Settings],
] as const;
export function useResource<T>(path: string) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    path: string;
    revision: number;
    data: T | null;
    error: string;
  }>({ path: "", revision: -1, data: null, error: "" });
  const reload = useCallback(() => setRevision((r) => r + 1), []);
  useEffect(() => {
    let cancelled = false;
    api<T>(path)
      .then((data) => {
        if (!cancelled) setState({ path, revision, data, error: "" });
      })
      .catch((e) => {
        if (!cancelled)
          setState({ path, revision, data: null, error: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [path, revision]);
  const current = state.path === path && state.revision === revision;
  return {
    data: current ? state.data : null,
    error: current ? state.error : "",
    loading: !current,
    reload,
  };
}
export function ResourceError({
  error,
  retry,
}: {
  error: string;
  retry: () => void;
}) {
  return (
    <div className="error" role="alert">
      {error}{" "}
      <button className="text-button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading-skeleton" role="status">
      <span className="sr-only">Loading platform data…</span>
      <i />
      <i />
      <i />
    </div>
  );
}
export function PageHeader({
  label = "PLATFORM MANAGEMENT",
  title,
  description,
  action,
}: {
  label?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{label}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
function Login({ onLogin }: { onLogin: () => void }) {
  const [show, setShow] = useState(false);
  const [mfa, setMfa] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState<{ token: string; mode: string } | null>(
    () => {
      if (typeof window === "undefined") return null;
      const q = new URLSearchParams(
        window.location.hash.slice(1) || window.location.search,
      );
      return q.has("reset") || q.has("activate")
        ? {
            token: q.get("reset") || q.get("activate") || "",
            mode: q.has("reset") ? "reset" : "activate",
          }
        : null;
    },
  );
  useEffect(() => {
    if (window.location.hash || window.location.search)
      window.history.replaceState(null, "", window.location.pathname);
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const f = new FormData(e.currentTarget);
    try {
      if (link) {
        const r = await api<{ message?: string }>(
          `/auth/${link.mode}`,
          "POST",
          { token: link.token, password: f.get("password") },
        );
        setMessage(
          r.message ||
            "Your password has been reset. Sign in with your authenticator.",
        );
        setLink(null);
      } else if (recovery) {
        const r = await api<{ message: string }>("/auth/recover", "POST", {
          email: f.get("identity"),
        });
        setMessage(r.message);
      } else if (mfa) {
        await api("/auth/mfa", "POST", { code: f.get("code") });
        onLogin();
      } else {
        await api("/auth/login", "POST", {
          identity: f.get("identity"),
          password: f.get("password"),
        });
        setMfa(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-layout" id="main-content">
      <section className="login-story">
        <TexzoraLogo />
        <div>
          <span className="eyebrow">THE TEXZORA CONTROL CENTRE</span>
          <h1>
            Welcome back.
            <br />
            <span>
              Manage your
              <br />
              platform.
            </span>
          </h1>
          <p>
            One place for your systems, clients and the connections that keep
            your business moving.
          </p>
          <div className="login-story-line">
            <span>01 / RESTAURANT POS</span>
            <span>
              AVAILABLE FOR MANAGEMENT <ArrowUpRight size={12} />
            </span>
          </div>
        </div>
        <span className="meta">CONNECTED SOFTWARE. CLEARER OPERATIONS.</span>
      </section>
      <section className="login-form-side">
        <div className="login-card">
          <span className="login-icon">
            <ShieldCheck size={23} strokeWidth={1.4} />
          </span>
          <span className="eyebrow">
            {link
              ? "ACCOUNT SECURITY"
              : mfa
                ? "SECOND VERIFICATION"
                : "SECURE PLATFORM ACCESS"}
          </span>
          <h2>
            {link
              ? link.mode === "activate"
                ? "Activate your account."
                : "Choose a new password."
              : recovery
                ? "Reset your password."
                : mfa
                  ? "One more step."
                  : "Sign in to Texzora."}
          </h2>
          <p>
            {link
              ? "Set a password of at least 12 characters."
              : recovery
                ? "We’ll send recovery instructions to your registered email."
                : mfa
                  ? "Enter the six-digit code from your authenticator app."
                  : "Use your administrator account to continue."}
          </p>
          <form onSubmit={submit} key={`${mfa}-${recovery}-${link?.mode}`}>
            {!mfa && !link && (
              <FormField
                label={recovery ? "Email address" : "Email or username"}
              >
                <input
                  name="identity"
                  type={recovery ? "email" : "text"}
                  required
                  autoComplete="username"
                  maxLength={254}
                />
              </FormField>
            )}
            {mfa && !link ? (
              <FormField label="Authenticator code">
                <input
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  minLength={6}
                  required
                  autoComplete="one-time-code"
                  autoFocus
                />
              </FormField>
            ) : (
              (!recovery || link) && (
                <FormField label={link ? "New password" : "Password"}>
                  <div className="password-field">
                    <input
                      name="password"
                      type={show ? "text" : "password"}
                      required
                      minLength={link ? 12 : 1}
                      maxLength={72}
                      autoComplete={link ? "new-password" : "current-password"}
                    />
                    <button
                      type="button"
                      aria-label={show ? "Hide password" : "Show password"}
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </FormField>
              )
            )}
            {!mfa && !link && !recovery && (
              <button
                type="button"
                className="text-button recovery-link"
                onClick={() => {
                  setRecovery(true);
                  setError("");
                }}
              >
                Forgot password?
              </button>
            )}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="notice" role="status">
                {message}
              </div>
            )}
            <button className="button login-submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : link
                  ? "Save password"
                  : recovery
                    ? "Send recovery link"
                    : mfa
                      ? "Verify & sign in"
                      : "Continue securely"}
              <ArrowUpRight size={15} />
            </button>
            {(mfa || recovery || link) && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setMfa(false);
                  setRecovery(false);
                  setLink(null);
                  setError("");
                  setMessage("");
                }}
              >
                <ArrowLeft size={13} /> Back to sign in
              </button>
            )}
          </form>
          <div className="login-security">
            <ShieldCheck size={13} />
            <span>
              Session protected · Multi-factor authentication required
            </span>
          </div>
        </div>
        <a className="return-site" href="https://texzora.cloud">
          Back to Texzora Cloud <ArrowUpRight size={13} />
        </a>
      </section>
    </main>
  );
}
export function AdminApp() {
  const [auth, setAuth] = useState<Row | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [notifications, setNotifications] = useState(false);
  const path = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const check = useCallback(() => {
    Promise.resolve().then(() => {
      const accountLink = new URLSearchParams(
        window.location.hash.slice(1) || window.location.search,
      );
      if (accountLink.has("reset") || accountLink.has("activate")) {
        setAuth(null);
        return;
      }
      api<Row>("/auth/me")
        .then(setAuth)
        .catch(() => setAuth(null));
    });
  }, []);
  useEffect(check, [check]);
  useEffect(() => {
    const expired = () => setAuth(null);
    window.addEventListener("texzora:session-expired", expired);
    return () => window.removeEventListener("texzora:session-expired", expired);
  }, []);
  if (auth === undefined)
    return (
      <main className="auth-loading" id="main-content">
        <TexzoraLogo />
        <Loading />
      </main>
    );
  if (!auth) return <Login onLogin={check} />;
  const active = nav.find((n) =>
    n[1] === "/" ? path === "/" : path.startsWith(n[1]),
  );
  const restaurant = path.startsWith("/systems/restaurant-pos");
  let content: React.ReactNode;
  if (path === "/") content = <Overview />;
  else if (path === "/systems") content = <Systems />;
  else if (path === "/clients/new") content = <ClientWizard />;
  else if (/^\/clients\/[^/]+$/.test(path))
    content = <ClientDetails id={path.split("/")[2]} />;
  else if (path === "/clients")
    content = (
      <Clients
        key={searchParams.get("search") || ""}
        initialSearch={searchParams.get("search") || ""}
      />
    );
  else if (path === "/subscriptions") content = <Subscriptions />;
  else if (path === "/leads") content = <Leads />;
  else if (path === "/activities") content = <Activities />;
  else if (path === "/users") content = <AdminUsers />;
  else if (path === "/settings") content = <SettingsPanel />;
  else if (restaurant) content = <RestaurantSystem />;
  else
    content = (
      <EmptyState
        title="Page not found."
        description="Choose a destination from the sidebar."
      />
    );
  return (
    <div className="admin-shell">
      {open && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`admin-sidebar ${open ? "is-open" : ""}`}>
        <div className="sidebar-brand">
          <TexzoraLogo />
          <button
            className="mobile-close"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <span className="sidebar-label">PLATFORM ADMINISTRATION</span>
        <nav aria-label="Administration">
          {nav.map(([label, href, Icon]) =>
            auth.role === "SUPPORT" && href === "/users" ? null : (
              <Link
                href={href}
                key={label}
                className={active?.[0] === label ? "active" : ""}
                onClick={() => setOpen(false)}
              >
                <Icon size={17} strokeWidth={1.6} />
                {label}
                {active?.[0] === label && <span />}
              </Link>
            ),
          )}
        </nav>
        <div className="sidebar-system">
          <span className="eyebrow">YOUR ECOSYSTEM</span>
          <Link href="/systems/restaurant-pos">
            <div className="system-mini-icon">
              <UtensilsCrossed size={16} />
            </div>
            <div>
              <strong>Restaurant POS</strong>
              <small>Prepared for Phase 3</small>
            </div>
            <ChevronRight size={13} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <div className="avatar">
            {String(auth.email).slice(0, 1).toUpperCase()}
          </div>
          <div>
            <strong>
              {auth.role === "SUPER_ADMIN"
                ? "Super administrator"
                : "Support administrator"}
            </strong>
            <small>{auth.email}</small>
          </div>
          <button
            aria-label="Log out"
            onClick={async () => {
              try {
                await api("/auth/logout", "POST");
                setAuth(null);
                router.push("/");
              } catch (e) {
                setLogoutError((e as Error).message);
              }
            }}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <button
            className="mobile-nav"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            Platform <ChevronRight size={12} />{" "}
            <strong>
              {restaurant ? "Restaurant POS" : active?.[0] || "Client details"}
            </strong>
          </div>
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              router.push(
                "/clients?search=" +
                  encodeURIComponent(String(f.get("search") || "")),
              );
            }}
          >
            <Search size={14} />
            <input
              name="search"
              placeholder="Search restaurants…"
              aria-label="Search restaurants"
            />
            <kbd>↵</kbd>
          </form>
          <div className="notification-wrap">
            <button
              className="icon-button"
              aria-label="Show notifications"
              aria-expanded={notifications}
              onClick={() => setNotifications(!notifications)}
            >
              <Bell size={17} />
            </button>
            {notifications && (
              <div className="notification-popover">
                <h3>Platform notifications</h3>
                <p>
                  Review new demo requests and upcoming subscription
                  expirations.
                </p>
                <Link href="/leads" onClick={() => setNotifications(false)}>
                  View leads <ArrowUpRight size={12} />
                </Link>
                <Link
                  href="/subscriptions"
                  onClick={() => setNotifications(false)}
                >
                  View subscriptions <ArrowUpRight size={12} />
                </Link>
              </div>
            )}
          </div>
          <span className="topbar-divider" />
          <span className="admin-context">
            <ShieldCheck size={13} />{" "}
            {auth.role === "SUPER_ADMIN" ? "Super Admin" : "Support"}
          </span>
          <div className="avatar small-avatar">
            {String(auth.email).slice(0, 1).toUpperCase()}
          </div>
        </header>
        <main className="admin-main" id="main-content">
          {logoutError && (
            <div className="error" role="alert">
              {logoutError}
            </div>
          )}
          {auth.role === "SUPPORT" && (
            <div className="notice support-notice">
              Support access is read-only. Changes require a super
              administrator.
            </div>
          )}
          {content}
        </main>
        <footer className="admin-footer">
          <span>Texzora Cloud / Platform administration</span>
          <span>RESTAURANT POS · PHASE 3 PREPARATION</span>
        </footer>
      </div>
    </div>
  );
}
export function Overview() {
  const { data, error, loading, reload } =
    useResource<Record<string, unknown>>("/admin/overview");
  return (
    <>
      <PageHeader
        label="YOUR PLATFORM, AT A GLANCE"
        title="A clearer view of everything."
        description="Restaurants, subscriptions and the activity that connects them."
        action={
          <Link href="/clients/new" className="button">
            <Plus size={15} /> Add restaurant
          </Link>
        }
      />
      <div className="overview-notice">
        <span className="notice-icon">
          <Layers size={18} />
        </span>
        <div>
          <strong>Your ecosystem is taking shape.</strong>
          <p>
            Manage Restaurant POS onboarding here. Client workspaces are
            prepared for Phase 3.
          </p>
        </div>
        <Link href="/systems">
          Explore systems <ArrowUpRight size={13} />
        </Link>
      </div>
      {error ? (
        <ResourceError error={error} retry={reload} />
      ) : loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <div className="metric-grid">
              {[
                [
                  "totalRestaurants",
                  "Total restaurants",
                  "Registered client accounts",
                ],
                [
                  "activeRestaurants",
                  "Active restaurants",
                  "Administrative account status",
                ],
                [
                  "trialAccounts",
                  "Trial accounts",
                  "Within subscription dates",
                ],
                [
                  "suspendedRestaurants",
                  "Suspended restaurants",
                  "Accounts on hold",
                ],
                [
                  "activeSubscriptions",
                  "Active subscriptions",
                  "Within subscription dates",
                ],
                [
                  "monthlyRecurringRevenue",
                  "Monthly recurring revenue",
                  "LKR · Contracted, monthly equivalent",
                ],
                [
                  "pendingDemoRequests",
                  "Pending demo requests",
                  "New requests to follow up",
                ],
              ].map(([key, label, hint], i) => (
                <article
                  className={`metric-card ${i === 0 ? "metric-primary" : ""}`}
                  key={key}
                >
                  <div>
                    <span>{label}</span>
                    {i === 0 ? (
                      <Building2 size={16} />
                    ) : i === 6 ? (
                      <Inbox size={15} />
                    ) : (
                      <ArrowUpRight size={14} />
                    )}
                  </div>
                  <strong>
                    {i === 5 ? "LKR " : ""}
                    {Number(data[key] || 0).toLocaleString()}
                  </strong>
                  <small>{hint}</small>
                </article>
              ))}
            </div>
            <section className="panel registration-panel">
              <div className="panel-heading">
                <div>
                  <h2>Restaurant registrations</h2>
                  <p>Actual onboarding activity over the last 14 days · UTC.</p>
                </div>
              </div>
              {Number(data.totalRestaurants) === 0 ? (
                <EmptyState
                  title="Your growth starts with the first restaurant."
                  description="Registration history will appear as restaurants are onboarded."
                />
              ) : (
                <figure
                  className="registration-chart"
                  aria-label="Daily restaurant registrations over the last 14 days"
                >
                  <div className="registration-bars">
                    {(
                      data.registrations as { date: string; count: number }[]
                    ).map((day) => (
                      <div
                        key={day.date}
                        title={`${day.date}: ${day.count} registrations`}
                      >
                        <span>{day.count}</span>
                        <i
                          style={{
                            height: `${day.count ? Math.max(6, (day.count / Math.max(...(data.registrations as { count: number }[]).map((d) => d.count))) * 95) : 2}px`,
                          }}
                        />
                        <small>{day.date.slice(8)}</small>
                      </div>
                    ))}
                  </div>
                  <figcaption>
                    Day of month · Each bar counts saved restaurant
                    registrations.
                  </figcaption>
                </figure>
              )}
            </section>
            <div className="dashboard-grid">
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recent restaurants</h2>
                    <p>The latest additions to your platform.</p>
                  </div>
                  <Link href="/clients">
                    View all <ArrowUpRight size={12} />
                  </Link>
                </div>
                {(data.recentClients as Row[]).length ? (
                  <div className="record-list">
                    {(data.recentClients as Row[]).map((t) => (
                      <Link href={"/clients/" + t.id} key={String(t.id)}>
                        <span className="restaurant-avatar">
                          {String(t.restaurantName).slice(0, 1)}
                        </span>
                        <div>
                          <strong>{t.restaurantName}</strong>
                          <small>{t.slug}.restaurantpos.texzora.cloud</small>
                        </div>
                        <StatusBadge>{t.status}</StatusBadge>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Your first restaurant starts here."
                    description="Add a restaurant to prepare its workspace, owner account and subscription."
                  />
                )}
              </section>
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Recent activity</h2>
                    <p>A real record of platform changes.</p>
                  </div>
                  <Link href="/activities">
                    View all <ArrowUpRight size={12} />
                  </Link>
                </div>
                <ActivityList items={data.recentActivities as Row[]} />
              </section>
              <section className="panel full-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Subscription expirations</h2>
                    <p>Accounts with an end date in the next 30 days.</p>
                  </div>
                  <Link href="/subscriptions">
                    Manage subscriptions <ArrowUpRight size={12} />
                  </Link>
                </div>
                {(data.expirations as Row[]).length ? (
                  <div className="record-list">
                    {(data.expirations as Row[]).map((s) => (
                      <Link href={"/clients/" + s.tenantId} key={String(s.id)}>
                        <strong>
                          Restaurant {String(s.tenantId).slice(0, 8)}
                        </strong>
                        <small>Expires {s.endDate}</small>
                        <StatusBadge>{s.status}</StatusBadge>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No upcoming expirations."
                    description="Subscriptions ending in the next 30 days will appear here."
                  />
                )}
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}
export function ActivityList({ items }: { items: Row[] }) {
  return items.length ? (
    <div className="activity-list">
      {items.map((e) => (
        <div key={String(e.id)}>
          <span className="timeline-dot" />
          <div>
            <strong>{e.eventType}</strong>
            <p>{e.metadata}</p>
            <small>
              {e.actor} · {new Date(String(e.createdAt)).toLocaleString()}
            </small>
          </div>
          <StatusBadge>{e.result}</StatusBadge>
        </div>
      ))}
    </div>
  ) : (
    <EmptyState
      title="A clean activity trail."
      description="Actual administrative events will appear here."
    />
  );
}
function Systems() {
  return (
    <>
      <PageHeader
        label="THE TEXZORA ECOSYSTEM"
        title="One platform. Multiple business systems."
        description="A shared foundation. Purpose-built tools for everyday business."
      />
      <div className="system-cards">
        {[
          [
            "Restaurant POS",
            "Restaurant subscriptions, client accounts, subdomains, and activity management.",
            true,
          ],
          [
            "HR Management",
            "A future home for people, teams and everyday HR operations.",
            false,
          ],
          [
            "Retail POS",
            "A future product for connected retail operations.",
            false,
          ],
        ].map(([name, description, available]) => (
          <article
            className={`system-card ${available ? "" : "coming-later"}`}
            key={String(name)}
          >
            <div className="system-card-copy">
              <span className="eyebrow">
                {available ? "01 / AVAILABLE FOR MANAGEMENT" : "FUTURE PRODUCT"}
              </span>
              <h2>{name}</h2>
              <p>{description}</p>
              {available ? (
                <Link className="button" href="/systems/restaurant-pos">
                  Manage System <ArrowUpRight size={14} />
                </Link>
              ) : (
                <StatusBadge>Coming Later</StatusBadge>
              )}
            </div>
            <div className="system-card-art">
              {available ? (
                <>
                  <div className="system-art-top">
                    <UtensilsCrossed size={17} />
                    <span>Restaurant POS / Administration</span>
                    <span className="badge">PHASE 3</span>
                  </div>
                  <div className="system-art-metrics">
                    {["Restaurants", "Subscriptions", "Demo requests"].map(
                      (x) => (
                        <div key={x}>
                          <small>{x}</small>
                          <span>—</span>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="system-art-lines">
                    <i />
                    <i />
                    <i />
                  </div>
                  <span className="meta">
                    YOUR DATA. ONE CONNECTED WORKSPACE.
                  </span>
                </>
              ) : (
                <>
                  <Layers size={45} strokeWidth={0.7} />
                  <span className="meta">PART OF WHAT COMES NEXT</span>
                </>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
function RestaurantSystem() {
  const [tab, setTab] = useState("Overview");
  return (
    <>
      <div className="system-page-title">
        <span className="system-mini-icon">
          <UtensilsCrossed size={22} />
        </span>
        <div>
          <span className="eyebrow">SYSTEM MANAGEMENT</span>
          <h1>Restaurant POS</h1>
        </div>
        <StatusBadge>Available for Management</StatusBadge>
      </div>
      <div
        className="tabs"
        role="tablist"
        aria-label="Restaurant POS management"
      >
        {[
          "Overview",
          "Clients",
          "Add Client",
          "Plans",
          "Subscriptions",
          "Activities",
          "Settings",
        ].map((x) => (
          <button
            role="tab"
            aria-selected={x === tab}
            key={x}
            onClick={() => setTab(x)}
          >
            {x}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === "Overview" ? (
          <Overview />
        ) : tab === "Clients" ? (
          <Clients />
        ) : tab === "Add Client" ? (
          <ClientWizard />
        ) : tab === "Plans" ? (
          <Plans />
        ) : tab === "Subscriptions" ? (
          <Subscriptions />
        ) : tab === "Activities" ? (
          <Activities />
        ) : (
          <SettingsPanel />
        )}
      </div>
    </>
  );
}
export function Clients({ initialSearch }: { initialSearch?: string } = {}) {
  const [search, setSearch] = useState(initialSearch || "");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState("createdAt");
  const [direction, setDirection] = useState("desc");
  const { data, error, loading, reload } = useResource<{
    items: Row[];
    total: number;
  }>(
    `/admin/clients?search=${encodeURIComponent(search)}&status=${status}&page=${page}&sort=${sort}&direction=${direction}`,
  );
  const { data: plans } = useResource<Row[]>("/admin/plans");
  const { data: subscriptions } = useResource<Row[]>("/admin/subscriptions");
  const [mutationError, setMutationError] = useState("");
  const [busy, setBusy] = useState("");
  async function change(t: Row, status: string) {
    setMutationError("");
    setBusy(String(t.id));
    try {
      await api("/admin/clients/" + t.id + "/status", "POST", { status });
      reload();
    } catch (e) {
      setMutationError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / CLIENTS"
        title="Every restaurant. One place."
        description="Manage client identities, reserved addresses and account status."
        action={
          <Link className="button" href="/clients/new">
            <Plus size={14} /> Add restaurant
          </Link>
        }
      />
      <section className="panel">
        <div className="table-toolbar">
          <label className="search-control">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search restaurants, owners, email…"
              aria-label="Search clients"
            />
          </label>
          <select
            aria-label="Filter account status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {["PREPARED", "ACTIVE", "SUSPENDED", "ARCHIVED"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Sort clients"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="createdAt">Created date</option>
            <option value="restaurantName">Restaurant name</option>
          </select>
          <button
            className="text-button"
            onClick={() => setDirection(direction === "desc" ? "asc" : "desc")}
          >
            {direction === "desc" ? "Descending ↓" : "Ascending ↑"}
          </button>
        </div>
        {(error || mutationError) && (
          <ResourceError error={error || mutationError} retry={reload} />
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Restaurant",
                  "Owner",
                  "Subdomain",
                  "Email / Phone",
                  "Plan",
                  "Status",
                  "Created",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((t) => {
                const sub = subscriptions?.find((s) => s.tenantId === t.id);
                const plan = plans?.find((p) => p.id === sub?.planId);
                return (
                  <tr key={String(t.id)}>
                    <td>
                      <Link className="table-link" href={"/clients/" + t.id}>
                        {t.restaurantName}
                      </Link>
                      <small className="block">{t.city}</small>
                    </td>
                    <td>
                      {t.ownerName}
                      <small className="block">{t.ownerUsername}</small>
                    </td>
                    <td>
                      <span className="mono-cell">{t.slug}</span>
                      <small className="block">
                        .restaurantpos.texzora.cloud
                      </small>
                    </td>
                    <td>
                      {t.email}
                      <small className="block">{t.phone}</small>
                    </td>
                    <td>{plan?.name || "—"}</td>
                    <td>
                      <StatusBadge>{t.status}</StatusBadge>
                    </td>
                    <td className="nowrap">
                      {new Date(String(t.createdAt)).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link href={"/clients/" + t.id}>View / edit</Link>
                        <select
                          aria-label={`Change status for ${t.restaurantName}`}
                          value=""
                          disabled={busy === t.id}
                          onChange={(e) =>
                            e.target.value && change(t, e.target.value)
                          }
                        >
                          <option value="">Actions</option>
                          <option value="SUSPENDED">Suspend</option>
                          <option value="ACTIVE">Reactivate</option>
                          <option value="ARCHIVED">Archive</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {loading ? (
          <Loading />
        ) : (
          !data?.items.length && (
            <EmptyState
              title={
                search || status
                  ? "No matching restaurants."
                  : "Ready for your first restaurant."
              }
              description={
                search || status
                  ? "Try a different search or status filter."
                  : "Create a client to reserve a subdomain and prepare their workspace."
              }
            />
          )
        )}
        <div className="pagination">
          <span>
            {data?.total || 0} restaurants · Page {page + 1}
          </span>
          <div>
            <button
              disabled={page === 0 || loading}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <button
              disabled={loading || (page + 1) * 10 >= (data?.total || 0)}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
