import { Badge, Card, CardContent } from "@/components/ui";
import { Package, Sword, Wrench, Sparkles, Hammer, Heart } from "lucide-react";
import Image from "next/image";
import type { SeriesItem, AssetUsage } from "@/types/episode";
import { SeriesAssetHeader, SeriesAssetUsageCard } from "@/components/series/SharedComponents";
import { cn } from "@/lib/infra/utils";

interface SeriesItemDetailData extends SeriesItem {
    usages?: {
        panels: Array<{
            panelId: string;
            panelOrder: number;
            episodeId: string;
            episodeName: string;
            episodeNumber: number | null;
        }>;
        scenes: Array<{
            sceneId: string;
            sceneName: string;
            episodeId: string;
            episodeName: string;
            episodeNumber: number | null;
        }>;
    };
    usageCount: number;
}

interface SeriesItemDetailProps {
    item: SeriesItemDetailData;
    onEdit: () => void;
    onBack: () => void;
}

const CATEGORY_OPTIONS = [
    { value: "weapon", label: "武器", icon: Sword, desc: "Weapon" },
    { value: "prop", label: "道具", icon: Package, desc: "Prop" },
    { value: "decoration", label: "装饰", icon: Sparkles, desc: "Decoration" },
    { value: "tool", label: "工具", icon: Wrench, desc: "Tool" },
    { value: "creature", label: "生物", icon: Heart, desc: "Creature" },
    { value: "other", label: "其他", icon: Hammer, desc: "Other" },
];

export function SeriesItemDetail({ item, onEdit, onBack }: SeriesItemDetailProps) {
    const usages = item.usages || { panels: [], scenes: [] };
    const allUsages: AssetUsage[] = [
        ...usages.panels.map(p => ({
            episodeId: p.episodeId,
            episodeName: p.episodeName,
            episodeNumber: p.episodeNumber,
            sceneId: undefined,
            sceneName: undefined,
        })),
        ...usages.scenes.map(s => ({
            episodeId: s.episodeId,
            episodeName: s.episodeName,
            episodeNumber: s.episodeNumber,
            sceneId: s.sceneId,
            sceneName: s.sceneName,
        })),
    ];

    const categoryValue = item.category || "other";

    return (
        <div className="flex flex-col h-full overflow-hidden bg-background">
            <SeriesAssetHeader
                name={item.name}
                imageUrl={item.imageUrl}
                icon={<Package className="h-5 w-5 text-blue-500" />}
                description={item.description}
                usageCount={allUsages.length}
                onEdit={onEdit}
                onBack={onBack}
                showDescription={false}
                useGradient={false}
                tags={
                    <div className="flex gap-2">
                        {item.category && (
                            <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                {item.category}
                            </span>
                        )}
                    </div>
                }
            />

            <div className="flex-1 overflow-y-auto p-6 lg:p-8">
                <div className="grid grid-cols-12 gap-6 max-w-7xl mx-auto">
                    <div className="col-span-12 lg:col-span-7 space-y-6">
                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-5 space-y-4">
                                <div className="space-y-2">
                                    <div className="text-sm font-medium flex items-center gap-1.5">
                                        物品名称 <span className="text-destructive">*</span>
                                    </div>
                                    <div className="h-11 rounded-lg border border-input/50 bg-muted/20 px-4 flex items-center text-base">
                                        {item.name}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="text-sm font-medium">物品描述</div>
                                        <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                    </div>
                                    <div className="min-h-[90px] rounded-xl border border-input/50 bg-muted/20 px-4 py-3 text-sm text-foreground/90 whitespace-pre-line">
                                        {item.description || "暂未补充描述。填写物品的外观、用途等说明。"}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="text-sm font-medium">物品类别 (Category)</div>
                                    <Badge variant="secondary" className="h-6 px-2 text-[11px]">可选</Badge>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {CATEGORY_OPTIONS.map((opt) => {
                                        const Icon = opt.icon;
                                        const isSelected = categoryValue === opt.value;
                                        return (
                                            <div
                                                key={opt.value}
                                                className={cn(
                                                    "flex items-start gap-3 p-3 rounded-xl border text-left",
                                                    isSelected
                                                        ? "shadow-md ring-2 ring-blue-500/20 border-blue-300 bg-blue-50/70 text-blue-800"
                                                        : "border-border/60 text-muted-foreground"
                                                )}
                                            >
                                                <Icon className={cn("h-6 w-6", isSelected ? "text-blue-500" : "opacity-70")} />
                                                <div className="leading-tight">
                                                    <div className="text-xs font-semibold">{opt.label}</div>
                                                    <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="col-span-12 lg:col-span-5 space-y-5 lg:sticky lg:top-6 self-start">
                        <Card className="border-border/70 bg-card/80 shadow-md">
                            <CardContent className="p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-sm font-medium">
                                        参考图 (Image)
                                    </span>
                                </div>

                                <div className="aspect-[3/4] w-full rounded-xl border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden relative group">
                                    {item.imageUrl ? (
                                        <>
                                            <Image
                                                src={item.imageUrl}
                                                alt={item.name}
                                                fill
                                                className="object-cover transition-opacity duration-300"
                                                unoptimized
                                                sizes="(max-width: 1024px) 100vw, 40vw"
                                            />
                                            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                                                <p className="text-white text-xs truncate opacity-80">{item.name}</p>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                            <Package className="h-12 w-12 opacity-50" />
                                            <span className="text-xs font-medium">暂无参考图</span>
                                        </div>
                                    )}
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-tight">
                                    上传物品的参考图片，有助于保持视觉一致性。
                                </p>
                            </CardContent>
                        </Card>

                        <SeriesAssetUsageCard usages={allUsages} />
                    </div>
                </div>
            </div>
        </div>
    );
}
