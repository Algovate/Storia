import React, { useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen, Film, Sparkles } from 'lucide-react';
import { ParsedChapter, StoryArc, StoryKnowledgeBase } from '@/lib/ai/story/types';

interface ContextSidebarProps {
    chapters?: ParsedChapter[];
    arcs?: StoryArc[];
    storyBible?: StoryKnowledgeBase;
}

interface SectionProps {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    defaultOpen?: boolean;
    children: React.ReactNode;
    className?: string;
    contentClassName?: string;
}

function CollapsibleSection({ title, icon: Icon, defaultOpen = true, children, className, contentClassName }: SectionProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div className={`border-b border-gray-200 last:border-b-0 flex flex-col transition-all ${className || ''}`}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors shrink-0"
            >
                <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-700">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                )}
            </button>
            {isOpen && (
                <div className={`${contentClassName || 'px-4 py-2 pb-4'}`}>
                    {children}
                </div>
            )}
        </div>
    );
}

export function ContextSidebar({ chapters, arcs, storyBible }: ContextSidebarProps) {
    return (
        <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 shrink-0">
                <h2 className="text-sm font-semibold text-gray-900">创作上下文</h2>
                <p className="text-xs text-gray-500 mt-1">当前项目的所有资源</p>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Original Content - Flex Grow */}
                {chapters && chapters.length > 0 && (
                    <CollapsibleSection
                        title="原著内容"
                        icon={BookOpen}
                        className="flex-1 flex flex-col min-h-0"
                        contentClassName="flex-1 flex flex-col min-h-0 p-0"
                    >
                        <div className="space-y-2 flex flex-col h-full">
                            <div className="px-4 pt-4 pb-2 shrink-0">
                                <div className="text-xs text-gray-500">
                                    章节数: {chapters.length}
                                </div>
                                <div className="text-xs text-gray-500">
                                    总字数: {chapters.reduce((sum, ch) => sum + ch.wordCount, 0).toLocaleString()}
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto px-2 pb-2">
                                {chapters.map((chapter, index) => (
                                    <div
                                        key={chapter.id}
                                        className="text-xs text-gray-600 p-2 rounded hover:bg-gray-50 cursor-pointer truncate"
                                        title={chapter.title}
                                    >
                                        {index + 1}. {chapter.title}
                                        <span className="text-gray-400 ml-2">
                                            ({chapter.wordCount.toLocaleString()}字)
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CollapsibleSection>
                )}

                {/* Story Arcs */}
                {arcs && arcs.length > 0 && (
                    <CollapsibleSection title="剧情篇章" icon={Film} className="shrink-0">
                        <div className="space-y-2 px-4 py-2 pb-4">
                            {arcs.map((arc, index) => (
                                <div
                                    key={arc.id}
                                    className="p-2 rounded border border-gray-200 hover:border-blue-300 cursor-pointer transition-colors"
                                >
                                    <div className="text-sm font-medium text-gray-900 truncate" title={arc.name}>
                                        {index + 1}. {arc.name}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-1">
                                        {arc.chapterIds?.length || 0} 章节 · {arc.suggestedEpisodes || 0} 集
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CollapsibleSection>
                )}

                {/* Story Bible */}
                {storyBible && (
                    <CollapsibleSection title="世界观设定" icon={Sparkles} defaultOpen={false} className="shrink-0">
                        <div className="space-y-3 px-4 py-2 pb-4">
                            {storyBible.seriesSummary && (
                                <div>
                                    <div className="text-xs font-medium text-gray-700 mb-1">系列概述</div>
                                    <div className="text-xs text-gray-600 line-clamp-3">
                                        {typeof storyBible.seriesSummary === 'string'
                                            ? storyBible.seriesSummary
                                            : storyBible.seriesSummary.logline}
                                    </div>
                                </div>
                            )}
                            {storyBible.characters && storyBible.characters.length > 0 && (
                                <div>
                                    <div className="text-xs font-medium text-gray-700 mb-1">
                                        主要角色 ({storyBible.characters.length})
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                        {storyBible.characters.slice(0, 5).map((char, index) => (
                                            <span
                                                key={index}
                                                className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded"
                                            >
                                                {char.name}
                                            </span>
                                        ))}
                                        {storyBible.characters.length > 5 && (
                                            <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">
                                                +{storyBible.characters.length - 5}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </CollapsibleSection>
                )}

                {/* Empty State */}
                {(!chapters || chapters.length === 0) && (!arcs || arcs.length === 0) && !storyBible && (
                    <div className="p-6 text-center text-sm text-gray-400">
                        暂无创作上下文
                        <br />
                        请先上传小说
                    </div>
                )}
            </div>
        </div>
    );
}
