
import { AIProvider } from "./types";
import { GoogleProvider } from "./google";
import { VolcengineProvider } from "./volcengine";
import { AlibabaProvider } from "./alibaba";
import { YunwuProvider } from "./yunwu";
import { ApimartProvider } from "./apimart";
import { GPTProtoProvider } from "./gptproto";
import { ComfyUIProvider } from "./comfyui";
import { TencentProvider } from "./tencent/index";
import { JimengProvider } from "./jimeng";
// import { ApimartImageProvider } from "./apimartImage"; (Removed)

export const providers: Record<string, AIProvider> = {
    google: new GoogleProvider(),
    volcengine: new VolcengineProvider(),
    alibaba: new AlibabaProvider(process.env.ALIBABA_API_KEY),
    yunwu: new YunwuProvider(),
    apimart: new ApimartProvider(),
    "apimart-image": new ApimartProvider(), // Alias to the same provider
    gptproto: new GPTProtoProvider(),
    comfyui: new ComfyUIProvider(),
    tencent: new TencentProvider(),
    jimeng: new JimengProvider(),
};

export function getProvider(id: string): AIProvider {
    const provider = providers[id];
    if (!provider) {
        throw new Error(`Unknown AI Provider: ${id}`);
    }
    return provider;
}
