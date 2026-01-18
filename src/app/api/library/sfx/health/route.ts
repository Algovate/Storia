import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { loadRuntimeSfxLibrary } from "@/lib/audio/sfxLibraryRuntime";
import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";

const LIBRARY_EPISODE_ID = "LIBRARY_SYSTEM";

export async function GET() {
    const publicSfxPath = path.join(process.cwd(), "public/sfx");
    const library = loadRuntimeSfxLibrary();

    // Check directory structure
    const directoryExists = fs.existsSync(publicSfxPath);
    const categories = ["impact", "environment", "foley", "ui", "transition", "emotion"];
    const categoryStatus: Record<string, boolean> = {};
    for (const category of categories) {
        const categoryPath = path.join(publicSfxPath, category);
        categoryStatus[category] = fs.existsSync(categoryPath);
    }

    // Count files by status
    let presentCount = 0;
    let missingCount = 0;
    const missingFiles: string[] = [];

    for (const sfx of library) {
        const filePath = path.join(publicSfxPath, sfx.category, sfx.filename);
        if (fs.existsSync(filePath)) {
            presentCount++;
        } else {
            missingCount++;
            missingFiles.push(`${sfx.category}/${sfx.filename}`);
        }
    }

    // Check sync task history
    const syncTasks = await prisma.asyncTask.findMany({
        where: {
            episodeId: LIBRARY_EPISODE_ID,
            type: AsyncTaskType.SFX_SYNC,
        },
        orderBy: {
            createdAt: "desc",
        },
        take: 10,
    });

    const lastSyncTask = syncTasks[0];
    const syncHistory = syncTasks.map(task => ({
        id: task.id,
        status: task.status,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        error: task.error,
        progress: task.progress,
    }));

    // Check for active sync tasks
    const activeSyncTasks = await prisma.asyncTask.findMany({
        where: {
            episodeId: LIBRARY_EPISODE_ID,
            type: AsyncTaskType.SFX_SYNC,
            status: { in: ["PENDING", "RUNNING"] },
        },
    });

    return NextResponse.json({
        health: {
            directoryExists,
            categoryDirectories: categoryStatus,
            library: {
                totalEntries: library.length,
                presentCount,
                missingCount,
                coveragePercent: library.length > 0 ? Math.round((presentCount / library.length) * 100) : 0,
            },
            sync: {
                lastSyncTask: lastSyncTask ? {
                    id: lastSyncTask.id,
                    status: lastSyncTask.status,
                    createdAt: lastSyncTask.createdAt,
                    updatedAt: lastSyncTask.updatedAt,
                } : null,
                activeTasks: activeSyncTasks.length,
                recentHistory: syncHistory,
            },
            issues: [
                ...(!directoryExists ? ["SFX directory does not exist"] : []),
                ...(Object.values(categoryStatus).some(exists => !exists) ? ["Some category directories are missing"] : []),
                ...(missingCount > 0 ? [`${missingCount} files are missing`] : []),
                ...(lastSyncTask && lastSyncTask.status === "FAILED" ? ["Last sync task failed"] : []),
            ],
        },
        details: {
            missingFiles: missingFiles.slice(0, 20), // Limit to first 20 for response size
            totalMissingFiles: missingFiles.length,
        },
    });
}
