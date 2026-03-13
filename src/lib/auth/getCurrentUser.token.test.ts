import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    mockAuth: vi.fn(),
    mockHeaders: vi.fn(),
    mockParseToken: vi.fn(),
    mockResolvePrincipal: vi.fn(),
}));

vi.mock("./index", () => ({
    auth: mocks.mockAuth,
}));

vi.mock("next/headers", () => ({
    headers: mocks.mockHeaders,
}));

vi.mock("./apiToken", () => ({
    parseApiTokenFromAuthorizationHeader: mocks.mockParseToken,
    resolveApiTokenPrincipal: mocks.mockResolvePrincipal,
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: { findUnique: vi.fn() },
        series: { findUnique: vi.fn() },
    },
}));

import { getCurrentUser } from "./utils";

describe("getCurrentUser token fallback", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns token-mapped user when session is absent and bearer token is valid", async () => {
        mocks.mockAuth.mockResolvedValue(null);
        mocks.mockHeaders.mockResolvedValue({
            get: vi.fn().mockReturnValue("Bearer st_valid_token"),
        });
        mocks.mockParseToken.mockReturnValue("st_valid_token");
        mocks.mockResolvePrincipal.mockResolvedValue({
            tokenId: "tok_1",
            user: {
                id: "user_1",
                email: "token@example.com",
                name: "Token User",
                role: "user",
            },
        });

        const result = await getCurrentUser();

        expect(result).toEqual({
            id: "user_1",
            email: "token@example.com",
            name: "Token User",
            role: "user",
        });
    });

    it("returns null when both session and token are unavailable", async () => {
        mocks.mockAuth.mockResolvedValue(null);
        mocks.mockHeaders.mockResolvedValue({
            get: vi.fn().mockReturnValue(null),
        });
        mocks.mockParseToken.mockReturnValue(null);

        const result = await getCurrentUser();

        expect(result).toBeNull();
        expect(mocks.mockResolvePrincipal).not.toHaveBeenCalled();
    });
});
