/**
 * Shared type definitions for project filtering and display
 */

import type { Project } from "@/types/project";

/**
 * Project with additional count fields for display
 */
export type ProjectWithCounts = Project & {
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
};

