import { Users } from "lucide-react";
import type { Character } from "@/types/episode";
import type { CharacterInfo } from "../hooks/useContextHelpers";
import { ContextCharacterSelector } from "./ContextCharacterSelector";
import { ContextCharacterList } from "./ContextCharacterList";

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
                <ContextCharacterSelector
                    characters={characters}
                    selectedCharNames={selectedCharNames}
                    characterForms={characterForms}
                    onToggleChar={onToggleChar}
                    onFormChange={onFormChange}
                />
            ) : (
                <ContextCharacterList
                    matchedCharacters={matchedCharacters}
                    onInspectCharacter={onInspectCharacter}
                />
            )}
        </div>
    );
}

