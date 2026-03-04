import { useState } from "react";
import { useToast } from "@/components/ui";

// Generic types for the hook
interface CharacterData {
    name: string;
    description?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    colors?: string | null;
    personality?: string | null;
    imageUrl?: string | null;
}

interface CharacterForm {
    id: string;
    isDefault?: boolean;
    threeViewImageUrl?: string | null;
    [key: string]: any;
}

interface UseCharacterActionsProps<T extends CharacterData, F extends CharacterForm> {
    baseUrl: string; // e.g., "/api/series/123/characters/456"
    setFormData: (data: any) => void;
    setForms: (forms: F[]) => void; // Callback to update forms list
    onSave: (data: Partial<T>) => void;
}

export function useCharacterActions<T extends CharacterData, F extends CharacterForm>({
    baseUrl,
    setFormData,
    setForms,
    onSave
}: UseCharacterActionsProps<T, F>) {
    const toast = useToast();
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);

    const generateCharacterReference = async (
        isDryRun: boolean,
        currentFormData: CharacterData,
        currentForms: F[]
    ) => {
        setIsGenerating(true);
        setGeneratedPrompt(null);
        try {
            const response = await fetch(`${baseUrl}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dryRun: isDryRun,
                    appearance: currentFormData.appearance || "",
                    clothing: currentFormData.clothing || "",
                    colors: currentFormData.colors || "",
                    characterName: currentFormData.name,
                }),
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.error || "Generation failed");
            }

            const result = await response.json();
            const prompt = result.prompt || result.data?.prompt;

            if (isDryRun && prompt) {
                setGeneratedPrompt(prompt);
                toast.success("提示词已生成");
            } else if (!isDryRun) {
                const newImageUrl = result.data?.imageUrl;
                const taskId: string | undefined = result.data?.taskId || result.taskId;

                if (newImageUrl) {
                    const newData = { ...currentFormData, imageUrl: newImageUrl };
                    setFormData(newData);

                    // Update forms state if using default form
                    if (currentForms.length > 0) {
                        const newForms = [...currentForms];
                        // Assume first form or find default
                        const defaultFormIndex = newForms.findIndex(f => f.isDefault);
                        const targetIndex = defaultFormIndex >= 0 ? defaultFormIndex : 0;

                        newForms[targetIndex] = {
                            ...newForms[targetIndex],
                            threeViewImageUrl: newImageUrl
                        };
                        setForms(newForms);
                    }
                    // Save with the new image URL
                    onSave({
                        ...newData,
                        imageUrl: newImageUrl
                    } as unknown as Partial<T>);
                    toast.success("参考图已生成并保存");
                } else {
                    const cleanData = {
                        ...currentFormData,
                        imageUrl: currentFormData.imageUrl || null
                    };
                    onSave(cleanData as unknown as Partial<T>);
                    if (taskId) {
                        toast.success(`生成任务已提交（任务ID：${taskId.slice(0, 8)}...）`);
                    } else {
                        toast.success("生成任务已提交，请稍后查看结果");
                    }
                }
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "未知错误";
            console.error("[Character Reference Generation] Failed:", {
                error,
                baseUrl,
                isDryRun,
                characterName: currentFormData.name
            });
            toast.error(errorMessage);
        } finally {
            setIsGenerating(false);
        }
    };

    const createDefaultForm = async (
        currentFormData: CharacterData
    ) => {
        try {
            const res = await fetch(`${baseUrl}/forms`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: "默认形态",
                    appearance: currentFormData.appearance || "",
                    clothing: currentFormData.clothing || "",
                    colors: currentFormData.colors || "",
                    personality: currentFormData.personality || ""
                })
            });
            if (res.ok) {
                const newForm = await res.json();
                // We expect the caller to merge or replace forms as needed.
                // For this hook, since we might append to existing forms,
                // we'll pass it as a single item list or expect logic elsewhere?
                // Actually the Series code did `setForms([newForm])` replacing everything or ...
                // Wait, if forms was empty, it set it to [newForm]. 
                // Let's pass just the new form and let usage decide?
                // But the Series code passed `setForms`.
                // Let's use the callback properly.
                // We will assume that if we are creating a default form, it's because none existed or we want to add one.
                // For simplicity matching previous behavior:
                // If the user uses `setForms`, they pass a list.
                // Here we will pass [newForm] if we are replacing logic, or we need access to previous forms. 
                // But we don't have access to current forms in this function unless passed.
                // Actually, `createDefaultForm` in previous code just did `setForms([newForm])`.
                // This implies overwriting or setting initial state.
                setForms([newForm as F]);
                toast.success("已启用高级视觉设定");
                return newForm;
            }
        } catch (e) {
            console.error("Failed to create default form", e);
            toast.error("启用失败，请重试");
        }
    };

    return {
        isGenerating,
        generatedPrompt,
        setGeneratedPrompt,
        generateCharacterReference,
        createDefaultForm
    };
}
