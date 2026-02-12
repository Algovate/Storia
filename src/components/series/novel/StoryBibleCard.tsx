import {
    Sparkles,
    CheckCircle2,
    BookOpen,
    Brain,
    Loader2
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/Badge";

interface StoryBibleCardProps {
    storyBible: any;
    isAnalyzing: boolean;
    analysisStatus?: string;
    onAnalyze: () => void;
    onViewDetails?: () => void;
}

export function StoryBibleCard({ storyBible, isAnalyzing, analysisStatus, onAnalyze, onViewDetails }: StoryBibleCardProps) {
    return (
        <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-background to-background shadow-sm">
            <CardContent className="p-4">
                <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-lg bg-violet-500/20 text-violet-400">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="font-semibold text-foreground">系列圣经</h4>
                            <p className="text-xs text-muted-foreground">AI 深度分析：世界观、主题与叙事规则</p>
                        </div>
                    </div>
                    {storyBible && (
                        <Badge variant="secondary" className="bg-violet-500/10 text-violet-300 border-violet-500/20">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            已生成
                        </Badge>
                    )}
                </div>

                {storyBible ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-violet-500/20 hover:bg-violet-500/10 hover:text-violet-300 transition-colors"
                        onClick={onViewDetails}
                    >
                        <BookOpen className="w-4 h-4 mr-2" />
                        已生成 (请在“大纲”页查看详情)
                    </Button>
                ) : (
                    <Button
                        size="sm"
                        className="w-full bg-violet-600 hover:bg-violet-700 text-white shadow-lg shadow-violet-500/20 transition-all"
                        onClick={onAnalyze}
                        disabled={isAnalyzing}
                    >
                        {isAnalyzing ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                {analysisStatus || "正在研读中..."}
                            </>
                        ) : (
                            <>
                                <Brain className="w-4 h-4 mr-2" />
                                生成系列圣经
                            </>
                        )}
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}
