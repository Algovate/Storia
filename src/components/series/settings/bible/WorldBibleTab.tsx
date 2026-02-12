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
        <div className="grid grid-cols-12 gap-6 h-full animate-in fade-in duration-500">
            {/* Main World Setting - Left Column (8/12) */}
            <div className="col-span-12 lg:col-span-8 h-full flex flex-col relative group rounded-xl border bg-card/30">
                <textarea
                    value={worldSetting || ""}
                    onChange={e => onChange("worldSetting", e.target.value)}
                    className="flex-1 w-full p-6 text-lg leading-relaxed bg-transparent border-none resize-none focus:ring-0 placeholder:text-muted-foreground/30 font-serif"
                />
                {!worldSetting && (
                    <div className="absolute top-6 left-6 pointer-events-none text-muted-foreground/40">
                        <h4 className="text-sm font-medium mb-1">世界观主设定</h4>
                        <p className="text-xs">描述故事发生的世界、历史渊源与核心冲突。</p>
                    </div>
                )}
            </div>

            {/* Attribute Sidebar - Right Column (4/12) */}
            <div className="col-span-12 lg:col-span-4 flex flex-col gap-4 h-full">
                {/* Time & Geography Row */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5 p-3 rounded-lg border bg-card hover:bg-card/80 transition-colors">
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">时代背景</span>
                        </div>
                        <input
                            type="text"
                            value={timePeriod || ""}
                            onChange={e => onChange("timePeriod", e.target.value)}
                            placeholder="例：2077年"
                            className="w-full bg-transparent border-none p-0 text-sm font-medium focus:ring-0 placeholder:text-muted-foreground/30"
                        />
                    </div>
                    <div className="space-y-1.5 p-3 rounded-lg border bg-card hover:bg-card/80 transition-colors">
                        <div className="flex items-center gap-2 text-muted-foreground">
                            <Map className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">地理设定</span>
                        </div>
                        <input
                            type="text"
                            value={geography || ""}
                            onChange={e => onChange("geography", e.target.value)}
                            placeholder="例：夜之城"
                            className="w-full bg-transparent border-none p-0 text-sm font-medium focus:ring-0 placeholder:text-muted-foreground/30"
                        />
                    </div>
                </div>

                {/* Social Rules */}
                <div className="flex-1 min-h-[160px] p-4 rounded-lg border bg-card hover:bg-card/80 transition-colors flex flex-col">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                        <Users className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">社会规则</span>
                    </div>
                    <textarea
                        value={socialRules || ""}
                        onChange={e => onChange("socialRules", e.target.value)}
                        placeholder="社会运作规则、权力结构..."
                        className="flex-1 w-full bg-transparent border-none p-0 text-sm leading-relaxed resize-none focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>

                {/* Magic/Tech System */}
                <div className="flex-1 min-h-[160px] p-4 rounded-lg border bg-card hover:bg-card/80 transition-colors flex flex-col">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                        <Wand2 className="w-4 h-4" />
                        <span className="text-xs font-bold uppercase tracking-wider">魔法 / 科技体系</span>
                    </div>
                    <textarea
                        value={magicSystem || ""}
                        onChange={e => onChange("magicSystem", e.target.value)}
                        placeholder="法术、异能或科技设定..."
                        className="flex-1 w-full bg-transparent border-none p-0 text-sm leading-relaxed resize-none focus:ring-0 placeholder:text-muted-foreground/30"
                    />
                </div>
            </div>
        </div>
    );
}
