import { BookMarked, Lightbulb, Sparkles, Target } from "lucide-react";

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
    const motifLines = (thematicMotifs || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

    return (
        <div className="grid h-full grid-cols-12 gap-6 animate-in fade-in duration-500">
            <div className="col-span-12 lg:col-span-8">
                <div className="flex h-full flex-col rounded-xl border bg-card/40">
                    <div className="flex items-center justify-between border-b bg-muted/20 px-5 py-4">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                核心主题声明
                            </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                            建议一句话写清“冲突 + 价值判断”
                        </div>
                    </div>
                    <div className="flex-1 p-5">
                        <textarea
                            value={centralTheme || ""}
                            onChange={e => onChange("centralTheme", e.target.value)}
                            placeholder="例：在权力与亲情的撕扯中，真正的成长不是征服他人，而是承担选择带来的代价。"
                            rows={6}
                            className="h-full min-h-[260px] w-full resize-none border-none bg-transparent p-0 text-2xl font-semibold leading-10 focus:ring-0 placeholder:text-muted-foreground/30"
                        />
                    </div>
                    <div className="grid gap-3 border-t bg-muted/10 p-4 md:grid-cols-3">
                        <div className="rounded-lg border bg-card p-3">
                            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                                <Target className="h-3.5 w-3.5" />
                                关注对象
                            </div>
                            <p className="text-sm leading-6 text-muted-foreground">
                                这部作品最终想让观众思考什么问题？
                            </p>
                        </div>
                        <div className="rounded-lg border bg-card p-3">
                            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                                <BookMarked className="h-3.5 w-3.5" />
                                叙事落点
                            </div>
                            <p className="text-sm leading-6 text-muted-foreground">
                                主题应在关键抉择和代价节点被反复验证。
                            </p>
                        </div>
                        <div className="rounded-lg border bg-card p-3">
                            <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                                <Lightbulb className="h-3.5 w-3.5" />
                                质量标准
                            </div>
                            <p className="text-sm leading-6 text-muted-foreground">
                                删除角色名后，句子仍能表达明确价值立场。
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="col-span-12 flex h-full flex-col gap-4 lg:col-span-4">
                <div className="flex h-full min-h-[320px] flex-col rounded-xl border bg-card p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            主题母题
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {motifLines.length} 条
                        </span>
                    </div>
                    <textarea
                        value={thematicMotifs || ""}
                        onChange={e => onChange("thematicMotifs", e.target.value)}
                        placeholder={"每行一个母题，例如：\n身份错位\n权力交易\n记忆与真相"}
                        className="flex-1 w-full resize-none border-none bg-transparent p-0 text-sm leading-7 focus:ring-0 placeholder:text-muted-foreground/40"
                    />
                </div>

                <div className="rounded-xl border bg-primary/5 p-4">
                    <h4 className="mb-2 text-sm font-semibold text-primary">写作建议</h4>
                    <p className="text-sm leading-6 text-primary/80">
                        母题是“反复出现的意象和冲突装置”，用于把核心主题落到具体情节。
                        建议控制在 3-8 条，避免过多导致主线稀释。
                    </p>
                </div>
            </div>
        </div>
    );
}
