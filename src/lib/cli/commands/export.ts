import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';

export async function runExportCommand(episodeId: string) {
    console.log("=== EXPORT SHOT TIMELINES ===");
    console.log(`Episode: ${episodeId}\n`);

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    select: {
                        id: true,
                        order: true,
                        action: true,
                        shotTimeline: true,
                        shotTimelinePlanJson: true,
                        targetVideoDuration: true,
                        videoDuration: true,
                    }
                },
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        const panels = episode.panels.map(panel => {
            let phases: unknown[] = [];
            let phaseCount = 0;
            if (panel.shotTimelinePlanJson) {
                try {
                    const plan = JSON.parse(panel.shotTimelinePlanJson);
                    phases = plan.phases || [];
                    phaseCount = plan.phaseCount || phases.length;
                } catch { /* ignore */ }
            }
            return {
                order: panel.order,
                action: panel.action?.substring(0, 50),
                duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
                hasTimeline: !!panel.shotTimeline,
                phaseCount,
                shotTimeline: panel.shotTimeline,
                phases,
            };
        });

        // Save to file
        const outputDir = path.resolve(process.cwd(), 'output', 'pipeline');
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }
        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
        const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
        const episodeShort = episodeId.length > 8 ? episodeId.slice(0, 8) : episodeId;
        const outputFile = path.join(outputDir, `export_timeline_${episodeShort}_${dateStr}-${timeStr}.json`);

        fs.writeFileSync(outputFile, JSON.stringify({
            episodeId,
            episodeName: episode.name,
            timestamp: now.toISOString(),
            totalPanels: panels.length,
            panelsWithTimeline: panels.filter(p => p.hasTimeline).length,
            panels,
        }, null, 2), 'utf-8');

        console.log(`Episode: ${episode.name}`);
        console.log(`Total panels: ${panels.length}`);
        console.log(`Panels with timeline: ${panels.filter(p => p.hasTimeline).length}`);
        console.log(`\n✓ Exported to: ${outputFile}`);

    } catch (error) {
        console.error("ERROR:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
