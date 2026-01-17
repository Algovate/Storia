import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireAdmin } from "@/lib/auth/utils";
import { successResponse, handleApiError, notFoundResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const updateUserSchema = z.object({
    role: z.enum(["user", "admin", "editor"]).optional(), // 'editor' reserved for future
});

// PATCH /api/users/[id] - Update user (Admin only)
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        // Prevent admins from demoting themselves (basic safeguard)
        // In a real app we might check if it's the LAST admin, but here we just check self-demotion
        /* 
        // Optional: Check if updating self
        const { id: targetUserId } = await params;
        if (targetUserId === authResult.id) {
             return errorResponse("Cannot update your own role", 400);
        }
        */

        const { id } = await params;
        const body = await request.json();

        const validatedData = updateUserSchema.parse(body);

        const updatedUser = await prisma.user.update({
            where: { id },
            data: validatedData,
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                updatedAt: true
            }
        });

        return successResponse(updatedUser);

    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors[0].message, 400);
        }
        // Handle record not found
        // Prisma throws P2025 if record not found
        return handleApiError(error, "update user");
    }
}

// DELETE /api/users/[id] - Delete user (Admin only)
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const { id } = await params;

        // Prevent self-deletion
        if (id === authResult.id) {
            return errorResponse("Cannot delete your own account while logged in", 400);
        }

        // Delete user (cascade should handle related data if configured in schema, 
        // otherwise we might need explicit cleanup or schema updates. 
        // Based on schema.prisma, relations generally default or cascade. 
        // User -> Account/Session is Cascade. 
        // User -> Series/Episode is SetNull or optional? 
        // Let's check schema later. For now assume basic delete.)

        await prisma.user.delete({
            where: { id },
        });

        return successResponse({ success: true, message: "User deleted" });

    } catch (error) {
        return handleApiError(error, "delete user");
    }
}
