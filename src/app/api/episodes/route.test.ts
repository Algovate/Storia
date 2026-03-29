import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockGetCurrentUser: vi.fn(),
    mockGetEffectiveModel: vi.fn(),
    mockSeriesFindUnique: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockEpisodeFindFirst: vi.fn(),
    mockEpisodeCreate: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    getCurrentUser: mocks.mockGetCurrentUser,
}));

vi.mock("@/lib/config/loader", () => ({
    getEffectiveModel: mocks.mockGetEffectiveModel,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        user: {
            findUnique: mocks.mockUserFindUnique,
        },
        series: {
            findUnique: mocks.mockSeriesFindUnique,
        },
        episode: {
            findFirst: mocks.mockEpisodeFindFirst,
            create: mocks.mockEpisodeCreate,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockGetCurrentUser.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockUserFindUnique.mockResolvedValue({ id: "user_1" });
        mocks.mockEpisodeFindFirst.mockResolvedValue(null);
        mocks.mockGetEffectiveModel.mockImplementation((type: string) => {
            if (type === "tts") return "volcengine";
            if (type === "image_generation") return "gemini";
            if (type === "video_generation") return "seedance-1-5-pro";
            return null;
        });
    });

    it("inherits panelingStrategy from series when creating a linked episode", async () => {
        mocks.mockSeriesFindUnique.mockResolvedValue({
            id: "cm8series1234567890123456",
            userId: "user_1",
            stylePreset: null,
            styleDetail: null,
            globalNegativePrompt: null,
            consistencyProfile: null,
            bgmConfig: null,
            narratorVoiceConfig: null,
            ttsModel: "volcengine",
            imageResolution: "1K",
            imageGenModel: "gemini",
            highFidelityMode: false,
            videoModel: "seedance-1-5-pro",
            panelingStrategy: "sequence_based",
            targetDuration: 120,
            aspectRatio: "16:9",
        });
        mocks.mockEpisodeCreate.mockResolvedValue({
            id: "episode_1",
            name: "Episode 1",
            panelingStrategy: "sequence_based",
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                name: "Episode 1",
                seriesId: "cm8series1234567890123456",
                representationType: "comic",
            }),
        } as any;

        const response = await POST(req);
        expect(response.status).toBe(201);
        expect(mocks.mockEpisodeCreate.mock.calls[0][0].data.panelingStrategy).toBe("sequence_based");
    });

    it("defaults panelingStrategy to shot_based for standalone episodes", async () => {
        mocks.mockEpisodeCreate.mockResolvedValue({
            id: "episode_2",
            name: "Standalone Episode",
            panelingStrategy: "shot_based",
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                name: "Standalone Episode",
                representationType: "comic",
            }),
        } as any;

        const response = await POST(req);
        expect(response.status).toBe(201);
        expect(mocks.mockEpisodeCreate.mock.calls[0][0].data.panelingStrategy).toBe("shot_based");
    });
});
