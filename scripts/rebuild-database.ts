import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";

/**
 * Rebuild database
 * This script:
 * 1. Deletes existing database files
 * 2. Regenerates Prisma Client
 * 3. Creates new database with schema
 */

const PRISMA_DIR = path.join(process.cwd(), "prisma");

async function main() {
    console.log("🔨 Rebuilding database...\n");

    // Step 1: Find and delete existing database files
    console.log("Step 1: Deleting existing database files...");
    const dbFiles = [
        path.join(PRISMA_DIR, "dev.db"),
        path.join(PRISMA_DIR, "dev.db-journal"),
        path.join(PRISMA_DIR, "prisma", "dev.db"),
        path.join(PRISMA_DIR, "prisma", "dev.db-journal"),
    ];

    let deletedCount = 0;
    for (const dbFile of dbFiles) {
        if (fs.existsSync(dbFile)) {
            try {
                fs.unlinkSync(dbFile);
                console.log(`  ✅ Deleted: ${path.relative(process.cwd(), dbFile)}`);
                deletedCount++;
            } catch (error) {
                console.error(`  ❌ Failed to delete ${dbFile}:`, error);
            }
        }
    }

    if (deletedCount === 0) {
        console.log("  ⏭️  No database files found to delete");
    }

    // Step 2: Generate Prisma Client
    console.log("\nStep 2: Generating Prisma Client...");
    try {
        execSync("npx prisma generate", {
            stdio: "inherit",
            cwd: process.cwd(),
        });
        console.log("  ✅ Prisma Client generated successfully");
    } catch (error) {
        console.error("  ❌ Failed to generate Prisma Client:", error);
        process.exit(1);
    }

    // Step 3: Push schema to database
    console.log("\nStep 3: Creating database schema...");
    try {
        execSync("npx prisma db push", {
            stdio: "inherit",
            cwd: process.cwd(),
        });
        console.log("  ✅ Database schema created successfully");
    } catch (error) {
        console.error("  ❌ Failed to create database schema:", error);
        process.exit(1);
    }

    // Step 4: Verify database
    console.log("\nStep 4: Verifying database...");
    const dbFile = path.join(PRISMA_DIR, "dev.db");
    if (fs.existsSync(dbFile)) {
        const stats = fs.statSync(dbFile);
        console.log(`  ✅ Database file created: ${path.relative(process.cwd(), dbFile)}`);
        console.log(`  ✅ Database size: ${(stats.size / 1024).toFixed(2)} KB`);
    } else {
        console.error("  ❌ Database file not found after creation");
        process.exit(1);
    }

    console.log("\n" + "=".repeat(50));
    console.log("✅ Database rebuilt successfully!");
    console.log("=".repeat(50));
    console.log("\nYou can now:");
    console.log("  - Start the application");
    console.log("  - Create new episodes");
    console.log("  - Run 'npm run db:studio' to view the database");
}

main().catch((error) => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
});

