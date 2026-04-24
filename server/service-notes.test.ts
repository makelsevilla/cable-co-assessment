import { describe, expect, it, vi, beforeEach } from "vitest";

// ─── Hoisted mocks ───
const mocks = vi.hoisted(() => ({
  notes: [] as Array<Record<string, unknown>>,
}));

vi.mock("./db", () => {
  const createChain = () => {
    const chain: Record<string, any> = {};
    chain.from = vi.fn().mockReturnValue(chain);
    chain.where = vi.fn().mockReturnValue(chain);
    chain.orderBy = vi.fn().mockImplementation(() => Promise.resolve(mocks.notes));
    return chain;
  };

  return {
    getDb: vi.fn().mockImplementation(async () => ({
      select: vi.fn().mockImplementation(() => createChain()),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      }),
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    })),
  };
});

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Context helpers ───

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUserContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 2,
    openId: "user-002",
    email: "user@example.com",
    name: "Regular User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createAdminContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "admin-001",
    email: "admin@cable-co.com.au",
    name: "Admin User",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.notes = [];
});

// ═══════════════════════════════════════════════════════════════
// AUTH GATES
// ═══════════════════════════════════════════════════════════════

describe("serviceNotes.list — auth gates", () => {
  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.serviceNotes.list({ serviceRequestId: 1 })).rejects.toThrow();
  });

  it("rejects non-admin users", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.serviceNotes.list({ serviceRequestId: 1 })).rejects.toThrow();
  });

  it("allows admin users", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.serviceNotes.list({ serviceRequestId: 1 });
    expect(result).toHaveProperty("notes");
  });
});

describe("serviceNotes.add — auth gates", () => {
  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(
      caller.serviceNotes.add({ serviceRequestId: 1, content: "note" })
    ).rejects.toThrow();
  });

  it("rejects non-admin users", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(
      caller.serviceNotes.add({ serviceRequestId: 1, content: "note" })
    ).rejects.toThrow();
  });
});

describe("serviceNotes.delete — auth gates", () => {
  it("rejects unauthenticated users", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    await expect(caller.serviceNotes.delete({ noteId: 1 })).rejects.toThrow();
  });

  it("rejects non-admin users", async () => {
    const caller = appRouter.createCaller(createUserContext());
    await expect(caller.serviceNotes.delete({ noteId: 1 })).rejects.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════
// INPUT VALIDATION
// ═══════════════════════════════════════════════════════════════

describe("serviceNotes.add — input validation", () => {
  it("rejects empty content", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    await expect(
      caller.serviceNotes.add({ serviceRequestId: 1, content: "" })
    ).rejects.toThrow();
  });

  it("rejects non-number serviceRequestId", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    await expect(
      // @ts-expect-error testing invalid input
      caller.serviceNotes.add({ serviceRequestId: "abc", content: "hello" })
    ).rejects.toThrow();
  });
});

describe("serviceNotes.delete — input validation", () => {
  it("rejects non-number noteId", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    await expect(
      // @ts-expect-error testing invalid input
      caller.serviceNotes.delete({ noteId: "abc" })
    ).rejects.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════
// SUCCESS PATHS
// ═══════════════════════════════════════════════════════════════

describe("serviceNotes.add — success path", () => {
  it("admin can add a note and receives success", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.serviceNotes.add({
      serviceRequestId: 42,
      content: "Internal note content",
    });
    expect(result.success).toBe(true);
  });
});

describe("serviceNotes.list — success path", () => {
  it("returns empty array when no notes exist", async () => {
    mocks.notes = [];
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.serviceNotes.list({ serviceRequestId: 1 });
    expect(result.notes).toEqual([]);
  });

  it("returns notes for the service request", async () => {
    mocks.notes = [
      {
        id: 1,
        serviceRequestId: 42,
        authorId: 1,
        content: "First note",
        createdAt: new Date(),
      },
    ];
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.serviceNotes.list({ serviceRequestId: 42 });
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0].content).toBe("First note");
  });
});

describe("serviceNotes.delete — success path", () => {
  it("admin can delete a note and receives success", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.serviceNotes.delete({ noteId: 7 });
    expect(result.success).toBe(true);
  });
});
