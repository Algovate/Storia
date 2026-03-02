"use client";

import { AlertTriangle, CheckCircle2, Clock3, Loader2, Save } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { SeriesWorkflowSnapshot, WorkflowSaveState, WorkflowStepState, WorkflowStepView } from "@/types/seriesWorkflow";

interface WorkflowStatusBarProps {
    currentView: WorkflowStepView;
    snapshot: SeriesWorkflowSnapshot | null;
}

const STEP_STATUS_TEXT: Record<WorkflowStepState["status"], string> = {
    not_started: "未开始",
    in_progress: "进行中",
    needs_attention: "待完善",
    completed: "已完成",
    error: "异常",
};

function getSaveStateText(saveState: WorkflowSaveState): string {
    if (saveState.status === "saving") return saveState.message || "正在保存...";
    if (saveState.status === "saved") return saveState.message || "已保存";
    if (saveState.status === "error") return saveState.message || "保存失败";
    return saveState.message || "未检测到最近保存记录";
}

export function WorkflowStatusBar({ currentView, snapshot }: WorkflowStatusBarProps) {
    if (!snapshot) return null;

    const currentStep = snapshot.stepStates[currentView];
    const saveState = snapshot.saveState;
    const updatedAt = saveState.updatedAt ? new Date(saveState.updatedAt).toLocaleTimeString("zh-CN") : null;

    return (
        <div className="border-b bg-muted/10 px-6 py-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <div className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5">
                    <Clock3 className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">当前步骤</span>
                    <span className="font-medium">{currentStep.title}</span>
                    <span className={cn(
                        "rounded px-2 py-0.5 text-xs",
                        currentStep.status === "completed" && "bg-emerald-100 text-emerald-700",
                        currentStep.status === "in_progress" && "bg-blue-100 text-blue-700",
                        currentStep.status === "needs_attention" && "bg-amber-100 text-amber-700",
                        currentStep.status === "error" && "bg-red-100 text-red-700",
                        currentStep.status === "not_started" && "bg-slate-100 text-slate-700"
                    )}>
                        {STEP_STATUS_TEXT[currentStep.status]}
                    </span>
                </div>

                <div className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5">
                    {saveState.status === "saving" && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    {saveState.status === "saved" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    {saveState.status === "error" && <AlertTriangle className="h-4 w-4 text-red-600" />}
                    {saveState.status === "idle" && <Save className="h-4 w-4 text-muted-foreground" />}
                    <span className={cn(
                        saveState.status === "error" ? "text-red-700" : "text-muted-foreground"
                    )}>
                        {getSaveStateText(saveState)}
                    </span>
                    {updatedAt && <span className="text-xs text-muted-foreground/80">({updatedAt})</span>}
                </div>

                {snapshot.hasUnsavedChanges && (
                    <div className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-amber-700">
                        <AlertTriangle className="h-4 w-4" />
                        <span className="text-xs">存在未保存修改</span>
                    </div>
                )}
            </div>
        </div>
    );
}
