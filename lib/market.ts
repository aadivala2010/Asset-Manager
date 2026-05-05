export type AssetType = "stock" | "crypto" | "fund";

export interface Country {
  code: string;
  label: string;
  flag: string;
  suffix: string;
  currency: string;
}

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  previousPrice: number;
  instrumentType: string;
  currency: string;
  exchange?: string;
  updatedAt: number;
}

export interface WatchItem {
  id: string;
  symbol: string;
  type: AssetType;
  countryCode: string;
  createdAt: number;
}

export interface PortfolioItem extends WatchItem {
  shares: number;
  buyPrice: number;
}

export const COUNTRIES: Country[] = [
  { code: "US", label: "United States", flag: "🇺🇸", suffix: "", currency: "USD" },
  { code: "GB", label: "United Kingdom", flag: "🇬🇧", suffix: ".L", currency: "GBp" },
  { code: "DE", label: "Germany", flag: "🇩🇪", suffix: ".DE", currency: "EUR" },
  { code: "FR", label: "France", flag: "🇫🇷", suffix: ".PA", currency: "EUR" },
  { code: "NL", label: "Netherlands", flag: "🇳🇱", suffix: ".AS", currency: "EUR" },
  { code: "BE", label: "Belgium", flag: "🇧🇪", suffix: ".BR", currency: "EUR" },
  { code: "IT", label: "Italy", flag: "🇮🇹", suffix: ".MI", currency: "EUR" },
  { code: "ES", label: "Spain", flag: "🇪🇸", suffix: ".MC", currency: "EUR" },
  { code: "PT", label: "Portugal", flag: "🇵🇹", suffix: ".LS", currency: "EUR" },
  { code: "CH", label: "Switzerland", flag: "🇨🇭", suffix: ".SW", currency: "CHF" },
  { code: "SE", label: "Sweden", flag: "🇸🇪", suffix: ".ST", currency: "SEK" },
  { code: "FI", label: "Finland", flag: "🇫🇮", suffix: ".HE", currency: "EUR" },
  { code: "DK", label: "Denmark", flag: "🇩🇰", suffix: ".CO", currency: "DKK" },
  { code: "NO", label: "Norway", flag: "🇳🇴", suffix: ".OL", currency: "NOK" },
  { code: "IE", label: "Ireland", flag: "🇮🇪", suffix: ".IR", currency: "EUR" },
  { code: "AT", label: "Austria", flag: "🇦🇹", suffix: ".VI", currency: "EUR" },
  { code: "HK", label: "Hong Kong", flag: "🇭🇰", suffix: ".HK", currency: "HKD" },
  { code: "JP", label: "Japan", flag: "🇯🇵", suffix: ".T", currency: "JPY" },
  { code: "KR", label: "South Korea", flag: "🇰🇷", suffix: ".KS", currency: "KRW" },
  { code: "TW", label: "Taiwan", flag: "🇹🇼", suffix: ".TW", currency: "TWD" },
  { code: "AU", label: "Australia", flag: "🇦🇺", suffix: ".AX", currency: "AUD" },
  { code: "NZ", label: "New Zealand", flag: "🇳🇿", suffix: ".NZ", currency: "NZD" },
  { code: "CA", label: "Canada", flag: "🇨🇦", suffix: ".TO", currency: "CAD" },
  { code: "BR", label: "Brazil", flag: "🇧🇷", suffix: ".SA", currency: "BRL" },
  { code: "IN", label: "India", flag: "🇮🇳", suffix: ".NS", currency: "INR" },
  { code: "SG", label: "Singapore", flag: "🇸🇬", suffix: ".SI", currency: "SGD" },
  { code: "ZA", label: "South Africa", flag: "🇿🇦", suffix: ".JO", currency: "ZAR" },
];

export const COUNTRY_BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));

export const CURRENCY_BY_SUFFIX: Record<string, string> = {
  L: "GBp",
  DE: "EUR",
  PA: "EUR",
  AS: "EUR",
  BR: "EUR",
  MI: "EUR",
  MC: "EUR",
  LS: "EUR",
  SW: "CHF",
  ST: "SEK",
  HE: "EUR",
  CO: "DKK",
  OL: "NOK",
  IR: "EUR",
  VI: "EUR",
  HK: "HKD",
  T: "JPY",
  KS: "KRW",
  TW: "TWD",
  AX: "AUD",
  NZ: "NZD",
  TO: "CAD",
  SA: "BRL",
  NS: "INR",
  SI: "SGD",
  JO: "ZAR",
  US: "USD",
};

export const STOOQ_SUFFIX_MAP: Record<string, string> = {
  L: "uk",
  DE: "de",
  PA: "fr",
  AS: "nl",
  BR: "be",
  MI: "it",
  MC: "es",
  LS: "pt",
  SW: "ch",
  ST: "se",
  HE: "fi",
  CO: "dk",
  OL: "no",
  WA: "pl",
  PR: "cz",
  BD: "hu",
  VI: "at",
  IS: "tr",
  IR: "ie",
  HK: "hk",
  T: "jp",
  KS: "kr",
  KQ: "kr",
  SS: "cn",
  SZ: "cn",
  TW: "tw",
  AX: "au",
  NZ: "nz",
  TO: "ca",
  V: "ca",
  SA: "br",
  MX: "mx",
  BA: "ar",
  JO: "za",
  TA: "il",
  NS: "in",
  BO: "in",
  BK: "th",
  JK: "id",
  KL: "my",
  SI: "sg",
};

export function countryByCode(code: string) {
  return COUNTRY_BY_CODE.get(code.toUpperCase()) ?? COUNTRIES[0];
}

export function currencyForCountry(code: string) {
  return countryByCode(code).currency;
}

export function composeSymbol(raw: string, type: AssetType, countryCode: string) {
  const clean = raw.trim().toUpperCase();
  if (!clean) return clean;
  if (type === "crypto") return clean;
  if (clean.includes(".")) return clean;
  const country = countryByCode(countryCode);
  if (!country.suffix) return clean;
  return `${clean}${country.suffix}`;
}

export function formatMoney(value: number, currency = "USD"): string {
  if (!Number.isFinite(value)) return "\u2014";
  if (currency === "GBp") {
    const amount = new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
    return `${amount}p`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: currency === "JPY" || currency === "KRW" ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatChange(curr: number, prev: number) {
  const delta = curr - prev;
  const pct = prev === 0 ? 0 : (delta / prev) * 100;
  const sign: 1 | 0 | -1 = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  return { delta, pct, sign };
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: value >= 1000 ? 1 : 2,
  }).format(value);
}

export function sanitizeDecimalInput(raw: string) {
  const trimmed = raw.trim().replace(/\s+/g, "");
  if (!trimmed) return "";
  const lastDot = trimmed.lastIndexOf(".");
  const lastComma = trimmed.lastIndexOf(",");
  const separatorIndex = Math.max(lastDot, lastComma);
  if (separatorIndex === -1) return trimmed.replace(/[^\d]/g, "");
  const whole = trimmed.slice(0, separatorIndex).replace(/[^\d]/g, "");
  const fraction = trimmed.slice(separatorIndex + 1).replace(/[^\d]/g, "");
  return `${whole}.${fraction}`;
}

export function parseDecimalInput(raw: string) {
  const clean = sanitizeDecimalInput(raw);
  if (!clean || clean === ".") return NaN;
  return Number(clean);
}

export function makeId() {
  return Math.random().toString(36).slice(2, 10);
}

export function normalizeExchangeTag(exchange?: string, symbol?: string) {
  if (exchange) {
    const clean = exchange.replace(/[^a-z0-9]/gi, "").toUpperCase();
    if (clean) return clean;
  }
  if (!symbol) return "US";
  if (!symbol.includes(".")) return "US";
  const suffix = symbol.split(".").pop()?.toUpperCase() ?? "";
  const mapping: Record<string, string> = {
    NS: "NSE",
    L: "LSE",
    HK: "HKEX",
    T: "TSE",
    KS: "KRX",
    TW: "TPE",
    AX: "ASX",
    NZ: "NZX",
    TO: "TSX",
    SA: "B3",
    JO: "JSE",
  };
  return mapping[suffix] ?? (suffix || "US");
}
