"use client";
import Image from "next/image";
import { api, ApiError } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
export default function Login() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [restaurant, setRestaurant] = useState<{
    restaurantName: string;
    logo: string;
  }>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [show, setShow] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const context = await api(slug, "context");
        if (cancelled) return;
        setRestaurant(context);
        try {
          await api(slug, "me");
          if (!cancelled) router.replace(`/${slug}/pos`);
          return;
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 401) throw e;
        }
        if (
          !cancelled &&
          new URLSearchParams(location.search).get("activated") === "1"
        ) {
          setNotice("Password created. Please sign in.");
          history.replaceState(null, "", `/${slug}`);
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, router]);
  if (loading)
    return (
      <main className="login">
        <p role="status">Opening your restaurant…</p>
      </main>
    );
  return (
    <main className="login">
      <section className="card">
        <p className="brand">
          TEXZORA <span>RESTAURANT</span>
        </p>
        {restaurant?.logo && (
          <Image
            className="restaurant-logo"
            src={restaurant.logo}
            alt="Restaurant logo"
            width={72}
            height={72}
            unoptimized
          />
        )}
        <h1>{restaurant?.restaurantName || "Restaurant access"}</h1>
        <p className="muted">Sign in to your POS</p>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {restaurant && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                await api(slug, "auth/login", {
                  identity: fields.get("identity"),
                  password: fields.get("password"),
                });
                await api(slug, "me");
                setNotice("");
                router.replace(`/${slug}/pos`);
              } catch (e) {
                setError((e as Error).message);
                setBusy(false);
              }
            }}
          >
            <label>
              Username or email
              <input
                name="identity"
                autoComplete="username"
                required
                maxLength={254}
              />
            </label>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="password">
                <input
                  id="login-password"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  maxLength={72}
                />
                <button
                  type="button"
                  aria-pressed={show}
                  onClick={() => setShow(!show)}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <button disabled={busy} type="submit">
              {busy ? "Opening POS…" : "Sign in"}
            </button>
            <p className="muted">
              Use your assigned username or email and the password you created.
            </p>
          </form>
        )}
        <footer>Powered by Texzora</footer>
      </section>
    </main>
  );
}
