import { cn } from "@/lib/infra/utils";

interface ScriptViewerProps {
    scriptText: string; // Keep prop name for backward compatibility, but it's actually storySummary
    className?: string;
}

export function ScriptViewer({ scriptText, className }: ScriptViewerProps) {
    if (!scriptText) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                <p>暂无故事概要</p>
                <p className="text-sm opacity-70 mt-2">请尝试重新解析或联系管理员</p>
            </div>
        );
    }

    return (
        <div className={cn("w-full h-full overflow-y-auto custom-scrollbar bg-white dark:bg-zinc-950", className)}>
            <div className="max-w-[800px] mx-auto py-16 px-12 min-h-full">
                <div className="mb-4 text-sm text-muted-foreground">故事概要（用于分镜生成的上下文参考）</div>
                <pre className="whitespace-pre-wrap font-mono text-base leading-relaxed text-foreground/90">
                    {scriptText}
                </pre>
            </div>
        </div>
    );
}
