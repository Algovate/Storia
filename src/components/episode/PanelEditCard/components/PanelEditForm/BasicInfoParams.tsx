import { Textarea } from "@/components/ui";
import { PANEL_UI, CAMERA_TYPES, EMOTIONS } from "@/lib/config/constants";

interface BasicInfoParamsProps {
    action: string;
    cameraType: string;
    emotion: string;
    onChange: (field: string, value: string) => void;
}

export function BasicInfoParams({
    action,
    cameraType,
    emotion,
    onChange,
}: BasicInfoParamsProps) {
    return (
        <div className="space-y-3">
            {/* Action */}
            <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.ACTION_LABEL}</label>
                <Textarea
                    value={action}
                    onChange={(e) => onChange("action", e.target.value)}
                    className="min-h-[70px] text-sm resize-none"
                    placeholder={PANEL_UI.ACTION_PLACEHOLDER}
                />
            </div>

            {/* Camera & Emotion */}
            <div className="grid grid-cols-2 gap-2">
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.CAMERA_LABEL}</label>
                    <select
                        value={cameraType || ""}
                        onChange={(e) => onChange("cameraType", e.target.value)}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">{PANEL_UI.SELECT_PLACEHOLDER}</option>
                        {CAMERA_TYPES.map((ct) => (
                            <option key={ct.value} value={ct.value}>
                                {ct.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">{PANEL_UI.EMOTION_LABEL}</label>
                    <select
                        value={emotion || ""}
                        onChange={(e) => onChange("emotion", e.target.value)}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">{PANEL_UI.SELECT_PLACEHOLDER}</option>
                        {EMOTIONS.map((em) => (
                            <option key={em.value} value={em.value}>
                                {em.emoji} {em.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
}
