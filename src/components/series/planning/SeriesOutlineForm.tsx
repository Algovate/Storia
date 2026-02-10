"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Check, Loader2, PanelLeftClose, BookOpen } from "lucide-react";
import { Button } from "@/components/ui";
import { SeriesOutlineFormState } from "@/types/planning";

interface SeriesOutlinePanelProps {
    outline: SeriesOutlineFormState;
    onChange: (field: keyof SeriesOutlineFormState, value: any) => void;
    isSaving?: boolean;
    onClose?: () => void;
}

export function SeriesOutlineForm({ outline, onChange, isSaving, onClose }: SeriesOutlinePanelProps) {
    const [isMetaExpanded, setIsMetaExpanded] = useState(false);

    // Check if metadata has content
    const hasMetadata = outline.logline || outline.genre || outline.targetLength;

    return (
        <div className="space-y-6 flex flex-col h-full min-h-0">
            {/* Header with Save Status */}
            <div className="flex items-center justify-between shrink-0">
                <h3 className="text-lg font-semibold">系列大纲</h3>
                <div className="flex items-center gap-3">
                    {isSaving !== undefined && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {isSaving ? (
                                <>
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    <span>保存中...</span>
                                </>
                            ) : (
                                <>
                                    <Check className="h-3 w-3 text-green-500" />
                                    <span>已保存</span>
                                </>
                            )}
                        </div>
                    )}
                    {onClose && (
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={onClose}
                            title="收起大纲 (可以使用顶部工具栏重新展开)"
                        >
                            <PanelLeftClose className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>

            {/* Collapsible Metadata Section */}
            <div className="rounded-lg border bg-muted/30 shrink-0">
                <button
                    className="w-full flex items-center justify-between p-3 text-left hover:bg-muted/50 transition-colors"
                    onClick={() => setIsMetaExpanded(!isMetaExpanded)}
                >
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">基础设定</span>
                        {hasMetadata && !isMetaExpanded && (
                            <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                {outline.logline
                                    ? outline.logline.slice(0, 30) + (outline.logline.length > 30 ? "..." : "")
                                    : outline.genre || `${outline.targetLength} 集`}
                            </span>
                        )}
                    </div>
                    {isMetaExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                </button>

                {isMetaExpanded && (
                    <div className="p-4 pt-0 space-y-4 border-t">
                        {/* Logline */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium">核心概念 (Logline)</label>
                            <textarea
                                rows={2}
                                placeholder="例如：年轻的巫师发现了他的身世之谜..."
                                value={outline.logline}
                                onChange={(e) => onChange("logline", e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-input bg-background resize-none text-sm"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            {/* Genre */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">类型题材</label>
                                <input
                                    type="text"
                                    placeholder="例如：科幻, 悬疑"
                                    value={outline.genre}
                                    onChange={(e) => onChange("genre", e.target.value)}
                                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
                                />
                            </div>

                            {/* Target Length */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium">目标集数</label>
                                <input
                                    type="number"
                                    placeholder="例如：8"
                                    value={outline.targetLength || ""}
                                    onChange={(e) =>
                                        onChange("targetLength", parseInt(e.target.value) || undefined)
                                    }
                                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Raw Outline - Main Focus */}
            <div className="space-y-2 flex-col flex flex-1 min-h-0">
                <label className="text-sm font-medium flex justify-between shrink-0">
                    <div className="flex items-center gap-2">
                        全剧大纲
                        {outline.sourceMaterialId && (
                            <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-200/50 flex items-center gap-1" title="AI 分集将优先使用此处的大纲内容">
                                <BookOpen className="w-3 h-3" />
                                已关联原著: {outline.sourceMaterialId}
                            </span>
                        )}
                    </div>
                    <span className="text-xs text-muted-foreground font-normal">
                        {outline.rawOutline?.length || 0} 字
                    </span>
                </label>
                <textarea
                    placeholder="请输入详细的故事大纲。AI 将根据此内容为您拆分剧集...&#10;&#10;提示：&#10;• 包含完整的故事起承转合&#10;• 描述主要冲突和转折点&#10;• 建议至少 500 字以获得最佳分集效果"
                    value={outline.rawOutline}
                    onChange={(e) => onChange("rawOutline", e.target.value)}
                    className="w-full p-4 rounded-lg border border-input bg-background font-mono text-sm leading-relaxed resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none flex-1 min-h-[300px]"
                    spellCheck={false}
                />

                {/* Word Count Feedback */}
                {outline.rawOutline && outline.rawOutline.length > 0 && outline.rawOutline.length < 500 && (
                    <p className="text-xs text-amber-500 flex items-center gap-1 shrink-0">
                        💡 建议至少 500 字以获得更精准的 AI 分集效果
                    </p>
                )}
            </div>
        </div>
    );
}
