import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { api } from "../api/index.ts";

test("параллельные повторы пополнения зачисляются один раз", async () => {
  await api.reset();
  await api.login("demo@example.com", "demo1234");
  await Promise.all([
    api.contribute("g1", 100, "same-key"),
    api.contribute("g1", 100, "same-key"),
  ]);
  const state = await api.state();
  assert.equal(state?.goals.find((goal) => goal.id === "g1")?.current, 6800100);
  await assert.rejects(() => api.contribute("g1", 101, "same-key"));
  assert.equal(
    (await api.state())?.goals.find((goal) => goal.id === "g1")?.current,
    6800100,
  );
});

test("бюджет нельзя уменьшить ниже суммы лимитов", async () => {
  await api.reset();
  await api.login("demo@example.com", "demo1234");
  const before = await api.state();
  const budget = before!.budgets[0];
  await assert.rejects(() => api.saveBudget(budget.month, 1));
  assert.equal((await api.state())?.budgets[0].total, budget.total);
});

test("моковый API отвечает не раньше одной секунды", async () => {
  const started = performance.now();
  await api.state();
  assert.ok(performance.now() - started >= 950);
});
