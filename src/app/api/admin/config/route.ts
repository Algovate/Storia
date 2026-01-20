import { NextResponse } from "next/server";
import { getAIConfig, getProvidersConfig, getAppConfig } from "@/lib/config/server";
import { getGitInfo } from "@/lib/utils/gitInfo";

/**
 * GET /api/admin/config
 * 
 * Returns system configuration data for the admin settings page.
 * This is a server-only endpoint that safely exposes config data to the client.
 */
export async function GET() {
    try {
        // These are synchronous functions, but we keep them in try-catch for error handling
        const aiConfig = getAIConfig();
        const providersConfig = getProvidersConfig();
        const appConfig = getAppConfig();
        const gitInfo = getGitInfo();

        return NextResponse.json({
            aiConfig,
            providersConfig,
            appConfig,
            gitInfo,
        });
    } catch (error) {
        console.error("Failed to load configuration:", error);
        const errorMessage = error instanceof Error ? error.message : "Failed to load configuration";
        return NextResponse.json(
            { error: errorMessage },
            { status: 500 }
        );
    }
}
