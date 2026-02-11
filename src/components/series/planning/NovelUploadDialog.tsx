/**
 * Dialog component for uploading novel files
 * Wraps the existing NovelUploadZone in a modal dialog
 */
"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { NovelUploadZone } from "@/components/series/novel/NovelUploadZone";

interface NovelUploadDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isUploading: boolean;
    onFileUpload: (file: File) => void;
}

export function NovelUploadDialog({
    open,
    onOpenChange,
    isUploading,
    onFileUpload,
}: NovelUploadDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>上传小说文件</DialogTitle>
                    <DialogDescription>
                        上传 .txt 或 .md 格式的小说文件，AI 将自动识别章节结构
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4">
                    <NovelUploadZone
                        isUploading={isUploading}
                        onFileUpload={onFileUpload}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
