import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Loader2, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { ModelDefinition } from "../useModels";

interface ModelCardProps {
    model: ModelDefinition;
    onToggle: (model: ModelDefinition) => void;
}

export function ModelCard({ model, onToggle }: ModelCardProps) {
    const [expanded, setExpanded] = useState(false);
    const [testing, setTesting] = useState(false);

    const handleTestModel = async () => {
        setTesting(true);
        // TODO: Implement actual test endpoint
        await new Promise(resolve => setTimeout(resolve, 1000));
        alert(`${model.name} 测试完成（模拟）`);
        setTesting(false);
    };

    const renderCapabilityValue = (value: unknown): string => {
        if (value === null || value === undefined) return "无";
        if (typeof value === "boolean") return value ? "✓" : "✗";
        if (Array.isArray(value)) return value.join(", ") || "无";
        if (typeof value === "object") {
            const obj = value as Record<string, unknown>;
            if (obj.min !== undefined && obj.max !== undefined) {
                return `${obj.min} - ${obj.max}`;
            }
            return JSON.stringify(value);
        }
        return String(value);
    };

    const renderCapabilities = () => {
        if (!model.detailedCapabilities) return null;

        const capabilities = model.detailedCapabilities;

        return (
            <div className="mt-2 border-t pt-2">
                <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-between h-7 text-xs"
                    onClick={() => setExpanded(!expanded)}
                >
                    <span>能力详情</span>
                    {expanded ? (
                        <ChevronUp className="h-3 w-3" />
                    ) : (
                        <ChevronDown className="h-3 w-3" />
                    )}
                </Button>
                {expanded && (
                    <div className="mt-2 space-y-1.5 text-xs">
                        {Object.entries(capabilities).map(([key, value]) => (
                            <div key={key} className="flex justify-between items-start gap-2">
                                <span className="text-muted-foreground font-medium capitalize">
                                    {key.replace(/([A-Z])/g, " $1").trim()}:
                                </span>
                                <span className="text-right font-mono text-[10px] break-words max-w-[60%]">
                                    {renderCapabilityValue(value)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <Card className={!model.enabled ? "opacity-60" : ""}>
            <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                    <CardTitle className="text-base font-medium truncate pr-2" title={model.name}>
                        {model.name}
                    </CardTitle>
                    <Switch
                        checked={model.enabled}
                        onCheckedChange={() => onToggle(model)}
                    />
                </div>
                <CardDescription className="text-xs">{model.provider} / {model.id}</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-3">
                    <p className="text-xs text-muted-foreground min-h-[2.5em]">
                        {model.description || "暂无描述"}
                    </p>
                    <div className="flex flex-wrap gap-1">
                        {model.badge && <Badge variant="outline" className="text-[10px] h-5">{model.badge}</Badge>}
                        {model.capabilities?.map(cap => (
                            <Badge key={cap} variant="secondary" className="text-[10px] h-5">{cap}</Badge>
                        ))}
                    </div>
                    {renderCapabilities()}
                    <div className="pt-2 flex justify-end">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={handleTestModel}
                            disabled={testing}
                        >
                            {testing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                            ) : (
                                <RefreshCw className="h-3.5 w-3.5 mr-1" />
                            )}
                            测试
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
