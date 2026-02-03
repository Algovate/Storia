/**
 * useDryRunState - Custom hook for managing DryRunDialog state
 */

import { useState, useEffect } from 'react';
import type { DryRunResult } from '../types';
import { findGridImage } from '../utils/imageClassifier';

export function useDryRunState(open: boolean, data: DryRunResult | null) {
    const [editedPrompt, setEditedPrompt] = useState<string>("");
    const [useGridReference, setUseGridReference] = useState(false);
    const [gridImageUrl, setGridImageUrl] = useState<string | null>(null);

    // Reset state when data changes
    useEffect(() => {
        if (open && data) {
            setEditedPrompt(data.prompt || "");

            // Detect grid image
            const gridImg = findGridImage(data.referenceImages, data.inputs);
            if (gridImg) {
                setGridImageUrl(gridImg.data);
                setUseGridReference(true);
            } else {
                setGridImageUrl(null);
                setUseGridReference(false);
            }
        } else if (!open) {
            setEditedPrompt("");
            setGridImageUrl(null);
            setUseGridReference(false);
        }
    }, [open, data]);

    return {
        editedPrompt,
        setEditedPrompt,
        useGridReference,
        setUseGridReference,
        gridImageUrl
    };
}
