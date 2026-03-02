import prisma from "@/lib/infra/db";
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
            console.error("Failed to delete thumbnail file:", fileError);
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
