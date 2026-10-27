export type OrderType = "DINE_IN" | "TAKEAWAY" | "DELIVERY" | "COUNTER";
export const ORDER_TYPES: { type: OrderType; label: string; color: string }[] = [
  { type: "DINE_IN", label: "Dine-in", color: "#2563eb" },
  { type: "TAKEAWAY", label: "Takeaway", color: "#0d9488" },
  { type: "DELIVERY", label: "Delivery", color: "#f59e0b" },
  { type: "COUNTER", label: "Counter", color: "#94a3b8" },
];
export const orderTypeCode = (label: string): OrderType => label === "Dine in" ? "DINE_IN" : label === "Delivery" ? "DELIVERY" : label === "Counter" ? "COUNTER" : "TAKEAWAY";
export type SalesDashboard = {
  timeZone: string; today: string; weekStart: string;
  dailySales: { date: string; total: string; orderCount: number }[];
  orderTypes: { type: OrderType; total: string; orderCount: number }[];
  todayTotals: { total: string; orderCount: number; averageOrderValue: string };
};
export function salesPoints(days: SalesDashboard["dailySales"]) {
  const maximum = Math.max(3, ...days.map(day => Number(day.total)));
  return days.map((day, index) => ({ ...day, x: 65 + index * 115, y: 190 - Number(day.total) / maximum * 145 }));
}
export function orderTypeGradient(types: SalesDashboard["orderTypes"]) {
  const total = types.reduce((sum, type) => sum + type.orderCount, 0);
  if (!total) return "#e2e8f0";
  let start = 0;
  const stops = ORDER_TYPES.map(({ type, color }) => {
    const count = types.find(row => row.type === type)?.orderCount || 0;
    const end = start + count / total * 100;
    const stop = `${color} ${start}% ${end}%`; start = end;
    return stop;
  });
  return `conic-gradient(${stops.join(", ")})`;
}
