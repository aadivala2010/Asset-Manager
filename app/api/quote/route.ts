import { NextRequest } from "next/server";
import { CURRENCY_BY_SUFFIX, STOOQ_SUFFIX_MAP, type AssetType, type Quote } from "@/lib/market";

const cache = new Map<string, { data: Quote; ts: number }>();
const USER_AGENT = "Mozilla/5.0";
const YAHOO_HEADERS = {
  "User-Agent": USER_AGENT,
  Accept: "application/json,text/plain,*/*",
  "Accept-Language": "en-US,en;q=0.9",
};

let crumbState: { cookie: string; crumb: string; ts: number } | null = null;

function cleanNumber(value?: string | number | null) {
  if (typeof value === "number") return value;
  if (!value) return NaN;
  const parsed = Number(String(value).replace(/[^0-9.+-]/g, ""));
  return Number.isFinite(parsed) ? parsed : NaN;
}

function suffixFromSymbol(symbol: string) {
  if (!symbol.includes(".")) return "US";
  return symbol.split(".").pop()?.toUpperCase() ?? "US";
}

function currencyFromSymbol(symbol: string) {
  const suffix = suffixFromSymbol(symbol);
  return CURRENCY_BY_SUFFIX[suffix] ?? "USD";
}

function parseCsv(text: string) {
  return text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split(","));
}

function stooqSymbolForYahoo(symbol: string) {
  if (!symbol.includes(".")) return `${symbol.toLowerCase()}.us`;
  const [root, suffix] = symbol.split(".");
  const mapped = STOOQ_SUFFIX_MAP[suffix.toUpperCase()];
  return `${root.toLowerCase()}.${(mapped ?? suffix).toLowerCase()}`;
}

async function fetchYahooChart(symbol: string, crumb?: string, cookie?: string) {
  const query = crumb ? `&crumb=${encodeURIComponent(crumb)}` : "";
  const headers = cookie ? { ...YAHOO_HEADERS, Cookie: cookie } : YAHOO_HEADERS;
  const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];

  for (const host of hosts) {
    const res = await fetch(`https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d${query}`, {
      headers,
    });

    if (res.ok) {
      const data = (await res.json()) as {
        chart?: {
          result?: Array<{
            meta?: {
              regularMarketPrice?: number;
              chartPreviousClose?: number;
              previousClose?: number;
              shortName?: string;
              instrumentType?: string;
              currency?: string;
              exchangeName?: string;
            };
          }>;
        };
      };
      const meta = data.chart?.result?.[0]?.meta;
      const price = cleanNumber(meta?.regularMarketPrice);
      const previousPrice = cleanNumber(meta?.chartPreviousClose ?? meta?.previousClose ?? price);
      if (!Number.isFinite(price) || !Number.isFinite(previousPrice)) continue;
      return {
        symbol,
        name: meta?.shortName ?? symbol,
        price,
        previousPrice,
        instrumentType: meta?.instrumentType ?? "EQUITY",
        currency: meta?.currency ?? currencyFromSymbol(symbol),
        exchange: meta?.exchangeName,
      } satisfies Omit<Quote, "updatedAt">;
    }

    if (res.status !== 401 && res.status !== 429) {
      continue;
    }
  }

  return null;
}

function parseSetCookieHeaders(headers: Headers) {
  const getSetCookie = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const values = getSetCookie?.() ?? [];
  if (values.length) return values;
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

async function getYahooCrumb() {
  if (crumbState && Date.now() - crumbState.ts < 30 * 60 * 1000) {
    return crumbState;
  }

  const cookieRes = await fetch("https://fc.yahoo.com", { headers: YAHOO_HEADERS });
  const cookies = parseSetCookieHeaders(cookieRes.headers)
    .map((value) => value.split(";")[0])
    .filter(Boolean)
    .join("; ");

  const crumbRes = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: {
      ...YAHOO_HEADERS,
      Cookie: cookies,
    },
  });

  if (!crumbRes.ok) {
    return null;
  }

  const crumb = (await crumbRes.text()).trim();
  if (!crumb || crumb.length > 32) {
    return null;
  }

  crumbState = { cookie: cookies, crumb, ts: Date.now() };
  return crumbState;
}

async function fetchYahoo(symbol: string) {
  const firstPass = await fetchYahooChart(symbol);
  if (firstPass) return firstPass;

  const crumb = await getYahooCrumb();
  if (!crumb) return null;

  const retry = await fetchYahooChart(symbol, crumb.crumb, crumb.cookie);
  if (retry) return retry;

  crumbState = null;
  return null;
}

async function fetchStooq(symbol: string, type?: AssetType) {
  const stooqSymbol = stooqSymbolForYahoo(symbol);
  const currency = currencyFromSymbol(symbol);
  const liveRes = await fetch(`https://stooq.com/q/l/?s=${encodeURIComponent(stooqSymbol)}&f=sd2t2ohlcvn&h&e=csv`);
  if (!liveRes.ok) return null;

  const liveRows = parseCsv(await liveRes.text());
  const live = liveRows.at(-1);
  if (!live || live.length < 9) return null;

  const price = cleanNumber(live[6]);
  if (!Number.isFinite(price)) return null;

  const historyRes = await fetch(`https://stooq.com/q/d/l/?s=${encodeURIComponent(stooqSymbol)}&i=d&d1=20000101&d2=${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`);
  if (!historyRes.ok) return null;
  const historyRows = parseCsv(await historyRes.text());
  const history = historyRows.slice(1);
  const previousRow = history.at(-2) ?? history.at(-1);
  const previousPrice = previousRow ? cleanNumber(previousRow[4]) : price;

  return {
    symbol,
    name: live[8] || symbol,
    price,
    previousPrice: Number.isFinite(previousPrice) ? previousPrice : price,
    instrumentType: type === "crypto" ? "CRYPTOCURRENCY" : type === "fund" ? "MUTUALFUND" : "EQUITY",
    currency,
    exchange: suffixFromSymbol(symbol),
  } satisfies Omit<Quote, "updatedAt">;
}

async function fetchNasdaq(symbol: string, type?: AssetType) {
  const classes =
    type === "stock"
      ? ["stocks", "etf"]
      : type === "fund"
        ? ["mutualfunds", "etf"]
        : type === "crypto"
          ? ["crypto"]
          : ["stocks", "etf", "mutualfunds", "crypto"];

  for (const assetClass of classes) {
    const res = await fetch(`https://api.nasdaq.com/api/quote/${encodeURIComponent(symbol)}/info?assetclass=${assetClass}`, {
      headers: YAHOO_HEADERS,
    });
    if (!res.ok) continue;

    const data = (await res.json()) as {
      data?: {
        primaryData?: {
          lastSalePrice?: string;
          netChange?: string;
        };
        companyName?: string;
        assetClass?: string;
        currency?: string;
        exchange?: string;
      };
    };
    const primary = data.data?.primaryData;
    const price = cleanNumber(primary?.lastSalePrice);
    const change = cleanNumber(primary?.netChange);
    if (!Number.isFinite(price) || !Number.isFinite(change)) continue;

    return {
      symbol,
      name: data.data?.companyName ?? symbol,
      price,
      previousPrice: price - change,
      instrumentType:
        assetClass === "crypto"
          ? "CRYPTOCURRENCY"
          : assetClass === "mutualfunds"
            ? "MUTUALFUND"
            : assetClass === "etf"
              ? "ETF"
              : "EQUITY",
      currency: data.data?.currency ?? currencyFromSymbol(symbol),
      exchange: data.data?.exchange,
    } satisfies Omit<Quote, "updatedAt">;
  }

  return null;
}

async function lookup(symbol: string, type?: AssetType) {
  const isInternational = symbol.includes(".");
  if (!isInternational) {
    return (await fetchNasdaq(symbol, type)) || (await fetchStooq(symbol, type)) || (await fetchYahoo(symbol));
  }
  return (await fetchYahoo(symbol)) || (await fetchStooq(symbol, type));
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const symbol = (url.searchParams.get("symbol") ?? "").trim().toUpperCase();
  const type = url.searchParams.get("type")?.toLowerCase() as AssetType | undefined;

  if (!symbol) {
    return Response.json({ error: "Missing 'symbol'" }, { status: 400 });
  }

  const cached = cache.get(`${type ?? "any"}:${symbol}`);
  if (cached && Date.now() - cached.ts < 60_000) {
    return Response.json(cached.data, { headers: { "Cache-Control": "public, max-age=30" } });
  }

  const data = await lookup(symbol, type);
  if (!data) {
    return Response.json({ error: `"${symbol}" not found` }, { status: 404 });
  }

  const payload: Quote = {
    ...data,
    updatedAt: Date.now(),
  };

  cache.set(`${type ?? "any"}:${symbol}`, { data: payload, ts: Date.now() });

  return Response.json(payload, { headers: { "Cache-Control": "public, max-age=30" } });
}
