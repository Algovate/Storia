import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Users, MapPin, Edit, ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { SeriesCharacter } from "@/types/project";

interface AssetUsage {
    characterId?: string;
    characterName?: string;
    sceneId?: string;
    sceneName?: string;
    projectId: string;
    projectName: string;
    episodeNumber: number | null;
}

interface SeriesCharacterDetailData extends SeriesCharacter {
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesCharacterDetailProps {
    character: SeriesCharacterDetailData;
    onEdit: () => void;
    onBack: () => void;
}

export function SeriesCharacterDetail({ character, onEdit, onBack }: SeriesCharacterDetailProps) {
    const usages = character.usages || [];

    const metadataChips = [
        { label: "性别", value: character.gender },
        { label: "年龄段", value: character.ageRange },
        { label: "职业/身份", value: character.profession },
        { label: "剧情定位", value: character.storyRole },
        { label: "色彩/道具", value: character.colors },
    ].filter(chip => chip.value);

    return (
        <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-slate-950/60 via-background to-background">
            <div className="relative overflow-hidden border-b shrink-0">
                <div className="absolute inset-0 bg-gradient-to-r from-slate-900/70 via-background to-background" />
                {character.imageUrl && (
                    <div
                        className="absolute inset-y-0 right-[-12%] w-1/2 opacity-20 blur-3xl"
                        style={{ backgroundImage: `url(${character.imageUrl})`, backgroundSize: "cover" }}
                    />
                )}
                <div className="relative px-6 py-5 lg:px-8 lg:py-6 flex items-start justify-between gap-6">
                    <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-xl flex items-center justify-center border shadow-sm bg-blue-500/10 text-blue-500 border-blue-500/30">
                            <Users className="h-5 w-5" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <h3 className="text-xl lg:text-2xl font-bold tracking-tight">{character.name}</h3>
                                {character.storyRole && (
                                    <span className={cn(
                                        "px-2 py-1 rounded-full text-[11px] font-semibold",
                                        character.storyRole === "protagonist" ? "bg-amber-500/20 text-amber-200 border border-amber-500/40" :
                                            character.storyRole === "antagonist" ? "bg-red-500/20 text-red-200 border border-red-500/40" :
                                                "bg-blue-500/15 text-blue-100 border border-blue-500/30"
                                    )}>
                                        {character.storyRole}
                                    </span>
                                )}
                                <span className="text-[12px] text-muted-foreground">出现 {usages.length} 次</span>
                            </div>
                            <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
                                {character.description || "暂无描述，点击编辑完善设定，保证系列故事的一致性。"}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {character.gender && (
                                    <span className="px-3 py-1.5 rounded-full bg-white/5 text-white text-xs border border-white/15">
                                        {character.gender}
                                    </span>
                                )}
                                {character.ageRange && (
                                    <span className="px-3 py-1.5 rounded-full bg-white/5 text-white text-xs border border-white/15">
                                        {character.ageRange}
                                    </span>
                                )}
                                {character.profession && (
                                    <span className="px-3 py-1.5 rounded-full bg-blue-500/15 text-blue-100 text-xs border border-blue-400/30">
                                        {character.profession}
                                    </span>
                                )}
                                {character.colors && (
                                    <span className="px-3 py-1.5 rounded-full bg-purple-500/15 text-purple-100 text-xs border border-purple-400/30">
                                        {character.colors}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                        <Button variant="outline" size="sm" onClick={onBack} className="h-9 border-border/70">
                            返回
                        </Button>
                        <Button
                            size="sm"
                            onClick={onEdit}
                            className="h-9 shadow-sm"
                        >
                            <Edit className="h-3.5 w-3.5 mr-1.5" />
                            编辑
                        </Button>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 lg:p-8">
                <div className="grid grid-cols-12 gap-8 max-w-7xl mx-auto">
                    <div className="col-span-12 lg:col-span-7 space-y-6">
                        <Card className="bg-card/70 border-border/60 shadow-sm">
                            <CardContent className="p-5 space-y-3">
                                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                                    人物小传
                                    <span className="h-px w-10 bg-border" />
                                </div>
                                <div className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line bg-muted/50 border border-border/50 rounded-xl p-4">
                                    {character.description || "暂未补充描述。添加一句话，帮助团队理解系列基线。"}
                                </div>
                            </CardContent>
                        </Card>

                        {metadataChips.length > 0 && (
                            <Card className="bg-card/70 border-border/60 shadow-sm">
                                <CardContent className="p-4 space-y-3">
                                    <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                        关键信息
                                        <span className="h-px flex-1 bg-border" />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {metadataChips.map((chip, idx) => (
                                            <span
                                                key={`${chip.label}-${idx}`}
                                                className="px-3 py-1.5 rounded-full bg-muted text-xs text-foreground border border-border/70"
                                            >
                                                <span className="text-muted-foreground mr-1">{chip.label}</span>
                                                {chip.value}
                                            </span>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <InfoTile title="外貌特征" content={character.appearance} />
                            <InfoTile title="服饰/色彩" content={character.clothing || character.colors} />
                            <InfoTile title="性格标签" content={character.personality} />
                            <div className="md:col-span-2">
                                <InfoTile title="背景故事" content={character.background} />
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-5 space-y-6">
                        <Card className="overflow-hidden border-border/70 shadow-md">
                            <CardContent className="p-0">
                                <div className="relative aspect-[3/4] w-full bg-muted">
                                    {character.imageUrl ? (
                                        <img
                                            src={character.imageUrl}
                                            alt={character.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground bg-muted/50">
                                            <Users className="h-16 w-16 mb-2 opacity-20" />
                                            <span className="text-sm opacity-50">暂无参考图</span>
                                        </div>
                                    )}
                                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent">
                                        <div className="text-xs text-white/70">系列基准参考图</div>
                                        <div className="text-sm font-semibold text-white">{character.name}</div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-border/60 bg-card/70 shadow-sm">
                            <CardContent className="p-4 space-y-3">
                                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                    关键信息
                                    <span className="h-px flex-1 bg-border" />
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                    {character.gender && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">性别</div>
                                            <div className="font-medium text-foreground">{character.gender}</div>
                                        </div>
                                    )}
                                    {character.ageRange && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">年龄段</div>
                                            <div className="font-medium text-foreground">{character.ageRange}</div>
                                        </div>
                                    )}
                                    {character.profession && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">职业</div>
                                            <div className="font-medium text-foreground">{character.profession}</div>
                                        </div>
                                    )}
                                    {character.storyRole && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">定位</div>
                                            <div className="font-medium text-foreground">{character.storyRole}</div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-border/60 bg-card/70 shadow-sm">
                            <CardContent className="p-4 space-y-3">
                                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                    出场记录
                                    <span className="h-px flex-1 bg-border" />
                                    <Badge variant="secondary" className="h-5 px-2 text-[11px]">{usages.length}</Badge>
                                </div>
                                {usages.length === 0 ? (
                                    <div className="text-center py-6 text-sm text-muted-foreground">
                                        暂无关联剧集
                                    </div>
                                ) : (
                                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                                        {usages.map((usage, idx) => (
                                            <Link
                                                key={idx}
                                                href={`/projects/${usage.projectId}/story`}
                                                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/60 transition-colors"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary text-[11px] font-semibold flex items-center justify-center">
                                                        E{usage.episodeNumber || "1"}
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-medium leading-tight">{usage.projectName}</span>
                                                    </div>
                                                </div>
                                                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}

function InfoTile({ title, content }: { title: string; content?: string | null }) {
    return (
        <div className="rounded-lg border border-border/60 bg-gradient-to-br from-muted/70 to-muted/40 p-3 min-h-[70px]">
            <div className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground mb-1.5">{title}</div>
            <div className="text-sm text-foreground/85 leading-relaxed">
                {content || <span className="text-muted-foreground">未填写</span>}
            </div>
        </div>
    );
}
