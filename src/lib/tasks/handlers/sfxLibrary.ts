import fs from "fs";
import path from "path";
import AdmZip from "adm-zip";
import { Readable } from "stream";
import { finished } from "stream/promises";
import ffmpegPath from "@ffmpeg-installer/ffmpeg";
import { execFile } from "child_process";
import { promisify } from "util";
import prisma from "@/lib/infra/db";
import { AsyncTask, AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { loadRuntimeSfxLibrary } from "@/lib/audio/sfxLibraryRuntime";
import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";

const execFileAsync = promisify(execFile);

const KENNEY_PACKS = [
    {
        name: "impact-sounds",
        url: "https://kenney.nl/data/assets/impact-sounds.zip",
    },
    {
        name: "ui-audio",
        url: "https://github.com/Calinou/kenney-interface-sounds/archive/refs/heads/master.zip",
    },
    {
        name: "rpg-audio",
        url: "https://github.com/Loppansson/kenney-rpg-audio-for-godot/archive/refs/heads/main.zip",
    },
];

const AUDIO_EXTENSIONS = [".mp3", ".ogg", ".wav"];
const MIN_VALID_FILE_SIZE = 1024;

async function downloadFile(url: string, destPath: string): Promise<void> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download ${url}: ${res.statusText}`);
    if (!res.body) throw new Error(`No body in response from ${url}`);

    const fileStream = fs.createWriteStream(destPath);
    fileStream.setMaxListeners(0);
    // @ts-expect-error: Types conflict between web streams and node streams
    await finished(Readable.fromWeb(res.body).pipe(fileStream));
}

async function downloadAndExtractPack(
    pack: { name: string; url: string },
    tempDir: string
): Promise<boolean> {
    const zipPath = path.join(tempDir, `${pack.name}.zip`);

    try {
        await downloadFile(pack.url, zipPath);
        const zip = new AdmZip(zipPath);
        zip.extractAllTo(path.join(tempDir, pack.name), true);
        return true;
    } catch (err) {
        console.warn(`[SFX Sync] Could not download/extract ${pack.name}:`, err);
        return false;
    }
}

function scanForAudioFiles(dir: string): string[] {
    const results: string[] = [];
    if (!fs.existsSync(dir)) return results;

    const items = fs.readdirSync(dir);
    for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            results.push(...scanForAudioFiles(fullPath));
        } else if (AUDIO_EXTENSIONS.some(ext => item.endsWith(ext))) {
            results.push(fullPath);
        }
    }

    return results;
}

function normalizeKeyword(keyword: string): string {
    const mappings: Record<string, string> = {
        footsteps: "footstep",
        collision: "impact",
    };
    return mappings[keyword] || keyword;
}

function extractKeywords(filename: string): string[] {
    return filename
        .replace("sfx_", "")
        .replace(".mp3", "")
        .split("_")
        .map(normalizeKeyword);
}

function findBestMatch(
    keywords: string[],
    audioFiles: string[],
    usedFiles: Set<string>
): string | undefined {
    let match = audioFiles.find(filePath => {
        const fileName = path.basename(filePath).toLowerCase();
        return keywords.every(k => fileName.includes(k));
    });

    if (!match && keywords.length > 0) {
        const primary = keywords[0];
        if (primary.length > 2) {
            match = audioFiles.find(filePath => {
                const fileName = path.basename(filePath).toLowerCase();
                return fileName.includes(primary) && !usedFiles.has(filePath);
            });
        }
    }

    return match;
}

function mapExtractedFiles(
    audioFiles: string[],
    publicSfxDir: string,
    library: ReturnType<typeof loadRuntimeSfxLibrary>
): { mappedCount: number; usedFiles: Set<string> } {
    let mappedCount = 0;
    const usedFiles = new Set<string>();

    for (const sfx of library) {
        const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);
        if (fs.existsSync(targetPath)) continue;

        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        const keywords = extractKeywords(sfx.filename);
        const bestMatch = findBestMatch(keywords, audioFiles, usedFiles);

        if (bestMatch) {
            fs.copyFileSync(bestMatch, targetPath);
            usedFiles.add(bestMatch);
            mappedCount++;
        }
    }

    return { mappedCount, usedFiles };
}

async function generateMissingSfx(
    apiKey: string,
    publicSfxDir: string,
    library: ReturnType<typeof loadRuntimeSfxLibrary>
): Promise<{ generatedCount: number; errors: string[] }> {
    const suno = new SunoAdapter(apiKey);
    let generatedCount = 0;
    const errors: string[] = [];

    for (const sfx of library) {
        const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);
        const isMissing = !fs.existsSync(targetPath);
        const isTooSmall = !isMissing && fs.statSync(targetPath).size < 1000;

        if (!isMissing && !isTooSmall) continue;

        try {
            const prompt = `Sound Effect: ${sfx.nameEn}, ${sfx.description || sfx.nameEn}. Style: High quality, clear, professional sound effect.`;
            const results = await suno.generate(prompt, true, {
                model: "V4_5ALL",
                customMode: true,
            });

            if (results.length > 0) {
                const trackId = results[0].id;

                await prisma.asyncTask.create({
                    data: {
                        episodeId: "LIBRARY_SYSTEM",
                        panelId: null,
                        type: AsyncTaskType.SFX_GENERATION,
                        externalId: trackId,
                        model: "suno",
                        status: "PENDING",
                        metadata: JSON.stringify({
                            sfxId: sfx.id,
                            targetFilename: sfx.filename,
                            category: sfx.category,
                        }),
                    },
                });

                generatedCount++;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            errors.push(`${sfx.id}: ${message}`);
        }
    }

    return { generatedCount, errors };
}

async function isValidAudio(filePath: string): Promise<boolean> {
    try {
        await execFileAsync(ffmpegPath.path, ["-v", "error", "-i", filePath, "-f", "null", "-"]);
        return true;
    } catch {
        return false;
    }
}

function isAudioFile(filePath: string): boolean {
    return AUDIO_EXTENSIONS.some(ext => filePath.endsWith(ext));
}

async function shouldDeleteFile(filePath: string, stat: fs.Stats): Promise<boolean> {
    if (stat.size < MIN_VALID_FILE_SIZE) {
        return true;
    }

    if (isAudioFile(filePath)) {
        const valid = await isValidAudio(filePath);
        if (!valid) return true;
    }

    return false;
}

async function cleanDirectory(dir: string): Promise<number> {
    if (!fs.existsSync(dir)) return 0;

    let deletedCount = 0;
    const items = fs.readdirSync(dir);

    for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            deletedCount += await cleanDirectory(fullPath);
            if (fs.readdirSync(fullPath).length === 0) {
                fs.rmdirSync(fullPath);
            }
        } else {
            const shouldDelete = await shouldDeleteFile(fullPath, stat);
            if (shouldDelete) {
                fs.unlinkSync(fullPath);
                deletedCount++;
            }
        }
    }

    return deletedCount;
}

interface SfxEntry {
    category: string;
    filename: string;
}

function pruneMissingEntries(sfxDataPath: string, publicSfxDir: string): number {
    if (!fs.existsSync(sfxDataPath)) {
        return 0;
    }

    try {
        const rawData = fs.readFileSync(sfxDataPath, "utf-8");
        const sfxList: SfxEntry[] = JSON.parse(rawData);
        if (!Array.isArray(sfxList)) return 0;

        const originalLength = sfxList.length;
        const validSfx = sfxList.filter(sfx => {
            const filePath = path.join(publicSfxDir, sfx.category, sfx.filename);
            return fs.existsSync(filePath);
        });

        const prunedCount = originalLength - validSfx.length;
        if (prunedCount > 0) {
            fs.writeFileSync(sfxDataPath, JSON.stringify(validSfx, null, 2), "utf-8");
        }

        return prunedCount;
    } catch {
        return 0;
    }
}

export async function handleSfxSyncTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null;
    }
    if (!(await claimAsyncTask(task))) return null;

    if (task.status === AsyncTaskStatus.PENDING) {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 },
        });
    }

    const tempDir = path.join(process.cwd(), "temp_sfx_download");
    const publicSfxDir = path.join(process.cwd(), "public/sfx");

    let metadata: { generateMissing?: boolean; apiKey?: string } = {};
    try {
        metadata = task.metadata ? JSON.parse(task.metadata) : {};
    } catch {
        metadata = {};
    }

    try {
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 5,
        });

        for (let index = 0; index < KENNEY_PACKS.length; index += 1) {
            await downloadAndExtractPack(KENNEY_PACKS[index], tempDir);
            const progress = 5 + Math.round(((index + 1) / KENNEY_PACKS.length) * 30);
            emitTaskUpdate({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: null,
                status: AsyncTaskStatus.RUNNING,
                progress,
            });
        }

        const audioFiles = scanForAudioFiles(tempDir);
        const library = loadRuntimeSfxLibrary();
        const { mappedCount } = mapExtractedFiles(audioFiles, publicSfxDir, library);

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 60,
        });

        let generatedCount = 0;
        let generationErrors: string[] = [];

        const generateMissing = Boolean(metadata.generateMissing);
        const apiKey = metadata.apiKey || process.env.SUNO_API_KEY;
        if (generateMissing && apiKey) {
            const result = await generateMissingSfx(apiKey, publicSfxDir, library);
            generatedCount = result.generatedCount;
            generationErrors = result.errors;
        }

        fs.rmSync(tempDir, { recursive: true, force: true });

        const resultMetadata = {
            mappedCount,
            generatedCount,
            errors: generationErrors.length > 0 ? generationErrors : undefined,
        };

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                metadata: JSON.stringify({ ...metadata, ...resultMetadata }),
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            metadata: resultMetadata,
        });

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }

        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMsg, progress: 100 },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}

export async function handleSfxCleanTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null;
    }
    if (!(await claimAsyncTask(task))) return null;

    if (task.status === AsyncTaskStatus.PENDING) {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 },
        });
    }

    let metadata: { prune?: boolean } = {};
    try {
        metadata = task.metadata ? JSON.parse(task.metadata) : {};
    } catch {
        metadata = {};
    }

    try {
        const publicSfxDir = path.join(process.cwd(), "public/sfx");
        const sfxDataPath = path.join(process.cwd(), "public/sfx/sfxData.json");

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 10,
        });

        const deletedCount = await cleanDirectory(publicSfxDir);

        let prunedCount = 0;
        if (metadata.prune) {
            prunedCount = pruneMissingEntries(sfxDataPath, publicSfxDir);
        }

        const resultMetadata = {
            deletedCount,
            prunedCount,
            pruned: Boolean(metadata.prune),
        };

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                metadata: JSON.stringify({ ...metadata, ...resultMetadata }),
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            metadata: resultMetadata,
        });

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMsg, progress: 100 },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}
