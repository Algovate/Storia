import { Textarea } from "@/components/ui/Textarea";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/Input";

interface TextControlsProps {
    prompt: string;
    setPrompt: (value: string) => void;
    temperature: number;
    setTemperature: (value: number) => void;
    maxTokens: number;
    setMaxTokens: (value: number) => void;
    maxOutputTokens?: number;
}

export function TextControls({
    prompt,
    setPrompt,
    temperature,
    setTemperature,
    maxTokens,
    setMaxTokens,
    maxOutputTokens = 8192,
}: TextControlsProps) {
    return (
        <>
            <div className="space-y-1">
                <label className="text-xs font-medium">Prompt</label>
                <Textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Enter prompt..."
                    rows={3}
                    className="resize-none text-xs"
                />
            </div>

            <div className="space-y-2">
                <div>
                    <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-medium">Temperature</label>
                        <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded">{temperature.toFixed(1)}</span>
                    </div>
                    <Slider
                        value={[temperature]}
                        onValueChange={(val) => setTemperature(val[0])}
                        max={2}
                        step={0.1}
                        className="mb-0.5"
                    />
                    <p className="text-[10px] text-muted-foreground">
                        Higher = creative, lower = focused
                    </p>
                </div>

                <div>
                    <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-medium">Max Tokens</label>
                        <Input
                            type="number"
                            className="h-6 w-16 text-[10px] text-right font-mono px-1"
                            value={maxTokens}
                            onChange={(e) => setMaxTokens(parseInt(e.target.value) || 0)}
                        />
                    </div>
                    <Slider
                        value={[maxTokens]}
                        onValueChange={(val) => setMaxTokens(val[0])}
                        max={maxOutputTokens}
                        step={1}
                        min={1}
                        className="mb-0.5"
                    />
                    <p className="text-[10px] text-muted-foreground">
                        Max: {maxOutputTokens}
                    </p>
                </div>
            </div>
        </>
    );
}
