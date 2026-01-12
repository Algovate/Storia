import { Textarea } from "@/components/ui/Textarea";

interface ImageControlsProps {
    prompt: string;
    setPrompt: (value: string) => void;
    aspectRatio: string;
    setAspectRatio: (value: string) => void;
}

export function ImageControls({ prompt, setPrompt, aspectRatio, setAspectRatio }: ImageControlsProps) {
    return (
        <>
            <div className="space-y-1">
                <label className="text-xs font-medium">Prompt</label>
                <Textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe the image..."
                    rows={3}
                    className="resize-none text-xs"
                />
            </div>

            <div className="space-y-1">
                <label className="text-xs font-medium">Aspect Ratio</label>
                <select
                    className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                >
                    <option value="1:1">1:1</option>
                    <option value="16:9">16:9</option>
                    <option value="9:16">9:16</option>
                    <option value="4:3">4:3</option>
                    <option value="3:4">3:4</option>
                </select>
            </div>
        </>
    );
}
