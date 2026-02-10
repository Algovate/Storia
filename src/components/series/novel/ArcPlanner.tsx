"use client";

import { useState } from "react";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { Loader2, Wand2, Film } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/Badge";

interface ArcPlannerProps {
    seriesId: string;
    chapters: ParsedChapter[];
    initialArcs: StoryArc[];
    onArcsUpdated: (arcs: StoryArc[]) => void;
    onEpisodesGenerated?: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    storyBible?: any;
}

export function ArcPlanner({ seriesId, chapters, initialArcs, onArcsUpdated, onEpisodesGenerated, storyBible }: ArcPlannerProps) {
    const { success, error } = useToast();
    const [isPlanning, setIsPlanning] = useState(false);
    const [planningArcIds, setPlanningArcIds] = useState<Set<string>>(new Set());
    const [arcs, setArcs] = useState<StoryArc[]>(initialArcs);

    const handlePlanArcs = async () => {
        setIsPlanning(true);
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-arcs`, {
                method: "POST"
            });

            if (!response.ok) throw new Error("规划篇章失败");

            const data = await response.json();
            setArcs(data.arcs);
            onArcsUpdated(data.arcs);

            success(`已创建 ${data.arcCount} 个剧情篇章。`);
        } catch (err) {
            error("规划篇章失败");
        } finally {
            setIsPlanning(false);
        }
    };

    const handlePlanEpisodes = async (arcId: string) => {
        setPlanningArcIds(prev => new Set(prev).add(arcId));
        try {
            const response = await fetch(`/api/series/${seriesId}/novel/plan-episodes`, {
                method: "POST",
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ arcId })
            });

            if (!response.ok) throw new Error("规划分集失败");

            const data = await response.json();
            success(`已为该篇章生成 ${data.count} 集。`);
            onEpisodesGenerated?.();

            // Optionally we could update local state if we were tracking episode counts per arc
        } catch (err) {
            error("生成分集失败");
        } finally {
            setPlanningArcIds(prev => {
                const next = new Set(prev);
                next.delete(arcId);
                return next;
            });
        }
    };

    return (
        <div className="h-full flex flex-col gap-4">
            <div className="flex justify-between items-center">
                <div>
                    <h4 className="font-medium">剧情篇章 ({arcs.length})</h4>
                    <p className="text-sm text-muted-foreground">宏观剧情规划</p>
                </div>
                <div className="flex gap-2">
                    {storyBible && (
                        <Button variant="outline" onClick={() => {
                            // Simple alert for now, or open a modal in future
                            success("已加载世界观设定，正在开发详情视图...");
                            console.log(storyBible);
                        }}>
                            查看设定集
                        </Button>
                    )}
                </div>
            </div>

            {
                storyBible && (
                    <div className="bg-muted/30 p-4 rounded-lg mb-4 text-sm">
                        <h5 className="font-semibold mb-2">世界观设定预览</h5>
                        <p className="line-clamp-3 text-muted-foreground">{storyBible.seriesSummary}</p>
                        <div className="mt-2 flex gap-2 flex-wrap">
                            {storyBible.characters?.slice(0, 5).map((c: any) => (
                                <Badge key={c.name} variant="secondary">{c.name}</Badge>
                            ))}
                        </div>
                    </div>
                )
            }

            <ScrollArea className="flex-1 -mx-4 px-4">
                <div className="space-y-4 pb-4">
                    {arcs.map((arc) => (
                        <Card key={arc.id}>
                            <CardHeader className="pb-2">
                                <div className="flex justify-between items-start">
                                    <div className="space-y-1">
                                        <CardTitle className="text-base flex items-center gap-2">
                                            {arc.name}
                                            <Badge variant="outline" className="text-xs font-normal">
                                                ~{arc.suggestedEpisodes} 集
                                            </Badge>
                                        </CardTitle>
                                        <div className="text-xs text-muted-foreground">
                                            {arc.chapterIds.length} 章 ({arc.chapterIds[0]} - {arc.chapterIds[arc.chapterIds.length - 1]})
                                        </div>
                                    </div>
                                    {/* Actions can go here */}
                                </div>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">{arc.description}</p>
                                <div className="mt-4 pt-4 border-t flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full"
                                        onClick={() => handlePlanEpisodes(arc.id)}
                                        disabled={planningArcIds.has(arc.id)}
                                    >
                                        {planningArcIds.has(arc.id) ? (
                                            <>
                                                <Loader2 className="w-3 h-3 animate-spin mr-2" />
                                                生成中...
                                            </>
                                        ) : (
                                            <>
                                                <Film className="w-3 h-3 mr-2" />
                                                规划分集
                                            </>
                                        )}
                                    </Button>
                                    <Button size="sm" variant="ghost" className="w-full">
                                        编辑详情
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}

                    {arcs.length === 0 && !isPlanning && (
                        <div className="text-center p-8 border border-dashed rounded-lg bg-muted/20">
                            <p className="text-muted-foreground mb-4">暂无篇章规划。</p>
                            <Button variant="ghost" onClick={handlePlanArcs}>
                                使用 AI 生成
                            </Button>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div >
    );
}
