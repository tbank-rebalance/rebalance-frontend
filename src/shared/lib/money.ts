/** Деньги хранятся как целые копейки, чтобы избежать ошибок округления. */
export function parseMoney(value: string): number {
  const input = value.trim().replace(",", ".");
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(input)) {
    throw new Error(
      "Введите сумму до 10 цифр и не более двух знаков после запятой",
    );
  }
  const [whole, fraction = ""] = input.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: value % 100 === 0 ? 0 : 2,
  }).format(value / 100);
}
