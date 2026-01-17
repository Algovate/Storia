import { Badge, Card, CardContent } from "@/components/ui";
import { MapPin, Home, Trees, Building2, Ticket, Tent, Globe, Zap, Box } from "lucide-react";
import Image from "next/image";
import type { SeriesLocation, AssetUsage } from "@/types/episode";
import { SeriesAssetHeader, SeriesAssetUsageCard } from "@/components/series/SharedComponents";
import { cn } from "@/lib/infra/utils";

interface SeriesLocationDetailData extends SeriesLocation {
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesLocationDetailProps {
    location: SeriesLocationDetailData;
    onEdit: () => void;
    onBack: () => void;
}

export function SeriesLocationDetail({ location, onEdit, onBack }: SeriesLocationDetailProps) {
    const usages = location.usages || [];

    const settingValue = location.setting || "other";
    const moodValue = location.mood || "peaceful";
    const SETTING_OPTIONS = [
        { value: "indoor", label: "室内", icon: Home, desc: "Indoor" },
        { value: "outdoor", label: "室外", icon: Trees, desc: "Outdoor" },
        { value: "urban", label: "城市", icon: Building2, desc: "Urban" },
        { value: "nature", label: "自然", icon: Tent, desc: "Nature" },
        { value: "fantasy", label: "奇幻", icon: Ticket, desc: "Fantasy" },
        { value: "scifi", label: "科幻", icon: Zap, desc: "Sci-Fi" },
        { value: "space", label: "太空", icon: Globe, desc: "Space" },
        { value: "other", label: "其他", icon: Box, desc: "Other" },
    ];
    const MOOD_OPTIONS = [
        { value: "bright", label: "明亮", color: "bg-amber-400" },
        { value: "dark", label: "黑暗", color: "bg-slate-700" },
        { value: "warm", label: "温暖", color: "bg-orange-500" },
        { value: "cold", label: "冷清", color: "bg-cyan-500" },
        { value: "mysterious", label: "神秘", color: "bg-purple-600" },
        { value: "tense", label: "紧张", color: "bg-red-600" },
        { value: "peaceful", label: "宁静", color: "bg-emerald-500" },
        { value: "chaotic", label: "混乱", color: "bg-pink-600" },
    ];

    return (
        <div className="flex flex-col h-full overflow-hidden bg-background">
            <SeriesAssetHeader
                name={location.name}
                imageUrl={location.imageUrl}
                icon={<MapPin className="h-5 w-5 text-amber-500" />}
                description={location.description}
                usageCount={usages.length}
                onEdit={onEdit}
                onBack={onBack}
                showDescription={false}
                useGradient={false}
                tags={
                    <div className="flex gap-2">
                        {location.setting && (
                            <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200">
                                {location.setting}
                            </span>
                        )}
                        {location.mood && (
                            <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {location.mood}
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
                                        地点名称 <span className="text-destructive">*</span>
                                    </div>
                                    <div className="h-11 rounded-lg border border-input/50 bg-muted/20 px-4 flex items-center text-base">
                                        {location.name}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="text-sm font-medium">一句话描述</div>
                                        <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                    </div>
                                    <div className="min-h-[90px] rounded-xl border border-input/50 bg-muted/20 px-4 py-3 text-sm text-foreground/90 whitespace-pre-line">
                                        {location.description || "暂未补充描述。填写地点一句话说明。"}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="text-sm font-medium">地点类型 (Setting)</div>
                                    <Badge variant="secondary" className="h-6 px-2 text-[11px]">桌面优先</Badge>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    {SETTING_OPTIONS.map((opt) => {
                                        const Icon = opt.icon;
                                        const isSelected = settingValue === opt.value;
                                        return (
                                            <div
                                                key={opt.value}
                                                className={cn(
                                                    "flex items-start gap-3 p-3 rounded-xl border text-left",
                                                    isSelected
                                                        ? "shadow-md ring-2 ring-orange-500/20 border-orange-300 bg-orange-50/70 text-orange-800"
                                                        : "border-border/60 text-muted-foreground"
                                                )}
                                            >
                                                <Icon className={cn("h-6 w-6", isSelected ? "text-orange-500" : "opacity-70")} />
                                                <div className="leading-tight">
                                                    <div className="text-xs font-semibold">{opt.label}</div>
                                                    <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="space-y-3 pt-1">
                                    <div className="text-sm font-medium">氛围基调 (Mood)</div>
                                    <div className="flex flex-wrap gap-2">
                                        {MOOD_OPTIONS.map((opt) => {
                                            const isSelected = moodValue === opt.value;
                                            return (
                                                <div
                                                    key={opt.value}
                                                    className={cn(
                                                        "flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium",
                                                        isSelected
                                                            ? "border-primary/50 bg-primary/5 text-primary ring-1 ring-primary/20"
                                                            : "border-transparent bg-muted text-muted-foreground"
                                                    )}
                                                >
                                                    <span className={cn("w-2 h-2 rounded-full", opt.color)} />
                                                    {opt.label}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/70 border-border/70 shadow-sm">
                            <CardContent className="p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="text-sm font-medium">视觉细节</div>
                                    <span className="text-[11px] text-muted-foreground">桌面补全要点</span>
                                </div>
                                <div className="min-h-[160px] rounded-xl border border-input/50 bg-muted/20 px-4 py-3 text-sm text-foreground/90 whitespace-pre-line">
                                    {location.description || "暂未补充视觉细节。建议补充构图、材质、光照与色彩。"}
                                </div>
                                <ul className="text-xs text-muted-foreground space-y-1.5">
                                    <li>• 标明可重复的锚点：窗台、海报、霓虹牌</li>
                                    <li>• 写清光照与时间：傍晚暖光 / 夜间霓虹</li>
                                    <li>• 色板提示：橙青对比、灰蓝低饱和</li>
                                </ul>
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
                                    {location.imageUrl ? (
                                        <>
                                            <Image
                                                src={location.imageUrl}
                                                alt={location.name}
                                                fill
                                                sizes="(max-width: 1024px) 100vw, 40vw"
                                                className="object-cover transition-opacity duration-300"
                                                unoptimized
                                            />
                                            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                                                <p className="text-white text-xs truncate opacity-80">{location.name}</p>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                            <MapPin className="h-12 w-12 opacity-50" />
                                            <span className="text-xs font-medium">暂无参考图</span>
                                        </div>
                                    )}
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-tight">
                                    桌面端建议用高清参考图，避免拉伸。可放透视/构图草图。
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="border-border/70 bg-card/60 shadow-sm">
                            <CardContent className="p-5 space-y-3">
                                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                    快速检查
                                    <span className="h-px flex-1 bg-border" />
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                    <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">地点类型</div>
                                        <div className="font-medium">{location.setting || "未选择"}</div>
                                    </div>
                                    <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">氛围</div>
                                        <div className="font-medium">{location.mood || "未选择"}</div>
                                    </div>
                                    <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">关键色彩</div>
                                        <div className="font-medium truncate">{location.description ? "已填写" : "未填写"}</div>
                                    </div>
                                    <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                        <div className="text-[11px] text-muted-foreground">参考图</div>
                                        <div className="font-medium">{location.imageUrl ? "已上传链接" : "未提供"}</div>
                                    </div>
                                </div>
                                <ul className="text-xs text-muted-foreground space-y-1.5">
                                    <li>• 优先写前景/中景/远景的可复用元素</li>
                                    <li>• 标记光源方向与时间，便于生成一致</li>
                                    <li>• 参考图保持同一比例，减少裁切误差</li>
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
