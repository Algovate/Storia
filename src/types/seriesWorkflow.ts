export type WorkflowStepView = "source" | "blueprint" | "planning" | "production";

export type WorkflowStepStatus =
    | "not_started"
    | "in_progress"
    | "needs_attention"
    | "completed"
    | "error";

export interface WorkflowSaveState {
    status: "idle" | "saving" | "saved" | "error";
    message?: string;
    updatedAt?: string;
}

export interface WorkflowStepState {
    view: WorkflowStepView;
    title: string;
    status: WorkflowStepStatus;
    blockedReason?: string;
    summary?: string;
}

export interface SeriesWorkflowSnapshot {
    stepStates: Record<WorkflowStepView, WorkflowStepState>;
    saveState: WorkflowSaveState;
    hasUnsavedChanges: boolean;
    canEnter: (view: WorkflowStepView) => boolean;
    blockedReason: (view: WorkflowStepView) => string | undefined;
}
