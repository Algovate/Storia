export interface AsyncTask {
    id: string;
    type: string;
    status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
    model: string | null;
    progress: number | null;
    error: string | null;
    resultUrl: string | null;
    metadata?: any;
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
