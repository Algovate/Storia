import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
    mockEpisodeFindFirst: vi.fn(),
    mockEpisodeUpdate: vi.fn(),
    mockFindEpisodeById: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
            findFirst: mocks.mockEpisodeFindFirst,
            update: mocks.mockEpisodeUpdate,
        },
    },
}));

vi.mock("@/lib/episodes/service", () => ({
    findEpisodeById: mocks.mockFindEpisodeById,
}));

import { PATCH } from "./route";

describe("PATCH /api/episodes/[id]", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockEpisodeFindFirst.mockResolvedValue(null);
    });

    it("rejects panelingStrategy updates when series production lock is enabled", async () => {
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "episode_1",
            seriesId: "series_1",
            episodeNumber: 1,
            series: {
                productionLocks: JSON.stringify({
                    panelingStrategy: true,
                }),
            },
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                panelingStrategy: "sequence_based",
            }),
        } as any;

        const response = await PATCH(req, { params: Promise.resolve({ id: "episode_1" }) });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toContain("panelingStrategy");
        expect(mocks.mockEpisodeUpdate).not.toHaveBeenCalled();
    });
});
