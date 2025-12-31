
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { ENHANCED_SFX_LIBRARY } from "@/lib/audio/sfxLibrary";

export async function GET() {
    const publicSfxPath = path.join(process.cwd(), "public/sfx");

    const statusList = ENHANCED_SFX_LIBRARY.map((sfx) => {
        const filePath = path.join(publicSfxPath, sfx.category, sfx.filename);
        const exists = fs.existsSync(filePath);
        return {
            ...sfx,
            status: exists ? "present" : "missing",
        };
    });

    return NextResponse.json(statusList);
}
