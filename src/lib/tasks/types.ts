export type BaseTaskResult = {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
};

export interface TaskPollResult<T extends BaseTaskResult = BaseTaskResult> {
    updatedCount: number;
    results: T[];
}

export type SeriesTaskResult = {
    taskId: string;
    status: "SUCCEEDED" | "FAILED" | "CANCELLED";
    updated: boolean;
    error?: string;
    resultUrl?: string;
};
