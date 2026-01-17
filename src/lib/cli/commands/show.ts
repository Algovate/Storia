import { runScriptCommand } from './script';
import { runPanelInfoCommand } from './panel';

export interface ShowScriptOptions {
    showBeats?: boolean;
    json?: boolean;
    output?: string;
}

export interface ShowPanelsOptions {
    panelIndices?: number[];
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

/**
 * Handle 'show script' command
 */
export async function showScript(episodeId: string, options: ShowScriptOptions = {}) {
    await runScriptCommand(episodeId, {
        showBeats: options.showBeats,
        json: options.json,
        output: options.output,
    });
}

/**
 * Handle 'show panels' command (list all panels)
 */
export async function showPanels(episodeId: string, options: ShowPanelsOptions = {}) {
    await runPanelInfoCommand(episodeId, {
        panelIndices: undefined, // Show all panels
        json: options.json,
        output: options.output,
        detailed: options.detailed,
    });
}

/**
 * Handle 'show panel <index>' command (show specific panel(s))
 */
export async function showPanel(episodeId: string, panelIndices: number[], options: Omit<ShowPanelsOptions, 'panelIndices'> = {}) {
    await runPanelInfoCommand(episodeId, {
        panelIndices,
        json: options.json,
        output: options.output,
        detailed: options.detailed ?? panelIndices.length === 1,
    });
}
