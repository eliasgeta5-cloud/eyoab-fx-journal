import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { PAIRS, SESSIONS, GRADES, todayISO, deriveR, toNumber } from "@/lib/journal";
import { cn } from "@/lib/utils";

const EMOTIONS = ["Calm", "Confident", "Anxious", "Greedy", "Fearful", "Frustrated", "Neutral", "Impatient"];

type Props = {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
};

export function TradeForm({ open, onClose, defaultDate }: Props) {
  const utils = trpc.useUtils();
  const habits = trpc.habits.list.useQuery(undefined, { enabled: open });
  const strategies = trpc.strategies.list.useQuery(undefined, { enabled: open });

  const [form, setForm] = useState({
    tradeDate: defaultDate ?? todayISO(),
    pair: "EURUSD",
    direction: "long" as "long" | "short",
    session: "London",
    entryPrice: "",
    exitPrice: "",
    stopLoss: "",
    takeProfit: "",
    lotSize: "",
    pnl: "",
    rMultiple: "",
    fees: "",
    strategyId: "",
    grade: "",
    conviction: "3",
    ruleFollowed: true,
    emotionBefore: "Calm",
    emotionAfter: "Calm",
    mistakes: "",
    notes: "",
    screenshotUrl: "",
  });
  const [habitIds, setHabitIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && defaultDate) setForm((f) => ({ ...f, tradeDate: defaultDate }));
  }, [open, defaultDate]);

  const uploadUrl = trpc.files.uploadUrl.useMutation();
  const commit = trpc.files.commit.useMutation();

  const create = trpc.trades.create.useMutation({
    onSuccess: () => {
      void utils.trades.list.invalidate();
      void utils.analytics.get.invalidate();
      void utils.data.count.invalidate();
      onClose();
      setForm((f) => ({ ...f, pnl: "", rMultiple: "", notes: "", mistakes: "", entryPrice: "", exitPrice: "", stopLoss: "", takeProfit: "", lotSize: "", screenshotUrl: "" }));
      setHabitIds([]);
    },
    onError: (e) => setError(e.message),
  });

  const derivedR = useMemo(
    () =>
      deriveR({
        direction: form.direction,
        entryPrice: toNumber(form.entryPrice),
        exitPrice: toNumber(form.exitPrice),
        stopLoss: toNumber(form.stopLoss),
      }),
    [form.direction, form.entryPrice, form.exitPrice, form.stopLoss],
  );

  if (!open) return null;

  async function handleFile(file: File) {
    setUploadError(null);
    setUploading(true);
    try {
      const { uploadUrl: putUrl, key, uploadToken } = await uploadUrl.mutateAsync({
        name: file.name,
        contentType: file.type || "image/png",
      });
      const res = await fetch(putUrl, { method: "PUT", body: file, headers: { "content-type": file.type || "image/png" } });
      if (!res.ok) throw new Error("upload failed");
      await commit.mutateAsync({ key, name: file.name, uploadToken });
      setForm((f) => ({ ...f, screenshotUrl: `/app-storage/${key}` }));
    } catch {
      setUploadError("That screenshot did not upload. Use a PNG, JPEG, WebP or GIF under 10 MB.");
    } finally {
      setUploading(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const pnl = toNumber(form.pnl);
    if (pnl == null) {
      setError("Net P/L is required — the journal is worthless without the number.");
      return;
    }
    create.mutate({
      tradeDate: form.tradeDate,
      pair: form.pair.toUpperCase(),
      direction: form.direction,
      session: form.session || null,
      entryPrice: toNumber(form.entryPrice),
      exitPrice: toNumber(form.exitPrice),
      stopLoss: toNumber(form.stopLoss),
      takeProfit: toNumber(form.takeProfit),
      lotSize: toNumber(form.lotSize),
      pnl,
      rMultiple: toNumber(form.rMultiple) ?? derivedR,
      fees: toNumber(form.fees) ?? 0,
      strategyId: form.strategyId || null,
      grade: (form.grade || null) as "A" | "B" | "C" | "D" | "F" | null,
      conviction: Number(form.conviction),
      ruleFollowed: form.ruleFollowed,
      emotionBefore: form.emotionBefore || null,
      emotionAfter: form.emotionAfter || null,
      mistakes: form.mistakes || null,
      notes: form.notes || null,
      screenshotUrl: form.screenshotUrl || null,
      habitIds,
    });
  }

  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[13px] text-cream outline-none focus:border-[#C9A227]";
  const label = "mb-1 block text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="panel my-6 w-full max-w-3xl p-5">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <p className="amharic mb-1">አዲስ ንግድ</p>
            <h2 className="font-display text-[21px] text-cream">Log a trade</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Grade the execution. The P/L is the outcome — it is not the grade.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[12px] text-muted-foreground hover:text-cream">
            close ✕
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={label}>Date</label>
            <input type="date" className={field} value={form.tradeDate} onChange={(e) => setForm({ ...form, tradeDate: e.target.value })} required />
          </div>
          <div>
            <label className={label}>Pair</label>
            <input
              list="pairs"
              className={field}
              value={form.pair}
              onChange={(e) => setForm({ ...form, pair: e.target.value })}
              required
            />
            <datalist id="pairs">
              {PAIRS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={label}>Direction</label>
            <div className="flex gap-1">
              {(["long", "short"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setForm({ ...form, direction: d })}
                  className={cn(
                    "flex-1 rounded-sm border px-2 py-1.5 text-[12px] capitalize",
                    form.direction === d
                      ? d === "long"
                        ? "border-[#3E8E6E] bg-[#3E8E6E]/15 text-[#7fc4a6]"
                        : "border-[#B4552D] bg-[#B4552D]/15 text-[#e08a63]"
                      : "border-border text-muted-foreground",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label}>Session</label>
            <select className={field} value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value })}>
              {SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={label}>Entry</label>
            <input className={field} inputMode="decimal" value={form.entryPrice} onChange={(e) => setForm({ ...form, entryPrice: e.target.value })} />
          </div>
          <div>
            <label className={label}>Exit</label>
            <input className={field} inputMode="decimal" value={form.exitPrice} onChange={(e) => setForm({ ...form, exitPrice: e.target.value })} />
          </div>
          <div>
            <label className={label}>Stop loss</label>
            <input className={field} inputMode="decimal" value={form.stopLoss} onChange={(e) => setForm({ ...form, stopLoss: e.target.value })} />
          </div>
          <div>
            <label className={label}>Take profit</label>
            <input className={field} inputMode="decimal" value={form.takeProfit} onChange={(e) => setForm({ ...form, takeProfit: e.target.value })} />
          </div>

          <div>
            <label className={label}>Lot size</label>
            <input className={field} inputMode="decimal" value={form.lotSize} onChange={(e) => setForm({ ...form, lotSize: e.target.value })} />
          </div>
          <div>
            <label className={label}>Net P/L *</label>
            <input className={field} inputMode="decimal" value={form.pnl} onChange={(e) => setForm({ ...form, pnl: e.target.value })} required />
          </div>
          <div>
            <label className={label}>R-multiple</label>
            <input
              className={field}
              inputMode="decimal"
              placeholder={derivedR != null ? `${derivedR} from prices` : "e.g. 2.5"}
              value={form.rMultiple}
              onChange={(e) => setForm({ ...form, rMultiple: e.target.value })}
            />
          </div>
          <div>
            <label className={label}>Fees</label>
            <input className={field} inputMode="decimal" value={form.fees} onChange={(e) => setForm({ ...form, fees: e.target.value })} />
          </div>
        </div>

        <div className="tibeb-thin my-4" />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={label}>Grade</label>
            <div className="flex gap-1">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setForm({ ...form, grade: form.grade === g ? "" : g })}
                  className={cn(
                    "flex-1 rounded-sm border py-1.5 text-[12px] font-semibold",
                    form.grade === g ? "border-[#C9A227] bg-[#C9A227]/20 text-[#E4C55A]" : "border-border text-muted-foreground",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label}>Conviction (1–5)</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm({ ...form, conviction: String(n) })}
                  className={cn(
                    "flex-1 rounded-sm border py-1.5 text-[12px]",
                    Number(form.conviction) === n ? "border-[#C9A227] bg-[#C9A227]/20 text-[#E4C55A]" : "border-border text-muted-foreground",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label}>Followed the rules?</label>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setForm({ ...form, ruleFollowed: true })}
                className={cn(
                  "flex-1 rounded-sm border py-1.5 text-[12px]",
                  form.ruleFollowed ? "border-[#3E8E6E] bg-[#3E8E6E]/15 text-[#7fc4a6]" : "border-border text-muted-foreground",
                )}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, ruleFollowed: false })}
                className={cn(
                  "flex-1 rounded-sm border py-1.5 text-[12px]",
                  !form.ruleFollowed ? "border-[#B4552D] bg-[#B4552D]/15 text-[#e08a63]" : "border-border text-muted-foreground",
                )}
              >
                No
              </button>
            </div>
          </div>
          <div>
            <label className={label}>Strategy</label>
            <select className={field} value={form.strategyId} onChange={(e) => setForm({ ...form, strategyId: e.target.value })}>
              <option value="">— none —</option>
              {(strategies.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={label}>Emotion before</label>
            <select className={field} value={form.emotionBefore} onChange={(e) => setForm({ ...form, emotionBefore: e.target.value })}>
              {EMOTIONS.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Emotion after</label>
            <select className={field} value={form.emotionAfter} onChange={(e) => setForm({ ...form, emotionAfter: e.target.value })}>
              {EMOTIONS.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Mistakes (comma separated)</label>
            <input className={field} value={form.mistakes} onChange={(e) => setForm({ ...form, mistakes: e.target.value })} placeholder="moved stop, entered early" />
          </div>
        </div>

        <div className="mt-3">
          <label className={label}>Habits present on this trade</label>
          <div className="flex flex-wrap gap-1.5">
            {(habits.data ?? []).map((h) => {
              const on = habitIds.includes(h.id);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHabitIds((ids) => (on ? ids.filter((i) => i !== h.id) : [...ids, h.id]))}
                  className={cn(
                    "rounded-sm border px-2 py-1 text-[11.5px]",
                    on
                      ? h.kind === "bad"
                        ? "border-[#B4552D] bg-[#B4552D]/15 text-[#e08a63]"
                        : "border-[#3E8E6E] bg-[#3E8E6E]/15 text-[#7fc4a6]"
                      : "border-border text-muted-foreground hover:border-[#C9A227]/50",
                  )}
                >
                  {h.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label}>Notes</label>
            <textarea
              className={cn(field, "min-h-[76px] resize-y")}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="What was the setup? What did you see? What would you do differently?"
            />
          </div>
          <div>
            <label className={label}>Chart screenshot</label>
            <div className="rounded-sm border border-dashed border-border bg-[#0E3327] p-2.5">
              {form.screenshotUrl ? (
                <div className="flex items-center justify-between gap-2">
                  <a href={form.screenshotUrl} target="_blank" rel="noreferrer" className="truncate text-[12px] text-[#C9A227] hover:underline">
                    screenshot attached
                  </a>
                  <button type="button" onClick={() => setForm({ ...form, screenshotUrl: "" })} className="text-[11px] text-muted-foreground hover:text-cream">
                    remove
                  </button>
                </div>
              ) : (
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                  }}
                  className="w-full text-[11.5px] text-muted-foreground file:mr-2 file:rounded-sm file:border-0 file:bg-[#C9A227]/20 file:px-2 file:py-1 file:text-[11px] file:text-[#E4C55A]"
                />
              )}
              {uploading && <p className="mt-1 text-[11px] text-[#C9A227]">uploading…</p>}
              {uploadError && <p className="mt-1 text-[11px] text-[#B4552D]">{uploadError}</p>}
            </div>
          </div>
        </div>

        {error && <p className="mt-3 rounded-sm border border-[#B4552D]/50 bg-[#B4552D]/10 px-3 py-2 text-[12px] text-[#e08a63]">{error}</p>}

        <div className="mt-4 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-sm border border-border px-3.5 py-2 text-[12.5px] text-muted-foreground hover:text-cream">
            Cancel
          </button>
          <button
            type="submit"
            disabled={create.isPending || uploading}
            className="rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-50"
          >
            {create.isPending ? "Saving…" : "Save trade"}
          </button>
        </div>
      </form>
    </div>
  );
}
