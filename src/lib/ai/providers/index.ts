
import { AIProvider } from "./types";
import { GoogleProvider } from "./google";
import { VolcengineProvider } from "./volcengine";
import { AlibabaProvider } from "./alibaba";
import { YunwuProvider } from "./yunwu";
import { ApimartProvider } from "./apimart";

export const providers: Record<string, AIProvider> = {
    google: new GoogleProvider(),
    volcengine: new VolcengineProvider(),
    alibaba: new AlibabaProvider(process.env.ALIBABA_API_KEY),
    yunwu: new YunwuProvider(),
    apimart: new ApimartProvider(),
};

export function getProvider(id: string): AIProvider {
    const provider = providers[id];
    if (!provider) {
        throw new Error(`Unknown AI Provider: ${id}`);
    }
    return provider;
}
