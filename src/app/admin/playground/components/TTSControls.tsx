import { Textarea } from "@/components/ui/Textarea";
import { Input } from "@/components/ui/Input";

interface TTSControlsProps {
    text: string;
    setText: (value: string) => void;
    voiceId: string;
    setVoiceId: (value: string) => void;
}

export function TTSControls({ text, setText, voiceId, setVoiceId }: TTSControlsProps) {
    return (
        <>
            <div className="space-y-1">
                <label className="text-xs font-medium">Text</label>
                <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Text to speech..."
                    rows={3}
                    className="resize-none text-xs"
                />
            </div>

            <div className="space-y-1">
                <label className="text-xs font-medium">Voice ID</label>
                <Input
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value)}
                    placeholder="e.g., vc_cancan, Puck"
                    className="h-8 text-xs"
                />
                <p className="text-[10px] text-muted-foreground">
                    Volcengine: vc_cancan | Google: Puck, Charon
                </p>
            </div>
        </>
    );
}
