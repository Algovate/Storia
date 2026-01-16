
import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';

const prisma = new PrismaClient();
const TARGET_ID = 'cmkfnn700000u1i0crea7f7db';
const OUTPUT_FILE = 'panel_2_timeline.txt';

async function main() {
    const panel = await prisma.panel.findUnique({
        where: { id: TARGET_ID },
        select: { shotTimeline: true }
    });

    if (panel?.shotTimeline) {
        const outputPath = path.resolve(process.cwd(), OUTPUT_FILE);
        // Assuming shotTimeline is a string. If it's JSON, this will be [object Object] so we check.
        let content = panel.shotTimeline;
        if (typeof content !== 'string') {
            content = JSON.stringify(content, null, 2);
        }
        fs.writeFileSync(outputPath, content);
        console.log(`Wrote raw text to ${outputPath}`);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
