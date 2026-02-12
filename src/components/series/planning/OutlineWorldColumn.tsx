"use client";

import { StoryKnowledgeBase } from "@/lib/ai/story/types";
import { BookOpen, AlertCircle } from "lucide-react";

interface OutlineWorldColumnProps {
    storyBible: StoryKnowledgeBase;
}

export function OutlineWorldColumn({ storyBible }: OutlineWorldColumnProps) {
    return (
        <div className="col-span-3 flex flex-col gap-4 overflow-hidden h-full">
            <div className="border rounded-xl bg-card shadow-sm flex flex-col h-full overflow-hidden transition-all hover:shadow-md">
                <div className="p-4 border-b bg-muted/30 backdrop-blur-sm sticky top-0 z-10">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5" />
                        世界与背景
                    </h3>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-8">
                    {/* Logline */}
                    <div className="space-y-3">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Logline</h4>
                        <div className="p-4 bg-primary/5 rounded-lg border-l-4 border-primary shadow-sm">
                            <p className="text-sm font-medium leading-relaxed text-foreground/90 italic">
                                "{typeof storyBible.seriesSummary === 'string'
                                    ? storyBible.seriesSummary
                                    : storyBible.seriesSummary.logline || '暂无一句话梗概'}"
                            </p>
                        </div>
                    </div>

                    {/* World Rules */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                世界规则 <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full ml-1">{storyBible.worldRules?.length || 0}</span>
                            </h4>
                        </div>

                        {storyBible.worldRules && storyBible.worldRules.length > 0 ? (
                            <div className="space-y-3">
                                {storyBible.worldRules.map((rule, idx) => {
                                    // Handle both string and object formats safely
                                    const ruleName = typeof rule === 'string' ? '' : rule.name;
                                    const ruleDesc = typeof rule === 'string' ? rule : rule.description || JSON.stringify(rule);
                                    const ruleCat = typeof rule === 'string' ? null : rule.category;

                                    return (
                                        <div key={idx} className="group bg-card hover:bg-muted/30 p-3 rounded-lg border shadow-sm transition-all hover:shadow-md hover:border-primary/20">
                                            {ruleName && (
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <span className="font-semibold text-sm text-foreground/90">{ruleName}</span>
                                                    {ruleCat && (
                                                        <span className="text-[10px] uppercase bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{ruleCat}</span>
                                                    )}
                                                </div>
                                            )}
                                            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-4 group-hover:text-foreground/80 transition-colors">
                                                {ruleDesc}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center p-6 bg-muted/20 rounded-lg text-center border border-dashed">
                                <AlertCircle className="w-8 h-8 text-muted-foreground/30 mb-2" />
                                <span className="text-xs text-muted-foreground">暂无世界规则</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
