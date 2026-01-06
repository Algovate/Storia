export interface AsyncTask {
    id: string;
    episodeId: string;
    type: string;
    status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
    model: string | null;
    progress: number | null;
    error: string | null;
    resultUrl: string | null;
    metadata?: Record<string, unknown> | string | null;
    createdAt: string;
    updatedAt: string;
    panel?: {
        id: string;
        order: number;
        action: string;
    } | null;
}

export interface TaskStats {
    total: number;
    pending: number;
    running: number;
    succeeded: number;
    failed: number;
}
