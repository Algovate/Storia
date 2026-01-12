import * as fs from "node:fs";
import * as path from "node:path";

const CONFIG_DIR = path.join(process.cwd(), "config");
const STATUS_FILE = path.join(CONFIG_DIR, "model_status.json");

interface ModelStatus {
    [modelId: string]: boolean;
}

export function getModelStatus(): ModelStatus {
    if (!fs.existsSync(STATUS_FILE)) {
        return {};
    }
    try {
        const content = fs.readFileSync(STATUS_FILE, "utf-8");
        return JSON.parse(content);
    } catch (error) {
        console.error("Failed to read model status:", error);
        return {};
    }
}

export function setModelStatus(modelId: string, enabled: boolean): void {
    const current = getModelStatus();
    current[modelId] = enabled;

    try {
        fs.writeFileSync(STATUS_FILE, JSON.stringify(current, null, 2), "utf-8");
    } catch (error) {
        console.error("Failed to write model status:", error);
        throw error;
    }
}
