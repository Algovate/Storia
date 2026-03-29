import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockGetCurrentUser: vi.fn(),
    mockGetEffectiveModel: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockSeriesCreate: vi.fn(),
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
            create: mocks.mockSeriesCreate,
            findMany: vi.fn(),
        },
    },
}));

import { POST } from "./route";

describe("POST /api/series", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockGetEffectiveModel.mockImplementation((type: string) => {
            if (type === "tts") return "volcengine";
            if (type === "image_generation") return "gemini";
            return "seedance-1-5-pro";
        });
    });

    it("persists referenceImageGenModel, imageEditModel, and panelingStrategy", async () => {
        mocks.mockGetCurrentUser.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockUserFindUnique.mockResolvedValue({ id: "user_1" });
        mocks.mockSeriesCreate.mockResolvedValue({
            id: "series_1",
            name: "Test Series",
            referenceImageGenModel: "doubao",
            imageEditModel: "doubao-seededit-3-0-i2i",
            panelingStrategy: "sequence_based",
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                name: "Test Series",
                referenceImageGenModel: "doubao",
                imageEditModel: "doubao-seededit-3-0-i2i",
                panelingStrategy: "sequence_based",
            }),
        } as any;

        const response = await POST(req);
        const body = await response.json();

        expect(response.status).toBe(201);
        expect(body.id).toBe("series_1");
        expect(mocks.mockSeriesCreate).toHaveBeenCalledTimes(1);
        expect(mocks.mockSeriesCreate.mock.calls[0][0].data.referenceImageGenModel).toBe("doubao");
        expect(mocks.mockSeriesCreate.mock.calls[0][0].data.imageEditModel).toBe("doubao-seededit-3-0-i2i");
        expect(mocks.mockSeriesCreate.mock.calls[0][0].data.panelingStrategy).toBe("sequence_based");
    });
});
