
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { ENHANCED_SFX_LIBRARY } from "@/lib/audio/sfxLibrary";
import prisma from "@/lib/db";
import { handleSunoTaskPoll } from "@/lib/taskHandlers/suno";
import { AsyncTaskType } from "@prisma/client";

export async function GET() {
    const publicSfxPath = path.join(process.cwd(), "public/sfx");

    // 1. Fetch active tasks
    const activeTasks = await prisma.asyncTask.findMany({
        where: {
            projectId: "LIBRARY_SYSTEM",
            status: { in: ["PENDING", "RUNNING"] },
            type: AsyncTaskType.SFX_GENERATION
        }
    });

    // 2. Poll Suno for updates
    if (activeTasks.length > 0) {
        await Promise.all(activeTasks.map(async (task) => {
            await handleSunoTaskPoll({
                id: task.id,
                type: task.type,
                externalId: task.externalId,
                panelId: task.panelId,
                projectId: task.projectId,
                status: task.status,
                metadata: task.metadata
            }, "LIBRARY_SYSTEM");
        }));
    }

    // 3. Re-fetch tasks to get updated status
    const updatedTasks = await prisma.asyncTask.findMany({
        where: {
            projectId: "LIBRARY_SYSTEM",
            // We want to know about recently failed/succeeded ones too? 
            // Only strictly active ones matter for "generating" status display.
            status: { in: ["PENDING", "RUNNING"] }
        }
    });

    const tasksBySfxId = new Map<string, string>(); // sfxId -> status
    updatedTasks.forEach(task => {
        if (task.metadata) {
            try {
                const meta = JSON.parse(task.metadata);
                if (meta.sfxId) {
                    tasksBySfxId.set(meta.sfxId, "generating");
                }
            } catch (e) { }
        }
    });

    const statusList = ENHANCED_SFX_LIBRARY.map((sfx) => {
        const filePath = path.join(publicSfxPath, sfx.category, sfx.filename);
        const exists = fs.existsSync(filePath);

        // If file exists, it's present. 
        // If not exists but task is running, it's generating.
        let status = exists ? "present" : "missing";
        if (status === "missing" && tasksBySfxId.has(sfx.id)) {
            status = "generating";
        }

        return {
            ...sfx,
            status,
        };
    });

    return NextResponse.json(statusList);
}
