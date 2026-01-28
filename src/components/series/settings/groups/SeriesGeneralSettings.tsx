"use client";

import { useState } from "react";
import type { SeriesFormState } from "@/types/series";
import { Settings, AlignLeft } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Input, Textarea } from "@/components/ui";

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
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
                <Settings className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">常规设置</h3>
            </div>

            <div className="p-5 rounded-lg border bg-card/50 shadow-sm space-y-5">
                <div className="grid gap-5 md:grid-cols-[1fr_1.5fr]">
                    {/* Name Section */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                <Settings className="h-3.5 w-3.5" />
                                系列名称 <span className="text-destructive">*</span>
                            </label>
                            <span className={cn(
                                "text-[10px]",
                                isNameNearLimit ? "text-amber-600" : "text-muted-foreground/60"
                            )}>
                                {nameLength}/{MAX_NAME_LENGTH}
                            </span>
                        </div>
                        <div className="relative">
                            <Input
                                value={formState.name}
                                onChange={(e) => handleNameChange(e.target.value)}
                                maxLength={MAX_NAME_LENGTH}
                                className={cn(
                                    "h-9 text-sm font-medium",
                                    nameError && "border-destructive focus-visible:ring-destructive/20"
                                )}
                                placeholder="请输入系列名称"
                            />
                            {nameError && (
                                <p className="mt-1 text-[10px] text-destructive flex items-center gap-1">
                                    <span className="w-1 h-1 rounded-full bg-destructive" />
                                    {nameError}
                                </p>
                            )}
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                            系列的唯一标识名称，将显示在列表和面包屑导航中。
                        </p>
                    </div>

                    {/* Description Section */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                                <AlignLeft className="h-3.5 w-3.5" />
                                系列描述
                            </label>
                            <span className={cn(
                                "text-[10px]",
                                isDescriptionNearLimit ? "text-amber-600" : "text-muted-foreground/60"
                            )}>
                                {descriptionLength}/{MAX_DESCRIPTION_LENGTH}
                            </span>
                        </div>
                        <Textarea
                            value={formState.description}
                            onChange={(e) => updateField("description", e.target.value)}
                            maxLength={MAX_DESCRIPTION_LENGTH}
                            className="min-h-[120px] text-xs leading-relaxed resize-none focus-visible:ring-primary/20"
                            placeholder="简要描述这个系列的世界观、故事背景、主要角色关系等..."
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

