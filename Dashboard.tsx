import { useMemo, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel, Stat, EmptyState } from "@/components/Shell";
import { MonthCalendar } from "@/components/MonthCalendar";
import {
  money,
  signedMoney,
  rMultiple,
  pct,
  monthLabel,
  WEEKDAYS,
  gradeTone,
  pnlTone,
  shortDate,
} from "@/lib/journal";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const analytics = trpc.analytics.get.useQuery();
  const trades = trpc.trades.list.useQuery({ limit: 500 });
  const noTrade = trpc.noTrade.list.useQuery();

  const a = analytics.data;
  const currency = a?.settings.accountCurrency ?? "USD";

  const monthTrades = useMemo(() => {
    const prefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    return (trades.data ?? []).filter((t) => t.tradeDate.startsWith(prefix));
  }, [trades.data, cursor]);

  const monthNoTrade = useMemo(() => {
    const prefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    return (noTrade.data ?? []).filter((d) => d.day.startsWith(prefix));
  }, [noTrade.data, cursor]);

  const monthPnl = monthTrades.reduce((s, t) => s + t.pnl, 0);
  const monthR = monthTrades.reduce((s, t) => s + (t.rMultiple ?? 0), 0);
  const monthWins = monthTrades.filter((t) => t.pnl > 0).length;
  const monthWinRate = monthTrades.length ? Math.round((monthWins / monthTrades.length) * 100) : 0;

  const selectedTrades = selectedDay
    ? (trades.data ?? []).filter((t) => t.tradeDate === selectedDay)
    : [];

  const maxWeekday = Math.max(1, ...(a?.weekday ?? []).map((w) => Math.abs(w.pnl)));
  const totalGrades = (a?.grades ?? []).reduce((s, g) => s + g.count, 0);

  const loading = analytics.isLoading || trades.isLoading;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-64 animate-pulse rounded-sm bg-muted/60" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-muted/40" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-lg bg-muted/30" />
      </div>
    );
  }

  if (analytics.isError) {
    return (
      <Panel title="The journal could not load">
        <p className="text-[13px] text-muted-foreground">
          The database did not answer. Reload the page; if it keeps failing, the journal's database needs a look.
        </p>
      </Panel>
    );
  }

  const hasData = (a?.totals.trades ?? 0) > 0;

  return (
    <div>
      <PageHeader
        amharic="ዳሽቦርድ · የወሩ ሁኔታ"
        title="The month, honestly."
        subtitle="Every trade, every no-trade day, every rule you broke. No fluff — the numbers are the numbers."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="rounded-sm border border-border px-2.5 py-1.5 text-[12px] text-muted-foreground hover:border-[#C9A227]/60 hover:text-cream"
            >
              ←
            </button>
            <span className="min-w-[130px] text-center font-display text-[14px] text-cream">
              {monthLabel(cursor)}
            </span>
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              className="rounded-sm border border-border px-2.5 py-1.5 text-[12px] text-muted-foreground hover:border-[#C9A227]/60 hover:text-cream"
            >
              →
            </button>
          </div>
        }
      />

      {!hasData ? (
        <div className="space-y-4">
          <EmptyState
            title="The journal is empty. That is the honest starting point."
            body="Log your first trade — pair, direction, entry, exit, stop, lot, and how you felt before and after. Grade the execution, not the outcome. Then the calendar, the habits and the cost of your mistakes start telling the truth."
            action={
              <Link
                href="/trades?new=1"
                className="inline-block rounded-sm bg-[#C9A227] px-4 py-2 text-[13px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]"
              >
                Log the first trade
              </Link>
            }
          />
          <div className="grid gap-3 md:grid-cols-3">
            <Panel title="Import what you already have" amharic="ዳታ አስገባ">
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                MT4/MT5 statement, a generic CSV, or a Notion export — map the columns once and the history lands.
              </p>
              <Link href="/data" className="mt-3 inline-block text-[12.5px] text-[#C9A227] hover:underline">
                Open Data →
              </Link>
            </Panel>
            <Panel title="Write your rules down" amharic="ስትራቴጂ">
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                A strategy with written rules is the only way to measure adherence. No rules, no score.
              </p>
              <Link href="/strategies" className="mt-3 inline-block text-[12.5px] text-[#C9A227] hover:underline">
                Open Strategies →
              </Link>
            </Panel>
            <Panel title="Mark a no-trade day" amharic="ቀን ያለ ንግድ">
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                Sitting out is a decision, not a gap. Record why you stayed flat and whether you kept discipline.
              </p>
              <Link href="/calendar" className="mt-3 inline-block text-[12.5px] text-[#C9A227] hover:underline">
                Open Calendar →
              </Link>
            </Panel>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* key stats */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Net P/L this month"
              amharic="የወሩ ትርፍ/ኪሳራ"
              value={signedMoney(monthPnl, currency)}
              sub={`${monthTrades.length} trades · ${rMultiple(monthR)}`}
              tone={monthPnl > 0 ? "win" : monthPnl < 0 ? "loss" : "neutral"}
            />
            <Stat
              label="Win rate"
              amharic="የማሸነፍ መጠን"
              value={pct(monthWinRate)}
              sub={`${monthWins}W / ${monthTrades.length - monthWins}L this month`}
              tone="gold"
            />
            <Stat
              label="Discipline score"
              amharic="ተግሣጽ"
              value={pct(a?.totals.disciplineScore)}
              sub={`${a?.totals.ruleBroken ?? 0} rule breaks all-time`}
              tone={(a?.totals.disciplineScore ?? 0) >= 80 ? "win" : "loss"}
            />
            <Stat
              label="No-trade days"
              amharic="ቀን ያለ ንግድ"
              value={String(monthNoTrade.length)}
              sub={`${a?.totals.noTradeDays ?? 0} all-time`}
              tone="neutral"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
            {/* calendar */}
            <Panel
              title={monthLabel(cursor)}
              amharic="ቀን መቁጠሪያ"
              hint="Green day = net positive, terracotta = net negative. Gold dot = no-trade day."
              action={
                <Link href="/calendar" className="text-[12px] text-[#C9A227] hover:underline">
                  Full calendar →
                </Link>
              }
            >
              <MonthCalendar
                year={cursor.getFullYear()}
                month={cursor.getMonth()}
                trades={monthTrades}
                noTradeDays={monthNoTrade}
                onSelectDay={(d) => setSelectedDay(d === selectedDay ? null : d)}
                selectedDay={selectedDay}
              />

              {selectedDay && (
                <div className="mt-4 rounded-sm border border-border/80 bg-[#0E3327]/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[12px] font-medium text-cream">{shortDate(selectedDay)}</p>
                    <button
                      type="button"
                      onClick={() => setSelectedDay(null)}
                      className="text-[11px] text-muted-foreground hover:text-cream"
                    >
                      close
                    </button>
                  </div>
                  {selectedTrades.length === 0 ? (
                    <p className="text-[12px] text-muted-foreground">
                      No trades logged on this day.{" "}
                      <Link href="/calendar" className="text-[#C9A227] hover:underline">
                        Mark it a no-trade day →
                      </Link>
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selectedTrades.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-3 text-[12px]">
                          <span className="flex items-center gap-2">
                            <span className="font-medium text-cream">{t.pair}</span>
                            <span className="text-muted-foreground">{t.direction}</span>
                            {t.grade && (
                              <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px]", gradeTone(t.grade))}>
                                {t.grade}
                              </span>
                            )}
                          </span>
                          <span className={cn("num", pnlTone(t.pnl))}>
                            {signedMoney(t.pnl, currency)} · {rMultiple(t.rMultiple)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Panel>

            <div className="space-y-4">
              {/* grades */}
              <Panel title="Trade grades" amharic="ውጤት" hint="Execution, not outcome.">
                {totalGrades === 0 ? (
                  <p className="text-[12px] text-muted-foreground">No grades yet — grade each trade A to F.</p>
                ) : (
                  <div className="space-y-2">
                    {(a?.grades ?? []).map((g) => (
                      <div key={g.grade} className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border text-[11px] font-semibold",
                            gradeTone(g.grade),
                          )}
                        >
                          {g.grade}
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/70">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              g.grade === "A" || g.grade === "B" ? "bg-[#3E8E6E]" : g.grade === "F" ? "bg-[#B4552D]" : "bg-[#C9A227]",
                            )}
                            style={{ width: `${totalGrades ? (g.count / totalGrades) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="num w-6 text-right text-[11.5px] text-muted-foreground">{g.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              {/* costliest habit */}
              <Panel title="Costliest habit" amharic="ትምህርት" hint="Average P/L with the habit vs without.">
                {a?.costliest ? (
                  <div>
                    <p className="font-display text-[19px] text-[#B4552D]">{a.costliest.name}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                      On {a.costliest.count} trades it cost you{" "}
                      <span className="num text-[#B4552D]">{money(Math.abs(a.costliest.cost), currency)}</span> against
                      your baseline. That is the leak.
                    </p>
                    <Link href="/analytics" className="mt-3 inline-block text-[12px] text-[#C9A227] hover:underline">
                      See the habit breakdown →
                    </Link>
                  </div>
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    No bad habit is tagged on a trade yet. Tag them honestly and this panel names the leak.
                  </p>
                )}
              </Panel>
            </div>
          </div>

          {/* weekday performance */}
          <Panel
            title="Weekday performance"
            amharic="በሳምንት ቀን"
            hint="Net P/L by day of week, all-time. Where you actually make money."
          >
            <div className="flex items-end gap-2 sm:gap-4">
              {(a?.weekday ?? []).map((w) => {
                const height = Math.max(4, (Math.abs(w.pnl) / maxWeekday) * 96);
                const positive = w.pnl >= 0;
                return (
                  <div key={w.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className={cn("num text-[10.5px]", positive ? "text-[#3E8E6E]" : "text-[#B4552D]")}>
                      {w.count ? money(w.pnl) : "—"}
                    </span>
                    <div className="flex h-[100px] w-full items-end justify-center">
                      <div
                        className={cn("w-full max-w-[46px] rounded-t-sm", positive ? "bg-[#3E8E6E]/70" : "bg-[#B4552D]/70")}
                        style={{ height: `${w.count ? height : 3}px` }}
                      />
                    </div>
                    <span className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                      {WEEKDAYS[w.day]}
                    </span>
                    <span className="text-[9.5px] text-muted-foreground/70">{w.count}t</span>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* recent trades */}
          <Panel
            title="Recent trades"
            amharic="የቅርብ ጊዜ"
            action={
              <Link href="/trades" className="text-[12px] text-[#C9A227] hover:underline">
                Full log →
              </Link>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-border/70 text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Pair</th>
                    <th className="pb-2 font-medium">Dir</th>
                    <th className="pb-2 font-medium">Grade</th>
                    <th className="pb-2 text-right font-medium">R</th>
                    <th className="pb-2 text-right font-medium">P/L</th>
                  </tr>
                </thead>
                <tbody>
                  {(trades.data ?? []).slice(0, 8).map((t) => (
                    <tr key={t.id} className="border-b border-border/40 last:border-0">
                      <td className="py-2 text-muted-foreground">{shortDate(t.tradeDate)}</td>
                      <td className="py-2 font-medium text-cream">{t.pair}</td>
                      <td className="py-2 text-muted-foreground">{t.direction}</td>
                      <td className="py-2">
                        {t.grade ? (
                          <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px]", gradeTone(t.grade))}>
                            {t.grade}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      <td className="num py-2 text-right text-muted-foreground">{rMultiple(t.rMultiple)}</td>
                      <td className={cn("num py-2 text-right", pnlTone(t.pnl))}>{signedMoney(t.pnl, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
