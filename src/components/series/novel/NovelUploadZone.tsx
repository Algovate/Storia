import { useState } from "react";
import { UploadCloud, Loader2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { useToast } from "@/components/ui/Toast";

interface NovelUploadZoneProps {
    isUploading: boolean;
    uploadStatus?: string;
    onFileUpload: (file: File) => void;
}

export function NovelUploadZone({ isUploading, uploadStatus, onFileUpload }: NovelUploadZoneProps) {
    const { error } = useToast();
    const [isDragActive, setIsDragActive] = useState(false);

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragActive(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragActive(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragActive(false);
        const file = e.dataTransfer.files?.[0];
        validateAndUpload(file);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        validateAndUpload(file);
    };

    const validateAndUpload = (file?: File) => {
        if (file && (file.name.endsWith('.txt') || file.name.endsWith('.md'))) {
            onFileUpload(file);
        } else if (file) {
            error("请上传 .txt 或 .md 文件");
        }
    };

    return (
        <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
                "flex-1 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-8 text-center transition-all duration-200 cursor-pointer relative bg-card/50",
                isDragActive
                    ? "border-primary bg-primary/5 scale-[0.99]"
                    : "border-muted-foreground/20 hover:border-primary/50 hover:bg-card"
            )}
            onClick={() => document.getElementById('novel-upload')?.click()}
        >
            <input
                id="novel-upload"
                type="file"
                accept=".txt,.md"
                onChange={handleChange}
                className="hidden"
                disabled={isUploading}
            />
            <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mb-4 text-muted-foreground">
                {isUploading ? (
                    <Loader2 className="w-8 h-8 animate-spin" />
                ) : (
                    <UploadCloud className="w-8 h-8" />
                )}
            </div>
            <h4 className="text-lg font-medium mb-2">
                {uploadStatus || (isUploading ? "正在处理..." : "上传小说文件")}
            </h4>
            <p className="text-sm text-muted-foreground max-w-[200px]">
                {!isUploading && (
                    <>
                        支持 .txt 或 .md 格式<br />
                        AI 将自动识别章节结构
                    </>
                )}
            </p>
        </div>
    );
}
