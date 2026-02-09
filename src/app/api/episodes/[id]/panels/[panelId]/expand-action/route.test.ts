import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockPanelFindFirst: vi.fn(),
    mockAsyncTaskCreate: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        panel: {
            findFirst: mocks.mockPanelFindFirst,
        },
        asyncTask: {
            create: mocks.mockAsyncTaskCreate,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/panels/[panelId]/expand-action", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response and skips DB work when ownership check fails", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const response = await POST({} as any, {
            params: Promise.resolve({ id: "ep_denied", panelId: "panel_1" }),
        });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toBe("Forbidden");
        expect(mocks.mockPanelFindFirst).not.toHaveBeenCalled();
        expect(mocks.mockAsyncTaskCreate).not.toHaveBeenCalled();
    });

    it("returns not found when panel does not belong to episode", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockPanelFindFirst.mockResolvedValue(null);

        const response = await POST({} as any, {
            params: Promise.resolve({ id: "ep_1", panelId: "panel_other_episode" }),
        });
        const body = await response.json();

        expect(response.status).toBe(404);
        expect(body.error).toBe("Panel not found");
        expect(mocks.mockAsyncTaskCreate).not.toHaveBeenCalled();
    });
});
