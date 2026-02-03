import { useMemo } from "react";
import type { Panel } from "@/types/episode";
import { parseStringArray } from "../../utils";
import { parseCharacterForms } from "@/lib/characters/forms";

interface UsePanelContextProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
    onItemsChange: (items: any[]) => void;
}

export function usePanelContext({ panel, onPanelChange, onItemsChange }: UsePanelContextProps) {
    // Derived state
    const selectedCharNames = useMemo(() => parseStringArray(panel.charactersOnScreen), [panel.charactersOnScreen]);
    const selectedItemIds = useMemo(() => panel.items?.map(i => i.id) || [], [panel.items]);

    // Parse character forms mapping from characterConstraints
    const characterForms = useMemo(() => {
        return parseCharacterForms(panel.characterConstraints) || {};
    }, [panel.characterConstraints]);

    // Handlers
    const handleCharToggle = (charName: string, checked: boolean) => {
        const serializeStringArray = (value: string[]): string => {
            return value.length ? JSON.stringify(value) : "";
        };

        const newNames = checked
            ? [...selectedCharNames, charName]
            : selectedCharNames.filter(name => name !== charName);
        onPanelChange?.("charactersOnScreen", serializeStringArray(newNames));
    };

    const handleFormChange = (charName: string, formName: string | null) => {
        const currentConstraints = panel.characterConstraints
            ? (() => {
                try {
                    return JSON.parse(panel.characterConstraints || "{}");
                } catch {
                    return {};
                }
            })()
            : {};

        const newCharacterForms = { ...characterForms };
        if (formName) {
            newCharacterForms[charName] = formName;
        } else {
            delete newCharacterForms[charName];
        }

        const updatedConstraints = {
            ...currentConstraints,
            characterForms: Object.keys(newCharacterForms).length > 0 ? newCharacterForms : undefined,
        };

        // Remove characterForms if empty
        if (Object.keys(newCharacterForms).length === 0) {
            delete updatedConstraints.characterForms;
        }

        onPanelChange?.("characterConstraints", JSON.stringify(updatedConstraints));
    };

    const handleItemToggle = (itemId: string, checked: boolean) => {
        const newIds = checked
            ? [...selectedItemIds, itemId]
            : selectedItemIds.filter(id => id !== itemId);
        onItemsChange?.(newIds);
    };

    return {
        selectedCharNames,
        selectedItemIds,
        characterForms,
        handleCharToggle,
        handleFormChange,
        handleItemToggle
    };
}
