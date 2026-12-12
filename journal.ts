// Shared formatting + domain helpers used by every page.

export const PAIRS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURGBP",
  "EURJPY",
  "GBPJPY",
  "XAUUSD",
  "US30",
  "NAS100",
];

export const SESSIONS = ["London", "New York", "Asia"] as const;
export const GRADES = ["A", "B", "C", "D", "F"] as const;
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const PLAN_PRICES = {
  free: { ETB: 0, USDT: 0 },
  pro: { ETB: 1200, USDT: 22 },
  proplus: { ETB: 2800, USDT: 50 },
} as const;

export const PLAN_LIMITS = {
  free: { trades: 30, label: "30 trades" },
  pro: { trades: Infinity, label: "Unlimited trades" },
  proplus: { trades: Infinity, label: "Unlimited trades" },
} as const;

export function money(value: number | null | undefined, currency = "USD") {
  const n = value ?? 0;
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${currency === "USD" ? "$" : ""}${formatted}${currency === "USD" ? "" : ` ${currency}`}`;
}

export function signedMoney(value: number | null | undefined, currency = "USD") {
  const n = value ?? 0;
  const prefix = n > 0 ? "+" : "";
  return `${prefix}${money(n, currency)}`;
}

export function rMultiple(value: number | null | undefined) {
  if (value == null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(2)}R`;
}

export function pct(value: number | null | undefined) {
  return `${Math.round(value ?? 0)}%`;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** Days in a month grid, Monday-first, padded to whole weeks. */
export function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: { date: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < startOffset; i++) {
    const d = new Date(year, month, 1 - (startOffset - i));
    cells.push({ date: iso(d), day: d.getDate(), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: iso(new Date(year, month, d)), day: d, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const last = new Date(cells[cells.length - 1].date + "T00:00:00");
    last.setDate(last.getDate() + 1);
    cells.push({ date: iso(last), day: last.getDate(), inMonth: false });
  }
  return cells;
}

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function shortDate(value: string) {
  const d = new Date(`${value}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function gradeTone(grade: string | null | undefined) {
  switch (grade) {
    case "A":
      return "text-[#3E8E6E] border-[#3E8E6E]/40 bg-[#3E8E6E]/10";
    case "B":
      return "text-[#C9A227] border-[#C9A227]/40 bg-[#C9A227]/10";
    case "C":
      return "text-[#d8c9a8] border-[#d8c9a8]/30 bg-[#d8c9a8]/10";
    case "D":
      return "text-[#d08a5e] border-[#d08a5e]/40 bg-[#d08a5e]/10";
    case "F":
      return "text-[#B4552D] border-[#B4552D]/50 bg-[#B4552D]/15";
    default:
      return "text-muted-foreground border-border bg-muted/40";
  }
}

export function pnlTone(value: number) {
  if (value > 0) return "text-[#3E8E6E]";
  if (value < 0) return "text-[#B4552D]";
  return "text-muted-foreground";
}

/** R-multiple from the prices entered, when the trade did not supply one. */
export function deriveR(input: {
  direction: string;
  entryPrice?: number | null;
  exitPrice?: number | null;
  stopLoss?: number | null;
}): number | null {
  const { direction, entryPrice, exitPrice, stopLoss } = input;
  if (entryPrice == null || exitPrice == null || stopLoss == null) return null;
  const risk = Math.abs(entryPrice - stopLoss);
  if (risk === 0) return null;
  const move = direction === "long" ? exitPrice - entryPrice : entryPrice - exitPrice;
  return Math.round((move / risk) * 100) / 100;
}

// ── CSV ─────────────────────────────────────────────────────────────────────
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = cell == null ? "" : String(cell);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
}

export function download(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Normalise a date from a broker/Notion export into YYYY-MM-DD. */
export function normaliseDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  // 2026-12-11 / 2026.12.11 / 2026/12/11
  let m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  // 11/12/2026 or 12/11/2026 — MT4/MT5 export as YYYY.MM.DD, Notion as ISO
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    // day-first when the first part cannot be a month
    const [day, month] = a > 12 ? [a, b] : [b, a];
    return `${m[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return iso(d);
  return null;
}

export function toNumber(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  const cleaned = raw.replace(/[^0-9.\-]/g, "").replace(/(?!^)-/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
