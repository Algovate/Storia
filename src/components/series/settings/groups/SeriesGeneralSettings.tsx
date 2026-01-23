"use client";

import { useState } from "react";
import type { SeriesFormState } from "@/types/series";
import { Settings } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface SeriesGeneralSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
}

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;

export function SeriesGeneralSettings({ formState, updateField }: SeriesGeneralSettingsProps) {
    const [nameError, setNameError] = useState<string | null>(null);

    const handleNameChange = (value: string) => {
        // Real-time validation
        if (value.length > MAX_NAME_LENGTH) {
            setNameError(`系列名称不能超过${MAX_NAME_LENGTH}个字符`);
        } else if (value.trim().length === 0 && value.length > 0) {
            setNameError("系列名称不能只包含空格");
        } else {
            setNameError(null);
        }
        updateField("name", value);
    };

    const nameLength = formState.name?.length || 0;
    const descriptionLength = formState.description?.length || 0;
    const isNameNearLimit = nameLength > MAX_NAME_LENGTH * 0.8;
    const isDescriptionNearLimit = descriptionLength > MAX_DESCRIPTION_LENGTH * 0.8;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    常规设置
                </h3>
                <p className="text-sm text-muted-foreground">系列的基本信息管理</p>
            </div>

            <div className="p-8 rounded-xl border bg-card shadow-sm space-y-6">
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-muted-foreground">
                            系列名称 <span className="text-destructive">*</span>
                        </label>
                        <span className={cn(
                            "text-xs",
                            isNameNearLimit ? "text-amber-600" : "text-muted-foreground"
                        )}>
                            {nameLength}/{MAX_NAME_LENGTH}
                        </span>
                    </div>
                    <div className="relative">
                        <input
                            type="text"
                            value={formState.name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            maxLength={MAX_NAME_LENGTH}
                            className={cn(
                                "w-full h-12 px-4 rounded-lg border bg-background text-lg font-medium",
                                "focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all",
                                nameError && "border-destructive focus:border-destructive focus:ring-destructive/20"
                            )}
                            placeholder="请输入系列名称"
                        />
                        {nameError && (
                            <p className="mt-1 text-xs text-destructive">{nameError}</p>
                        )}
                    </div>
                </div>
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-muted-foreground">系列描述</label>
                        <span className={cn(
                            "text-xs",
                            isDescriptionNearLimit ? "text-amber-600" : "text-muted-foreground"
                        )}>
                            {descriptionLength}/{MAX_DESCRIPTION_LENGTH}
                        </span>
                    </div>
                    <textarea
                        value={formState.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        maxLength={MAX_DESCRIPTION_LENGTH}
                        className="w-full min-h-[160px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-base leading-relaxed focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                        placeholder="简要描述这个系列的世界观、故事背景..."
                    />
                </div>
            </div>
        </div>
    );
}
