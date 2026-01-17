import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getCurrentUser } from "@/lib/auth/utils";
import { successResponse, handleApiError, unauthorizedResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import bcrypt from "bcryptjs";

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

// PATCH /api/profile/password - Change password
export async function PATCH(request: NextRequest) {
    try {
        const user = await getCurrentUser();
        if (!user) return unauthorizedResponse();

        const body = await request.json();
        const { currentPassword, newPassword } = changePasswordSchema.parse(body);

        // Get user with password hash
        const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { password: true } // Only select password
        });

        if (!dbUser || !dbUser.password) {
            return errorResponse("Current user authentication state is invalid", 400);
        }

        // Verify current password
        const isMatch = await bcrypt.compare(currentPassword, dbUser.password);
        if (!isMatch) {
            return errorResponse("Incorrect current password", 400);
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword }
        });

        return successResponse({ message: "Password updated successfully" });

    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors[0].message, 400);
        }
        return handleApiError(error, "change password");
    }
}
