
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    const p = await prisma.project.findFirst();
    console.log("PROJECT_ID:", p?.id);
    await prisma.$disconnect();
}
main();
