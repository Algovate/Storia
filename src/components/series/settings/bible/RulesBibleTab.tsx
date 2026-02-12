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
        <div className="grid h-full grid-cols-12 gap-6 animate-in fade-in duration-500">
            <div className="col-span-12 lg:col-span-8">
                <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-muted/40">
                    <div className="flex items-center justify-between border-b bg-muted/20 px-4 py-3">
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
// - Tense: Past
// - 禁止上帝视角旁白
// - 关键反转前必须埋设伏笔"
                        className="h-full min-h-[420px] w-full flex-1 resize-none border-none bg-transparent p-5 font-mono text-sm leading-7 focus:ring-0 placeholder:text-muted-foreground/30"
                        spellCheck={false}
                    />
                </div>
            </div>

            <div className="col-span-12 flex h-full flex-col gap-4 lg:col-span-4">
                <div className="flex flex-1 flex-col rounded-xl border bg-card p-5">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            基调光谱
                        </span>
                    </div>
                    <div className="mt-3 h-1.5 w-full rounded-full bg-gradient-to-r from-slate-800 via-violet-500 to-amber-200 opacity-80" />
                    <p className="mt-3 text-xs leading-6 text-muted-foreground">
                        定义情绪范围、语言强度与节奏变化，约束不同章节的表现一致性。
                    </p>
                    <textarea
                        value={toneSpectrum || ""}
                        onChange={e => onChange("toneSpectrum", e.target.value)}
                        placeholder="描述故事的情绪基调范围..."
                        className="mt-4 flex-1 w-full resize-none border-none bg-transparent p-0 text-sm leading-7 focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>

                <div className="rounded-xl border bg-primary/5 p-4 text-xs leading-7 text-primary/85">
                    <strong>提示：</strong>
                    将“必须遵守的叙事规则”写成可检查的条款，例如视角限制、冲突节奏、反转条件。
                    这会显著降低批量生成时的风格漂移。
                </div>
            </div>
        </div>
    );
}
