import { getActiveModels } from "@/lib/models/registry";

async function main() {
    const models = getActiveModels("video");
    console.log(JSON.stringify(models.map(m => ({ id: m.id, enabled: m.enabled })), null, 2));
}

main().catch(console.error);
