import { Button } from "@/components/ui";
import { Wand2 } from "lucide-react";
import { Character } from "@/types/episode";

interface CharacterImprovementSectionProps {
    improvementNote: string;
    onImprovementNoteChange: (note: string) => void;
    onGenerate: (data: any) => void;
    isGenerating: boolean;
    character: Character;
}

export function CharacterImprovementSection({
    improvementNote,
    onImprovementNoteChange,
    onGenerate,
    isGenerating,
    character
}: CharacterImprovementSectionProps) {
    return (
        <div className="space-y-2 p-4 bg-muted/20 rounded-xl border border-border/50">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                快速调整（AI编辑）
            </div>
            <textarea
                value={improvementNote}
                onChange={(e) => onImprovementNoteChange(e.target.value)}
                placeholder="描述改进方向，例如：让表情更严肃、衣服改为深蓝色..."
                className="w-full px-3 py-2 text-xs rounded-lg border bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                rows={2}
            />
            {improvementNote.trim() && (
                <Button
                    size="sm"
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                    onClick={() => {
                        if (improvementNote.trim()) {
                            onGenerate({
                                appearance: character.appearance,
                                clothing: character.clothing,
                                colors: character.colors,
                                characterName: character.name,
                                improvementNote: improvementNote.trim(),
                            });
                            onImprovementNoteChange("");
                        }
                    }}
                    disabled={isGenerating}
                >
                    <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                    生成改进版本
                </Button>
            )}
        </div>
    );
}
