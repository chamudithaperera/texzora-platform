export type Period = "TRIAL" | "MONTHLY" | "ANNUAL";

/** Calendar arithmetic in UTC; clamp month ends exactly like Java LocalDate. */
export function subscriptionDates(start: string, period: string, trialDays: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isInteger(trialDays) || trialDays < 0 || trialDays > 90) return null;
  const date = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== start) return null;
  if (period === "TRIAL") date.setUTCDate(date.getUTCDate() + 7);
  else {
    if (period !== "MONTHLY" && period !== "ANNUAL") return null;
    date.setUTCDate(date.getUTCDate() + trialDays);
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + (period === "ANNUAL" ? 12 : 1));
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, last));
  }
  const renewalDate = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() - 1);
  return { endDate: date.toISOString().slice(0, 10), renewalDate };
}
