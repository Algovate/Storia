import { StoryArc } from "@/lib/ai/story/types";
import { Button } from "@/components/ui/Button";
import { Loader2, Film, Edit } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/Badge";

interface ArcCardProps {
    arc: StoryArc;
    isPlanningEpisodes: boolean;
    onPlanEpisodes: (arcId: string) => void;
    onEdit: (arc: StoryArc) => void;
}

export function ArcCard({ arc, isPlanningEpisodes, onPlanEpisodes, onEdit }: ArcCardProps) {
    return (
        <Card>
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
                </div>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-muted-foreground">{arc.description}</p>
                <div className="mt-4 pt-4 border-t flex gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => onPlanEpisodes(arc.id)}
                        disabled={isPlanningEpisodes}
                    >
                        {isPlanningEpisodes ? (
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
                    <Button
                        size="sm"
                        variant="ghost"
                        className="w-full"
                        onClick={() => onEdit(arc)}
                    >
                        <Edit className="w-3 h-3 mr-2" />
                        编辑详情
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
