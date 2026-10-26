"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Copy } from "lucide-react";
import { FormField, StatusBadge } from "@texzora/ui/components";
import { api, type Row } from "@texzora/ui/api";
import { PageHeader, useResource, ResourceError } from "./admin-app";
const steps = [
  "Restaurant details",
  "Restaurant owner",
  "Subdomain",
  "Subscription",
  "Credentials",
  "Review & create",
];
export function ClientWizard({ lead }: { lead?: Row }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Record<string, string>>(() => ({
    restaurantName: String(lead?.restaurantName || ""),
    restaurantType: "Restaurant",
    email: String(lead?.email || ""),
    phone: String(lead?.phone || ""),
    address: "",
    city: String(lead?.location || ""),
    country: "Sri Lanka",
    ownerName: String(lead?.fullName || ""),
    ownerEmail: String(lead?.email || ""),
    ownerUsername: "",
    ownerPhone: String(lead?.phone || ""),
    slug: "",
    planId: "",
    billingCycle: "MONTHLY",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    trialDays: "0",
    featureAllowances: "",
    logoData: "",
  }));
  const {
    data: plans,
    error: planError,
    reload,
  } = useResource<Row[]>("/admin/plans");
  const [availability, setAvailability] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{
    tenant: Row;
    activationToken?: string;
    replayed?: boolean;
  } | null>(null);
  const [link, setLink] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [confirmed, setConfirmed] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  const update = (name: string, value: string) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (name === "slug") setAvailability("");
    setError("");
  };
  useEffect(() => {
    if (!form.slug) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setAvailability("Checking…");
      api<{ available: boolean; slug: string }>(
        "/admin/slugs/" + encodeURIComponent(form.slug),
      )
        .then((r) => {
          if (!cancelled)
            setAvailability(r.available ? "Available" : "Already reserved");
        })
        .catch((e) => {
          if (!cancelled) setAvailability(e.message);
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.slug]);
  function field(label: string, name: string, type = "text", required = true) {
    return (
      <FormField label={label}>
        <input
          type={type}
          value={form[name] || ""}
          onChange={(e) => update(name, e.target.value)}
          required={required}
          maxLength={
            name === "phone" || name === "ownerPhone"
              ? 40
              : name === "address"
                ? 500
                : 120
          }
          {...(name === "ownerUsername"
            ? { pattern: "[a-zA-Z0-9_.-]{3,40}" }
            : {})}
        />
      </FormField>
    );
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (step < 5) {
      if (step === 2 && availability !== "Available") {
        setError("Choose an available subdomain before continuing.");
        return;
      }
      if (step === 3 && (form.endDate < form.startDate || !form.planId)) {
        setError("Choose a plan and valid subscription dates.");
        return;
      }
      setStep(step + 1);
      return;
    }
    if (!confirmed) return;
    setBusy(true);
    try {
      const r = await api<{
        tenant: Row;
        activationToken?: string;
        replayed?: boolean;
      }>(
        lead ? `/admin/leads/${lead.id}/convert` : "/admin/clients",
        "POST",
        { ...form, trialDays: Number(form.trialDays) },
        { "Idempotency-Key": key },
      );
      setReceipt(r);
      if (r.activationToken)
        setLink(`${window.location.origin}/?activate=${r.activationToken}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return (
      <>
        <PageHeader
          label="RESTAURANT POS / ONBOARDING"
          title="A workspace, prepared."
          description="Restaurant records have been saved. The client POS application is not live."
        />
        <section className="panel receipt-panel">
          <span className="receipt-check">
            <Check size={27} />
          </span>
          <h2>{receipt.tenant.restaurantName}</h2>
          <StatusBadge>Prepared for Phase 3</StatusBadge>
          <dl className="detail-grid">
            {[
              ["Tenant ID", receipt.tenant.id],
              [
                "Reserved address",
                `${receipt.tenant.slug}.restaurantpos.texzora.cloud`,
              ],
              ["Owner username", receipt.tenant.ownerUsername],
              ["Plan", plans?.find((p) => p.id === form.planId)?.name],
              ["Account status", receipt.tenant.status],
              ["Provisioning status", receipt.tenant.provisioningStatus],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {link ? (
            <div className="invitation-box">
              <h3>Owner activation link</h3>
              <p>
                Expires in 24 hours. Copy and share securely with the owner.
                This link is shown once and is not included in activity logs.
              </p>
              <input
                readOnly
                value={link}
                aria-label="One-time owner activation link"
              />
              <button
                type="button"
                className="button secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopyMessage("Link copied.");
                  } catch {
                    setCopyMessage("Select the link and copy it manually.");
                  }
                }}
              >
                <Copy size={13} /> Copy activation link
              </button>
              <span role="status">{copyMessage}</span>
            </div>
          ) : (
            <div className="notice">
              This request was already completed. Generate a fresh owner
              invitation from client details if needed.
            </div>
          )}
          <div className="form-actions">
            <Link href={"/clients/" + receipt.tenant.id} className="button">
              View restaurant <ArrowRight size={14} />
            </Link>
            <Link href="/clients" className="text-button">
              Back to clients
            </Link>
          </div>
        </section>
      </>
    );
  return (
    <>
      <PageHeader
        label="RESTAURANT POS / ONBOARDING"
        title={
          lead
            ? "Turn interest into a workspace."
            : "A new restaurant starts here."
        }
        description="Prepare a tenant, owner account, primary branch and subscription in one transaction."
      />
      <div className="wizard-layout">
        <aside className="wizard-steps">
          {steps.map((s, i) => (
            <button
              key={s}
              disabled={i > step}
              className={i === step ? "current" : i < step ? "complete" : ""}
              onClick={() => setStep(i)}
            >
              <span>
                {i < step ? (
                  <Check size={13} />
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>
              <div>
                <small>STEP 0{i + 1}</small>
                <strong>{s}</strong>
              </div>
            </button>
          ))}
          <div className="wizard-phase-note">
            <ShieldCheck size={17} />
            <p>Tenant preparation only. POS operations launch in Phase 3.</p>
          </div>
        </aside>
        <section className="panel wizard-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">STEP 0{step + 1} OF 06</span>
              <h2>{steps[step]}</h2>
            </div>
            <span className="meta">
              {Math.round(((step + 1) / 6) * 100)}% COMPLETE
            </span>
          </div>
          <form onSubmit={submit} ref={ref}>
            <div className="wizard-body">
              {step === 0 ? (
                <div className="fields">
                  {field("Restaurant name", "restaurantName")}
                  <FormField label="Restaurant type">
                    <select
                      value={form.restaurantType}
                      onChange={(e) => update("restaurantType", e.target.value)}
                    >
                      {[
                        "Restaurant",
                        "Cafe",
                        "Bakery",
                        "Cloud kitchen",
                        "Bar & grill",
                        "Other",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </FormField>
                  {field("Business email", "email", "email")}
                  {field("Phone number", "phone", "tel")}
                  <div className="full">{field("Address", "address")}</div>
                  {field("City", "city")}
                  {field("Country", "country")}
                  <div className="full">
                    <FormField label="Restaurant logo (optional · PNG, JPEG, WebP · max 200 KB)">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (
                            file.size > 200000 ||
                            !["image/png", "image/jpeg", "image/webp"].includes(
                              file.type,
                            )
                          ) {
                            setError(
                              "Choose a PNG, JPEG or WebP under 200 KB.",
                            );
                            e.target.value = "";
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () =>
                            update("logoData", String(reader.result));
                          reader.readAsDataURL(file);
                        }}
                      />
                    </FormField>
                    {form.logoData && (
                      <p className="file-note">
                        Logo selected. It will be stored with this restaurant.
                      </p>
                    )}
                  </div>
                </div>
              ) : step === 1 ? (
                <>
                  <div className="fields">
                    {field("Owner name", "ownerName")}
                    {field("Owner email", "ownerEmail", "email")}
                    {field("Owner username", "ownerUsername")}
                    {field("Owner phone", "ownerPhone", "tel", false)}
                  </div>
                  <div className="notice wizard-note">
                    Restaurant owner identities are separate from internal
                    Texzora administrator accounts.
                  </div>
                </>
              ) : step === 2 ? (
                <>
                  <FormField label="Restaurant slug">
                    <input
                      value={form.slug}
                      onChange={(e) =>
                        update("slug", e.target.value.toLowerCase().trim())
                      }
                      pattern="[a-z][a-z0-9-]{2,39}"
                      minLength={3}
                      maxLength={40}
                      required
                      placeholder="your-restaurant"
                      autoComplete="off"
                    />
                  </FormField>
                  <p
                    className={`availability ${availability === "Available" ? "available" : ""}`}
                    role="status"
                  >
                    {availability ||
                      "Use 3–40 lowercase letters, numbers and single hyphens."}
                  </p>
                  <div className="hostname-preview">
                    <span className="eyebrow">RESERVED RESTAURANT ADDRESS</span>
                    <strong>
                      {form.slug || "your-restaurant"}
                      <span>.restaurantpos.texzora.cloud</span>
                    </strong>
                    <p>
                      This reserves the address. DNS and the future POS
                      application are not deployed.
                    </p>
                  </div>
                </>
              ) : step === 3 ? (
                <>
                  {planError && (
                    <ResourceError error={planError} retry={reload} />
                  )}
                  <div className="fields">
                    <FormField label="Subscription plan">
                      <select
                        value={form.planId}
                        onChange={(e) => update("planId", e.target.value)}
                        required
                      >
                        <option value="">Choose an active plan</option>
                        {plans
                          ?.filter((p) => p.status === "ACTIVE")
                          .map((p) => (
                            <option key={String(p.id)} value={String(p.id)}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </FormField>
                    <FormField label="Billing cycle">
                      <select
                        value={form.billingCycle}
                        onChange={(e) => update("billingCycle", e.target.value)}
                      >
                        <option value="MONTHLY">Monthly</option>
                        <option value="ANNUAL">Annual</option>
                      </select>
                    </FormField>
                    {field("Start date", "startDate", "date")}
                    {field("End date", "endDate", "date")}
                    <FormField label="Trial period (days)">
                      <input
                        type="number"
                        value={form.trialDays}
                        min={0}
                        max={90}
                        required
                        onChange={(e) => update("trialDays", e.target.value)}
                      />
                    </FormField>
                    <div className="full">
                      <FormField label="Feature allowances / internal notes (optional)">
                        <textarea
                          value={form.featureAllowances}
                          maxLength={2000}
                          onChange={(e) =>
                            update("featureAllowances", e.target.value)
                          }
                        />
                      </FormField>
                    </div>
                  </div>
                  {plans && !plans.some((p) => p.status === "ACTIVE") && (
                    <div className="notice wizard-note">
                      All plans are currently drafts. Activate a plan under
                      Systems → Restaurant POS → Plans before onboarding.
                    </div>
                  )}
                </>
              ) : step === 4 ? (
                <div className="credentials-panel">
                  <span className="receipt-check">
                    <ShieldCheck size={26} />
                  </span>
                  <h3>Secure activation. No shared passwords.</h3>
                  <p>
                    An expiring one-time link lets the owner choose their own
                    password. No plaintext password is stored or logged.
                  </p>
                  <div className="notice">
                    The link appears once after successful creation and expires
                    after 24 hours. You can generate a replacement from the
                    client’s Security tab.
                  </div>
                  <p>
                    The owner account is prepared for Phase 3 and does not grant
                    access to a live POS application.
                  </p>
                </div>
              ) : (
                <>
                  <dl className="detail-grid">
                    {[
                      ["Restaurant", form.restaurantName],
                      ["Business email", form.email],
                      ["Location", `${form.city}, ${form.country}`],
                      ["Owner", `${form.ownerName} (${form.ownerUsername})`],
                      ["Owner email", form.ownerEmail],
                      [
                        "Reserved address",
                        `${form.slug}.restaurantpos.texzora.cloud`,
                      ],
                      ["Plan", plans?.find((p) => p.id === form.planId)?.name],
                      ["Billing", form.billingCycle],
                      ["Subscription", `${form.startDate} → ${form.endDate}`],
                      ["Trial", `${form.trialDays} days`],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      required
                    />{" "}
                    I confirm these details and understand that the POS is not
                    yet live.
                  </label>
                </>
              )}
              {error && (
                <div className="error wizard-note" role="alert">
                  {error}
                </div>
              )}
            </div>
            <div className="wizard-actions">
              <button
                className="button secondary"
                type="button"
                disabled={step === 0 || busy}
                onClick={() => setStep(step - 1)}
              >
                <ArrowLeft size={13} /> Back
              </button>
              <button
                className="button"
                disabled={busy || (step === 5 && !confirmed)}
              >
                {busy
                  ? "Creating restaurant…"
                  : step === 5
                    ? "Create restaurant"
                    : "Continue"}
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
