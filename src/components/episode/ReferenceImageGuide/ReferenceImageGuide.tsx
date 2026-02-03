"use client";

import { Card, CardContent, Tabs, TabsList, TabsTrigger, TabsContent, Badge } from "@/components/ui";
import type { ReferenceStatus } from "@/types/reference";
import { useReferenceGeneration } from "./hooks/useReferenceGeneration";
import { ReferenceGuideHeader } from "./components/ReferenceGuideHeader";
import { ReferenceGuideFooter } from "./components/ReferenceGuideFooter";
import { ReferenceList } from "./components/ReferenceList";

interface ReferenceImageGuideProps {
    episodeId: string;
    referenceStatus: ReferenceStatus;
    onDismiss: () => void;
    onGenerateComplete?: () => void;
}

export function ReferenceImageGuide({
    episodeId,
    referenceStatus,
    onDismiss,
    onGenerateComplete,
}: ReferenceImageGuideProps) {
    const {
        isGenerating,
        generatingResources,
        completedResources,
        handleBatchGenerate,
        handleGenerateSingle
    } = useReferenceGeneration(episodeId, referenceStatus, onGenerateComplete);

    // Don't show if no missing references
    if (!referenceStatus.hasAnyMissing) {
        return null;
    }

    const totalMissing =
        referenceStatus.characters.missing.length +
        referenceStatus.scenes.missing.length +
        referenceStatus.items.missing.length;

    const getDefaultTab = () => {
        if (referenceStatus.characters.missing.length > 0) return "characters";
        if (referenceStatus.scenes.missing.length > 0) return "scenes";
        if (referenceStatus.items.missing.length > 0) return "items";
        return "characters";
    };

    const getBadge = (count: number) => {
        if (count === 0) return null;
        return (
            <Badge variant="error" className="ml-1 h-4 px-1 text-[10px]">
                {count}
            </Badge>
        );
    };

    return (
        <div className="fixed bottom-4 right-4 z-50 w-96 animate-in slide-in-from-bottom-4">
            <Card className="border-primary/20 shadow-lg bg-gradient-to-br from-primary/5 to-transparent">
                <ReferenceGuideHeader totalMissing={totalMissing} onDismiss={onDismiss} />

                <CardContent className="p-0">
                    <Tabs defaultValue={getDefaultTab()} className="w-full">
                        <TabsList className="grid w-full grid-cols-3 h-9 bg-muted/50 p-0.5 rounded-lg mx-4 mb-2">
                            <TabsTrigger
                                value="characters"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                角色 {getBadge(referenceStatus.characters.missing.length)}
                            </TabsTrigger>
                            <TabsTrigger
                                value="scenes"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                场景 {getBadge(referenceStatus.scenes.missing.length)}
                            </TabsTrigger>
                            <TabsTrigger
                                value="items"
                                className="text-xs rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm relative"
                            >
                                物品 {getBadge(referenceStatus.items.missing.length)}
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="characters" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            <ReferenceList
                                items={referenceStatus.characters.missing}
                                type="characters"
                                onGenerate={handleGenerateSingle}
                                generatingIds={generatingResources}
                                completedIds={completedResources}
                            />
                        </TabsContent>

                        <TabsContent value="scenes" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            <ReferenceList
                                items={referenceStatus.scenes.missing}
                                type="scenes"
                                onGenerate={handleGenerateSingle}
                                generatingIds={generatingResources}
                                completedIds={completedResources}
                            />
                        </TabsContent>

                        <TabsContent value="items" className="px-4 pb-4 space-y-2 max-h-60 overflow-y-auto">
                            <ReferenceList
                                items={referenceStatus.items.missing}
                                type="items"
                                onGenerate={handleGenerateSingle}
                                generatingIds={generatingResources}
                                completedIds={completedResources}
                            />
                        </TabsContent>
                    </Tabs>

                    <ReferenceGuideFooter
                        totalMissing={totalMissing}
                        isGenerating={isGenerating}
                        onBatchGenerate={handleBatchGenerate}
                        onDismiss={onDismiss}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
