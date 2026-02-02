import type { ShowCommandOptions } from "./output";
import {
    printHeader,
    printEpisodeInfo,
    printSection,
    printLegend,
    printDetailedHint,
    handleNoData,
    outputResult
} from "./output";

export interface ResourceShowOptions<T> {
    episodeId: string;
    episodeName: string;
    items: T[];
    itemType: string;
    itemTypePlural: string;
    extraInfo?: string;
    options: ShowCommandOptions;
    mapping: (item: T) => any;
    printItem: (item: T, detailed: boolean) => void;
    legend?: Record<string, string>;
    noDataSuggestion?: string;
}

/**
 * Generic utility to handle "show" command logic for resources
 */
export async function runResourceShowCommand<T>(config: ResourceShowOptions<T>) {
    const {
        episodeId,
        episodeName,
        items,
        itemType,
        itemTypePlural,
        extraInfo,
        options,
        mapping,
        printItem,
        legend,
        noDataSuggestion
    } = config;

    const { json = false, output, detailed = false } = options;

    if (!json) {
        printHeader(`SHOW ${itemTypePlural.toUpperCase()}`, episodeId);
    }

    if (items.length === 0) {
        handleNoData(itemTypePlural, noDataSuggestion);
        return;
    }

    if (!json) {
        printEpisodeInfo(episodeName, items.length, itemTypePlural, extraInfo);
    }

    // Prepare data
    const itemsData = items.map(mapping);

    const fullData = {
        episodeId,
        episodeName,
        [`total${itemTypePlural.charAt(0).toUpperCase()}${itemTypePlural.slice(1)}`]: items.length,
        [itemTypePlural]: itemsData
    };

    // Output
    outputResult(fullData, {
        json,
        output,
        formatter: () => {
            printSection(itemTypePlural.toUpperCase());

            for (const item of items) {
                printItem(item, detailed);
            }

            if (legend) {
                printLegend(legend);
            }

            if (!detailed) {
                printDetailedHint();
            }
        }
    });
}
