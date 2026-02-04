/**
 * Story Preview Dialog - Shows AI-generated story with options to save or discard
 */
"use client";

import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Loader2, Copy, Check, FileText, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/components/ui";

interface StoryPreviewDialogProps {
    isOpen: boolean;
    onClose: () => void;
    briefTitle?: string;
    episodeNumber: number;
    story?: {
        rawText: string;
        wordCount: number;
        estimatedDuration: number;
    };
    isLoading?: boolean;
    onAccept?: (rawText: string) => void;
    onRegenerate?: () => void;
}

export function StoryPreviewDialog({
    isOpen,
    onClose,
    briefTitle,
    episodeNumber,
    story,
    isLoading = false,
    onAccept,
    onRegenerate,
}: StoryPreviewDialogProps) {
    const toast = useToast();
    const [copied, setCopied] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    const handleCopy = async () => {
        if (!story?.rawText) return;

        try {
            await navigator.clipboard.writeText(story.rawText);
            setCopied(true);
            toast.success("已复制到剪贴板");
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            toast.error("复制失败");
        }
    };

    const handleAccept = () => {
        if (story?.rawText && onAccept) {
            onAccept(story.rawText);
        }
    };

    const formatDuration = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes}分${secs}秒`;
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        AI 生成的剧本
                        {briefTitle && (
                            <span className="text-sm font-normal text-muted-foreground">
                                - {briefTitle}
                            </span>
                        )}
                    </DialogTitle>
                    <DialogDescription>
                        第 {episodeNumber} 集剧本草稿
                        {story && (
                            <span className="ml-2 text-xs">
                                · {story.wordCount} 字 · 约 {formatDuration(story.estimatedDuration)}
                            </span>
                        )}
                    </DialogDescription>
                </DialogHeader>

                {/* Story Content */}
                <div className="flex-1 overflow-hidden flex flex-col">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 space-y-4">
                            <Loader2 className="h-12 w-12 animate-spin text-primary" />
                            <div className="text-center">
                                <p className="text-sm font-medium">AI 正在创作中...</p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    正在基于系列设定和角色库生成完整剧本
                                </p>
                            </div>
                        </div>
                    ) : story ? (
                        <>
                            {/* Stats Bar */}
                            <div className="flex items-center gap-4 px-4 py-3 bg-muted/30 rounded-lg mb-4">
                                <div className="flex items-center gap-1.5 text-xs">
                                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span className="font-medium">{story.wordCount}</span>
                                    <span className="text-muted-foreground">字</span>
                                </div>
                                <div className="h-3 w-px bg-border" />
                                <div className="flex items-center gap-1.5 text-xs">
                                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span className="font-medium">{formatDuration(story.estimatedDuration)}</span>
                                </div>
                                <div className="flex-1" />
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 text-xs"
                                    onClick={handleCopy}
                                >
                                    {copied ? (
                                        <>
                                            <Check className="h-3 w-3 mr-1" />
                                            已复制
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3 w-3 mr-1" />
                                            复制
                                        </>
                                    )}
                                </Button>
                            </div>

                            {/* Story Text */}
                            <div className="flex-1 overflow-y-auto">
                                <div className="prose prose-sm dark:prose-invert max-w-none px-4">
                                    <div
                                        className={`whitespace-pre-wrap ${!isExpanded && story.rawText.length > 1000 ? 'line-clamp-[20]' : ''}`}
                                    >
                                        {story.rawText}
                                    </div>
                                    {!isExpanded && story.rawText.length > 1000 && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="mt-2 w-full"
                                            onClick={() => setIsExpanded(true)}
                                        >
                                            <ChevronDown className="h-4 w-4 mr-1" />
                                            展开全文
                                        </Button>
                                    )}
                                    {isExpanded && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="mt-2 w-full sticky bottom-0 bg-background/95 backdrop-blur"
                                            onClick={() => setIsExpanded(false)}
                                        >
                                            <ChevronUp className="h-4 w-4 mr-1" />
                                            收起
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center justify-center py-16 text-muted-foreground">
                            暂无内容
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <DialogFooter className="flex-row justify-between sm:justify-between border-t pt-4">
                    <div className="flex gap-2">
                        {onRegenerate && story && (
                            <Button
                                variant="outline"
                                onClick={onRegenerate}
                                disabled={isLoading}
                            >
                                重新生成
                            </Button>
                        )}
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            onClick={onClose}
                            disabled={isLoading}
                        >
                            取消
                        </Button>
                        {story && onAccept && (
                            <Button
                                onClick={handleAccept}
                                disabled={isLoading}
                            >
                                采用此剧本
                            </Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
