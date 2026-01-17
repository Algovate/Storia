import prisma from "@/lib/infra/db";
import { AsyncTaskStatus } from "@prisma/client";

type ClaimableTask = {
    id: string;
    status: string;
    updatedAt: Date;
};

export async function claimAsyncTask(task: ClaimableTask): Promise<boolean> {
    if (task.status !== "PENDING" && task.status !== "RUNNING") {
        return false;
    }

    const data = task.status === "PENDING"
        ? { status: AsyncTaskStatus.RUNNING, progress: 0 }
        : { status: AsyncTaskStatus.RUNNING };

    const { count } = await prisma.asyncTask.updateMany({
        where: {
            id: task.id,
            status: task.status as AsyncTaskStatus,
            updatedAt: task.updatedAt,
        },
        data,
    });

    return count === 1;
}
