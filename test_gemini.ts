
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.LLM_API_KEY;
if (!apiKey) {
    console.error("No API KEY");
    process.exit(1);
}

const genAI = new GoogleGenAI({ apiKey });

async function test() {
    console.log("Testing model: models/gemini-3-flash-preview");
    try {
        const result = await genAI.models.generateContent({
            model: "models/gemini-3-flash-preview",
            contents: [{ text: "Hello" }],
        });
        console.log("Success:", result.text);
    } catch (e: any) {
        console.error("Error with gemini-3:", e.message);
    }
}
test();
