import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockRequireEpisodeOwnership: vi.fn(),
    mockEpisodeFindUnique: vi.fn(),
}));

vi.mock("@/lib/auth/utils", () => ({
    requireEpisodeOwnership: mocks.mockRequireEpisodeOwnership,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: mocks.mockEpisodeFindUnique,
        },
    },
}));

import { POST } from "./route";

describe("POST /api/episodes/[id]/panels/generate", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns auth response and skips generation flow when ownership check fails", async () => {
        mocks.mockRequireEpisodeOwnership.mockResolvedValue(
            NextResponse.json({ error: "Forbidden" }, { status: 403 })
        );

        const req = {
            json: vi.fn().mockResolvedValue({ panelId: "panel_1" }),
        } as any;

        const response = await POST(req, { params: Promise.resolve({ id: "ep_denied" }) });
        const body = await response.json();

        expect(response.status).toBe(403);
        expect(body.error).toBe("Forbidden");
        expect(mocks.mockEpisodeFindUnique).not.toHaveBeenCalled();
    });
});
