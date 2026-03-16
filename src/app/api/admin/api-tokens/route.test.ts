import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireAdmin: vi.fn(),
    mockFindMany: vi.fn(),
    mockFindUniqueUser: vi.fn(),
    mockCreate: vi.fn(),
    mockGenerate: vi.fn(),
    mockHash: vi.fn(),
    mockPrefix: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireAdmin: mocks.mockRequireAdmin,
}));

vi.mock("@/lib/auth/apiToken", () => ({
    generateApiTokenValue: mocks.mockGenerate,
    hashApiToken: mocks.mockHash,
    toTokenPrefix: mocks.mockPrefix,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        apiToken: {
            findMany: mocks.mockFindMany,
            create: mocks.mockCreate,
        },
        user: {
            findUnique: mocks.mockFindUniqueUser,
        },
    },
}));

import { GET, POST } from "./route";

describe("GET /api/admin/api-tokens", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response when requester is not admin", async () => {
        mocks.mockRequireAdmin.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        );

        const response = await GET();
        expect(response.status).toBe(403);
    });
});

describe("POST /api/admin/api-tokens", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates token and returns plaintext token once", async () => {
        mocks.mockRequireAdmin.mockResolvedValue({
            id: "admin_1",
            email: "admin@example.com",
            role: "admin",
        });
        mocks.mockFindUniqueUser.mockImplementation(async ({ where }: { where: { id: string } }) => {
            if (where.id === "user_1") return { id: "user_1" };
            if (where.id === "admin_1") return { id: "admin_1" };
            return null;
        });
        mocks.mockGenerate.mockReturnValue("st_raw_token");
        mocks.mockHash.mockReturnValue("hash_value");
        mocks.mockPrefix.mockReturnValue("st_raw_tok");
        mocks.mockCreate.mockResolvedValue({
            id: "token_1",
            name: "LTX Token",
            tokenPrefix: "st_raw_tok",
            isActive: true,
            expiresAt: null,
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
            user: {
                id: "user_1",
                email: "user@example.com",
                name: "User",
                role: "user",
            },
        });

        const request = {
            json: vi.fn().mockResolvedValue({
                name: "LTX Token",
                userId: "user_1",
            }),
        } as any;

        const response = await POST(request);
        const body = await response.json();

        expect(response.status).toBe(201);
        expect(body.plaintextToken).toBe("st_raw_token");
        expect(mocks.mockCreate).toHaveBeenCalledTimes(1);
    });
});
