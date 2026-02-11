import React, { useState, useMemo } from 'react';
import { ProgressStepper, WorkflowStep } from './ProgressStepper';
import { ContextSidebar } from './ContextSidebar';
import {
    NovelUploadStep,
    DeepAnalysisStep,
    ArcPlanningStep,
    EpisodePlanningStep,
    EpisodeCreationStep,
} from './steps';
import { ChapterViewerDialog } from '../novel/ChapterViewerDialog';
import { SeriesBiblePanel } from '../settings/SeriesBiblePanel';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { ParsedChapter, StoryArc, StoryKnowledgeBase } from '@/lib/ai/story/types';
import { EpisodeBrief } from '@/types/planning';

interface Episode {
    id: string;
    title: string;
    seriesId: string;
    status: string;
    createdAt: string;
}

interface PlanningWorkflowProps {
    seriesId: string;
    chapters?: ParsedChapter[];
    storyBible?: StoryKnowledgeBase;
    arcs?: StoryArc[];
    briefs?: EpisodeBrief[];
    episodes?: Episode[];
    onUploadNovel?: () => void;
    onStartAnalysis?: () => void;
    onPlanArcs?: () => void;
    onPlanEpisodes?: (arcId: string) => void;
    onEditBrief?: (brief: EpisodeBrief) => void;
    onDeleteBrief?: (briefId: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
    onBulkCreateEpisodes?: (briefIds: string[]) => void;
}

export function PlanningWorkflow({
    seriesId,
    chapters,
    storyBible,
    arcs,
    briefs = [],
    episodes = [],
    onUploadNovel,
    onStartAnalysis,
    onPlanArcs,
    onPlanEpisodes,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onBulkCreateEpisodes,
}: PlanningWorkflowProps) {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisProgress, setAnalysisProgress] = useState(0);
    const [selectedArcId, setSelectedArcId] = useState<string>();
    const [showReader, setShowReader] = useState(false);
    const [showBibleDialog, setShowBibleDialog] = useState(false);
    const [analysisStatus, setAnalysisStatus] = useState("准备开始分析...");

    // Define workflow steps
    const steps: WorkflowStep[] = useMemo(() => {
        const hasChapters = !!(chapters && chapters.length > 0);
        const hasStoryBible = !!storyBible;
        const hasArcs = !!(arcs && arcs.length > 0);
        const hasBriefs = briefs.length > 0;
        const hasEpisodes = episodes.length > 0;

        return [
            {
                id: 'upload',
                name: '上传小说',
                description: '上传并解析章节',
                completed: hasChapters,
            },
            {
                id: 'analysis',
                name: '深度分析',
                description: '生成Story Bible',
                completed: hasStoryBible,
            },
            {
                id: 'arcs',
                name: '规划Arc',
                description: '划分剧情篇章',
                completed: hasArcs,
            },
            {
                id: 'episodes',
                name: '规划分集',
                description: '生成Episode Brief',
                completed: hasBriefs,
            },
            {
                id: 'create',
                name: '创建剧集',
                description: '开始制作',
                completed: hasEpisodes,
            },
        ];
    }, [chapters, storyBible, arcs, briefs, episodes]);

    // State for manual navigation overrides
    const [overrideStep, setOverrideStep] = useState<number | null>(null);

    // Determine current step (calculated from completion status)
    const calculatedStep = useMemo(() => {
        for (let i = 0; i < steps.length; i++) {
            if (!steps[i].completed) {
                return i;
            }
        }
        return steps.length - 1;
    }, [steps]);

    // effective step is override or calculated
    const currentStep = overrideStep !== null ? overrideStep : calculatedStep;

    // Handle step click
    const handleStepClick = (stepIndex: number) => {
        setOverrideStep(stepIndex);
    };

    // Handle start analysis
    const handleStartAnalysis = async () => {
        setIsAnalyzing(true);
        setAnalysisProgress(0);
        setAnalysisStatus("正在抽取关键章节样本...");

        // Simulate progress up to 90%
        const interval = setInterval(() => {
            setAnalysisProgress((prev) => {
                if (prev >= 90) {
                    setAnalysisStatus("正在生成 Story Bible 最终报告...");
                    return 90; // Stall at 90% until actual completion
                }

                // Update status message based on progress
                if (prev < 20) setAnalysisStatus("正在抽取关键章节样本...");
                else if (prev < 40) setAnalysisStatus("正在深度分析剧情脉络...");
                else if (prev < 60) setAnalysisStatus("正在构建人物性格侧写与关系网...");
                else if (prev < 80) setAnalysisStatus("正在梳理世界观设定与核心冲突...");
                else setAnalysisStatus("正在生成 Story Bible 最终报告...");

                // Slower increment: 500ms * 20 steps approx 10s to get to 90%
                return prev + 5;
            });
        }, 800);

        // Call actual API
        if (onStartAnalysis) {
            try {
                await onStartAnalysis();
                // Analysis complete
                setAnalysisProgress(100);
                setAnalysisStatus("分析完成！");
                setTimeout(() => {
                    clearInterval(interval);
                    setIsAnalyzing(false);
                }, 500); // Short delay to show 100%
            } catch (error) {
                console.error('Analysis failed:', error);
                setIsAnalyzing(false);
            } finally {
                clearInterval(interval);
            }
        } else {
            // Demo mode: just finish normally if no callback
            clearInterval(interval);
            setAnalysisProgress(100);
            setAnalysisStatus("分析完成！");
            setTimeout(() => setIsAnalyzing(false), 500);
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Progress Stepper */}
            <ProgressStepper
                steps={steps}
                currentStep={currentStep}
                onStepClick={handleStepClick}
            />

            {/* Main Content Area */}
            <div className="flex flex-1 overflow-hidden">
                {/* Context Sidebar */}
                <ContextSidebar
                    chapters={chapters}
                    arcs={arcs}
                    storyBible={storyBible}
                />

                {/* Step Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                    <div className="max-w-4xl mx-auto">
                        {/* Step 1: Upload Novel */}
                        {currentStep === 0 && (
                            <NovelUploadStep
                                chapters={chapters}
                                onUploadClick={onUploadNovel}
                                onViewOriginal={() => setShowReader(true)}
                                onNext={() => handleStepClick(1)}
                            />
                        )}

                        {/* Step 2: Deep Analysis */}
                        {currentStep === 1 && (
                            <DeepAnalysisStep
                                storyBible={storyBible}
                                isAnalyzing={isAnalyzing}
                                analysisProgress={analysisProgress}
                                statusMessage={analysisStatus}
                                onStartAnalysis={handleStartAnalysis}
                                onSkip={() => handleStepClick(2)}
                                onViewDetails={() => setShowBibleDialog(true)}
                                onNext={() => handleStepClick(2)}
                            />
                        )}

                        {/* Step 3: Arc Planning */}
                        {currentStep === 2 && (
                            <ArcPlanningStep
                                arcs={arcs}
                                onPlanArcs={onPlanArcs}
                                onCreateArc={() => console.log('Create arc')}
                                onPlanEpisodes={(arcId) => {
                                    setSelectedArcId(arcId);
                                    console.log('Plan episodes for:', arcId);
                                }}
                            />
                        )}

                        {/* Step 4: Episode Planning */}
                        {currentStep === 3 && (
                            <EpisodePlanningStep
                                selectedArcId={selectedArcId}
                                selectedArcName={arcs?.find(a => a.id === selectedArcId)?.name}
                                briefs={briefs.filter(b => b.arcId === selectedArcId)}
                                onPlanEpisodes={onPlanEpisodes}
                                onEditBrief={onEditBrief}
                                onDeleteBrief={onDeleteBrief}
                                onCreateEpisode={onCreateEpisode}
                                onBulkCreate={onBulkCreateEpisodes}
                                onBackToArcs={() => setSelectedArcId(undefined)}
                            />
                        )}

                        {/* Step 5: Create Episodes */}
                        {currentStep === 4 && (
                            <EpisodeCreationStep
                                episodes={episodes}
                                briefs={briefs}
                                onViewEpisode={(episodeId) => console.log('View episode:', episodeId)}
                                onBackToBriefs={() => console.log('Back to briefs')}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Novel Reader Dialog */}
            {chapters && (
                <ChapterViewerDialog
                    open={showReader}
                    onOpenChange={setShowReader}
                    chapters={chapters}
                    storyBible={storyBible}
                />
            )}

            {/* Story Bible Dialog */}
            <Dialog open={showBibleDialog} onOpenChange={setShowBibleDialog}>
                <DialogContent className="max-w-4xl h-[80vh] overflow-y-auto">
                    <SeriesBiblePanel seriesId={seriesId} />
                </DialogContent>
            </Dialog>
        </div>
    );
}
