
import { generateGapPanels } from '../src/lib/ai/story/panelGeneration';
import * as dotenv from 'dotenv';
dotenv.config();

async function testGapGeneration() {
    console.log("Starting Gap Generation Test...");

    const mockCharacters = [
        {
            name: "李明",
            description: "25岁，年轻程序员，戴眼镜，性格内向。",
            appearance: "瘦高，穿着格子衬衫和牛仔裤",
            id: "c1"
        }
    ];

    const context = `
    李明正在深夜加班，突然听到办公室外面有奇怪的声音。
    `;

    const prevAction = "李明坐在电脑前疯狂敲代码，神情疲惫。";
    const nextAction = "李明猛地站起来，惊恐地看向办公室门口。";

    try {
        console.log("Testing generation between two panels...");
        const result = await generateGapPanels({
            prevAction,
            nextAction,
            count: 2,
            storyContext: context,
            characters: mockCharacters as any
        });

        console.log("Result:", JSON.stringify(result, null, 2));

        if (result.length === 2 && result[0].startFrameDescription) {
            console.log("✅ Passed: Generated 2 panels with startFrameDescription.");
            if (result[0].shotTimelinePlan) {
                console.log("✅ Passed: Shot Timeline Plan exists.");
            } else {
                console.log("⚠️ Warning: No Shot Timeline Plan.");
            }
        } else {
            console.error("❌ Failed: Format mismatch or length error.");
        }

    } catch (error) {
        console.error("Test Error:", error);
    }
}

testGapGeneration();
