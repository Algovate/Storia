import type { Character } from "@/types/episode";

interface ContextCharacterSelectorProps {
    characters: Character[];
    selectedCharNames: string[];
    characterForms: Record<string, string>;
    onToggleChar: (charName: string, checked: boolean) => void;
    onFormChange: (charName: string, formName: string | null) => void;
}

export function ContextCharacterSelector({
    characters,
    selectedCharNames,
    characterForms,
    onToggleChar,
    onFormChange,
}: ContextCharacterSelectorProps) {
    return (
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
    );
}
