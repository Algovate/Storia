import * as fs from "fs";
import * as path from "path";
import * as https from "https";

/**
 * Download fonts from Google Fonts and save them locally
 * This script downloads Inter and Noto Serif SC fonts with required weights
 */

const FONTS_DIR = path.join(process.cwd(), "public", "fonts");

interface FontConfig {
    name: string;
    weights: string[];
    subsets?: string[];
}

const FONTS: FontConfig[] = [
    {
        name: "Inter",
        weights: ["400", "500", "600", "700"],
        subsets: ["latin"],
    },
    {
        name: "Noto Serif SC",
        weights: ["400", "500", "700"],
        subsets: ["latin"],
    },
];

// Google Fonts API base URL
const GOOGLE_FONTS_API = "https://fonts.googleapis.com/css2";

function downloadFile(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            if (response.statusCode === 301 || response.statusCode === 302) {
                // Handle redirects
                if (response.headers.location) {
                    return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
                }
            }
            if (response.statusCode !== 200) {
                file.close();
                if (fs.existsSync(dest)) {
                    fs.unlinkSync(dest);
                }
                reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on("finish", () => {
                file.close();
                resolve();
            });
        }).on("error", (err) => {
            file.close();
            if (fs.existsSync(dest)) {
                fs.unlinkSync(dest);
            }
            reject(err);
        });
    });
}

async function downloadFont(font: FontConfig): Promise<void> {
    const fontDir = path.join(FONTS_DIR, font.name.toLowerCase().replace(/\s+/g, "-"));
    
    // Create font directory if it doesn't exist
    if (!fs.existsSync(fontDir)) {
        fs.mkdirSync(fontDir, { recursive: true });
        console.log(`  📁 Created directory: ${path.relative(process.cwd(), fontDir)}`);
    }

    // Build Google Fonts API URL
    const fontFamily = font.name.replace(/\s+/g, "+");
    const weights = font.weights.join(";");
    const subsets = font.subsets?.join(",") || "latin";
    const apiUrl = `${GOOGLE_FONTS_API}?family=${fontFamily}:wght@${weights}&subset=${subsets}&display=swap`;

    console.log(`\n📥 Downloading ${font.name}...`);

    try {
        // Fetch CSS file to get font file URLs
        const cssResponse = await fetch(apiUrl);
        if (!cssResponse.ok) {
            throw new Error(`Failed to fetch CSS: ${cssResponse.status} ${cssResponse.statusText}`);
        }
        const cssText = await cssResponse.text();

        // Extract font file URLs and their weights from CSS
        // CSS format: @font-face { font-family: ...; font-weight: 400; src: url(...) format(...); }
        const fontFaceRegex = /@font-face\s*\{[^}]*font-weight:\s*(\d+)[^}]*src:\s*url\(([^)]+)\)[^}]*\}/g;
        const matches = Array.from(cssText.matchAll(fontFaceRegex));
        
        if (matches.length === 0) {
            // Fallback: try simpler regex
            const urlRegex = /url\(([^)]+)\)/g;
            const urlMatches = Array.from(cssText.matchAll(urlRegex));
            if (urlMatches.length === 0) {
                throw new Error("No font URLs found in CSS");
            }
            // Use fallback method
            console.log(`  ⚠️  Using fallback method to extract font URLs`);
        }

        const weightMap: Record<string, string> = {
            "400": "Regular",
            "500": "Medium",
            "600": "SemiBold",
            "700": "Bold",
        };

        let downloadedCount = 0;
        const downloadedUrls = new Set<string>();

        // Process matches
        for (const match of matches) {
            const weight = match[1];
            const fontUrl = match[2].replace(/['"]/g, "").replace(/&amp;/g, "&");
            
            if (downloadedUrls.has(fontUrl)) {
                continue;
            }
            downloadedUrls.add(fontUrl);

            const weightName = weightMap[weight] || `Weight${weight}`;
            const extension = fontUrl.includes(".woff2") ? "woff2" : fontUrl.includes(".woff") ? "woff" : "ttf";
            const fileName = `${font.name.replace(/\s+/g, "-")}-${weightName}.${extension}`;
            const filePath = path.join(fontDir, fileName);

            // Skip if file already exists
            if (fs.existsSync(filePath)) {
                console.log(`  ⏭️  Skipped (already exists): ${fileName}`);
                downloadedCount++;
                continue;
            }

            console.log(`  📥 Downloading ${fileName} (weight: ${weight})...`);
            try {
                await downloadFile(fontUrl, filePath);
                console.log(`  ✅ Downloaded: ${fileName}`);
                downloadedCount++;
            } catch (error) {
                console.error(`  ❌ Failed to download ${fileName}:`, error);
            }
        }

        // Fallback: if no matches found, try extracting all URLs
        if (downloadedCount === 0) {
            const urlRegex = /url\(([^)]+)\)/g;
            const urlMatches = Array.from(cssText.matchAll(urlRegex));
            console.log(`  ⚠️  Found ${urlMatches.length} font URLs, attempting to download...`);
            
            for (let i = 0; i < urlMatches.length && i < font.weights.length; i++) {
                const fontUrl = urlMatches[i][1].replace(/['"]/g, "").replace(/&amp;/g, "&");
                const weight = font.weights[i];
                const weightName = weightMap[weight] || `Weight${weight}`;
                const extension = fontUrl.includes(".woff2") ? "woff2" : fontUrl.includes(".woff") ? "woff" : "ttf";
                const fileName = `${font.name.replace(/\s+/g, "-")}-${weightName}.${extension}`;
                const filePath = path.join(fontDir, fileName);

                if (fs.existsSync(filePath)) {
                    console.log(`  ⏭️  Skipped (already exists): ${fileName}`);
                    downloadedCount++;
                    continue;
                }

                console.log(`  📥 Downloading ${fileName} (weight: ${weight})...`);
                try {
                    await downloadFile(fontUrl, filePath);
                    console.log(`  ✅ Downloaded: ${fileName}`);
                    downloadedCount++;
                } catch (error) {
                    console.error(`  ❌ Failed to download ${fileName}:`, error);
                }
            }
        }

        if (downloadedCount === 0) {
            throw new Error(`No font files were downloaded for ${font.name}`);
        }

        console.log(`  ✅ Completed: ${downloadedCount} file(s) for ${font.name}`);
    } catch (error) {
        console.error(`  ❌ Error downloading ${font.name}:`, error);
        throw error;
    }
}

async function main() {
    console.log("🎨 Downloading fonts from Google Fonts...\n");

    // Create fonts directory if it doesn't exist
    if (!fs.existsSync(FONTS_DIR)) {
        fs.mkdirSync(FONTS_DIR, { recursive: true });
        console.log(`📁 Created fonts directory: ${path.relative(process.cwd(), FONTS_DIR)}\n`);
    }

    try {
        for (const font of FONTS) {
            await downloadFont(font);
        }
        console.log("\n✅ All fonts downloaded successfully!");
        console.log(`\n📂 Font files are located in: ${path.relative(process.cwd(), FONTS_DIR)}`);
    } catch (error) {
        console.error("\n❌ Failed to download fonts:", error);
        process.exit(1);
    }
}

main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
