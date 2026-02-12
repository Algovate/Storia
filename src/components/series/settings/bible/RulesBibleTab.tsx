import { Scroll } from "lucide-react";

interface RulesBibleTabProps {
    narrativeRules: string;
    toneSpectrum: string;
    onChange: (field: string, value: string) => void;
}

export function RulesBibleTab({
    narrativeRules,
    toneSpectrum,
    onChange,
}: RulesBibleTabProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full animate-in fade-in duration-500">
            {/* Left: Narrative Rules (Code Style) */}
            <div className="flex flex-col h-full rounded-xl border bg-muted/40 p-0 relative group overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/20">
                    <div className="flex items-center gap-2">
                        <Scroll className="w-4 h-4 text-primary" />
                        <span className="text-xs font-mono font-medium text-muted-foreground">rules.md</span>
                    </div>
                    <div className="flex gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-400/20" />
                        <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/20" />
                        <div className="w-2.5 h-2.5 rounded-full bg-green-400/20" />
                    </div>
                </div>
                <textarea
                    value={narrativeRules || ""}
                    onChange={e => onChange("narrativeRules", e.target.value)}
                    placeholder="// Defining narrative constraints...
// - POV: Third Limited
// - Tense: Past"
                    className="flex-1 w-full bg-transparent border-none p-4 font-mono text-sm leading-relaxed resize-none focus:ring-0 placeholder:text-muted-foreground/30"
                    spellCheck={false}
                />
            </div>

            {/* Right: Tone Spectrum */}
            <div className="flex flex-col gap-4 h-full">
                <div className="flex-1 rounded-xl border bg-card p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">基调光谱 (Tone Spectrum)</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-slate-800 via-violet-500 to-amber-200 opacity-80 mb-6" />

                    <textarea
                        value={toneSpectrum || ""}
                        onChange={e => onChange("toneSpectrum", e.target.value)}
                        placeholder="描述故事的情绪基调范围..."
                        className="flex-1 w-full bg-transparent border-none p-0 text-base leading-relaxed resize-none focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>

                {/* Pro Tip / Info Card */}
                <div className="p-4 rounded-xl border bg-primary/5 text-primary/80 text-xs leading-relaxed">
                    <strong>💡 提示:</strong> 明确的基调范围有助于生成更一致的风格化描写。 AI 将参考此设定来调整生成内容的用词色彩。
                </div>
            </div>
        </div>
    );
}
