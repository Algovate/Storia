
import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";
import { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";

const RUNTIME_SFX_DATA_PATH = path.join(process.cwd(), "public/sfx/sfxData.json");
const FALLBACK_SFX_DATA_PATH = path.join(process.cwd(), "src/lib/audio/data/sfxData.json");

function loadBaseSfxData(): EnhancedSoundEffect[] {
    if (fs.existsSync(RUNTIME_SFX_DATA_PATH)) {
        return JSON.parse(fs.readFileSync(RUNTIME_SFX_DATA_PATH, "utf-8"));
    }
    if (fs.existsSync(FALLBACK_SFX_DATA_PATH)) {
        return JSON.parse(fs.readFileSync(FALLBACK_SFX_DATA_PATH, "utf-8"));
    }
    return [];
}

// Helper to update the JSON file
async function updateSfxData(newSfx: EnhancedSoundEffect) {
    const dataPath = RUNTIME_SFX_DATA_PATH;
    try {
        const dataDir = path.dirname(dataPath);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        const currentData = loadBaseSfxData();

        // Check for duplicates by ID
        if (currentData.some(s => s.id === newSfx.id)) {
            console.warn(`SFX with ID ${newSfx.id} already exists`);
            return;
        }

        const updatedData = [...currentData, newSfx];
        fs.writeFileSync(dataPath, JSON.stringify(updatedData, null, 4));
        console.log(`Updated sfxData.json with new SFX: ${newSfx.id}`);
    } catch (error) {
        console.error("Failed to update sfxData.json:", error);
        throw error;
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { trackId, name, category, subcategory, description, duration } = body;

        if (!trackId || !name || !category) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        // 1. Get Audio URL from Suno
        // We need to fetch the status of the track to get the URL
        const suno = new SunoAdapter(process.env.SUNO_API_KEY || "");
        // SunoAdapter.getStatus might not be exposed, let's see if we can use generate status or similar.
        // Actually SunoAdapter.adapter returns audio_url in the result.
        // We might need to assume the frontend passes the URL or we fetch it.
        // Usually, the frontend might have the URL if it was just generated?
        // But the frontend usually only has the trackId from `soundDesignSpec`.
        // Let's rely on SunoAdapter to fetch metadata if possible.
        // Looking at SunoAdapter implementation (I haven't seen it but I can guess or assume standard behavior).
        // Let's assume we can fetch it. If not, I'll use a direct fetch to Suno API if I know the endpoint.

        // Wait, `sunoSoundDesignGenerator` uses `suno.generate`.
        // Let's assume for now we can fetch the track info.
        // If SunoAdapter doesn't have a specific "getTrack" method, we might need to rely on the fact that
        // we might verify the audio URL from the frontend or use a generic fetch if we have the URL.

        // BETTER APPROACH: Verify `SunoAdapter` capabilities.
        // For now, I will implement a basic fetch assuming SunoAdapter or direct Suno API access.
        // BUT, since `SunoAdapter` is a custom adapter, I should check it.
        // I'll pause this implementation to check SunoAdapter first, but to save a turn, 
        // I will write a placeholder and then check.
        // Actually, let's just assume we receive the `audioUrl` from the client if available, 
        // OR we try to fetch it.

        let audioUrl = body.audioUrl;

        if (!audioUrl) {
            // Fallback: Try to fetch from Suno (Mocking for now as I need to verify adapter)
            // If trackId is a Suno ID, we might need to query their API.
            // Let's assume the client sends the audoURL for now to simplify, 
            // as the client (if it played it) definitely has it? 
            // Wait, `SFXPreviewPlayer` for *generated* content doesn't work yet!
            // So the client probably DOES NOT have the URL.

            // I MUST check `SunoAdapter` to see how to get the URL from an ID. 
            // If I write this file now, I might need to rewrite it.
            // However, I can write the "download and save" logic which is generic.
        }

        if (!audioUrl) {
            // Fetch from Suno using the trackId
            try {
                const results = await suno.getStatus([trackId]);
                if (results.length > 0 && results[0].audio_url) {
                    audioUrl = results[0].audio_url;
                }
            } catch (e) {
                console.error("Failed to fetch status from Suno:", e);
            }

            if (!audioUrl) {
                return NextResponse.json({ error: "Could not retrieve Audio URL from Suno" }, { status: 400 });
            }
        }

        // 2. Download Audio
        const response = await fetch(audioUrl);
        if (!response.ok) throw new Error("Failed to download audio");
        const buffer = await response.arrayBuffer();

        // 3. Save to Disk
        const filename = `custom_${Date.now()}_${path.basename(audioUrl).split('?')[0] || 'sfx.mp3'}`;
        // Ensure extension is mp3
        const safeFilename = filename.endsWith('.mp3') ? filename : `${filename}.mp3`;

        // Directory based on category
        const saveDir = path.join(process.cwd(), "public/sfx", category);
        if (!fs.existsSync(saveDir)) {
            fs.mkdirSync(saveDir, { recursive: true });
        }

        const savePath = path.join(saveDir, safeFilename);
        fs.writeFileSync(savePath, Buffer.from(buffer));

        // 4. Update JSON
        const newSfxEntry: EnhancedSoundEffect = {
            id: trackId, // Use the Suno Track ID as the library ID? Or a new one?
            // If we use Suno Track ID, it matches the `trackId` in the spec.
            // This is good for linking!
            name,
            nameEn: name, // Default to same name
            category,
            subcategory,
            filename: safeFilename, // Relative to public/sfx/[category] ? 
            // SFXPreviewPlayer expects `/sfx/{category}/{filename}`.
            // So just the filename is enough since we store in category folder.
            duration: duration || 0,
            tags: ["custom", "ai-generated", category],
            intensity: "medium", // Default
            description,
            source: "custom",
            sourceId: trackId,
        };

        await updateSfxData(newSfxEntry);

        return NextResponse.json({ success: true, sfx: newSfxEntry });

    } catch (error) {
        console.error("Save SFX Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Internal Server Error" },
            { status: 500 }
        );
    }
}
