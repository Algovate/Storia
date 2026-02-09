import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockResolveSceneId: vi.fn(),
    mockShiftPanelOrders: vi.fn(),
    mockResequencePanelOrders: vi.fn(),
    mockCopyPanelAttributes: vi.fn(),
    mockPanelFindFirst: vi.fn(),
    mockPanelCreate: vi.fn(),
    mockPanelFindUnique: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/panels/serverUtils", () => ({
    resolveSceneId: mocks.mockResolveSceneId,
    shiftPanelOrders: mocks.mockShiftPanelOrders,
    resequencePanelOrders: mocks.mockResequencePanelOrders,
}));

vi.mock("@/lib/panels/utils", () => ({
    copyPanelAttributes: mocks.mockCopyPanelAttributes,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        panel: {
            findFirst: mocks.mockPanelFindFirst,
            create: mocks.mockPanelCreate,
            findUnique: mocks.mockPanelFindUnique,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/panels", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockCopyPanelAttributes.mockReturnValue({});
        mocks.mockResolveSceneId.mockResolvedValue("scene_1");
        mocks.mockPanelCreate.mockResolvedValue({
            id: "panel_1",
            episodeId: "ep_1",
            order: 1,
        });
        mocks.mockPanelFindUnique.mockResolvedValue({
            id: "panel_1",
            episodeId: "ep_1",
            order: 1,
        });
    });

    it("returns auth response and skips DB work when ownership check fails", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const req = {
            json: vi.fn().mockResolvedValue({ order: 1, action: "a" }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep_denied" }) });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toBe("Forbidden");
        expect(mocks.mockPanelCreate).not.toHaveBeenCalled();
    });

    it("scopes sourcePanel lookup to current episode", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockPanelFindFirst.mockResolvedValue(null);

        const req = {
            json: vi.fn().mockResolvedValue({
                order: 1,
                action: "new action",
                sourcePanelId: "source_1",
            }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep_1" }) });

        expect(response.status).toBe(200);
        expect(mocks.mockPanelFindFirst).toHaveBeenCalledWith({
            where: { id: "source_1", episodeId: "ep_1" },
        });
    });
});
