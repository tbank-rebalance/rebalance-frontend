import { expect, test } from "@playwright/test";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Обзор" })).toBeVisible();
}
async function navigate(
  page: import("@playwright/test").Page,
  name: string,
  mobile: boolean,
) {
  await page
    .locator(mobile ? ".bottom-nav" : ".sidebar nav")
    .getByRole("button", { name })
    .click();
}

test("демо-сессия, бюджет, цель и пополнение сохраняются после перезагрузки", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile";
  await login(page);
  await navigate(page, "Бюджет", mobile);
  const monthButton = page.locator(".month-trigger");
  await monthButton.click();
  await expect(page.getByLabel("Выбор месяца")).toBeVisible();
  await page.getByLabel("Следующий год").click();
  await page.getByRole("button", { name: "янв.", exact: true }).click();
  await expect(page.getByText("Бюджет ещё не создан")).toBeVisible();
  await page.reload();
  await navigate(page, "Бюджет", mobile);
  await page.getByRole("button", { name: "Изменить бюджет" }).click();
  await page.getByLabel("Сумма, ₽").fill("120000");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить" })
    .click();
  await expect(
    page.getByText("120 000 ₽", { exact: true }).first(),
  ).toBeVisible();
  await navigate(page, "Цели", mobile);
  await page.getByRole("button", { name: "Новая цель" }).click();
  await page.getByLabel("Название").fill("Новый велосипед");
  await page.getByLabel("Целевая сумма, ₽").fill("10000");
  await page.getByLabel("Срок").fill("2099-12-31");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить" })
    .click();
  const goal = page.locator(".goal-row", { hasText: "Новый велосипед" });
  await expect(goal).toBeVisible();
  await goal.getByRole("button", { name: "Пополнить" }).click();
  await page.getByLabel("Сумма, ₽").fill("1250,50");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить" })
    .click();
  await expect(goal).toContainText("1 250,50");
  await page.reload();
  await navigate(page, "Цели", mobile);
  await expect(
    page.locator(".goal-row", { hasText: "Новый велосипед" }),
  ).toContainText("1 250,50");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("фильтры операций меняют список и график", async ({ page }, info) => {
  const mobile = info.project.name === "mobile";
  await login(page);
  await navigate(page, "Операции", mobile);
  if (mobile) await page.getByRole("button", { name: "Фильтры" }).click();
  await (mobile ? page.getByRole("dialog") : page.locator(".desktop-filter"))
    .getByRole("combobox", { name: "Тип" })
    .click();
  await page.getByRole("option", { name: "Возврат" }).click();
  await (mobile ? page.getByRole("dialog") : page.locator(".desktop-filter"))
    .getByRole("button", { name: "Применить" })
    .click();
  await expect(page.getByText("Возврат покупки")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Изменить категорию: Возврат покупки" }),
  ).toContainText("Продукты");
  await expect(page.getByText(/\d{4}-\d{2}-\d{2}/)).toHaveCount(0);
  await expect(page.getByText("Перекрёсток")).toHaveCount(0);
  await expect(page.getByText("Движение денег")).toBeVisible();
  await expect(page.getByLabel("Выбрать день на графике")).toBeVisible();
});

test("импорт и обновление профиля отражаются после перезагрузки", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile";
  await login(page);
  await navigate(page, "Операции", mobile);
  await page
    .getByRole("button", { name: "Импортировать", exact: true })
    .click();
  await page.getByRole("button", { name: "Импортировать демо" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Импортировано: 1" }),
  ).toBeVisible();
  await expect(page.getByText("Демо-импорт: покупка")).toBeVisible();
  await page
    .getByRole("button", { name: "Импортировать", exact: true })
    .click();
  await page.getByRole("button", { name: "Импортировать демо" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Импортировано: 0" }),
  ).toBeVisible();
  await navigate(page, "Профиль", mobile);
  await page.getByLabel("Имя", { exact: true }).fill("Мария");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Профиль обновлён", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await navigate(page, "Профиль", mobile);
  await expect(page.getByLabel("Имя", { exact: true })).toHaveValue("Мария");
  await page.getByRole("button", { name: "Тёмная" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("календарь и drawer закрываются клавишей Escape", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile";
  await login(page);
  await navigate(page, "Операции", mobile);
  if (mobile) await page.getByRole("button", { name: "Фильтры" }).click();
  const scope = mobile
    ? page.getByRole("dialog")
    : page.locator(".desktop-filter");
  await scope
    .getByRole("button", { name: /Начало|\d{2}\.\d{2}\.\d{4}/ })
    .click();
  await expect(page.getByRole("grid")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("grid")).toHaveCount(0);
  if (mobile) {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("данные обновляются в другой вкладке", async ({ browser }, info) => {
  const context = await browser.newContext({ ...info.project.use });
  const first = await context.newPage();
  const second = await context.newPage();
  await login(first);
  await second.goto("/");
  await expect(second.getByRole("heading", { name: "Обзор" })).toBeVisible();
  await navigate(first, "Профиль", info.project.name === "mobile");
  await first.getByLabel("Имя", { exact: true }).fill("Дарья");
  await first.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(second.getByText("Здравствуйте, Дарья")).toBeVisible();
  await context.close();
});
