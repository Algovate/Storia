"use client";

import { useState } from "react";
import { Book, Layers, ScrollText, ChevronRight, ChevronDown } from "lucide-react";
import { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { SourceMaterialPanel } from "../novel/SourceMaterialPanel";
import { ArcPlanner } from "../novel/ArcPlanner";
import { StoryBibleCard } from "../novel/StoryBibleCard";
import { cn } from "@/lib/infra/utils";

interface PlanningContextSidebarProps {
    seriesId: string;
    chapters: ParsedChapter[];
    arcs: StoryArc[];
    storyBible: any;
    // Actions from useNovelData
    isUploading: boolean;
    uploadStatus?: string;
    onFileUpload: (file: File) => Promise<void>;
    isAnalyzing: boolean;
    analysisStatus?: string;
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
    uploadStatus,
    onFileUpload,
    isAnalyzing,
    analysisStatus,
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
        <div className="h-full flex flex-col bg-muted/10 border-r overflow-hidden">
            <div className="p-4 border-b bg-background/50 backdrop-blur-sm shrink-0">
                <h3 className="font-semibold text-lg tracking-tight">创作上下文</h3>
                <p className="text-xs text-muted-foreground">原著、大纲与设定</p>
            </div>

            <div className="flex-1 flex flex-col gap-1 p-2 overflow-hidden">
                {/* Source Material Section - Flex Grow to fill space */}
                <CollapsibleSection
                    id="source"
                    title="原著内容"
                    icon={<Book className="w-4 h-4" />}
                    isExpanded={expandedSections.has("source")}
                    onToggle={() => toggleSection("source")}
                    className="flex-1 flex flex-col min-h-0"
                    contentClassName="flex-1 flex flex-col min-h-0 p-0"
                >
                    <SourceMaterialPanel
                        seriesId={seriesId}
                        chapters={chapters}
                        isUploading={isUploading}
                        uploadStatus={uploadStatus}
                        onFileUpload={onFileUpload}
                        storyBible={storyBible}
                        isAnalyzing={isAnalyzing}
                        analysisStatus={analysisStatus}
                        onAnalyze={onAnalyze}
                        onClear={onClear}
                        hideStoryBible={true}
                        className="h-full border-0 shadow-none rounded-none"
                    />
                </CollapsibleSection>

                {/* Arcs Section */}
                <CollapsibleSection
                    id="arcs"
                    title="剧情篇章"
                    icon={<Layers className="w-4 h-4" />}
                    isExpanded={expandedSections.has("arcs")}
                    onToggle={() => toggleSection("arcs")}
                    className="shrink-0"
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
                    className="shrink-0"
                    contentClassName="max-h-[30vh] overflow-y-auto"
                >
                    <StoryBibleCard
                        storyBible={storyBible}
                        isAnalyzing={isAnalyzing}
                        analysisStatus={analysisStatus}
                        onAnalyze={onAnalyze}
                    />
                </CollapsibleSection>
            </div>
        </div>
    );
}

function CollapsibleSection({
    id,
    title,
    icon,
    isExpanded,
    onToggle,
    children,
    className,
    contentClassName
}: {
    id: string;
    title: string;
    icon: React.ReactNode;
    isExpanded: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    className?: string;
    contentClassName?: string;
}) {
    return (
        <div className={cn("border rounded-lg bg-background overflow-hidden shadow-sm transition-all", className)}>
            <button
                onClick={onToggle}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors shrink-0"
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
                <div className={cn("border-t bg-card/50", contentClassName || "p-3")}>
                    {children}
                </div>
            )}
        </div>
    );
}
