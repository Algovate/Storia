import { EventEmitter } from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockFindEpisode = vi.fn();
const mockDownloadFile = vi.fn();
const mockGenerateOmniRefPrompt = vi.fn(() => "mock prompt");
const mockGetPanelStartFrame = vi.fn();
const mockGetPanelEndFrame = vi.fn();
const mockArchiverFile = vi.fn();
const mockArchiverAppend = vi.fn();

function createEpisodeFixture() {
    return {
        id: "ep_1",
        name: "Episode One",
        story: {
            scenes: [
                {
                    id: "scene_1",
                    referenceImage: null,
                },
            ],
        },
        characters: [],
        panels: [
            {
                id: "p1",
                order: 1,
                sceneId: "scene_1",
                imageUrl: "/img/p1.jpg",
                keyframes: null,
                imagePrompt: "panel 1 prompt",
                action: "panel 1 action",
                charactersOnScreen: null,
            },
            {
                id: "p2",
                order: 2,
                sceneId: "scene_1",
                imageUrl: "/img/p2.jpg",
                keyframes: null,
                imagePrompt: "panel 2 prompt",
                action: "panel 2 action",
                charactersOnScreen: null,
            },
            {
                id: "p3",
                order: 3,
                sceneId: "scene_1",
                imageUrl: "/img/p3.jpg",
                keyframes: null,
                imagePrompt: "panel 3 prompt",
                action: "panel 3 action",
                charactersOnScreen: null,
            },
        ],
    };
}

describe("createVideoAssetsZip", () => {
    let createVideoAssetsZip: typeof import("./videoAssetsExporter").createVideoAssetsZip;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        mockFindEpisode.mockResolvedValue(createEpisodeFixture());
        mockGetPanelStartFrame.mockImplementation((panel: { imageUrl?: string | null }) => panel.imageUrl ?? null);
        mockGetPanelEndFrame.mockImplementation((_keyframes: unknown, nextPanelImageUrl?: string | null) => nextPanelImageUrl ?? null);

        vi.doMock("@/lib/infra/db", () => ({
            default: {
                episode: {
                    findUnique: mockFindEpisode,
                },
            },
        }));

        vi.doMock("@/lib/infra/utils/fileUtils", () => ({
            downloadFile: mockDownloadFile,
        }));

        vi.doMock("@/lib/export/prompts/omniRefPrompt", () => ({
            generateOmniRefPrompt: mockGenerateOmniRefPrompt,
        }));

        vi.doMock("@/lib/panels/keyframes", () => ({
            getPanelStartFrame: mockGetPanelStartFrame,
            getPanelEndFrame: mockGetPanelEndFrame,
        }));

        vi.doMock("@/lib/infra/logger", () => ({
            logger: {
                info: vi.fn(),
                warn: vi.fn(),
                error: vi.fn(),
            },
        }));

        vi.doMock("archiver", () => {
            class MockArchive extends EventEmitter {
                private output: EventEmitter | null = null;

                file = mockArchiverFile;
                append = mockArchiverAppend;
                pointer = vi.fn(() => 0);

                pipe(stream: EventEmitter) {
                    this.output = stream;
                    return this;
                }

                async finalize() {
                    this.output?.emit("close");
                }
            }

            return {
                default: vi.fn(() => new MockArchive()),
            };
        });

        const exporterModule = await import("./videoAssetsExporter");
        createVideoAssetsZip = exporterModule.createVideoAssetsZip;
    });

    it("writes JSON metadata file when jsonOnly is true", async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "video-assets-json-"));
        const outputPath = path.join(dir, "video_assets.json");

        await createVideoAssetsZip("ep_1", outputPath, {
            jsonOnly: true,
            panelIds: ["p1"],
        });

        const content = fs.readFileSync(outputPath, "utf-8");
        const parsed = JSON.parse(content) as { panelCount: number; panels: Array<{ panelId: string }> };

        expect(parsed.panelCount).toBe(1);
        expect(parsed.panels[0]?.panelId).toBe("p1");
        expect(mockArchiverFile).not.toHaveBeenCalled();
    });

    it("uses episode-order next panel for end-frame in sparse panel selection", async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "video-assets-next-"));
        const outputPath = path.join(dir, "video_assets.json");

        await createVideoAssetsZip("ep_1", outputPath, {
            jsonOnly: true,
            panelIds: ["p1", "p3"],
        });

        const content = fs.readFileSync(outputPath, "utf-8");
        const parsed = JSON.parse(content) as {
            panels: Array<{ panelId: string; assets: Array<{ slot: string; url: string }> }>;
        };

        const p1 = parsed.panels.find((panel) => panel.panelId === "p1");
        const endAsset = p1?.assets.find((asset) => asset.slot === "end");

        expect(endAsset?.url).toBe("/img/p2.jpg");
    });

    it("blocks unsafe local paths from being archived", async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "video-assets-zip-"));
        const outputPath = path.join(dir, "video_assets.zip");

        mockGetPanelStartFrame.mockReturnValue("/../../etc/passwd");
        mockGetPanelEndFrame.mockReturnValue(null);

        await createVideoAssetsZip("ep_1", outputPath, {
            jsonOnly: false,
            panelIds: ["p1"],
        });

        expect(mockDownloadFile).not.toHaveBeenCalled();
        expect(mockArchiverFile).not.toHaveBeenCalled();
    });
});
