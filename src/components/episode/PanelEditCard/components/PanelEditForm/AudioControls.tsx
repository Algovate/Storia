import { Badge } from "@/components/ui";
import { Music, MessageCircle } from "lucide-react";
import { BGM_LIBRARY, SFX_LIBRARY } from "@/lib/audio/bgm/library";
import { AudioTimelineEditor } from "@/components/episode/audio/AudioTimelineEditor";
import type { Panel, SoundDesignSpec } from "@/types/episode";

interface AudioControlsProps {
    currentSpec: SoundDesignSpec;
    onSpecChange: (specJson: string) => void;
    onAIPlan?: () => Promise<void>;
    panel: Panel; // Needed for AudioTimelineEditor
}

export function AudioControls({
    currentSpec,
    onSpecChange,
    onAIPlan,
    panel,
}: AudioControlsProps) {
    return (
        <div className="pt-2 border-t border-border">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                <Music className="h-3 w-3" />
                Audio Design
            </label>

            {/* BGM Selector */}
            <div className="mb-2">
                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">Background Music</span>
                <select
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    value={(() => {
                        if (currentSpec.bgm?.action === 'start') return currentSpec.bgm.trackId || "";
                        if (currentSpec.bgm?.action === 'stop') return "STOP";
                        return ""; // Continue (default)
                    })()}
                    onChange={(e) => {
                        const spec: SoundDesignSpec = { ...currentSpec };
                        const val = e.target.value;

                        if (val === "") {
                            delete spec.bgm; // Default to continue/none
                        } else if (val === "STOP") {
                            spec.bgm = { action: 'stop', mood: '' };
                        } else {
                            const track = BGM_LIBRARY.find(t => t.id === val);
                            spec.bgm = { action: 'start', trackId: val, volume: 0.3, mood: track?.mood || 'calm' };
                        }
                        onSpecChange(JSON.stringify(spec));
                    }}
                >
                    <option value="">Continue Previous</option>
                    <option value="STOP">Stop Music</option>
                    <optgroup label="Select Track">
                        {BGM_LIBRARY.map(bgm => (
                            <option key={bgm.id} value={bgm.id}>{bgm.name} ({bgm.mood})</option>
                        ))}
                    </optgroup>
                </select>
            </div>

            {/* SFX Selector (Simple Toggle for MVP) */}
            <div>
                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">Sound Effects</span>
                <div className="flex flex-wrap gap-1.5">
                    {SFX_LIBRARY.map(sfx => {
                        const isSelected = currentSpec.soundEffects?.some(s => s.trackId === sfx.id);

                        return (
                            <Badge
                                key={sfx.id}
                                variant={isSelected ? "default" : "outline"}
                                className="cursor-pointer hover:bg-primary/20"
                                onClick={() => {
                                    const spec: SoundDesignSpec = {
                                        ...currentSpec,
                                        soundEffects: [...(currentSpec.soundEffects || [])]
                                    };

                                    if (isSelected) {
                                        spec.soundEffects = spec.soundEffects?.filter(s => s.trackId !== sfx.id);
                                    } else {
                                        if (!spec.soundEffects) spec.soundEffects = [];
                                        spec.soundEffects.push({
                                            type: sfx.category || 'ambient',
                                            trackId: sfx.id,
                                            triggerTime: 0, // Default to start
                                            volume: 0.8
                                        });
                                    }
                                    onSpecChange(JSON.stringify(spec));
                                }}
                            >
                                {sfx.name}
                            </Badge>
                        );
                    })}
                </div>
            </div>

            {/* Audio V2: Timeline Editor */}
            <div className="mt-4 pt-2 border-t border-border/50">
                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-2 block flex items-center gap-1">
                    <MessageCircle className="w-3 h-3" />
                    Speech Timeline (V2)
                </span>
                <div className="rounded-md overflow-hidden border border-border">
                    <AudioTimelineEditor
                        panel={panel as any}
                        spec={currentSpec}
                        onUpdate={(newSpec) => {
                            onSpecChange(JSON.stringify(newSpec));
                        }}
                        onAIPlan={onAIPlan}
                    />
                </div>
            </div>
        </div>
    );
}
