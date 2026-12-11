import { isSupportedCurrency } from "@/lib/currencies";

export function money(value: number | string, currency = "NGN") {
  if (!isSupportedCurrency(currency)) throw new Error(`Unsupported currency code: ${currency}`);
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(Number(value));
}

export function businessDate(value: Date, timezone = "UTC") {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: timezone }).format(value);
}
