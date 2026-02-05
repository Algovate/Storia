
import { Loader2 } from "lucide-react";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { Label } from "@/components/ui/Label";
import { AIModels } from "@/lib/config/loader";
import { ModelDefinition } from "../useModels";

interface ModelSelectorProps {
    label: string;
    description?: string;
    configKey: keyof AIModels;
    modelType: string;
    currentValue: string | null;
    models: ModelDefinition[];
    isSaving: boolean;
    onUpdate: (key: keyof AIModels, value: string | null) => Promise<void>;
}

export function ModelSelector({
    label,
    description,
    configKey,
    modelType,
    currentValue,
    models,
    isSaving,
    onUpdate
}: ModelSelectorProps) {
    // 1. Get all enabled models
    let relevantModels = models.filter(m => m.enabled && (m.type === modelType || modelType === "all"));

    // 2. Check if current value is a disabled model, if so, add it to the list temporarily
    //    Note: currentValue comes from config, can be "default", null, or a model ID
    const activeValue = currentValue || "default";

    if (activeValue && activeValue !== "default" && activeValue !== "null") {
        const isIncluded = relevantModels.find(m => m.id === activeValue);
        if (!isIncluded) {
            const disabledModel = models.find(m => m.id === activeValue);
            if (disabledModel) {
                relevantModels = [disabledModel, ...relevantModels];
            } else {
                // Model ID exists in config but not in known models (deleted or unavailable)
                // Add a placeholder so it's not hidden
                relevantModels = [{
                    id: activeValue,
                    name: activeValue,
                    provider: "未知",
                    type: modelType as any,
                    enabled: false,
                    description: "模型未找到"
                }, ...relevantModels];
            }
        }
    }

    // Transform options for CompactSelect
    const options = [
        { value: "null", label: "默认", description: "使用系统默认模型" },
        ...relevantModels.map(model => ({
            value: model.id,
            label: model.enabled ? model.name : `${model.name} (已禁用)`,
            badge: model.provider,
            description: model.id
        }))
    ];

    const displayValue = activeValue === null ? "null" : activeValue;

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <Label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    {label}
                </Label>
                {isSaving && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
            </div>

            <CompactSelect
                label={label}
                value={displayValue}
                onChange={(val) => onUpdate(configKey, val === "null" ? null : val)}
                options={options}
                disabled={isSaving}
            />
            {description && <p className="text-xs text-muted-foreground mt-1 ml-1">{description}</p>}
        </div>
    );
}
