import { FormField } from "@texzora/ui/components";
import type { Row } from "@texzora/ui/api";
import { subscriptionDates } from "./subscription-dates";

export function planLabel(plan?: Row) {
  if (!plan) return "—";
  return `${plan.name}${plan.billingPeriod === "TRIAL" ? " · 7 days" : plan.billingPeriod === "MONTHLY" ? " · Monthly" : plan.billingPeriod === "ANNUAL" ? " · Yearly" : " · Custom"}`;
}
export function SubscriptionTerms({ plans, value, onChange }: {
  plans: Row[]; value: Row; onChange: (changes: Record<string, string>) => void;
}) {
  const selected = plans.find(p => p.id === value.planId);
  const trial = selected?.billingPeriod === "TRIAL";
  const period = String(selected?.billingPeriod || "");
  const dates = subscriptionDates(String(value.startDate || ""), period, trial ? 7 : Number(value.trialDays || 0));
  function change(changes: Record<string, string>) {
    const next = { ...value, ...changes };
    const plan = plans.find(p => p.id === next.planId);
    const days = plan?.billingPeriod === "TRIAL" ? 7 : Number(next.trialDays || 0);
    const computed = subscriptionDates(String(next.startDate || ""), String(plan?.billingPeriod || ""), days);
    onChange({ ...changes, trialDays: String(days),
      ...(plan?.billingPeriod ? { billingCycle: plan.billingPeriod === "ANNUAL" ? "ANNUAL" : "MONTHLY" } : {}),
      ...(computed ? { endDate: computed.endDate } : {}),
    });
  }
  return <>
    <FormField label="Subscription plan"><select required value={String(value.planId || "")} onChange={e => change({ planId: e.target.value, trialDays: "0" })}>
      <option value="">Choose a plan</option>
      {[["TRIAL", "Free trial"], ["MONTHLY", "Monthly plans"], ["ANNUAL", "Yearly plans"], ["", "Existing / custom plans"]].map(([period, label]) => {
        const items = plans.filter(p => (p.status === "ACTIVE" || p.id === value.planId) && String(p.billingPeriod || "") === period);
        return items.length ? <optgroup key={label} label={label}>{items.map(p => <option key={String(p.id)} value={String(p.id)}>{planLabel(p)}</option>)}</optgroup> : null;
      })}
    </select></FormField>
    <FormField label="Start date"><input required type="date" value={String(value.startDate || "")} onChange={e => change({ startDate: e.target.value })}/></FormField>
    <FormField label={trial ? "Free trial (fixed)" : "Trial days before paid term"}><input required type="number" min={0} max={90} readOnly={trial} value={trial ? 7 : String(value.trialDays || "0")} onChange={e => change({ trialDays: e.target.value })}/></FormField>
    {period ? <>
      <FormField label="Valid through"><input type="date" readOnly value={dates?.endDate || ""}/></FormField>
      <FormField label={trial ? "Expires on" : "Renewal date"}><input type="date" readOnly value={dates?.renewalDate || ""}/></FormField>
      <p className="muted full">{trial ? "Seven days from the start date. Update the subscription to a paid plan when the trial ends." : "Renewal is the start date plus trial days, then one calendar month or year. Dates are calculated automatically."}</p>
    </> : selected ? <>
      <FormField label="Custom billing cycle"><select value={String(value.billingCycle || "MONTHLY")} onChange={e => change({ billingCycle: e.target.value })}><option value="MONTHLY">Monthly</option><option value="ANNUAL">Yearly</option></select></FormField>
      <FormField label="Custom end date"><input type="date" required value={String(value.endDate || "")} onChange={e => change({ endDate: e.target.value })}/></FormField>
    </> : null}
  </>;
}
