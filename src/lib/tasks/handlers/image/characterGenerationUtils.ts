
import prisma from "@/lib/infra/db";


/**
 * Ensures a target form ID exists for the character.
 * If formId is provided, returns it.
 * If not, tries to find default form or creates a new one.
 */
export async function ensureTargetForm(
    character: any,
    metadataFormId?: string
): Promise<string> {
    let targetFormId = metadataFormId;
    if (targetFormId) return targetFormId;

    // Fallback to default form logic
    targetFormId = character.defaultFormId;

    // If still no default form (should be rare if earlier checks passed, but safe to handle)
    if (!targetFormId) {
        const newForm = await prisma.characterForm.create({
            data: {
                characterId: character.id,
                name: "默认形态",
                description: "初始形态",
                appearance: character.appearance,
                clothing: character.clothing,
                colors: character.colors,
                personality: character.personality || null,
                order: 0,
            }
        });
        targetFormId = newForm.id;
        // Link as default
        await prisma.character.update({
            where: { id: character.id },
            data: { defaultFormId: targetFormId } as any
        });
    }

    if (!targetFormId) throw new Error("Failed to resolve Target Form ID");
    return targetFormId;
}

