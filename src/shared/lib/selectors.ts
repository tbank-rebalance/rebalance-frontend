import type { Budget, Filters, Goal, Transaction } from "../api/types.ts";

export const matches = (t: Transaction, filters: Filters) =>
  (!filters.from || t.date >= filters.from) &&
  (!filters.to || t.date <= filters.to) &&
  (filters.type === "ALL" || t.type === filters.type) &&
  (!filters.categoryId || t.categoryId === filters.categoryId);

/** Возвраты уменьшают расходы, переводы между счетами не являются расходом. */
export function spending(
  transactions: Transaction[],
  month: string,
  categoryId?: string,
): number {
  return transactions
    .filter(
      (t) =>
        t.date.startsWith(month) &&
        (!categoryId || t.categoryId === categoryId),
    )
    .reduce(
      (sum, t) =>
        sum +
        (t.type === "PURCHASE"
          ? t.amount
          : t.type === "REFUND"
            ? -t.amount
            : 0),
      0,
    );
}
export function categoriesFor(
  budget: Budget | undefined,
  transactions: Transaction[],
) {
  return (budget?.categories ?? []).map((c) => ({
    ...c,
    spent: spending(transactions, budget!.month, c.id),
  }));
}
export function goalProgress(
  goal: Goal,
  today = new Date().toLocaleDateString("sv-SE"),
) {
  const remaining = Math.max(0, goal.target - goal.current);
  const percent = Math.min(
    100,
    goal.target ? Math.floor((goal.current / goal.target) * 100) : 0,
  );
  if (!remaining)
    return { remaining, percent, monthly: 0, status: "COMPLETED" as const };
  if (goal.deadline <= today)
    return { remaining, percent, monthly: null, status: "EXPIRED" as const };
  const [year, month, day] = today.split("-").map(Number);
  const [endYear, endMonth, endDay] = goal.deadline.split("-").map(Number);
  let months = (endYear - year) * 12 + endMonth - month;
  if (endDay > day) months++;
  return {
    remaining,
    percent,
    monthly: Math.ceil(remaining / Math.max(1, months)),
    status: "ACTIVE" as const,
  };
}
export function dailySeries(transactions: Transaction[], filters: Filters) {
  const byDay = new Map<string, { income: number; expense: number }>();
  transactions
    .filter((t) => matches(t, filters) && t.type !== "TRANSFER")
    .forEach((t) => {
      const item = byDay.get(t.date) ?? { income: 0, expense: 0 };
      if (t.type === "TOP_UP" || t.type === "REFUND") item.income += t.amount;
      if (t.type === "PURCHASE") item.expense += t.amount;
      byDay.set(t.date, item);
    });
  let change = 0;
  return [...byDay]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, item]) => ({
      date,
      ...item,
      change: (change += item.income - item.expense),
    }));
}
