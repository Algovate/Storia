import { Badge, Card, CardContent } from "@/components/ui";
import { Users, Star, Swords, UserCircle2 } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { SeriesCharacter, AssetUsage } from "@/types/episode";
import { InfoTile, SeriesAssetHeader, SeriesAssetUsageCard } from "@/components/series/SharedComponents";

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

    const roleMeta =
        character.storyRole === "protagonist"
            ? { label: "主角", desc: "Protagonist", color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-200", icon: Star }
            : character.storyRole === "antagonist"
                ? { label: "反派", desc: "Antagonist", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-200", icon: Swords }
                : character.storyRole === "supporting"
                    ? { label: "配角", desc: "Supporting", color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-200", icon: Users }
                    : character.storyRole === "other"
                        ? { label: "其他", desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200", icon: UserCircle2 }
                        : { label: character.storyRole || "其他", desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200", icon: UserCircle2 };
    const RoleIcon = roleMeta.icon;

    return (
        <div className="flex flex-col h-full overflow-hidden bg-background">
            <SeriesAssetHeader
                name={character.name}
                imageUrl={character.imageUrl}
                icon={<Users className="h-5 w-5 text-blue-500" />}
                description={character.description}
                usageCount={usages.length}
                onEdit={onEdit}
                onBack={onBack}
                showDescription={false}
                useGradient={false}
                tags={
                    <div className="flex flex-wrap gap-2">
                        {character.storyRole && (
                            <span className={cn(
                                "px-2 py-1 rounded-full text-[11px] font-semibold",
                                character.storyRole === "protagonist" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                                    character.storyRole === "antagonist" ? "bg-red-50 text-red-700 border border-red-200" :
                                        "bg-blue-50 text-blue-700 border border-blue-200"
                            )}>
                                {character.storyRole}
                            </span>
                        )}
                        {character.profession && (
                            <span className="px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 text-xs border border-blue-200">
                                {character.profession}
                            </span>
                        )}
                        {character.gender && (
                            <span className="px-3 py-1.5 rounded-full bg-slate-50 text-slate-700 text-xs border border-slate-200">
                                {character.gender}
                            </span>
                        )}
                        {character.ageRange && (
                            <span className="px-3 py-1.5 rounded-full bg-slate-50 text-slate-700 text-xs border border-slate-200">
                                {character.ageRange}
                            </span>
                        )}
                    </div>
                }
            />

            <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                <div className="grid grid-cols-12 gap-5 max-w-6xl mx-auto">
                    <div className="col-span-12 lg:col-span-7 space-y-5">
                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-4 space-y-3">
                                <div className="space-y-2">
                                    <div className="text-sm font-medium flex items-center gap-1.5">
                                        角色姓名 <span className="text-destructive">*</span>
                                    </div>
                                    <div className="h-10 rounded-lg border border-input/50 bg-muted/20 px-3.5 flex items-center text-base">
                                        {character.name}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="text-sm font-medium">一句话简介</div>
                                        <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                    </div>
                                    <div className="min-h-[56px] rounded-lg border border-input/50 bg-muted/20 px-3.5 py-2.5 text-sm text-foreground/90 whitespace-pre-line">
                                        {character.description || "暂未补充描述。添加一句话，帮助团队理解系列基线。"}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-4 space-y-3.5">
                                <div className="flex items-center justify-between">
                                    <div className="text-sm font-medium">剧情定位 (Story Role)</div>
                                    <Badge variant="secondary" className="h-6 px-2 text-[11px]">桌面视图</Badge>
                                </div>
                                <div className="rounded-xl border border-border/60 bg-muted/30 p-4 flex items-start gap-3">
                                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center border", roleMeta.bg, roleMeta.border, roleMeta.color)}>
                                        <RoleIcon className="h-5 w-5" />
                                    </div>
                                    <div className="leading-tight">
                                        <div className="text-sm font-semibold text-foreground">{roleMeta.label}</div>
                                        <div className="text-[11px] text-muted-foreground mt-0.5">{roleMeta.desc}</div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                                    <InfoTile title="性别" content={character.gender} />
                                    <InfoTile title="年龄段" content={character.ageRange} />
                                    <InfoTile title="职业/身份" content={character.profession} />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-4 space-y-3.5">
                                <div className="flex items-center justify-between">
                                    <div className="text-sm font-medium text-muted-foreground">视觉 & 性格</div>
                                    <span className="text-[11px] text-muted-foreground">写满以保证一致性</span>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <InfoTile title="外貌特征 (Appearance)" content={character.appearance} />
                                    <InfoTile title="服饰穿着 (Clothing)" content={character.clothing} />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <InfoTile title="性格特征 (Personality)" content={character.personality} />
                                    <InfoTile title="色彩 / 标志元素" content={character.colors} />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-4 space-y-3">
                                <div className="text-sm font-medium text-muted-foreground">背景故事 (Background)</div>
                                <div className="min-h-[96px] rounded-lg border border-input/50 bg-muted/20 px-3.5 py-2.5 text-sm text-foreground/90 whitespace-pre-line">
                                    {character.background || "暂未补充背景故事。"}
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-tight">
                                    桌面填写提示：用短句分段，突出设定钩子，便于后续剧本引用。
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="col-span-12 lg:col-span-5 space-y-4 lg:sticky lg:top-5 self-start">
                        <Card className="overflow-hidden border-border/70 shadow-md">
                            <CardContent className="p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-muted-foreground">形象参考图</span>
                                </div>
                                <div className="relative aspect-[3/4] w-full bg-muted">
                                    {character.imageUrl ? (
                                        <Image
                                            src={character.imageUrl}
                                            alt={character.name}
                                            fill
                                            sizes="(max-width: 1024px) 100vw, 40vw"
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

                        <Card className="border-border/70 bg-card/60 shadow-sm">
                            <CardContent className="p-4 space-y-3">
                                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                    快速检查
                                    <span className="h-px flex-1 bg-border" />
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                    <div className="p-2.5 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">定位</div>
                                        <div className="font-medium">{character.storyRole || "未选择"}</div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">职业</div>
                                        <div className="font-medium">{character.profession || "未填写"}</div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">年龄段</div>
                                        <div className="font-medium">{character.ageRange || "未填写"}</div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">色彩/道具</div>
                                        <div className="font-medium truncate">{character.colors || "未填写"}</div>
                                    </div>
                                </div>
                                <ul className="text-xs text-muted-foreground space-y-1.5">
                                    <li>• 外貌/服饰使用短句，方便批量查看</li>
                                    <li>• 性格写 3-5 个关键词，保持输出一致</li>
                                    <li>• 背景可放钩子：秘密、动机、限制</li>
                                </ul>
                            </CardContent>
                        </Card>

                        <SeriesAssetUsageCard usages={usages} />
                    </div>
                </div>
            </div>
        </div>
    );
}
