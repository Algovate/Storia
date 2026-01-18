import { getAllModels } from "@/lib/models/registry";
import { info, section, subsection, verbose } from "@/lib/cli/utils/logger";

interface ModelsCommandOptions {
    type?: string;
    json?: boolean;
    enabled?: boolean;
}

export async function runModelsCommand(episodeId: string | undefined, options: ModelsCommandOptions) {
    const { type, json, enabled } = options;

    if (json) {
        let models = getAllModels();
        if (type) {
            models = models.filter(m => m.type === type);
        }
        if (enabled) {
            models = models.filter(m => m.enabled);
        }
        console.log(JSON.stringify(models, null, 2));
        return;
    }

    const models = getAllModels();
    const groupedModels: Record<string, typeof models> = {};

    models.forEach(model => {
        if (type && model.type !== type) return;
        if (enabled && !model.enabled) return;

        if (!groupedModels[model.type]) {
            groupedModels[model.type] = [];
        }
        groupedModels[model.type].push(model);
    });

    info("Available AI Models:");

    const types = Object.keys(groupedModels).sort();

    if (types.length === 0) {
        info("No models found.");
        return;
    }

    types.forEach(modelType => {
        section(modelType.toUpperCase());
        const typeModels = groupedModels[modelType];

        typeModels.forEach(model => {
            const status = model.enabled ? "✓" : "✗";
            const statusColor = model.enabled ? "\x1b[32m" : "\x1b[31m"; // Green or Red
            const providerInfo = model.provider ? ` (${model.provider})` : "";
            const defaultBadge = model.badge ? ` [${model.badge}]` : "";

            console.log(`  ${statusColor}${status}\x1b[0m \x1b[1m${model.id}\x1b[0m${providerInfo}${defaultBadge}`);
            if (model.name && model.name !== model.id) {
                console.log(`    Name: ${model.name}`);
            }
            if (model.description) {
                console.log(`    \x1b[2m${model.description}\x1b[0m`);
            }
            if (model.capabilities && model.capabilities.length > 0) {
                console.log(`    Capabilities: ${model.capabilities.join(", ")}`);
            }
            console.log("");
        });
    });
}
