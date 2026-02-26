import type { AIProvider } from "./types";
import { GoogleProvider } from "./google";
import { VolcengineProvider } from "./volcengine";
import { AlibabaProvider } from "./alibaba";
import { YunwuProvider } from "./yunwu";
import { ApimartProvider } from "./apimart";
import { GPTProtoProvider } from "./gptproto";
import { ComfyUIProvider } from "./comfyui";
import { TencentProvider } from "./tencent/index";
import { JimengProvider } from "./jimeng";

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
