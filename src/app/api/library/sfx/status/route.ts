import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import type { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";
import { loadRuntimeSfxLibrary } from "@/lib/audio/sfxLibraryRuntime";
import prisma from "@/lib/infra/db";
import { handleSunoTaskPoll } from "@/lib/tasks/handlers/suno";
import { AsyncTaskType, type AsyncTask } from "@prisma/client";

// =============================================================================
// Constants
// =============================================================================

const LIBRARY_EPISODE_ID = "LIBRARY_SYSTEM";

type SfxStatus = "present" | "missing" | "generating";

type SfxStatusEntry = EnhancedSoundEffect & {
    status: SfxStatus;
};

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Fetch active SFX generation tasks from the database
 */
async function fetchActiveTasks(): Promise<AsyncTask[]> {
    return prisma.asyncTask.findMany({
        where: {
            episodeId: LIBRARY_EPISODE_ID,
            status: { in: ["PENDING", "RUNNING"] },
            type: AsyncTaskType.SFX_GENERATION
        }
    });
}

/**
 * Poll Suno API for task status updates
 */
async function pollTasksForUpdates(tasks: AsyncTask[]): Promise<void> {
    if (tasks.length === 0) return;

    await Promise.all(tasks.map(task =>
        handleSunoTaskPoll({
            id: task.id,
            type: task.type,
            externalId: task.externalId,
            panelId: task.panelId,
            episodeId: task.episodeId,
            status: task.status,
            metadata: task.metadata
        }, LIBRARY_EPISODE_ID)
    ));
}

/**
 * Build a map of SFX IDs to their generation status
 */
function buildTaskStatusMap(tasks: AsyncTask[]): Map<string, SfxStatus> {
    const taskMap = new Map<string, SfxStatus>();

    for (const task of tasks) {
        if (!task.metadata) continue;

        try {
            const meta = JSON.parse(task.metadata);
            if (meta.sfxId) {
                taskMap.set(meta.sfxId, "generating");
            }
        } catch {
            // Ignore parse errors
        }
    }

    return taskMap;
}

/**
 * Determine the status of an SFX entry
 */
function getSfxStatus(
    sfxId: string,
    filePath: string,
    taskStatusMap: Map<string, SfxStatus>
): SfxStatus {
    const exists = fs.existsSync(filePath);

    if (exists) {
        return "present";
    }

    if (taskStatusMap.has(sfxId)) {
        return "generating";
    }

    return "missing";
}

/**
 * Ensure SFX directory structure exists
 */
function ensureSfxDirectoryStructure(publicSfxPath: string): void {
    if (!fs.existsSync(publicSfxPath)) {
        fs.mkdirSync(publicSfxPath, { recursive: true });
    }

    // Ensure category subdirectories exist
    const categories = ["impact", "environment", "foley", "ui", "transition", "emotion"];
    for (const category of categories) {
        const categoryPath = path.join(publicSfxPath, category);
        if (!fs.existsSync(categoryPath)) {
            fs.mkdirSync(categoryPath, { recursive: true });
        }
    }
}

/**
 * Build the complete status list for all SFX entries
 */
function buildStatusList(
    publicSfxPath: string,
    taskStatusMap: Map<string, SfxStatus>
): SfxStatusEntry[] {
    // Ensure directory structure exists before checking files
    ensureSfxDirectoryStructure(publicSfxPath);

    return loadRuntimeSfxLibrary().map(sfx => {
        const filePath = path.join(publicSfxPath, sfx.category, sfx.filename);
        const status = getSfxStatus(sfx.id, filePath, taskStatusMap);

        return {
            ...sfx,
            status,
        };
    });
}

// =============================================================================
// Route Handler
// =============================================================================

export async function GET() {
    const publicSfxPath = path.join(process.cwd(), "public/sfx");

    // Step 1: Fetch active generation tasks
    const activeTasks = await fetchActiveTasks();

    // Step 2: Poll Suno for status updates on active tasks
    await pollTasksForUpdates(activeTasks);

    // Step 3: Re-fetch tasks to get updated statuses
    const updatedTasks = await fetchActiveTasks();

    // Step 4: Build task status map
    const taskStatusMap = buildTaskStatusMap(updatedTasks);

    // Step 5: Build and return status list
    const statusList = buildStatusList(publicSfxPath, taskStatusMap);

    return NextResponse.json(statusList);
}
