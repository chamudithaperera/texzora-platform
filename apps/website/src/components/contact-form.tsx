"use client";
import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Info, LoaderCircle } from "lucide-react";
import { contactSchema, products, setupMessage } from "@/lib/contact";
export function ContactForm({ configured }: { configured: boolean }) {
  const [status, setStatus] = useState<
    "idle" | "loading" | "error" | "success"
  >("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>(
    {},
  );
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(parsed.error.flatten().fieldErrors);
      setStatus("error");
      setMessage("Please check the highlighted fields.");
      const firstField = parsed.error.issues[0]?.path[0];
      if (typeof firstField === "string") {
        const control = form.elements.namedItem(firstField);
        if (control instanceof HTMLElement) control.focus();
      }
      return;
    }
    setErrors({});
    if (!configured) {
      setStatus("error");
      setMessage(setupMessage);
      return;
    }
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok) {
        setStatus("error");
        setMessage(result.error || "Your request could not be sent.");
        setErrors(result.fields || {});
        return;
      }
      setStatus("success");
      setMessage(result.message);
      form.reset();
    } catch {
      setStatus("error");
      setMessage(
        "We couldn’t confirm your request was sent. Please try again later.",
      );
    }
  }
  const errorProps = (field: string) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });
  const fieldError = (field: string) =>
    errors[field] && (
      <span className="field-error" id={`${field}-error`}>
        {errors[field]?.[0]}
      </span>
    );
  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      <div className="form-heading">
        <h3>Tell us what’s next.</h3>
        <span>Let’s start a conversation.</span>
      </div>
      {!configured && (
        <div className="setup-notice">
          <Info size={17} />
          <p>
            Demo booking opens soon. You can explore this form, but requests
            cannot be sent yet.
          </p>
        </div>
      )}
      <div className="form-grid">
        <label>
          Full name <span>*</span>
          <input
            name="name"
            autoComplete="name"
            placeholder="Alex James"
            required
            maxLength={100}
            {...errorProps("name")}
          />
          {fieldError("name")}
        </label>
        <label>
          Work email <span>*</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alex@company.com"
            required
            maxLength={254}
            {...errorProps("email")}
          />
          {fieldError("email")}
        </label>
        <label>
          Company <span>*</span>
          <input
            name="company"
            autoComplete="organization"
            placeholder="Your business name"
            required
            maxLength={150}
            {...errorProps("company")}
          />
          {fieldError("company")}
        </label>
        <label>
          Phone <span className="optional">(optional)</span>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+94 77 000 0000"
            maxLength={30}
            {...errorProps("phone")}
          />
          {fieldError("phone")}
        </label>
        <label className="full-field">
          Interested product <span>*</span>
          <select name="product" required {...errorProps("product")}>
            {products.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          {fieldError("product")}
        </label>
        <label className="full-field">
          How can we help? <span>*</span>
          <textarea
            name="message"
            placeholder="Tell us a little about your business and what you have in mind…"
            required
            minLength={10}
            maxLength={3000}
            rows={3}
            {...errorProps("message")}
          />
          {fieldError("message")}
        </label>
      </div>
      <div className="honeypot" aria-hidden="true">
        <label>
          Leave this field empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <button
        className="button form-submit"
        disabled={status === "loading"}
        type="submit"
      >
        {status === "loading" ? (
          <>
            <LoaderCircle className="spin" size={17} />
            Sending request…
          </>
        ) : (
          <>
            Request a Demo <ArrowUpRight size={17} />
          </>
        )}
      </button>
      <p className="privacy-note">
        We’ll use your details to respond to this enquiry. Read our{" "}
        <a href="/privacy">draft privacy notice</a>.
      </p>
      <div aria-live="polite" aria-atomic="true">
        {message && (
          <div
            className={`form-message ${status}`}
            role={status === "error" ? "alert" : "status"}
          >
            {status === "success" && <CheckCircle2 size={19} />}
            <span>{message}</span>
          </div>
        )}
      </div>
    </form>
  );
}
