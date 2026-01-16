
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log("Listing Panels...");
    // Based on error logs, available fields: order, imagePrompt, action, shotTimeline
    const panels = await prisma.panel.findMany({
        take: 20,
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            order: true,
            imagePrompt: true,
            action: true,
            shotTimeline: true,
        }
    });

    console.log(`Found ${panels.length} panels.`);

    // Try to find one that might be "Panel #2"
    // Heuristic: order === 2 (if 1-based) or 1 (if 0-based), or imagePrompt contains "分镜#2"
    const candidates = panels.filter(p => p.order === 2 || p.order === 1);

    if (candidates.length > 0) {
        console.log("\nPotential Candidates for 'Panel #2':");
        candidates.forEach(p => {
            const desc = p.imagePrompt || p.action || "";
            // @ts-ignore
            const hasTimeline = !!p.shotTimeline || !!p['shotTimelinePlanJson'];
            console.log(`ID: ${p.id}, Order: ${p.order}, Desc: ${desc.substring(0, 50).replace(/\n/g, ' ')}...`);
            console.log(`Has Timeline: ${hasTimeline}`);
        });
    }

    console.log("\nAll Recent Panels:");
    panels.forEach(p => {
        const desc = p.imagePrompt || p.action || "";
        // @ts-ignore
        const hasTimeline = !!p.shotTimeline;
        console.log(`[Order: ${p.order}] ${p.id} - ${desc.substring(0, 30).replace(/\n/g, ' ')}... (Timeline: ${hasTimeline})`);
    });
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
