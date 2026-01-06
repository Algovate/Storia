import prisma from "../src/lib/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";

type Args = {
    projectId?: string;
    panelId?: string;
    url?: string;
    includeImage?: boolean;
    includePanel?: boolean;
    keep?: boolean;
};

function parseArgs(argv: string[]): Args {
    const args: Args = {};
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--episode") {
            args.projectId = argv[i + 1]; // Keep internal variable for now or rename? args.projectId is defined in types
            i += 1;
        } else if (arg === "--panel") {
            args.panelId = argv[i + 1];
            i += 1;
        } else if (arg === "--url") {
            args.url = argv[i + 1];
            i += 1;
        } else if (arg === "--include-image") {
            args.includeImage = true;
        } else if (arg === "--include-panel") {
            args.includePanel = true;
        } else if (arg === "--keep") {
            args.keep = true;
        }
    }
    return args;
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const project = args.projectId
        ? await prisma.episode.findUnique({ where: { id: args.projectId } })
        : await prisma.episode.findFirst();

    if (!project) {
        console.error("No project found. Pass --project <id>.");
        process.exit(1);
    }

    const panel = args.panelId
        ? await prisma.panel.findUnique({ where: { id: args.panelId } })
        : await prisma.panel.findFirst({ where: { episodeId: project.id } });

    if (!panel) {
        console.error("No panel found for project. Pass --panel <id>.");
        process.exit(1);
    }

    const staleDate = new Date(Date.now() - 15 * 60 * 1000);

    const createdTasks = await prisma.asyncTask.createMany({
        data: [
            {
                episodeId: project.id,
                type: AsyncTaskType.STORY_GENERATION,
                status: AsyncTaskStatus.RUNNING,
                metadata: JSON.stringify({
                    type: "create",
                    prompt: "Smoke test story generation timeout resume.",
                }),
            },
            {
                episodeId: project.id,
                type: AsyncTaskType.STORY_PARSING,
                status: AsyncTaskStatus.RUNNING,
                metadata: JSON.stringify({
                    rawText: "Smoke test story parsing timeout resume. A short story for async task resume.",
                    narrationPreference: "auto",
                    targetDuration: 60,
                }),
            },
            {
                episodeId: project.id,
                panelId: panel.id,
                type: AsyncTaskType.AUDIO_GENERATION,
                status: AsyncTaskStatus.RUNNING,
                metadata: JSON.stringify({ skipExisting: true }),
            },
        ],
    });

    const created = await prisma.asyncTask.findMany({
        where: {
            episodeId: project.id,
            status: AsyncTaskStatus.RUNNING,
        },
        orderBy: { createdAt: "desc" },
        take: createdTasks.count,
    });

    let taskIds = created.map(task => task.id);

    if (args.includeImage) {
        const scene = await prisma.scene.findFirst({ where: { story: { episodeId: project.id } } });
        if (scene) {
            const imageTask = await prisma.asyncTask.create({
                data: {
                    episodeId: project.id,
                    type: AsyncTaskType.IMAGE_GENERATION,
                    status: AsyncTaskStatus.RUNNING,
                    metadata: JSON.stringify({
                        sceneId: scene.id,
                        description: "Smoke test image task resume.",
                        setting: "Studio",
                        mood: "neutral",
                    }),
                },
            });
            taskIds = [imageTask.id, ...taskIds];
        } else {
            console.warn("No scene found; skipped IMAGE_GENERATION task.");
        }
    }

    if (args.includePanel) {
        const panelTask = await prisma.asyncTask.create({
            data: {
                episodeId: project.id,
                panelId: panel.id,
                type: AsyncTaskType.PANEL_GENERATION,
                status: AsyncTaskStatus.RUNNING,
                metadata: JSON.stringify({ skipConsistencyCheck: true }),
            },
        });
        taskIds = [panelTask.id, ...taskIds];
    }

    for (const id of taskIds) {
        await prisma.$executeRaw`
            UPDATE "AsyncTask"
            SET "updatedAt" = ${staleDate}
            WHERE "id" = ${id}
        `;
    }

    console.log("Created stale RUNNING tasks:");
    for (const id of taskIds) {
        console.log(`- ${id}`);
    }

    if (args.url) {
        const tasksUrl = `${args.url}/api/projects/${project.id}/tasks`;
        console.log(`Triggering task processor: ${tasksUrl}`);
        try {
            const res = await fetch(tasksUrl, { method: "POST" });
            console.log(`POST /tasks -> ${res.status}`);
        } catch (error) {
            console.error("Failed to call /tasks:", error);
        }
    } else {
        console.log(`Run: curl -X POST http://localhost:3000/api/projects/${project.id}/tasks`);
    }

    if (!args.keep && !args.url) {
        await prisma.asyncTask.deleteMany({
            where: { id: { in: taskIds } },
        });
        console.log("Cleaned up smoke tasks. Pass --keep to retain.");
    } else if (args.url && !args.keep) {
        console.log("Tasks retained while /tasks is triggered. Re-run with --keep if you want to keep them.");
    }
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
