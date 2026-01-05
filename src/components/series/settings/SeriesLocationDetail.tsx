import { Button, Card, CardContent, Badge } from "@/components/ui";
import { MapPin, Edit, ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import type { SeriesLocation, AssetUsage } from "@/types/project";
import { InfoTile, SeriesAssetHeader, SeriesAssetUsageCard, SeriesKeyInfoCard } from "@/components/series/SharedComponents";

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

    const metadataChips = [
        { label: "类型", value: location.setting },
        { label: "氛围", value: location.mood },
    ];

    return (
        <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-slate-950/60 via-background to-background">
            <SeriesAssetHeader
                name={location.name}
                imageUrl={location.imageUrl}
                icon={<MapPin className="h-5 w-5 text-amber-500" />}
                description={location.description}
                usageCount={usages.length}
                onEdit={onEdit}
                onBack={onBack}
                tags={
                    <div className="flex gap-2">
                        {location.setting && (
                            <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-orange-500/15 text-orange-100 border border-orange-500/30">
                                {location.setting}
                            </span>
                        )}
                        {location.mood && (
                            <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-100 border border-indigo-500/30">
                                {location.mood}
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
                                    视觉描述
                                    <span className="h-px w-10 bg-border" />
                                </div>
                                <div className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line bg-muted/50 border border-border/50 rounded-xl p-4">
                                    {location.description || "暂未补充描述。添加一句话，帮助团队理解系列基线。"}
                                </div>
                            </CardContent>
                        </Card>

                        <SeriesKeyInfoCard items={metadataChips} />

                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <InfoTile title="类型" content={location.setting} />
                                <InfoTile title="氛围" content={location.mood} />
                            </div>
                            <InfoTile title="构图/细节" content={location.description} />
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-5 space-y-6">
                        <Card className="overflow-hidden border-border/70 shadow-md">
                            <CardContent className="p-0">
                                <div className="relative aspect-[3/4] w-full bg-muted">
                                    {location.imageUrl ? (
                                        <Image
                                            src={location.imageUrl}
                                            alt={location.name}
                                            fill
                                            className="object-cover"
                                            unoptimized
                                        />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground bg-muted/50">
                                            <MapPin className="h-16 w-16 mb-2 opacity-20" />
                                            <span className="text-sm opacity-50">暂无参考图</span>
                                        </div>
                                    )}
                                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent">
                                        <div className="text-xs text-white/70">系列基准参考图</div>
                                        <div className="text-sm font-semibold text-white">{location.name}</div>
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
                                    {location.setting && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">场景类型</div>
                                            <div className="font-medium text-foreground">{location.setting}</div>
                                        </div>
                                    )}
                                    {location.mood && (
                                        <div className="p-2 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">氛围</div>
                                            <div className="font-medium text-foreground">{location.mood}</div>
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
