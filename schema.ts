import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  bigint,
  date,
  boolean,
  integer,
  doublePrecision,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull().unique(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES — EYOAB FX Journal. No accounts: one single journal, every
// row is shared. Visitors add and view; corrections happen in the platform's
// database panel.
// ─────────────────────────────────────────────────────────────────────────────

export const strategies = pgTable("strategies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  rules: text("rules"), // one rule per line
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const habits = pgTable(
  "habits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("bad"), // 'good' | 'bad'
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("habits_slug_uq").on(t.slug)],
);

export const trades = pgTable(
  "trades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tradeDate: date("trade_date").notNull(),
    pair: text("pair").notNull(),
    direction: text("direction").notNull(), // 'long' | 'short'
    session: text("session"), // London | New York | Asia
    entryPrice: doublePrecision("entry_price"),
    exitPrice: doublePrecision("exit_price"),
    stopLoss: doublePrecision("stop_loss"),
    takeProfit: doublePrecision("take_profit"),
    lotSize: doublePrecision("lot_size"),
    pnl: doublePrecision("pnl").notNull().default(0),
    rMultiple: doublePrecision("r_multiple"),
    fees: doublePrecision("fees").notNull().default(0),
    strategyId: uuid("strategy_id").references(() => strategies.id, { onDelete: "set null" }),
    grade: text("grade"), // A | B | C | D | F
    conviction: integer("conviction"), // 1..5
    ruleFollowed: boolean("rule_followed").notNull().default(true),
    emotionBefore: text("emotion_before"),
    emotionAfter: text("emotion_after"),
    mistakes: text("mistakes"), // comma separated
    notes: text("notes"),
    screenshotUrl: text("screenshot_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("trades_date_idx").on(t.tradeDate),
    index("trades_pair_idx").on(t.pair),
    index("trades_strategy_idx").on(t.strategyId),
  ],
);

export const tradeHabits = pgTable(
  "trade_habits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tradeId: uuid("trade_id")
      .notNull()
      .references(() => trades.id, { onDelete: "cascade" }),
    habitId: uuid("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("trade_habits_uq").on(t.tradeId, t.habitId),
    index("trade_habits_habit_idx").on(t.habitId),
  ],
);

export const noTradeDays = pgTable(
  "no_trade_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    day: date("day").notNull(),
    reason: text("reason"),
    note: text("note"),
    disciplineKept: boolean("discipline_kept").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("no_trade_days_day_uq").on(t.day)],
);

export const propFirms = pgTable("prop_firms", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  accountSize: doublePrecision("account_size"),
  phase: text("phase"), // Challenge | Verification | Funded
  status: text("status").notNull().default("active"), // active | passed | failed
  feePaid: doublePrecision("fee_paid").notNull().default(0),
  payoutReceived: doublePrecision("payout_received").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  startDate: date("start_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Scaffold example table, kept so drizzle-kit's snapshot diff stays
// non-interactive. The journal does not read or write it.
export const items = pgTable("items", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  notes: text("notes"),
  coverUrl: text("cover_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Append-only: each change is a new row, the newest row is the current setting.
// That is how the plan selector and settings work without an update procedure.
export const journalSettings = pgTable("journal_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountCurrency: text("account_currency").notNull().default("USD"),
  startingBalance: doublePrecision("starting_balance").notNull().default(10000),
  monthlyTargetR: doublePrecision("monthly_target_r").notNull().default(10),
  defaultRiskPct: doublePrecision("default_risk_pct").notNull().default(1),
  plan: text("plan").notNull().default("free"), // free | pro | proplus
  planCurrency: text("plan_currency").notNull().default("ETB"), // ETB | USDT
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
