import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
    mockCharacterFindMany: vi.fn(),
    mockAsyncTaskCreate: vi.fn(),
    mockSceneFindMany: vi.fn(),
    mockEpisodeItemFindMany: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
        },
        character: {
            findMany: mocks.mockCharacterFindMany,
        },
        asyncTask: {
            create: mocks.mockAsyncTaskCreate,
        },
        scene: {
            findMany: mocks.mockSceneFindMany,
        },
        episodeItem: {
            findMany: mocks.mockEpisodeItemFindMany,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/references/batch-generate", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockRequireEpisodeOwnership.mockResolvedValue({ id: "user-1" });
        mocks.mockSceneFindMany.mockResolvedValue([]);
        mocks.mockEpisodeItemFindMany.mockResolvedValue([]);
        mocks.mockAsyncTaskCreate.mockImplementation(async ({ data }: any) => ({
            id: `task-${data.metadata.includes("char-1") ? "1" : "2"}`,
        }));
    });

    it("uses episode style references for all character tasks", async () => {
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            styleReferenceImages: JSON.stringify([{ imageUrl: "/styles/episode-style.png" }]),
            series: {
                styleReferenceImages: JSON.stringify([{ imageUrl: "/styles/series-style.png" }]),
                imageGenModel: "model-a",
            },
        });
        mocks.mockCharacterFindMany.mockResolvedValue([
            {
                id: "char-1",
                name: "角色1",
                appearance: "appearance 1",
                clothing: "clothing 1",
                colors: "red",
                isMain: true,
                defaultForm: { threeViewImageUrl: "/chars/char-1.png" },
            },
            {
                id: "char-2",
                name: "角色2",
                appearance: "appearance 2",
                clothing: "clothing 2",
                colors: "blue",
                isMain: false,
                defaultForm: null,
            },
        ]);

        const request = {
            json: vi.fn().mockResolvedValue({ characters: ["char-1", "char-2"] }),
        } as any;

        const response = await POST(request, { params: Promise.resolve({ id: "ep-1" }) });

        expect(response.status).toBe(200);
        expect(mocks.mockAsyncTaskCreate).toHaveBeenCalledTimes(2);

        for (const call of mocks.mockAsyncTaskCreate.mock.calls) {
            const payload = JSON.parse(call[0].data.metadata);
            expect(payload.styleReferenceImageUrls).toEqual(["/styles/episode-style.png"]);
            expect(payload).not.toHaveProperty("styleRefCharId");
        }
    });

    it("does not reuse main character three-view when no style references exist", async () => {
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            styleReferenceImages: null,
            series: {
                styleReferenceImages: null,
                imageGenModel: "model-a",
            },
        });
        mocks.mockCharacterFindMany.mockResolvedValue([
            {
                id: "char-1",
                name: "主角",
                appearance: "appearance 1",
                clothing: "clothing 1",
                colors: "red",
                isMain: true,
                defaultForm: { threeViewImageUrl: "/chars/main.png" },
            },
            {
                id: "char-2",
                name: "配角",
                appearance: "appearance 2",
                clothing: "clothing 2",
                colors: "blue",
                isMain: false,
                defaultForm: null,
            },
        ]);

        const request = {
            json: vi.fn().mockResolvedValue({ characters: ["char-1", "char-2"] }),
        } as any;

        await POST(request, { params: Promise.resolve({ id: "ep-1" }) });

        for (const call of mocks.mockAsyncTaskCreate.mock.calls) {
            const payload = JSON.parse(call[0].data.metadata);
            expect(payload.styleReferenceImageUrls).toBeUndefined();
            expect(payload).not.toHaveProperty("styleRefCharId");
        }
    });
});
