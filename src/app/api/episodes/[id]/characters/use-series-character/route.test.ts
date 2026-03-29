import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockEpisodeFindUnique: vi.fn(),
    mockSeriesCharacterFindUnique: vi.fn(),
    mockCharacterCreate: vi.fn(),
    mockCharacterUpdate: vi.fn(),
    mockCharacterFindUnique: vi.fn(),
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
        },
        seriesCharacter: {
            findUnique: mocks.mockSeriesCharacterFindUnique,
        },
        character: {
            create: mocks.mockCharacterCreate,
            update: mocks.mockCharacterUpdate,
            findUnique: mocks.mockCharacterFindUnique,
        },
    },
}));

vi.mock("@/lib/episode/character-sync", () => ({
    syncCharacterFormsFromSeries: vi.fn(),
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/characters/use-series-character", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns a newly created episode character with both defaultForm and forms", async () => {
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            seriesId: "series-1",
            characters: [],
        });
        mocks.mockSeriesCharacterFindUnique.mockResolvedValue({
            id: "series-char-1",
            seriesId: "series-1",
            name: "介秋衡",
            description: "desc",
            appearance: "appearance",
            clothing: "clothing",
            colors: "colors",
            personality: null,
            gender: "male",
            ageRange: "adult",
            storyRole: "supporting",
            voiceConfig: null,
            imagesJson: JSON.stringify({ threeView: "/images/series.png" }),
            formsJson: null,
            defaultForm: null,
        });
        mocks.mockCharacterCreate.mockResolvedValue({
            id: "char-1",
            forms: [
                {
                    id: "form-1",
                },
            ],
        });
        mocks.mockCharacterUpdate.mockResolvedValue({});
        mocks.mockCharacterFindUnique.mockResolvedValue({
            id: "char-1",
            name: "介秋衡",
            defaultForm: {
                id: "form-1",
                threeViewImageUrl: "/images/series.png",
            },
            forms: [
                {
                    id: "form-1",
                    name: "默认形态",
                    order: 0,
                    threeViewImageUrl: "/images/series.png",
                },
            ],
        });

        const req = {
            json: vi.fn().mockResolvedValue({ seriesCharacterId: "series-char-1" }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep-1" }) });
        const body = await response.json();

        expect(response.status).toBe(201);
        expect(body.defaultForm).toBeTruthy();
        expect(body.forms).toEqual([
            expect.objectContaining({
                id: "form-1",
                threeViewImageUrl: "/images/series.png",
            }),
        ]);
        expect(mocks.mockCharacterFindUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                include: expect.objectContaining({
                    defaultForm: true,
                    forms: expect.any(Object),
                }),
            })
        );
    });

    it("returns an already linked episode character without creating a new one", async () => {
        mocks.mockEpisodeFindUnique.mockResolvedValue({
            id: "ep-1",
            seriesId: "series-1",
            characters: [
                {
                    id: "char-existing",
                    name: "介秋衡",
                    seriesCharacterId: "series-char-1",
                },
            ],
        });
        mocks.mockSeriesCharacterFindUnique.mockResolvedValue({
            id: "series-char-1",
            seriesId: "series-1",
            name: "介秋衡",
        });

        const req = {
            json: vi.fn().mockResolvedValue({ seriesCharacterId: "series-char-1" }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep-1" }) });
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body).toMatchObject({
            id: "char-existing",
            seriesCharacterId: "series-char-1",
        });
        expect(mocks.mockCharacterCreate).not.toHaveBeenCalled();
    });
});
