/**
 * Parse and validate layout option value
 */
import { GridLayoutOption } from "@/lib/image/keyframeGrid";

export function getOptionValue(
    optionValues: Map<string, string>,
    key: string,
): string | undefined {
    return optionValues.get(key);
}

export function hasOption(options: Set<string>, key: string): boolean {
    return options.has(key);
}

export function parseLayoutOption(optionValues: Map<string, string>): GridLayoutOption | undefined {
    const layoutValue = getOptionValue(optionValues, "layout");
    if (!layoutValue) {
        return undefined;
    }

    const validLayouts: GridLayoutOption[] = ['auto', '4grid', '6grid', '9grid'];
    if (validLayouts.includes(layoutValue as GridLayoutOption)) {
        return layoutValue as GridLayoutOption;
    }

    console.error(`ERROR: Invalid layout value: ${layoutValue}`);
    console.error(`Valid values: ${validLayouts.join(', ')}`);
    process.exit(1);
}

export function parseIndexExpression(indexStr: string, maxLength: number): number[] {
    const indices = new Set<number>();
    const parts = indexStr.split(",").map((p) => p.trim());

    for (const part of parts) {
        if (part.includes(":")) {
            const [startStr, endStr] = part.split(":").map((s) => s.trim());
            const start = startStr === "" ? 0 : parseInt(startStr, 10);
            const end = endStr === "" ? maxLength : parseInt(endStr, 10);

            if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end < 0) {
                throw new Error(`Invalid slice syntax: ${part}`);
            }

            for (let i = start; i < end && i < maxLength; i++) {
                indices.add(i);
            }
        } else {
            const index = parseInt(part, 10);
            if (Number.isNaN(index) || index < 0) {
                throw new Error(`Invalid index: ${part}`);
            }
            if (index < maxLength) {
                indices.add(index);
            }
        }
    }

    return Array.from(indices).sort((a, b) => a - b);
}

export function parseArguments(args: string[]): {
    positional: string[];
    options: Set<string>;
    optionValues: Map<string, string>;
} {
    const positional: string[] = [];
    const options = new Set<string>();
    const optionValues = new Map<string, string>();

    const valueOptions = new Set([
        'prompt', 'genre', 'length', 'representation-type', 'output',
        'detail-level', 'timeout', 'editing-buffer',
        'step', 'model', 'image-model', 'timeline-model', 'grid-model', 'video-model', 'layout', 'duration'
    ]);

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg.startsWith("--")) {
            if (arg.includes("=")) {
                const [key, ...valueParts] = arg.split("=");
                const keyName = key.slice(2);
                optionValues.set(keyName, valueParts.join("="));
                options.add(keyName);
            } else {
                const keyName = arg.slice(2);
                if (valueOptions.has(keyName) && i + 1 < args.length && !args[i + 1].startsWith("--")) {
                    optionValues.set(keyName, args[i + 1]);
                    options.add(keyName);
                    i++;
                } else {
                    options.add(keyName);
                }
            }
        } else {
            positional.push(arg);
        }
    }

    return { positional, options, optionValues };
}
