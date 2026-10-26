"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api as requestApi } from "@/lib/api";
import { useParams } from "next/navigation";
import { activationPasswordError } from "@/lib/password";

type Restaurant = { restaurantName: string; logo: string };

export default function ActivateOwner() {
  const { slug } = useParams<{ slug: string }>();
  const api = useCallback((path: string, body?: object) => requestApi(slug, path, body), [slug]);
  const token = useRef("");
  const initialized = useRef(false);
  const [restaurant, setRestaurant] = useState<Restaurant>();
  const [hasToken, setHasToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    // Keep the one-use token only in this component's memory, including in Strict Mode.
    if (!initialized.current) {
      initialized.current = true;
      token.current = new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
      window.history.replaceState(null, "", `/${slug}/activate`);
    }
    let cancelled = false;
    async function load() {
      try {
        const data = await api("context");
        if (cancelled) return;
        setRestaurant(data);
        setHasToken(Boolean(token.current));
        if (!token.current) setError("This activation link is missing its token. Reopen the complete invitation link or ask your administrator for a replacement.");
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [api, slug]);

  return <main className="login"><section className="card">
    <p className="brand">TEXZORA <span>RESTAURANT</span></p>
    {restaurant?.logo && <Image className="restaurant-logo" src={restaurant.logo} alt="Restaurant logo" width={72} height={72} unoptimized/>}
    <h1>{restaurant?.restaurantName || "Restaurant activation"}</h1>
    {loading ? <p role="status">Loading restaurant…</p> : <>
      <h2>Create your password</h2>
      <p className="muted">Use this password with the username or email assigned by your administrator to sign in to this restaurant.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {restaurant && hasToken && <form onSubmit={async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const password = String(data.get("password") || "");
        const confirmation = String(data.get("confirmation") || "");
        const validation = activationPasswordError(password, confirmation);
        if (validation) { setError(validation); return; }
        setBusy(true); setError("");
        try {
          await api("auth/activate", { token: token.current, password });
          token.current = "";
          form.reset();
          window.location.replace(`/${slug}?activated=1`);
        } catch (e) { setError((e as Error).message); setBusy(false); }
      }}>
        <div className="field"><label htmlFor="new-password">New password</label><div className="password">
          <input id="new-password" name="password" type={show ? "text" : "password"} autoComplete="new-password" required maxLength={72} aria-describedby="password-help"/>
          <button type="button" aria-pressed={show} aria-label={show ? "Hide passwords" : "Show passwords"} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
        </div></div>
        <p id="password-help" className="muted password-help">12–72 UTF-8 bytes. For English letters, numbers and symbols, this means 12–72 characters.</p>
        <label>Confirm password<input name="confirmation" type={show ? "text" : "password"} autoComplete="new-password" required maxLength={72}/></label>
        <button type="submit" disabled={busy}>{busy ? "Saving password…" : "Save password"}</button>
      </form>}
      <p className="muted"><Link href={`/${slug}`}>Back to restaurant sign-in</Link></p>
    </>}
    <footer>Powered by Texzora</footer>
  </section></main>;
}
