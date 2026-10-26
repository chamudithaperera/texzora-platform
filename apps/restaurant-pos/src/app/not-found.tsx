/* Cross-zone links require a full navigation to the marketing app. */
/* eslint-disable @next/next/no-html-link-for-pages */
export default function NotFound() {
  return <main className="login"><section className="card"><p className="brand">TEXZORA RESTAURANT</p><h1>Restaurant not found</h1><p>Check your restaurant URL or ask your administrator for the correct link.</p><a href="/">Restaurant POS home</a></section></main>;
}
