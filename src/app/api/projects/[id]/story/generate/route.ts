
import { NextRequest, NextResponse } from "next/server";
import { generateStory, improveStory } from "@/lib/gemini";
import { apiHandler } from "@/lib/apiUtils";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return apiHandler(async () => {
        const { id } = await params;
        if (!id) throw new Error("Project ID is required");

        const body = await request.json();
        const { type, prompt, currentText, context } = body;

        if (!type || !["create", "improve"].includes(type)) {
            throw new Error("Invalid generation type. Must be 'create' or 'improve'.");
        }

        let result = "";

        if (type === "create") {
            if (!prompt) throw new Error("Prompt is required for story generation.");
            result = await generateStory(prompt);
        } else if (type === "improve") {
            if (!currentText) throw new Error("Current text is required for story improvement.");
            if (!prompt) throw new Error("Improvement instruction is required.");
            // prompt acts as the instruction here
            result = await improveStory(currentText, prompt);
        }

        return NextResponse.json({ result });
    });
}
