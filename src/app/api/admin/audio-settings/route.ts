import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/utils";
import { getSystemSettings, updateSystemSettings, isAudioEnabled, getAppConfig } from "@/lib/config/server";
import { successResponse, errorResponse, handleApiError } from "@/lib/api/utils";
import { z } from "zod";

const updateAudioSettingsSchema = z.object({
    audioEnabled: z.boolean(),
});

/**
 * GET /api/admin/audio-settings
 * 
 * Get current audio settings status
 * Returns: { audioEnabled: boolean, source: "database" | "config" }
 */
export async function GET() {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const dbSettings = await getSystemSettings();
        const appConfig = getAppConfig();
        
        // Determine source and value
        let audioEnabled: boolean;
        let source: "database" | "config";
        
        if (dbSettings !== null) {
            audioEnabled = dbSettings.audioEnabled;
            source = "database";
        } else {
            audioEnabled = appConfig.audio?.enabled ?? true;
            source = "config";
        }

        return successResponse({
            audioEnabled,
            source,
            updatedAt: dbSettings?.updatedAt || null,
            updatedBy: dbSettings?.updatedBy || null,
        });
    } catch (error) {
        return handleApiError(error, "get audio settings");
    }
}

/**
 * PATCH /api/admin/audio-settings
 * 
 * Update audio settings (admin only)
 * Body: { audioEnabled: boolean }
 */
export async function PATCH(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const validatedData = updateAudioSettingsSchema.parse(body);

        await updateSystemSettings({
            audioEnabled: validatedData.audioEnabled,
            updatedBy: authResult.id,
        });

        return successResponse({
            audioEnabled: validatedData.audioEnabled,
            source: "database",
            message: "Audio settings updated successfully",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors[0].message, 400);
        }
        return handleApiError(error, "update audio settings");
    }
}
