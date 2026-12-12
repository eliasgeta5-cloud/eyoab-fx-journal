// ── AGENT-OWNED: business data-access ────────────────────────────────────────
// EYOAB FX Journal. No accounts: one single journal, every row is shared.
// Visitors add and view; corrections happen in the platform's database panel.
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "./_core/db";
import {
  habits,
  journalSettings,
  noTradeDays,
  propFirms,
  strategies,
  tradeHabits,
  trades,
} from "../drizzle/schema";

export const DEFAULT_HABITS = [
  { slug: "revenge_trade", name: "Revenge trade", kind: "bad", description: "Entered to win back the last loss" },
  { slug: "moved_stop", name: "Moved stop loss", kind: "bad", description: "Widened the stop after entry" },
  { slug: "oversized_lot", name: "Oversized lot", kind: "bad", description: "Risk above the plan" },
  { slug: "no_plan", name: "No plan", kind: "bad", description: "Traded without a written setup" },
  { slug: "chased_entry", name: "Chased entry", kind: "bad", description: "Entered late, after the move" },
  { slug: "cut_winner_early", name: "Cut winner early", kind: "bad", description: "Closed a winner before target" },
  { slug: "fomo", name: "FOMO", kind: "bad", description: "Entered because price was running" },
  { slug: "overtrading", name: "Overtrading", kind: "bad", description: "More trades than the plan allows" },
  { slug: "waited_for_setup", name: "Waited for the setup", kind: "good", description: "Sat on hands until the plan appeared" },
  { slug: "journaled_before", name: "Journaled before entry", kind: "good", description: "Wrote the plan down first" },
  { slug: "fixed_risk", name: "Fixed risk", kind: "good", description: "Risked the same amount every trade" },
  { slug: "skipped_low_quality", name: "Skipped low-quality setup", kind: "good", description: "Passed on a trade that did not fit" },
] as const;

/** Idempotent: the default habit list exists in every environment, dev and prod,
 *  without depending on a data migration. */
export async function ensureHabits() {
  await db.insert(habits).values(DEFAULT_HABITS.map((h) => ({ ...h }))).onConflictDoNothing();
}

export async function listHabits() {
  await ensureHabits();
  return db.select().from(habits).orderBy(asc(habits.kind), asc(habits.name));
}

// ── settings (append-only; newest row wins) ─────────────────────────────────
export type Settings = {
  accountCurrency: string;
  startingBalance: number;
  monthlyTargetR: number;
  defaultRiskPct: number;
  plan: string;
  planCurrency: string;
};

export async function getSettings(): Promise<Settings> {
  const [row] = await db.select().from(journalSettings).orderBy(desc(journalSettings.createdAt)).limit(1);
  return {
    accountCurrency: row?.accountCurrency ?? "USD",
    startingBalance: row?.startingBalance ?? 10000,
    monthlyTargetR: row?.monthlyTargetR ?? 10,
    defaultRiskPct: row?.defaultRiskPct ?? 1,
    plan: row?.plan ?? "free",
    planCurrency: row?.planCurrency ?? "ETB",
  };
}

export async function saveSettings(input: Settings) {
  const [row] = await db.insert(journalSettings).values(input).returning();
  return row;
}

// ── strategies ──────────────────────────────────────────────────────────────
export async function listStrategies() {
  return db.select().from(strategies).orderBy(desc(strategies.createdAt));
}

export async function createStrategy(input: { name: string; description?: string; rules?: string }) {
  const [row] = await db
    .insert(strategies)
    .values({ name: input.name, description: input.description ?? null, rules: input.rules ?? null })
    .returning();
  return row;
}

// ── trades ──────────────────────────────────────────────────────────────────
export type TradeInput = {
  tradeDate: string;
  pair: string;
  direction: string;
  session?: string | null;
  entryPrice?: number | null;
  exitPrice?: number | null;
  stopLoss?: number | null;
  takeProfit?: number | null;
  lotSize?: number | null;
  pnl: number;
  rMultiple?: number | null;
  fees?: number;
  strategyId?: string | null;
  grade?: string | null;
  conviction?: number | null;
  ruleFollowed: boolean;
  emotionBefore?: string | null;
  emotionAfter?: string | null;
  mistakes?: string | null;
  notes?: string | null;
  screenshotUrl?: string | null;
  habitIds?: string[];
};

export async function listTrades(opts: {
  limit: number;
  from?: string;
  to?: string;
  pair?: string;
  direction?: string;
  grade?: string;
  strategyId?: string;
}) {
  const where = [
    opts.from ? gte(trades.tradeDate, opts.from) : undefined,
    opts.to ? lte(trades.tradeDate, opts.to) : undefined,
    opts.pair ? eq(trades.pair, opts.pair) : undefined,
    opts.direction ? eq(trades.direction, opts.direction) : undefined,
    opts.grade ? eq(trades.grade, opts.grade) : undefined,
    opts.strategyId ? eq(trades.strategyId, opts.strategyId) : undefined,
  ].filter(Boolean);
  const rows = await db
    .select()
    .from(trades)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(trades.tradeDate), desc(trades.createdAt))
    .limit(opts.limit);
  return withHabits(rows);
}

async function withHabits(rows: (typeof trades.$inferSelect)[]) {
  if (rows.length === 0) return rows.map((r) => ({ ...r, habitIds: [] as string[] }));
  const links = await db
    .select()
    .from(tradeHabits)
    .where(inArray(tradeHabits.tradeId, rows.map((r) => r.id)));
  const byTrade = new Map<string, string[]>();
  for (const l of links) {
    const list = byTrade.get(l.tradeId) ?? [];
    list.push(l.habitId);
    byTrade.set(l.tradeId, list);
  }
  return rows.map((r) => ({ ...r, habitIds: byTrade.get(r.id) ?? [] }));
}

export async function getTrade(id: string) {
  const [row] = await db.select().from(trades).where(eq(trades.id, id)).limit(1);
  if (!row) return null;
  const [withH] = await withHabits([row]);
  return withH;
}

export async function createTrade(input: TradeInput) {
  const { habitIds, ...values } = input;
  const [row] = await db
    .insert(trades)
    .values({
      tradeDate: values.tradeDate,
      pair: values.pair,
      direction: values.direction,
      session: values.session ?? null,
      entryPrice: values.entryPrice ?? null,
      exitPrice: values.exitPrice ?? null,
      stopLoss: values.stopLoss ?? null,
      takeProfit: values.takeProfit ?? null,
      lotSize: values.lotSize ?? null,
      pnl: values.pnl,
      rMultiple: values.rMultiple ?? null,
      fees: values.fees ?? 0,
      strategyId: values.strategyId ?? null,
      grade: values.grade ?? null,
      conviction: values.conviction ?? null,
      ruleFollowed: values.ruleFollowed,
      emotionBefore: values.emotionBefore ?? null,
      emotionAfter: values.emotionAfter ?? null,
      mistakes: values.mistakes ?? null,
      notes: values.notes ?? null,
      screenshotUrl: values.screenshotUrl ?? null,
    })
    .returning();
  if (habitIds?.length) {
    await db
      .insert(tradeHabits)
      .values(habitIds.map((habitId) => ({ tradeId: row.id, habitId })))
      .onConflictDoNothing();
  }
  return row;
}

/** Bulk insert for CSV import. Returns how many rows landed. */
export async function importTrades(rows: TradeInput[]) {
  if (rows.length === 0) return 0;
  const inserted = await db
    .insert(trades)
    .values(
      rows.map((v) => ({
        tradeDate: v.tradeDate,
        pair: v.pair,
        direction: v.direction,
        session: v.session ?? null,
        entryPrice: v.entryPrice ?? null,
        exitPrice: v.exitPrice ?? null,
        stopLoss: v.stopLoss ?? null,
        takeProfit: v.takeProfit ?? null,
        lotSize: v.lotSize ?? null,
        pnl: v.pnl,
        rMultiple: v.rMultiple ?? null,
        fees: v.fees ?? 0,
        grade: v.grade ?? null,
        conviction: v.conviction ?? null,
        ruleFollowed: v.ruleFollowed,
        emotionBefore: v.emotionBefore ?? null,
        emotionAfter: v.emotionAfter ?? null,
        mistakes: v.mistakes ?? null,
        notes: v.notes ?? null,
      })),
    )
    .returning({ id: trades.id });
  return inserted.length;
}

// ── no-trade days ───────────────────────────────────────────────────────────
export async function listNoTradeDays(from?: string, to?: string) {
  const where = [
    from ? gte(noTradeDays.day, from) : undefined,
    to ? lte(noTradeDays.day, to) : undefined,
  ].filter(Boolean);
  return db
    .select()
    .from(noTradeDays)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(noTradeDays.day))
    .limit(400);
}

export async function createNoTradeDay(input: {
  day: string;
  reason?: string;
  note?: string;
  disciplineKept: boolean;
}) {
  const [row] = await db
    .insert(noTradeDays)
    .values({
      day: input.day,
      reason: input.reason ?? null,
      note: input.note ?? null,
      disciplineKept: input.disciplineKept,
    })
    .onConflictDoNothing()
    .returning();
  return row ?? null;
}

// ── prop firms ──────────────────────────────────────────────────────────────
export async function listPropFirms() {
  return db.select().from(propFirms).orderBy(desc(propFirms.createdAt));
}

export async function createPropFirm(input: {
  name: string;
  accountSize?: number | null;
  phase?: string | null;
  status: string;
  feePaid: number;
  payoutReceived: number;
  currency: string;
  startDate?: string | null;
  notes?: string | null;
}) {
  const [row] = await db
    .insert(propFirms)
    .values({
      name: input.name,
      accountSize: input.accountSize ?? null,
      phase: input.phase ?? null,
      status: input.status,
      feePaid: input.feePaid,
      payoutReceived: input.payoutReceived,
      currency: input.currency,
      startDate: input.startDate ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  return row;
}

// ── analytics ───────────────────────────────────────────────────────────────
export type Analytics = Awaited<ReturnType<typeof getAnalytics>>;

export async function getAnalytics() {
  const [allTrades, allHabits, allDays, firms, settings] = await Promise.all([
    db.select().from(trades).orderBy(asc(trades.tradeDate), asc(trades.createdAt)).limit(5000),
    listHabits(),
    db.select().from(noTradeDays).limit(2000),
    listPropFirms(),
    getSettings(),
  ]);

  const links = allTrades.length
    ? await db.select().from(tradeHabits).where(inArray(tradeHabits.tradeId, allTrades.map((t) => t.id)))
    : [];
  const habitsByTrade = new Map<string, string[]>();
  for (const l of links) {
    const list = habitsByTrade.get(l.tradeId) ?? [];
    list.push(l.habitId);
    habitsByTrade.set(l.tradeId, list);
  }

  const wins = allTrades.filter((t) => t.pnl > 0);
  const losses = allTrades.filter((t) => t.pnl < 0);
  const netPnl = allTrades.reduce((s, t) => s + t.pnl - (t.fees ?? 0), 0);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const rValues = allTrades.map((t) => t.rMultiple).filter((r): r is number => r != null);
  const avgR = rValues.length ? rValues.reduce((a, b) => a + b, 0) / rValues.length : 0;
  const totalR = rValues.reduce((a, b) => a + b, 0);

  // equity curve, cumulative net P/L in date order
  let running = settings.startingBalance;
  const equity = allTrades.map((t) => {
    running += t.pnl - (t.fees ?? 0);
    return { date: t.tradeDate, value: Math.round(running * 100) / 100 };
  });

  // weekday performance (0=Sun)
  const weekday = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ day: d, pnl: 0, count: 0, wins: 0 }));
  for (const t of allTrades) {
    const d = new Date(`${t.tradeDate}T00:00:00Z`).getUTCDay();
    const bucket = weekday[d];
    bucket.pnl += t.pnl;
    bucket.count += 1;
    if (t.pnl > 0) bucket.wins += 1;
  }

  // grade distribution
  const grades = ["A", "B", "C", "D", "F"].map((g) => ({
    grade: g,
    count: allTrades.filter((t) => t.grade === g).length,
    pnl: allTrades.filter((t) => t.grade === g).reduce((s, t) => s + t.pnl, 0),
  }));

  // habit breakdown: P/L when present vs absent
  const habitStats = allHabits.map((h) => {
    const withHabit = allTrades.filter((t) => (habitsByTrade.get(t.id) ?? []).includes(h.id));
    const pnlWith = withHabit.reduce((s, t) => s + t.pnl, 0);
    const count = withHabit.length;
    const avgWith = count ? pnlWith / count : 0;
    const without = allTrades.filter((t) => !(habitsByTrade.get(t.id) ?? []).includes(h.id));
    const avgWithout = without.length ? without.reduce((s, t) => s + t.pnl, 0) / without.length : 0;
    return {
      id: h.id,
      name: h.name,
      kind: h.kind,
      count,
      pnl: Math.round(pnlWith * 100) / 100,
      avgPnl: Math.round(avgWith * 100) / 100,
      avgWithout: Math.round(avgWithout * 100) / 100,
      cost: Math.round((avgWith - avgWithout) * count * 100) / 100,
    };
  });

  const badHabits = habitStats.filter((h) => h.kind === "bad" && h.count > 0);
  const costliest = badHabits.length
    ? badHabits.reduce((worst, h) => (h.cost < worst.cost ? h : worst), badHabits[0])
    : null;

  // win rate by pair / session / grade
  const groupBy = (key: (t: (typeof allTrades)[number]) => string | null) => {
    const map = new Map<string, { key: string; count: number; wins: number; pnl: number }>();
    for (const t of allTrades) {
      const k = key(t) ?? "—";
      const cur = map.get(k) ?? { key: k, count: 0, wins: 0, pnl: 0 };
      cur.count += 1;
      if (t.pnl > 0) cur.wins += 1;
      cur.pnl += t.pnl;
      map.set(k, cur);
    }
    return [...map.values()]
      .map((v) => ({ ...v, winRate: v.count ? Math.round((v.wins / v.count) * 100) : 0 }))
      .sort((a, b) => b.count - a.count);
  };

  // strategy adherence
  const allStrategies = await listStrategies();
  const strategyStats = allStrategies.map((s) => {
    const rows = allTrades.filter((t) => t.strategyId === s.id);
    const followed = rows.filter((t) => t.ruleFollowed).length;
    return {
      id: s.id,
      name: s.name,
      trades: rows.length,
      adherence: rows.length ? Math.round((followed / rows.length) * 100) : 0,
      pnl: Math.round(rows.reduce((sum, t) => sum + t.pnl, 0) * 100) / 100,
    };
  });

  const ruleFollowedTrades = allTrades.filter((t) => t.ruleFollowed);
  const ruleBrokenTrades = allTrades.filter((t) => !t.ruleFollowed);

  const propTotals = firms.reduce(
    (acc, f) => ({ fees: acc.fees + f.feePaid, payouts: acc.payouts + f.payoutReceived }),
    { fees: 0, payouts: 0 },
  );

  return {
    settings,
    totals: {
      trades: allTrades.length,
      netPnl: Math.round(netPnl * 100) / 100,
      winRate: allTrades.length ? Math.round((wins.length / allTrades.length) * 100) : 0,
      avgR: Math.round(avgR * 100) / 100,
      totalR: Math.round(totalR * 100) / 100,
      profitFactor: grossLoss > 0 ? Math.round((grossWin / grossLoss) * 100) / 100 : grossWin > 0 ? 99 : 0,
      expectancy: allTrades.length ? Math.round((netPnl / allTrades.length) * 100) / 100 : 0,
      noTradeDays: allDays.length,
      disciplineScore: allTrades.length
        ? Math.round((ruleFollowedTrades.length / allTrades.length) * 100)
        : 0,
      ruleBroken: ruleBrokenTrades.length,
      ruleBrokenCost: Math.round(ruleBrokenTrades.reduce((s, t) => s + t.pnl, 0) * 100) / 100,
    },
    equity,
    weekday,
    grades,
    habitStats,
    costliest,
    byPair: groupBy((t) => t.pair),
    bySession: groupBy((t) => t.session),
    byGrade: groupBy((t) => t.grade),
    strategyStats,
    propFirms: firms,
    propTotals: {
      fees: Math.round(propTotals.fees * 100) / 100,
      payouts: Math.round(propTotals.payouts * 100) / 100,
      net: Math.round((propTotals.payouts - propTotals.fees) * 100) / 100,
    },
    rDistribution: rValues,
  };
}

/** Everything, for the JSON backup. */
export async function exportAll() {
  const [t, h, s, d, f, settings] = await Promise.all([
    db.select().from(trades).orderBy(asc(trades.tradeDate)).limit(20000),
    listHabits(),
    listStrategies(),
    db.select().from(noTradeDays).limit(5000),
    listPropFirms(),
    getSettings(),
  ]);
  const links = t.length
    ? await db.select().from(tradeHabits).where(inArray(tradeHabits.tradeId, t.map((x) => x.id)))
    : [];
  return {
    app: "eyoab-fx-journal",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    trades: t,
    habits: h,
    strategies: s,
    noTradeDays: d,
    propFirms: f,
    tradeHabits: links,
  };
}

export async function countTrades() {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(trades);
  return row?.n ?? 0;
}
