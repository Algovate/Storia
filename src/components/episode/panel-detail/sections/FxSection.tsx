"use client";

import { cn } from "@/lib/infra/utils";
import { Slider, Switch } from "@/components/ui";
import { FX_TYPES, FX_DIRECTIONS, DEFAULT_FX_CONFIG } from "@/lib/fx/types";
import { parseFxConfig, serializeFxConfig, isFxEnabled } from "@/lib/fx/utils";
import type { Panel } from "@/types/episode";
import type { FxConfig } from "@/lib/fx/types";

interface FxSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: any, targetPanelId?: string) => void;
    hideSlider?: boolean;
}

export function FxSection({
    panel,
    onPanelChange,
}: FxSectionProps) {
    // FX Configuration
    const parsedFxConfig = parseFxConfig(panel.fxConfig);
    const fxEnabled = isFxEnabled(panel.fxConfig);
    const currentFx = parsedFxConfig?.[0] || DEFAULT_FX_CONFIG;

    const updateFxConfig = (next: FxConfig) => {
        onPanelChange("fxConfig", serializeFxConfig(next));
    };

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center mr-1">
                <span className="text-[10px] font-medium text-muted-foreground flex items-center gap-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    启用特效
                </span>
                <Switch
                    checked={fxEnabled}
                    onCheckedChange={(checked) => {
                        if (!checked) {
                            onPanelChange("fxConfig", "");
                            return;
                        }
                        updateFxConfig(currentFx);
                    }}
                    className="scale-75 origin-right"
                />
            </div>

            {fxEnabled && (
                <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground/80">
                            类型
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {FX_TYPES.map((fx) => (
                                <button
                                    key={fx.value}
                                    onClick={() => updateFxConfig({ ...currentFx, type: fx.value })}
                                    className={cn(
                                        "px-2 py-1 rounded-sm text-[10px] font-medium transition-all border text-left truncate",
                                        currentFx.type === fx.value
                                            ? "bg-primary/10 border-primary/30 text-primary"
                                            : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                    )}
                                >
                                    {fx.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {currentFx.type === "speed_lines" && (
                        <div className="space-y-1">
                            <label className="text-[10px] text-muted-foreground/80">
                                方向
                            </label>
                            <select
                                value={currentFx.direction || "forward"}
                                onChange={(e) => updateFxConfig({ ...currentFx, direction: e.target.value as FxConfig["direction"] })}
                                className="w-full h-7 px-2 rounded-sm border border-border/50 bg-background text-[10px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
                            >
                                {FX_DIRECTIONS.map((dir) => (
                                    <option key={dir.value} value={dir.value}>
                                        {dir.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="text-[10px] text-muted-foreground/80">
                            强度 {Math.round(currentFx.strength * 100)}%
                        </label>
                        <Slider
                            value={[Math.round(currentFx.strength * 100)]}
                            min={10}
                            max={100}
                            step={5}
                            onValueChange={(value) => updateFxConfig({ ...currentFx, strength: value[0] / 100 })}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
