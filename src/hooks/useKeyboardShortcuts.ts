import { useEffect } from 'react';
import type { EnhancedScriptBeat } from '@/types/script';

interface UseKeyboardShortcutsProps {
    beats: EnhancedScriptBeat[];
    selectedBeatId: string | null;
    onBeatSelect: (id: string | null) => void;
    onSave?: () => void;
    isEditing: boolean;
}

/**
 * Hook for keyboard shortcuts in story editor
 * 
 * Shortcuts:
 * - ↑/↓: Navigate beats
 * - Esc: Clear selection
 * - Cmd+S: Save
 */
export function useKeyboardShortcuts({
    beats,
    selectedBeatId,
    onBeatSelect,
    onSave,
    isEditing,
}: UseKeyboardShortcutsProps) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const isTextInput = target instanceof HTMLTextAreaElement ||
                target instanceof HTMLInputElement ||
                target.isContentEditable;

            // Allow Cmd+S even when editing
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
                e.preventDefault();
                onSave?.();
                return;
            }

            // Don't interfere with text editing
            if (isEditing || isTextInput) {
                return;
            }

            const currentIndex = selectedBeatId
                ? beats.findIndex(b => b.id === selectedBeatId)
                : -1;

            switch (e.key) {
                case 'ArrowUp':
                    e.preventDefault();
                    if (currentIndex > 0) {
                        onBeatSelect(beats[currentIndex - 1].id);
                    } else if (currentIndex === -1 && beats.length > 0) {
                        // No selection, select last beat
                        onBeatSelect(beats[beats.length - 1].id);
                    }
                    break;

                case 'ArrowDown':
                    e.preventDefault();
                    if (currentIndex < beats.length - 1 && currentIndex !== -1) {
                        onBeatSelect(beats[currentIndex + 1].id);
                    } else if (currentIndex === -1 && beats.length > 0) {
                        // No selection, select first beat
                        onBeatSelect(beats[0].id);
                    }
                    break;

                case 'Escape':
                    e.preventDefault();
                    onBeatSelect(null);
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [beats, selectedBeatId, onBeatSelect, onSave, isEditing]);
}
