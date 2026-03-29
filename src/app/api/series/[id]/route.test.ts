import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireSeriesOwnership: vi.fn(),
    mockSeriesFindUnique: vi.fn(),
    mockSeriesUpdate: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireSeriesOwnership: mocks.mockRequireSeriesOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        series: {
            findUnique: mocks.mockSeriesFindUnique,
            update: mocks.mockSeriesUpdate,
        },
    },
}));

import { PATCH } from "./route";

describe("PATCH /api/series/[id]", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response and skips DB updates when ownership check fails", async () => {
        mocks.mockRequireSeriesOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const req = {
            json: vi.fn().mockResolvedValue({
                name: "Should Not Persist",
                referenceImageGenModel: "doubao",
                imageEditModel: "doubao-seededit-3-0-i2i",
            }),
        } as any;

        const response = await PATCH(req, { params: Promise.resolve({ id: "series_denied" }) });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toBe("Forbidden");
        expect(mocks.mockSeriesFindUnique).not.toHaveBeenCalled();
        expect(mocks.mockSeriesUpdate).not.toHaveBeenCalled();
    });

    it("updates referenceImageGenModel, imageEditModel, and panelingStrategy", async () => {
        mocks.mockRequireSeriesOwnership.mockResolvedValue({
            id: "user_1",
            email: "user@example.com",
            role: "user",
        });
        mocks.mockSeriesFindUnique.mockResolvedValue({
            id: "series_1",
            highFidelityMode: false,
        });
        mocks.mockSeriesUpdate.mockResolvedValue({
            id: "series_1",
            name: "Updated Name",
            referenceImageGenModel: "doubao",
            imageEditModel: "doubao-seededit-3-0-i2i",
            panelingStrategy: "sequence_based",
            sanitizationConfig: null,
        });

        const req = {
            json: vi.fn().mockResolvedValue({
                name: "Updated Name",
                referenceImageGenModel: "doubao",
                imageEditModel: "doubao-seededit-3-0-i2i",
                panelingStrategy: "sequence_based",
            }),
        } as any;

        const response = await PATCH(req, { params: Promise.resolve({ id: "series_1" }) });
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.id).toBe("series_1");
        expect(mocks.mockSeriesUpdate).toHaveBeenCalledTimes(1);
        expect(mocks.mockSeriesUpdate.mock.calls[0][0].data.referenceImageGenModel).toBe("doubao");
        expect(mocks.mockSeriesUpdate.mock.calls[0][0].data.imageEditModel).toBe("doubao-seededit-3-0-i2i");
        expect(mocks.mockSeriesUpdate.mock.calls[0][0].data.panelingStrategy).toBe("sequence_based");
    });
});
