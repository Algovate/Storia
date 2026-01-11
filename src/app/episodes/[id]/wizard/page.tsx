"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useStoryWizard } from "@/hooks/useStoryWizard";
import { WizardLayout } from "@/components/wizard/WizardLayout";
import { CharacterStep } from "@/components/wizard/CharacterStep";
import { BeatStep } from "@/components/wizard/BeatStep";
import { SceneStep } from "@/components/wizard/SceneStep";
import { PanelStep } from "@/components/wizard/PanelStep";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default function StoryWizardPage({ params }: PageProps) {
    const { id: episodeId } = use(params);
    const router = useRouter();
    const wizard = useStoryWizard(episodeId);

    const handleComplete = async () => {
        const taskId = await wizard.generatePanels();
        if (taskId) {
            // Redirect to editor with task tracking
            router.push(`/episodes/${episodeId}/story?task=${taskId}`);
        }
    };

    const renderStep = () => {
        switch (wizard.currentStep) {
            case 1:
                return (
                    <CharacterStep
                        storyText={wizard.storyText}
                        onStoryTextChange={wizard.setStoryText}
                        characters={wizard.characters}
                        onCharactersChange={wizard.setCharacters}
                        isAnalyzing={wizard.isAnalyzingCharacters}
                        onAnalyze={wizard.analyzeCharacters}
                        onNext={wizard.nextStep}
                    />
                );
            case 2:
                return (
                    <BeatStep
                        beats={wizard.beats}
                        onBeatsChange={wizard.setBeats}
                        isGenerating={wizard.isGeneratingBeats}
                        onGenerate={wizard.generateBeats}
                        onNext={wizard.nextStep}
                        onBack={wizard.prevStep}
                    />
                );
            case 3:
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
            case 4:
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
            onErrorDismiss={() => wizard.setError(null)}
        >
            {renderStep()}
        </WizardLayout>
    );
}
