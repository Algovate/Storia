import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import { deletePublicFile } from "@/lib/image/operations";

export async function deleteEpisodeAndCleanup(episodeId: string): Promise<void> {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: { thumbnailUrl: true },
    });

    if (episode?.thumbnailUrl?.startsWith("/")) {
        try {
            await deletePublicFile(episode.thumbnailUrl);
        } catch (fileError) {
            logger.error("Failed to delete episode thumbnail file", {
                episodeId,
                thumbnailUrl: episode.thumbnailUrl,
                error: fileError instanceof Error ? fileError.message : String(fileError),
            });
        }
    }

    await prisma.$transaction(async (tx) => {
        await tx.episodeBrief.updateMany({
            where: { episodeId },
            data: { episodeId: null },
        });
        await tx.episode.delete({ where: { id: episodeId } });
    });
}
