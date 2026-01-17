import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getCurrentUser } from "@/lib/auth/utils";
import { successResponse, handleApiError, unauthorizedResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const updateProfileSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters").optional(),
    image: z.string().url("Invalid URL").optional().or(z.literal("")),
});

// GET /api/profile - Get current user profile
export async function GET(request: NextRequest) {
    try {
        const user = await getCurrentUser();
        if (!user) return unauthorizedResponse();

        const profile = await prisma.user.findUnique({
            where: { id: user.id },
            select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
                createdAt: true,
                _count: {
                    select: {
                        series: true,
                        episodes: true,
                    }
                }
            }
        });

        if (!profile) return unauthorizedResponse();

        return successResponse(profile);
    } catch (error) {
        return handleApiError(error, "fetch profile");
    }
}

// PATCH /api/profile - Update profile info
export async function PATCH(request: NextRequest) {
    try {
        const user = await getCurrentUser();
        if (!user) return unauthorizedResponse();

        const body = await request.json();
        const validatedData = updateProfileSchema.parse(body);

        const updatedUser = await prisma.user.update({
            where: { id: user.id },
            data: {
                ...(validatedData.name && { name: validatedData.name }),
                ...(validatedData.image !== undefined && { image: validatedData.image || null }),
            },
            select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
            }
        });

        return successResponse(updatedUser);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors[0].message, 400);
        }
        return handleApiError(error, "update profile");
    }
}
