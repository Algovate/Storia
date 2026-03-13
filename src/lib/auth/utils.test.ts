/**
 * Authorization utilities tests
 * 
 * Tests for authentication, authorization, and ownership verification
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextResponse } from "next/server";
import {
    getCurrentUser,
    requireAuth,
    requireAdmin,
    requireOwnership,
    requireEpisodeOwnership,
    requireSeriesOwnership,
    checkResourceOwnership,
    isAuthError,
} from "./utils";
import { auth } from "./index";
import prisma from "@/lib/infra/db";

// Mock dependencies
vi.mock("./index", () => ({
    auth: vi.fn(),
}));

vi.mock("@/lib/infra/db", () => ({
    default: {
        episode: {
            findUnique: vi.fn(),
        },
        series: {
            findUnique: vi.fn(),
        },
    },
}));

describe("Authentication Utilities", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("getCurrentUser", () => {
        it("should return null when no session exists", async () => {
            vi.mocked(auth).mockResolvedValue(null as never);

            const result = await getCurrentUser();

            expect(result).toBeNull();
        });

        it("should return null when session has no user", async () => {
            vi.mocked(auth).mockResolvedValue({ user: undefined } as never);

            const result = await getCurrentUser();

            expect(result).toBeNull();
        });

        it("should return user when session exists", async () => {
            const mockUser = {
                id: "user123",
                email: "test@example.com",
                name: "Test User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            const result = await getCurrentUser();

            expect(result).toEqual(mockUser);
        });
    });

    describe("requireAuth", () => {
        it("should return 401 response when not authenticated", async () => {
            vi.mocked(auth).mockResolvedValue(null as never);

            const result = await requireAuth();

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(401);
        });

        it("should return user when authenticated", async () => {
            const mockUser = {
                id: "user123",
                email: "test@example.com",
                name: "Test User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            const result = await requireAuth();

            expect(result).toEqual(mockUser);
        });
    });

    describe("requireAdmin", () => {
        it("should return 401 when not authenticated", async () => {
            vi.mocked(auth).mockResolvedValue(null as never);

            const result = await requireAdmin();

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(401);
        });

        it("should return 403 when user is not admin", async () => {
            vi.mocked(auth).mockResolvedValue({
                user: {
                    id: "user123",
                    email: "test@example.com",
                    name: "Test User",
                    role: "user",
                },
            } as never);

            const result = await requireAdmin();

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(403);
        });

        it("should return user when user is admin", async () => {
            const mockAdmin = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin User",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockAdmin,
            } as never);

            const result = await requireAdmin();

            expect(result).toEqual(mockAdmin);
        });
    });

    describe("isAuthError", () => {
        it("should return true for NextResponse", () => {
            const response = NextResponse.json({ error: "test" });
            expect(isAuthError(response)).toBe(true);
        });

        it("should return false for user object", () => {
            const user = {
                id: "user123",
                email: "test@example.com",
                role: "user",
            };
            expect(isAuthError(user)).toBe(false);
        });
    });
});

describe("Ownership Verification", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("checkResourceOwnership", () => {
        it("should return false when episode not found", async () => {
            vi.mocked(prisma.episode.findUnique).mockResolvedValue(null);

            const result = await checkResourceOwnership("episode", "ep123", "user123");

            expect(result).toEqual({ exists: false, authorized: false });
            expect(prisma.episode.findUnique).toHaveBeenCalledWith({
                where: { id: "ep123" },
                select: { userId: true },
            });
        });

        it("should return true when user owns episode", async () => {
            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: "user123",
            } as never);

            const result = await checkResourceOwnership("episode", "ep123", "user123");

            expect(result).toEqual({ exists: true, authorized: true });
        });

        it("should return false when user does not own episode", async () => {
            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: "other-user",
            } as never);

            const result = await checkResourceOwnership("episode", "ep123", "user123");

            expect(result).toEqual({ exists: true, authorized: false });
        });

        it("should return true for episode with null userId (legacy data)", async () => {
            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: null,
            } as never);

            const result = await checkResourceOwnership("episode", "ep123", "user123");

            expect(result).toEqual({ exists: true, authorized: true });
        });

        it("should return false when series not found", async () => {
            vi.mocked(prisma.series.findUnique).mockResolvedValue(null);

            const result = await checkResourceOwnership("series", "ser123", "user123");

            expect(result).toEqual({ exists: false, authorized: false });
            expect(prisma.series.findUnique).toHaveBeenCalledWith({
                where: { id: "ser123" },
                select: { userId: true },
            });
        });

        it("should return true when user owns series", async () => {
            vi.mocked(prisma.series.findUnique).mockResolvedValue({
                userId: "user123",
            } as never);

            const result = await checkResourceOwnership("series", "ser123", "user123");

            expect(result).toEqual({ exists: true, authorized: true });
        });

        it("should return false on database error", async () => {
            vi.mocked(prisma.episode.findUnique).mockRejectedValue(new Error("DB error"));

            const result = await checkResourceOwnership("episode", "ep123", "user123");

            expect(result).toEqual({ exists: false, authorized: false });
        });
    });

    describe("requireOwnership", () => {
        it("should return 401 when not authenticated", async () => {
            vi.mocked(auth).mockResolvedValue(null as never);

            const result = await requireOwnership("episode", "ep123");

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(401);
        });

        it("should return user when user is admin (bypasses ownership check)", async () => {
            const mockAdmin = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockAdmin,
            } as never);

            const result = await requireOwnership("episode", "ep123");

            expect(result).toEqual(mockAdmin);
            // Should not check ownership for admins
            expect(prisma.episode.findUnique).not.toHaveBeenCalled();
        });

        it("should return 403 when user does not own resource", async () => {
            const mockUser = {
                id: "user123",
                email: "user@example.com",
                name: "User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: "other-user",
            } as never);

            const result = await requireOwnership("episode", "ep123");

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(403);
        });

        it("should return user when user owns resource", async () => {
            const mockUser = {
                id: "user123",
                email: "user@example.com",
                name: "User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: "user123",
            } as never);

            const result = await requireOwnership("episode", "ep123");

            expect(result).toEqual(mockUser);
        });

        it("should return 403 when resource not found", async () => {
            const mockUser = {
                id: "user123",
                email: "user@example.com",
                name: "User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            vi.mocked(prisma.episode.findUnique).mockResolvedValue(null);

            const result = await requireOwnership("episode", "ep123");

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(404);
        });
    });

    describe("requireEpisodeOwnership", () => {
        it("should call requireOwnership with episode type", async () => {
            const mockUser = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            const result = await requireEpisodeOwnership("ep123");

            expect(result).toEqual(mockUser);
        });
    });

    describe("requireSeriesOwnership", () => {
        it("should call requireOwnership with series type", async () => {
            const mockUser = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: mockUser,
            } as never);

            const result = await requireSeriesOwnership("ser123");

            expect(result).toEqual(mockUser);
        });
    });
});

describe("Authorization Scenarios", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("Horizontal Privilege Escalation Prevention", () => {
        it("should prevent user A from accessing user B's episode", async () => {
            const userA = {
                id: "userA",
                email: "userA@example.com",
                name: "User A",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user: userA,
            } as never);

            // Episode belongs to User B
            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: "userB",
            } as never);

            const result = await requireEpisodeOwnership("ep123");

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(403);
        });

        it("should prevent user from accessing episode by guessing ID", async () => {
            const user = {
                id: "user123",
                email: "user@example.com",
                name: "User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user,
            } as never);

            // Episode doesn't exist
            vi.mocked(prisma.episode.findUnique).mockResolvedValue(null);

            const result = await requireEpisodeOwnership("random-id-guess");

            expect(result).toBeInstanceOf(NextResponse);
            expect((result as NextResponse).status).toBe(404);
        });
    });

    describe("Admin Bypass", () => {
        it("should allow admin to access any user's episode", async () => {
            const admin = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: admin,
            } as never);

            // Episode belongs to another user, but admin should bypass
            const result = await requireEpisodeOwnership("ep123");

            expect(result).toEqual(admin);
            // Should not even check ownership
            expect(prisma.episode.findUnique).not.toHaveBeenCalled();
        });

        it("should allow admin to access any user's series", async () => {
            const admin = {
                id: "admin123",
                email: "admin@example.com",
                name: "Admin",
                role: "admin",
            };

            vi.mocked(auth).mockResolvedValue({
                user: admin,
            } as never);

            const result = await requireSeriesOwnership("ser123");

            expect(result).toEqual(admin);
            expect(prisma.series.findUnique).not.toHaveBeenCalled();
        });
    });

    describe("Legacy Data Support", () => {
        it("should allow access to episodes with null userId", async () => {
            const user = {
                id: "user123",
                email: "user@example.com",
                name: "User",
                role: "user",
            };

            vi.mocked(auth).mockResolvedValue({
                user,
            } as never);

            // Legacy episode with no owner
            vi.mocked(prisma.episode.findUnique).mockResolvedValue({
                userId: null,
            } as never);

            const result = await requireEpisodeOwnership("legacy-ep");

            expect(result).toEqual(user);
        });
    });
});
