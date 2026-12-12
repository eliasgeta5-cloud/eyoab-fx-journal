import { useEffect, useState } from "react";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel } from "@/components/Shell";
import { PLAN_PRICES, PLAN_LIMITS } from "@/lib/journal";
import { cn } from "@/lib/utils";

const PLANS = [
  {
    id: "free" as const,
    name: "Free",
    amharic: "ነጻ",
    blurb: "Start the habit. Log the first 30 trades and see whether you are honest with yourself.",
    features: ["Up to 30 trades", "Dashboard, calendar, trade log", "CSV import & export", "Habit tagging"],
  },
  {
    id: "pro" as const,
    name: "Pro",
    amharic: "ፕሮ",
    blurb: "For the trader who journals every day and wants the analytics to actually mean something.",
    features: ["Unlimited trades", "Full analytics & habit cost", "Strategy adherence scoring", "Prop-firm tracker", "JSON backup & restore"],
  },
  {
    id: "proplus" as const,
    name: "Pro+",
    amharic: "ፕሮ ፕላስ",
    blurb: "Everything in Pro, for the trader running multiple prop accounts and reviewing months of history.",
    features: ["Everything in Pro", "Multi-account prop tracking", "Full history retention", "Priority on new features"],
  },
];

export default function Settings() {
  const settings = trpc.settings.get.useQuery();
  const habits = trpc.habits.list.useQuery();
  const utils = trpc.useUtils();

  const [form, setForm] = useState({
    accountCurrency: "USD",
    startingBalance: "10000",
    monthlyTargetR: "10",
    defaultRiskPct: "1",
    plan: "free" as "free" | "pro" | "proplus",
    planCurrency: "ETB" as "ETB" | "USDT",
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings.data) {
      setForm({
        accountCurrency: settings.data.accountCurrency,
        startingBalance: String(settings.data.startingBalance),
        monthlyTargetR: String(settings.data.monthlyTargetR),
        defaultRiskPct: String(settings.data.defaultRiskPct),
        plan: settings.data.plan as "free" | "pro" | "proplus",
        planCurrency: settings.data.planCurrency as "ETB" | "USDT",
      });
    }
  }, [settings.data]);

  const save = trpc.settings.save.useMutation({
    onSuccess: () => {
      void utils.settings.get.invalidate();
      void utils.analytics.get.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12.5px] text-cream outline-none focus:border-[#C9A227]";
  const currentPlan = settings.data?.plan ?? "free";

  return (
    <div className="space-y-4">
      <PageHeader
        amharic="ቅንብር"
        title="Settings"
        subtitle="The account the journal measures against, and the plan you are on."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Journal settings" amharic="የመዝገብ ቅንብር" hint="Used for the equity curve and the risk figures.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate({
                accountCurrency: form.accountCurrency.toUpperCase(),
                startingBalance: Number(form.startingBalance || 0),
                monthlyTargetR: Number(form.monthlyTargetR || 0),
                defaultRiskPct: Number(form.defaultRiskPct || 0),
                plan: form.plan,
                planCurrency: form.planCurrency,
              });
            }}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Account currency</label>
                <select className={field} value={form.accountCurrency} onChange={(e) => setForm({ ...form, accountCurrency: e.target.value })}>
                  {["USD", "ETB", "EUR", "GBP", "USDT"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Starting balance</label>
                <input className={field} inputMode="decimal" value={form.startingBalance} onChange={(e) => setForm({ ...form, startingBalance: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Monthly target (R)</label>
                <input className={field} inputMode="decimal" value={form.monthlyTargetR} onChange={(e) => setForm({ ...form, monthlyTargetR: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Default risk %</label>
                <input className={field} inputMode="decimal" value={form.defaultRiskPct} onChange={(e) => setForm({ ...form, defaultRiskPct: e.target.value })} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={save.isPending} className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50">
                {save.isPending ? "Saving…" : "Save settings"}
              </button>
              {saved && <span className="text-[11.5px] text-[#7fc4a6]">Saved.</span>}
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Settings are stored as a new entry each time you save — the newest one is what the journal uses.
            </p>
          </form>
        </Panel>

        <Panel title="Habits" amharic="ልማዶች" hint="The list you tag on every trade. Bad habits cost money; good ones are the proof.">
          <div className="space-y-3">
            <div>
              <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#e08a63]">Bad habits</p>
              <div className="flex flex-wrap gap-1.5">
                {(habits.data ?? []).filter((h) => h.kind === "bad").map((h) => (
                  <span key={h.id} className="rounded-sm border border-[#B4552D]/40 bg-[#B4552D]/10 px-2 py-0.5 text-[11px] text-[#e08a63]">
                    {h.name}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#7fc4a6]">Good habits</p>
              <div className="flex flex-wrap gap-1.5">
                {(habits.data ?? []).filter((h) => h.kind === "good").map((h) => (
                  <span key={h.id} className="rounded-sm border border-[#3E8E6E]/40 bg-[#3E8E6E]/10 px-2 py-0.5 text-[11px] text-[#7fc4a6]">
                    {h.name}
                  </span>
                ))}
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              The habit list is fixed in this build. To add or rename one, edit the <span className="text-cream">habits</span>{" "}
              table in the platform's database panel.
            </p>
          </div>
        </Panel>
      </div>

      <Panel
        title="Plan & billing"
        amharic="እቅድ"
        hint="Pick the tier you are on. Payment is arranged outside the app — there is no checkout here."
        action={
          <div className="flex gap-1">
            {(["ETB", "USDT"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, planCurrency: c })}
                className={cn(
                  "rounded-sm border px-2.5 py-1 text-[11.5px]",
                  form.planCurrency === c ? "border-[#C9A227] bg-[#C9A227]/15 text-[#E4C55A]" : "border-border text-muted-foreground",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-3">
          {PLANS.map((p) => {
            const price = PLAN_PRICES[p.id][form.planCurrency];
            const active = currentPlan === p.id;
            const selected = form.plan === p.id;
            return (
              <div
                key={p.id}
                className={cn(
                  "relative rounded-lg border p-4 transition-colors",
                  selected ? "border-[#C9A227] bg-[#C9A227]/5" : "border-border bg-[#0E3327]/50",
                )}
              >
                {active && (
                  <span className="absolute right-2.5 top-2.5 rounded-sm bg-[#C9A227] px-2 py-0.5 text-[9px] font-semibold uppercase leading-[1.4] tracking-[0.08em] text-[#0B2B22]">
                    current
                  </span>
                )}
                <p className="amharic">{p.amharic}</p>
                <h3 className="mt-0.5 font-display text-[19px] text-cream">{p.name}</h3>
                <p className="num mt-2 text-[24px] text-[#C9A227]">
                  {price === 0 ? "Free" : `${price.toLocaleString()} ${form.planCurrency}`}
                  {price > 0 && <span className="text-[11px] text-muted-foreground"> / month</span>}
                </p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{p.blurb}</p>
                <ul className="mt-3 space-y-1">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-1.5 text-[11.5px] text-muted-foreground">
                      <span className="text-[#C9A227]">·</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, plan: p.id })}
                  className={cn(
                    "mt-3 w-full rounded-sm border px-3 py-1.5 text-[12px] font-medium",
                    selected ? "border-[#C9A227] bg-[#C9A227] text-[#0B2B22]" : "border-border text-cream hover:border-[#C9A227]/60",
                  )}
                >
                  {selected ? "Selected" : `Choose ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              save.mutate({
                accountCurrency: form.accountCurrency.toUpperCase(),
                startingBalance: Number(form.startingBalance || 0),
                monthlyTargetR: Number(form.monthlyTargetR || 0),
                defaultRiskPct: Number(form.defaultRiskPct || 0),
                plan: form.plan,
                planCurrency: form.planCurrency,
              })
            }
            disabled={save.isPending}
            className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50"
          >
            {save.isPending ? "Saving…" : "Save plan"}
          </button>
          <p className="text-[11.5px] text-muted-foreground">
            Current plan: <span className="text-cream">{PLANS.find((p) => p.id === currentPlan)?.name}</span> ·{" "}
            {PLAN_LIMITS[currentPlan as keyof typeof PLAN_LIMITS].label}
          </p>
        </div>

        <div className="mt-4 rounded-sm border border-[#C9A227]/30 bg-[#C9A227]/5 px-3 py-2.5">
          <p className="text-[11.5px] leading-relaxed text-[#E4C55A]">
            <span className="font-semibold">No payment is taken here.</span> Choosing a plan records it on the journal.
            Paying in ETB (Telebirr / bank transfer) or USDT is arranged directly with the journal owner — this app has no
            checkout, no card form and no wallet connection.
          </p>
        </div>
      </Panel>

      <Panel title="About this journal" amharic="ስለ መዝገቡ">
        <div className="grid gap-3 text-[12px] leading-relaxed text-muted-foreground sm:grid-cols-2">
          <p>
            <span className="text-cream">One journal, no accounts.</span> Everything opens straight into the journal and
            all data lives in it. Anyone with the link can add and view; corrections are made in the platform's database
            panel.
          </p>
          <p>
            <span className="text-cream">Fills come in by import.</span> No broker API is reachable, so MT4/MT5, generic
            CSV and Notion exports are imported with column mapping. Nothing is "synced".
          </p>
        </div>
      </Panel>
    </div>
  );
}
