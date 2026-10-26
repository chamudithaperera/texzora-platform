"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X, Check } from "lucide-react";
import { TexzoraLogo, FormField } from "@texzora/ui/components";
import { api, type Row } from "@texzora/ui/api";
export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <TexzoraLogo src="/_marketing/brand/texzora-cloud-wordmark.png" />
        <button
          className="menu-toggle"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? "open" : ""} aria-label="Main navigation">
          {[
            "Home",
            "Features",
            "How It Works",
            "Pricing",
            "FAQ",
            "Contact",
          ].map((x, i) => (
            <a
              key={x}
              onClick={() => setOpen(false)}
              href={
                [
                  "#home",
                  "#features",
                  "#how-it-works",
                  "#pricing",
                  "#faq",
                  "#contact",
                ][i]
              }
            >
              {x}
            </a>
          ))}
          <a
            className="header-explore"
            href="#features"
            onClick={() => setOpen(false)}
          >
            Explore Features <ArrowUpRight size={13} />
          </a>
          <a className="button" href="#contact" onClick={() => setOpen(false)}>
            Request a Demo <ArrowUpRight size={14} />
          </a>
        </nav>
      </div>
    </header>
  );
}
export function Pricing() {
  const [plans, setPlans] = useState<Row[]>([]);
  const [state, setState] = useState("loading");
  const [annual, setAnnual] = useState(false);
  useEffect(() => {
    api<Row[]>("/public/plans")
      .then((x) => {
        setPlans(x);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);
  return (
    <>
      <div className="pricing-toolbar">
        <p>Public pricing is shown only after publication.</p>
        <div className="billing-toggle">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>
            Monthly
          </button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>
            Annually
          </button>
        </div>
      </div>
      {state === "loading" ? (
        <p role="status">Loading published plans…</p>
      ) : state === "error" ? (
        <div className="notice">
          Published plans are temporarily unavailable. Request a demo to discuss
          your requirements.
        </div>
      ) : plans.length === 0 ? (
        <div className="pricing-grid">
          {["Starter", "Professional", "Business", "Enterprise"].map(
            (name, i) => (
              <article className="pricing-card" key={name}>
                <span className="eyebrow">
                  0{i + 1} / {i === 3 ? "TAILORED" : "PLANNED TIER"}
                </span>
                <h3>{name}</h3>
                <p>
                  {
                    [
                      "A focused starting point for a single restaurant.",
                      "Room for a growing team and busier service.",
                      "Designed for operations across multiple branches.",
                      "A tailored conversation for complex requirements.",
                    ][i]
                  }
                </p>
                <div className="price-pending">
                  Let’s find your fit.
                  <small>Pricing awaiting publication</small>
                </div>
                <a
                  className={`button ${i === 1 ? "" : "secondary"}`}
                  href="#contact"
                >
                  Discuss this plan <ArrowUpRight size={14} />
                </a>
              </article>
            ),
          )}
        </div>
      ) : (
        <div className="pricing-grid">
          {plans.map((p) => (
            <article className="pricing-card" key={String(p.id)}>
              <span className="eyebrow">PUBLISHED PLAN</span>
              <h3>{p.name}</h3>
              <div className="plan-price">
                {(annual ? p.annualPrice : p.monthlyPrice) != null
                  ? `LKR ${Number(annual ? p.annualPrice : p.monthlyPrice).toLocaleString()}`
                  : "Contact sales"}
                <small>{annual ? "per year" : "per month"}</small>
              </div>
              <ul>
                {String(p.features || "")
                  .split("\n")
                  .filter(Boolean)
                  .map((x) => (
                    <li key={x}>
                      <Check size={13} />
                      {x}
                    </li>
                  ))}
                <li>
                  {p.branchLimit} branches · {p.userLimit} users ·{" "}
                  {p.terminalLimit} terminals
                </li>
              </ul>
              <a className="button" href="#contact">
                Request a Demo <ArrowUpRight size={14} />
              </a>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function DemoForm() {
  const [startedAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const result = await api<{ message: string }>("/public/leads", "POST", {
        ...Object.fromEntries(f),
        branches: Number(f.get("branches")),
        startedAt,
      });
      setSuccess(result.message);
      ref.current?.reset();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to submit. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return success ? (
    <div className="success-panel" role="status">
      <Check size={30} />
      <h3>We have your request.</h3>
      <p>{success}</p>
      <button className="button secondary" onClick={() => setSuccess("")}>
        Send another request
      </button>
    </div>
  ) : (
    <form className="demo-form" onSubmit={submit} ref={ref}>
      <div className="fields">
        {[
          ["Full name", "fullName", "text"],
          ["Restaurant name", "restaurantName", "text"],
          ["Email", "email", "email"],
          ["Phone number", "phone", "tel"],
          ["Restaurant location", "location", "text"],
        ].map(([label, name, type]) => (
          <FormField key={name} label={label}>
            <input
              name={name}
              type={type}
              maxLength={name === "phone" ? 40 : 120}
              required
              autoComplete={
                name === "fullName"
                  ? "name"
                  : name === "email"
                    ? "email"
                    : name === "phone"
                      ? "tel"
                      : "off"
              }
            />
          </FormField>
        ))}
        <FormField label="Number of branches">
          <input
            type="number"
            name="branches"
            min="1"
            max="10000"
            defaultValue="1"
            required
          />
        </FormField>
        <div className="full">
          <FormField label="Interested plan">
            <select name="interestedPlan">
              <option value="">Help me choose</option>
              {["Starter", "Professional", "Business", "Enterprise"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </FormField>
        </div>
        <div className="full">
          <FormField label="Anything else we should know? (optional)">
            <textarea name="message" maxLength={4000} />
          </FormField>
        </div>
      </div>
      <label className="honeypot" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <small>
          Used only to respond to your request.{" "}
          <a href="https://texzora.cloud/privacy">Privacy policy ↗</a>
        </small>
        <button disabled={busy} className="button">
          {busy ? "Saving request…" : "Request a Demo"}{" "}
          <ArrowUpRight size={15} />
        </button>
      </div>
    </form>
  );
}
