import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel } from "@/components/Shell";
import { MonthCalendar } from "@/components/MonthCalendar";
import { TradeForm } from "@/components/TradeForm";
import { signedMoney, rMultiple, monthLabel, shortDate, pnlTone, gradeTone, todayISO } from "@/lib/journal";
import { cn } from "@/lib/utils";

export default function CalendarPage() {
  const now = new Date();
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(todayISO());
  const [formOpen, setFormOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const [reason, setReason] = useState("No setup — sat out");
  const [note, setNote] = useState("");
  const [discipline, setDiscipline] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const trades = trpc.trades.list.useQuery({ limit: 500 });
  const noTrade = trpc.noTrade.list.useQuery();
  const settings = trpc.settings.get.useQuery();
  const utils = trpc.useUtils();

  const currency = settings.data?.accountCurrency ?? "USD";

  const createNoTrade = trpc.noTrade.create.useMutation({
    onSuccess: () => {
      void utils.noTrade.list.invalidate();
      void utils.analytics.get.invalidate();
      setMarking(false);
      setNote("");
      setError(null);
    },
    onError: (e) => setError(e.message),
  });

  const monthTrades = useMemo(() => {
    const prefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    return (trades.data ?? []).filter((t) => t.tradeDate.startsWith(prefix));
  }, [trades.data, cursor]);

  const monthNoTrade = useMemo(() => {
    const prefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    return (noTrade.data ?? []).filter((d) => d.day.startsWith(prefix));
  }, [noTrade.data, cursor]);

  const dayTrades = selected ? (trades.data ?? []).filter((t) => t.tradeDate === selected) : [];
  const dayNoTrade = selected ? (noTrade.data ?? []).find((d) => d.day === selected) : undefined;
  const dayPnl = dayTrades.reduce((s, t) => s + t.pnl, 0);

  const monthPnl = monthTrades.reduce((s, t) => s + t.pnl, 0);
  const monthR = monthTrades.reduce((s, t) => s + (t.rMultiple ?? 0), 0);

  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12.5px] text-cream outline-none focus:border-[#C9A227]";

  return (
    <div>
      <PageHeader
        amharic="ቀን መቁጠሪያ"
        title="Calendar"
        subtitle="A month at a glance. Green days paid you, terracotta days took from you, gold dots are days you had the discipline to sit out."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="rounded-sm border border-border px-2.5 py-1.5 text-[12px] text-muted-foreground hover:border-[#C9A227]/60 hover:text-cream"
            >
              ←
            </button>
            <span className="min-w-[130px] text-center font-display text-[14px] text-cream">{monthLabel(cursor)}</span>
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

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel
          title={monthLabel(cursor)}
          hint={`${monthTrades.length} trades · ${signedMoney(monthPnl, currency)} · ${rMultiple(monthR)} · ${monthNoTrade.length} no-trade days`}
        >
          <MonthCalendar
            year={cursor.getFullYear()}
            month={cursor.getMonth()}
            trades={monthTrades}
            noTradeDays={monthNoTrade}
            onSelectDay={setSelected}
            selectedDay={selected}
          />
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#3E8E6E]/60" /> net positive
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#B4552D]/60" /> net negative
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C9A227]" /> no-trade day
            </span>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title={selected ? shortDate(selected) : "Pick a day"}
            amharic="የቀኑ ዝርዝር"
            action={
              selected && (
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  className="rounded-sm bg-[#C9A227] px-2.5 py-1 text-[11.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]"
                >
                  + trade
                </button>
              )
            }
          >
            {!selected ? (
              <p className="text-[12.5px] text-muted-foreground">Click any day in the calendar to see its trades.</p>
            ) : dayTrades.length === 0 && !dayNoTrade ? (
              <div>
                <p className="text-[12.5px] text-muted-foreground">
                  Nothing logged on this day. Either you did not trade — which is a decision worth recording — or you have
                  not written it down yet.
                </p>
                <button
                  type="button"
                  onClick={() => setMarking(true)}
                  className="mt-3 rounded-sm border border-[#C9A227]/50 px-3 py-1.5 text-[12px] text-[#C9A227] hover:bg-[#C9A227]/10"
                >
                  Mark as no-trade day
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {dayTrades.length > 0 && (
                  <>
                    <p className={cn("num text-[20px]", pnlTone(dayPnl))}>{signedMoney(dayPnl, currency)}</p>
                    <ul className="space-y-2">
                      {dayTrades.map((t) => (
                        <li key={t.id} className="rounded-sm border border-border/70 bg-[#0E3327]/60 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2">
                              <span className="font-medium text-cream">{t.pair}</span>
                              <span className={cn("text-[11px] capitalize", t.direction === "long" ? "text-[#7fc4a6]" : "text-[#e08a63]")}>
                                {t.direction}
                              </span>
                              {t.grade && (
                                <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px]", gradeTone(t.grade))}>{t.grade}</span>
                              )}
                            </span>
                            <span className={cn("num text-[12.5px]", pnlTone(t.pnl))}>{signedMoney(t.pnl, currency)}</span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                            <span>{rMultiple(t.rMultiple)}</span>
                            <span>{t.session ?? "—"}</span>
                            <span>{t.ruleFollowed ? "rules kept" : "rules broken"}</span>
                            {t.conviction && <span>conviction {t.conviction}/5</span>}
                          </div>
                          {t.notes && <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{t.notes}</p>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {dayNoTrade && (
                  <div className="rounded-sm border border-[#C9A227]/40 bg-[#C9A227]/5 p-2.5">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#C9A227]">No-trade day · ቀን ያለ ንግድ</p>
                    <p className="mt-1 text-[12.5px] text-cream">{dayNoTrade.reason ?? "No reason recorded"}</p>
                    {dayNoTrade.note && <p className="mt-1 text-[11.5px] text-muted-foreground">{dayNoTrade.note}</p>}
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      Discipline {dayNoTrade.disciplineKept ? "kept" : "slipped"}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Panel>

          {marking && selected && (
            <Panel title="Mark a no-trade day" amharic="ቀን ያለ ንግድ">
              <div className="space-y-2.5">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Reason</label>
                  <select className={field} value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option>No setup — sat out</option>
                    <option>News / high impact event</option>
                    <option>Personal — not at the desk</option>
                    <option>Market closed / holiday</option>
                    <option>Emotionally off — protected capital</option>
                    <option>Already hit my trade limit</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Note</label>
                  <textarea className={cn(field, "min-h-[60px]")} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you see? Why did you stay flat?" />
                </div>
                <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
                  <input type="checkbox" checked={discipline} onChange={(e) => setDiscipline(e.target.checked)} className="accent-[#C9A227]" />
                  I kept discipline
                </label>
                {error && <p className="text-[11.5px] text-[#e08a63]">{error}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => createNoTrade.mutate({ day: selected, reason, note: note || undefined, disciplineKept: discipline })}
                    disabled={createNoTrade.isPending}
                    className="rounded-sm bg-[#C9A227] px-3 py-1.5 text-[12px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50"
                  >
                    {createNoTrade.isPending ? "Saving…" : "Save"}
                  </button>
                  <button type="button" onClick={() => setMarking(false)} className="rounded-sm border border-border px-3 py-1.5 text-[12px] text-muted-foreground hover:text-cream">
                    Cancel
                  </button>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="No-trade days this month" amharic="ቀን ያለ ንግድ">
            {monthNoTrade.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                None recorded. Sitting out is a decision — record it, or the month looks like you traded every day.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {monthNoTrade.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="text-cream">{shortDate(d.day)}</span>
                    <span className="truncate text-muted-foreground">{d.reason ?? "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <TradeForm open={formOpen} onClose={() => setFormOpen(false)} defaultDate={selected ?? undefined} />
    </div>
  );
}
