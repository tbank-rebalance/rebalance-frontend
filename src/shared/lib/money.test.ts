import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMoney } from "./money.ts";

test("денежные суммы безопасно преобразуются в копейки", () => {
  assert.equal(parseMoney("1,01"), 101);
  assert.equal(parseMoney("9999999999.99"), 999999999999);
  for (const invalid of ["-1", "1.001", "10000000000", "1e5", ""])
    assert.throws(() => parseMoney(invalid));
});

import { dailySeries, goalProgress, spending } from "./selectors.ts";
import type { Transaction } from "../api/types.ts";

test("фильтры и возвраты дают согласованные суммы", () => {
  const items: Transaction[] = [
    {
      id: "1",
      date: "2026-01-01",
      description: "Покупка",
      type: "PURCHASE",
      categoryId: "a",
      amount: 10000,
    },
    {
      id: "2",
      date: "2026-01-02",
      description: "Возврат",
      type: "REFUND",
      categoryId: "a",
      amount: 2500,
    },
    {
      id: "3",
      date: "2026-01-03",
      description: "Перевод",
      type: "TRANSFER",
      categoryId: null,
      amount: 9000,
    },
  ];
  assert.equal(spending(items, "2026-01"), 7500);
  assert.deepEqual(
    dailySeries(items, {
      from: "2026-01-02",
      to: "2026-01-03",
      type: "ALL",
      categoryId: "",
    }).map((x) => x.change),
    [2500],
  );
});

test("рекомендация учитывает срок и завершение цели", () => {
  const g = {
    id: "g",
    title: "Цель",
    target: 10001,
    current: 0,
    deadline: "2026-03-01",
  };
  assert.equal(goalProgress(g, "2026-01-01").monthly, 5001);
  assert.equal(goalProgress(g, "2026-03-01").monthly, null);
  assert.equal(goalProgress({ ...g, current: 10001 }, "2026-03-01").monthly, 0);
});
