"use client";

import { cn } from "@/lib/utils";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { RHYTHM_TAGS } from "@/lib/config/rhythm";
import { CAMERA_ANGLES } from "@/lib/config/camera";
import { Slider, Switch } from "@/components/ui";
import { FX_TYPES, FX_DIRECTIONS, DEFAULT_FX_CONFIG } from "@/lib/fx/types";
import { parseFxConfig, serializeFxConfig, isFxEnabled } from "@/lib/fx/utils";
import type { Panel } from "@/types/episode";
import type { FxConfig } from "@/lib/fx/types";

interface VisualPropertiesSectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function VisualPropertiesSection({
    panel,
    onPanelChange,
}: VisualPropertiesSectionProps) {
    // FX Configuration
    const parsedFxConfig = parseFxConfig(panel.fxConfig);
    const fxEnabled = isFxEnabled(panel.fxConfig);
    const currentFx = parsedFxConfig?.[0] || DEFAULT_FX_CONFIG;

    const updateFxConfig = (next: FxConfig) => {
        onPanelChange("fxConfig", serializeFxConfig(next));
    };

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Camera Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    镜头参数
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Camera Type */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            景别
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {CAMERA_TYPES.map((type) => (
                                <button
                                    key={type.value}
                                    onClick={() => onPanelChange("cameraType", type.value)}
                                    className={cn(
                                        "py-1 px-1.5 rounded-md text-[11px] font-medium transition-all border text-center truncate",
                                        panel.cameraType === type.value
                                            ? "bg-primary text-primary-foreground border-primary shadow-sm ring-1 ring-primary/20"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                    title={type.label}
                                >
                                    {type.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Camera Angle */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            机位角度
                        </label>
                        <div className="grid grid-cols-1 gap-1.5">
                            {CAMERA_ANGLES.map((angle) => {
                                const isSelected = panel.cameraAngle === angle.value;
                                return (
                                    <button
                                        key={angle.value}
                                        onClick={() => onPanelChange("cameraAngle", angle.value)}
                                        className={cn(
                                            "flex items-center gap-2 px-2 py-1 rounded-md text-[11px] font-medium transition-all border w-full text-left",
                                            isSelected
                                                ? "bg-primary/10 border-primary/30 text-primary"
                                                : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground"
                                        )}
                                        title={angle.description}
                                    >
                                        <span className="shrink-0">{angle.icon}</span>
                                        <span className="truncate">{angle.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Atmosphere Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-purple-500" />
                    氛围与节奏
                </div>

                <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Emotion */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            情感氛围
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                            {EMOTIONS.map((emotion) => {
                                const isSelected = panel.emotion === emotion.value;
                                return (
                                    <button
                                        key={emotion.value}
                                        onClick={() => onPanelChange("emotion", emotion.value)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-all border",
                                            isSelected
                                                ? "bg-background border-primary/30 text-foreground shadow-sm ring-1 ring-primary/10"
                                                : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                        )}
                                    >
                                        <span className={cn(
                                            "h-1.5 w-1.5 rounded-full",
                                            isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
                                        )} />
                                        {emotion.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="h-px bg-border/50 w-full" />

                    {/* Rhythm Tag */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            节奏控制
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {RHYTHM_TAGS.map((rhythm) => {
                                const isSelected = panel.rhythmTag === rhythm.value;
                                return (
                                    <button
                                        key={rhythm.value}
                                        onClick={() => onPanelChange("rhythmTag", rhythm.value)}
                                        className={cn(
                                            "flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] font-medium transition-all border",
                                            isSelected
                                                ? "bg-primary/10 border-primary/30 text-primary"
                                                : "bg-background/50 border-transparent hover:bg-background text-muted-foreground hover:text-foreground hover:border-border/50"
                                        )}
                                        title={rhythm.description}
                                    >
                                        <div className="flex items-center gap-1.5 truncate">
                                            <span className="shrink-0">{rhythm.icon}</span>
                                            <span>{rhythm.label}</span>
                                        </div>
                                        <span className="text-[9px] opacity-70 font-mono bg-background/50 px-1 rounded">
                                            {rhythm.defaultDuration}s
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Comic FX Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-emerald-500" />
                    视觉特效 (FX)
                </div>

                <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <div className="text-xs font-medium text-foreground">启用特效</div>
                            <div className="text-[10px] text-muted-foreground">非 Action 风格也可手动开启</div>
                        </div>
                        <Switch
                            checked={fxEnabled}
                            onCheckedChange={(checked) => {
                                if (!checked) {
                                    onPanelChange("fxConfig", "");
                                    return;
                                }
                                updateFxConfig(currentFx);
                            }}
                        />
                    </div>

                    {fxEnabled && (
                        <>
                            <div className="h-px bg-border/50 w-full" />
                            <div className="space-y-2">
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                    特效类型
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {FX_TYPES.map((fx) => (
                                        <button
                                            key={fx.value}
                                            onClick={() => updateFxConfig({ ...currentFx, type: fx.value })}
                                            className={cn(
                                                "px-2 py-1.5 rounded-md text-[11px] font-medium transition-all border text-left",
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
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                        方向
                                    </label>
                                    <select
                                        value={currentFx.direction || "forward"}
                                        onChange={(e) => updateFxConfig({ ...currentFx, direction: e.target.value as FxConfig["direction"] })}
                                        className="w-full h-8 px-2 rounded-md border border-border/50 bg-background text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
                                    >
                                        {FX_DIRECTIONS.map((dir) => (
                                            <option key={dir.value} value={dir.value}>
                                                {dir.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                    强度
                                </label>
                                <div className="flex items-center gap-3">
                                    <Slider
                                        value={[Math.round(currentFx.strength * 100)]}
                                        min={10}
                                        max={100}
                                        step={5}
                                        onValueChange={(value) => updateFxConfig({ ...currentFx, strength: value[0] / 100 })}
                                    />
                                    <span className="text-[10px] font-mono text-muted-foreground w-10 text-right">
                                        {Math.round(currentFx.strength * 100)}%
                                    </span>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Advanced Video Parameters Section */}
            <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground/90">
                    <div className="h-3 w-0.5 rounded-full bg-amber-500" />
                    高级视频参数
                </div>

                <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                    {/* Motion Prompt */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            动态描述
                        </label>
                        <textarea
                            value={panel.motionPrompt || ''}
                            onChange={(e) => onPanelChange("motionPrompt", e.target.value)}
                            placeholder="扩展的动作细节描述（如：眨眼、呼吸、光影变化、发丝飘动等）"
                            className="w-full text-xs min-h-[60px] px-2 py-1.5 rounded-md border border-border/50 bg-background resize-none focus:outline-none focus:ring-1 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/40"
                            rows={3}
                        />
                        <p className="text-[10px] text-muted-foreground/70">
                            为AI视频生成提供更详细的动态提示，增强细节表现
                        </p>
                    </div>

                    <div className="h-px bg-border/50 w-full" />

                    {/* Negative Prompt */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                            负面提示
                        </label>
                        <textarea
                            value={panel.negativePrompt || ''}
                            onChange={(e) => onPanelChange("negativePrompt", e.target.value)}
                            placeholder="需要避免的画面问题（如：模糊、变形、文字水印、抖动等）"
                            className="w-full text-xs min-h-[60px] px-2 py-1.5 rounded-md border border-border/50 bg-background resize-none focus:outline-none focus:ring-1 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/40"
                            rows={3}
                        />
                        <p className="text-[10px] text-muted-foreground/70">
                            指定视频生成时需要避免的问题，提升生成质量
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
