import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { monthGrid, WEEKDAYS, money, rMultiple } from "@/lib/journal";

export type DayTrade = {
  id: string;
  tradeDate: string;
  pnl: number;
  rMultiple: number | null;
  pair: string;
  grade: string | null;
};

export type DayNoTrade = { id: string; day: string; reason: string | null };

export function MonthCalendar({
  year,
  month,
  trades,
  noTradeDays,
  onSelectDay,
  selectedDay,
  compact = false,
}: {
  year: number;
  month: number;
  trades: DayTrade[];
  noTradeDays: DayNoTrade[];
  onSelectDay?: (date: string) => void;
  selectedDay?: string | null;
  compact?: boolean;
}) {
  const cells = useMemo(() => monthGrid(year, month), [year, month]);

  const byDay = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; r: number; pairs: string[] }>();
    for (const t of trades) {
      const cur = map.get(t.tradeDate) ?? { pnl: 0, count: 0, r: 0, pairs: [] };
      cur.pnl += t.pnl;
      cur.count += 1;
      cur.r += t.rMultiple ?? 0;
      if (!cur.pairs.includes(t.pair)) cur.pairs.push(t.pair);
      map.set(t.tradeDate, cur);
    }
    return map;
  }, [trades]);

  const noTradeSet = useMemo(() => new Set(noTradeDays.map((d) => d.day)), [noTradeDays]);

  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1">
        {WEEKDAYS.map((d, i) => (
          <div
            key={d}
            className={cn(
              "pb-1 text-center text-[10px] uppercase tracking-[0.14em]",
              i === 0 || i === 6 ? "text-muted-foreground/50" : "text-muted-foreground",
            )}
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const day = byDay.get(cell.date);
          const isNoTrade = noTradeSet.has(cell.date);
          const selected = selectedDay === cell.date;
          const positive = (day?.pnl ?? 0) > 0;
          const negative = (day?.pnl ?? 0) < 0;
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => onSelectDay?.(cell.date)}
              className={cn(
                "group relative flex flex-col items-stretch rounded-sm border text-left transition-colors",
                compact ? "min-h-[54px] p-1.5" : "min-h-[86px] p-2",
                cell.inMonth ? "border-border/70 bg-[#0E3327]/60" : "border-transparent bg-transparent opacity-35",
                day && "border-border",
                positive && "bg-[#3E8E6E]/10",
                negative && "bg-[#B4552D]/10",
                selected && "ring-1 ring-[#C9A227]",
                onSelectDay && "hover:border-[#C9A227]/60",
              )}
            >
              <span
                className={cn(
                  "num text-[11.5px] leading-none",
                  cell.inMonth ? "text-muted-foreground" : "text-muted-foreground/50",
                )}
              >
                {cell.day}
              </span>

              {day ? (
                <>
                  <span
                    className={cn(
                      "num mt-auto text-[12.5px] leading-tight",
                      positive ? "text-[#3E8E6E]" : negative ? "text-[#B4552D]" : "text-cream",
                    )}
                  >
                    {money(day.pnl)}
                  </span>
                  {!compact && (
                    <span className="mt-0.5 truncate text-[9.5px] text-muted-foreground">
                      {day.count} {day.count === 1 ? "trade" : "trades"} · {rMultiple(day.r)}
                    </span>
                  )}
                  {compact && (
                    <span className="mt-0.5 text-[9px] text-muted-foreground">{day.count}t</span>
                  )}
                </>
              ) : isNoTrade ? (
                <span className="mt-auto flex items-center gap-1 text-[9.5px] text-[#C9A227]/80">
                  <span className="inline-block h-1 w-1 rounded-full bg-[#C9A227]" />
                  {compact ? "no" : "no-trade"}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
