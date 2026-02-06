import { Badge } from "@/components/ui";
import { Music } from "lucide-react";
import { BGM_LIBRARY, SFX_LIBRARY } from "@/lib/audio/bgm/library";
import type { SoundDesignSpec } from "@/types/episode";
import {
    getBgmSelectValue,
    handleBgmChange,
    isSfxSelected,
    handleSfxToggle,
    serializeSoundSpec
} from "@/lib/audio/audioControlUtils";

interface AudioControlsProps {
    currentSpec: SoundDesignSpec;
    onSpecChange: (specJson: string) => void;
}

export function AudioControls({
    currentSpec,
    onSpecChange,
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
                    value={getBgmSelectValue(currentSpec)}
                    onChange={(e) => {
                        const newSpec = handleBgmChange(e.target.value, currentSpec);
                        onSpecChange(serializeSoundSpec(newSpec));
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

            {/* SFX Selector */}
            <div>
                <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">Sound Effects</span>
                <div className="flex flex-wrap gap-1.5">
                    {SFX_LIBRARY.map(sfx => {
                        const isSelected = isSfxSelected(sfx.id, currentSpec);

                        return (
                            <Badge
                                key={sfx.id}
                                variant={isSelected ? "default" : "outline"}
                                className="cursor-pointer hover:bg-primary/20"
                                onClick={() => {
                                    const newSpec = handleSfxToggle(sfx.id, currentSpec);
                                    onSpecChange(serializeSoundSpec(newSpec));
                                }}
                            >
                                {sfx.name}
                            </Badge>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

