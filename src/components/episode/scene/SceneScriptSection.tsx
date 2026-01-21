import { Input, Textarea } from "@/components/ui";

interface SceneScriptSectionProps {
    isEditing: boolean;
    name: string | undefined | null;
    description: string | undefined | null;
    onNameChange: (val: string) => void;
    onDescriptionChange: (val: string) => void;
}

export function SceneScriptSection({
    isEditing,
    name,
    description,
    onNameChange,
    onDescriptionChange
}: SceneScriptSectionProps) {
    if (isEditing) {
        return (
            <div className="space-y-3">
                <Input
                    value={name || ""}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="给场景起个名字..."
                    className="font-bold text-base border-transparent hover:border-border/50 focus:border-primary/50 px-2 -ml-2 h-auto py-1 shadow-none transition-all placeholder:font-normal"
                />
                <Textarea
                    value={description || ""}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="这个场景发生了什么？..."
                    rows={4}
                    className="resize-none border-transparent hover:border-border/50 focus:border-primary/50 px-2 -ml-2 shadow-none transition-all text-sm leading-relaxed text-foreground/90 font-serif"
                />
            </div>
        );
    }

    return (
        <div className="prose prose-sm dark:prose-invert max-w-none px-1">
            <p className="text-sm leading-relaxed text-foreground/90 font-serif whitespace-pre-wrap">
                {description || <span className="text-muted-foreground italic opacity-50">暂无描述...</span>}
            </p>
        </div>
    );
}
