"use client";

import Link from "next/link";
import { useQueryClient, useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type Dispatch,
  type HTMLAttributes,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  Globe,
  List,
  MoonStar,
  PieChart,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  SunMedium,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import {
  AssetType,
  COUNTRIES,
  Quote,
  WatchItem,
  PortfolioItem,
  composeSymbol,
  countryByCode,
  formatChange,
  formatCompact,
  formatMoney,
  formatPercent,
  makeId,
  normalizeExchangeTag,
  parseDecimalInput,
  sanitizeDecimalInput,
} from "@/lib/market";

const WATCHLIST_KEY = "tracker.watchlist.v1";
const PORTFOLIO_KEY = "tracker.portfolio.v1";
const LAST_SECTION_KEY = "tracker.lastSection.v1";

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function isBrowser() {
  return typeof window !== "undefined";
}

function usePersistentList<T>(key: string) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isBrowser()) return;
    try {
      const raw = window.localStorage.getItem(key);
      setItems(raw ? (JSON.parse(raw) as T[]) : []);
    } catch {
      setItems([]);
    } finally {
      setReady(true);
    }
  }, [key]);

  useEffect(() => {
    if (!ready || !isBrowser()) return;
    window.localStorage.setItem(key, JSON.stringify(items));
  }, [items, key, ready]);

  return [items, setItems, ready] as const;
}

function useQuotes(items: { symbol: string; type: AssetType }[]) {
  const queries = useQueries({
    queries: items.map((item) => ({
      queryKey: ["quote", item.symbol, item.type],
      queryFn: async () => {
        const res = await fetch(`/api/quote?symbol=${encodeURIComponent(item.symbol)}&type=${item.type}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Failed to fetch ${item.symbol}`);
        }
        return (await res.json()) as Quote;
      },
      refetchInterval: 30_000,
      staleTime: 20_000,
      retry: 1,
    })),
  }) as UseQueryResult<Quote, Error>[];

  return queries;
}

function usePulse(value: number) {
  const previous = useRef(value);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (!Number.isFinite(value) || previous.current === value) {
      previous.current = value;
      return;
    }
    setFlash(value > previous.current ? "up" : "down");
    const timer = window.setTimeout(() => setFlash(null), 200);
    previous.current = value;
    return () => window.clearTimeout(timer);
  }, [value]);

  return flash;
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}

function useEscapeKey(onClose?: () => void, active = true) {
  useEffect(() => {
    if (!active || !onClose) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, onClose]);
}

function TrendIcon({ sign }: { sign: 1 | 0 | -1 }) {
  if (sign > 0) return <ArrowUpRight className="h-4 w-4" />;
  if (sign < 0) return <ArrowDownRight className="h-4 w-4" />;
  return <div className="h-4 w-4 rounded-full border border-border" />;
}

function Button({
  children,
  className,
  variant = "primary",
  type,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "soft" | "danger";
}) {
  return (
    <button
      {...props}
      type={type ?? "button"}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200 ease-smooth active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground shadow-glow hover:brightness-105",
        variant === "soft" && "bg-secondary text-foreground hover:bg-muted",
        variant === "ghost" && "bg-transparent text-foreground hover:bg-secondary",
        variant === "danger" && "bg-danger text-white hover:brightness-105",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Card({ children, className }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-[var(--radius)] border border-border bg-card text-foreground shadow-soft", className)}
    >
      {children}
    </div>
  );
}

function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const current = mounted ? (theme === "system" ? resolvedTheme ?? "light" : theme ?? "light") : "light";

  return (
    <Button variant="ghost" onClick={() => setTheme(current === "dark" ? "light" : "dark")} className="px-3">
      {mounted ? current === "dark" ? <MoonStar className="h-4 w-4" /> : <SunMedium className="h-4 w-4" /> : <span className="h-4 w-4" aria-hidden="true" />}
      <span className="hidden sm:inline">Theme</span>
    </Button>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid rounded-[var(--radius)] bg-secondary p-1", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-[calc(var(--radius)-4px)] px-3 py-2 text-sm font-medium transition-all duration-200",
            value === option.value ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">{subtitle}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

function Navigation({ section }: { section: "watchlist" | "portfolio" | "settings" }) {
  const items = [
    { href: "/watchlist", label: "Watchlist", icon: List },
    { href: "/portfolio", label: "Portfolio", icon: PieChart },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <>
      <div className="sticky top-0 z-30 hidden border-b border-border/70 bg-background/90 backdrop-blur md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pb-4 pt-[calc(env(safe-area-inset-top)+1rem)] lg:px-6 lg:pt-[calc(env(safe-area-inset-top)+1rem)]">
          <div>
            <div className="text-sm font-semibold">Market Tracker</div>
            <div className="text-xs text-muted-foreground">Live global markets</div>
          </div>
          <div className="flex items-center gap-2">
            {items.map((item) => {
              const Icon = item.icon;
              const active = item.href.endsWith(section);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-200",
                    active ? "bg-primary text-primary-foreground shadow-glow" : "hover:bg-secondary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <ThemeToggle />
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-2 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.href.endsWith(section);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs font-medium transition-all duration-200",
                  active ? "bg-primary text-primary-foreground shadow-glow" : "text-muted-foreground hover:bg-secondary",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="grid gap-6 p-6 text-center md:p-10">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-accent text-accent-foreground">
          <Sparkles className="h-9 w-9" />
        </div>
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
        </div>
        {action ? <div>{action}</div> : null}
      </div>
    </Card>
  );
}

function AssetCard({
  item,
  quote,
  onRemove,
  shares,
  buyPrice,
}: {
  item: WatchItem | PortfolioItem;
  quote?: Quote;
  onRemove: (id: string) => void;
  shares?: number;
  buyPrice?: number;
}) {
  const current = quote?.price ?? 0;
  const previous = quote?.previousPrice ?? current;
  const change = formatChange(current, previous);
  const flash = usePulse(current);
  const isPositive = change.sign >= 0;
  const marketValue = shares ? shares * current : 0;
  const cost = shares && buyPrice ? shares * buyPrice : 0;
  const kind = item.type === "stock" ? "Stock" : item.type === "crypto" ? "Crypto" : "Fund";

  return (
    <Card className={cn("overflow-hidden transition-transform duration-200 hover:-translate-y-0.5", flash && "animate-pulseFlash")}>
      <div className="flex items-start justify-between gap-4 p-4 md:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-lg font-semibold tracking-tight">{quote?.symbol ?? item.symbol}</div>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {kind}
            </span>
            <span className="rounded-full border border-border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {normalizeExchangeTag(quote?.exchange, quote?.symbol ?? item.symbol)}
            </span>
          </div>
          <div className="mt-1 text-sm text-muted-foreground">{quote?.name ?? "Loading live quote..."}</div>

          <div className="mt-4 flex items-end gap-3">
            <div>
              <div className="text-2xl font-semibold tracking-tight md:text-[1.75rem]">
                {quote ? formatMoney(current, quote.currency) : "\u2014"}
              </div>
              <div className={cn("mt-1 flex items-center gap-1 text-sm font-medium", isPositive ? "text-success" : "text-danger")}>
                <TrendIcon sign={change.sign} />
                <span>{quote ? `${formatMoney(Math.abs(change.delta), quote.currency)} (${formatPercent(change.pct)})` : "Waiting for quote"}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          {quote?.currency ? <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">{quote.currency}</span> : null}
          <Button
            variant="ghost"
            onClick={() => onRemove(item.id)}
            className="h-10 w-10 rounded-full px-0 text-muted-foreground hover:text-danger"
            aria-label="Remove asset"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {"shares" in item ? (
        <div className="grid grid-cols-3 gap-3 border-t border-border bg-secondary/30 p-4 text-sm md:p-5">
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Shares</div>
            <div className="mt-1 font-medium">{formatCompact(shares ?? 0)}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Market value</div>
            <div className="mt-1 font-medium">{quote ? formatMoney(marketValue, quote.currency) : "\u2014"}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">P/L</div>
            <div className={cn("mt-1 font-medium", isPositive ? "text-success" : "text-danger")}>
              {quote ? `${formatMoney(marketValue - cost, quote.currency)} ${formatPercent(cost ? ((marketValue - cost) / cost) * 100 : 0)}` : "\u2014"}
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function LandingView() {
  return (
    <main className="min-h-[100svh] overflow-x-hidden bg-background text-foreground">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.12),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.08),transparent_30%)]" />
      <div className="mx-auto flex min-h-[100svh] max-w-6xl flex-col px-4 pb-5 pt-0 md:px-6 md:pb-8 md:pt-8">
        <div className="flex items-center justify-end">
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-start md:items-center">
          <section className="grid w-full gap-10 pt-2 pb-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-12 md:py-10">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft">
                <Globe className="h-3.5 w-3.5 text-primary" />
                Market Tracker
              </div>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground md:text-6xl">
                Track stocks, crypto, and funds across global markets \u2014 live.
              </h1>
              <p className="mt-4 text-base leading-7 text-muted-foreground md:text-lg">
                A polished mobile-first tracker with watchlists, portfolio P/L, and fast global lookups.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/watchlist"
                  className="inline-flex items-center justify-center gap-2 rounded-[var(--radius)] bg-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-glow transition-all duration-200 hover:brightness-105"
                >
                  Get started
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              {[
                { title: "Live prices", body: "Real-time quotes with smooth 30s polling and color-coded change." },
                { title: "Watchlist + Portfolio", body: "Track symbols or holdings with live market value and P/L." },
                { title: "Global markets", body: "27 exchanges supported across the US, UK, India, Japan, Hong Kong, and more." },
              ].map((tile) => {
                const Icon = tile.title === "Live prices" ? RefreshCw : tile.title === "Watchlist + Portfolio" ? WalletCards : Building2;
                return (
                  <Card key={tile.title} className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-semibold">{tile.title}</h2>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">{tile.body}</p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

type SectionName = "watchlist" | "portfolio" | "settings";

export function TrackerView({ section }: { section: SectionName }) {
  const queryClient = useQueryClient();
  const [watchlist, setWatchlist] = usePersistentList<WatchItem>(WATCHLIST_KEY);
  const [portfolio, setPortfolio] = usePersistentList<PortfolioItem>(PORTFOLIO_KEY);
  const watchQuotes = useQuotes(watchlist);
  const portfolioQuotes = useQuotes(portfolio);
  const [sheet, setSheet] = useState<null | "watch" | "portfolio">(null);
  const isDesktop = useMediaQuery("(min-width: 768px)");

  useEffect(() => {
    if (!isBrowser()) return;
    window.localStorage.setItem(LAST_SECTION_KEY, section);
  }, [section]);

  useLockBodyScroll(Boolean(sheet));
  useEscapeKey(() => setSheet(null), Boolean(sheet));

  const headerAction =
    section === "watchlist" ? (
      <div className="flex items-center gap-2">
        <Button variant="soft" onClick={() => queryClient.invalidateQueries({ queryKey: ["quote"] })}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
        <Button onClick={() => setSheet("watch")}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
    ) : section === "portfolio" ? (
      <Button onClick={() => setSheet("portfolio")}>
        <Plus className="h-4 w-4" />
        Add holding
      </Button>
    ) : null;

  const content =
    section === "watchlist" ? (
      <WatchlistScreen
        watchlist={watchlist}
        setWatchlist={setWatchlist}
        watchQuotes={watchQuotes}
        onAdd={() => setSheet("watch")}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ["quote"] })}
      />
    ) : section === "portfolio" ? (
      <PortfolioScreen
        portfolio={portfolio}
        setPortfolio={setPortfolio}
        portfolioQuotes={portfolioQuotes}
        onAdd={() => setSheet("portfolio")}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ["quote"] })}
      />
    ) : (
      <SettingsScreen watchlist={watchlist} portfolio={portfolio} setWatchlist={setWatchlist} setPortfolio={setPortfolio} />
    );

  return (
    <main className="min-h-[100svh] overflow-x-hidden bg-background text-foreground touch-pan-y">
      <Navigation section={section} />
      <div className="mx-auto max-w-6xl px-4 pb-32 pt-[calc(env(safe-area-inset-top)+1rem)] md:px-6 md:pb-16 md:pt-6">
        <div className="mb-6 md:mb-8">
          <ScreenHeader
            title={section === "watchlist" ? "Watchlist" : section === "portfolio" ? "Portfolio" : "Settings"}
            subtitle={
              section === "watchlist"
                ? "Keep tabs on assets with live quotes and real time data."
                : section === "portfolio"
                  ? "See your positions, market value, and live profit or loss at a glance."
                  : "Tune appearance, review totals, and reset the app if you need a fresh start."
            }
            action={isDesktop ? headerAction : null}
          />
        </div>
        {content}
      </div>

      {!isDesktop && section !== "settings" ? (
        <Button
          onClick={() => setSheet(section === "portfolio" ? "portfolio" : "watch")}
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] right-4 z-30 h-14 w-14 rounded-full p-0 shadow-glow"
          aria-label={section === "portfolio" ? "Add holding" : "Add asset"}
        >
          <Plus className="h-5 w-5" />
        </Button>
      ) : null}

      {sheet ? (
        <AddAssetSheet
          mode={sheet}
          open={Boolean(sheet)}
          onClose={() => setSheet(null)}
          onSaved={(item) => {
            if (sheet === "watch") {
              setWatchlist((items) => [...items, item as WatchItem]);
            } else {
              setPortfolio((items) => [...items, item as PortfolioItem]);
            }
          }}
        />
      ) : null}
    </main>
  );
}

function WatchlistScreen({
  watchlist,
  setWatchlist,
  watchQuotes,
  onAdd,
  onRefresh,
}: {
  watchlist: WatchItem[];
  setWatchlist: Dispatch<SetStateAction<WatchItem[]>>;
  watchQuotes: UseQueryResult<Quote, Error>[];
  onAdd: () => void;
  onRefresh: () => void;
}) {
  return (
    <div className="grid gap-4">
      {!watchlist.length ? (
        <EmptyState
          title="Your watchlist is empty"
          body="Add a stock, crypto, or fund to start tracking live prices."
          action={<Button onClick={onAdd}>Add your first asset</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {watchlist.map((item, index) => (
            <AssetCard
              key={item.id}
              item={item}
              quote={watchQuotes[index]?.data}
              onRemove={(id) => setWatchlist((items) => items.filter((entry) => entry.id !== id))}
            />
          ))}
        </div>
      )}
      <div className="flex justify-end md:hidden">
        <Button variant="soft" onClick={onRefresh}>
          <RefreshCw className="h-4 w-4" />
          Refresh prices
        </Button>
      </div>
    </div>
  );
}

function PortfolioScreen({
  portfolio,
  setPortfolio,
  portfolioQuotes,
  onAdd,
  onRefresh,
}: {
  portfolio: PortfolioItem[];
  setPortfolio: Dispatch<SetStateAction<PortfolioItem[]>>;
  portfolioQuotes: UseQueryResult<Quote, Error>[];
  onAdd: () => void;
  onRefresh: () => void;
}) {
  const holdings = portfolio.map((item, index) => ({
    item,
    quote: portfolioQuotes[index]?.data,
  }));

  const loaded = holdings.filter((holding) => holding.quote);
  const allLoaded = portfolio.length > 0 && loaded.length === portfolio.length;
  const currencies = new Set(loaded.map((holding) => holding.quote?.currency ?? ""));
  const singleCurrency = allLoaded && currencies.size === 1 ? loaded[0]?.quote?.currency ?? "USD" : null;
  const totalValue = allLoaded ? loaded.reduce((sum, holding) => sum + holding.item.shares * (holding.quote?.price ?? 0), 0) : 0;
  const totalCost = allLoaded ? loaded.reduce((sum, holding) => sum + holding.item.shares * holding.item.buyPrice, 0) : 0;
  const totalDelta = totalValue - totalCost;
  const totalPct = totalCost ? (totalDelta / totalCost) * 100 : 0;
  const profitable = totalDelta >= 0;

  return (
    <div className="grid gap-4">
      {portfolio.length ? (
        <Card className="p-5">
          <div className="grid gap-3 md:grid-cols-4">
            <StatBlock label="Total value" value={singleCurrency ? formatMoney(totalValue, singleCurrency) : "\u2014"} />
            <StatBlock label="Total cost" value={singleCurrency ? formatMoney(totalCost, singleCurrency) : "\u2014"} />
            <StatBlock
              label="P/L"
              value={singleCurrency ? formatMoney(Math.abs(totalDelta), singleCurrency) : "\u2014"}
              accent={profitable ? "text-success" : "text-danger"}
            />
            <StatBlock label="% P/L" value={singleCurrency ? formatPercent(totalPct) : "\u2014"} accent={profitable ? "text-success" : "text-danger"} />
          </div>
          {portfolio.length > 0 && !singleCurrency ? (
            <p className="mt-3 text-sm text-muted-foreground">Mixed currencies detected. Totals are shown only when all holdings share a currency.</p>
          ) : null}
        </Card>
      ) : null}

      {!portfolio.length ? (
        <EmptyState
          title="No holdings yet"
          body="Add a position to see live market value and profit or loss."
          action={<Button onClick={onAdd}>Add your first holding</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {holdings.map((holding, index) => (
            <AssetCard
              key={holding.item.id}
              item={holding.item}
              quote={holding.quote}
              shares={holding.item.shares}
              buyPrice={holding.item.buyPrice}
              onRemove={(id) => setPortfolio((items) => items.filter((entry) => entry.id !== id))}
            />
          ))}
        </div>
      )}

      <div className="flex justify-end md:hidden">
        <Button variant="soft" onClick={onRefresh}>
          <RefreshCw className="h-4 w-4" />
          Refresh prices
        </Button>
      </div>
    </div>
  );
}

function StatBlock({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-secondary/60 p-4">
      <div className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{label}</div>
      <div className={cn("mt-2 text-lg font-semibold md:text-xl", accent)}>{value}</div>
    </div>
  );
}

function SettingsScreen({
  watchlist,
  portfolio,
  setWatchlist,
  setPortfolio,
}: {
  watchlist: WatchItem[];
  portfolio: PortfolioItem[];
  setWatchlist: Dispatch<SetStateAction<WatchItem[]>>;
  setPortfolio: Dispatch<SetStateAction<PortfolioItem[]>>;
}) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const currentTheme = mounted ? (theme === "system" ? resolvedTheme ?? "light" : theme ?? "light") : "light";
  const markets = new Set([...watchlist.map((item) => item.countryCode), ...portfolio.map((item) => item.countryCode)]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const resetAll = () => {
    if (!window.confirm("Reset all saved watchlist and portfolio data?")) return;
    window.localStorage.removeItem(WATCHLIST_KEY);
    window.localStorage.removeItem(PORTFOLIO_KEY);
    window.localStorage.removeItem(LAST_SECTION_KEY);
    setWatchlist([]);
    setPortfolio([]);
    window.location.reload();
  };

  return (
    <div className="grid gap-4">
      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="text-base font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose how the app looks on this device.</p>
          </div>
          <Segmented
            value={currentTheme === "dark" ? "dark" : "light"}
            onChange={(value) => setTheme(value)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            className="w-full md:w-[240px]"
          />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold">Overview</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <StatBlock label="Watching" value={`${watchlist.length} assets`} />
          <StatBlock label="Holding" value={`${portfolio.length} positions`} />
          <StatBlock label="Markets" value={`${markets.size} markets`} />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold">Data</h2>
        <p className="mt-1 text-sm text-muted-foreground">Resetting clears everything saved in this browser.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="danger" onClick={resetAll}>
            Reset all data
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold">About</h2>
        <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
          <div>Version: 1.0.0</div>
          <a href="https://github.com/your-org/market-tracker" target="_blank" rel="noreferrer" className="text-primary hover:underline">
            GitHub repository
          </a>
        </div>
      </Card>
    </div>
  );
}

function CountryPicker({
  open,
  onClose,
  value,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  onSelect: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  useLockBodyScroll(open);
  useEscapeKey(onClose, open);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return COUNTRIES.filter((country) => {
      if (!search) return true;
      return country.label.toLowerCase().includes(search) || country.code.toLowerCase().includes(search);
    });
  }, [query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm md:p-4">
      <div className="flex h-[100svh] w-full items-end md:items-center md:justify-center">
        <div className="flex max-h-[100svh] w-full flex-col overflow-hidden rounded-t-[24px] border border-border bg-card shadow-soft md:mx-auto md:max-h-[80dvh] md:max-w-xl md:rounded-[calc(var(--radius)+6px)]">
          <div className="flex items-center justify-between border-b border-border p-4">
            <div>
              <h3 className="text-base font-semibold">Choose country</h3>
              <p className="text-sm text-muted-foreground">Search by country name or code.</p>
            </div>
            <Button variant="ghost" onClick={onClose} className="px-3">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="border-b border-border p-4">
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 focus-within:border-primary">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search countries"
                autoComplete="off"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
            {filtered.map((country) => {
              const active = country.code === value;
              return (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => {
                    onSelect(country.code);
                    onClose();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors",
                    active ? "bg-accent text-accent-foreground" : "hover:bg-secondary",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-xl">{country.flag}</span>
                    <div className="min-w-0">
                      <div className="font-medium">{country.label}</div>
                      <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        {country.code} {country.suffix ? `• ${country.suffix}` : "• US"}
                      </div>
                    </div>
                  </div>
                  {active ? <Check className="h-4 w-4 text-primary" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function AddAssetSheet({
  mode,
  open,
  onClose,
  onSaved,
}: {
  mode: "watch" | "portfolio";
  open: boolean;
  onClose: () => void;
  onSaved: (item: WatchItem | PortfolioItem) => void;
}) {
  const [type, setType] = useState<AssetType>("stock");
  const [countryCode, setCountryCode] = useState("US");
  const [symbol, setSymbol] = useState("");
  const [shares, setShares] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useLockBodyScroll(open);
  useEscapeKey(onClose, open);

  useEffect(() => {
    if (!open) return;
    setType("stock");
    setCountryCode("US");
    setSymbol("");
    setShares("");
    setBuyPrice("");
    setError("");
    setSaving(false);
  }, [open]);

  const clean = symbol.trim().toUpperCase();
  const composed = composeSymbol(clean, type, countryCode);
  const country = countryByCode(countryCode);
  const preview =
    type === "crypto"
      ? "Crypto is global - country does not apply."
      : clean && country.code !== "US"
        ? `Looking up ${composed} on ${country.flag} ${country.label}.`
        : "";

  const submit = async () => {
    const normalized = composeSymbol(symbol, type, countryCode);
    if (!normalized) {
      setError("Symbol is required.");
      return;
    }
    let parsedShares = 0;
    let parsedBuy = 0;
    if (mode === "portfolio") {
      parsedShares = parseDecimalInput(shares);
      parsedBuy = parseDecimalInput(buyPrice);
      if (!Number.isFinite(parsedShares) || parsedShares <= 0 || !Number.isFinite(parsedBuy) || parsedBuy <= 0) {
        setError("Shares and buy price must be positive numbers.");
        return;
      }
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/quote?symbol=${encodeURIComponent(normalized)}&type=${type}`);
      if (!res.ok) {
        if (res.status === 404) {
          setError("Symbol not found.");
          return;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Unable to resolve symbol.");
      }
      await res.json();

      const base = {
        id: makeId(),
        symbol: normalized,
        type,
        countryCode,
        createdAt: Date.now(),
      };

      if (mode === "watch") {
        onSaved(base);
      } else {
        onSaved({
          ...base,
          shares: parsedShares,
          buyPrice: parsedBuy,
        } as PortfolioItem);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm">
        <div className="absolute inset-x-0 bottom-0 md:inset-0 md:grid md:place-items-center">
          <div className="flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-[24px] border border-border bg-card shadow-soft md:mx-4 md:max-w-2xl md:rounded-[28px]">
            <form
              className="flex flex-1 flex-col"
              autoComplete="off"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <div className="flex items-center justify-between border-b border-border p-4 md:p-5">
                <div>
                  <h3 className="text-lg font-semibold">{mode === "watch" ? "Add to watchlist" : "Add holding"}</h3>
                  <p className="text-sm text-muted-foreground">Search any live market symbol and save it locally.</p>
                </div>
                <Button type="button" variant="ghost" onClick={onClose} className="px-3">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 md:p-5">
                <div className="grid gap-4 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
                  <div>
                    <div className="mb-2 text-sm font-medium">Type</div>
                    <Segmented
                      value={type}
                      onChange={setType}
                      options={[
                        { value: "stock", label: "Stocks" },
                        { value: "crypto", label: "Crypto" },
                        { value: "fund", label: "Funds" },
                      ]}
                    />
                  </div>

                  <div className="grid gap-2">
                    <div className="text-sm font-medium">Country</div>
                    {type === "crypto" ? (
                      <div className="rounded-2xl border border-border bg-secondary p-3 text-sm text-muted-foreground">
                        Crypto is global - country does not apply.
                      </div>
                    ) : (
                      <Button type="button" variant="soft" onClick={() => setPickerOpen(true)} className="justify-between px-4">
                        <span className="flex items-center gap-2">
                          <span>{country.flag}</span>
                          <span>{country.label}</span>
                        </span>
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm font-medium" htmlFor="symbol">
                      Symbol
                    </label>
                    <div className="rounded-2xl border border-border bg-background px-4 py-3 transition-colors focus-within:border-primary">
                      <input
                        id="symbol"
                        name="market-tracker-symbol"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        inputMode="text"
                        value={symbol}
                        onChange={(event) => setSymbol(event.target.value)}
                        className="w-full bg-transparent text-base outline-none md:text-sm"
                      />
                    </div>
                    {preview ? <div className="text-sm text-muted-foreground">{preview}</div> : null}
                  </div>

                  {mode === "portfolio" ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="grid gap-2">
                        <label className="text-sm font-medium" htmlFor="shares">
                          Shares
                        </label>
                        <div className="rounded-2xl border border-border bg-background px-4 py-3 focus-within:border-primary">
                          <input
                            id="shares"
                            name="market-tracker-shares"
                            type="text"
                            inputMode="decimal"
                            pattern="[0-9]*[.,]?[0-9]*"
                            autoComplete="off"
                            spellCheck={false}
                            value={shares}
                            onChange={(event) => setShares(sanitizeDecimalInput(event.target.value))}
                            className="w-full bg-transparent text-base outline-none md:text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-2">
                        <label className="text-sm font-medium" htmlFor="buyPrice">
                          Buy price
                        </label>
                        <div className="rounded-2xl border border-border bg-background px-4 py-3 focus-within:border-primary">
                          <input
                            id="buyPrice"
                            name="market-tracker-buy-price"
                            type="text"
                            inputMode="decimal"
                            pattern="[0-9]*[.,]?[0-9]*"
                            autoComplete="off"
                            spellCheck={false}
                            value={buyPrice}
                            onChange={(event) => setBuyPrice(sanitizeDecimalInput(event.target.value))}
                            className="w-full bg-transparent text-base outline-none md:text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {error ? (
                    <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
                  ) : null}

                  <div className="flex flex-col gap-3 pt-2 md:flex-row">
                    <Button type="submit" disabled={saving} className="md:flex-1">
                      {saving ? "Saving..." : mode === "watch" ? "Add to watchlist" : "Add holding"}
                    </Button>
                    <Button type="button" variant="soft" onClick={onClose} className="md:px-6">
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      <CountryPicker open={pickerOpen} onClose={() => setPickerOpen(false)} value={countryCode} onSelect={setCountryCode} />
    </>
  );
}

export { LandingView };
