import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
    mockPanelCount: vi.fn(),
    mockAsyncTaskCreate: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
        },
        panel: {
            count: mocks.mockPanelCount,
        },
        asyncTask: {
            create: mocks.mockAsyncTaskCreate,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/export", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response and skips DB work when ownership check fails", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const req = {
            json: vi.fn().mockResolvedValue({ format: "video-assets" }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep_unauthorized" }) });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toBe("Forbidden");
        expect(mocks.mockEpisodeFindUnique).not.toHaveBeenCalled();
        expect(mocks.mockPanelCount).not.toHaveBeenCalled();
        expect(mocks.mockAsyncTaskCreate).not.toHaveBeenCalled();
    });

    it("queues export task when ownership check passes", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep_1",
            name: "Episode One",
            story: { id: "story_1" },
            audioDirectorPlan: "{}",
        });
        mocks.mockPanelCount.mockResolvedValue(2);
        mocks.mockAsyncTaskCreate.mockResolvedValue({
            id: "task_1",
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                format: "video-assets",
                panelIds: ["p1", "p2"],
                jsonOnly: true,
            }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep_1" }) });
        const body = await response.json();

        expect(response.status).toBe(202);
        expect(body.taskId).toBe("task_1");
        expect(body.format).toBe("video-assets");
        expect(mocks.mockAsyncTaskCreate).toHaveBeenCalledTimes(1);
    });
});
