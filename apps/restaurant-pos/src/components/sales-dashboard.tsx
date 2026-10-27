"use client";

import { useCallback, useEffect, useState } from "react";
import { ORDER_TYPES, orderTypeGradient, salesPoints, type SalesDashboard } from "@/lib/sales-dashboard";

type Request = (path: string) => Promise<SalesDashboard>;
type State = { branch: string; data?: SalesDashboard; error?: string; updatedAt?: string };
const money = (amount: string | number) => `LKR ${Number(amount).toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;
export function useSalesDashboard(branch: string, active: boolean, request: Request) {
  const [state, setState] = useState<State>({ branch: "" });
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    if (!branch || !active) return;
    let activeEffect = true, sequence = 0;
    const load = async () => {
      const current = ++sequence;
      try {
        const data = await request(`branches/${branch}/dashboard`);
        if (activeEffect && current === sequence) setState({ branch, data, updatedAt: new Date().toLocaleTimeString("en-LK", { timeZone: "Asia/Colombo" }) });
      } catch (error) {
        if (activeEffect && current === sequence) setState(previous => ({ ...(previous.branch === branch ? previous : { branch }), error: (error as Error).message }));
      }
    };
    void load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => { activeEffect = false; clearInterval(timer); window.removeEventListener("focus", load); };
  }, [branch, active, request, revision]);
  return { ...(state.branch === branch ? state : { branch }), retry };
}

export function SalesDashboardCharts({ data, error, updatedAt, retry }: Omit<State, "branch"> & { retry: () => void }) {
  if (!data) return <section className="card section-gap" style={{ padding: 20 }} role={error ? "alert" : "status"}>
    <strong>Sales Overview & Sales by Order Type</strong>
    <p>{error ? `Sales data could not be loaded: ${error}` : "Loading saved sales for this branch…"}</p>
    {error && <button type="button" className="btn" onClick={retry}>Retry</button>}
  </section>;
  const points = salesPoints(data.dailySales.filter(day => day.date <= data.today));
  const line = points.map(point => `${point.x},${point.y}`).join(" ");
  const maximum = Math.max(3, ...data.dailySales.map(day => Number(day.total)));
  const count = data.todayTotals.orderCount;
  const weekday = (date: string) => new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-LK", { weekday: "short", timeZone: data.timeZone });
  return <>
    {error && <div className="info-strip" role="alert">Refresh failed. Showing data last updated at {updatedAt}. <button type="button" className="btn btn-sm" onClick={retry}>Retry</button></div>}
    <div className="panel-grid wide section-gap">
      <section className="card">
        <div className="card-head"><div><div className="card-title">Sales Overview</div><div className="card-sub">This week · {data.weekStart} · {data.timeZone}</div></div><span className="pill">Updated {updatedAt}</span></div>
        <svg className="chart" viewBox="0 0 790 215" role="img" aria-label="Saved daily sales for the current week">
          {[0, 1, 2, 3].map(index => <g key={index}><line className="chart-grid" x1="60" x2="770" y1={190 - index * 48.33} y2={190 - index * 48.33} /><text className="chart-label" x="2" y={194 - index * 48.33}>{Number((maximum * index / 3).toFixed(0)).toLocaleString()}</text></g>)}
          <polygon fill="#2563eb" fillOpacity="0.1" points={`65,190 ${line} ${points.at(-1)?.x ?? 65},190`} />
          <polyline fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" points={line} />
          {points.map(point => <g key={point.date}><circle cx={point.x} cy={point.y} r="4" fill="#fff" stroke="#2563eb" strokeWidth="2"><title>{point.date}: {money(point.total)} · {point.orderCount} orders</title></circle></g>)}
          {data.dailySales.map((day, index) => <text key={day.date} className="chart-label" textAnchor="middle" x={65 + index * 115} y="211">{weekday(day.date)}</text>)}
          <text className="chart-label" x="65" y="18">Sales (LKR)</text>
        </svg>
        {data.dailySales.every(day => day.orderCount === 0) && <p className="caption" style={{ padding: "0 20px 12px" }}>No recorded sales this week.</p>}
        <details style={{ padding: "0 20px 16px" }}><summary>View daily sales</summary><table><thead><tr><th>Date</th><th>Orders</th><th>Sales</th></tr></thead><tbody>{data.dailySales.map(day => <tr key={day.date}><td>{day.date}</td><td>{day.orderCount}</td><td>{money(day.total)}</td></tr>)}</tbody></table></details>
      </section>
      <section className="card">
        <div className="card-head"><div><div className="card-title">Sales by Order Type</div><div className="card-sub">Completed orders today · {data.today}</div></div></div>
        <div className="row" style={{ justifyContent: "center", gap: 20, flexWrap: "wrap" }}>
          <div className="donut" style={{ background: orderTypeGradient(data.orderTypes) }} role="img" aria-label={`${count} completed orders today by order type`}><div className="donut-center"><strong>{count}</strong><small>Total Orders</small></div></div>
          <div style={{ flex: 1, minWidth: 110 }}>{ORDER_TYPES.map(type => <div className="legend-item" key={type.type}><span><i className="dot" style={{ background: type.color }} />{type.label}</span><strong>{data.orderTypes.find(row => row.type === type.type)?.orderCount || 0} orders</strong></div>)}</div>
        </div>
        {!count && <p className="caption" style={{ padding: 20 }}>No recorded sales today.</p>}
      </section>
    </div>
  </>;
}
