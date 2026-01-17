import { useState, useEffect } from "react";
import { Badge, Button, Card, CardContent, useToast } from "@/components/ui";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Users, MapPin, Package, Loader2, X, Film, ArrowRight, Edit } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { SeriesCharacterEditForm } from "@/components/series/settings/SeriesCharacterEditForm";
import { SeriesLocationEditForm } from "@/components/series/settings/SeriesLocationEditForm";
import { SeriesItemEditForm } from "@/components/series/settings/SeriesItemEditForm";
import type { SeriesCharacter, SeriesLocation, SeriesItem, AssetUsage } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { getItemCategoryLabel } from "@/lib/infra/utils/itemCategories";

// AssetUsage is imported from @/types/episode

interface SeriesCharacterDetail {
    id: string;
    name: string;
    seriesId: string;
    description?: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality?: string | null;
    gender?: string | null;
    ageRange?: string | null;
    profession?: string | null;
    storyRole?: string | null;
    background?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesLocationDetail {
    id: string;
    name: string;
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    usages: AssetUsage[];
    usageCount: number;
}

interface SeriesItemDetail {
    id: string;
    name: string;
    description?: string | null;
    category?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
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

interface SeriesAssetDetailModalProps {
    seriesId: string;
    assetType: "character" | "location" | "item";
    assetId: string | null;
    onClose: () => void;
}

export function SeriesAssetDetailModal({
    seriesId,
    assetType,
    assetId,
    onClose,
}: SeriesAssetDetailModalProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [character, setCharacter] = useState<SeriesCharacterDetail | null>(null);
    const [location, setLocation] = useState<SeriesLocationDetail | null>(null);
    const [item, setItem] = useState<SeriesItemDetail | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (!assetId) {
            setIsEditing(false);
            return;
        };

        async function fetchDetail() {
            setIsLoading(true);
            try {
                let endpoint = "";
                if (assetType === "character") {
                    endpoint = `/api/series/${seriesId}/characters/${assetId}`;
                } else if (assetType === "location") {
                    endpoint = `/api/series/${seriesId}/locations/${assetId}`;
                } else if (assetType === "item") {
                    endpoint = `/api/series/${seriesId}/items/${assetId}`;
                }
                const res = await fetch(endpoint);
                if (!res.ok) throw new Error("Failed to fetch");
                const data = await res.json();
                if (assetType === "character") {
                    setCharacter(data);
                    setLocation(null);
                    setItem(null);
                } else if (assetType === "location") {
                    setLocation(data);
                    setCharacter(null);
                    setItem(null);
                } else if (assetType === "item") {
                    setItem(data);
                    setCharacter(null);
                    setLocation(null);
                }
            } catch (error) {
                toast.error("加载资产详情失败");
                onClose();
            } finally {
                setIsLoading(false);
            }
        }

        fetchDetail();
    }, [assetId, assetType, seriesId, toast, onClose]);

    const handleSaveCharacter = async (data: Partial<SeriesCharacter>) => {
        if (!character) return;
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters/${character.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update character");

            const updated = await res.json();
            setCharacter(prev => prev ? { ...prev, ...updated } : null);
            setIsEditing(false);
            toast.success("角色信息已更新");
        } catch (error) {
            toast.error("更新失败");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveLocation = async (data: Partial<SeriesLocation>) => {
        if (!location) return;
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations/${location.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update location");

            const updated = await res.json();
            setLocation(prev => prev ? { ...prev, ...updated } : null);
            setIsEditing(false);
            toast.success("场景信息已更新");
        } catch (error) {
            toast.error("更新失败");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveItem = async (data: Partial<SeriesItem>) => {
        if (!item) return;
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items/${item.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update item");

            const updated = await res.json();
            setItem(prev => prev ? { ...prev, ...updated } : null);
            setIsEditing(false);
            toast.success("物品信息已更新");
        } catch (error) {
            toast.error("更新失败");
        } finally {
            setIsSaving(false);
        }
    };

    const asset = character || location || item;
    // Handle usages: can be AssetUsage[] or { panels: [...], scenes: [...] }
    let usages: AssetUsage[] = [];
    if (asset?.usages) {
        if (Array.isArray(asset.usages)) {
            usages = asset.usages;
        } else if (item?.usages && 'panels' in item.usages) {
            usages = [
                ...(item.usages.panels || []).map((p: any) => ({
                    episodeId: p.episodeId,
                    episodeName: p.episodeName,
                    episodeNumber: p.episodeNumber,
                })),
                ...(item.usages.scenes || []).map((s: any) => ({
                    episodeId: s.episodeId,
                    episodeName: s.episodeName,
                    episodeNumber: s.episodeNumber,
                    sceneId: s.sceneId,
                    sceneName: s.sceneName,
                })),
            ];
        }
    }

    const characterForEdit = character ? {
        ...character,
    } as unknown as SeriesCharacter : null;

    // Use a location object compatible with the form
    const locationForEdit = location ? {
        ...location,
    } as unknown as SeriesLocation : null;

    const itemForEdit = item ? {
        ...item,
    } as unknown as SeriesItem : null;

    const metadataChips = assetType === "character" && character ? [
        { label: "性别", value: character.gender },
        { label: "年龄段", value: character.ageRange },
        { label: "职业/身份", value: character.profession },
        { label: "剧情定位", value: character.storyRole },
        { label: "色彩/道具", value: character.colors },
    ].filter(chip => chip.value) : assetType === "location" && location ? [
        { label: "类型", value: location.setting },
        { label: "氛围", value: location.mood },
    ].filter(chip => chip.value) : assetType === "item" && item ? [
        { label: "类别", value: item.category ? getItemCategoryLabel(item.category) : null },
    ].filter(chip => chip.value) : [];

    const InfoTile = ({ title, content }: { title: string; content?: string | null }) => (
        <div className="rounded-lg border border-border/60 bg-gradient-to-br from-muted/70 to-muted/40 p-3 min-h-[70px]">
            <div className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground mb-1.5">{title}</div>
            <div className="text-sm text-foreground/85 leading-relaxed">
                {content || <span className="text-muted-foreground">未填写</span>}
            </div>
        </div>
    );

    return (
        <Dialog
            open={!!assetId}
            onOpenChange={(open) => !open && onClose()}
            className="max-w-screen-2xl w-[95vw] h-[90vh] bg-background/95 backdrop-blur-xl border-border/50 shadow-2xl overflow-hidden focus:outline-none p-0 flex flex-col"
        >
            <DialogContent className="p-0 h-full flex flex-col max-w-6xl w-[95vw] overflow-hidden">
                {isLoading ? (
                    <div className="flex-1 flex items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : isEditing ? (
                    <div className="h-[750px] max-h-[85vh] flex flex-col">
                        {assetType === "character" && characterForEdit ? (
                            <SeriesCharacterEditForm
                                character={characterForEdit}
                                onSave={handleSaveCharacter}
                                onCancel={() => setIsEditing(false)}
                                isSaving={isSaving}
                            />
                        ) : assetType === "location" && locationForEdit ? (
                            <SeriesLocationEditForm
                                location={locationForEdit}
                                seriesId={seriesId}
                                onSave={handleSaveLocation}
                                onCancel={() => setIsEditing(false)}
                                isSaving={isSaving}
                            />
                        ) : assetType === "item" && itemForEdit ? (
                            <SeriesItemEditForm
                                item={itemForEdit}
                                seriesId={seriesId}
                                onSave={handleSaveItem}
                                onCancel={() => setIsEditing(false)}
                                isSaving={isSaving}
                            />
                        ) : null}
                    </div>
                ) : asset ? (
                    <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-slate-950/60 via-background to-background">
                        <div className="relative overflow-hidden border-b">
                            <div className="absolute inset-0 bg-gradient-to-r from-slate-900/70 via-background to-background" />
                            {asset.imageUrl && (
                                <div
                                    className="absolute inset-y-0 right-[-12%] w-1/2 opacity-20 blur-3xl"
                                    style={{ backgroundImage: `url(${asset.imageUrl})`, backgroundSize: "cover" }}
                                />
                            )}
                            <div className="relative px-6 py-5 lg:px-8 lg:py-6 flex items-start justify-between gap-6">
                                <div className="flex items-start gap-4">
                                    <div className={cn(
                                        "h-12 w-12 rounded-xl flex items-center justify-center border shadow-sm",
                                        assetType === "character"
                                            ? "bg-blue-500/10 text-blue-500 border-blue-500/30"
                                            : assetType === "location"
                                                ? "bg-amber-500/10 text-amber-600 border-amber-500/30"
                                                : "bg-purple-500/10 text-purple-600 border-purple-500/30"
                                    )}>
                                        {assetType === "character" ? <Users className="h-5 w-5" /> : assetType === "location" ? <MapPin className="h-5 w-5" /> : <Package className="h-5 w-5" />}
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <h3 className="text-xl lg:text-2xl font-bold tracking-tight">{asset.name}</h3>
                                            {assetType === "character" && character?.storyRole && (
                                                <span className={cn(
                                                    "px-2 py-1 rounded-full text-[11px] font-semibold",
                                                    character.storyRole === "protagonist" ? "bg-amber-500/20 text-amber-200 border border-amber-500/40" :
                                                        character.storyRole === "antagonist" ? "bg-red-500/20 text-red-200 border border-red-500/40" :
                                                            "bg-blue-500/15 text-blue-100 border border-blue-500/30"
                                                )}>
                                                    {character.storyRole}
                                                </span>
                                            )}
                                            {assetType === "item" && item?.category && (
                                                <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-purple-500/20 text-purple-200 border border-purple-500/40">
                                                    {getItemCategoryLabel(item.category)}
                                                </span>
                                            )}
                                            {assetType === "location" && location?.setting && (
                                                <span className="px-2 py-1 rounded-full text-[11px] font-semibold bg-orange-500/15 text-orange-100 border border-orange-500/30">
                                                    {location.setting}
                                                </span>
                                            )}
                                            <span className="text-[12px] text-muted-foreground">出现 {usages.length} 次</span>
                                        </div>
                                        <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
                                            {asset.description || "暂无描述，点击编辑完善设定，保证系列故事的一致性。"}
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {assetType === "character" && (
                                                <>
                                                    {character?.gender && (
                                                        <span className="px-3 py-1.5 rounded-full bg-white/5 text-white text-xs border border-white/15">
                                                            {character.gender}
                                                        </span>
                                                    )}
                                                    {character?.ageRange && (
                                                        <span className="px-3 py-1.5 rounded-full bg-white/5 text-white text-xs border border-white/15">
                                                            {character.ageRange}
                                                        </span>
                                                    )}
                                                    {character?.profession && (
                                                        <span className="px-3 py-1.5 rounded-full bg-blue-500/15 text-blue-100 text-xs border border-blue-400/30">
                                                            {character.profession}
                                                        </span>
                                                    )}
                                                    {character?.colors && (
                                                        <span className="px-3 py-1.5 rounded-full bg-purple-500/15 text-purple-100 text-xs border border-purple-400/30">
                                                            {character.colors}
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                            {assetType === "location" && (
                                                <>
                                                    {location?.mood && (
                                                        <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-100 text-xs border border-indigo-500/20">
                                                            氛围：{location.mood}
                                                        </span>
                                                    )}
                                                    {location?.setting && (
                                                        <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-100 text-xs border border-orange-500/20">
                                                            类型：{location.setting}
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                    <Button variant="outline" size="icon" onClick={onClose} className="h-9 w-9 border-border/70">
                                        <X className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={() => setIsEditing(true)}
                                        className="h-9 shadow-sm"
                                    >
                                        <Edit className="h-3.5 w-3.5 mr-1.5" />
                                        编辑
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
                            <div className="grid grid-cols-12 gap-8">
                                <div className="col-span-12 lg:col-span-7 space-y-6">
                                    <Card className="bg-card/70 border-border/60 shadow-sm">
                                        <CardContent className="p-5 space-y-3">
                                            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                                                {assetType === "character" ? "人物小传" : assetType === "location" ? "视觉描述" : "物品描述"}
                                                <span className="h-px w-10 bg-border" />
                                            </div>
                                            <div className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line bg-muted/50 border border-border/50 rounded-xl p-4">
                                                {asset.description || "暂未补充描述。添加一句话，帮助团队理解系列基线。"}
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

                                    {assetType === "character" && character && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <InfoTile title="外貌特征" content={character.appearance} />
                                            <InfoTile title="服饰/色彩" content={character.clothing || character.colors} />
                                            <InfoTile title="性格标签" content={character.personality} />
                                            <div className="md:col-span-2">
                                                <InfoTile title="背景故事" content={character.background} />
                                            </div>
                                        </div>
                                    )}

                                    {assetType === "location" && location && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <InfoTile title="类型" content={location.setting} />
                                                <InfoTile title="氛围" content={location.mood} />
                                            </div>
                                            <InfoTile title="构图/细节" content={location.description} />
                                        </div>
                                    )}
                                </div>

                                <div className="col-span-12 lg:col-span-5 space-y-6">
                                    <Card className="overflow-hidden border-border/70 shadow-md">
                                        <CardContent className="p-0">
                                            <div className="relative aspect-[3/4] w-full bg-muted">
                                                {asset.imageUrl ? (
                                                    <Image
                                                        src={asset.imageUrl}
                                                        alt={asset.name}
                                                        fill
                                                        sizes="(max-width: 1024px) 100vw, 40vw"
                                                        className="object-cover"
                                                        unoptimized
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground bg-muted/50">
                                                        {assetType === "character" ? <Users className="h-16 w-16 mb-2 opacity-20" /> : assetType === "location" ? <MapPin className="h-16 w-16 mb-2 opacity-20" /> : <Package className="h-16 w-16 mb-2 opacity-20" />}
                                                        <span className="text-sm opacity-50">暂无参考图</span>
                                                    </div>
                                                )}
                                                <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent">
                                                    <div className="text-xs text-white/70">系列基准参考图</div>
                                                    <div className="text-sm font-semibold text-white">{asset.name}</div>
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
                                                {assetType === "character" && character && (
                                                    <>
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
                                                    </>
                                                )}
                                                {assetType === "item" && item && (
                                                    <div className="space-y-2">
                                                        <div className="text-xs text-muted-foreground">物品描述</div>
                                                        <div className="text-sm text-foreground/90 leading-relaxed">
                                                            {item.description || "暂无描述"}
                                                        </div>
                                                    </div>
                                                )}
                                                {assetType === "location" && location && (
                                                    <>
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
                                                    </>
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
                                                            href={`/episodes/${usage.episodeId}/story`}
                                                            className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/60 transition-colors"
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary text-[11px] font-semibold flex items-center justify-center">
                                                                    E{usage.episodeNumber || "1"}
                                                                </div>
                                                                <div className="flex flex-col">
                                                                    <span className="text-sm font-medium leading-tight">{usage.episodeName}</span>
                                                                    {(usage.characterName || usage.sceneName) && (
                                                                        <span className="text-[11px] text-muted-foreground">
                                                                            {usage.characterName || usage.sceneName}
                                                                        </span>
                                                                    )}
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
                ) : null}
            </DialogContent>
        </Dialog >
    );
}
