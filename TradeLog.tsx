import { useEffect, useMemo, useState } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel, EmptyState } from "@/components/Shell";
import { TradeForm } from "@/components/TradeForm";
import {
  money,
  signedMoney,
  rMultiple,
  pct,
  shortDate,
  gradeTone,
  pnlTone,
  GRADES,
  PAIRS,
} from "@/lib/journal";
import { cn } from "@/lib/utils";

export default function TradeLog() {
  const search = useSearch();
  const [formOpen, setFormOpen] = useState(new URLSearchParams(search).get("new") === "1");

  // The header's "+ Log trade" is a link to /trades?new=1. When the page is
  // already mounted, the URL changes without a remount — so watch the param.
  useEffect(() => {
    if (new URLSearchParams(search).get("new") === "1") setFormOpen(true);
  }, [search]);
  const [filters, setFilters] = useState({ pair: "", direction: "", grade: "", from: "", to: "" });
  const [expanded, setExpanded] = useState<string | null>(null);

  const trades = trpc.trades.list.useQuery({
    limit: 500,
    pair: filters.pair || undefined,
    direction: (filters.direction || undefined) as "long" | "short" | undefined,
    grade: (filters.grade || undefined) as "A" | "B" | "C" | "D" | "F" | undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
  });
  const settings = trpc.settings.get.useQuery();
  const habits = trpc.habits.list.useQuery();
  const strategies = trpc.strategies.list.useQuery();

  const currency = settings.data?.accountCurrency ?? "USD";
  const rows = trades.data ?? [];

  const stats = useMemo(() => {
    const net = rows.reduce((s, t) => s + t.pnl - (t.fees ?? 0), 0);
    const wins = rows.filter((t) => t.pnl > 0).length;
    const r = rows.reduce((s, t) => s + (t.rMultiple ?? 0), 0);
    return {
      net,
      winRate: rows.length ? Math.round((wins / rows.length) * 100) : 0,
      totalR: r,
      count: rows.length,
    };
  }, [rows]);

  const habitName = (id: string) => habits.data?.find((h) => h.id === id)?.name ?? "";
  const strategyName = (id: string | null) => (id ? strategies.data?.find((s) => s.id === id)?.name ?? "—" : "—");

  const field = "rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12.5px] text-cream outline-none focus:border-[#C9A227]";

  return (
    <div>
      <PageHeader
        amharic="የንግድ መዝገብ"
        title="Trade Log"
        subtitle="Every fill, every feeling, every rule you kept or broke. Filter it, read it, learn from it."
        action={
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="rounded-sm bg-[#C9A227] px-4 py-2 text-[13px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]"
          >
            + Log trade
          </button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Trades shown</p>
          <p className="num mt-1 text-[22px] text-cream">{stats.count}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Net P/L</p>
          <p className={cn("num mt-1 text-[22px]", pnlTone(stats.net))}>{signedMoney(stats.net, currency)}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Win rate</p>
          <p className="num mt-1 text-[22px] text-[#C9A227]">{pct(stats.winRate)}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Total R</p>
          <p className={cn("num mt-1 text-[22px]", pnlTone(stats.totalR))}>{rMultiple(stats.totalR)}</p>
        </div>
      </div>

      <Panel className="mb-4">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Pair</label>
            <select className={field} value={filters.pair} onChange={(e) => setFilters({ ...filters, pair: e.target.value })}>
              <option value="">All pairs</option>
              {PAIRS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Direction</label>
            <select className={field} value={filters.direction} onChange={(e) => setFilters({ ...filters, direction: e.target.value })}>
              <option value="">Both</option>
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Grade</label>
            <select className={field} value={filters.grade} onChange={(e) => setFilters({ ...filters, grade: e.target.value })}>
              <option value="">All grades</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">From</label>
            <input type="date" className={field} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">To</label>
            <input type="date" className={field} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          </div>
          <button
            type="button"
            onClick={() => setFilters({ pair: "", direction: "", grade: "", from: "", to: "" })}
            className="rounded-sm border border-border px-2.5 py-1.5 text-[12px] text-muted-foreground hover:text-cream"
          >
            Clear
          </button>
        </div>
      </Panel>

      {trades.isLoading ? (
        <div className="h-64 animate-pulse rounded-lg bg-muted/30" />
      ) : rows.length === 0 ? (
        <EmptyState
          title={stats.count === 0 && !filters.pair && !filters.grade ? "No trades in the journal yet." : "No trades match these filters."}
          body={
            stats.count === 0 && !filters.pair && !filters.grade
              ? "Log the first one, or import a broker statement from the Data page. The log is the mirror — it only works if you are honest in it."
              : "Widen the date range or clear a filter. The trades are there; the filter is hiding them."
          }
          action={
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]"
            >
              + Log trade
            </button>
          }
        />
      ) : (
        <Panel>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-border/70 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Pair</th>
                  <th className="pb-2 font-medium">Dir</th>
                  <th className="pb-2 font-medium">Session</th>
                  <th className="pb-2 text-right font-medium">Entry</th>
                  <th className="pb-2 text-right font-medium">Exit</th>
                  <th className="pb-2 text-right font-medium">SL</th>
                  <th className="pb-2 text-right font-medium">Lots</th>
                  <th className="pb-2 font-medium">Grade</th>
                  <th className="pb-2 text-right font-medium">R</th>
                  <th className="pb-2 text-right font-medium">P/L</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <>
                    <tr
                      key={t.id}
                      className="cursor-pointer border-b border-border/40 hover:bg-white/[0.03]"
                      onClick={() => setExpanded(expanded === t.id ? null : t.id)}
                    >
                      <td className="py-2 text-muted-foreground">{shortDate(t.tradeDate)}</td>
                      <td className="py-2 font-medium text-cream">{t.pair}</td>
                      <td className={cn("py-2 capitalize", t.direction === "long" ? "text-[#7fc4a6]" : "text-[#e08a63]")}>
                        {t.direction}
                      </td>
                      <td className="py-2 text-muted-foreground">{t.session ?? "—"}</td>
                      <td className="num py-2 text-right text-muted-foreground">{t.entryPrice ?? "—"}</td>
                      <td className="num py-2 text-right text-muted-foreground">{t.exitPrice ?? "—"}</td>
                      <td className="num py-2 text-right text-muted-foreground">{t.stopLoss ?? "—"}</td>
                      <td className="num py-2 text-right text-muted-foreground">{t.lotSize ?? "—"}</td>
                      <td className="py-2">
                        {t.grade ? (
                          <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px]", gradeTone(t.grade))}>{t.grade}</span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td className="num py-2 text-right text-muted-foreground">{rMultiple(t.rMultiple)}</td>
                      <td className={cn("num py-2 text-right", pnlTone(t.pnl))}>{signedMoney(t.pnl, currency)}</td>
                      <td className="py-2 pl-2 text-right text-[10px] text-muted-foreground">{expanded === t.id ? "▲" : "▼"}</td>
                    </tr>
                    {expanded === t.id && (
                      <tr key={`${t.id}-detail`} className="border-b border-border/40 bg-[#0E3327]/60">
                        <td colSpan={12} className="px-3 py-3">
                          <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
                            <div className="space-y-2">
                              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12px]">
                                <span className="text-muted-foreground">
                                  Conviction <span className="text-cream">{t.conviction ?? "—"}/5</span>
                                </span>
                                <span className="text-muted-foreground">
                                  Rules{" "}
                                  <span className={t.ruleFollowed ? "text-[#7fc4a6]" : "text-[#e08a63]"}>
                                    {t.ruleFollowed ? "followed" : "broken"}
                                  </span>
                                </span>
                                <span className="text-muted-foreground">
                                  Strategy <span className="text-cream">{strategyName(t.strategyId)}</span>
                                </span>
                                <span className="text-muted-foreground">
                                  Before <span className="text-cream">{t.emotionBefore ?? "—"}</span>
                                </span>
                                <span className="text-muted-foreground">
                                  After <span className="text-cream">{t.emotionAfter ?? "—"}</span>
                                </span>
                                <span className="text-muted-foreground">
                                  Fees <span className="text-cream">{money(t.fees, currency)}</span>
                                </span>
                              </div>
                              {t.habitIds.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {t.habitIds.map((id) => (
                                    <span key={id} className="rounded-sm border border-border px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                                      {habitName(id)}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {t.mistakes && (
                                <p className="text-[12px] text-[#e08a63]">
                                  <span className="text-muted-foreground">Mistakes: </span>
                                  {t.mistakes}
                                </p>
                              )}
                              {t.notes && <p className="text-[12.5px] leading-relaxed text-muted-foreground">{t.notes}</p>}
                            </div>
                            {t.screenshotUrl && (
                              <a href={t.screenshotUrl} target="_blank" rel="noreferrer" className="block">
                                <img
                                  src={t.screenshotUrl}
                                  alt={`${t.pair} chart`}
                                  className="max-h-[220px] w-full rounded-sm border border-border object-cover"
                                />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <TradeForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
