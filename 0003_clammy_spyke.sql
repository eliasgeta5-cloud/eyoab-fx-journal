CREATE TABLE "habits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'bad' NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_currency" text DEFAULT 'USD' NOT NULL,
	"starting_balance" double precision DEFAULT 10000 NOT NULL,
	"monthly_target_r" double precision DEFAULT 10 NOT NULL,
	"default_risk_pct" double precision DEFAULT 1 NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"plan_currency" text DEFAULT 'ETB' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "no_trade_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"reason" text,
	"note" text,
	"discipline_kept" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prop_firms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"account_size" double precision,
	"phase" text,
	"status" text DEFAULT 'active' NOT NULL,
	"fee_paid" double precision DEFAULT 0 NOT NULL,
	"payout_received" double precision DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"start_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "strategies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"rules" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trade_habits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trade_id" uuid NOT NULL,
	"habit_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trade_date" date NOT NULL,
	"pair" text NOT NULL,
	"direction" text NOT NULL,
	"session" text,
	"entry_price" double precision,
	"exit_price" double precision,
	"stop_loss" double precision,
	"take_profit" double precision,
	"lot_size" double precision,
	"pnl" double precision DEFAULT 0 NOT NULL,
	"r_multiple" double precision,
	"fees" double precision DEFAULT 0 NOT NULL,
	"strategy_id" uuid,
	"grade" text,
	"conviction" integer,
	"rule_followed" boolean DEFAULT true NOT NULL,
	"emotion_before" text,
	"emotion_after" text,
	"mistakes" text,
	"notes" text,
	"screenshot_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trade_habits" ADD CONSTRAINT "trade_habits_trade_id_trades_id_fk" FOREIGN KEY ("trade_id") REFERENCES "public"."trades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_habits" ADD CONSTRAINT "trade_habits_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trades" ADD CONSTRAINT "trades_strategy_id_strategies_id_fk" FOREIGN KEY ("strategy_id") REFERENCES "public"."strategies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "habits_slug_uq" ON "habits" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "no_trade_days_day_uq" ON "no_trade_days" USING btree ("day");--> statement-breakpoint
CREATE UNIQUE INDEX "trade_habits_uq" ON "trade_habits" USING btree ("trade_id","habit_id");--> statement-breakpoint
CREATE INDEX "trade_habits_habit_idx" ON "trade_habits" USING btree ("habit_id");--> statement-breakpoint
CREATE INDEX "trades_date_idx" ON "trades" USING btree ("trade_date");--> statement-breakpoint
CREATE INDEX "trades_pair_idx" ON "trades" USING btree ("pair");--> statement-breakpoint
CREATE INDEX "trades_strategy_idx" ON "trades" USING btree ("strategy_id");