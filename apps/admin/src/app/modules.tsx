"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  X,
  Search,
  ArrowUpRight,
  ShieldCheck,
  Copy,
  Check,
  ArrowLeft,
} from "lucide-react";
import { EmptyState, FormField, StatusBadge } from "@texzora/ui/components";
import { api, type Row } from "@texzora/ui/api";
import {
  ActivityList,
  PageHeader,
  useResource,
  Loading,
  ResourceError,
} from "./admin-app";
import { SubscriptionTerms, planLabel } from "./subscription-terms";
import { ClientWizard } from "./client-wizard";
function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="editor-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type Field = {
  name: string;
  label: string;
  type?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  min?: number;
  max?: number;
  hint?: string;
};
function Editor({
  fields,
  initial,
  onSave,
  onClose,
  submitLabel = "Save changes",
  subscriptionPlans,
}: {
  fields: Field[];
  initial: Row;
  onSave: (row: Row) => Promise<void>;
  onClose: () => void;
  submitLabel?: string;
  subscriptionPlans?: Row[];
}) {
  const [form, setForm] = useState<Row>(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(form);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save}>
      <div className="editor-fields">
        {subscriptionPlans && <SubscriptionTerms plans={subscriptionPlans} value={form} onChange={changes => setForm(f => ({ ...f, ...changes }))}/>}
        {fields.map((f) =>
          f.type === "checkbox" ? (
            <label className="checkbox-label" key={f.name}>
              <input
                type="checkbox"
                checked={Boolean(form[f.name])}
                onChange={(e) =>
                  setForm({ ...form, [f.name]: e.target.checked })
                }
              />
              {f.label}
            </label>
          ) : (
            <FormField label={f.label} key={f.name}>
              {f.options ? (
                <select
                  value={String(form[f.name] ?? "")}
                  required={f.required !== false}
                  onChange={(e) =>
                    setForm({ ...form, [f.name]: e.target.value })
                  }
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  value={String(form[f.name] ?? "")}
                  maxLength={f.max || 5000}
                  onChange={(e) =>
                    setForm({ ...form, [f.name]: e.target.value })
                  }
                />
              ) : (
                <input
                  type={f.type || "text"}
                  value={String(form[f.name] ?? "")}
                  required={f.required !== false}
                  min={f.min}
                  max={f.max}
                  maxLength={f.type === "password" ? 72 : undefined}
                  minLength={f.type === "password" ? 16 : undefined}
                  step={f.type === "number" ? "any" : undefined}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      [f.name]:
                        f.type === "number"
                          ? e.target.value === ""
                            ? null
                            : Number(e.target.value)
                          : e.target.value,
                    })
                  }
                />
              )}{" "}
              {f.hint && <small>{f.hint}</small>}
            </FormField>
          ),
        )}
      </div>
      {error && (
        <div className="error editor-error" role="alert">
          {error}
        </div>
      )}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="button" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
          <Check size={14} />
        </button>
      </div>
    </form>
  );
}
const options = (xs: string[]) =>
  xs.map((value) => ({ value, label: value.replaceAll("_", " ") }));
const planFields: Field[] = [
  { name: "name", label: "Plan name" },
  { name: "billingPeriod", label: "Plan term", required: false, options: [
    { value: "", label: "Custom / legacy" },
    { value: "TRIAL", label: "Free trial — 7 days" },
    { value: "MONTHLY", label: "Monthly" },
    { value: "ANNUAL", label: "Yearly" },
  ] },
  {
    name: "monthlyPrice",
    label: "Monthly price (LKR)",
    type: "number",
    required: false,
    min: 0,
    hint: "Leave empty for Contact Sales.",
  },
  {
    name: "annualPrice",
    label: "Annual price (LKR)",
    type: "number",
    required: false,
    min: 0,
  },
  { name: "features", label: "Features (one per line)", type: "textarea" },
  { name: "branchLimit", label: "Branch limit", type: "number", min: 1 },
  { name: "userLimit", label: "User limit", type: "number", min: 1 },
  { name: "terminalLimit", label: "Terminal limit", type: "number", min: 1 },
  {
    name: "status",
    label: "Plan status",
    options: options(["DRAFT", "ACTIVE", "ARCHIVED"]),
  },
  { name: "displayOrder", label: "Display order", type: "number", min: 0 },
  {
    name: "publicVisible",
    label: "Visible on public website",
    type: "checkbox",
  },
  {
    name: "pricePublished",
    label: "Explicitly publish prices (requires Active + Public visibility)",
    type: "checkbox",
  },
];
function planPayload(p: Row) {
  return Object.fromEntries([
    ...planFields.map((f) => [f.name, f.name === "billingPeriod" ? p[f.name] || null : p[f.name]]),
    ["version", p.version || 0],
  ]);
}
export function Plans() {
  const { data, error, loading, reload } = useResource<Row[]>("/admin/plans");
  const [editing, setEditing] = useState<Row | null>(null);
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / PLANS"
        title="Plans with room to grow."
        description="Configure allowances and prices. Draft prices remain private until explicitly published."
        action={
          <button
            className="button"
            onClick={() =>
              setEditing({
                name: "",
                billingPeriod: "MONTHLY",
                monthlyPrice: null,
                annualPrice: null,
                features: "",
                branchLimit: 1,
                userLimit: 3,
                terminalLimit: 1,
                status: "DRAFT",
                displayOrder: data?.length || 0,
                publicVisible: false,
                pricePublished: false,
                version: 0,
              })
            }
          >
            <Plus size={14} /> Create plan
          </button>
        }
      />
      <div className="notice module-notice">
        The free trial lasts seven days. Monthly and yearly Basic, Standard and Pro plans are ready to assign. Paid prices are unset until you configure them; public pricing stays unpublished.
      </div>
      {error ? (
        <ResourceError error={error} retry={reload} />
      ) : loading ? (
        <Loading />
      ) : (
        <div className="admin-plan-grid">
          {data && [...data].sort((a,b) => Number(!a.billingPeriod)-Number(!b.billingPeriod) || Number(a.displayOrder)-Number(b.displayOrder)).map((p) => (
            <article className="panel admin-plan-card" key={String(p.id)}>
              <div className="plan-card-top">
                <span className="eyebrow">
                  PLAN / 0{Number(p.displayOrder) + 1}
                </span>
                <StatusBadge>{p.status}</StatusBadge>
              </div>
              <h2>{planLabel(p)}</h2>
              <div className="admin-plan-price">
                {(p.billingPeriod === "ANNUAL" ? p.annualPrice : p.monthlyPrice) == null
                  ? "Price not set"
                  : `LKR ${Number(p.billingPeriod === "ANNUAL" ? p.annualPrice : p.monthlyPrice).toLocaleString()}`}
                <small>
                  {p.billingPeriod === "TRIAL" ? "7 days" : p.billingPeriod === "ANNUAL" ? "Yearly" : "Monthly"} ·{" "}
                  {p.pricePublished ? "Publication enabled" : "Draft price"}
                </small>
              </div>
              {!p.billingPeriod && <p className="annual-note">
                Annual:{" "}
                {p.annualPrice === null
                  ? "Contact sales"
                  : `LKR ${Number(p.annualPrice).toLocaleString()}`}
              </p>}
              <div className="plan-limits">
                <div>
                  <strong>{p.branchLimit}</strong>
                  <small>Branches</small>
                </div>
                <div>
                  <strong>{p.userLimit}</strong>
                  <small>Users</small>
                </div>
                <div>
                  <strong>{p.terminalLimit}</strong>
                  <small>Terminals</small>
                </div>
              </div>
              <ul>
                {String(p.features || "")
                  .split("\n")
                  .filter(Boolean)
                  .map((x) => (
                    <li key={x}>
                      <Check size={12} />
                      {x}
                    </li>
                  ))}
              </ul>
              <div className="plan-visibility">
                <span
                  className={
                    p.publicVisible && p.pricePublished && p.status === "ACTIVE"
                      ? "published-dot"
                      : "draft-dot"
                  }
                />
                {p.publicVisible && p.pricePublished && p.status === "ACTIVE"
                  ? "Published on restaurant website"
                  : "Private / unpublished"}
              </div>
              <button
                className="button secondary"
                onClick={() => setEditing(p)}
              >
                Edit plan <ArrowUpRight size={14} />
              </button>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <Dialog
          title={
            editing.id ? "Edit subscription plan" : "Create subscription plan"
          }
          onClose={() => setEditing(null)}
        >
          <Editor
            fields={planFields}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={async (p) => {
              await api(
                "/admin/plans" + (p.id ? "/" + p.id : ""),
                p.id ? "PUT" : "POST",
                planPayload(p),
              );
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
export function Subscriptions() {
  const { data, error, loading, reload } = useResource<Row[]>(
    "/admin/subscriptions",
  );
  const { data: plans } = useResource<Row[]>("/admin/plans");
  const { data: clients } = useResource<{ items: Row[] }>(
    "/admin/clients?size=100",
  );
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const fields: Field[] = [
    {
      name: "status",
      label: "Status",
      options: options([
        "TRIAL",
        "ACTIVE",
        "SUSPENDED",
        "EXPIRED",
        "CANCELLED",
      ]),
    },
    {
      name: "featureAllowances",
      label: "Feature allowances",
      type: "textarea",
    },
  ];
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / SUBSCRIPTIONS"
        title="Keep every account connected."
        description="Assign plans, change status and renew subscriptions manually."
      />
      <section className="panel">
        <div className="table-toolbar">
          <label className="search-control">
            <Search size={14} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurant or tenant ID…"
              aria-label="Search subscriptions"
            />
          </label>
          <select
            aria-label="Subscription status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {options([
              "TRIAL",
              "ACTIVE",
              "SUSPENDED",
              "EXPIRED",
              "CANCELLED",
            ]).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {error && <ResourceError error={error} retry={reload} />}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Restaurant",
                  "Plan",
                  "Cycle",
                  "Status",
                  "Period",
                  "Contracted price",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data
                ?.filter(
                  (s) =>
                    (!status || s.status === status) &&
                    (
                      String(s.tenantId) +
                      " " +
                      clients?.items.find((t) => t.id === s.tenantId)
                        ?.restaurantName
                    )
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                )
                .map((s) => (
                  <tr key={String(s.id)}>
                    <td>
                      <Link
                        className="table-link"
                        href={"/clients/" + s.tenantId}
                      >
                        {clients?.items.find((t) => t.id === s.tenantId)
                          ?.restaurantName || String(s.tenantId).slice(0, 8)}
                      </Link>
                    </td>
                    <td>
                      {planLabel(plans?.find((p) => p.id === s.planId))}
                    </td>
                    <td>{plans?.find(p => p.id === s.planId)?.billingPeriod === "TRIAL" ? "Free trial" : s.billingCycle === "ANNUAL" ? "Yearly" : "Monthly"}</td>
                    <td>
                      <StatusBadge>{s.status}</StatusBadge>
                    </td>
                    <td className="nowrap">
                      {s.startDate}
                      <small className="block">to {s.endDate}</small>
                    </td>
                    <td>
                      {s.agreedPrice == null
                        ? "Unspecified"
                        : `LKR ${Number(s.agreedPrice).toLocaleString()}`}
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => setEditing(s)}
                      >
                        Manage / renew
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <Loading />
        ) : (
          !data?.length && (
            <EmptyState
              title="No subscriptions yet."
              description="A subscription is created when a restaurant is onboarded."
            />
          )
        )}
      </section>
      {editing && (
        <Dialog title="Manage subscription" onClose={() => setEditing(null)}>
          <div className="notice dialog-notice">
            Saving applies the selected plan’s current price as the contracted
            amount. Select the plan and new start date to calculate the next term.
          </div>
          <Editor
            fields={fields}
            subscriptionPlans={plans || []}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={async (r) => {
              await api(
                "/admin/subscriptions/" + r.id,
                "PUT",
                Object.fromEntries([
                  ...fields.map((f) => [f.name, r[f.name]]),
                  ...["planId", "billingCycle", "startDate", "endDate", "trialDays"].map(name => [name, name === "trialDays" ? Number(r[name]) : r[name]]),
                  ["version", r.version],
                ]),
              );
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
export function Leads() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const { data, error, loading, reload } = useResource<Row[]>(
    `/admin/leads?search=${encodeURIComponent(search)}&status=${status}`,
  );
  const [editing, setEditing] = useState<Row | null>(null);
  const [convert, setConvert] = useState<Row | null>(null);
  if (convert)
    return (
      <>
        <button
          className="text-button back-link"
          onClick={() => {
            setConvert(null);
            reload();
          }}
        >
          <ArrowLeft size={13} /> Back to leads
        </button>
        <ClientWizard lead={convert} />
      </>
    );
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / LEADS"
        title="Good conversations start here."
        description="Real demo requests from the Restaurant POS website, ready for follow-up."
      />
      <section className="panel">
        <div className="table-toolbar">
          <label className="search-control">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, restaurant or email…"
              aria-label="Search leads"
            />
          </label>
          <select
            aria-label="Lead status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {options([
              "NEW",
              "CONTACTED",
              "QUALIFIED",
              "DEMO_SCHEDULED",
              "CONVERTED",
              "CLOSED",
            ]).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {error && <ResourceError error={error} retry={reload} />}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Restaurant / Contact",
                  "Email / Phone",
                  "Location",
                  "Branches",
                  "Plan interest",
                  "Status",
                  "Received",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.map((l) => (
                <tr key={String(l.id)}>
                  <td>
                    <strong>{l.restaurantName}</strong>
                    <small className="block">{l.fullName}</small>
                  </td>
                  <td>
                    {l.email}
                    <small className="block">{l.phone}</small>
                  </td>
                  <td>{l.location}</td>
                  <td>{l.branches}</td>
                  <td>{l.interestedPlan || "Undecided"}</td>
                  <td>
                    <StatusBadge>{l.status}</StatusBadge>
                  </td>
                  <td>{new Date(String(l.createdAt)).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="text-button"
                        onClick={() => setEditing(l)}
                      >
                        View / notes
                      </button>
                      {l.convertedTenantId ? (
                        <Link
                          className="table-link"
                          href={"/clients/" + l.convertedTenantId}
                        >
                          View client
                        </Link>
                      ) : (
                        <button
                          className="text-button"
                          onClick={() => setConvert(l)}
                        >
                          Start onboarding
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <Loading />
        ) : (
          !data?.length && (
            <EmptyState
              title={
                search || status
                  ? "No matching leads."
                  : "Your next conversation is on its way."
              }
              description="Saved demo requests will appear here. No sample leads are added."
            />
          )
        )}
      </section>
      {editing && (
        <Dialog
          title={String(editing.restaurantName)}
          onClose={() => setEditing(null)}
        >
          <div className="lead-message">
            <span className="eyebrow">REQUEST MESSAGE</span>
            <p>{editing.message || "No additional message provided."}</p>
            <small>
              {editing.fullName} · {editing.email}
            </small>
          </div>
          <Editor
            fields={[
              {
                name: "status",
                label: "Follow-up status",
                options: options([
                  "NEW",
                  "CONTACTED",
                  "QUALIFIED",
                  "DEMO_SCHEDULED",
                  ...(editing.convertedTenantId ? ["CONVERTED"] : []),
                  "CLOSED",
                ]),
              },
              {
                name: "notes",
                label: "Internal notes",
                type: "textarea",
                max: 10000,
              },
            ]}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={async (r) => {
              await api("/admin/leads/" + r.id, "PUT", {
                status: r.status,
                notes: r.notes,
                version: r.version,
              });
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
export function Activities() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const { data, error, loading, reload } = useResource<Row[]>(
    `/admin/activities?search=${encodeURIComponent(search)}&type=${encodeURIComponent(type)}`,
  );
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / AUDIT TRAIL"
        title="Every change has a story."
        description="Restaurant POS and shared platform administrative events, with timestamps, actors and safe metadata."
      />
      <section className="panel">
        <div className="table-toolbar">
          <label className="search-control">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search activities"
              placeholder="Search event, actor or metadata…"
            />
          </label>
          <select
            aria-label="Filter event type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">All events</option>
            {[
              "Client Created",
              "Client Updated",
              "Plan Assigned",
              "Subscription Changed",
              "Account Suspended",
              "Account Reactivated",
              "Owner Invitation Created",
              "Admin Login",
              "Settings Updated",
              "Demo Requested",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {error ? (
          <ResourceError error={error} retry={reload} />
        ) : loading ? (
          <Loading />
        ) : (
          <ActivityList items={data || []} />
        )}
      </section>
    </>
  );
}
export function SettingsPanel() {
  const { data, error, loading, reload } =
    useResource<Row[]>("/admin/settings");
  const [editing, setEditing] = useState<Row | null>(null);
  return (
    <>
      <PageHeader
        label="PLATFORM / CONFIGURATION"
        title="The details that keep things clear."
        description="Manage platform information and onboarding guidance."
      />
      {error ? (
        <ResourceError error={error} retry={reload} />
      ) : loading ? (
        <Loading />
      ) : (
        <div className="settings-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Platform preferences</h2>
                <p>Saved changes are recorded in the audit trail.</p>
              </div>
            </div>
            {[
              ["platform_name", "Platform name", "Texzora Cloud"],
              ["support_email", "Support email", "Not configured"],
              ["onboarding_note", "Onboarding note", "Prepared for Phase 3"],
            ].map(([key, label, fallback]) => (
              <div className="setting-row" key={key}>
                <div>
                  <strong>{label}</strong>
                  <p>
                    {data?.find((s) => s.settingKey === key)?.settingValue ||
                      fallback}
                  </p>
                </div>
                <button
                  className="text-button"
                  onClick={() =>
                    setEditing({
                      key,
                      value:
                        data?.find((s) => s.settingKey === key)?.settingValue ||
                        "",
                    })
                  }
                >
                  Edit <ArrowUpRight size={12} />
                </button>
              </div>
            ))}
          </section>
          <section className="panel infrastructure-panel">
            <ShieldCheck size={25} strokeWidth={1.2} />
            <h2>Infrastructure boundary</h2>
            <p>
              Each restaurant uses its unique slug on the shared Restaurant POS hostname.
              Access is checked against the restaurant account and subscription.
            </p>
            <code>https://restaurantpos.texzora.cloud/&lt;restaurant-slug&gt;</code>
            <div className="notice">
              Restaurant activation and sign-in use the existing product certificate.
              No per-restaurant DNS configuration is required.
            </div>
          </section>
        </div>
      )}
      {editing && (
        <Dialog title="Update setting" onClose={() => setEditing(null)}>
          <Editor
            fields={[
              {
                name: "value",
                label: String(editing.key).replaceAll("_", " "),
                type: editing.key === "support_email" ? "email" : "textarea",
              },
            ]}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={async (r) => {
              await api("/admin/settings", "PUT", {
                key: r.key,
                value: r.value,
              });
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
export function AdminUsers() {
  const { data, error, loading, reload } = useResource<Row[]>("/admin/users");
  const [editing, setEditing] = useState<Row | null>(null);
  const [mutationError, setMutationError] = useState("");
  const [busy, setBusy] = useState("");
  return (
    <>
      <PageHeader
        label="PLATFORM / ADMINISTRATORS"
        title="A trusted team. Clear access."
        description="Internal Texzora identities are separate from restaurant owners. Administrators sign in with their email or username and password."
        action={
          <button
            className="button"
            onClick={() =>
              setEditing({
                email: "",
                username: "",
                password: "",
                role: "SUPPORT",
              })
            }
          >
            <Plus size={14} /> Add administrator
          </button>
        }
      />
      <section className="panel">
        {(error || mutationError) && (
          <ResourceError error={error || mutationError} retry={reload} />
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Administrator",
                  "Username",
                  "Role",
                  "Status",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.map((a) => (
                <tr key={String(a.id)}>
                  <td>
                    <strong>{a.email}</strong>
                    <small className="block">
                      Created{" "}
                      {new Date(String(a.createdAt)).toLocaleDateString()}
                    </small>
                  </td>
                  <td>{a.username}</td>
                  <td>{a.role}</td>
                  <td>
                    <StatusBadge>
                      {a.enabled ? "Enabled" : "Disabled"}
                    </StatusBadge>
                  </td>
                  <td>
                    <button
                      className="text-button"
                      disabled={busy === a.id}
                      onClick={async () => {
                        setBusy(String(a.id));
                        setMutationError("");
                        try {
                          await api(
                            "/admin/users/" + a.id + "/status",
                            "POST",
                            { enabled: !a.enabled },
                          );
                          reload();
                        } catch (e) {
                          setMutationError((e as Error).message);
                        } finally {
                          setBusy("");
                        }
                      }}
                    >
                      {a.enabled ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading && <Loading />}
      </section>
      {editing && (
        <Dialog
          title="Add internal administrator"
          onClose={() => setEditing(null)}
        >
          <Editor
            fields={[
              { name: "email", label: "Email", type: "email" },
              { name: "username", label: "Username" },
              {
                name: "password",
                label: "Initial password (16–72 characters)",
                type: "password",
              },
              {
                name: "role",
                label: "Role",
                options: options(["SUPPORT", "SUPER_ADMIN"]),
              },
            ]}
            initial={editing}
            onClose={() => setEditing(null)}
            onSave={async (r) => {
              await api("/admin/users", "POST", r);
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
export function ClientDetails({ id }: { id: string }) {
  const { data, error, loading, reload } = useResource<{
    tenant: Row;
    subscription: Row[];
    memberships: Row[];
    activity: Row[];
  }>("/admin/clients/" + id);
  const { data: plans } = useResource<Row[]>("/admin/plans");
  const [tab, setTab] = useState("Overview");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  if (loading) return <Loading />;
  if (error) return <ResourceError error={error} retry={reload} />;
  if (!data) return null;
  const t = data.tenant;
  const sub = data.subscription[0];
  return (
    <>
      <Link className="text-button back-link" href="/clients">
        <ArrowLeft size={13} /> All restaurants
      </Link>
      <PageHeader
        label="RESTAURANT POS / CLIENT DETAILS"
        title={String(t.restaurantName)}
        description={`https://restaurantpos.texzora.cloud/${t.slug}`}
        action={<StatusBadge>{t.status}</StatusBadge>}
      />
      <div className="notice module-notice">
        Prepared for Phase 3. Sales, orders and restaurant usage data are not
        yet available.
      </div>
      <div className="tabs" role="tablist" aria-label="Client details">
        {[
          "Overview",
          "Owner & Users",
          "Subscription",
          "Activity",
          "Security",
          "Settings",
        ].map((x) => (
          <button
            role="tab"
            aria-selected={x === tab}
            onClick={() => setTab(x)}
            key={x}
          >
            {x}
          </button>
        ))}
      </div>
      <section className="panel client-detail-panel" role="tabpanel">
        {tab === "Overview" ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>Restaurant profile</h2>
                <p>Registration details and provisioning status.</p>
              </div>
              <button className="text-button" onClick={() => setEditing(true)}>
                Edit profile <ArrowUpRight size={12} />
              </button>
            </div>
            <dl className="detail-grid">
              {[
                ["Restaurant", t.restaurantName],
                ["Type", t.restaurantType],
                ["Business email", t.email],
                ["Phone", t.phone],
                ["Address", t.address],
                ["City / Country", `${t.city}, ${t.country}`],
                ["Tenant ID", t.id],
                ["Provisioning", t.provisioningStatus],
                ["Registered", new Date(String(t.createdAt)).toLocaleString()],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : tab === "Owner & Users" ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>Restaurant identities</h2>
                <p>Owner membership prepared during onboarding.</p>
              </div>
            </div>
            <div className="record-list">
              {data.memberships.map((m) => (
                <div key={String(m.id)}>
                  <span className="restaurant-avatar">
                    {String(m.name).slice(0, 1)}
                  </span>
                  <div>
                    <strong>{m.name}</strong>
                    <small>
                      {m.email} · {m.username}
                    </small>
                  </div>
                  <StatusBadge>{m.status}</StatusBadge>
                  <small>{m.role}</small>
                </div>
              ))}
            </div>
            <div className="notice detail-notice">
              Additional restaurant staff accounts and operational roles will be
              managed in Phase 3.
            </div>
          </>
        ) : tab === "Subscription" ? (
          sub ? (
            <>
              <div className="panel-heading">
                <div>
                  <h2>
                    {planLabel(plans?.find((p) => p.id === sub.planId))}
                  </h2>
                  <p>
                    {sub.billingCycle} · {sub.startDate} to {sub.endDate}
                  </p>
                </div>
                <StatusBadge>{sub.status}</StatusBadge>
              </div>
              <dl className="detail-grid">
                <div>
                  <dt>Contracted amount</dt>
                  <dd>
                    {sub.agreedPrice == null
                      ? "Not specified"
                      : `LKR ${Number(sub.agreedPrice).toLocaleString()}`}
                  </dd>
                </div>
                <div>
                  <dt>Trial</dt>
                  <dd>{sub.trialDays} days</dd>
                </div>
                <div>
                  <dt>Feature allowances</dt>
                  <dd>{sub.featureAllowances || "Plan defaults"}</dd>
                </div>
              </dl>
              <Link
                className="button secondary detail-button"
                href="/subscriptions"
              >
                Manage subscription <ArrowUpRight size={13} />
              </Link>
            </>
          ) : (
            <EmptyState title="No subscription found." />
          )
        ) : tab === "Activity" ? (
          <ActivityList items={data.activity} />
        ) : tab === "Security" ? (
          <div className="security-panel">
            <ShieldCheck size={27} strokeWidth={1.4} />
            <h2>Owner account activation</h2>
            <p>
              Generate an expiring one-time link for the owner. Existing unused
              activation links are revoked when a replacement is created.
            </p>
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMessage("");
                try {
                  const r = await api<{ activationUrl: string; expiresAt: string }>(
                    "/admin/clients/" + id + "/invitation",
                    "POST",
                  );
                  setLink(r.activationUrl);
                } catch (e) {
                  setMessage((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Generating…" : "Generate activation link"}
              <ArrowUpRight size={13} />
            </button>
            {link && (
              <div className="invitation-box">
                <input
                  readOnly
                  value={link}
                  aria-label="Owner activation link"
                />
                <p>
                  Expires in 24 hours. Share securely with the restaurant owner.
                </p>
                <button
                  className="button secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setMessage("Link copied.");
                    } catch {
                      setMessage("Select the link and copy it manually.");
                    }
                  }}
                >
                  <Copy size={13} /> Copy link
                </button>
              </div>
            )}
            {message && <p role="status">{message}</p>}
          </div>
        ) : (
          <>
            <div className="panel-heading">
              <div>
                <h2>Account settings</h2>
                <p>
                  Administrative account state does not indicate a live POS
                  deployment.
                </p>
              </div>
            </div>
            <div className="status-actions">
              {[
                ["SUSPENDED", "Suspend account"],
                ["ACTIVE", "Reactivate account"],
                ["ARCHIVED", "Archive account"],
              ].map(([status, label]) => (
                <button
                  disabled={busy || t.status === status}
                  className="button secondary"
                  key={status}
                  onClick={async () => {
                    setBusy(true);
                    setMessage("");
                    try {
                      await api("/admin/clients/" + id + "/status", "POST", {
                        status,
                      });
                      reload();
                    } catch (e) {
                      setMessage((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {message && (
              <div className="error detail-notice" role="alert">
                {message}
              </div>
            )}
          </>
        )}
      </section>
      {editing && (
        <Dialog
          title="Edit restaurant profile"
          onClose={() => setEditing(false)}
        >
          <Editor
            fields={[
              { name: "restaurantName", label: "Restaurant name" },
              { name: "email", label: "Business email", type: "email" },
              { name: "phone", label: "Phone" },
              { name: "address", label: "Address" },
              { name: "city", label: "City" },
              { name: "country", label: "Country" },
            ]}
            initial={t}
            onClose={() => setEditing(false)}
            onSave={async (r) => {
              await api("/admin/clients/" + id, "PUT", {
                restaurantName: r.restaurantName,
                email: r.email,
                phone: r.phone,
                address: r.address,
                city: r.city,
                country: r.country,
                version: r.version,
              });
              reload();
            }}
          />
        </Dialog>
      )}
    </>
  );
}
