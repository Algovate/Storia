import { ModelDefinition } from "../useModels";
import { ModelCard } from "./ModelCard";

interface ModelListProps {
    models: ModelDefinition[];
    onToggle: (model: ModelDefinition) => void;
}

export function ModelList({ models, onToggle }: ModelListProps) {
    if (models.length === 0) {
        return <div className="text-muted-foreground p-4">暂无符合条件的模型。</div>;
    }

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {models.map(model => (
                <ModelCard key={model.id} model={model} onToggle={onToggle} />
            ))}
        </div>
    );
}
