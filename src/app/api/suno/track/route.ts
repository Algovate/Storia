
import { NextRequest, NextResponse } from "next/server";
import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const trackId = searchParams.get("trackId");

        if (!trackId) {
            return NextResponse.json({ error: "Missing trackId" }, { status: 400 });
        }

        const apiKey = process.env.SUNO_API_KEY;
        if (!apiKey) {
            return NextResponse.json(
                { error: "Suno API key not configured (SUNO_API_KEY)" },
                { status: 500 }
            );
        }

        const suno = new SunoAdapter(apiKey);
        const results = await suno.getStatus([trackId]);

        if (results.length === 0) {
            return NextResponse.json({ error: "Track not found" }, { status: 404 });
        }

        return NextResponse.json({ track: results[0] });

    } catch (error) {
        console.error("Resolve Track Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Internal Server Error" },
            { status: 500 }
        );
    }
}
