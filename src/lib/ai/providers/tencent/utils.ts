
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

/**
 * Upload utility functions
 */

import type { ApplyUploadResponse } from "./types";
import { UPLOAD_CONSTANTS } from "./constants";

/**
 * Infer media type from URL extension
 */
export function inferMediaType(url: string): string {
    const extension = url.split('.').pop()?.toLowerCase().split('?')[0];
    return (extension && UPLOAD_CONSTANTS.MEDIA_TYPE_MAP[extension]) || UPLOAD_CONSTANTS.DEFAULT_MEDIA_TYPE;
}

/**
 * Validate ApplyUpload response and extract storage path
 */
export function validateApplyUploadResponse(response: ApplyUploadResponse): string {
    const targetPath = response.StoragePath || response.MediaStoragePath;

    if (!targetPath) {
        throw new Error("ApplyUpload failed to return storage path");
    }

    if (!response.UploadAddress && !response.TempCertificate) {
        throw new Error("ApplyUpload must return UploadAddress or TempCertificate");
    }

    return targetPath;
}

/**
 * Parse SubAppId safely
 */
export function parseSubAppId(appId: string): number {
    return appId ? parseInt(appId, 10) : 0;
}

