import { getActiveModels } from "@/lib/models/registry";
import { getModelsConfig } from "@/lib/config/loader";
import { getVideoModelCapabilities } from "@/lib/modelCapabilities";

async function main() {
    const models = getActiveModels("video");
    console.log("Found active models:", models.map(m => m.id));
    
    // Simulate what the API route does
    for (const m of models) {
        if (m.id === "grok-video-3") {
            console.log("\nTesting enrich for:", m.id);
            try {
                const caps = getVideoModelCapabilities(m.id);
                console.log("Capabilities:", caps);
            } catch (e) {
                console.error("Error enriching:", e);
            }
        }
    }
}

main().catch(console.error);
