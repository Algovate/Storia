import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    try {
        console.log("Clearing all project data...");
        
        // Count projects before deletion
        const projectCount = await prisma.project.count();
        console.log(`Found ${projectCount} projects to delete.`);
        
        if (projectCount === 0) {
            console.log("No projects to delete.");
            return;
        }
        
        // Delete all projects (cascade will delete related data)
        const { count } = await prisma.project.deleteMany({});
        console.log(`✅ Successfully deleted ${count} projects and all related data.`);
        
        // Verify cleanup
        const remainingProjects = await prisma.project.count();
        const remainingTasks = await prisma.asyncTask.count();
        
        console.log("\nCleanup verification:");
        console.log(`- Remaining projects: ${remainingProjects}`);
        console.log(`- Remaining async tasks: ${remainingTasks}`);
        
        if (remainingProjects === 0 && remainingTasks === 0) {
            console.log("\n✅ All project data has been cleared successfully!");
        } else {
            console.log("\n⚠️  Some data may still remain. You may need to manually clean up.");
        }
    } catch (error) {
        console.error("❌ Error clearing projects:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

main();

