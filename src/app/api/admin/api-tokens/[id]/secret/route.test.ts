import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireAdmin: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireAdmin: mocks.mockRequireAdmin,
}));

import { GET } from "./route";

describe("GET /api/admin/api-tokens/[id]/secret", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response when requester is not admin", async () => {
        mocks.mockRequireAdmin.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        );

        const response = await GET({} as any, { params: Promise.resolve({ id: "tok_1" }) });
        expect(response.status).toBe(403);
    });

    it("returns gone because plaintext tokens are not stored", async () => {
        mocks.mockRequireAdmin.mockResolvedValue({
            id: "admin_1",
            role: "admin",
            email: "admin@example.com",
        });

        const response = await GET({} as any, { params: Promise.resolve({ id: "tok_1" }) });
        const body = await response.json();

        expect(response.status).toBe(410);
        expect(body.error).toContain("only shown once");
    });
});
