import { ActionTooltip } from "@/components/ui/ActionTooltip";
import { Badge, Button, Input } from "@/components/ui";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { cn } from "@/lib/infra/utils";
import { EpisodeLocation } from "@/types/episode";
import { AlertTriangle, ArrowUpRight, MapPin, Sparkles } from "lucide-react";
import Image from "next/image";

interface SceneLocationCardProps {
    isEditing: boolean;
    locationId: string | undefined | null;
    setting: string | undefined | null;
    mood: string | undefined | null;
    locations: EpisodeLocation[];
    onLocationChange: (id: string | null) => void;
    onSettingChange: (val: string) => void;
    onMoodChange: (val: string) => void;
    onInspectLocation?: (id: string) => void;
}

export function SceneLocationCard({
    isEditing,
    locationId,
    setting,
    mood,
    locations,
    onLocationChange,
    onSettingChange,
    onMoodChange,
    onInspectLocation
}: SceneLocationCardProps) {

    // Derived state
    const selectedLocation = locations.find(l => l.id === locationId);
    const hasLocation = !!selectedLocation;
    const hasLocationImage = !!selectedLocation?.imageUrl;
    const isLocationConfirmed = !!selectedLocation?.isConfirmed;

    // --- EDIT MODE ---
    if (isEditing) {
        return (
            <div className="p-1 space-y-2">
                {locations.length > 0 && (
                    <div className="px-1">
                        <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 ">地点设定</div>
                        <CompactSelect
                            label="关联地点"
                            value={locationId || ""}
                            onChange={(value) => onLocationChange(value || null)}
                            options={[
                                { value: "", label: "未指定地点" },
                                ...locations.map(loc => ({
                                    value: loc.id,
                                    label: loc.name
                                }))
                            ]}
                        />
                    </div>
                )}

                {/* Context Card (Edit Mode) */}
                {hasLocation ? (
                    <div className="flex items-center gap-3 p-2 bg-muted/20 rounded-lg border border-border/40">
                        <div className="relative h-10 w-10 shrink-0 rounded bg-muted overflow-hidden border border-border/20">
                            {selectedLocation.imageUrl ? (
                                <Image src={selectedLocation.imageUrl} alt={selectedLocation.name} fill className="object-cover" sizes="40px" />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/20"><MapPin className="h-4 w-4" /></div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-medium truncate text-foreground">{selectedLocation.name}</span>
                                <Badge variant="outline" className={cn("h-4 px-1 text-[9px]", isLocationConfirmed ? "border-green-500/30 text-green-600 bg-green-50/50" : "border-amber-500/30 text-amber-600 bg-amber-50/50")}>
                                    {isLocationConfirmed ? "Ready" : "未确认"}
                                </Badge>
                            </div>
                        </div>
                        {onInspectLocation && (
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => onInspectLocation(selectedLocation.id)}>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                ) : (
                    !locationId && (
                        <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground/60 italic border border-dashed border-border/40 rounded-lg">
                            <AlertTriangle className="h-3 w-3" />
                            <span>请选择一个地点...</span>
                        </div>
                    )
                )}

                {/* Mood/Setting Grid (Edit) */}
                <div className="grid grid-cols-2 gap-3 px-1 pt-1">
                    <div>
                        <label className="text-[9px] text-muted-foreground mb-1 block">场景细节</label>
                        <Input value={setting || ""} onChange={(e) => onSettingChange(e.target.value)} placeholder="例: 雨夜" className="h-7 text-xs bg-muted/20" />
                    </div>
                    <div>
                        <label className="text-[9px] text-muted-foreground mb-1 block">氛围</label>
                        <Input value={mood || ""} onChange={(e) => onMoodChange(e.target.value)} placeholder="例: 压抑" className="h-7 text-xs bg-muted/20" />
                    </div>
                </div>
            </div>
        );
    }

    // --- VIEW MODE ---

    // View Mode: Display Card Only (Always visible if info exists)
    if (!hasLocation && !setting && !mood) return null;

    return (
        <div className="mt-2 pt-3 border-t border-border/30">
            {hasLocation && (
                <div
                    className="group flex items-center gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors cursor-pointer border border-transparent hover:border-border/30"
                    onClick={() => onInspectLocation && selectedLocation && onInspectLocation(selectedLocation.id)}
                >
                    <div className="relative h-9 w-9 shrink-0 rounded bg-muted overflow-hidden border border-border/20 group-hover:border-primary/20 transition-colors">
                        {selectedLocation.imageUrl ? (
                            <Image src={selectedLocation.imageUrl} alt={selectedLocation.name} fill className="object-cover" sizes="40px" />
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/20"><MapPin className="h-3.5 w-3.5" /></div>
                        )}
                        {/* Status Dot */}
                        <div className={cn("absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-background translate-x-[1px] translate-y-[1px]",
                            isLocationConfirmed ? "bg-green-500" : hasLocationImage ? "bg-amber-500" : "bg-red-500")}
                        />
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">{selectedLocation.name}</span>
                            <ArrowUpRight className="h-3 w-3 text-muted-foreground/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                            {setting && <span className="text-[10px] text-muted-foreground">{setting}</span>}
                            {mood && (
                                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                    {setting && <span className="opacity-30">|</span>}
                                    <Sparkles className="h-2.5 w-2.5 opacity-60" />
                                    <span>{mood}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Fallback if no location but has setting/mood */}
            {!hasLocation && (setting || mood) && (
                <div className="flex items-center gap-3 px-2 py-1 text-xs text-muted-foreground">
                    {setting && <span>📍 {setting}</span>}
                    {mood && <span>✨ {mood}</span>}
                </div>
            )}
        </div>
    );
}
