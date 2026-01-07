import { Upload, Loader2 } from "lucide-react";

interface FrameUploadButtonProps {
    onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    isLoading: boolean;
    type: 'start' | 'end';
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    icon?: React.ReactNode;
    label?: string;
}

/**
 * Upload button tile for start or end frames
 */
export function FrameUploadButton({
    onUpload,
    isLoading,
    type,
    fileInputRef,
    icon,
    label,
}: FrameUploadButtonProps) {
    const defaultIcon = <Upload className="h-5 w-5 opacity-70" />;
    const defaultLabel = type === 'start' ? '上传' : '上传';

    const handleClick = () => {
        if (!isLoading) {
            fileInputRef.current?.click();
        }
    };

    return (
        <>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onUpload}
                className="hidden"
            />
            <button
                onClick={handleClick}
                disabled={isLoading}
                className="relative aspect-video rounded-md border-2 border-dashed hover:border-primary/50 hover:bg-accent/50 transition-colors flex flex-col items-center justify-center gap-2 text-muted-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                    icon || defaultIcon
                )}
                <span className="text-[11px] font-medium">
                    {label || defaultLabel}
                </span>
            </button>
        </>
    );
}
