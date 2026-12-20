"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  CircleUserRound,
  Crosshair,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import type { DateRange } from "react-day-picker";
import { ru } from "react-day-picker/locale";
import { Dialog, Popover as PopoverPrimitive, Toast } from "radix-ui";
import { Calendar } from "@/shared/ui/calendar";
import { Popover, PopoverTrigger, PopoverContent } from "@/shared/ui/popover";
import { Button } from "@/shared/ui/button";
import { Input as TextInput } from "@/shared/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/shared/ui/pagination";
import { Skeleton } from "@/shared/ui/skeleton";
import { formatDate, formatMonth } from "@/shared/lib/date";
import {
  api,
  type Budget,
  type Category,
  type DemoState,
  type Filters,
  type Goal,
  type Transaction,
} from "@/shared/api";
import { formatMoney, parseMoney } from "@/shared/lib/money";
import {
  categoriesFor,
  dailySeries,
  goalProgress,
  matches,
  spending,
} from "@/shared/lib/selectors";

type Page = "overview" | "budget" | "transactions" | "goals" | "profile";
type Theme = "light" | "dark" | "system";
const nav: { id: Page; name: string; icon: typeof Wallet }[] = [
  { id: "overview", name: "Обзор", icon: LayoutGrid },
  { id: "budget", name: "Бюджет", icon: Wallet },
  { id: "transactions", name: "Операции", icon: ArrowLeftRight },
  { id: "goals", name: "Цели", icon: Crosshair },
  { id: "profile", name: "Профиль", icon: CircleUserRound },
];
const monthNow = () => new Date().toLocaleDateString("sv-SE").slice(0, 7);
const dateNow = () => new Date().toLocaleDateString("sv-SE");
const freshFilters = (): Filters => ({
  from: `${new Date().getFullYear()}-01-01`,
  to: `${new Date().getFullYear()}-12-31`,
  type: "ALL",
  categoryId: "",
});
const defaultTheme = (): Theme => "system";
const Input = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
);

export function Dashboard() {
  const [data, setData] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<Page>("overview");
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [themeReady, setThemeReady] = useState(false);
  const [month, setMonth] = useState(monthNow);
  const [filters, setFilters] = useState<Filters>(freshFilters);
  const [draft, setDraft] = useState(filters);
  const [drawer, setDrawer] = useState(false);
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState<
    | "budget"
    | "category"
    | "goal"
    | "contribute"
    | "import"
    | "transaction"
    | null
  >(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [pendingKey, setPendingKey] = useState("");
  const [pageNumber, setPageNumber] = useState(0);
  const [dayIndex, setDayIndex] = useState(0);
  const [auth, setAuth] = useState<"login" | "register">("login");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "demo@example.com",
    password: "demo1234",
    avatarUrl: "",
    amount: "",
    name: "",
    deadline: "",
  });

  const refresh = useCallback(async () => {
    try {
      setData(await api.state());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка хранилища");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
      try {
        const saved = localStorage.getItem("rebalance-theme");
        if (saved === "light" || saved === "dark" || saved === "system")
          setTheme(saved);
      } catch {
        // Браузер может запретить доступ к localStorage.
      }
      setThemeReady(true);
    }, 0);
    const c =
      typeof BroadcastChannel === "undefined"
        ? null
        : new BroadcastChannel("rebalance-demo");
    if (c) c.onmessage = () => void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      c?.close();
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  useEffect(() => {
    if (!themeReady) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    };
    apply();
    try {
      localStorage.setItem("rebalance-theme", theme);
    } catch {
      /* Системная тема остаётся доступной без сохранения. */
    }
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, themeReady]);
  const run = async (action: () => Promise<unknown>, message?: string) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    try {
      const result = await action();
      if (
        result &&
        typeof result === "object" &&
        "user" in result &&
        "budgets" in result
      )
        setData(result as DemoState);
      else if (result && typeof result === "object" && "state" in result)
        setData((result as { state: DemoState }).state);
      else setData(null);
      setError("");
      setNotice(
        result && typeof result === "object" && "imported" in result
          ? `Импортировано: ${result.imported}`
          : (message ?? "Готово"),
      );
      setModal(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Что-то пошло не так");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };
  const budget = data?.budgets.find((x) => x.month === month);
  const categories = categoriesFor(budget, data?.transactions ?? []);
  const spent = spending(data?.transactions ?? [], month);
  const filtered = useMemo(
    () =>
      (data?.transactions ?? [])
        .filter((t) => matches(t, filters))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data, filters],
  );
  const safePageNumber = Math.min(
    pageNumber,
    Math.max(0, Math.ceil(filtered.length / 10) - 1),
  );
  const series = useMemo(
    () => dailySeries(data?.transactions ?? [], filters),
    [data, filters],
  );
  const updateForm = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  const openBudget = () => {
    updateForm("amount", budget ? String(budget.total / 100) : "");
    setModal("budget");
  };
  const openCategory = (category?: Category) => {
    setEditingCategory(category ?? null);
    setForm((f) => ({
      ...f,
      name: category?.name ?? "",
      amount: category ? String(category.limit / 100) : "",
    }));
    setModal("category");
  };
  const openGoal = (goal?: Goal) => {
    setEditingGoal(goal ?? null);
    setForm((f) => ({
      ...f,
      name: goal?.title ?? "",
      amount: goal ? String(goal.target / 100) : "",
      deadline: goal?.deadline ?? dateNow(),
    }));
    setModal("goal");
  };
  const openContribution = (goal: Goal) => {
    setEditingGoal(goal);
    setPendingKey(crypto.randomUUID());
    updateForm("amount", "");
    setModal("contribute");
  };
  const applyFilters = () => {
    if (draft.from && draft.to && draft.from > draft.to) {
      setError("Начало периода не может быть позже конца");
      return;
    }
    setFilters(draft);
    setPageNumber(0);
    setDayIndex(0);
    setDrawer(false);
    setError("");
  };
  if (process.env.NEXT_PUBLIC_API_MODE !== "mock")
    return (
      <main className="center">
        <div className="panel">
          <h1>Демо-режим не настроен</h1>
          <p>
            Укажите NEXT_PUBLIC_API_MODE=mock в .env.local и перезапустите
            приложение. Реальный API здесь не включается автоматически.
          </p>
        </div>
      </main>
    );
  if (loading) return <DashboardSkeleton />;
  if (!data)
    return (
      <main className="auth">
        <div className="auth-card panel">
          <Brand />
          <h1>{auth === "login" ? "Войти в Ребаланс" : "Создать аккаунт"}</h1>
          <p className="muted">
            Это локальная демонстрация. Не используйте настоящие пароли и
            банковские данные.
          </p>
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () =>
                  auth === "login"
                    ? api.login(form.email, form.password)
                    : api.register({
                        email: form.email,
                        password: form.password,
                        firstName: form.firstName,
                        lastName: form.lastName,
                      }),
                "Вы вошли в демо",
              );
            }}
          >
            {auth === "register" && (
              <div className="form-grid">
                <Input label="Имя">
                  <TextInput
                    required
                    value={form.firstName}
                    onChange={(e) => updateForm("firstName", e.target.value)}
                  />
                </Input>
                <Input label="Фамилия">
                  <TextInput
                    required
                    value={form.lastName}
                    onChange={(e) => updateForm("lastName", e.target.value)}
                  />
                </Input>
              </div>
            )}
            <Input label="Электронная почта">
              <TextInput
                type="email"
                required
                value={form.email}
                onChange={(e) => updateForm("email", e.target.value)}
              />
            </Input>
            <Input label="Демо-пароль">
              <TextInput
                type="password"
                required
                value={form.password}
                onChange={(e) => updateForm("password", e.target.value)}
              />
            </Input>
            <button className="primary full" type="submit" disabled={pending}>
              {auth === "login" ? "Войти" : "Зарегистрироваться"}
            </button>
          </form>
          <button
            className="text-link"
            onClick={() => {
              setAuth(auth === "login" ? "register" : "login");
              setError("");
            }}
          >
            {auth === "login"
              ? "Создать демо-аккаунт"
              : "Уже есть аккаунт? Войти"}
          </button>
          <div className="demo-hint">
            Демо-вход: demo@example.com / demo1234
          </div>
        </div>
      </main>
    );
  const active = nav.find((n) => n.id === page)!;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Основная навигация">
          {nav.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? "nav-item active" : "nav-item"}
              onClick={() => setPage(id)}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={19} />
              {name}
            </button>
          ))}
        </nav>
        <p>
          Личный бюджет
          <br />
          Локальная демонстрация
        </p>
      </aside>
      <main className="main">
        <header className="top">
          <div>
            <h1>{active.name}</h1>
            <span>Личный бюджет · демо</span>
          </div>
          <button
            className="avatar"
            aria-label="Открыть профиль"
            onClick={() => setPage("profile")}
          >
            {data.user.firstName[0]}
            {data.user.lastName[0]}
          </button>
        </header>
        <div className="demo-banner">
          Демо-режим: данные сохраняются только в этом браузере. Не вводите
          реальные пароли и банковские файлы.
        </div>
        <div key={page} className="page-content">
          {page === "overview" && (
            <>
              <section className="panel hero">
                <div>
                  <h2>Здравствуйте, {data.user.firstName}</h2>
                  <p className="muted">
                    Можно потратить · {formatMonth(month)}
                  </p>
                  <div className="number">
                    {budget ? formatMoney(budget.total - spent) : "—"}
                  </div>
                  <p className="muted">
                    {budget
                      ? `${formatMoney(spent)} потрачено из ${formatMoney(budget.total)}`
                      : "Создайте бюджет, чтобы начать"}
                  </p>
                </div>
                <div>
                  <p>
                    Использовано{" "}
                    {budget
                      ? `${Math.round((spent / budget.total) * 100)}%`
                      : "—"}
                  </p>
                  <Meter value={budget ? (spent / budget.total) * 100 : 0} />
                  <div className="actions">
                    <button
                      className="primary"
                      onClick={() => setPage("budget")}
                    >
                      Бюджет
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setModal("import")}
                    >
                      Импорт
                    </button>
                  </div>
                </div>
              </section>
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="section-head">
                    <div>
                      <h2>Куда уходит бюджет</h2>
                      <p>Расходы и свободный остаток</p>
                    </div>
                    <button
                      className="text-link"
                      onClick={() => setPage("budget")}
                    >
                      Подробнее
                    </button>
                  </div>
                  {budget ? (
                    <Allocation
                      budget={budget}
                      categories={categories}
                      spent={spent}
                    />
                  ) : (
                    <Empty
                      text="Пока нет бюджета на этот месяц"
                      action="Создать бюджет"
                      onClick={openBudget}
                    />
                  )}
                </section>
                <section className="panel">
                  <div className="section-head">
                    <div>
                      <h2>Расходы по неделям</h2>
                      <p>{formatMonth(month)}</p>
                    </div>
                  </div>
                  <Weekly transactions={data.transactions} month={month} />
                </section>
                <section className="panel">
                  <div className="section-head">
                    <h2>Последние операции</h2>
                    <button
                      className="text-link"
                      onClick={() => setPage("transactions")}
                    >
                      Все операции
                    </button>
                  </div>
                  <TransactionList
                    budgets={data.budgets}
                    onEdit={(t) => {
                      setEditingTransaction(t);
                      updateForm("name", t.categoryId ?? "");
                      setModal("transaction");
                    }}
                    items={[...data.transactions]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 4)}
                  />
                </section>
                <section className="panel">
                  <div className="section-head">
                    <h2>Цели накоплений</h2>
                    <button
                      className="text-link"
                      onClick={() => setPage("goals")}
                    >
                      Все цели
                    </button>
                  </div>
                  <GoalList
                    goals={data.goals.slice(0, 3)}
                    onOpen={openContribution}
                  />
                </section>
              </div>
            </>
          )}
          {page === "budget" && (
            <>
              <div className="toolbar">
                <MonthPicker value={month} onChange={setMonth} />
                <button className="primary" onClick={openBudget}>
                  {budget ? "Изменить бюджет" : "Создать бюджет"}
                </button>
              </div>
              <div className="dashboard-grid">
                <section className="panel">
                  <h2>Месячный бюджет</h2>
                  <div className="number">
                    {budget ? formatMoney(budget.total) : "—"}
                  </div>
                  <p className="muted">
                    {budget
                      ? `Осталось ${formatMoney(budget.total - spent)}`
                      : "Бюджет ещё не создан"}
                  </p>
                  <Meter value={budget ? (spent / budget.total) * 100 : 0} />
                  {budget && (
                    <div className="budget-summary">
                      <div>
                        <span>Потрачено</span>
                        <strong>{formatMoney(spent)}</strong>
                      </div>
                      <div>
                        <span>Распределено по категориям</span>
                        <strong>
                          {formatMoney(
                            categories.reduce(
                              (sum, item) => sum + item.limit,
                              0,
                            ),
                          )}
                        </strong>
                      </div>
                      <div>
                        <span>Ещё можно распределить</span>
                        <strong>
                          {formatMoney(
                            budget.total -
                              categories.reduce(
                                (sum, item) => sum + item.limit,
                                0,
                              ),
                          )}
                        </strong>
                      </div>
                    </div>
                  )}
                </section>
                <section className="panel">
                  <div className="section-head">
                    <h2>Лимиты категорий</h2>
                    <button
                      className="text-link"
                      disabled={!budget}
                      onClick={() => openCategory()}
                    >
                      <Plus size={16} /> Добавить
                    </button>
                  </div>
                  {categories.length ? (
                    categories.map((c) => (
                      <div className="row" key={c.id}>
                        <div>
                          <strong>{c.name}</strong>
                          <small>
                            {formatMoney(c.spent)} из {formatMoney(c.limit)}
                          </small>
                          <Meter
                            value={c.limit ? (c.spent / c.limit) * 100 : 0}
                          />
                        </div>
                        <div className="row-actions">
                          <button onClick={() => openCategory(c)}>
                            Изменить
                          </button>
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  `Удалить категорию «${c.name}»? Операции останутся без категории.`,
                                )
                              )
                                void run(
                                  () => api.deleteCategory(month, c.id),
                                  "Категория удалена",
                                );
                            }}
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted">Категорий пока нет</p>
                  )}
                </section>
              </div>
            </>
          )}
          {page === "transactions" && (
            <section className="panel">
              <div className="section-head">
                <div>
                  <h2>История операций</h2>
                  <p>Найдено: {filtered.length}</p>
                </div>
                <button
                  className="secondary"
                  onClick={() => setModal("import")}
                >
                  Импортировать
                </button>
              </div>
              <button
                className="secondary mobile-filter"
                onClick={() => {
                  setDraft(filters);
                  setDrawer(true);
                }}
              >
                <CalendarDays size={16} /> Фильтры
              </button>
              <div className="desktop-filter">
                <FilterForm
                  value={draft}
                  set={setDraft}
                  categories={data.budgets.flatMap((x) => x.categories)}
                  onApply={applyFilters}
                  onReset={() => {
                    const f = freshFilters();
                    setDraft(f);
                    setFilters(f);
                    setDayIndex(0);
                    setPageNumber(0);
                  }}
                />
              </div>
              <Activity
                series={series}
                index={Math.min(dayIndex, Math.max(0, series.length - 1))}
                setIndex={setDayIndex}
              />
              <TransactionList
                budgets={data.budgets}
                items={filtered.slice(
                  safePageNumber * 10,
                  (safePageNumber + 1) * 10,
                )}
                onEdit={(t) => {
                  setEditingTransaction(t);
                  updateForm("name", t.categoryId ?? "");
                  setModal("transaction");
                }}
              />
              {filtered.length > 0 && (
                <Pagination aria-label="Страницы операций">
                  <PaginationContent>
                    <PaginationItem>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={safePageNumber === 0}
                        onClick={() => setPageNumber(safePageNumber - 1)}
                        aria-label="Предыдущая страница"
                      >
                        <ChevronLeft size={16} />
                        Назад
                      </Button>
                    </PaginationItem>
                    <PaginationItem>
                      <span className="page-indicator" aria-current="page">
                        {Math.min(
                          safePageNumber + 1,
                          Math.ceil(filtered.length / 10),
                        )}{" "}
                        / {Math.ceil(filtered.length / 10)}
                      </span>
                    </PaginationItem>
                    <PaginationItem>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={(safePageNumber + 1) * 10 >= filtered.length}
                        onClick={() => setPageNumber(safePageNumber + 1)}
                        aria-label="Следующая страница"
                      >
                        Далее
                        <ChevronRight size={16} />
                      </Button>
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </section>
          )}
          {page === "goals" && (
            <>
              <div className="toolbar">
                <p className="muted">
                  Всего накоплено:{" "}
                  <strong>
                    {formatMoney(data.goals.reduce((n, g) => n + g.current, 0))}
                  </strong>
                </p>
                <button className="primary" onClick={() => openGoal()}>
                  <Plus size={16} /> Новая цель
                </button>
              </div>
              <section className="panel">
                <div className="section-head">
                  <h2>Ваши цели</h2>
                </div>
                {data.goals.length ? (
                  data.goals.map((g) => {
                    const progress = goalProgress(g);
                    return (
                      <div className="goal-row" key={g.id}>
                        <div>
                          <strong>{g.title}</strong>
                          <small>
                            {formatMoney(g.current)} из {formatMoney(g.target)}{" "}
                            · до {formatDate(g.deadline)}
                          </small>
                          <Meter value={progress.percent} />
                          <small>
                            {progress.percent}% · осталось{" "}
                            {formatMoney(progress.remaining)}
                          </small>
                          <small>
                            {progress.monthly === null
                              ? "Срок цели истёк"
                              : `Рекомендуемый взнос: ${formatMoney(progress.monthly)} в месяц`}
                          </small>
                        </div>
                        <div className="row-actions">
                          <Button
                            variant="default"
                            size="sm"
                            className="goal-contribute"
                            onClick={() => openContribution(g)}
                          >
                            Пополнить
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Изменить цель: ${g.title}`}
                            onClick={() => openGoal(g)}
                          >
                            <Pencil size={16} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Удалить цель: ${g.title}`}
                            onClick={() => {
                              if (confirm(`Удалить цель «${g.title}»?`))
                                void run(
                                  () => api.deleteGoal(g.id),
                                  "Цель удалена",
                                );
                            }}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <Empty
                    text="Пока нет целей накоплений"
                    action="Создать цель"
                    onClick={() => openGoal()}
                  />
                )}
              </section>
            </>
          )}
          {page === "profile" && (
            <div className="dashboard-grid">
              <section className="panel">
                <h2>Личные данные</h2>
                <Profile
                  pending={pending}
                  data={data}
                  save={(v) => run(() => api.profile(v), "Профиль обновлён")}
                />
              </section>
              <div className="stack">
                <section className="panel">
                  <h2>Внешний вид</h2>
                  <p className="muted">
                    Выберите тему или используйте настройки устройства.
                  </p>
                  <div className="actions">
                    {(["light", "dark", "system"] as Theme[]).map((t) => (
                      <button
                        className={theme === t ? "selected" : "secondary"}
                        key={t}
                        aria-pressed={theme === t}
                        onClick={() => setTheme(t)}
                      >
                        {t === "light" ? (
                          <Sun size={16} />
                        ) : t === "dark" ? (
                          <Moon size={16} />
                        ) : null}
                        {t === "light"
                          ? "Светлая"
                          : t === "dark"
                            ? "Тёмная"
                            : "Системная"}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="panel">
                  <h2>Демо-данные</h2>
                  <p className="muted">
                    Сброс удалит локальные изменения и восстановит стартовый
                    аккаунт.
                  </p>
                  <div className="actions">
                    <button
                      className="secondary"
                      onClick={() => {
                        if (confirm("Удалить все демо-данные этого браузера?"))
                          void run(() => api.reset(), "Демо-данные сброшены");
                      }}
                    >
                      <RefreshCw size={16} /> Сбросить
                    </button>
                    <button
                      className="secondary"
                      onClick={() => void run(() => api.logout())}
                    >
                      <LogOut size={16} /> Выйти
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </main>
      <nav className="bottom-nav" aria-label="Основная навигация">
        {nav.map(({ id, name, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setPage(id)}
            aria-current={page === id ? "page" : undefined}
            className={page === id ? "active" : ""}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <Toast.Provider swipeDirection="down">
        <Toast.Root
          key={notice}
          className="toast"
          open={!!notice}
          onOpenChange={(open) => {
            if (!open) setNotice("");
          }}
          duration={4500}
        >
          <Toast.Description>{notice}</Toast.Description>
          <Toast.Close aria-label="Закрыть">
            <X size={16} />
          </Toast.Close>
        </Toast.Root>
        <Toast.Root
          className="toast toast-error"
          open={!!error && !modal}
          onOpenChange={(open) => {
            if (!open) setError("");
          }}
          duration={6000}
        >
          <Toast.Description>{error}</Toast.Description>
          <Toast.Close aria-label="Закрыть">
            <X size={16} />
          </Toast.Close>
        </Toast.Root>
        {typeof document !== "undefined" &&
          createPortal(
            <Toast.Viewport className="toast-viewport" />,
            document.body,
          )}
      </Toast.Provider>
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="drawer panel" aria-describedby={undefined}>
            <div className="section-head">
              <Dialog.Title>Фильтры</Dialog.Title>
              <Dialog.Close aria-label="Закрыть">
                <X size={20} />
              </Dialog.Close>
            </div>
            <FilterForm
              value={draft}
              set={setDraft}
              categories={data.budgets.flatMap((x) => x.categories)}
              onApply={applyFilters}
              onReset={() => setDraft(freshFilters())}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
      >
        {modal && (
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content
              className="dialog panel"
              aria-describedby={undefined}
            >
              <div className="section-head">
                <Dialog.Title>
                  {
                    {
                      budget: "Бюджет на месяц",
                      category: editingCategory
                        ? "Изменить категорию"
                        : "Новая категория",
                      goal: editingGoal ? "Изменить цель" : "Новая цель",
                      contribute: "Пополнить цель",
                      import: "Демонстрационный импорт",
                      transaction: "Категория операции",
                    }[modal]
                  }
                </Dialog.Title>
                <Dialog.Close aria-label="Закрыть">
                  <X size={20} />
                </Dialog.Close>
              </div>
              {error && (
                <div className="alert" role="alert">
                  {error}
                </div>
              )}
              {modal === "import" ? (
                <>
                  <p className="muted">
                    Это демонстрация: будет добавлена одна тестовая операция за{" "}
                    {formatMonth(month)}. Настоящие банковские файлы не
                    загружаются.
                  </p>
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() => void run(() => api.importDemo(month))}
                  >
                    Импортировать демо
                  </button>
                </>
              ) : modal === "transaction" && editingTransaction ? (
                <>
                  <div className="field">
                    <span id="transaction-category-label">Категория</span>
                    <Select
                      value={form.name || "__none"}
                      onValueChange={(v) =>
                        updateForm("name", v === "__none" ? "" : v)
                      }
                    >
                      <SelectTrigger
                        aria-labelledby="transaction-category-label"
                        className="form-select"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent
                        position="popper"
                        className="form-select-content"
                      >
                        <SelectItem value="__none">Без категории</SelectItem>
                        {(
                          data.budgets.find(
                            (b) =>
                              b.month === editingTransaction.date.slice(0, 7),
                          )?.categories ?? []
                        ).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() =>
                      void run(
                        () =>
                          api.categoryTransaction(
                            editingTransaction.id,
                            form.name,
                          ),
                        "Категория изменена",
                      )
                    }
                  >
                    Сохранить
                  </button>
                </>
              ) : (
                <form
                  aria-busy={pending}
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void run(async () => {
                      const amount = parseMoney(form.amount);
                      if (modal === "budget")
                        return api.saveBudget(month, amount);
                      if (modal === "category")
                        return api.saveCategory(month, {
                          id: editingCategory?.id ?? "",
                          name: form.name,
                          limit: amount,
                          color: editingCategory?.color,
                        });
                      if (modal === "goal")
                        return api.saveGoal({
                          id: editingGoal?.id ?? "",
                          title: form.name,
                          target: amount,
                          current: editingGoal?.current ?? 0,
                          deadline: form.deadline,
                        });
                      if (modal === "contribute" && editingGoal)
                        return api.contribute(
                          editingGoal.id,
                          amount,
                          pendingKey,
                        );
                    }, "Изменения сохранены");
                  }}
                >
                  {(modal === "category" || modal === "goal") && (
                    <Input label="Название">
                      <TextInput
                        required
                        value={form.name}
                        onChange={(e) => updateForm("name", e.target.value)}
                      />
                    </Input>
                  )}
                  <Input
                    label={
                      modal === "category"
                        ? "Лимит, ₽"
                        : modal === "goal"
                          ? "Целевая сумма, ₽"
                          : "Сумма, ₽"
                    }
                  >
                    <TextInput
                      required
                      inputMode="decimal"
                      value={form.amount}
                      onChange={(e) => updateForm("amount", e.target.value)}
                    />
                  </Input>
                  {modal === "goal" && (
                    <Input label="Срок">
                      <input
                        type="date"
                        required
                        value={form.deadline}
                        onChange={(e) => updateForm("deadline", e.target.value)}
                      />
                    </Input>
                  )}
                  <button className="primary" type="submit" disabled={pending}>
                    {pending ? "Сохраняем…" : "Сохранить"}
                  </button>
                </form>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <main className="main" aria-busy="true" aria-label="Загрузка данных">
      <Skeleton className="h-7 w-36 mb-6" />
      <Skeleton className="h-40 w-full mb-4" />
      <div className="dashboard-grid">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    </main>
  );
}

function MonthPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [year, setYear] = useState(() => Number(value.slice(0, 4)));
  const [open, setOpen] = useState(false);
  const names = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(
      new Date(2024, i, 1),
    ),
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="month-trigger">
          <CalendarDays size={16} />
          {formatMonth(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="month-popover panel"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Выбор месяца"
      >
        <div className="month-year">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setYear((y) => y - 1)}
            aria-label="Предыдущий год"
          >
            <ChevronLeft size={16} />
          </Button>
          <strong>{year}</strong>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setYear((y) => y + 1)}
            aria-label="Следующий год"
          >
            <ChevronRight size={16} />
          </Button>
        </div>
        <div className="month-grid">
          {names.map((name, i) => {
            const key = `${year}-${String(i + 1).padStart(2, "0")}`;
            return (
              <Button
                key={key}
                variant={value === key ? "default" : "ghost"}
                aria-pressed={value === key}
                onClick={() => {
                  onChange(key);
                  setOpen(false);
                }}
              >
                {name}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Crosshair size={18} />
      </span>{" "}
      Ребаланс
    </div>
  );
}
function Meter({ value }: { value: number }) {
  return (
    <div
      className="meter"
      role="progressbar"
      aria-label="Прогресс"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.max(0, Math.min(100, Math.round(value)))}
    >
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
function Empty({
  text,
  action,
  onClick,
}: {
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="empty">
      <p>{text}</p>
      <button className="secondary" onClick={onClick}>
        {action}
      </button>
    </div>
  );
}
function TransactionList({
  items,
  budgets,
  onEdit,
}: {
  items: Transaction[];
  budgets: Budget[];
  onEdit?: (item: Transaction) => void;
}) {
  return items.length ? (
    <div>
      {items.map((t) => (
        <div className="row" key={t.id}>
          <div>
            <strong>{t.description}</strong>
            <small>
              {formatDate(t.date)} ·{" "}
              {
                {
                  PURCHASE: "Покупка",
                  REFUND: "Возврат",
                  TOP_UP: "Пополнение",
                  TRANSFER: "Перевод",
                }[t.type]
              }
            </small>
          </div>
          <strong className="amount">
            {t.type === "PURCHASE" ? "−" : t.type === "TRANSFER" ? "" : "+"}
            {formatMoney(t.amount)}
          </strong>
          {onEdit && (
            <Button
              variant="ghost"
              size="sm"
              className="category-button"
              onClick={() => onEdit(t)}
              aria-label={`Изменить категорию: ${t.description}`}
            >
              {budgets
                .find((b) => b.month === t.date.slice(0, 7))
                ?.categories.find((c) => c.id === t.categoryId)?.name ??
                "Без категории"}
            </Button>
          )}
        </div>
      ))}
    </div>
  ) : (
    <p className="muted">По выбранным условиям операций нет.</p>
  );
}
function GoalList({
  goals,
  onOpen,
}: {
  goals: Goal[];
  onOpen: (goal: Goal) => void;
}) {
  return goals.length ? (
    <>
      {goals.map((g) => (
        <button className="goal-preview" key={g.id} onClick={() => onOpen(g)}>
          <span>
            <strong>{g.title}</strong>
            <small>
              {formatMoney(g.current)} из {formatMoney(g.target)}
            </small>
            <Meter value={goalProgress(g).percent} />
          </span>
          <strong>{goalProgress(g).percent}%</strong>
        </button>
      ))}
    </>
  ) : (
    <p className="muted">Пока нет целей накоплений.</p>
  );
}
function Allocation({
  budget,
  categories,
  spent,
}: {
  budget: Budget;
  categories: ReturnType<typeof categoriesFor>;
  spent: number;
}) {
  const remaining = budget.total - spent;
  const rows = categories
    .filter((x) => x.spent !== 0)
    .sort((a, b) => b.spent - a.spent);
  const categorized = rows.reduce((sum, row) => sum + row.spent, 0);
  const uncategorized = spent - categorized;
  const visible = rows.slice(0, 4);
  const other = rows.slice(4).reduce((sum, row) => sum + row.spent, 0);
  const canDraw =
    remaining >= 0 && uncategorized >= 0 && rows.every((row) => row.spent >= 0);
  const stableColors: Record<string, string> = {
    food: "#2a78d6",
    home: "#eb6834",
    transport: "#1baf7a",
    leisure: "#eda100",
  };
  const color = (id: string) =>
    categories.find((item) => item.id === id)?.color ??
    stableColors[id] ??
    "#777777";
  const portions = [
    ...visible.map((row) => ({
      label: row.name,
      amount: row.spent,
      color: color(row.id),
    })),
    ...(rows.length > 4
      ? [{ label: "Другие", amount: other, color: "#7254a3" }]
      : []),
    ...(uncategorized
      ? [{ label: "Без категории", amount: uncategorized, color: "#9b5c70" }]
      : []),
    { label: "Осталось", amount: remaining, color: "#a9afb7" },
  ];
  const circumference = 2 * Math.PI * 70;
  const revealId = `donut-${useId().replaceAll(":", "")}`;
  let offset = 0;
  return (
    <>
      <div className="allocation">
        {canDraw ? (
          <div
            className="budget-donut"
            role="img"
            aria-label={`Потрачено ${formatMoney(spent)}, осталось ${formatMoney(remaining)}`}
          >
            <svg
              viewBox="0 0 180 180"
              aria-hidden="true"
              className="allocation-svg"
            >
              <defs>
                <mask
                  id={revealId}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="180"
                  height="180"
                >
                  <circle
                    className="donut-reveal-path"
                    cx="90"
                    cy="90"
                    r="70"
                    fill="none"
                    stroke="white"
                    strokeWidth="14"
                    pathLength="1"
                  />
                </mask>
              </defs>
              <g mask={`url(#${revealId})`}>
                {portions.map((item, index) => {
                  const length = (item.amount / budget.total) * circumference;
                  const dashOffset = -offset;
                  offset += length;
                  return (
                    <circle
                      key={`${item.label}-${index}`}
                      cx="90"
                      cy="90"
                      r="70"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="10"
                      strokeDasharray={`${Math.max(0, length - 5)} ${circumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </g>
            </svg>
            <div className="ring-center">
              <strong title={formatMoney(remaining)}>
                {remaining >= 100_000_000
                  ? `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(remaining / 100_000_000)} млн ₽`
                  : formatMoney(remaining)}
              </strong>
              <small>осталось</small>
            </div>
          </div>
        ) : (
          <div className="budget-donut ring-warning">
            <div>
              <strong>{formatMoney(remaining)}</strong>
              <small>остаток</small>
            </div>
          </div>
        )}
        <div className="allocation-list">
          {portions.map((item) => (
            <div key={item.label}>
              <span>
                <i style={{ background: item.color }} />
                {item.label}
              </span>
              <strong>{formatMoney(item.amount)}</strong>
            </div>
          ))}
        </div>
      </div>
      {!canDraw && (
        <p className="muted">
          Отрицательный остаток или возврат показан суммой; круговое
          распределение недоступно.
        </p>
      )}
      {rows.length > 4 && (
        <p className="muted">Полный список категорий доступен в бюджете.</p>
      )}
    </>
  );
}

function Weekly({
  transactions,
  month,
}: {
  transactions: Transaction[];
  month: string;
}) {
  const [year, monthNumber] = month.split("-").map(Number);
  const days = new Date(year, monthNumber, 0).getDate();
  const rows = Array.from({ length: Math.ceil(days / 7) }, (_, i) => {
    const start = i * 7 + 1,
      end = Math.min(i * 7 + 7, days);
    const sum = transactions
      .filter(
        (t) =>
          t.date.startsWith(month) &&
          Number(t.date.slice(-2)) >= start &&
          Number(t.date.slice(-2)) <= end,
      )
      .reduce(
        (s, t) =>
          s +
          (t.type === "PURCHASE"
            ? t.amount
            : t.type === "REFUND"
              ? -t.amount
              : 0),
        0,
      );
    return { label: `${start}–${end}`, sum };
  });
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.sum)));
  return (
    <div>
      {rows.map((r) => (
        <div className="week" key={r.label}>
          <span>{r.label}</span>
          {r.sum < 0 ? (
            <span className="muted">Возврат</span>
          ) : (
            <Meter value={(r.sum / max) * 100} />
          )}
          <strong>{formatMoney(r.sum)}</strong>
        </div>
      ))}
    </div>
  );
}
function Activity({
  series,
  index,
  setIndex,
}: {
  series: ReturnType<typeof dailySeries>;
  index: number;
  setIndex: (i: number) => void;
}) {
  if (!series.length)
    return (
      <div className="activity">
        <h3>Движение денег</h3>
        <p className="muted">Нет операций по выбранным фильтрам.</p>
      </div>
    );
  const min = Math.min(0, ...series.map((x) => x.change)),
    max = Math.max(0, ...series.map((x) => x.change)),
    range = max - min || 1;
  const points = series
    .map(
      (x, i) =>
        `${series.length === 1 ? 500 : (i * 1000) / (series.length - 1)},${10 + ((max - x.change) * 100) / range}`,
    )
    .join(" ");
  const selected = series[index];
  return (
    <div className="activity">
      <h3>Движение денег</h3>
      <p className="muted">Изменение по выбранным фильтрам с начала периода</p>
      <div className="chart">
        <svg
          viewBox="0 0 1000 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1="0"
            x2="1000"
            y1={10 + (max * 100) / range}
            y2={10 + (max * 100) / range}
            stroke="currentColor"
            strokeOpacity="0.2"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            className="activity-line"
            pathLength="1"
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <circle
            cx={
              series.length === 1 ? 500 : (index * 1000) / (series.length - 1)
            }
            cy={10 + ((max - selected.change) * 100) / range}
            r="4"
            fill="currentColor"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <input
          type="range"
          min={0}
          max={series.length - 1}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
          aria-label="Выбрать день на графике"
          aria-valuetext={`${formatDate(selected.date)}: поступления ${formatMoney(selected.income)}, списания ${formatMoney(selected.expense)}, изменение ${formatMoney(selected.change)}`}
        />
      </div>
      <div className="chart-ends">
        <span>{formatDate(series[0].date)}</span>
        <span>{formatDate(series.at(-1)?.date ?? "")}</span>
      </div>
      <div className="chart-readout">
        <strong>{formatDate(selected.date)}</strong>
        <span className="income">
          <ArrowUp size={16} />
          <span className="sr-only">Поступления: </span>
          {formatMoney(selected.income)}
        </span>
        <span className="expense">
          <ArrowDown size={16} />
          <span className="sr-only">Списания: </span>
          {formatMoney(selected.expense)}
        </span>
        <span>
          <span aria-hidden="true">Δ</span>
          <span className="sr-only">Изменение: </span>{" "}
          {formatMoney(selected.change)}
        </span>
      </div>
    </div>
  );
}
function Profile({
  data,
  save,
  pending,
}: {
  data: DemoState;
  pending: boolean;
  save: (v: {
    firstName: string;
    lastName: string;
    avatarUrl: string;
  }) => Promise<void>;
}) {
  const [v, set] = useState({
    firstName: data.user.firstName,
    lastName: data.user.lastName,
    avatarUrl: data.user.avatarUrl,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(v);
      }}
    >
      <Input label="Имя">
        <TextInput
          required
          value={v.firstName}
          onChange={(e) => set({ ...v, firstName: e.target.value })}
        />
      </Input>
      <Input label="Фамилия">
        <TextInput
          required
          value={v.lastName}
          onChange={(e) => set({ ...v, lastName: e.target.value })}
        />
      </Input>
      <Input label="Электронная почта">
        <TextInput disabled value={data.user.email} />
      </Input>
      <Input label="Ссылка на фотографию">
        <TextInput
          type="url"
          value={v.avatarUrl}
          onChange={(e) => set({ ...v, avatarUrl: e.target.value })}
        />
      </Input>
      <button className="primary" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить изменения"}
      </button>
    </form>
  );
}
function FilterForm({
  value,
  set,
  categories,
  onApply,
  onReset,
}: {
  value: Filters;
  set: (v: Filters) => void;
  categories: Category[];
  onApply: () => void;
  onReset: () => void;
}) {
  const filterTypeLabel = useId();
  const filterCategoryLabel = useId();
  const parseDate = (date: string) => {
    if (!date) return undefined;
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day);
  };
  const localDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const change = (key: keyof Filters, valueNew: string) =>
    set({ ...value, [key]: valueNew });
  const selected: DateRange = {
    from: parseDate(value.from),
    to: parseDate(value.to),
  };
  return (
    <div className="filter-form">
      <div className="range-wrap">
        <span className="filter-label">Период</span>
        <Popover>
          <PopoverTrigger asChild>
            <button className="secondary" type="button">
              <CalendarDays size={16} />
              {value.from ? formatDate(value.from) : "Начало"} &mdash;{" "}
              {value.to ? formatDate(value.to) : "Конец"}
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="range-popover panel"
            sideOffset={8}
            collisionPadding={12}
          >
            <Calendar
              mode="range"
              locale={ru}
              selected={selected}
              onSelect={(range) =>
                set({
                  ...value,
                  from: range?.from ? localDate(range.from) : "",
                  to: range?.to ? localDate(range.to) : "",
                })
              }
            />
            <PopoverPrimitive.Close asChild>
              <Button type="button" variant="secondary">
                Готово
              </Button>
            </PopoverPrimitive.Close>
          </PopoverContent>
        </Popover>
      </div>
      <div className="field">
        <span id={filterTypeLabel}>Тип</span>
        <Select value={value.type} onValueChange={(v) => change("type", v)}>
          <SelectTrigger
            aria-labelledby={filterTypeLabel}
            className="form-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="form-select-content">
            <SelectItem value="ALL">Все типы</SelectItem>
            <SelectItem value="PURCHASE">Покупка</SelectItem>
            <SelectItem value="REFUND">Возврат</SelectItem>
            <SelectItem value="TOP_UP">Пополнение</SelectItem>
            <SelectItem value="TRANSFER">Перевод</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="field">
        <span id={filterCategoryLabel}>Категория</span>
        <Select
          value={value.categoryId || "__all"}
          onValueChange={(v) => change("categoryId", v === "__all" ? "" : v)}
        >
          <SelectTrigger
            aria-labelledby={filterCategoryLabel}
            className="form-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="form-select-content">
            <SelectItem value="__all">Все категории</SelectItem>
            {[...new Map(categories.map((c) => [c.id, c])).values()].map(
              (c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>
      <div className="actions">
        <button className="primary" onClick={onApply}>
          Применить
        </button>
        <button className="secondary" onClick={onReset}>
          Сбросить
        </button>
      </div>
    </div>
  );
}
