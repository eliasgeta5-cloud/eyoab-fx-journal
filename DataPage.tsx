import { useMemo, useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { PageHeader, Panel } from "@/components/Shell";
import {
  parseCsv,
  toCsv,
  download,
  normaliseDate,
  toNumber,
  todayISO,
} from "@/lib/journal";
import { cn } from "@/lib/utils";

type FieldKey =
  | "tradeDate"
  | "pair"
  | "direction"
  | "session"
  | "entryPrice"
  | "exitPrice"
  | "stopLoss"
  | "takeProfit"
  | "lotSize"
  | "pnl"
  | "rMultiple"
  | "fees"
  | "grade"
  | "conviction"
  | "ruleFollowed"
  | "emotionBefore"
  | "emotionAfter"
  | "mistakes"
  | "notes";

const FIELDS: { key: FieldKey; label: string; required?: boolean; aliases: string[] }[] = [
  { key: "tradeDate", label: "Date", required: true, aliases: ["date", "opentime", "open time", "close time", "closed", "trade date", "day", "created"] },
  { key: "pair", label: "Pair / Symbol", required: true, aliases: ["pair", "symbol", "instrument", "ticker", "market"] },
  { key: "direction", label: "Direction", required: true, aliases: ["direction", "type", "side", "buy/sell", "action", "long/short"] },
  { key: "session", label: "Session", aliases: ["session", "market session"] },
  { key: "entryPrice", label: "Entry", aliases: ["entry", "open price", "entry price", "price open", "openprice"] },
  { key: "exitPrice", label: "Exit", aliases: ["exit", "close price", "exit price", "price close", "closeprice"] },
  { key: "stopLoss", label: "Stop loss", aliases: ["sl", "stop", "stop loss", "s/l", "stoploss"] },
  { key: "takeProfit", label: "Take profit", aliases: ["tp", "target", "take profit", "t/p", "takeprofit"] },
  { key: "lotSize", label: "Lot size", aliases: ["lots", "lot", "volume", "size", "lot size", "lotsize", "qty"] },
  { key: "pnl", label: "Net P/L", required: true, aliases: ["pnl", "p/l", "profit", "profit/loss", "net", "result", "gain", "pl"] },
  { key: "rMultiple", label: "R-multiple", aliases: ["r", "r multiple", "r-multiple", "rmultiple", "rr"] },
  { key: "fees", label: "Fees / commission", aliases: ["fees", "commission", "swap", "cost"] },
  { key: "grade", label: "Grade", aliases: ["grade", "rating", "score"] },
  { key: "conviction", label: "Conviction", aliases: ["conviction", "confidence"] },
  { key: "ruleFollowed", label: "Rules followed", aliases: ["rules", "rule followed", "followed rules", "discipline"] },
  { key: "emotionBefore", label: "Emotion before", aliases: ["emotion before", "mood before", "feeling before"] },
  { key: "emotionAfter", label: "Emotion after", aliases: ["emotion after", "mood after", "feeling after"] },
  { key: "mistakes", label: "Mistakes", aliases: ["mistakes", "errors", "tags"] },
  { key: "notes", label: "Notes", aliases: ["notes", "note", "comment", "comments", "journal", "reason"] },
];

const PRESETS = {
  generic: "Generic CSV",
  mt5: "MT4 / MT5 statement",
  notion: "Notion export",
} as const;

export default function DataPage() {
  const utils = trpc.useUtils();
  const count = trpc.data.count.useQuery();
  const settings = trpc.settings.get.useQuery();
  const importTrades = trpc.trades.import.useMutation({
    onSuccess: () => {
      void utils.trades.list.invalidate();
      void utils.analytics.get.invalidate();
      void utils.data.count.invalidate();
    },
  });

  const [preset, setPreset] = useState<keyof typeof PRESETS>("generic");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Partial<Record<FieldKey, string>>>({});
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const jsonRef = useRef<HTMLInputElement>(null);

  const currency = settings.data?.accountCurrency ?? "USD";

  function autoMap(hdrs: string[], mode: keyof typeof PRESETS) {
    const next: Partial<Record<FieldKey, string>> = {};
    const lower = hdrs.map((h) => h.trim().toLowerCase());
    for (const f of FIELDS) {
      const idx = lower.findIndex((h) => f.aliases.includes(h) || h === f.label.toLowerCase());
      if (idx >= 0) next[f.key] = hdrs[idx];
    }
    // MT4/MT5 exports put the close time in a column named "Time"; prefer it for the date
    if (mode === "mt5") {
      const closeIdx = lower.findIndex((h) => h === "close time" || h === "closetime");
      if (closeIdx >= 0) next.tradeDate = hdrs[closeIdx];
      const typeIdx = lower.findIndex((h) => h === "type");
      if (typeIdx >= 0) next.direction = hdrs[typeIdx];
    }
    return next;
  }

  function handleFile(file: File) {
    setParseError(null);
    setResult(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const parsed = parseCsv(text);
      if (parsed.length < 2) {
        setParseError("That file has no data rows. Export the statement as CSV and try again.");
        setHeaders([]);
        setRows([]);
        return;
      }
      const hdrs = parsed[0].map((h) => h.trim());
      setHeaders(hdrs);
      setRows(parsed.slice(1));
      setMapping(autoMap(hdrs, preset));
    };
    reader.readAsText(file);
  }

  const preview = useMemo(() => {
    return rows.slice(0, 5).map((r) => {
      const get = (k: FieldKey) => {
        const col = mapping[k];
        if (!col) return "";
        const i = headers.indexOf(col);
        return i >= 0 ? (r[i] ?? "") : "";
      };
      return {
        date: normaliseDate(get("tradeDate")) ?? "—",
        pair: get("pair") || "—",
        direction: get("direction") || "—",
        pnl: get("pnl") || "—",
      };
    });
  }, [rows, mapping, headers]);

  const missingRequired = FIELDS.filter((f) => f.required && !mapping[f.key]).map((f) => f.label);

  function runImport() {
    setResult(null);
    const built: Parameters<typeof importTrades.mutate>[0]["rows"] = [];
    let skipped = 0;
    for (const r of rows) {
      const get = (k: FieldKey) => {
        const col = mapping[k];
        if (!col) return "";
        const i = headers.indexOf(col);
        return i >= 0 ? (r[i] ?? "").trim() : "";
      };
      const date = normaliseDate(get("tradeDate"));
      const pair = get("pair").toUpperCase().replace(/[^A-Z0-9./]/g, "");
      const rawDir = get("direction").toLowerCase();
      const pnl = toNumber(get("pnl"));
      if (!date || !pair || pnl == null) {
        skipped++;
        continue;
      }
      const direction = /short|sell|s\b/.test(rawDir) ? "short" : "long";
      const gradeRaw = get("grade").toUpperCase().charAt(0);
      const grade = ["A", "B", "C", "D", "F"].includes(gradeRaw) ? (gradeRaw as "A" | "B" | "C" | "D" | "F") : null;
      const conv = toNumber(get("conviction"));
      const rulesRaw = get("ruleFollowed").toLowerCase();
      built.push({
        tradeDate: date,
        pair,
        direction,
        session: get("session") || null,
        entryPrice: toNumber(get("entryPrice")),
        exitPrice: toNumber(get("exitPrice")),
        stopLoss: toNumber(get("stopLoss")),
        takeProfit: toNumber(get("takeProfit")),
        lotSize: toNumber(get("lotSize")),
        pnl,
        rMultiple: toNumber(get("rMultiple")),
        fees: toNumber(get("fees")) ?? 0,
        grade,
        conviction: conv != null ? Math.min(5, Math.max(1, Math.round(conv))) : null,
        ruleFollowed: rulesRaw ? !/no|false|0|broken/.test(rulesRaw) : true,
        emotionBefore: get("emotionBefore") || null,
        emotionAfter: get("emotionAfter") || null,
        mistakes: get("mistakes") || null,
        notes: get("notes") || null,
      });
    }
    if (built.length === 0) {
      setResult("Nothing importable — check that Date, Pair and Net P/L are mapped to the right columns.");
      return;
    }
    importTrades.mutate(
      { rows: built },
      {
        onSuccess: (res) =>
          setResult(
            `Imported ${res.imported} trades${skipped ? `, skipped ${skipped} rows with no date, pair or P/L` : ""}.`,
          ),
        onError: (e) => setResult(`Import failed: ${e.message}`),
      },
    );
  }

  function exportCsv() {
    const rowsOut: (string | number | null)[][] = [
      ["date", "pair", "direction", "session", "entry", "exit", "stop_loss", "take_profit", "lots", "pnl", "r_multiple", "fees", "grade", "conviction", "rules_followed", "emotion_before", "emotion_after", "mistakes", "notes"],
    ];
    for (const t of utils.trades.list.getData({ limit: 500 }) ?? []) {
      rowsOut.push([
        t.tradeDate,
        t.pair,
        t.direction,
        t.session,
        t.entryPrice,
        t.exitPrice,
        t.stopLoss,
        t.takeProfit,
        t.lotSize,
        t.pnl,
        t.rMultiple,
        t.fees,
        t.grade,
        t.conviction,
        t.ruleFollowed ? "yes" : "no",
        t.emotionBefore,
        t.emotionAfter,
        t.mistakes,
        t.notes,
      ]);
    }
    download(`eyoab-fx-journal-${todayISO()}.csv`, toCsv(rowsOut));
  }

  async function exportJson() {
    const data = await utils.data.exportAll.fetch();
    download(`eyoab-fx-journal-backup-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json");
  }

  function restoreJson(file: File) {
    setResult(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? "{}")) as {
          app?: string;
          trades?: Record<string, unknown>[];
        };
        if (parsed.app !== "eyoab-fx-journal" || !Array.isArray(parsed.trades)) {
          setResult("That is not an EYOAB FX Journal backup file.");
          return;
        }
        const built: Parameters<typeof importTrades.mutate>[0]["rows"] = [];
        for (const t of parsed.trades) {
          const date = normaliseDate(String(t.tradeDate ?? ""));
          const pair = String(t.pair ?? "").toUpperCase();
          const pnl = Number(t.pnl);
          if (!date || !pair || !Number.isFinite(pnl)) continue;
          built.push({
            tradeDate: date,
            pair,
            direction: String(t.direction) === "short" ? "short" : "long",
            session: (t.session as string) ?? null,
            entryPrice: t.entryPrice as number | null,
            exitPrice: t.exitPrice as number | null,
            stopLoss: t.stopLoss as number | null,
            takeProfit: t.takeProfit as number | null,
            lotSize: t.lotSize as number | null,
            pnl,
            rMultiple: (t.rMultiple as number | null) ?? null,
            fees: Number(t.fees ?? 0),
            grade: (t.grade as "A" | "B" | "C" | "D" | "F" | null) ?? null,
            conviction: (t.conviction as number | null) ?? null,
            ruleFollowed: t.ruleFollowed !== false,
            emotionBefore: (t.emotionBefore as string) ?? null,
            emotionAfter: (t.emotionAfter as string) ?? null,
            mistakes: (t.mistakes as string) ?? null,
            notes: (t.notes as string) ?? null,
          });
        }
        if (built.length === 0) {
          setResult("The backup has no trades that could be read.");
          return;
        }
        importTrades.mutate(
          { rows: built },
          {
            onSuccess: (res) => setResult(`Restored ${res.imported} trades from the backup.`),
            onError: (e) => setResult(`Restore failed: ${e.message}`),
          },
        );
      } catch {
        setResult("That file is not valid JSON.");
      }
    };
    reader.readAsText(file);
  }

  const field = "w-full rounded-sm border border-border bg-[#0E3327] px-2.5 py-1.5 text-[12px] text-cream outline-none focus:border-[#C9A227]";

  return (
    <div className="space-y-4">
      <PageHeader
        amharic="ዳታ"
        title="Data"
        subtitle="Bring your history in, take it out whenever you want. The journal is yours — it stays portable."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Trades in the journal</p>
          <p className="num mt-1 text-[22px] text-cream">{count.data ?? 0}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Account currency</p>
          <p className="num mt-1 text-[22px] text-[#C9A227]">{currency}</p>
        </div>
        <div className="panel px-4 py-3">
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Broker sync</p>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">
            Not available — fills come in by <span className="text-cream">import</span>.
          </p>
        </div>
      </div>

      <Panel
        title="Import trades from CSV"
        amharic="CSV አስገባ"
        hint="MT4/MT5 statement, a generic CSV, or a Notion database export. Map the columns once, then import."
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setPreset(k);
                if (headers.length) setMapping(autoMap(headers, k));
              }}
              className={cn(
                "rounded-sm border px-2.5 py-1 text-[11.5px]",
                preset === k ? "border-[#C9A227] bg-[#C9A227]/15 text-[#E4C55A]" : "border-border text-muted-foreground hover:text-cream",
              )}
            >
              {PRESETS[k]}
            </button>
          ))}
        </div>

        <div className="rounded-sm border border-dashed border-border bg-[#0E3327]/50 p-4">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
            className="w-full text-[12px] text-muted-foreground file:mr-3 file:rounded-sm file:border-0 file:bg-[#C9A227]/20 file:px-3 file:py-1.5 file:text-[11.5px] file:text-[#E4C55A]"
          />
          {fileName && <p className="mt-2 text-[11.5px] text-muted-foreground">{fileName} · {rows.length} data rows</p>}
          {parseError && <p className="mt-2 text-[11.5px] text-[#e08a63]">{parseError}</p>}
        </div>

        {headers.length > 0 && (
          <>
            <div className="mt-4">
              <p className="mb-2 text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Column mapping</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-[10.5px] text-muted-foreground">
                      {f.label}
                      {f.required && <span className="text-[#B4552D]"> *</span>}
                    </label>
                    <select
                      className={field}
                      value={mapping[f.key] ?? ""}
                      onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value || undefined })}
                    >
                      <option value="">— not mapped —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Preview (first 5 rows)</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border/70 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                      <th className="pb-1.5 font-medium">Date</th>
                      <th className="pb-1.5 font-medium">Pair</th>
                      <th className="pb-1.5 font-medium">Direction</th>
                      <th className="pb-1.5 text-right font-medium">P/L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((p, i) => (
                      <tr key={i} className="border-b border-border/40 last:border-0">
                        <td className="py-1.5 text-muted-foreground">{p.date}</td>
                        <td className="py-1.5 text-cream">{p.pair}</td>
                        <td className="py-1.5 text-muted-foreground">{p.direction}</td>
                        <td className="num py-1.5 text-right text-muted-foreground">{p.pnl}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {missingRequired.length > 0 && (
              <p className="mt-3 text-[11.5px] text-[#e08a63]">
                Map these before importing: {missingRequired.join(", ")}.
              </p>
            )}

            <button
              type="button"
              onClick={runImport}
              disabled={importTrades.isPending || missingRequired.length > 0}
              className="mt-3 rounded-sm bg-[#C9A227] px-4 py-2 text-[12.5px] font-semibold text-[#0B2B22] hover:bg-[#d8b23a] disabled:opacity-40"
            >
              {importTrades.isPending ? "Importing…" : `Import ${rows.length} rows`}
            </button>
          </>
        )}

        {result && (
          <p className="mt-3 rounded-sm border border-[#C9A227]/40 bg-[#C9A227]/5 px-3 py-2 text-[12px] text-[#E4C55A]">{result}</p>
        )}
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Export & backup" amharic="አውጣ" hint="Take the journal with you. Nothing is locked in.">
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={exportCsv}
              className="w-full rounded-sm border border-border px-3 py-2 text-left text-[12.5px] text-cream hover:border-[#C9A227]/60"
            >
              <span className="block font-medium">Export trades as CSV</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">Spreadsheet-ready, one row per trade.</span>
            </button>
            <button
              type="button"
              onClick={() => void exportJson()}
              className="w-full rounded-sm border border-border px-3 py-2 text-left text-[12.5px] text-cream hover:border-[#C9A227]/60"
            >
              <span className="block font-medium">Full JSON backup</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">Trades, no-trade days, strategies, habits, prop firms, settings.</span>
            </button>
          </div>
        </Panel>

        <Panel title="Restore from backup" amharic="መልስ" hint="Reads a JSON backup and adds its trades back to the journal.">
          <input
            ref={jsonRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) restoreJson(f);
            }}
            className="w-full text-[12px] text-muted-foreground file:mr-3 file:rounded-sm file:border-0 file:bg-[#C9A227]/20 file:px-3 file:py-1.5 file:text-[11.5px] file:text-[#E4C55A]"
          />
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
            Restore adds trades — it does not overwrite what is already here. If you restore the same backup twice you
            will get duplicates; the journal has no accounts, so it cannot tell one import from another.
          </p>
        </Panel>
      </div>

      <Panel title="What this page does not do" amharic="ማስታወሻ">
        <ul className="space-y-1.5 text-[12px] leading-relaxed text-muted-foreground">
          <li>
            <span className="text-cream">No broker sync.</span> MT4, MT5, cTrader and OANDA do not expose a feed this app
            can reach, so fills arrive by CSV import. The word is "import", never "synced".
          </li>
          <li>
            <span className="text-cream">No live prices.</span> R-multiple is computed from the prices you enter, not from
            a market feed.
          </li>
          <li>
            <span className="text-cream">No editing or deleting here.</span> Without accounts the journal adds and views;
            corrections are made in the platform's database panel.
          </li>
        </ul>
      </Panel>
    </div>
  );
}
