export type TransactionType = "PURCHASE" | "REFUND" | "TOP_UP" | "TRANSFER";
export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string;
};
export type Category = {
  id: string;
  name: string;
  limit: number;
  color?: string;
};
export type Budget = { month: string; total: number; categories: Category[] };
export type Transaction = {
  id: string;
  date: string;
  description: string;
  type: TransactionType;
  categoryId: string | null;
  amount: number;
};
export type Goal = {
  id: string;
  title: string;
  target: number;
  current: number;
  deadline: string;
};
export type Contribution = { key: string; goalId: string; amount: number };
export type Account = User & {
  demoPassword: string;
  budgets: Budget[];
  transactions: Transaction[];
  goals: Goal[];
  contributions: Contribution[];
};
export type Store = {
  version: 1;
  accounts: Account[];
  session: string | null;
  importedMonths: string[];
};
export type Filters = {
  from: string;
  to: string;
  type: TransactionType | "ALL";
  categoryId: string;
};
export type DemoState = {
  user: User;
  budgets: Budget[];
  transactions: Transaction[];
  goals: Goal[];
};
