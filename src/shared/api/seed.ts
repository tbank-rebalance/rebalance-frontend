import type { Store, Transaction } from "./types.ts";

/** Исходные значения демонстрационные; сводки считаются только из операций. */
export function seed(): Store {
  const month = new Date().toLocaleDateString("sv-SE").slice(0, 7);
  const day = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
  const tx: Transaction[] = [
    {
      id: "t1",
      date: day(3),
      description: "Перекрёсток",
      type: "PURCHASE",
      categoryId: "food",
      amount: 124000,
    },
    {
      id: "t2",
      date: day(5),
      description: "Метро",
      type: "PURCHASE",
      categoryId: "transport",
      amount: 6800,
    },
    {
      id: "t3",
      date: day(10),
      description: "Аренда",
      type: "PURCHASE",
      categoryId: "home",
      amount: 1200000,
    },
    {
      id: "t4",
      date: day(12),
      description: "Кофейня",
      type: "PURCHASE",
      categoryId: "leisure",
      amount: 39000,
    },
    {
      id: "t5",
      date: day(15),
      description: "Зарплата",
      type: "TOP_UP",
      categoryId: null,
      amount: 9000000,
    },
    {
      id: "t6",
      date: day(18),
      description: "Возврат покупки",
      type: "REFUND",
      categoryId: "food",
      amount: 85000,
    },
  ];
  return {
    version: 1,
    session: null,
    importedMonths: [],
    accounts: [
      {
        id: "demo",
        email: "demo@example.com",
        demoPassword: "demo1234",
        firstName: "Алексей",
        lastName: "Смирнов",
        avatarUrl: "",
        budgets: [
          {
            month,
            total: 9000000,
            categories: [
              {
                id: "food",
                name: "Продукты",
                limit: 2500000,
                color: "#2a78d6",
              },
              { id: "home", name: "Дом", limit: 2000000, color: "#eb6834" },
              {
                id: "transport",
                name: "Транспорт",
                limit: 800000,
                color: "#1baf7a",
              },
              {
                id: "leisure",
                name: "Досуг",
                limit: 1500000,
                color: "#eda100",
              },
            ],
          },
        ],
        transactions: tx,
        goals: [
          {
            id: "g1",
            title: "Финансовая подушка",
            current: 6800000,
            target: 10000000,
            deadline: `${Number(month.slice(0, 4)) + 1}-12-31`,
          },
          {
            id: "g2",
            title: "Путешествие",
            current: 2200000,
            target: 8000000,
            deadline: `${Number(month.slice(0, 4)) + 1}-06-30`,
          },
        ],
        contributions: [],
      },
    ],
  };
}
