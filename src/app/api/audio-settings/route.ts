import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/utils";
import { getSystemSettings, getAppConfig } from "@/lib/config/server";
import { successResponse, handleApiError } from "@/lib/api/utils";

/**
 * GET /api/audio-settings
 * 
 * Get current audio settings status (public endpoint for authenticated users)
 * Returns: { audioEnabled: boolean, source: "database" | "config" }
 * 
 * This endpoint is accessible to all authenticated users (not just admins).
 * Admin-only write operations should use /api/admin/audio-settings
 */
export async function GET() {
    try {
        // Require authentication but not admin role
        const authResult = await requireAuth();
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
