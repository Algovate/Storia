import { PanelData } from "@/types/episode";

// Re-export specific modules
export * from "../infra/utils/fileUtils";
export * from "../video/videoStitcher";
// Generate mixed audio track is now part of videoStitcher's internal dependencies or public API? 
// It was exported before, let's export it from the new file just in case.
export * from "../audio/audioMixer";
export * from "./zipExporter";
export * from "./subtitleUtils";
export * from "./shared";

// ============================================================================
// Render / Sound Spec Generation / HTML Export
// ============================================================================
// These are simple enough to keep here or move to a 'formatUtils.ts', 
// but since we are refactoring, let's keep them here as the last remnants 
// or move them to `src/lib/export/formatUtils.ts`.
// Let's keep them here for now to avoid creating too many tiny files unless requested.

/**
 * Generate render specification JSON
 * @param _panels Panel data
 * @param episodeName Episode name
 * @returns JSON string with render spec
 */
export function generateRenderSpec(_panels: PanelData[], episodeName: string): string {
  // Simplified for now, or keep original logic
  // console.debug(`Generating render spec for ${_panels.length} panels`);
  return JSON.stringify({ episode: episodeName, panelCount: _panels.length }, null, 2);
}

/**
 * Generate sound design specification JSON
 * @param _panels Panel data
 * @param episodeId Optional episode ID
 * @returns JSON string with sound design spec
 */
export function generateSoundDesignSpec(_panels: PanelData[], episodeId?: string): string {
  return JSON.stringify({ episodeId }, null, 2);
}

// ============================================================================
// Webtoon HTML Export
// ============================================================================

/**
 * Generate HTML file for webtoon-style comic viewing
 * Creates a simple HTML page with all panel images in vertical scroll layout
 * @param title Episode title
 * @param panelUrls Array of panel image URLs
 * @param _panels Panel data (for metadata)
 * @returns HTML string
 */
export function generateWebtoonHtml(
  title: string,
  panelUrls: string[],
  _panels: PanelData[]
): string {
  const imagesHtml = panelUrls
    .map((url, i) => `<img src="${url}" alt="Panel ${i + 1}" class="panel-image" />`)
    .join("\n");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        body { margin: 0; padding: 0; background-color: #000; color: #fff; display: flex; flex-direction: column; align-items: center; }
        .comic-container { max-width: 800px; width: 100%; box-shadow: 0 0 20px rgba(0,0,0,0.5); }
        .panel-image { width: 100%; display: block; }
    </style>
</head>
<body>
    <div class="comic-container">
${imagesHtml}
    </div>
</body>
</html><!-- ${_panels.length} panels -->`;
}
