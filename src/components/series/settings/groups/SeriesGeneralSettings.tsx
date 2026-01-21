import type { SeriesFormState } from "@/types/series";
import { Settings } from "lucide-react";

interface SeriesGeneralSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
}

export function SeriesGeneralSettings({ formState, updateField }: SeriesGeneralSettingsProps) {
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
                    <label className="text-sm font-medium text-muted-foreground">系列名称</label>
                    <input
                        type="text"
                        value={formState.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        className="w-full h-12 px-4 rounded-lg border border-input bg-background text-lg font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
                <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground">系列描述</label>
                    <textarea
                        value={formState.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        className="w-full min-h-[160px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-base leading-relaxed focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                        placeholder="简要描述这个系列的世界观、故事背景..."
                    />
                </div>
            </div>
        </div>
    );
}
