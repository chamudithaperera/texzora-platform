"use client";
import Image from "next/image";
import { api as requestApi } from "@/lib/api";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Restaurant = { restaurantName: string; slug: string; logo: string };
type Member = { username: string; role: string; branches: { id: string; name: string }[] };
export default function RestaurantApp() {
  const { slug } = useParams<{ slug: string }>();
  const api = useCallback((path: string, body?: object) => requestApi(slug, path, body), [slug]);
  const [restaurant, setRestaurant] = useState<Restaurant>();
  const [member, setMember] = useState<Member>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [online, setOnline] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      setRestaurant(await api("context"));
      if (new URLSearchParams(window.location.search).get("activated") === "1") {
        setNotice("Password created. Please sign in.");
        window.history.replaceState(null, "", `/${slug}`);
      }
      try { setMember(await api("me")); } catch { setMember(undefined); }
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [api, slug]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const update = () => setOnline(navigator.onLine);
    const networkTimer = window.setTimeout(update, 0); window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.clearTimeout(timer); window.clearTimeout(networkTimer); window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, [load]);
  if (loading) return <main className="login"><p role="status">Loading restaurant…</p></main>;
  return <main className={member ? "shell" : "login"}>
    <section className="card">
      <p className="brand">TEXZORA <span>RESTAURANT</span></p>
      {restaurant?.logo && <Image className="restaurant-logo" src={restaurant.logo} alt="Restaurant logo" width={72} height={72} unoptimized/>}
      <h1>{restaurant?.restaurantName || "Restaurant access"}</h1>
      <p className="muted">{member ? `Welcome, ${member.username}` : "Restaurant Management System"}</p>
      {!online && <p role="status">You are offline. Sign-in requires a connection.</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!restaurant ? <button onClick={() => void load()}>Retry connection</button> : member ? <>
        <div className="toolbar"><label>Branch<select aria-label="Active branch">{member.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label><span>{online ? "Online" : "Offline"}</span></div>
        <h2>Your restaurant workspace</h2>
        <p>Owner access is active. Restaurant setup and operational modules are pending implementation.</p>
        <p className="muted">Your subscription and restaurant membership are verified by the platform.</p>
        <button disabled={busy} onClick={async () => { setBusy(true); try { await api("auth/logout", {}); setMember(undefined); } catch(e) { setError((e as Error).message); } finally {setBusy(false);} }}>Sign out</button>
      </> : <form onSubmit={async e => {
        e.preventDefault(); const fields = new FormData(e.currentTarget); setBusy(true); setError("");
        try { await api("auth/login", { identity: fields.get("identity"), password: fields.get("password") }); setMember(await api("me")); }
        catch(e) { setError((e as Error).message); } finally { setBusy(false); }
      }}>
        <label>Username or email<input name="identity" autoComplete="username" required maxLength={254}/></label>
        <div className="field"><label htmlFor="login-password">Password</label><div className="password"><input id="login-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required maxLength={72}/><button type="button" aria-pressed={show} onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></div></div>
        <button disabled={busy || !online} type="submit">{busy ? "Signing in…" : "Sign in"}</button>
        <p className="muted">Use the account activated through your Texzora invitation. Contact your platform administrator if you need help accessing your account.</p>
      </form>}
      <footer>Powered by Texzora</footer>
    </section>
  </main>;
}
