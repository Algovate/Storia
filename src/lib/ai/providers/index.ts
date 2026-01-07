
import { AIProvider } from "./types";
import { GoogleProvider } from "./google";
import { VolcengineProvider } from "./volcengine";

export const providers: Record<string, AIProvider> = {
    google: new GoogleProvider(),
    volcengine: new VolcengineProvider(),
};

export function getProvider(id: string): AIProvider {
    const provider = providers[id];
    if (!provider) {
        throw new Error(`Unknown AI Provider: ${id}`);
    }
    return provider;
}
