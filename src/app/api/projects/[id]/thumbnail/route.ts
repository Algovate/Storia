import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateThumbnail } from "@/lib/gemini";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";

const setThumbnailFromPanelSchema = z.object({
    panelId: z.string(),
});

// Helper to load image as base64 from URL
async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    try {
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath);
                return data.toString("base64");
            }
        }
        return undefined;
    } catch {
        return undefined;
    }
}

// Helper to delete old thumbnail file
async function deleteThumbnailFile(thumbnailUrl: string | null) {
    if (!thumbnailUrl) return;
    try {
        if (thumbnailUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", thumbnailUrl);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
    } catch (error) {
        console.error("Failed to delete thumbnail file:", error);
    }
}

// POST /api/projects/[id]/thumbnail - Upload thumbnail from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;

        // Verify project exists
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return NextResponse.json(
                { error: "No file provided" },
                { status: 400 }
            );
        }

        // Validate file type
        if (!file.type.startsWith("image/")) {
            return NextResponse.json(
                { error: "File must be an image" },
                { status: 400 }
            );
        }

        // Read file as buffer
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const base64Data = buffer.toString("base64");

        // Delete old thumbnail if exists
        if (project.thumbnailUrl) {
            await deleteThumbnailFile(project.thumbnailUrl);
        }

        // Generate thumbnail
        const thumbnailFilename = `project_${projectId}.png`;
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            thumbnailFilename,
            "public/images",
            400,
            300
        );

        // Update project
        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl },
        });

        return NextResponse.json({
            thumbnailUrl,
            message: "Thumbnail uploaded successfully",
        });
    } catch (error) {
        console.error("Failed to upload thumbnail:", error);
        return NextResponse.json(
            { error: "Failed to upload thumbnail" },
            { status: 500 }
        );
    }
}

// PATCH /api/projects/[id]/thumbnail - Set thumbnail from panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const body = await request.json();
        const { panelId } = setThumbnailFromPanelSchema.parse(body);

        // Verify project and panel exist
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, projectId },
        });

        if (!panel || !panel.imageUrl) {
            return NextResponse.json(
                { error: "Panel not found or has no image" },
                { status: 404 }
            );
        }

        // Load panel image as base64
        const panelImageData = await loadImageAsBase64(panel.imageUrl);
        if (!panelImageData) {
            return NextResponse.json(
                { error: "Failed to load panel image" },
                { status: 500 }
            );
        }

        // Delete old thumbnail if exists
        if (project.thumbnailUrl) {
            await deleteThumbnailFile(project.thumbnailUrl);
        }

        // Generate thumbnail from panel
        const thumbnailFilename = `project_${projectId}.png`;
        const thumbnailUrl = await generateThumbnail(
            panelImageData,
            thumbnailFilename,
            "public/images",
            400,
            300
        );

        // Update project
        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl },
        });

        return NextResponse.json({
            thumbnailUrl,
            message: "Thumbnail set from panel successfully",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Validation failed", details: error.errors },
                { status: 400 }
            );
        }

        console.error("Failed to set thumbnail from panel:", error);
        return NextResponse.json(
            { error: "Failed to set thumbnail from panel" },
            { status: 500 }
        );
    }
}

// DELETE /api/projects/[id]/thumbnail - Delete thumbnail
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;

        // Verify project exists
        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return NextResponse.json(
                { error: "Project not found" },
                { status: 404 }
            );
        }

        // Delete thumbnail file if exists
        if (project.thumbnailUrl) {
            await deleteThumbnailFile(project.thumbnailUrl);
        }

        // Update project to remove thumbnail
        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl: null },
        });

        return NextResponse.json({
            message: "Thumbnail deleted successfully",
        });
    } catch (error) {
        console.error("Failed to delete thumbnail:", error);
        return NextResponse.json(
            { error: "Failed to delete thumbnail" },
            { status: 500 }
        );
    }
}

