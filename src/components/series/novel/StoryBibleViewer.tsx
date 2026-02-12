"use client";

import { StoryKnowledgeBase, WorldRule } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import {
    BookOpen,
    Users,
    Globe,
    Lightbulb,
    FileText,
    X
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface StoryBibleViewerProps {
    storyBible: StoryKnowledgeBase;
    onClose?: () => void;
}

export function StoryBibleViewer({ storyBible, onClose }: StoryBibleViewerProps) {
    const { seriesSummary, characters, worldRules, themes, narrative } = storyBible;

    // Extract logline and synopsis
    const logline = typeof seriesSummary === 'string'
        ? seriesSummary
        : seriesSummary.logline;
    const synopsis = typeof seriesSummary === 'object'
        ? seriesSummary.synopsis
        : undefined;

    // Group world rules by category
    const rulesByCategory = worldRules.reduce((acc, rule) => {
        const category = rule.category || 'other';
        if (!acc[category]) acc[category] = [];
        acc[category].push(rule);
        return acc;
    }, {} as Record<string, WorldRule[]>);

    const categoryLabels: Record<string, string> = {
        magic: '魔法体系',
        technology: '科技系统',
        society: '社会制度',
        geography: '地理环境',
        history: '历史背景',
        other: '其他规则'
    };

    const categoryIcons: Record<string, string> = {
        magic: '✨',
        technology: '⚙️',
        society: '🏛️',
        geography: '🗺️',
        history: '📜',
        other: '📌'
    };

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b">
                <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-semibold">Story Bible - AI 分析结果</h2>
                </div>
                {onClose && (
                    <Button variant="ghost" size="sm" onClick={onClose}>
                        <X className="w-4 h-4" />
                    </Button>
                )}
            </div>

            <div className="flex-1 mt-4 overflow-y-auto max-h-[calc(90vh-8rem)]">
                <div className="space-y-8 pr-4">
                    {/* Series Summary */}
                    <section>
                        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-primary" />
                            系列总结
                        </h3>
                        <div className="space-y-3">
                            <div>
                                <div className="text-sm font-medium text-muted-foreground mb-1">
                                    Logline
                                </div>
                                <p className="text-sm leading-relaxed">{logline}</p>
                            </div>
                            {synopsis && (
                                <div>
                                    <div className="text-sm font-medium text-muted-foreground mb-1">
                                        Synopsis
                                    </div>
                                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                                        {synopsis}
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Characters */}
                    <section>
                        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                            <Users className="w-4 h-4 text-primary" />
                            核心角色 ({characters.length})
                        </h3>
                        <div className="grid gap-4">
                            {characters.map((char, idx) => (
                                <div
                                    key={idx}
                                    className="border rounded-lg p-4 bg-card hover:shadow-sm transition-shadow"
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="font-semibold text-base">{char.name}</h4>
                                        <div className="flex gap-1">
                                            {char.gender && (
                                                <Badge variant="outline" className="text-xs">
                                                    {char.gender}
                                                </Badge>
                                            )}
                                            {char.ageRange && (
                                                <Badge variant="outline" className="text-xs">
                                                    {char.ageRange}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                    <div className="space-y-2 text-sm">
                                        {char.description && (
                                            <div>
                                                <span className="font-medium text-muted-foreground">描述：</span>
                                                <span className="ml-1">{char.description}</span>
                                            </div>
                                        )}
                                        {char.appearance && (
                                            <div>
                                                <span className="font-medium text-muted-foreground">外观：</span>
                                                <span className="ml-1">{char.appearance}</span>
                                            </div>
                                        )}
                                        {char.personality && (
                                            <div>
                                                <span className="font-medium text-muted-foreground">性格：</span>
                                                <span className="ml-1">{char.personality}</span>
                                            </div>
                                        )}
                                        {char.storyRole && (
                                            <div>
                                                <span className="font-medium text-muted-foreground">角色定位：</span>
                                                <span className="ml-1">{char.storyRole}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* World Rules */}
                    <section>
                        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                            <Globe className="w-4 h-4 text-primary" />
                            世界规则 ({worldRules.length})
                        </h3>
                        <div className="space-y-4">
                            {Object.entries(rulesByCategory).map(([category, rules]) => (
                                <div key={category} className="border rounded-lg p-4 bg-card">
                                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                                        <span>{categoryIcons[category]}</span>
                                        <span>{categoryLabels[category]}</span>
                                        <Badge variant="secondary" className="ml-1">
                                            {rules.length}
                                        </Badge>
                                    </h4>
                                    <div className="space-y-3">
                                        {rules.map((rule, idx) => (
                                            <div key={idx} className="pl-4 border-l-2 border-primary/20">
                                                <div className="font-medium text-sm mb-1">
                                                    {rule.name}
                                                </div>
                                                <p className="text-sm text-muted-foreground">
                                                    {rule.description}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Themes */}
                    {themes && (
                        <section>
                            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                                <Lightbulb className="w-4 h-4 text-primary" />
                                主题与母题
                            </h3>
                            <div className="border rounded-lg p-4 bg-card space-y-3">
                                {themes.central && (
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-1">
                                            核心主题
                                        </div>
                                        <p className="text-sm">{themes.central}</p>
                                    </div>
                                )}
                                {themes.motifs && themes.motifs.length > 0 && (
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-2">
                                            主题母题
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {themes.motifs.map((motif, idx) => (
                                                <Badge key={idx} variant="outline">
                                                    {motif}
                                                </Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    {/* Narrative */}
                    {narrative && (
                        <section>
                            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-primary" />
                                叙事规则
                            </h3>
                            <div className="border rounded-lg p-4 bg-card space-y-3">
                                {narrative.rules && (
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-1">
                                            叙事结构
                                        </div>
                                        <p className="text-sm">{narrative.rules}</p>
                                    </div>
                                )}
                                {narrative.tone && (
                                    <div>
                                        <div className="text-sm font-medium text-muted-foreground mb-1">
                                            基调风格
                                        </div>
                                        <p className="text-sm">{narrative.tone}</p>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
