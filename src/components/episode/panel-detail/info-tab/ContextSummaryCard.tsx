import { Card, CardContent, Badge } from "@/components/ui";
import { MapPin, Users, Package, HelpCircle } from "lucide-react";
import type { Panel, Character, EpisodeItem, SeriesItem, Scene } from "@/types/episode";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface ContextSummaryCardProps {
    panel: Panel;
    // We try to extract context from panel.scene if available, 
    // or fall back to finding it in lists if only IDs are present (future proofing)
    characters?: Character[];
    episodeItems?: EpisodeItem[];
    seriesItems?: SeriesItem[];
}

export function ContextSummaryCard({
    panel,
    characters = [],
    episodeItems = [],
    seriesItems = []
}: ContextSummaryCardProps) {
    // 1. Resolve Location
    // The panel object in frontend often has nested Relations if included in query.
    const scene = panel.scene;

    // Logic to determine active location image/name
    // Priority: Scene Reference Image > Episode Location > Series Location > Scene Setting Text
    let locationName = scene?.setting || "未指定地点";
    let locationImage = scene?.referenceImage?.imageUrl;
    let locationSource = "Scene Setting";

    if (!locationImage && scene?.episodeLocation) {
        locationName = scene.episodeLocation.name;
        locationImage = scene.episodeLocation.imageUrl || undefined;
        locationSource = "Episode Location";
    } else if (!locationImage && scene?.seriesLocation) {
        locationName = scene.seriesLocation.name;
        locationImage = scene.seriesLocation.imageUrl || undefined;
        locationSource = "Series Location";
    }

    // 2. Resolve Characters
    // panel.charactersOnScreen is a JSON string or simple string of names
    // We match these names against the passed `characters` list to find avatars
    const charNames = parseStringArray(panel.charactersOnScreen);
    const matchedCharacters = charNames.map(name => {
        const match = characters.find(c => c.name === name);
        // Prioritize reference image: portrait > sheet > appearance
        const refImage = match?.referenceImages?.find(r => r.imageType === 'portrait')?.imageUrl
            || match?.referenceImages?.[0]?.imageUrl; // Fallback to any

        return {
            name,
            imageUrl: refImage,
            isMain: match?.isMain
        };
    });

    // 3. Resolve Item
    // Check panel.episodeItemId or panel.seriesItemId
    let activeItem: { name: string; imageUrl?: string; type: string } | null = null;

    if (panel.episodeItemId) {
        const item = episodeItems.find(i => i.id === panel.episodeItemId);
        if (item) {
            activeItem = { name: item.name, imageUrl: item.imageUrl || undefined, type: "Episode Item" };
        }
    } else if (panel.seriesItemId) {
        const item = seriesItems.find(i => i.id === panel.seriesItemId);
        if (item) {
            activeItem = { name: item.name, imageUrl: item.imageUrl || undefined, type: "Series Item" };
        }
    }

    return (
        <Card className="border shadow-sm bg-muted/10">
            <div className="p-3">
                <div className="flex items-center gap-1.5 mb-3">
                    <HelpCircle className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-medium text-foreground">当前上下文 (Context)</span>
                </div>

                <div className="space-y-3">
                    {/* Scene / Location Row */}
                    <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 shrink-0">
                            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                            {/* Scene Header */}
                            <div className="flex items-center gap-2 mb-1">
                                {scene && (
                                    <Badge variant="outline" className="text-[10px] h-4 px-1 border-muted-foreground/40 text-muted-foreground">
                                        Scene {scene.order}
                                    </Badge>
                                )}
                                <div className="text-xs font-medium text-foreground truncate" title={locationName}>
                                    {scene?.name ? `${scene.name} - ${locationName}` : locationName}
                                </div>
                            </div>

                            {/* Scene Details (Description & Mood) */}
                            {scene && (
                                <div className="mb-2 space-y-1">
                                    {scene.description && (
                                        <p className="text-[10px] text-muted-foreground line-clamp-2" title={scene.description}>
                                            <span className="font-medium text-foreground/80">剧情：</span>{scene.description}
                                        </p>
                                    )}
                                    {scene.mood && (
                                        <p className="text-[10px] text-muted-foreground line-clamp-1" title={scene.mood}>
                                            <span className="font-medium text-foreground/80">氛围：</span>{scene.mood}
                                        </p>
                                    )}
                                </div>
                            )}

                            {locationImage && (
                                <div className="relative w-full aspect-[16/9] rounded overflow-hidden border bg-muted">
                                    <Image
                                        src={locationImage}
                                        alt={locationName}
                                        fill
                                        className="object-cover"
                                        sizes="200px"
                                    />
                                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1.5 py-0.5">
                                        <span className="text-[10px] text-white/90 truncate block">{locationSource}</span>
                                    </div>
                                </div>
                            )}
                            {!locationImage && (
                                <p className="text-[10px] text-muted-foreground italic">无参考图</p>
                            )}
                        </div>
                    </div>

                    {/* Separator */}
                    {matchedCharacters.length > 0 && <div className="h-px bg-border/50" />}

                    {/* Characters Row */}
                    {matchedCharacters.length > 0 && (
                        <div className="flex items-start gap-2.5">
                            <div className="mt-1 shrink-0">
                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap gap-2">
                                    {matchedCharacters.map((char, idx) => (
                                        <div key={idx} className="flex flex-col items-center gap-1 max-w-[48px]">
                                            <div className={cn(
                                                "relative w-9 h-9 rounded-full overflow-hidden border bg-muted shrink-0",
                                                char.isMain ? "ring-1 ring-primary ring-offset-1" : ""
                                            )}>
                                                {char.imageUrl ? (
                                                    <Image
                                                        src={char.imageUrl}
                                                        alt={char.name}
                                                        fill
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-[10px] text-primary font-medium">
                                                        {char.name.slice(0, 1)}
                                                    </div>
                                                )}
                                            </div>
                                            <span className="text-[9px] text-muted-foreground truncate w-full text-center" title={char.name}>
                                                {char.name}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Item Row */}
                    {activeItem && (
                        <>
                            <div className="h-px bg-border/50" />
                            <div className="flex items-start gap-2.5">
                                <div className="mt-0.5 shrink-0">
                                    <Package className="h-3.5 w-3.5 text-muted-foreground" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs font-medium text-foreground mb-1">
                                        {activeItem.name}
                                    </div>
                                    {activeItem.imageUrl && (
                                        <div className="relative w-12 h-12 rounded border bg-muted overflow-hidden">
                                            <Image
                                                src={activeItem.imageUrl}
                                                alt={activeItem.name}
                                                fill
                                                className="object-cover"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </Card>
    );
}

// Helper (duplicated from TraceabilitySection, consider extracting to utils if used widely)
const parseStringArray = (raw?: string | null): string[] => {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch { }
    return raw.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
};
