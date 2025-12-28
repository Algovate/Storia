
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    try {
        console.log("Clearing all async tasks...");
        const { count } = await prisma.asyncTask.deleteMany({});
        console.log(`Deleted ${count} tasks.`);
    } catch (error) {
        console.error("Error clearing tasks:", error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
