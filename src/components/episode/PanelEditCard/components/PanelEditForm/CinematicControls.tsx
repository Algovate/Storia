
interface CinematicControlsProps {
    timeOfDay: string;
    focalLength: string;
    depthOfField: string;
    onChange: (field: string, value: string) => void;
}

export function CinematicControls({
    timeOfDay,
    focalLength,
    depthOfField,
    onChange,
}: CinematicControlsProps) {
    return (
        <div className="pt-2 border-t border-border/50">
            <label className="text-xs font-medium text-muted-foreground mb-2 block">镜头摄影参数</label>
            <div className="grid grid-cols-3 gap-2">
                <div>
                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">时间段</span>
                    <select
                        value={timeOfDay || ""}
                        onChange={(e) => onChange("timeOfDay", e.target.value)}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">自动</option>
                        <option value="golden_hour">🌅 黄金时刻</option>
                        <option value="blue_hour">🌆 蓝调时刻</option>
                        <option value="noon">☀️ 正午</option>
                        <option value="night">🌙 夜晚</option>
                        <option value="overcast">☁️ 阴天</option>
                    </select>
                </div>
                <div>
                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">焦距</span>
                    <select
                        value={focalLength || ""}
                        onChange={(e) => onChange("focalLength", e.target.value)}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">自动</option>
                        <option value="16mm">16mm (超广角)</option>
                        <option value="24mm">24mm (广角)</option>
                        <option value="35mm">35mm (标准)</option>
                        <option value="50mm">50mm (自然)</option>
                        <option value="85mm">85mm (肖像)</option>
                        <option value="macro">Macro (微距)</option>
                    </select>
                </div>
                <div>
                    <span className="text-[10px] uppercase text-muted-foreground tracking-wider mb-1 block">景深</span>
                    <select
                        value={depthOfField || ""}
                        onChange={(e) => onChange("depthOfField", e.target.value)}
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">自动</option>
                        <option value="shallow">浅景深</option>
                        <option value="medium">中等景深</option>
                        <option value="deep">深景深</option>
                        <option value="bokeh">✨ 焦外虚化</option>
                    </select>
                </div>
            </div>
        </div>
    );
}
