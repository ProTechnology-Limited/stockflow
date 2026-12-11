export const SUPPORTED_CURRENCY_CODES = [
  "AED", "AUD", "BRL", "CAD", "CHF", "CNY", "DKK", "EGP", "EUR", "GBP",
  "GHS", "HKD", "IDR", "INR", "JPY", "KES", "KRW", "MAD", "MXN", "NGN",
  "NOK", "NZD", "PHP", "PKR", "PLN", "RWF", "SAR", "SEK", "SGD", "THB",
  "TRY", "TZS", "UGX", "USD", "XAF", "XOF", "ZAR"
] as const;

export type SupportedCurrency = typeof SUPPORTED_CURRENCY_CODES[number];

export const BUSINESS_TIMEZONES = [
  "UTC", "Africa/Accra", "Africa/Cairo", "Africa/Johannesburg", "Africa/Lagos", "Africa/Nairobi",
  "America/Chicago", "America/Denver", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo",
  "America/Toronto", "America/Vancouver", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo",
  "Australia/Sydney", "Europe/Berlin", "Europe/London", "Europe/Paris", "Pacific/Auckland"
] as const;

export type BusinessTimezone = typeof BUSINESS_TIMEZONES[number];

export const CURRENCY_OPTIONS: ReadonlyArray<{ code: SupportedCurrency; name: string }> = [
  { code: "AED", name: "UAE dirham" },
  { code: "AUD", name: "Australian dollar" },
  { code: "BRL", name: "Brazilian real" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "CHF", name: "Swiss franc" },
  { code: "CNY", name: "Chinese yuan" },
  { code: "DKK", name: "Danish krone" },
  { code: "EGP", name: "Egyptian pound" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
  { code: "GHS", name: "Ghanaian cedi" },
  { code: "HKD", name: "Hong Kong dollar" },
  { code: "IDR", name: "Indonesian rupiah" },
  { code: "INR", name: "Indian rupee" },
  { code: "JPY", name: "Japanese yen" },
  { code: "KES", name: "Kenyan shilling" },
  { code: "KRW", name: "South Korean won" },
  { code: "MAD", name: "Moroccan dirham" },
  { code: "MXN", name: "Mexican peso" },
  { code: "NGN", name: "Nigerian naira" },
  { code: "NOK", name: "Norwegian krone" },
  { code: "NZD", name: "New Zealand dollar" },
  { code: "PHP", name: "Philippine peso" },
  { code: "PKR", name: "Pakistani rupee" },
  { code: "PLN", name: "Polish złoty" },
  { code: "RWF", name: "Rwandan franc" },
  { code: "SAR", name: "Saudi riyal" },
  { code: "SEK", name: "Swedish krona" },
  { code: "SGD", name: "Singapore dollar" },
  { code: "THB", name: "Thai baht" },
  { code: "TRY", name: "Turkish lira" },
  { code: "TZS", name: "Tanzanian shilling" },
  { code: "UGX", name: "Ugandan shilling" },
  { code: "USD", name: "US dollar" },
  { code: "XAF", name: "Central African CFA franc" },
  { code: "XOF", name: "West African CFA franc" },
  { code: "ZAR", name: "South African rand" }
];

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return (SUPPORTED_CURRENCY_CODES as readonly string[]).includes(value);
}
