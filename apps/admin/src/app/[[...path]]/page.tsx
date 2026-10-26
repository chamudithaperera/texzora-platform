import { Suspense } from "react";
import { AdminApp } from "../admin-app";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading Texzora…</p>}>
      <AdminApp />
    </Suspense>
  );
}
