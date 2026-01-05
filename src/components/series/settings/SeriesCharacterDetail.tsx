import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Users, Edit, ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { SeriesCharacter, AssetUsage } from "@/types/project";
import { InfoTile, SeriesAssetHeader, SeriesAssetUsageCard, SeriesKeyInfoCard } from "@/components/series/SharedComponents";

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
    ];

    return (
        <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-slate-950/60 via-background to-background">
            <SeriesAssetHeader
                name={character.name}
                imageUrl={character.imageUrl}
                icon={<Users className="h-5 w-5 text-blue-500" />}
                description={character.description}
                usageCount={usages.length}
                onEdit={onEdit}
                onBack={onBack}
                tags={
                    <div className="flex flex-wrap gap-2">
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
                }
            />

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

                        <SeriesKeyInfoCard items={metadataChips} />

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
                                        <Image
                                            src={character.imageUrl}
                                            alt={character.name}
                                            fill
                                            className="object-cover"
                                            unoptimized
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

                        <SeriesAssetUsageCard usages={usages} />
                    </div>
                </div>
            </div>
        </div>
    );
}
