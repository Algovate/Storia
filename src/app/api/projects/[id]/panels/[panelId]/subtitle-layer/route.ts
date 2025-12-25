import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import {
    generateSubtitleLayerPNG,
    generateSubtitleLayerJSON,
    generateSubtitleLayerSVG,
} from "@/lib/subtitleLayerGenerator";
import { DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { loadImage } from "canvas";
import * as fs from "node:fs";
import * as path from "node:path";

// GET /api/projects/[id]/panels/[panelId]/subtitle-layer?format=png|json|svg
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;
        const { searchParams } = new URL(request.url);
        const format = searchParams.get("format") || "png"; // png, json, or svg

        // Validate format
        if (!["png", "json", "svg"].includes(format)) {
            return NextResponse.json(
                { error: "Invalid format. Must be 'png', 'json', or 'svg'" },
                { status: 400 }
            );
        }

        // Get panel and project
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                project: true,
            },
        });

        if (!panel || panel.projectId !== projectId) {
            return NextResponse.json(
                { error: "Panel not found" },
                { status: 404 }
            );
        }

        // Check if panel has image (to get dimensions)
        const imageUrl = panel.comicImageUrl || panel.cleanImageUrl || panel.imageUrl;
        if (!imageUrl) {
            return NextResponse.json(
                { error: "Panel has no image" },
                { status: 400 }
            );
        }

        // Get image dimensions
        let width = 1024; // Default
        let height = 1024; // Default

        // Try to get actual dimensions from image file
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                try {
                    const imageBuffer = fs.readFileSync(filePath);
                    const img = await loadImage(imageBuffer);
                    width = img.width;
                    height = img.height;
                } catch (err) {
                    console.error("Failed to load image dimensions, using defaults:", err);
                    // Keep default dimensions
                }
            }
        }

        // Prepare dialogue and SFX configs
        const dialogueConfig: DialogueConfig | undefined = panel.dialogue
            ? {
                  text: panel.dialogue,
                  position: "bottom_center",
                  style: "speech_bubble",
              }
            : undefined;

        const sfxConfig: SFXConfig | undefined = panel.sfxConfig
            ? (JSON.parse(panel.sfxConfig) as SFXConfig)
            : undefined;

        // Generate subtitle layer based on format
        switch (format) {
            case "png": {
                const imageData = await generateSubtitleLayerPNG(
                    width,
                    height,
                    dialogueConfig,
                    sfxConfig
                );

                // Save to file
                const exportDir = path.join(
                    process.cwd(),
                    "public",
                    "exports",
                    projectId,
                    "subtitle-layers"
                );
                if (!fs.existsSync(exportDir)) {
                    fs.mkdirSync(exportDir, { recursive: true });
                }

                const filename = `panel_${panelId}_subtitle_layer.png`;
                const filePath = path.join(exportDir, filename);
                const buffer = Buffer.from(imageData, "base64");
                fs.writeFileSync(filePath, buffer);

                const exportUrl = `/exports/${projectId}/subtitle-layers/${filename}`;

                // Return file URL or redirect to file
                return NextResponse.json({
                    url: exportUrl,
                    format: "png",
                    panelId: panel.id,
                });
            }

            case "json": {
                const jsonData = generateSubtitleLayerJSON(
                    width,
                    height,
                    dialogueConfig,
                    sfxConfig
                );

                return NextResponse.json({
                    panel_id: panelId,
                    width,
                    height,
                    ...jsonData,
                });
            }

            case "svg": {
                const svgContent = generateSubtitleLayerSVG(
                    width,
                    height,
                    dialogueConfig,
                    sfxConfig
                );

                // Save to file
                const exportDir = path.join(
                    process.cwd(),
                    "public",
                    "exports",
                    projectId,
                    "subtitle-layers"
                );
                if (!fs.existsSync(exportDir)) {
                    fs.mkdirSync(exportDir, { recursive: true });
                }

                const filename = `panel_${panelId}_subtitle_layer.svg`;
                const filePath = path.join(exportDir, filename);
                fs.writeFileSync(filePath, svgContent, "utf-8");

                const exportUrl = `/exports/${projectId}/subtitle-layers/${filename}`;

                return NextResponse.json({
                    url: exportUrl,
                    format: "svg",
                    panelId: panel.id,
                });
            }

            default:
                return NextResponse.json(
                    { error: "Invalid format" },
                    { status: 400 }
                );
        }
    } catch (error) {
        console.error("Failed to generate subtitle layer:", error);
        return NextResponse.json(
            { error: "Failed to generate subtitle layer" },
            { status: 500 }
        );
    }
}

