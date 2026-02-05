
import { NextResponse } from "next/server";
import * as fs from "node:fs";
import * as path from "node:path";
import yaml from "js-yaml";
import { getCurrentUser } from "@/lib/auth/utils";

const CONFIG_PATH = path.join(process.cwd(), "config", "ai.yaml");

export async function GET() {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        if (!fs.existsSync(CONFIG_PATH)) {
            return new NextResponse("Config file not found", { status: 404 });
        }
        const fileContents = fs.readFileSync(CONFIG_PATH, "utf8");
        const doc = yaml.load(fileContents) as any;

        // Return mostly the models section, but maybe we want the whole structure 
        // to be able to save it back correctly?
        // Let's just return the whole doc for now so the UI can be flexible
        return NextResponse.json(doc);
    } catch (error) {
        console.error("Failed to read config:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await req.json();

        // We expect the body to contain the updates. 
        // For safety, we should assume the body contains the 'models' object 
        // and we merge it into the existing config.

        if (!fs.existsSync(CONFIG_PATH)) {
            return new NextResponse("Config file not found", { status: 404 });
        }

        const fileContents = fs.readFileSync(CONFIG_PATH, "utf8");
        const doc = yaml.load(fileContents) as any;

        // Update models
        if (body.models) {
            doc.models = { ...doc.models, ...body.models };
        }

        // We can also allow updating defaults and image_generation if needed
        // but let's stick to models for now as per request.

        // Write back
        const newYaml = yaml.dump(doc, {
            indent: 2,
            lineWidth: -1, // Don't break long lines
            noRefs: true
        });

        fs.writeFileSync(CONFIG_PATH, newYaml, "utf8");

        return NextResponse.json({ success: true, models: doc.models });
    } catch (error) {
        console.error("Failed to update config:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
