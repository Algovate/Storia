"use client";

import { useState } from "react";
import { Book, Layers, ScrollText, ChevronRight, ChevronDown } from "lucide-react";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { SourceMaterialPanel } from "../novel/SourceMaterialPanel";
import { ArcPlanner } from "../novel/ArcPlanner";
import { StoryBibleCard } from "../novel/StoryBibleCard";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/infra/utils";

interface PlanningContextSidebarProps {
    seriesId: string;
    chapters: ParsedChapter[];
    arcs: StoryArc[];
    storyBible: any;
    // Actions from useNovelData
    isUploading: boolean;
    onFileUpload: (file: File) => Promise<void>;
    isAnalyzing: boolean;
    onAnalyze: () => Promise<void>;
    onClear?: () => Promise<void>;
    // Actions from useArcPlanning (passed via parent or direct?)
    // Actually ArcPlanner takes `onArcsUpdated` etc.
    // We need to pass these through.
    onArcsUpdated: (arcs: StoryArc[]) => void;
    onEpisodesGenerated?: () => void;
}

type SectionId = "source" | "arcs" | "bible";

export function PlanningContextSidebar({
    seriesId,
    chapters,
    arcs,
    storyBible,
    isUploading,
    onFileUpload,
    isAnalyzing,
    onAnalyze,
    onClear,
    onArcsUpdated,
    onEpisodesGenerated
}: PlanningContextSidebarProps) {
    const [expandedSections, setExpandedSections] = useState<Set<SectionId>>(new Set(["source", "arcs"]));

    const toggleSection = (id: SectionId) => {
        const newSet = new Set(expandedSections);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setExpandedSections(newSet);
    };

    return (
        <div className="h-full flex flex-col bg-muted/10 border-r">
            <div className="p-4 border-b bg-background/50 backdrop-blur-sm">
                <h3 className="font-semibold text-lg tracking-tight">创作上下文</h3>
                <p className="text-xs text-muted-foreground">原著、大纲与设定</p>
            </div>

            <ScrollArea className="flex-1">
                <div className="flex flex-col gap-1 p-2">
                    {/* Source Material Section */}
                    <CollapsibleSection
                        id="source"
                        title="原著内容"
                        icon={<Book className="w-4 h-4" />}
                        isExpanded={expandedSections.has("source")}
                        onToggle={() => toggleSection("source")}
                    >
                        <SourceMaterialPanel
                            seriesId={seriesId}
                            chapters={chapters}
                            isUploading={isUploading}
                            onFileUpload={onFileUpload}
                            storyBible={storyBible}
                            isAnalyzing={isAnalyzing}
                            onAnalyze={onAnalyze}
                            onClear={onClear}
                            hideStoryBible={true}
                        // We might need to adjust SourceMaterialPanel to fit better in sidebar
                        // For now, it should be responsive enough.
                        // Ideally we hide the "StoryBibleCard" inside it if we are showing it separately?
                        // Actually SourceMaterialPanel *contains* functionality to show chapters.
                        // Let's keep it as is for now.
                        />
                    </CollapsibleSection>

                    {/* Arcs Section */}
                    <CollapsibleSection
                        id="arcs"
                        title="剧情篇章"
                        icon={<Layers className="w-4 h-4" />}
                        isExpanded={expandedSections.has("arcs")}
                        onToggle={() => toggleSection("arcs")}
                    >
                        <ArcPlanner
                            seriesId={seriesId}
                            chapters={chapters}
                            initialArcs={arcs}
                            onArcsUpdated={onArcsUpdated}
                            onEpisodesGenerated={onEpisodesGenerated}
                            storyBible={storyBible}
                            compact={true}
                        />
                    </CollapsibleSection>

                    {/* Story Bible Section (Independent View) */}
                    <CollapsibleSection
                        id="bible"
                        title="世界观与设定"
                        icon={<ScrollText className="w-4 h-4" />}
                        isExpanded={expandedSections.has("bible")}
                        onToggle={() => toggleSection("bible")}
                    >
                        <StoryBibleCard
                            storyBible={storyBible}
                            isAnalyzing={isAnalyzing}
                            onAnalyze={onAnalyze}
                        />
                    </CollapsibleSection>
                </div>
            </ScrollArea>
        </div>
    );
}

function CollapsibleSection({
    id,
    title,
    icon,
    isExpanded,
    onToggle,
    children
}: {
    id: string;
    title: string;
    icon: React.ReactNode;
    isExpanded: boolean;
    onToggle: () => void;
    children: React.ReactNode;
}) {
    return (
        <div className="border rounded-lg bg-background overflow-hidden shadow-sm">
            <button
                onClick={onToggle}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors"
            >
                <div className="flex items-center gap-2 font-medium text-sm">
                    {icon}
                    {title}
                </div>
                {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                )}
            </button>
            {isExpanded && (
                <div className="p-3 border-t bg-card/50">
                    {children}
                </div>
            )}
        </div>
    );
}
