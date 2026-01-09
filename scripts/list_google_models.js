
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Simplified script without external dependencies
async function listModels() {
    try {
        const apiKey = process.env.LLM_API_KEY;
        if (!apiKey) {
            console.error("LLM_API_KEY not set");
            process.exit(1);
        }

        console.log("Fetching models...");
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);

        if (!response.ok) {
            const text = await response.text();
            throw new Error(`API Error ${response.status}: ${text}`);
        }

        const data = await response.json();

        if (data.models) {
            console.log("\nAvailable Models:");
            data.models.forEach(m => {
                // Filter for likely candidates
                if (m.name.includes("gemini")) {
                    console.log(`- ${m.name} (${m.displayName})`);
                }
            });
            console.log("\nDone.");
        } else {
            console.log("No models found or error:", data);
        }

    } catch (error) {
        console.error("Error listing models:", error);
    }
}

listModels();
