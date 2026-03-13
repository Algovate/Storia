import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireAdmin: vi.fn(),
    mockUpdate: vi.fn(),
    mockDelete: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireAdmin: mocks.mockRequireAdmin,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        apiToken: {
            update: mocks.mockUpdate,
            delete: mocks.mockDelete,
        },
    },
}));

import { DELETE, PATCH } from "./route";

describe("PATCH /api/admin/api-tokens/[id]", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response when requester is not admin", async () => {
        mocks.mockRequireAdmin.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        );

        const request = {
            json: vi.fn().mockResolvedValue({ isActive: false }),
        } as any;

        const response = await PATCH(request, { params: Promise.resolve({ id: "tok_1" }) });
        expect(response.status).toBe(403);
    });

    it("updates isActive state", async () => {
        mocks.mockRequireAdmin.mockResolvedValue({
            id: "admin_1",
            role: "admin",
            email: "admin@example.com",
        });
        mocks.mockUpdate.mockResolvedValue({
            id: "tok_1",
            isActive: false,
            updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        });

        const request = {
            json: vi.fn().mockResolvedValue({ isActive: false }),
        } as any;

        const response = await PATCH(request, { params: Promise.resolve({ id: "tok_1" }) });
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.token.id).toBe("tok_1");
        expect(body.token.isActive).toBe(false);
        expect(mocks.mockUpdate).toHaveBeenCalledTimes(1);
    });
});

describe("DELETE /api/admin/api-tokens/[id]", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("deletes token and returns 204", async () => {
        mocks.mockRequireAdmin.mockResolvedValue({
            id: "admin_1",
            role: "admin",
            email: "admin@example.com",
        });
        mocks.mockDelete.mockResolvedValue({ id: "tok_1" });

        const response = await DELETE({} as any, { params: Promise.resolve({ id: "tok_1" }) });
        expect(response.status).toBe(204);
        expect(mocks.mockDelete).toHaveBeenCalledWith({
            where: { id: "tok_1" },
        });
    });
});
