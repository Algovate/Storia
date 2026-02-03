import { useState, useEffect } from "react";

interface NavigationHandlers {
    onPrevPanel: () => void;
    onNextPanel: () => void;
    onExit?: () => void;
    onDeletePanel?: () => Promise<void>;
    isScriptEditorOpen: boolean;
}

export function usePanelNavigation({
    onPrevPanel,
    onNextPanel,
    onExit,
    onDeletePanel,
    isScriptEditorOpen
}: NavigationHandlers) {
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore if input/textarea is focused or if dialogs are open
            if (
                e.target instanceof HTMLInputElement ||
                e.target instanceof HTMLTextAreaElement ||
                isScriptEditorOpen ||
                showDeleteDialog
            ) {
                return;
            }

            switch (e.key) {
                case "ArrowLeft":
                    e.preventDefault();
                    onPrevPanel();
                    break;
                case "ArrowRight":
                    e.preventDefault();
                    onNextPanel();
                    break;
                case "Escape":
                    e.preventDefault();
                    onExit?.();
                    break;
                case "Delete":
                case "Backspace":
                    // Only trigger if not modifying text (already handled by input check, but being safe)
                    e.preventDefault();
                    if (onDeletePanel) setShowDeleteDialog(true);
                    break;
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onPrevPanel, onNextPanel, onExit, onDeletePanel, isScriptEditorOpen, showDeleteDialog]);

    return {
        showDeleteDialog,
        setShowDeleteDialog
    };
}
