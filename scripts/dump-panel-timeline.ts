
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';

const prisma = new PrismaClient();
const TARGET_ID = 'cmkfnn700000u1i0crea7f7db';
const OUTPUT_FILE = 'panel_2_timeline.json';

async function main() {
    console.log(`Fetching Panel ${TARGET_ID}...`);
    const panel = await prisma.panel.findUnique({
        where: { id: TARGET_ID },
        select: {
            id: true,
            order: true,
            shotTimeline: true,
        }
    });

    if (!panel) {
        console.error("Panel not found!");
        process.exit(1);
    }

    if (!panel.shotTimeline) {
        console.error("Panel has no shotTimeline!");
        process.exit(1);
    }

    console.log("Timeline found. Writing to file...");
    const outputPath = path.resolve(process.cwd(), OUTPUT_FILE);

    // shotTimeline is likely a JSON object or array. Prisma types it as Json value.
    const jsonContent = JSON.stringify(panel.shotTimeline, null, 2);

    fs.writeFileSync(outputPath, jsonContent);
    console.log(`Successfully wrote timeline to ${outputPath}`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
