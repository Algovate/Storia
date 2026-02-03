import { Button, CardHeader, CardTitle } from "@/components/ui";
import { Sparkles, X } from "lucide-react";

interface ReferenceGuideHeaderProps {
    totalMissing: number;
    onDismiss: () => void;
}

export function ReferenceGuideHeader({ totalMissing, onDismiss }: ReferenceGuideHeaderProps) {
    return (
        <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-medium">需要生成参考图</CardTitle>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onDismiss}
                    className="h-6 w-6 p-0"
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
                发现 {totalMissing} 个资源缺少参考图，建议先生成以确保视觉一致性
            </p>
        </CardHeader>
    );
}
