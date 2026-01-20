"use client";

import { useState, useEffect, useCallback } from "react";
import type { Panel, GenerationHistory } from "@/types/episode";
import { GenerationHistoryPanel } from "./GenerationHistoryPanel";
import { Loader2 } from "lucide-react";

type GenerationType = "image" | "video" | "aiVideo";

interface GenerationHistoryTabProps {
    panel: Panel;
    onPanelChange?: (field: string, value: string) => void;
    onPanelUpdate?: (updatedPanel: Panel) => void;
}

/**
 * Helper to extract panel from API response
 */
function extractPanelFromResponse(data: unknown): Panel | null {
    if (!data || typeof data !== "object") return null;
    const obj = data as Record<string, unknown>;
    // Check if response has a 'panel' property
    if ("panel" in obj && obj.panel && typeof obj.panel === "object") {
        return obj.panel as Panel;
    }
    // Otherwise, assume the entire object is the panel
    return obj as unknown as Panel;
}

/**
 * Helper to check if a generation is currently selected
 */
function isGenerationSelected(panel: Panel, generationId: string): boolean {
    return (
        panel.selectedImageGenerationId === generationId ||
        panel.selectedVideoGenerationId === generationId ||
        panel.selectedAiVideoGenerationId === generationId
    );
}

/**
 * Helper to update parent component with panel changes
 */
function notifyPanelUpdate(
    updatedPanel: Panel,
    type: GenerationType,
    onPanelUpdate?: (panel: Panel) => void,
    onPanelChange?: (field: string, value: string) => void
): void {
    if (onPanelUpdate) {
        onPanelUpdate(updatedPanel);
        return;
    }

    if (!onPanelChange) return;

    // Fallback: update specific fields via onPanelChange
    const fieldMap: Record<GenerationType, { url: keyof Panel; id: keyof Panel }> = {
        image: { url: "imageUrl", id: "selectedImageGenerationId" },
        video: { url: "videoUrl", id: "selectedVideoGenerationId" },
        aiVideo: { url: "aiVideoUrl", id: "selectedAiVideoGenerationId" },
    };

    const fields = fieldMap[type];
    const urlValue = updatedPanel[fields.url];
    const idValue = updatedPanel[fields.id];

    if (urlValue && typeof urlValue === "string") {
        onPanelChange(fields.url as string, urlValue);
    }
    if (idValue && typeof idValue === "string") {
        onPanelChange(fields.id as string, idValue);
    }
}

export function GenerationHistoryTab({
    panel,
    onPanelChange,
    onPanelUpdate,
}: GenerationHistoryTabProps) {
    const [generations, setGenerations] = useState<GenerationHistory[]>(panel.generations || []);
    const [currentPanel, setCurrentPanel] = useState<Panel>(panel);
    const [isLoading, setIsLoading] = useState(false);

    const fetchGenerations = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await fetch(
                `/api/episodes/${panel.episodeId}/panels/${panel.id}/generations`
            );
            if (response.ok) {
                const data = await response.json();
                setGenerations(data.generations || []);
            }
        } catch (error) {
            console.error("Error fetching generations:", error);
        } finally {
            setIsLoading(false);
        }
    }, [panel.episodeId, panel.id]);

    // Update local panel state when prop changes
    useEffect(() => {
        setCurrentPanel(panel);
        if (panel.generations) {
            setGenerations(panel.generations);
        }
    }, [panel]);

    // Fetch generations if not already loaded
    useEffect(() => {
        if (!panel.generations || panel.generations.length === 0) {
            fetchGenerations();
        }
    }, [panel.id, panel.generations, fetchGenerations]);

    const fetchPanel = useCallback(async (): Promise<Panel | null> => {
        try {
            const response = await fetch(
                `/api/episodes/${currentPanel.episodeId}/panels/${currentPanel.id}`
            );
            if (!response.ok) return null;

            const data = await response.json();
            return extractPanelFromResponse(data);
        } catch (error) {
            console.error("Error fetching panel:", error);
            return null;
        }
    }, [currentPanel.episodeId, currentPanel.id]);

    const updatePanelState = useCallback(
        async (updatedPanel: Panel, type: GenerationType, refreshGenerations = true) => {
            setCurrentPanel(updatedPanel);

            if (refreshGenerations) {
                await fetchGenerations();
            }

            notifyPanelUpdate(updatedPanel, type, onPanelUpdate, onPanelChange);
        },
        [fetchGenerations, onPanelUpdate, onPanelChange]
    );

    const handleSelect = useCallback(
        async (generationId: string, type: GenerationType) => {
            try {
                const response = await fetch(
                    `/api/episodes/${currentPanel.episodeId}/panels/${currentPanel.id}/generations/${generationId}/select`,
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ type }),
                    }
                );

                if (!response.ok) {
                    throw new Error("Failed to select generation");
                }

                const data = await response.json();
                const updatedPanel = extractPanelFromResponse(data);

                if (!updatedPanel) {
                    throw new Error("Invalid response from server");
                }

                await updatePanelState(updatedPanel, type);
            } catch (error) {
                console.error("Error selecting generation:", error);
                alert("选择版本失败，请重试");
            }
        },
        [currentPanel.episodeId, currentPanel.id, updatePanelState]
    );

    const handleDelete = useCallback(
        async (generationId: string) => {
            // Check if generation was selected before deletion (before any async operations)
            const wasSelected = isGenerationSelected(currentPanel, generationId);
            const type: GenerationType | null =
                currentPanel.selectedImageGenerationId === generationId
                    ? "image"
                    : currentPanel.selectedVideoGenerationId === generationId
                      ? "video"
                      : currentPanel.selectedAiVideoGenerationId === generationId
                        ? "aiVideo"
                        : null;

            try {
                // Step 1: Delete the generation on the server
                const response = await fetch(
                    `/api/episodes/${currentPanel.episodeId}/panels/${currentPanel.id}/generations/${generationId}`,
                    {
                        method: "DELETE",
                    }
                );

                if (!response.ok) {
                    throw new Error("Failed to delete generation");
                }

                // Step 2: If deleted generation was selected, fetch updated panel to verify selection state
                let updatedPanel: Panel | null = null;
                if (wasSelected && type) {
                    updatedPanel = await fetchPanel();
                    if (!updatedPanel) {
                        throw new Error("Failed to fetch updated panel after deletion");
                    }
                }

                // Step 3: Refresh generations from server to get the updated list
                await fetchGenerations();

                // Step 4: Only update panel state after all operations succeed
                if (updatedPanel && type) {
                    // Update panel state with the fetched panel
                    setCurrentPanel(updatedPanel);
                    notifyPanelUpdate(updatedPanel, type, onPanelUpdate, onPanelChange);
                }
            } catch (error) {
                console.error("Error deleting generation:", error);
                alert("删除版本失败，请重试");
                // Always refresh from server to restore consistent state
                // This ensures UI matches server state even if operations failed
                try {
                    await fetchGenerations();
                    // Also refresh panel if the deleted generation was selected
                    if (wasSelected) {
                        const refreshedPanel = await fetchPanel();
                        if (refreshedPanel) {
                            setCurrentPanel(refreshedPanel);
                            if (type) {
                                notifyPanelUpdate(refreshedPanel, type, onPanelUpdate, onPanelChange);
                            }
                        }
                    }
                } catch (refreshError) {
                    console.error("Error refreshing state after deletion failure:", refreshError);
                }
            }
        },
        [currentPanel, fetchPanel, fetchGenerations, onPanelUpdate, onPanelChange]
    );

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (generations.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-center">
                <p className="text-sm text-muted-foreground mb-2">暂无生成历史</p>
                <p className="text-xs text-muted-foreground">
                    生成图像或视频后，历史记录将显示在这里
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <GenerationHistoryPanel
                panel={currentPanel}
                generations={generations}
                selectedImageGenerationId={currentPanel.selectedImageGenerationId}
                selectedVideoGenerationId={currentPanel.selectedVideoGenerationId}
                selectedAiVideoGenerationId={currentPanel.selectedAiVideoGenerationId}
                onSelect={handleSelect}
                onDelete={handleDelete}
            />
        </div>
    );
}
