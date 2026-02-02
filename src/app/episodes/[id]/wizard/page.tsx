"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useStoryWizard } from "@/hooks/useStoryWizard";
import { WizardLayout } from "@/components/wizard/WizardLayout";
import { ResourceStep } from "@/components/wizard/ResourceStep";
import { SceneStep } from "@/components/wizard/SceneStep";
import { PanelStep } from "@/components/wizard/PanelStep";

interface PageProps {
    params: Promise<{ id: string }>;
}

/**
 * Story wizard page component
 * 
 * Orchestrates the multi-step wizard flow for importing story content,
 * including resource analysis (characters, locations, items), scene splitting,
 * and panel generation.
 */

export default function StoryWizardPage({ params }: PageProps) {
    const { id: episodeId } = use(params);
    const router = useRouter();
    const wizard = useStoryWizard(episodeId);

    /**
     * Handles wizard completion and redirects to story editor
     * Generates panels and redirects to editor on success
     */
    const handleComplete = async (selectedIndices: number[]) => {
        const success = await wizard.generatePanels(selectedIndices);
        if (success) {
            // Redirect to editor (synchronous success, no task tracking needed)
            router.push(`/episodes/${episodeId}/story`);
        }
    };

    /**
     * Renders the appropriate step component based on current wizard step
     */
    const renderStep = () => {
        switch (wizard.currentStep) {
            case 1:
                return (
                    <ResourceStep
                        storyText={wizard.storyText}
                        onStoryTextChange={wizard.setStoryText}
                        characters={wizard.characters}
                        onCharactersChange={wizard.setCharacters}
                        locations={wizard.locations}
                        onLocationsChange={wizard.setLocations}
                        items={wizard.items}
                        onItemsChange={wizard.setItems}
                        characterHints={wizard.characterHints}
                        onCharacterHintsChange={wizard.setCharacterHints}
                        isAnalyzing={wizard.isAnalyzingResources}
                        onAnalyze={wizard.analyzeResources}
                        onNext={wizard.nextStep}
                    />
                );
            case 2:
                return (
                    <SceneStep
                        scenes={wizard.scenes}
                        onScenesChange={wizard.setScenes}
                        isSplitting={wizard.isSplittingScenes}
                        onSplit={wizard.splitScenes}
                        onNext={wizard.nextStep}
                        onBack={wizard.prevStep}
                    />
                );
            case 3:
                return (
                    <PanelStep
                        scenes={wizard.scenes}
                        isGenerating={wizard.isGeneratingPanels}
                        onGenerate={handleComplete}
                        onBack={wizard.prevStep}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <WizardLayout
            currentStep={wizard.currentStep}
            error={wizard.error}
            errorCode={wizard.errorCode}
            onErrorDismiss={() => wizard.setError(null)}
        >
            {renderStep()}
        </WizardLayout>
    );
}
