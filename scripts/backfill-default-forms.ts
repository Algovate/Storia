
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Starting backfill of defaultFormId...");

    const characters = await prisma.character.findMany({
        where: {
            defaultFormId: null,
        },
        include: {
            forms: true,
        },
    });

    console.log(`Found ${characters.length} characters to update.`);

    let updated = 0;
    let skipped = 0;

    for (const char of characters) {
        if (char.forms.length === 0) {
            console.log(`Character ${char.name} (${char.id}) has no forms. Skipping.`);
            skipped++;
            continue;
        }

        // 1. Find explicit default
        let defaultForm = char.forms.find(f => f.isDefault);

        // 2. Fallback to first form if no default marked (and set it as default)
        if (!defaultForm) {
            defaultForm = char.forms[0];
            console.log(`Character ${char.name} has no isDefault form. Using first form: ${defaultForm.name}`);
        }

        // Update Character
        await prisma.character.update({
            where: { id: char.id },
            data: {
                defaultFormId: defaultForm.id,
            },
        });

        // Safety sync: ensure the chosen form is marked isDefault (legacy compat)
        if (!defaultForm.isDefault) {
            await prisma.characterForm.update({
                where: { id: defaultForm.id },
                data: { isDefault: true }
            });
        }

        updated++;
    }

    console.log(`Backfill complete. Updated: ${updated}, Skipped: ${skipped}.`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
