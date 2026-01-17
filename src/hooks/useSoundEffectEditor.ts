"use client";

import { useState, useCallback } from "react";
import { SoundEffectTrigger } from "@/types/episode";
import { EnhancedSoundEffect } from "@/lib/audio/sfxCategories";
import { getEnhancedSfxById, getEnhancedDefaultSFXByType } from "@/lib/audio/sfxLibrary";
import { getDefaultSFXByType } from "@/lib/audio/bgm/library";
import { useSunoGeneration } from "@/hooks/useSunoGeneration";

interface UseSoundEffectEditorProps {
    soundEffects: SoundEffectTrigger[];
    videoDuration: number;
    onChange: (effects: SoundEffectTrigger[]) => void;
    panelId?: string;
    episodeId?: string;
}

interface UseSoundEffectEditorReturn {
    // State
    newEffect: Partial<SoundEffectTrigger>;
    browserOpen: boolean;
    editingIndex: number | null;
    generatingIndex: number | null;
    isGenerating: boolean;

    // Actions
    setNewEffect: (effect: Partial<SoundEffectTrigger>) => void;
    openBrowser: (index: number | null) => void;
    closeBrowser: () => void;
    handleSfxSelect: (sfx: EnhancedSoundEffect) => void;
    addEffect: () => void;
    removeEffect: (index: number) => void;
    updateEffect: (index: number, updates: Partial<SoundEffectTrigger>) => void;
    generateSFX: (index: number) => Promise<void>;

    // Helpers
    getSfxInfo: (trackId?: string) => EnhancedSoundEffect | undefined;
    hasLibrarySFX: (type?: string) => boolean;
}

const DEFAULT_NEW_EFFECT: Partial<SoundEffectTrigger> = {
    type: "impact",
    triggerTime: 0,
    intensity: "medium",
};

export function useSoundEffectEditor({
    soundEffects,
    videoDuration,
    onChange,
    panelId,
    episodeId,
}: UseSoundEffectEditorProps): UseSoundEffectEditorReturn {
    const [newEffect, setNewEffect] = useState<Partial<SoundEffectTrigger>>(DEFAULT_NEW_EFFECT);
    const [browserOpen, setBrowserOpen] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);

    const { generateForPanel, isGenerating } = useSunoGeneration({
        episodeId: episodeId || "",
        onSuccess: (result) => {
            const sfxTask = result.tasks.find(t => t.type === 'SFX');
            if (sfxTask?.trackId && generatingIndex !== null) {
                const updated = [...soundEffects];
                if (updated[generatingIndex]) {
                    updated[generatingIndex] = {
                        ...updated[generatingIndex],
                        trackId: sfxTask.trackId,
                    };
                    onChange(updated);
                }
            }
            setGeneratingIndex(null);
        },
        onError: () => {
            setGeneratingIndex(null);
        },
    });

    // Helpers
    const hasLibrarySFX = useCallback((type?: string): boolean => {
        if (!type) return false;
        return !!getDefaultSFXByType(type) || !!getEnhancedDefaultSFXByType(type);
    }, []);

    const getSfxInfo = useCallback((trackId?: string): EnhancedSoundEffect | undefined => {
        if (!trackId) return undefined;
        return getEnhancedSfxById(trackId);
    }, []);

    // Browser actions
    const openBrowser = useCallback((index: number | null) => {
        setEditingIndex(index);
        setBrowserOpen(true);
    }, []);

    const closeBrowser = useCallback(() => {
        setBrowserOpen(false);
        setEditingIndex(null);
    }, []);

    const handleSfxSelect = useCallback((sfx: EnhancedSoundEffect) => {
        if (editingIndex !== null) {
            const updated = [...soundEffects];
            updated[editingIndex] = {
                ...updated[editingIndex],
                trackId: sfx.id,
                type: sfx.category,
            };
            onChange(updated);
        } else {
            setNewEffect(prev => ({
                ...prev,
                trackId: sfx.id,
                type: sfx.category,
            }));
        }
        closeBrowser();
    }, [editingIndex, soundEffects, onChange, closeBrowser]);

    // CRUD actions
    const addEffect = useCallback(() => {
        if (!newEffect.type || newEffect.triggerTime === undefined) return;

        const effect: SoundEffectTrigger = {
            type: newEffect.type,
            triggerTime: Math.max(0, Math.min(videoDuration, newEffect.triggerTime)),
            intensity: newEffect.intensity || "medium",
            description: newEffect.description,
            trackId: newEffect.trackId,
        };

        onChange([...soundEffects, effect]);
        setNewEffect(DEFAULT_NEW_EFFECT);
    }, [newEffect, videoDuration, onChange, soundEffects]);

    const removeEffect = useCallback((index: number) => {
        onChange(soundEffects.filter((_, i) => i !== index));
    }, [onChange, soundEffects]);

    const updateEffect = useCallback((index: number, updates: Partial<SoundEffectTrigger>) => {
        const updated = [...soundEffects];
        updated[index] = { ...updated[index], ...updates };
        onChange(updated);
    }, [onChange, soundEffects]);

    // AI generation
    const generateSFX = useCallback(async (index: number): Promise<void> => {
        if (!panelId || !episodeId) return;

        const effect = soundEffects[index];
        if (!effect) return;

        if (!effect.type) {
            const sfx = getSfxInfo(effect.trackId);
            updateEffect(index, { type: sfx?.category || "impact" });
        }

        setGeneratingIndex(index);
        try {
            await generateForPanel(panelId, { generateBGM: false, generateSFX: true });
        } catch (err) {
            console.error("Failed to generate SFX:", err);
            setGeneratingIndex(null);
        }
    }, [panelId, episodeId, soundEffects, getSfxInfo, updateEffect, generateForPanel]);

    return {
        newEffect,
        browserOpen,
        editingIndex,
        generatingIndex,
        isGenerating,
        setNewEffect,
        openBrowser,
        closeBrowser,
        handleSfxSelect,
        addEffect,
        removeEffect,
        updateEffect,
        generateSFX,
        getSfxInfo,
        hasLibrarySFX,
    };
}
