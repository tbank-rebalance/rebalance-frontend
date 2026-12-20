import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDate, formatMonth } from "./date.ts";

test("даты и месяцы отображаются в российском формате", () => {
  assert.equal(formatDate("2026-02-01"), "01.02.2026");
  assert.match(formatMonth("2026-12"), /^декабрь 2026/);
});
