import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockSeriesFindUnique: vi.fn(),
    mockSeriesCharacterFindFirst: vi.fn(),
    mockSeriesCharacterFormFindFirst: vi.fn(),
    mockSeriesCharacterFormUpdate: vi.fn(),
    mockSeriesCharacterFormUpdateMany: vi.fn(),
    mockSeriesCharacterUpdate: vi.fn(),
    mockSeriesAsyncTaskFindUnique: vi.fn(),
    mockSeriesAsyncTaskUpdate: vi.fn(),
    mockTransaction: vi.fn(),
    mockLoadStyleReferenceImages: vi.fn(),
    mockGetStyleContext: vi.fn(),
    mockGenerateReferenceImage: vi.fn(),
    mockSaveImageToFile: vi.fn(),
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        series: {
            findUnique: mocks.mockSeriesFindUnique,
        },
        seriesCharacter: {
            findFirst: mocks.mockSeriesCharacterFindFirst,
            update: mocks.mockSeriesCharacterUpdate,
        },
        seriesCharacterForm: {
            findFirst: mocks.mockSeriesCharacterFormFindFirst,
            update: mocks.mockSeriesCharacterFormUpdate,
            updateMany: mocks.mockSeriesCharacterFormUpdateMany,
        },
        seriesAsyncTask: {
            findUnique: mocks.mockSeriesAsyncTaskFindUnique,
            update: mocks.mockSeriesAsyncTaskUpdate,
        },
        $transaction: mocks.mockTransaction,
    },
}));

vi.mock("./utils", async () => {
    const actual = await vi.importActual<typeof import("./utils")>("./utils");
    return {
        ...actual,
        loadStyleReferenceImages: mocks.mockLoadStyleReferenceImages,
    };
});

vi.mock("@/lib/style/composer", () => ({
    getStyleContext: mocks.mockGetStyleContext,
}));

vi.mock("@/lib/ai/imageGenerator", () => ({
    generateReferenceImage: mocks.mockGenerateReferenceImage,
}));

vi.mock("@/lib/image/operations", () => ({
    saveImageToFile: mocks.mockSaveImageToFile,
}));

import { processSeriesCharacterRefTask } from "./seriesCharacterRef";

describe("processSeriesCharacterRefTask", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.mockSeriesFindUnique.mockResolvedValue({
            id: "series-1",
            styleReferenceImages: null,
            imageGenModel: "model-a",
            representationType: "comic",
        });
        mocks.mockSeriesCharacterFindFirst.mockResolvedValue({
            id: "char-1",
            personality: null,
            defaultFormId: "form-1",
        });
        mocks.mockSeriesAsyncTaskFindUnique.mockResolvedValue({ status: "RUNNING" });
        mocks.mockSeriesCharacterFormFindFirst
            .mockResolvedValueOnce({ id: "form-1" })
            .mockResolvedValueOnce({ id: "form-1" });
        mocks.mockLoadStyleReferenceImages.mockResolvedValue([]);
        mocks.mockGetStyleContext.mockReturnValue({ stylePreset: "comic" });
        mocks.mockGenerateReferenceImage.mockResolvedValue({
            imageData: "base64-image",
            prompt: "generated prompt",
        });
        mocks.mockSaveImageToFile.mockResolvedValue("/images/generated.png");
        mocks.mockSeriesCharacterFormUpdate.mockResolvedValue({});
        mocks.mockSeriesCharacterFormUpdateMany.mockResolvedValue({});
        mocks.mockSeriesCharacterUpdate.mockResolvedValue({});
        mocks.mockSeriesAsyncTaskUpdate.mockResolvedValue({});
        mocks.mockTransaction.mockImplementation(async (ops: unknown[]) => Promise.all(ops));
    });

    it("uses style reference mode for series character generation", async () => {
        await processSeriesCharacterRefTask(
            {
                id: "task-1",
                status: "RUNNING",
            } as any,
            {
                seriesId: "series-1",
                characterId: "char-1",
                characterName: "介秋衡",
                appearance: "sharp face",
                clothing: "green robe",
                colors: "green",
            }
        );

        expect(mocks.mockGenerateReferenceImage).toHaveBeenCalledWith(
            "介秋衡",
            "sharp face",
            "green robe",
            "green",
            expect.anything(),
            undefined,
            expect.anything(),
            undefined,
            undefined,
            expect.objectContaining({
                referenceType: "style",
            })
        );
    });
});
