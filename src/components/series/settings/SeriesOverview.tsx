import { BookOpen, Users, MapPin } from "lucide-react";
import type { Series, SeriesCharacter, SeriesLocation } from "@/types/project";

interface SeriesOverviewProps {
    series: Series | null;
    formState: {
        name: string;
        description: string;
    };
    updateField: (key: string, value: any) => void;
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

            <div className="p-6 rounded-xl border bg-card shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="space-y-2 lg:col-span-1">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">系列名称</label>
                    <input
                        type="text"
                        value={formState.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-input bg-background text-lg font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
                <div className="space-y-2 lg:col-span-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">系列描述</label>
                    <textarea
                        value={formState.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        className="w-full min-h-[100px] p-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                        placeholder="简要描述这个系列的世界观、故事背景..."
                    />
                </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <BookOpen className="h-6 w-6 text-primary mb-2" />
                    <span className="text-2xl font-bold">{(series as any)?._count?.projects || series?.projects?.length || 0}</span>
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
                    <span className="text-xs text-muted-foreground mt-1">系列场景</span>
                </div>
            </div>
        </div>
    );
}
