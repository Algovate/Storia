
import { useState } from "react";
import { useToast } from "@/components/ui";
import type { Character } from "@/types/episode";
import type { DryRunResult } from "@/components/common/DryRunDialog";

interface UseCharacterDryRunOptions {
    characters: Character[];
    onGenerate: (characterId: string) => void;
}

export function useCharacterDryRun({ characters, onGenerate }: UseCharacterDryRunOptions) {
    const toast = useToast();
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [data, setData] = useState<DryRunResult | null>(null);
    const [targetId, setTargetId] = useState<string | null>(null);

    const handleDryRun = async (
        characterId: string,
        appearanceData?: {
            appearance?: string;
            clothing?: string;
            colors?: string;
            characterName?: string;
            improvementNote?: string
        }
    ) => {
        const character = characters.find(c => c.id === characterId);
        if (!character) {
            toast.error("角色不存在");
            return;
        }

        setIsOpen(true);
        setIsLoading(true);
        setTargetId(characterId);
        setData(null);

        try {
            const requestBody: any = {
                dryRun: true,
            };

            if (appearanceData) {
                if (appearanceData.appearance !== undefined) requestBody.appearance = appearanceData.appearance;
                if (appearanceData.clothing !== undefined) requestBody.clothing = appearanceData.clothing;
                if (appearanceData.colors !== undefined) requestBody.colors = appearanceData.colors;
                if (appearanceData.characterName !== undefined) requestBody.characterName = appearanceData.characterName;
                if (appearanceData.improvementNote !== undefined) requestBody.improvementNote = appearanceData.improvementNote;
            } else {
                requestBody.appearance = character.appearance;
                requestBody.clothing = character.clothing;
                requestBody.colors = character.colors;
                requestBody.characterName = character.name;
            }

            const res = await fetch(`/api/episodes/${character.episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "预览失败");
            }

            const result = await res.json();
            setData(result);
        } catch (error) {
            console.error("Dry run error:", error);
            const errorMessage = (error as Error).message;
            setData({ error: errorMessage });
            toast.error("预览失败：" + errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const handleRealRun = async () => {
        if (!targetId) return;
        setIsOpen(false);
        // Small delay to allow dialog to close smoothly? Not strictly necessary but safe.
        onGenerate(targetId);
        setTargetId(null);
    };

    return {
        isOpen,
        setIsOpen,
        isLoading,
        data,
        handleDryRun,
        handleRealRun,
    };
}
