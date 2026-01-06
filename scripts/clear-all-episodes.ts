import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    try {
        console.log("Clearing all episode data...");
        
        // Count episodes before deletion
        const episodeCount = await prisma.episode.count();
        console.log(`Found ${episodeCount} episodes to delete.`);
        
        if (episodeCount === 0) {
            console.log("No episodes to delete.");
            return;
        }
        
        // Delete all episodes (cascade will delete related data)
        const { count } = await prisma.episode.deleteMany({});
        console.log(`✅ Successfully deleted ${count} episodes and all related data.`);
        
        // Verify cleanup
        const remainingEpisodes = await prisma.episode.count();
        const remainingTasks = await prisma.asyncTask.count();
        
        console.log("\nCleanup verification:");
        console.log(`- Remaining episodes: ${remainingEpisodes}`);
        console.log(`- Remaining async tasks: ${remainingTasks}`);
        
        if (remainingEpisodes === 0 && remainingTasks === 0) {
            console.log("\n✅ All episode data has been cleared successfully!");
        } else {
            console.log("\n⚠️  Some data may still remain. You may need to manually clean up.");
        }
    } catch (error) {
        console.error("❌ Error clearing episodes:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

main();

