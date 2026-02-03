import { Button } from "@/components/ui";
import { Loader2, Sparkles } from "lucide-react";

interface ReferenceGuideFooterProps {
    totalMissing: number;
    isGenerating: boolean;
    onBatchGenerate: () => void;
    onDismiss: () => void;
}

export function ReferenceGuideFooter({
    totalMissing,
    isGenerating,
    onBatchGenerate,
    onDismiss
}: ReferenceGuideFooterProps) {
    return (
        <div className="px-4 pb-4 space-y-2 border-t pt-3">
            <Button
                variant="default"
                size="sm"
                onClick={onBatchGenerate}
                disabled={isGenerating}
                className="w-full"
            >
                {isGenerating ? (
                    <>
                        <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        生成中...
                    </>
                ) : (
                    <>
                        <Sparkles className="h-3 w-3 mr-2" />
                        批量生成所有 ({totalMissing})
                    </>
                )}
            </Button>
            <Button
                variant="outline"
                size="sm"
                onClick={onDismiss}
                className="w-full text-xs"
            >
                稍后处理
            </Button>
        </div>
    );
}
