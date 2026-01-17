import { runScriptCommand } from './script';
import { runPanelInfoCommand } from './panel';
import { runCharactersCommand } from './characters';
import { runScenesCommand } from './scenes';
import { runLocationsCommand } from './locations';
import { runItemsCommand } from './items';
import { runEpisodeCommand } from './episode';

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

export interface ShowCharactersOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export interface ShowScenesOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export interface ShowLocationsOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export interface ShowItemsOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export interface ShowEpisodeOptions {
    json?: boolean;
    output?: string;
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

/**
 * Handle 'show characters' command
 */
export async function showCharacters(episodeId: string, options: ShowCharactersOptions = {}) {
    await runCharactersCommand(episodeId, {
        json: options.json,
        output: options.output,
        detailed: options.detailed,
    });
}

/**
 * Handle 'show scenes' command
 */
export async function showScenes(episodeId: string, options: ShowScenesOptions = {}) {
    await runScenesCommand(episodeId, {
        json: options.json,
        output: options.output,
        detailed: options.detailed,
    });
}

/**
 * Handle 'show locations' command
 */
export async function showLocations(episodeId: string, options: ShowLocationsOptions = {}) {
    await runLocationsCommand(episodeId, {
        json: options.json,
        output: options.output,
        detailed: options.detailed,
    });
}

/**
 * Handle 'show items' command
 */
export async function showItems(episodeId: string, options: ShowItemsOptions = {}) {
    await runItemsCommand(episodeId, {
        json: options.json,
        output: options.output,
        detailed: options.detailed,
    });
}

/**
 * Handle 'show episode' command
 */
export async function showEpisode(episodeId: string, options: ShowEpisodeOptions = {}) {
    await runEpisodeCommand(episodeId, {
        json: options.json,
        output: options.output,
    });
}
