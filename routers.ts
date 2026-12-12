// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
// EYOAB FX Journal. No accounts: publicProcedure only, add-and-read. There is
// deliberately no public update/delete — corrections happen in the platform's
// database panel. Settings and the plan are append-only (newest row wins), so
// the plan selector works without an update procedure.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure } from "./_core/trpc";
import {
  storageCommit,
  storageDeleteAnonymous,
  storagePutUrl,
  storageUploadToken,
  verifyStorageUploadToken,
  StorageError,
} from "./_core/storage";
import * as q from "./db";

const TRADES_PAGE_MAX = 500;

// Accounts are OFF in this journal. The frontend SDK (client/src/_core/useAuth)
// is typed against an `auth` router, so the shape exists — but every procedure
// refuses. There is no sign-up, no login and no session in this app.
const accountsOff = () => {
  throw new TRPCError({
    code: "FORBIDDEN",
    message: "This journal has no accounts — it opens straight into the journal.",
  });
};

const authRouter = router({
  me: publicProcedure.query(() => null),
  login: publicProcedure
    .input(z.object({ email: z.string().max(320), password: z.string().max(1024) }))
    .mutation(accountsOff),
  signup: publicProcedure
    .input(z.object({ email: z.string().max(320), password: z.string().max(1024), name: z.string().max(200).optional() }))
    .mutation(accountsOff),
  logout: publicProcedure.mutation(() => ({ ok: true })),
});

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use YYYY-MM-DD");
const num = z.number().finite();
const optNum = z.number().finite().nullable().optional();

const tradeInput = z.object({
  tradeDate: dateStr,
  pair: z.string().min(1).max(20),
  direction: z.enum(["long", "short"]),
  session: z.string().max(30).nullable().optional(),
  entryPrice: optNum,
  exitPrice: optNum,
  stopLoss: optNum,
  takeProfit: optNum,
  lotSize: optNum,
  pnl: num,
  rMultiple: optNum,
  fees: num.min(-1e9).max(1e9).optional(),
  strategyId: z.string().uuid().nullable().optional(),
  grade: z.enum(["A", "B", "C", "D", "F"]).nullable().optional(),
  conviction: z.number().int().min(1).max(5).nullable().optional(),
  ruleFollowed: z.boolean(),
  emotionBefore: z.string().max(200).nullable().optional(),
  emotionAfter: z.string().max(200).nullable().optional(),
  mistakes: z.string().max(1000).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  screenshotUrl: z
    .string()
    .max(2048)
    .refine((v) => v.startsWith("/app-storage/") || /^https?:\/\//i.test(v), {
      message: "screenshotUrl must be an /app-storage/ path or an http(s) URL",
    })
    .nullable()
    .optional(),
  habitIds: z.array(z.string().uuid()).max(30).optional(),
});

const tradesRouter = router({
  list: publicProcedure
    .input(
      z
        .object({
          limit: z.number().int().min(1).max(TRADES_PAGE_MAX).optional(),
          from: dateStr.optional(),
          to: dateStr.optional(),
          pair: z.string().max(20).optional(),
          direction: z.enum(["long", "short"]).optional(),
          grade: z.enum(["A", "B", "C", "D", "F"]).optional(),
          strategyId: z.string().uuid().optional(),
        })
        .optional(),
    )
    .query(({ input }) => q.listTrades({ limit: input?.limit ?? 200, ...input })),

  get: publicProcedure.input(z.object({ id: z.string().uuid() })).query(async ({ input }) => {
    const row = await q.getTrade(input.id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That trade is not in the journal." });
    return row;
  }),

  create: publicProcedure.input(tradeInput).mutation(({ input }) => q.createTrade(input)),

  import: publicProcedure
    .input(z.object({ rows: z.array(tradeInput).min(1).max(2000) }))
    .mutation(async ({ input }) => ({ imported: await q.importTrades(input.rows) })),
});

const noTradeRouter = router({
  list: publicProcedure
    .input(z.object({ from: dateStr.optional(), to: dateStr.optional() }).optional())
    .query(({ input }) => q.listNoTradeDays(input?.from, input?.to)),

  create: publicProcedure
    .input(
      z.object({
        day: dateStr,
        reason: z.string().max(200).optional(),
        note: z.string().max(2000).optional(),
        disciplineKept: z.boolean(),
      }),
    )
    .mutation(async ({ input }) => {
      const row = await q.createNoTradeDay(input);
      if (!row) throw new TRPCError({ code: "CONFLICT", message: "That day is already marked as a no-trade day." });
      return row;
    }),
});

const strategiesRouter = router({
  list: publicProcedure.query(() => q.listStrategies()),
  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120),
        description: z.string().max(2000).optional(),
        rules: z.string().max(5000).optional(),
      }),
    )
    .mutation(({ input }) => q.createStrategy(input)),
});

const habitsRouter = router({
  list: publicProcedure.query(() => q.listHabits()),
});

const propRouter = router({
  list: publicProcedure.query(() => q.listPropFirms()),
  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120),
        accountSize: optNum,
        phase: z.string().max(40).nullable().optional(),
        status: z.enum(["active", "passed", "failed"]),
        feePaid: num.min(0).max(1e9),
        payoutReceived: num.min(0).max(1e9),
        currency: z.string().min(1).max(8),
        startDate: dateStr.nullable().optional(),
        notes: z.string().max(2000).nullable().optional(),
      }),
    )
    .mutation(({ input }) => q.createPropFirm(input)),
});

const settingsRouter = router({
  get: publicProcedure.query(() => q.getSettings()),
  save: publicProcedure
    .input(
      z.object({
        accountCurrency: z.string().min(1).max(8),
        startingBalance: num.min(0).max(1e12),
        monthlyTargetR: num.min(0).max(1000),
        defaultRiskPct: num.min(0).max(100),
        plan: z.enum(["free", "pro", "proplus"]),
        planCurrency: z.enum(["ETB", "USDT"]),
      }),
    )
    .mutation(({ input }) => q.saveSettings(input)),
});

const analyticsRouter = router({
  get: publicProcedure.query(() => q.getAnalytics()),
});

const dataRouter = router({
  exportAll: publicProcedure.query(() => q.exportAll()),
  count: publicProcedure.query(() => q.countTrades()),
});

// ── file uploads (anonymous, token-guarded) ─────────────────────────────────
function requireUploadToken(key: string, token: string): void {
  if (!verifyStorageUploadToken(key, token)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "that upload does not belong to you" });
  }
}

export function sanitizeBasename(name: string): string {
  const last = name.split(/[/\\]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem = rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}

const filesRouter = router({
  uploadUrl: publicProcedure
    .input(z.object({ name: z.string().min(1).max(255), contentType: z.string().min(1).max(255) }))
    .mutation(async ({ input }) => {
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType);
        return { key, uploadUrl, publicPath, uploadToken: storageUploadToken(key) };
      } catch (e) {
        if (e instanceof StorageError && e.code === "failed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "upload rejected — use a PNG, JPEG, WebP, GIF or PDF file",
          });
        }
        throw e;
      }
    }),

  commit: publicProcedure
    .input(
      z.object({
        key: z.string().min(1).max(512),
        name: z.string().min(1).max(255),
        uploadToken: z.string().min(1).max(64),
      }),
    )
    .mutation(async ({ input }) => {
      requireUploadToken(input.key, input.uploadToken);
      try {
        return await storageCommit(input.key, { name: input.name });
      } catch (e) {
        if (e instanceof StorageError && e.code === "not_found") {
          throw new TRPCError({ code: "NOT_FOUND", message: "upload not found — did the PUT succeed?" });
        }
        if (e instanceof StorageError && e.code === "forbidden") {
          throw new TRPCError({ code: "FORBIDDEN", message: "that upload cannot be committed" });
        }
        throw e;
      }
    }),

  remove: publicProcedure
    .input(z.object({ key: z.string().min(1).max(512), uploadToken: z.string().min(1).max(64) }))
    .mutation(async ({ input }) => {
      requireUploadToken(input.key, input.uploadToken);
      try {
        return await storageDeleteAnonymous(input.key);
      } catch (e) {
        if (e instanceof StorageError && e.code === "forbidden") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "malformed key" });
        }
        throw e;
      }
    }),
});

export const appRouter = router({
  auth: authRouter,
  trades: tradesRouter,
  noTrade: noTradeRouter,
  strategies: strategiesRouter,
  habits: habitsRouter,
  prop: propRouter,
  settings: settingsRouter,
  analytics: analyticsRouter,
  data: dataRouter,
  files: filesRouter,
});

export type AppRouter = typeof appRouter;
