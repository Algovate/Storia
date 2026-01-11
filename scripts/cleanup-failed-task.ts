import prisma from "@/lib/db";

async function cleanupFailedTask() {
    const taskId = "cmk9i2mn700061ip4bb5zdn3v";

    const task = await prisma.asyncTask.findUnique({
        where: { id: taskId },
    });

    if (task) {
        await prisma.asyncTask.delete({
            where: { id: taskId },
        });
        console.log(`✓ Deleted failed task: ${taskId}`);
    } else {
        console.log(`Task ${taskId} not found (already deleted?)`);
    }
}

cleanupFailedTask()
    .then(() => {
        console.log("Cleanup complete");
        process.exit(0);
    })
    .catch((error) => {
        console.error("Cleanup failed:", error);
        process.exit(1);
    });
