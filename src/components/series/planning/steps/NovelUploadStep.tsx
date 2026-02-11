import React from 'react';
import { BookOpen, Upload, AlertCircle } from 'lucide-react';
import { StatusCard } from '../StatusCard';
import { Button } from '@/components/ui/Button';
import { ParsedChapter } from '@/lib/ai/story/types';

interface NovelUploadStepProps {
    chapters?: ParsedChapter[];
    onUploadClick?: () => void;
    onViewOriginal?: () => void;
    onNext?: () => void;
}

export function NovelUploadStep({ chapters, onUploadClick, onViewOriginal, onNext }: NovelUploadStepProps) {
    const hasChapters = chapters && chapters.length > 0;
    const totalWords = hasChapters ? chapters.reduce((sum, ch) => sum + ch.wordCount, 0) : 0;

    if (!hasChapters) {
        return (
            <StatusCard
                title="上传小说"
                icon={Upload}
                status="pending"
                statusText="未上传"
            >
                <div className="text-center py-8">
                    <Upload className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">还未上传小说</p>
                    <p className="text-sm text-gray-500">请上传 TXT 格式的小说文件开始创作</p>
                </div>
                <div className="mt-4 flex justify-center">
                    <Button onClick={onUploadClick} size="lg">
                        <Upload className="w-4 h-4 mr-2" />
                        上传小说
                    </Button>
                </div>
            </StatusCard>
        );
    }

    return (
        <StatusCard
            title="原著内容"
            icon={BookOpen}
            status="success"
            statusText="✅ 已上传"
            actions={
                <>
                    <Button variant="outline" onClick={onUploadClick}>
                        重新上传
                    </Button>
                    <Button variant="outline" onClick={onViewOriginal}>
                        查看原文
                    </Button>
                    {onNext && (
                        <Button onClick={onNext} className="ml-2">
                            下一步：深度分析
                        </Button>
                    )}
                </>
            }
        >
            <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="text-center p-3 bg-white rounded border border-gray-200">
                    <div className="text-2xl font-bold text-gray-900">{chapters.length}</div>
                    <div className="text-xs text-gray-500 mt-1">章节数</div>
                </div>
                <div className="text-center p-3 bg-white rounded border border-gray-200">
                    <div className="text-2xl font-bold text-gray-900">
                        {totalWords.toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">总字数</div>
                </div>
                <div className="text-center p-3 bg-white rounded border border-gray-200">
                    <div className="text-2xl font-bold text-gray-900">
                        {Math.round(totalWords / chapters.length).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">平均字数</div>
                </div>
            </div>

            <div>
                <div className="text-sm font-medium text-gray-700 mb-2">📋 章节列表:</div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                    {chapters.map((chapter, index) => (
                        <div
                            key={chapter.id}
                            className="flex items-center justify-between p-3 bg-white rounded border border-gray-200 hover:border-blue-300 transition-colors"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-gray-500">#{index + 1}</span>
                                    <span className="font-medium text-gray-900 truncate">{chapter.title}</span>
                                </div>
                            </div>
                            <div className="text-sm text-gray-500 ml-4">
                                {chapter.wordCount.toLocaleString()} 字
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </StatusCard>
    );
}
