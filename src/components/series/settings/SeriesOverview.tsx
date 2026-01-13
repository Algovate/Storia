import { BookOpen, Users, MapPin } from "lucide-react";
import type { Series, SeriesCharacter, SeriesLocation } from "@/types/episode";
import type { SeriesFormState } from "@/types/series";

interface SeriesOverviewProps {
    series: Series | null;
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    characters: SeriesCharacter[];
    locations: SeriesLocation[];
}

export function SeriesOverview({ series, formState, updateField, characters, locations }: SeriesOverviewProps) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">系列概览</h3>
                <p className="text-sm text-muted-foreground">系列的基础信息与统计数据</p>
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

            <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <BookOpen className="h-6 w-6 text-primary mb-2" />
                    <span className="text-2xl font-bold">{series?._count?.episodes || series?.episodes?.length || 0}</span>
                    <span className="text-xs text-muted-foreground mt-1">关联剧集</span>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <Users className="h-6 w-6 text-blue-500 mb-2" />
                    <span className="text-2xl font-bold">{characters.length}</span>
                    <span className="text-xs text-muted-foreground mt-1">系列角色</span>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <MapPin className="h-6 w-6 text-green-500 mb-2" />
                    <span className="text-2xl font-bold">{locations.length}</span>
                    <span className="text-xs text-muted-foreground mt-1">系列地点</span>
                </div>
            </div>
        </div>
    );
}
