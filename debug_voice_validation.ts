
import prisma from "./src/lib/db";
import { VOICES } from "./src/lib/voiceConstants";

async function main() {
    const projectId = "cmjqqvmpi00001iw4of26wq1f";
    const characterName = "年轻驾驶员";

    const character = await prisma.character.findFirst({
        where: { projectId, name: characterName },
        include: { referenceImage: true } // just in case
    });

    console.log("Character Data:", JSON.stringify(character, null, 2));

    console.log("\n--- VOICES Constant (First 5) ---");
    console.log(JSON.stringify(VOICES.slice(0, 5), null, 2));

    console.log("\n--- Validation Check ---");
    if (character?.voiceConfig) {
        // @ts-ignore
        const config = character.voiceConfig as any;
        const voiceId = config.voiceId;
        const isValid = VOICES.some(v => v.id === voiceId);
        console.log(`Character VoiceID: ${voiceId}`);
        console.log(`Is in VOICES? ${isValid}`);
    } else {
        console.log("Character has no voiceConfig.");
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
