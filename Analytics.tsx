import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel, Stat, EmptyState } from "@/components/Shell";
import { money, signedMoney, rMultiple, pct, pnlTone, WEEKDAYS } from "@/lib/journal";
import { cn } from "@/lib/utils";

export default function Analytics() {
  const analytics = trpc.analytics.get.useQuery();
  const [propForm, setPropForm] = useState({
    name: "",
    accountSize: "",
    phase: "Challenge",
    status: "active" as "active" | "passed" | "failed",
    feePaid: "",
    payoutReceived: "",
    currency: "USD",
    startDate: "",
    notes: "",
  });
  const [showProp, setShowProp] = useState(false);
  const utils = trpc.useUtils();
  const createProp = trpc.prop.create.useMutation({
    onSuccess: () => {
      void utils.analytics.get.invalidate();
      setShowProp(false);
      setPropForm({ ...propForm, name: "", accountSize: "", feePaid: "", payoutReceived: "", notes: "" });
    },
  });

  const a = analytics.data;
  const currency = a?.settings.accountCurrency ?? "USD";

  if (analytics.isLoading) {
    return <div className="h-96 animate-pulse rounded-lg bg-muted/30" />;
  }

  if (!a || a.totals.trades === 0) {
    return (
      <div>
        <PageHeader amharic="ትንተና" title="Analytics" subtitle="The numbers only mean something once there are trades behind them." />
        <EmptyState
          title="No data to analyse yet."
          body="Analytics reads the trade log. Log a handful of trades — or import a broker statement — and the equity curve, R-multiple, win rate and habit cost appear here."
        />
      </div>
    );
  }

  const equity = a.equity;
  const minEq = Math.min(...equity.map((e) => e.value), a.settings.startingBalance);
  const maxEq = Math.max(...equity.map((e) => e.value), a.settings.startingBalance);
  const range = Math.max(1, maxEq - minEq);
  const points = equity
    .map((e, i) => {
      const x = equity.length > 1 ? (i / (equity.length - 1)) * 100 : 50;
      const y = 100 - ((e.value - minEq) / range) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  const rBuckets = [
    { label: "≤ −2R", test: (r: number) => r <= -2 },
    { label: "−2 to −1", test: (r: number) => r > -2 && r <= -1 },
    { label: "−1 to 0", test: (r: number) => r > -1 && r < 0 },
    { label: "0 to 1", test: (r: number) => r >= 0 && r < 1 },
    { label: "1 to 2", test: (r: number) => r >= 1 && r < 2 },
    { label: "2 to 3", test: (r: number) => r >= 2 && r < 3 },
    { label: "≥ 3R", test: (r: number) => r >= 3 },
  ].map((b) => ({ label: b.label, count: a.rDistribution.filter(b.test).length }));
  const maxBucket = Math.max(1, ...rBuckets.map((b) => b.count));

  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12.5px] text-cream outline-none focus:border-[#C9A227]";

  return (
    <div className="space-y-4">
      <PageHeader
        amharic="ትንተና"
        title="Analytics"
        subtitle="Where the money actually comes from, and which habit takes it back. Read it without flinching."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Net P/L" amharic="ትርፍ/ኪሳራ" value={signedMoney(a.totals.netPnl, currency)} sub={`${a.totals.trades} trades`} tone={a.totals.netPnl >= 0 ? "win" : "loss"} />
        <Stat label="Win rate" amharic="የማሸነፍ መጠን" value={pct(a.totals.winRate)} sub={`profit factor ${a.totals.profitFactor}`} tone="gold" />
        <Stat label="Average R" amharic="አማካይ R" value={rMultiple(a.totals.avgR)} sub={`total ${rMultiple(a.totals.totalR)}`} tone={a.totals.avgR >= 0 ? "win" : "loss"} />
        <Stat label="Expectancy / trade" amharic="ተጠባባቂ" value={signedMoney(a.totals.expectancy, currency)} sub={`discipline ${pct(a.totals.disciplineScore)}`} tone={a.totals.expectancy >= 0 ? "win" : "loss"} />
      </div>

      {/* equity curve */}
      <Panel title="Equity curve" amharic="የሂሳብ መስመር" hint={`Starting balance ${money(a.settings.startingBalance, currency)} · cumulative net P/L`}>
        <div className="relative h-[220px] w-full">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
            <defs>
              <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C9A227" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#C9A227" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((y) => (
              <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#23503f" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
            ))}
            <polygon points={`0,100 ${points} 100,100`} fill="url(#eqFill)" />
            <polyline points={points} fill="none" stroke="#C9A227" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
          <span>{equity[0]?.date}</span>
          <span className="num">
            {money(minEq, currency)} — {money(maxEq, currency)}
          </span>
          <span>{equity[equity.length - 1]?.date}</span>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* R distribution */}
        <Panel title="R-multiple distribution" amharic="የ R ስርጭት" hint="How your risk-reward actually lands.">
          <div className="flex items-end gap-2">
            {rBuckets.map((b) => (
              <div key={b.label} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="num text-[10.5px] text-muted-foreground">{b.count}</span>
                <div className="flex h-[110px] w-full items-end justify-center">
                  <div
                    className={cn("w-full max-w-[40px] rounded-t-sm", b.label.startsWith("−") || b.label.startsWith("≤") ? "bg-[#B4552D]/70" : "bg-[#3E8E6E]/70")}
                    style={{ height: `${Math.max(3, (b.count / maxBucket) * 110)}px` }}
                  />
                </div>
                <span className="text-center text-[9.5px] leading-tight text-muted-foreground">{b.label}</span>
              </div>
            ))}
          </div>
        </Panel>

        {/* weekday */}
        <Panel title="Weekday performance" amharic="በሳምንት ቀን" hint="Net P/L by day of week.">
          <div className="space-y-2">
            {a.weekday.map((w) => {
              const max = Math.max(1, ...a.weekday.map((x) => Math.abs(x.pnl)));
              const width = (Math.abs(w.pnl) / max) * 100;
              return (
                <div key={w.day} className="flex items-center gap-2.5">
                  <span className="w-8 shrink-0 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">{WEEKDAYS[w.day]}</span>
                  <div className="flex h-4 min-w-0 flex-1 items-center overflow-hidden">
                    <div
                      className={cn("h-2.5 rounded-sm", w.pnl >= 0 ? "bg-[#3E8E6E]/70" : "bg-[#B4552D]/70")}
                      style={{ width: `${w.count ? Math.max(2, Math.min(100, width)) : 0}%` }}
                    />
                  </div>
                  <span className={cn("num w-20 shrink-0 text-right text-[11.5px]", pnlTone(w.pnl))}>{w.count ? money(w.pnl) : "—"}</span>
                  <span className="w-8 shrink-0 text-right text-[10.5px] text-muted-foreground">{w.count}t</span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {/* habit breakdown */}
      <Panel
        title="Habit breakdown"
        amharic="ልማዶች"
        hint="Average P/L on trades where the habit was present, against your baseline without it."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-border/70 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                <th className="pb-2 pr-2 font-medium">Habit</th>
                <th className="pb-2 pr-2 font-medium">Type</th>
                <th className="pb-2 pr-2 text-right font-medium">Trades</th>
                <th className="pb-2 pr-2 text-right font-medium">Avg with</th>
                <th className="pb-2 pr-2 text-right font-medium">Avg without</th>
                <th className="pb-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {a.habitStats
                .filter((h) => h.count > 0)
                .sort((x, y) => x.cost - y.cost)
                .map((h) => (
                  <tr key={h.id} className="border-b border-border/40 last:border-0">
                    <td className="py-2 pr-2 text-cream">{h.name}</td>
                    <td className="py-2 pr-2">
                      <span className={cn("rounded-sm border px-1.5 py-0.5 text-[10px]", h.kind === "bad" ? "border-[#B4552D]/50 text-[#e08a63]" : "border-[#3E8E6E]/50 text-[#7fc4a6]")}>
                        {h.kind}
                      </span>
                    </td>
                    <td className="num py-2 pr-2 text-right text-muted-foreground">{h.count}</td>
                    <td className={cn("num py-2 pr-2 text-right", pnlTone(h.avgPnl))}>{money(h.avgPnl, currency)}</td>
                    <td className="num py-2 pr-2 text-right text-muted-foreground">{money(h.avgWithout, currency)}</td>
                    <td className={cn("num py-2 text-right", h.cost < 0 ? "text-[#B4552D]" : "text-[#3E8E6E]")}>{signedMoney(h.cost, currency)}</td>
                  </tr>
                ))}
              {a.habitStats.filter((h) => h.count > 0).length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-[12px] text-muted-foreground">
                    No habits tagged on any trade yet. Tag them when you log — that is where the leak shows up.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* win rate by pair */}
        <Panel title="Win rate by pair" amharic="በጥንድ">
          <div className="space-y-2">
            {a.byPair.slice(0, 8).map((p) => (
              <div key={p.key} className="flex items-center gap-2.5">
                <span className="w-16 shrink-0 text-[11.5px] text-cream">{p.key}</span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted/70">
                  <div className="h-full rounded-full bg-[#C9A227]" style={{ width: `${Math.min(100, p.winRate)}%` }} />
                </div>
                <span className="num w-9 shrink-0 text-right text-[11px] text-muted-foreground">{p.winRate}%</span>
                <span className={cn("num w-20 shrink-0 text-right text-[11px]", pnlTone(p.pnl))}>{money(p.pnl)}</span>
              </div>
            ))}
          </div>
        </Panel>

        {/* win rate by session */}
        <Panel title="Win rate by session" amharic="በክፍለ ጊዜ">
          <div className="space-y-2">
            {a.bySession.map((s) => (
              <div key={s.key} className="flex items-center gap-2.5">
                <span className="w-20 shrink-0 text-[11.5px] text-cream">{s.key}</span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted/70">
                  <div className="h-full rounded-full bg-[#3E8E6E]" style={{ width: `${Math.min(100, s.winRate)}%` }} />
                </div>
                <span className="num w-9 shrink-0 text-right text-[11px] text-muted-foreground">{s.winRate}%</span>
                <span className={cn("num w-20 shrink-0 text-right text-[11px]", pnlTone(s.pnl))}>{money(s.pnl)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* strategy adherence */}
      <Panel title="Strategy rule adherence" amharic="የስትራቴጂ ተከታታይነት" hint="How often you actually followed the written rules.">
        {a.strategyStats.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">
            No strategies written yet. A strategy with rules is the only way to score adherence —{" "}
            <a href="/strategies" className="text-[#C9A227] hover:underline">
              write one
            </a>
            .
          </p>
        ) : (
          <div className="space-y-2.5">
            {a.strategyStats.map((s) => (
              <div key={s.id} className="flex items-center gap-2.5">
                <span className="w-40 shrink-0 truncate text-[12px] text-cream">{s.name}</span>
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted/70">
                  <div
                    className={cn("h-full rounded-full", s.adherence >= 80 ? "bg-[#3E8E6E]" : s.adherence >= 50 ? "bg-[#C9A227]" : "bg-[#B4552D]")}
                    style={{ width: `${Math.min(100, s.adherence)}%` }}
                  />
                </div>
                <span className="num w-10 shrink-0 text-right text-[11.5px] text-muted-foreground">{s.adherence}%</span>
                <span className="w-14 shrink-0 text-right text-[10.5px] text-muted-foreground">{s.trades}t</span>
                <span className={cn("num w-20 shrink-0 text-right text-[11px]", pnlTone(s.pnl))}>{money(s.pnl)}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* prop firms */}
      <Panel
        title="Prop-firm tracker"
        amharic="የፕሮፕ ድርጅት"
        hint="Fees paid against payouts received. The only number that matters is the net."
        action={
          <button
            type="button"
            onClick={() => setShowProp((v) => !v)}
            className="rounded-sm border border-[#C9A227]/50 px-2.5 py-1 text-[11.5px] text-[#C9A227] hover:bg-[#C9A227]/10"
          >
            {showProp ? "close" : "+ Add account"}
          </button>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-sm border border-border/70 bg-[#0E3327]/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Fees paid</p>
            <p className="num mt-1 text-[19px] text-[#B4552D]">{money(a.propTotals.fees)}</p>
          </div>
          <div className="rounded-sm border border-border/70 bg-[#0E3327]/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Payouts received</p>
            <p className="num mt-1 text-[19px] text-[#3E8E6E]">{money(a.propTotals.payouts)}</p>
          </div>
          <div className="rounded-sm border border-border/70 bg-[#0E3327]/60 px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Net</p>
            <p className={cn("num mt-1 text-[19px]", pnlTone(a.propTotals.net))}>{signedMoney(a.propTotals.net)}</p>
          </div>
        </div>

        {showProp && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createProp.mutate({
                name: propForm.name,
                accountSize: propForm.accountSize ? Number(propForm.accountSize) : null,
                phase: propForm.phase,
                status: propForm.status,
                feePaid: Number(propForm.feePaid || 0),
                payoutReceived: Number(propForm.payoutReceived || 0),
                currency: propForm.currency,
                startDate: propForm.startDate || null,
                notes: propForm.notes || null,
              });
            }}
            className="mb-4 grid gap-2.5 rounded-sm border border-border/70 bg-[#0E3327]/40 p-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input className={field} placeholder="Firm name" value={propForm.name} onChange={(e) => setPropForm({ ...propForm, name: e.target.value })} required />
            <input className={field} placeholder="Account size" inputMode="decimal" value={propForm.accountSize} onChange={(e) => setPropForm({ ...propForm, accountSize: e.target.value })} />
            <select className={field} value={propForm.phase} onChange={(e) => setPropForm({ ...propForm, phase: e.target.value })}>
              <option>Challenge</option>
              <option>Verification</option>
              <option>Funded</option>
            </select>
            <select className={field} value={propForm.status} onChange={(e) => setPropForm({ ...propForm, status: e.target.value as typeof propForm.status })}>
              <option value="active">Active</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
            </select>
            <input className={field} placeholder="Fee paid" inputMode="decimal" value={propForm.feePaid} onChange={(e) => setPropForm({ ...propForm, feePaid: e.target.value })} />
            <input className={field} placeholder="Payout received" inputMode="decimal" value={propForm.payoutReceived} onChange={(e) => setPropForm({ ...propForm, payoutReceived: e.target.value })} />
            <input className={field} placeholder="Currency" value={propForm.currency} onChange={(e) => setPropForm({ ...propForm, currency: e.target.value })} />
            <input type="date" className={field} value={propForm.startDate} onChange={(e) => setPropForm({ ...propForm, startDate: e.target.value })} />
            <button type="submit" disabled={createProp.isPending} className="rounded-sm bg-[#C9A227] px-3 py-1.5 text-[12px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50 sm:col-span-2 lg:col-span-1">
              {createProp.isPending ? "Saving…" : "Save account"}
            </button>
          </form>
        )}

        {a.propFirms.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">
            No prop-firm accounts tracked. Add each challenge fee and every payout — most traders are shocked by the net.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-border/70 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="pb-2 font-medium">Firm</th>
                  <th className="pb-2 font-medium">Phase</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Fee</th>
                  <th className="pb-2 text-right font-medium">Payout</th>
                  <th className="pb-2 text-right font-medium">Net</th>
                </tr>
              </thead>
              <tbody>
                {a.propFirms.map((f) => (
                  <tr key={f.id} className="border-b border-border/40 last:border-0">
                    <td className="py-2 text-cream">{f.name}</td>
                    <td className="py-2 text-muted-foreground">{f.phase ?? "—"}</td>
                    <td className="py-2">
                      <span
                        className={cn(
                          "rounded-sm border px-1.5 py-0.5 text-[10px]",
                          f.status === "passed"
                            ? "border-[#3E8E6E]/50 text-[#7fc4a6]"
                            : f.status === "failed"
                              ? "border-[#B4552D]/50 text-[#e08a63]"
                              : "border-[#C9A227]/50 text-[#E4C55A]",
                        )}
                      >
                        {f.status}
                      </span>
                    </td>
                    <td className="num py-2 text-right text-[#e08a63]">{money(f.feePaid)}</td>
                    <td className="num py-2 text-right text-[#7fc4a6]">{money(f.payoutReceived)}</td>
                    <td className={cn("num py-2 text-right", pnlTone(f.payoutReceived - f.feePaid))}>{signedMoney(f.payoutReceived - f.feePaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
