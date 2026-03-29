import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockCharacterFindFirst: vi.fn(),
    mockCharacterFindUnique: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
    mockAsyncTaskCreate: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        character: {
            findFirst: mocks.mockCharacterFindFirst,
            findUnique: mocks.mockCharacterFindUnique,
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

describe("POST /api/episodes/[id]/characters/[charId]/reference", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({ id: "user-1" });
        mocks.mockCharacterFindUnique.mockResolvedValue(null);
        mocks.mockAsyncTaskCreate.mockResolvedValue({ id: "task-1" });
    });

    it("uses only series style references in task metadata", async () => {
        mocks.mockCharacterFindFirst.mockResolvedValue({
            id: "char-1",
            episodeId: "ep-1",
            name: "介秋衡",
            appearance: "sharp face",
            clothing: "green robe",
            colors: "green",
            isMain: false,
            defaultForm: null,
            forms: [],
        });
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            styleReferenceImages: null,
            series: {
                styleReferenceImages: JSON.stringify([{ imageUrl: "/styles/series-a.png" }]),
                imageGenModel: "model-a",
            },
        });

        const request = {
            json: vi.fn().mockResolvedValue({ regenerate: true }),
        } as any;

        const response = await POST(request, {
            params: Promise.resolve({ id: "ep-1", charId: "char-1" }),
        });

        expect(response.status).toBe(202);
        expect(mocks.mockAsyncTaskCreate).toHaveBeenCalledTimes(1);

        const payload = JSON.parse(mocks.mockAsyncTaskCreate.mock.calls[0][0].data.metadata);
        expect(payload.styleReferenceImageUrls).toEqual(["/styles/series-a.png"]);
        expect(payload).not.toHaveProperty("styleRefCharId");
    });

    it("does not fall back to other characters when no style references exist", async () => {
        mocks.mockCharacterFindFirst.mockResolvedValue({
            id: "char-2",
            episodeId: "ep-1",
            name: "常丰",
            appearance: "older scholar",
            clothing: "black robe",
            colors: "black",
            isMain: false,
            defaultForm: null,
            forms: [],
        });
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            styleReferenceImages: null,
            series: {
                styleReferenceImages: null,
                imageGenModel: "model-a",
            },
        });

        const request = {
            json: vi.fn().mockResolvedValue({ regenerate: true }),
        } as any;

        await POST(request, {
            params: Promise.resolve({ id: "ep-1", charId: "char-2" }),
        });

        const payload = JSON.parse(mocks.mockAsyncTaskCreate.mock.calls[0][0].data.metadata);
        expect(payload.styleReferenceImageUrls).toBeUndefined();
        expect(payload).not.toHaveProperty("styleRefCharId");
    });

    it("returns auth response when ownership check fails", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const request = {
            json: vi.fn().mockResolvedValue({ regenerate: true }),
        } as any;

        const response = await POST(request, {
            params: Promise.resolve({ id: "ep-1", charId: "char-1" }),
        });

        expect(response.status).toBe(403);
        expect(mocks.mockCharacterFindFirst).not.toHaveBeenCalled();
    });
});
