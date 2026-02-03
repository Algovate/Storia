import Image from "next/image";
import { Users } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Character } from "@/types/episode";
import type { CharacterInfo } from "../hooks/useContextHelpers";

interface ContextCharactersProps {
    characters: Character[];
    matchedCharacters: CharacterInfo[];
    selectedCharNames: string[];
    characterForms: Record<string, string>;
    editMode: boolean;
    onToggleChar: (charName: string, checked: boolean) => void;
    onFormChange: (charName: string, formName: string | null) => void;
    onInspectCharacter?: (characterId: string) => void;
}

export function ContextCharacters({
    characters,
    matchedCharacters,
    selectedCharNames,
    characterForms,
    editMode,
    onToggleChar,
    onFormChange,
    onInspectCharacter
}: ContextCharactersProps) {
    return (
        <div>
            <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                    <Users className="h-3 w-3" />
                    角色
                </span>
            </div>

            {editMode ? (
                <div className="space-y-1 bg-muted/30 p-2 rounded-md border border-border/40">
                    <div className="text-[10px] font-medium text-muted-foreground mb-1">选择角色</div>
                    {characters.map(char => {
                        const isSelected = selectedCharNames.includes(char.name);
                        const hasForms = char.forms && char.forms.length > 0;
                        const selectedForm = characterForms[char.name];

                        return (
                            <div key={char.id} className="space-y-1">
                                <label className="flex items-center gap-2 cursor-pointer p-1 rounded hover:bg-muted/50">
                                    <input
                                        type="checkbox"
                                        className="w-3.5 h-3.5 rounded border-input"
                                        checked={isSelected}
                                        onChange={(e) => onToggleChar(char.name, e.target.checked)}
                                    />
                                    <span className="text-xs">{char.name}</span>
                                </label>
                                {isSelected && hasForms && (
                                    <div className="pl-6">
                                        <select
                                            value={selectedForm || ""}
                                            onChange={(e) => onFormChange(char.name, e.target.value || null)}
                                            className="w-full h-6 text-[10px] rounded border border-input bg-background px-1"
                                        >
                                            <option value="">默认形态</option>
                                            {char.forms!.map(f => (
                                                <option key={f.id} value={f.name}>
                                                    {f.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {characters.length === 0 && <div className="text-[10px] text-muted-foreground italic">无可用角色</div>}
                </div>
            ) : (
                <div className="flex flex-wrap gap-2">
                    {matchedCharacters.length > 0 ? (
                        matchedCharacters.map((char, i) => (
                            <div
                                key={i}
                                className={cn(
                                    "flex items-center gap-2 pr-3 pl-1 py-1 rounded-full border bg-background/50 transition-all",
                                    char.isMain ? "border-emerald-500/30 bg-emerald-500/5" : "border-border/50",
                                    !!char.id && "cursor-pointer hover:bg-muted hover:border-border"
                                )}
                                onClick={() => char.id && onInspectCharacter?.(char.id)}
                            >
                                <div className="relative h-6 w-6 rounded-full overflow-hidden bg-muted flex items-center justify-center shrink-0 border border-border/20">
                                    {char.imageUrl ? (
                                        <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                                    ) : (
                                        <span className="text-[9px] font-bold text-muted-foreground">
                                            {char.name.charAt(0)}
                                        </span>
                                    )}
                                </div>
                                <span className="text-xs font-medium text-foreground/90">{char.name}</span>
                            </div>
                        ))
                    ) : (
                        <div className="text-xs text-muted-foreground italic pl-1">未指定角色</div>
                    )}
                </div>
            )}
        </div>
    );
}
