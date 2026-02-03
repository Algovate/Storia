/**
 * DryRunDialog - Main component
 * Refactored version with improved modularity
 */

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Terminal } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

// Import types and hooks
import type { DryRunDialogProps } from './types';
import { useDryRunState } from './hooks/useDryRunState';

// Import sub-components
import { MetadataCard } from './components/MetadataCard';
import { PromptEditorPanel } from './components/PromptEditorPanel';
import { ReferenceAssetsPanel } from './components/ReferenceAssetsPanel';
import { DryRunFooter } from './components/DryRunFooter';
import { LoadingState, ErrorState } from './components/shared/StateComponents';

// Import utilities
import { classifyReferenceImages } from './utils/imageClassifier';
import { LABELS } from './constants';

export function DryRunDialog({
    open,
    onOpenChange,
    data,
    isLoading,
    onRun
}: DryRunDialogProps) {
    const { success } = useToast();
    const state = useDryRunState(open, data);

    const handleRunClick = () => {
        if (!data || !onRun) return;

        const finalInputs = { ...data.inputs } as Record<string, unknown>;

        // If Grid is enabled, override start image
        if (state.useGridReference && state.gridImageUrl) {
            finalInputs.imageUrl = state.gridImageUrl;
            finalInputs.startImage = state.gridImageUrl;
        }

        onRun({
            ...data,
            prompt: state.editedPrompt,
            inputs: finalInputs
        });
        onOpenChange(false);
    };

    const handleCopyPrompt = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        success(`${label}${LABELS.COPIED}`);
    };

    // Classify images for display
    const classifiedImages = data ? classifyReferenceImages(data.referenceImages, data.inputs) : [];

    if (!data && !isLoading) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-[95vw] w-full">
            <DialogContent className="h-[95vh] max-h-[95vh] flex flex-col p-6 gap-0">
                <DialogHeader className="mb-4 shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                        <Terminal className="w-5 h-5 text-emerald-500" />
                        {LABELS.DIALOG_TITLE}
                    </DialogTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                        {LABELS.DIALOG_SUBTITLE}
                    </p>
                </DialogHeader>

                {/* Metadata Card */}
                {data && (
                    <MetadataCard
                        mediaType={data.mediaType}
                        metadata={data.metadata}
                    />
                )}

                {/* Main Content */}
                {isLoading ? (
                    <LoadingState />
                ) : data?.error ? (
                    <ErrorState error={data.error} />
                ) : data ? (
                    <>
                        {/* Two-column layout */}
                        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-hidden">
                            {/* LEFT: Prompt Editor */}
                            <PromptEditorPanel
                                prompt={state.editedPrompt}
                                onPromptChange={state.setEditedPrompt}
                                systemPrompt={data.systemPrompt}
                                onCopyPrompt={handleCopyPrompt}
                            />

                            {/* RIGHT: Reference Assets */}
                            <ReferenceAssetsPanel
                                gridImageUrl={state.gridImageUrl}
                                useGridReference={state.useGridReference}
                                onToggleGrid={state.setUseGridReference}
                                classifiedImages={classifiedImages}
                            />
                        </div>

                        {/* Footer */}
                        <DryRunFooter
                            data={data}
                            onRun={handleRunClick}
                            onCancel={() => onOpenChange(false)}
                        />
                    </>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
