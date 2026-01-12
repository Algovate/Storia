import { ModelDefinition } from "../types";

interface PlaygroundHeaderProps {
    models: ModelDefinition[];
    selectedModel: ModelDefinition | null;
    onModelChange: (modelId: string) => void;
    isControlsCollapsed: boolean;
    onToggleControls: () => void;
}

export function PlaygroundHeader({
    models,
    selectedModel,
    onModelChange,
    isControlsCollapsed,
    onToggleControls
}: PlaygroundHeaderProps) {
    return (
        <div className="border-b bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50">
            <div className="container mx-auto px-4 py-2">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {/* Collapse Toggle */}
                        <button
                            onClick={onToggleControls}
                            className="h-8 w-8 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground flex items-center justify-center"
                            title={isControlsCollapsed ? "展开控制面板" : "收起控制面板"}
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {isControlsCollapsed ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                )}
                            </svg>
                        </button>

                        <h1 className="text-lg font-bold tracking-tight">Model Playground</h1>
                    </div>

                    {/* Model Selector */}
                    <div className="flex items-center gap-3">
                        <label className="text-xs font-medium text-muted-foreground">Model:</label>
                        <select
                            className="h-8 rounded-md border border-input bg-background px-3 text-xs min-w-[280px] font-medium"
                            value={selectedModel?.id || ""}
                            onChange={(e) => onModelChange(e.target.value)}
                        >
                            <option value="">Select a model</option>
                            {models.map(model => (
                                <option key={model.id} value={model.id}>
                                    {model.name} ({model.provider}) - {model.type}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>
        </div>
    );
}
