
import { MODEL_PREFIXES } from "./constants";
import { TencentModelInfo } from "./types";

export function parseModelId(modelId: string): TencentModelInfo {
    for (const [prefix, name] of Object.entries(MODEL_PREFIXES)) {
        let version = "";

        if (modelId.startsWith(prefix)) {
            // Matched by custom prefix (e.g. "Sora-" -> "OS")
            version = modelId.slice(prefix.length);
        } else if (modelId.toLowerCase().startsWith(name.toLowerCase() + "-")) {
            // Matched by actual name (e.g. "OS-" -> "OS")
            version = modelId.slice(name.length + 1); // +1 for the dash
        }

        if (version !== "") {
            if (name === "GEM" && version === "3") version = "3.0";
            if (name === "Hunyuan" && version === "3") version = "3.0";
            return { modelName: name, modelVersion: version };
        }
    }

    const parts = modelId.split("-");
    if (parts.length >= 2) {
        return { modelName: parts[0], modelVersion: parts.slice(1).join("-") };
    }

    return { modelName: modelId, modelVersion: "" };
}
