import { Input, SwitchRow, LockedBadge } from "@/components/ui";
import { ShieldCheck, Laugh } from "lucide-react";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { CompactButtonGroup } from "@/components/ui/CompactButtonGroup";
import { cn } from "@/lib/infra/utils";

interface VisualStyleSectionProps {
    isSeriesInherited: boolean;
    representationType: RepresentationType;
    onRepresentationTypeChange: (type: RepresentationType) => void;
    stylePreset: string | null;
    onStylePresetChange: (preset: string | null) => void;
    styleDetail: string;
    onStyleDetailChange: (detail: string) => void;
    sandiaoMode: boolean;
    onSandiaoModeChange: (enabled: boolean) => void;
    disabled?: boolean;
}

export function VisualStyleSection({
    isSeriesInherited,
    representationType,
    onRepresentationTypeChange,
    stylePreset,
    onStylePresetChange,
    styleDetail,
    onStyleDetailChange,
    sandiaoMode,
    onSandiaoModeChange,
    disabled = false,
}: VisualStyleSectionProps) {
    if (isSeriesInherited) {
        return (
            <div className="p-3 rounded-lg border bg-card/50">
                <div className="flex items-center gap-2 text-xs mb-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    <span className="font-medium">继承系列设定</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                    <div className="p-2 rounded border bg-background/50">
                        <div className="text-[10px] text-muted-foreground mb-1">表现类型</div>
                        <div className="text-xs font-medium">
                            {REPRESENTATION_TYPES.find(t => t.value === representationType)?.label}
                        </div>
                    </div>
                    <div className="p-2 rounded border bg-background/50">
                        <div className="text-[10px] text-muted-foreground mb-1">风格预设</div>
                        <div className="text-xs font-medium">
                            {STYLE_PRESET_CATALOG[representationType]?.find(p => p.id === stylePreset)?.label || "未设置"}
                        </div>
                    </div>
                    <div className="p-2 rounded border bg-background/50">
                        <div className="text-[10px] text-muted-foreground mb-1">细节</div>
                        <div className="text-xs font-medium truncate">{styleDetail || "暂无"}</div>
                    </div>
                    <div className="p-2 rounded border bg-background/50">
                        <div className="text-[10px] text-muted-foreground mb-1">沙雕模式</div>
                        <div className="text-xs font-medium">{sandiaoMode ? "开启" : "关闭"}</div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="p-3 rounded-lg border bg-card space-y-3">
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium">表现类型</label>
                <CompactButtonGroup
                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                    value={representationType}
                    onChange={(value) => onRepresentationTypeChange(value as RepresentationType)}
                    disabled={disabled}
                />
            </div>
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-muted-foreground w-16">风格</label>
                <div className="flex flex-wrap gap-1">
                    {STYLE_PRESET_CATALOG[representationType].map((preset) => (
                        <button
                            key={preset.id}
                            type="button"
                            onClick={() => onStylePresetChange(stylePreset === preset.id ? null : preset.id)}
                            disabled={disabled}
                            className={cn(
                                "px-2 py-0.5 rounded-full text-xs transition-colors",
                                stylePreset === preset.id
                                    ? "bg-primary/15 text-primary border border-primary/30"
                                    : "bg-muted/30 hover:bg-muted/50 text-muted-foreground"
                            )}
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-muted-foreground w-16">细节</label>
                <Input
                    value={styleDetail}
                    onChange={(e) => onStyleDetailChange(e.target.value)}
                    placeholder="复古色调、赛博朋克光效..."
                    disabled={disabled}
                    className="h-7 text-xs flex-1"
                />
            </div>
            <SwitchRow
                icon={Laugh}
                label="沙雕漫模式"
                description={representationType === "comic" ? "长条 9–12 格" : "仅漫画可用"}
                checked={sandiaoMode}
                onCheckedChange={(checked) => {
                    if (representationType !== "comic") return;
                    onSandiaoModeChange(checked);
                }}
                compact
            />
        </div>
    );
}
