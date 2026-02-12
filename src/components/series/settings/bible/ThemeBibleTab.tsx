import { Sparkles } from "lucide-react";

interface ThemeBibleTabProps {
    centralTheme: string;
    thematicMotifs: string;
    onChange: (field: string, value: string) => void;
}

export function ThemeBibleTab({
    centralTheme,
    thematicMotifs,
    onChange,
}: ThemeBibleTabProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-full animate-in fade-in duration-500">
            {/* Left: Central Theme & Context */}
            <div className="flex flex-col justify-center space-y-8 p-8 rounded-xl border bg-card/30">
                <div className="text-center space-y-6">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10">
                        <Sparkles className="w-6 h-6 text-primary" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-sm font-medium uppercase tracking-widest text-muted-foreground">核心主题</h3>
                        <textarea
                            value={centralTheme || ""}
                            onChange={e => onChange("centralTheme", e.target.value)}
                            placeholder="输入核心主题..."
                            rows={2}
                            className="w-full text-center text-4xl font-bold bg-transparent border-none focus:ring-0 placeholder:text-muted-foreground/20 leading-tight resize-none overflow-hidden"
                            style={{ fieldSizing: "content" } as any}
                        />
                    </div>
                </div>
                <div className="text-sm text-muted-foreground/60 leading-relaxed text-center max-w-sm mx-auto">
                    <p>探讨的核心议题。它应该是故事的灵魂，贯穿于每一个冲突与抉择之中。</p>
                    <p className="mt-2">示例：成长的代价、科技与人性的边界、爱与牺牲。</p>
                </div>
            </div>

            {/* Right: Motifs */}
            <div className="flex flex-col h-full rounded-xl border bg-card p-6">
                <div className="flex items-center gap-2 mb-4 text-muted-foreground">
                    <span className="text-xs font-bold uppercase tracking-wider">主题母题 (Thematic Motifs)</span>
                </div>
                <textarea
                    value={thematicMotifs || ""}
                    onChange={e => onChange("thematicMotifs", e.target.value)}
                    placeholder="列出故事中反复使用的符号、意象..."
                    className="flex-1 w-full bg-transparent border-none p-0 text-base leading-relaxed resize-none focus:ring-0 placeholder:text-muted-foreground/30 font-serif"
                />
            </div>
        </div>
    );
}
