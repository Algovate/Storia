import { Clock, Map, Users, Wand2 } from "lucide-react";

interface WorldBibleTabProps {
    worldSetting: string;
    timePeriod: string;
    geography: string;
    socialRules: string;
    magicSystem: string;
    onChange: (field: string, value: string) => void;
}

export function WorldBibleTab({
    worldSetting,
    timePeriod,
    geography,
    socialRules,
    magicSystem,
    onChange,
}: WorldBibleTabProps) {
    return (
        <div className="grid h-full grid-cols-12 gap-6 animate-in fade-in duration-500">
            <div className="col-span-12 lg:col-span-8">
                <div className="flex h-full flex-col rounded-xl border bg-card/40">
                    <div className="border-b bg-muted/20 px-5 py-4">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            世界观主设定
                        </span>
                    </div>
                    <textarea
                        value={worldSetting || ""}
                        onChange={e => onChange("worldSetting", e.target.value)}
                        placeholder="描述故事发生的世界、历史渊源、阶层秩序与长期冲突。"
                        className="h-full min-h-[420px] w-full flex-1 resize-none border-none bg-transparent p-6 text-lg leading-9 focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>
            </div>

            <div className="col-span-12 flex h-full flex-col gap-4 lg:col-span-4">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5 rounded-lg border bg-card p-3 transition-colors hover:bg-card/80">
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">时代背景</span>
                        </div>
                        <input
                            type="text"
                            value={timePeriod || ""}
                            onChange={e => onChange("timePeriod", e.target.value)}
                            placeholder="例：2077年"
                            className="w-full border-none bg-transparent p-0 text-sm leading-7 font-medium focus:ring-0 placeholder:text-muted-foreground/30"
                        />
                    </div>
                    <div className="space-y-1.5 rounded-lg border bg-card p-3 transition-colors hover:bg-card/80">
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <Map className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">地理设定</span>
                        </div>
                        <input
                            type="text"
                            value={geography || ""}
                            onChange={e => onChange("geography", e.target.value)}
                            placeholder="例：夜之城"
                            className="w-full border-none bg-transparent p-0 text-sm leading-7 font-medium focus:ring-0 placeholder:text-muted-foreground/30"
                        />
                    </div>
                </div>

                <div className="flex min-h-[180px] flex-1 flex-col rounded-lg border bg-card p-4 transition-colors hover:bg-card/80">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                        <Users className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">社会规则</span>
                    </div>
                    <textarea
                        value={socialRules || ""}
                        onChange={e => onChange("socialRules", e.target.value)}
                        placeholder="社会运作规则、权力结构..."
                        className="flex-1 w-full resize-none border-none bg-transparent p-0 text-sm leading-7 focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>

                <div className="flex min-h-[180px] flex-1 flex-col rounded-lg border bg-card p-4 transition-colors hover:bg-card/80">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                        <Wand2 className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">魔法 / 科技体系</span>
                    </div>
                    <textarea
                        value={magicSystem || ""}
                        onChange={e => onChange("magicSystem", e.target.value)}
                        placeholder="法术、异能或科技设定..."
                        className="flex-1 w-full resize-none border-none bg-transparent p-0 text-sm leading-7 focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>
            </div>
        </div>
    );
}
