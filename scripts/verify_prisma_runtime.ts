
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Verifying Prisma Runtime Schema...');

    // Create a dummy character to inspect keys returned by Prisma
    // We don't need to actually save it if we can just inspect the model delegate?
    // Actually, let's inspecting dmmf if possible, or just create a transaction that rolls back.

    // Better: introspect the types via runtime usage
    const dmmf = (prisma as any)._runtimeDataModel;
    if (dmmf) {
        console.log('Runtime Data Model found (internal)');
        // This is internal API, might not be reliable.
    }

    // Let's try to find ANY character
    const char = await prisma.character.findFirst();
    if (char) {
        console.log('Found generic character keys:', Object.keys(char));
        if ('defaultFormId' in char) {
            console.log('YES: defaultFormId exists on Character object!');
        } else {
            console.log('NO: defaultFormId MISSING on Character object!');
        }
    } else {
        console.log('No characters in DB, cannot verify runtime object keys.');
        // Create one?
    }

    // Check if we can select it
    try {
        const char2 = await prisma.character.findFirst({
            select: { id: true, defaultFormId: true } // This should crash at runtime if field invalid?
        });
        console.log('Select defaultFormId successful:', char2);
    } catch (e) {
        console.error('Select defaultFormId FAILED:', e);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
