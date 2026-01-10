
import { NextResponse } from "next/server";
import {
    getRegisteredImageEditModels,
    getImageEditModelCapabilities
} from "@/lib/modelCapabilities/loader";

export async function GET() {
    try {
        const imageEditModelIds = getRegisteredImageEditModels();
        const imageEditModels = imageEditModelIds.map(id => {
            const caps = getImageEditModelCapabilities(id);
            return {
                value: id,
                label: caps.label || id,
                badge: caps.badge,
                description: caps.description
            };
        });

        return NextResponse.json({
            imageEditModels
        });
    } catch (error) {
        console.error("Failed to fetch model config:", error);
        return NextResponse.json(
            { error: "Failed to fetch model configuration" },
            { status: 500 }
        );
    }
}
