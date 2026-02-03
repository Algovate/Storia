import { useState } from "react";
import { useToast } from "@/components/ui";
import type { ReferenceStatus } from "@/types/reference";

interface UseReferenceGenerationReturn {
    isGenerating: boolean;
    generatingResources: Set<string>;
    completedResources: Set<string>;
    handleBatchGenerate: () => Promise<void>;
    handleGenerateSingle: (type: "characters" | "scenes" | "items", resourceId: string) => Promise<void>;
}

export function useReferenceGeneration(
    episodeId: string,
    referenceStatus: ReferenceStatus,
    onGenerateComplete?: () => void
): UseReferenceGenerationReturn {
    const toast = useToast();
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatingResources, setGeneratingResources] = useState<Set<string>>(new Set());
    const [completedResources, setCompletedResources] = useState<Set<string>>(new Set());

    const handleBatchGenerate = async () => {
        setIsGenerating(true);
        setGeneratingResources(new Set());
        setCompletedResources(new Set());

        try {
            const resourcesToGenerate: {
                characters?: string[];
                scenes?: string[];
                items?: string[];
            } = {};

            if (referenceStatus.characters.missing.length > 0) {
                resourcesToGenerate.characters = referenceStatus.characters.missing.map((c) => c.id);
            }
            if (referenceStatus.scenes.missing.length > 0) {
                resourcesToGenerate.scenes = referenceStatus.scenes.missing.map((s) => s.id);
            }
            if (referenceStatus.items.missing.length > 0) {
                resourcesToGenerate.items = referenceStatus.items.missing.map((i) => i.id);
            }

            const res = await fetch(`/api/episodes/${episodeId}/references/batch-generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(resourcesToGenerate),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "批量生成失败");
            }

            const result = await res.json();
            const taskIds = result.data?.taskIds || [];

            // Track all resources being generated
            const allResourceIds = [
                ...(resourcesToGenerate.characters || []),
                ...(resourcesToGenerate.scenes || []),
                ...(resourcesToGenerate.items || []),
            ];
            setGeneratingResources(new Set(allResourceIds));

            toast.success(`已创建 ${taskIds.length} 个生成任务，请查看任务队列`);
            // Note: Original code used toast.success which might be from a specific library wrapper or sonner. 
            // The original import was `import { useToast } ... from "@/components/ui"`. 
            // Typically shadcn/ui useToast returns { toast } and we call toast({...}).
            // But the original code used `toast.success`. 
            // Let's check the original import: `import { ... useToast ... } from "@/components/ui"`.
            // This suggests it MIGHT be sonner or a custom hook. 
            // I should replicate the usage `toast.success`.
            // Wait, I see `const toast = useToast()` in original line 21. 
            // And line 80: `toast.success(...)`. 
            // So I should treat `toast` as having `success` method.
            // But wait, if I use `useToast` hook, does it return the toaster instance directly?
            // Common pattern: `const { toast } = useToast(); toast(...)`.
            // Original: `const toast = useToast();`. This means `useToast` returns the toaster interface directly?
            // Let's verify via `view_file` of `src/components/ui/index.ts` or usage in original file.
            // Original file line 21: `const toast = useToast();`
            // So I will assume `useToast` returns the object with `success`, `error` methods.

            // Note: In a real implementation, you might want to poll task status
            // or use WebSocket to update progress. For now, we'll just show a success message.
            setTimeout(() => {
                setIsGenerating(false);
                setGeneratingResources(new Set());
                onGenerateComplete?.();
            }, 2000);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "批量生成失败";
            toast.error(msg);
            setIsGenerating(false);
            setGeneratingResources(new Set());
        }
    };

    const handleGenerateSingle = async (type: "characters" | "scenes" | "items", resourceId: string) => {
        setGeneratingResources((prev) => new Set([...prev, resourceId]));

        try {
            const resourcesToGenerate: {
                characters?: string[];
                scenes?: string[];
                items?: string[];
            } = { [type]: [resourceId] };

            const res = await fetch(`/api/episodes/${episodeId}/references/batch-generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(resourcesToGenerate),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "生成失败");
            }

            const result = await res.json();
            toast.success("生成任务已创建，请查看任务队列");

            // Mark as completed after a delay (in real implementation, use task status)
            setTimeout(() => {
                setGeneratingResources((prev) => {
                    const next = new Set(prev);
                    next.delete(resourceId);
                    return next;
                });
                setCompletedResources((prev) => new Set([...prev, resourceId]));
            }, 2000);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "生成失败";
            toast.error(msg);
            setGeneratingResources((prev) => {
                const next = new Set(prev);
                next.delete(resourceId);
                return next;
            });
        }
    };

    return {
        isGenerating,
        generatingResources,
        completedResources,
        handleBatchGenerate,
        handleGenerateSingle
    };
}
