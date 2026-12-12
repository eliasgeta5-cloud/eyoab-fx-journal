import { describe, expect, it, vi } from "vitest";
import { makeCaller } from "./_core/test-caller";

// Mock every _core module routers.ts touches (see server/_core/test-caller.ts).
vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => ({ login: vi.fn(), logout: vi.fn(), getSession: vi.fn() }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

vi.mock("./_core/storage", () => ({
  storageCommit: vi.fn(),
  storageDeleteAnonymous: vi.fn(),
  storagePutUrl: vi.fn(),
  storageUploadToken: (key: string) => `token-for:${key}`,
  verifyStorageUploadToken: (key: string, token: string) => token === `token-for:${key}`,
  StorageError: class StorageError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

vi.mock("./db", () => ({
  listTrades: vi.fn(),
  getTrade: vi.fn(),
  createTrade: vi.fn(),
  importTrades: vi.fn(),
  listNoTradeDays: vi.fn(),
  createNoTradeDay: vi.fn(),
  listStrategies: vi.fn(),
  createStrategy: vi.fn(),
  listHabits: vi.fn(),
  ensureHabits: vi.fn(),
  listPropFirms: vi.fn(),
  createPropFirm: vi.fn(),
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  getAnalytics: vi.fn(),
  exportAll: vi.fn(),
  countTrades: vi.fn(),
}));

const { sanitizeBasename } = await import("./routers");
const q = await import("./db");

const caller = makeCaller();

const validTrade = {
  tradeDate: "2026-12-11",
  pair: "EURUSD",
  direction: "long" as const,
  pnl: 120,
  ruleFollowed: true,
};

describe("sanitizeBasename", () => {
  it("strips path segments so a key cannot be steered", () => {
    expect(sanitizeBasename("/../shared/report.png")).toBe("report.png");
    expect(sanitizeBasename("..\\..\\evil.png")).toBe("evil.png");
  });

  it("keeps the extension of a non-ASCII stem", () => {
    expect(sanitizeBasename("风景.png")).toBe("upload.png");
  });

  it("falls back to a constant when nothing survives", () => {
    expect(sanitizeBasename("...")).toBe("upload");
  });
});

describe("trades router", () => {
  it("lists trades with a bounded limit", async () => {
    vi.mocked(q.listTrades).mockResolvedValue([] as never);
    await caller.trades.list({ limit: 50 });
    expect(q.listTrades).toHaveBeenCalledWith(expect.objectContaining({ limit: 50 }));
  });

  it("rejects a limit above the page cap", async () => {
    await expect(caller.trades.list({ limit: 5000 })).rejects.toThrow();
  });

  it("creates a trade and passes the validated input through", async () => {
    vi.mocked(q.createTrade).mockResolvedValue({ id: "t1" } as never);
    const res = await caller.trades.create(validTrade);
    expect(res).toEqual({ id: "t1" });
    expect(q.createTrade).toHaveBeenCalledWith(expect.objectContaining({ pair: "EURUSD", pnl: 120 }));
  });

  it("rejects a malformed date", async () => {
    await expect(caller.trades.create({ ...validTrade, tradeDate: "11/12/2026" })).rejects.toThrow();
  });

  it("rejects a direction that is not long or short", async () => {
    await expect(
      // @ts-expect-error deliberately invalid direction
      caller.trades.create({ ...validTrade, direction: "sideways" }),
    ).rejects.toThrow();
  });

  it("rejects a screenshot URL that is not a stored path or http(s)", async () => {
    await expect(
      caller.trades.create({ ...validTrade, screenshotUrl: "javascript:alert(1)" }),
    ).rejects.toThrow();
  });

  it("404s a trade that is not in the journal", async () => {
    vi.mocked(q.getTrade).mockResolvedValue(null);
    await expect(caller.trades.get({ id: "00000000-0000-4000-8000-000000000000" })).rejects.toThrow(
      /not in the journal/,
    );
  });

  it("imports a batch and reports the count", async () => {
    vi.mocked(q.importTrades).mockResolvedValue(2);
    const res = await caller.trades.import({ rows: [validTrade, { ...validTrade, pair: "GBPUSD" }] });
    expect(res).toEqual({ imported: 2 });
  });
});

describe("no-trade days", () => {
  it("reports a conflict when the day is already marked", async () => {
    vi.mocked(q.createNoTradeDay).mockResolvedValue(null as never);
    await expect(
      caller.noTrade.create({ day: "2026-12-10", disciplineKept: true }),
    ).rejects.toThrow(/already marked/);
  });

  it("creates a no-trade day", async () => {
    vi.mocked(q.createNoTradeDay).mockResolvedValue({ id: "d1" } as never);
    const res = await caller.noTrade.create({ day: "2026-12-10", reason: "No setup", disciplineKept: true });
    expect(res).toEqual({ id: "d1" });
  });
});

describe("settings", () => {
  it("saves a plan choice append-only", async () => {
    vi.mocked(q.saveSettings).mockResolvedValue({ id: "s1" } as never);
    await caller.settings.save({
      accountCurrency: "USD",
      startingBalance: 10000,
      monthlyTargetR: 10,
      defaultRiskPct: 1,
      plan: "pro",
      planCurrency: "ETB",
    });
    expect(q.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ plan: "pro", planCurrency: "ETB" }));
  });

  it("rejects an unknown plan", async () => {
    await expect(
      caller.settings.save({
        accountCurrency: "USD",
        startingBalance: 10000,
        monthlyTargetR: 10,
        defaultRiskPct: 1,
        // @ts-expect-error deliberately invalid plan
        plan: "enterprise",
        planCurrency: "ETB",
      }),
    ).rejects.toThrow();
  });
});

describe("accounts are off", () => {
  it("reports no user", async () => {
    await expect(caller.auth.me()).resolves.toBeNull();
  });

  it("refuses login", async () => {
    await expect(caller.auth.login({ email: "a@b.co", password: "password123" })).rejects.toThrow(/no accounts/);
  });
});

describe("file uploads", () => {
  it("refuses a commit without the upload token", async () => {
    await expect(
      caller.files.commit({ key: "abc.png", name: "abc.png", uploadToken: "wrong" }),
    ).rejects.toThrow(/does not belong/);
  });
});
