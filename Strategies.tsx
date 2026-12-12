import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel, EmptyState } from "@/components/Shell";
import { money, pct, pnlTone } from "@/lib/journal";
import { cn } from "@/lib/utils";

export default function Strategies() {
  const strategies = trpc.strategies.list.useQuery();
  const analytics = trpc.analytics.get.useQuery();
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", rules: "" });
  const [error, setError] = useState<string | null>(null);

  const create = trpc.strategies.create.useMutation({
    onSuccess: () => {
      void utils.strategies.list.invalidate();
      void utils.analytics.get.invalidate();
      setOpen(false);
      setForm({ name: "", description: "", rules: "" });
      setError(null);
    },
    onError: (e) => setError(e.message),
  });

  const stats = analytics.data?.strategyStats ?? [];
  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12.5px] text-cream outline-none focus:border-[#C9A227]";

  return (
    <div>
      <PageHeader
        amharic="ስትራቴጂ"
        title="Strategies"
        subtitle="Write the rules down before you trade them. A strategy you cannot state is a mood, not an edge."
        action={
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-sm bg-[#C9A227] px-4 py-2 text-[13px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]"
          >
            {open ? "Close" : "+ New strategy"}
          </button>
        }
      />

      {open && (
        <Panel className="mb-4" title="New strategy" amharic="አዲስ ስትራቴጂ">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.name.trim()) {
                setError("Give it a name — you will need to pick it when you log a trade.");
                return;
              }
              create.mutate({ name: form.name.trim(), description: form.description || undefined, rules: form.rules || undefined });
            }}
            className="space-y-2.5"
          >
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Name</label>
              <input className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="London breakout, supply/demand retest…" />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Description</label>
              <input className={field} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is the edge, in one sentence?" />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Rules — one per line</label>
              <textarea
                className={cn(field, "min-h-[110px] resize-y")}
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
                placeholder={"Only trade the London open\nWait for the retest, never chase\nRisk 1% maximum\nNo trades within 30 min of high-impact news"}
              />
            </div>
            {error && <p className="text-[11.5px] text-[#e08a63]">{error}</p>}
            <button type="submit" disabled={create.isPending} className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50">
              {create.isPending ? "Saving…" : "Save strategy"}
            </button>
          </form>
        </Panel>
      )}

      {strategies.isLoading ? (
        <div className="h-48 animate-pulse rounded-lg bg-muted/30" />
      ) : (strategies.data ?? []).length === 0 ? (
        <EmptyState
          title="No strategies written yet."
          body="Write the rules of one setup you actually trade. Then every trade you log can be scored against it — that is what makes 'rule adherence' a number instead of a feeling."
          action={
            <button type="button" onClick={() => setOpen(true)} className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a]">
              + Write the first strategy
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(strategies.data ?? []).map((s) => {
            const stat = stats.find((x) => x.id === s.id);
            const rules = (s.rules ?? "").split("\n").filter((r) => r.trim());
            return (
              <Panel key={s.id} title={s.name} hint={s.description ?? undefined}>
                <div className="mb-3 flex flex-wrap gap-4 text-[11.5px]">
                  <span className="text-muted-foreground">
                    Trades <span className="num text-cream">{stat?.trades ?? 0}</span>
                  </span>
                  <span className="text-muted-foreground">
                    Adherence <span className="num text-[#C9A227]">{pct(stat?.adherence ?? 0)}</span>
                  </span>
                  <span className="text-muted-foreground">
                    P/L <span className={cn("num", pnlTone(stat?.pnl ?? 0))}>{money(stat?.pnl ?? 0)}</span>
                  </span>
                </div>
                {rules.length > 0 ? (
                  <ol className="space-y-1.5">
                    {rules.map((r, i) => (
                      <li key={i} className="flex gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
                        <span className="num shrink-0 text-[#C9A227]/70">{i + 1}.</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[12px] text-muted-foreground">No rules written. A strategy without rules cannot be scored.</p>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
