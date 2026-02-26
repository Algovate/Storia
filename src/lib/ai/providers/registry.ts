import { AlibabaProvider } from "./alibaba";
import { ApimartProvider } from "./apimart";
import { ComfyUIProvider } from "./comfyui";
import { GoogleProvider } from "./google";
import { GPTProtoProvider } from "./gptproto";
import { JimengProvider } from "./jimeng";
import { TencentProvider } from "./tencent";
import type { AIProvider } from "./types";
import { VolcengineProvider } from "./volcengine";
import { YunwuProvider } from "./yunwu";

const apimartProvider = new ApimartProvider();

export const providers = {
    google: new GoogleProvider(),
    volcengine: new VolcengineProvider(),
    alibaba: new AlibabaProvider(process.env.ALIBABA_API_KEY),
    yunwu: new YunwuProvider(),
    apimart: apimartProvider,
    "apimart-image": apimartProvider, // Alias uses the same singleton instance
    gptproto: new GPTProtoProvider(),
    comfyui: new ComfyUIProvider(),
    tencent: new TencentProvider(),
    jimeng: new JimengProvider(),
} as const satisfies Record<string, AIProvider>;

export type ProviderId = keyof typeof providers;
export const providerIds = Object.keys(providers) as ProviderId[];

export function isProviderId(id: string): id is ProviderId {
    return id in providers;
}

export function getProvider(id: string): AIProvider {
    const provider = providers[id as ProviderId];
    if (!provider) {
        throw new Error(`Unknown AI Provider: ${id}. Available: ${providerIds.join(", ")}`);
    }
    return provider;
}
