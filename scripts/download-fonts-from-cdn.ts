import * as fs from "fs";
import * as path from "path";

/**
 * Download fonts from multiple CDN sources (jsDelivr, unpkg, etc.)
 * This script provides fallback sources if Google Fonts is unavailable
 */

const FONTS_DIR = path.join(process.cwd(), "public", "fonts");

interface FontFile {
    name: string;
    weight: string;
    weightName: string;
    urls: string[]; // Multiple CDN URLs as fallbacks
}

const FONT_FILES: Record<string, FontFile[]> = {
    inter: [
        {
            name: "Inter-Regular",
            weight: "400",
            weightName: "Regular",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-400-normal.woff2",
                "https://unpkg.com/@fontsource/inter@5.1.0/files/inter-latin-400-normal.woff2",
                "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2",
            ],
        },
        {
            name: "Inter-Medium",
            weight: "500",
            weightName: "Medium",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-500-normal.woff2",
                "https://unpkg.com/@fontsource/inter@5.1.0/files/inter-latin-500-normal.woff2",
                "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2",
            ],
        },
        {
            name: "Inter-SemiBold",
            weight: "600",
            weightName: "SemiBold",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-600-normal.woff2",
                "https://unpkg.com/@fontsource/inter@5.1.0/files/inter-latin-600-normal.woff2",
                "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2",
            ],
        },
        {
            name: "Inter-Bold",
            weight: "700",
            weightName: "Bold",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-700-normal.woff2",
                "https://unpkg.com/@fontsource/inter@5.1.0/files/inter-latin-700-normal.woff2",
                "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2",
            ],
        },
    ],
    "noto-serif-sc": [
        {
            name: "Noto-Serif-SC-Regular",
            weight: "400",
            weightName: "Regular",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-400-normal.woff2",
                "https://unpkg.com/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-400-normal.woff2",
                "https://fonts.gstatic.com/s/notoserifsc/v23/H4c8BXePl9DZ0Xe7gG9cyTj3p4k0Qh9HyP1YFh8.woff2",
            ],
        },
        {
            name: "Noto-Serif-SC-Medium",
            weight: "500",
            weightName: "Medium",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-500-normal.woff2",
                "https://unpkg.com/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-500-normal.woff2",
                "https://fonts.gstatic.com/s/notoserifsc/v23/H4c8BXePl9DZ0Xe7gG9cyTj3p4k0Qh9HyP1YFh8.woff2",
            ],
        },
        {
            name: "Noto-Serif-SC-Bold",
            weight: "700",
            weightName: "Bold",
            urls: [
                "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-700-normal.woff2",
                "https://unpkg.com/@fontsource/noto-serif-sc@5.1.0/files/noto-serif-sc-latin-700-normal.woff2",
                "https://fonts.gstatic.com/s/notoserifsc/v23/H4c8BXePl9DZ0Xe7gG9cyTj3p4k0Qh9HyP1YFh8.woff2",
            ],
        },
    ],
};

async function downloadFile(url: string, dest: string): Promise<void> {
    try {
        const response = await fetch(url, {
            redirect: "follow",
        });

        if (!response.ok) {
            throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        fs.writeFileSync(dest, buffer);
    } catch (error) {
        if (fs.existsSync(dest)) {
            fs.unlinkSync(dest);
        }
        throw error;
    }
}

async function downloadFontFile(fontDir: string, fontFile: FontFile): Promise<boolean> {
    const fileName = `${fontFile.name}.woff2`;
    const filePath = path.join(fontDir, fileName);

    // Skip if file already exists
    if (fs.existsSync(filePath)) {
        console.log(`  ⏭️  Skipped (already exists): ${fileName}`);
        return true;
    }

    // Try each URL until one succeeds
    for (let i = 0; i < fontFile.urls.length; i++) {
        const url = fontFile.urls[i];
        const sourceName = url.includes("jsdelivr") ? "jsDelivr" : url.includes("unpkg") ? "unpkg" : "Google Fonts";
        
        try {
            console.log(`  📥 Downloading ${fileName} from ${sourceName}...`);
            await downloadFile(url, filePath);
            console.log(`  ✅ Downloaded: ${fileName}`);
            return true;
        } catch (error) {
            if (i < fontFile.urls.length - 1) {
                console.log(`  ⚠️  Failed from ${sourceName}, trying next source...`);
            } else {
                console.error(`  ❌ Failed to download ${fileName} from all sources`);
                throw error;
            }
        }
    }
    return false;
}

async function downloadFont(fontName: string, fontFiles: FontFile[]): Promise<void> {
    const fontDir = path.join(FONTS_DIR, fontName);
    
    // Create font directory if it doesn't exist
    if (!fs.existsSync(fontDir)) {
        fs.mkdirSync(fontDir, { recursive: true });
        console.log(`  📁 Created directory: ${path.relative(process.cwd(), fontDir)}`);
    }

    console.log(`\n📥 Downloading ${fontName}...`);

    let successCount = 0;
    for (const fontFile of fontFiles) {
        try {
            const success = await downloadFontFile(fontDir, fontFile);
            if (success) {
                successCount++;
            }
        } catch (error) {
            console.error(`  ❌ Error downloading ${fontFile.name}:`, error);
        }
    }

    if (successCount === 0) {
        throw new Error(`No font files were downloaded for ${fontName}`);
    }

    console.log(`  ✅ Completed: ${successCount}/${fontFiles.length} file(s) for ${fontName}`);
}

async function main() {
    console.log("🎨 Downloading fonts from multiple CDN sources...\n");
    console.log("📡 Using fallback sources: jsDelivr, unpkg, Google Fonts\n");

    // Create fonts directory if it doesn't exist
    if (!fs.existsSync(FONTS_DIR)) {
        fs.mkdirSync(FONTS_DIR, { recursive: true });
        console.log(`📁 Created fonts directory: ${path.relative(process.cwd(), FONTS_DIR)}\n`);
    }

    try {
        for (const [fontName, fontFiles] of Object.entries(FONT_FILES)) {
            await downloadFont(fontName, fontFiles);
        }
        console.log("\n✅ All fonts downloaded successfully!");
        console.log(`\n📂 Font files are located in: ${path.relative(process.cwd(), FONTS_DIR)}`);
    } catch (error) {
        console.error("\n❌ Failed to download fonts:", error);
        console.log("\n💡 Alternative: You can manually download fonts from:");
        console.log("   - https://github.com/fontsource/fontsource/tree/main/packages/inter");
        console.log("   - https://github.com/fontsource/fontsource/tree/main/packages/noto-serif-sc");
        console.log("   - Or use: npm install @fontsource/inter @fontsource/noto-serif-sc");
        process.exit(1);
    }
}

main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
