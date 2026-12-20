import { transaction, current, view } from "./storage.ts";
import { seed } from "./seed.ts";
import type { Account, Category, Goal, User } from "./types.ts";
export type {
  Budget,
  Category,
  DemoState,
  Filters,
  Goal,
  Transaction,
  TransactionType,
  User,
} from "./types.ts";

const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 1000));
const id = () => crypto.randomUUID();
const validAmount = (n: number) =>
  Number.isSafeInteger(n) && n > 0 && n <= 999999999999;
const notify = () => {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("rebalance-demo");
    channel.postMessage("changed");
    channel.close();
  }
};
const mutate = async <T>(
  fn: Parameters<typeof transaction<T>>[0],
): Promise<T> => {
  await delay();
  const result = await transaction(fn);
  notify();
  return result;
};
const budgetFor = (a: Account, month: string) => {
  const b = a.budgets.find((x) => x.month === month);
  if (!b) throw new Error("Бюджет не найден");
  return b;
};

export const api = {
  state: async () => {
    await delay();
    return transaction((s) => (s.session ? view(current(s)) : null));
  },
  login: (email: string, password: string) =>
    mutate((s) => {
      const a = s.accounts.find(
        (x) =>
          x.email.toLowerCase() === email.toLowerCase().trim() &&
          x.demoPassword === password,
      );
      if (!a) throw new Error("Неверная демо-почта или пароль");
      s.session = a.id;
      return view(a);
    }),
  register: (
    input: Pick<User, "email" | "firstName" | "lastName"> & {
      password: string;
    },
  ) =>
    mutate((s) => {
      if (
        !input.firstName.trim() ||
        !input.lastName.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ||
        input.password.length < 8 ||
        input.password.length > 64 ||
        !/[A-Za-zА-Яа-я]/.test(input.password) ||
        !/\d/.test(input.password)
      )
        throw new Error(
          "Проверьте имя, почту и пароль (8–64 символа, буква и цифра)",
        );
      if (
        s.accounts.some(
          (a) => a.email.toLowerCase() === input.email.toLowerCase().trim(),
        )
      )
        throw new Error("Эта почта уже занята");
      const a: Account = {
        id: id(),
        email: input.email.trim(),
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        demoPassword: input.password,
        avatarUrl: "",
        budgets: [],
        transactions: [],
        goals: [],
        contributions: [],
      };
      s.accounts.push(a);
      s.session = a.id;
      return view(a);
    }),
  logout: () =>
    mutate((s) => {
      s.session = null;
    }),
  reset: () =>
    mutate((s) => {
      Object.assign(s, seed());
    }),
  profile: (input: Pick<User, "firstName" | "lastName" | "avatarUrl">) =>
    mutate((s) => {
      const a = current(s);
      if (
        !input.firstName.trim() ||
        !input.lastName.trim() ||
        input.firstName.length > 100 ||
        input.lastName.length > 100
      )
        throw new Error("Укажите имя и фамилию до 100 символов");
      if (input.avatarUrl) {
        try {
          const u = new URL(input.avatarUrl);
          if (
            !["http:", "https:"].includes(u.protocol) ||
            input.avatarUrl.length > 500
          )
            throw new Error();
        } catch {
          throw new Error("Укажите корректную ссылку HTTP или HTTPS");
        }
      }
      Object.assign(a, input);
      return view(a);
    }),
  saveBudget: (month: string, total: number) =>
    mutate((s) => {
      const a = current(s);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !validAmount(total))
        throw new Error("Укажите месяц и положительную сумму");
      const b = a.budgets.find((x) => x.month === month);
      if (b) {
        if (b.categories.reduce((sum, c) => sum + c.limit, 0) > total)
          throw new Error("Сумма бюджета меньше лимитов категорий");
        b.total = total;
      } else a.budgets.push({ month, total, categories: [] });
      return view(a);
    }),
  saveCategory: (month: string, category: Category) =>
    mutate((s) => {
      const a = current(s),
        b = budgetFor(a, month);
      if (
        !category.name.trim() ||
        category.name.length > 100 ||
        !Number.isSafeInteger(category.limit) ||
        category.limit < 0
      )
        throw new Error("Проверьте название и лимит");
      if (
        b.categories.some(
          (x) =>
            x.id !== category.id &&
            x.name.toLowerCase() === category.name.trim().toLowerCase(),
        )
      )
        throw new Error("Категория с таким названием уже есть");
      if (
        b.categories
          .filter((x) => x.id !== category.id)
          .reduce((sum, x) => sum + x.limit, category.limit) > b.total
      )
        throw new Error("Сумма лимитов превышает бюджет");
      const index = b.categories.findIndex((x) => x.id === category.id);
      if (index < 0)
        b.categories.push({
          ...category,
          id: id(),
          color:
            category.color ??
            ["#2a78d6", "#eb6834", "#1baf7a", "#eda100"].find(
              (color) => !b.categories.some((item) => item.color === color),
            ) ??
            "#777777",
          name: category.name.trim(),
        });
      else b.categories[index] = { ...category, name: category.name.trim() };
      return view(a);
    }),
  deleteCategory: (month: string, categoryId: string) =>
    mutate((s) => {
      const a = current(s),
        b = budgetFor(a, month);
      b.categories = b.categories.filter((x) => x.id !== categoryId);
      a.transactions.forEach((t) => {
        if (t.date.startsWith(month) && t.categoryId === categoryId)
          t.categoryId = null;
      });
      return view(a);
    }),
  categoryTransaction: (transactionId: string, categoryId: string) =>
    mutate((s) => {
      const a = current(s),
        t = a.transactions.find((x) => x.id === transactionId);
      if (!t) throw new Error("Операция не найдена");
      if (
        categoryId &&
        !budgetFor(a, t.date.slice(0, 7)).categories.some(
          (c) => c.id === categoryId,
        )
      )
        throw new Error("Категория недоступна");
      t.categoryId = categoryId || null;
      return view(a);
    }),
  importDemo: (month: string) =>
    mutate((s) => {
      const a = current(s);
      if (s.importedMonths.includes(`${a.id}:${month}`))
        return { state: view(a), imported: 0 };
      s.importedMonths.push(`${a.id}:${month}`);
      a.transactions.push({
        id: id(),
        date: `${month}-01`,
        description: "Демо-импорт: покупка",
        type: "PURCHASE",
        categoryId: null,
        amount: 125000,
      });
      return { state: view(a), imported: 1 };
    }),
  saveGoal: (goal: Goal) =>
    mutate((s) => {
      const a = current(s);
      if (
        !goal.title.trim() ||
        goal.title.length > 150 ||
        !validAmount(goal.target) ||
        !goal.deadline ||
        goal.deadline < new Date().toLocaleDateString("sv-SE")
      )
        throw new Error("Проверьте название, сумму и срок цели");
      const index = a.goals.findIndex((x) => x.id === goal.id);
      if (index < 0) a.goals.push({ ...goal, id: id(), current: 0 });
      else
        a.goals[index] = {
          ...a.goals[index],
          title: goal.title,
          target: goal.target,
          deadline: goal.deadline,
        };
      return view(a);
    }),
  deleteGoal: (goalId: string) =>
    mutate((s) => {
      const a = current(s);
      a.goals = a.goals.filter((x) => x.id !== goalId);
      return view(a);
    }),
  contribute: (goalId: string, amount: number, key: string) =>
    mutate((s) => {
      const a = current(s),
        g = a.goals.find((x) => x.id === goalId);
      if (!g) throw new Error("Цель не найдена");
      if (!key || !validAmount(amount))
        throw new Error("Введите положительную сумму");
      const previous = a.contributions.find((x) => x.key === key);
      if (previous) {
        if (previous.goalId !== goalId || previous.amount !== amount)
          throw new Error("Ключ пополнения уже использован");
        return view(a);
      }
      if (!validAmount(g.current + amount))
        throw new Error("Превышена допустимая сумма накоплений");
      a.contributions.push({ key, goalId, amount });
      g.current += amount;
      return view(a);
    }),
};
