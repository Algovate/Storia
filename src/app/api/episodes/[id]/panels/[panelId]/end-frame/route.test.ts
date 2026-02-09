import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockPanelFindFirst: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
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
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
        },
        asyncTask: {
            create: mocks.mockAsyncTaskCreate,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/panels/[panelId]/end-frame", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
    });

    it("returns 400 when panel does not belong to episode", async () => {
        mocks.mockPanelFindFirst.mockResolvedValue(null);

        const req = {
            json: vi.fn().mockResolvedValue({ timeRatio: 0.5 }),
        } as any;

        const response = await POST(req, {
            params: Promise.resolve({ id: "ep_1", panelId: "panel_1" }),
        });
        const body = await response.json();

        expect(response.status).toBe(400);
        expect(body.error).toBe("Panel not found");
        expect(mocks.mockAsyncTaskCreate).not.toHaveBeenCalled();
    });

    it("creates keyframe task when panel belongs to episode", async () => {
        mocks.mockPanelFindFirst.mockResolvedValue({
            id: "panel_1",
            episodeId: "ep_1",
            imageUrl: "/uploads/start.png",
            action: "run forward",
            targetVideoDuration: 10,
            videoDuration: 10,
            cameraMotion: null,
        });
        mocks.mockEpisodeFindUnique.mockResolvedValue({ aspectRatio: "16:9" });
        mocks.mockAsyncTaskCreate.mockResolvedValue({ id: "task_1" });

        const req = {
            json: vi.fn().mockResolvedValue({ timeRatio: 0.4 }),
        } as any;

        const response = await POST(req, {
            params: Promise.resolve({ id: "ep_1", panelId: "panel_1" }),
        });
        const body = await response.json();

        expect(response.status).toBe(202);
        expect(body.taskId).toBe("task_1");
        expect(mocks.mockAsyncTaskCreate).toHaveBeenCalledTimes(1);
    });
});
