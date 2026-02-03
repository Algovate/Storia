import { Input } from "@/components/ui";
import { PANEL_UI } from "@/lib/config/constants";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { BasicInfoParams } from "./BasicInfoParams";
import { CinematicControls } from "./CinematicControls";
import { AudioControls } from "./AudioControls";

interface PanelEditFormProps {
    panel: Panel;
    onChange: (field: string, value: string) => void;
    onAIPlan?: () => Promise<void>;
}

export function PanelEditForm({
    panel,
    onChange,
    onAIPlan,
}: PanelEditFormProps) {
    const currentSpec = (panel.soundDesignSpec || {}) as SoundDesignSpec;

    return (
        <div className="space-y-3">
            {/* Action, Camera, Emotion */}
            <BasicInfoParams
                action={panel.action || ""}
                cameraType={panel.cameraType || ""}
                emotion={panel.emotion || ""}
                onChange={onChange}
            />

            {/* Cinematic Parameters */}
            <CinematicControls
                timeOfDay={panel.timeOfDay || ""}
                focalLength={panel.focalLength || ""}
                depthOfField={panel.depthOfField || ""}
                onChange={onChange}
            />

            {/* Dialogue */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.DIALOGUE_LABEL}</label>
                <Input
                    value={panel.dialogue || ""}
                    onChange={(e) => onChange("dialogue", e.target.value)}
                    placeholder={PANEL_UI.DIALOGUE_PLACEHOLDER}
                    className="h-8 text-sm"
                />
            </div>

            {/* Audio Controls */}
            <AudioControls
                currentSpec={currentSpec}
                onSpecChange={(specJson) => onChange("soundDesignSpec", specJson)}
                onAIPlan={onAIPlan}
                panel={panel}
            />
        </div>
    );
}
