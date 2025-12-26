/**
 * Consistency Profiles for different comic modes
 * Defines similarity thresholds and weights for consistency checking
 */

export interface ConsistencyProfile {
  character_similarity_threshold: number;
  color_similarity_threshold: number;
  pose_weight: number;
  style_weight: number;
}

/**
 * Normal Comic Mode Profile
 * Stricter thresholds for consistent character appearance
 */
export const NORMAL_PROFILE: ConsistencyProfile = {
  character_similarity_threshold: 0.65,
  color_similarity_threshold: 0.75,
  pose_weight: 0.3,
  style_weight: 0.5,
};

/**
 * Action Comic Mode Profile
 * Relaxed thresholds to allow for dynamic poses and action sequences
 */
export const ACTION_COMIC_PROFILE: ConsistencyProfile = {
  character_similarity_threshold: 0.75, // Still high for character identity
  color_similarity_threshold: 0.40, // Lowered for B&W vs Color comparison
  pose_weight: 0.2, // Lower weight on pose (allows more variation)
  style_weight: 0.4, // Moderate style consistency
};

/**
 * Profile registry
 */
export const PROFILES: Record<string, ConsistencyProfile> = {
  normal: NORMAL_PROFILE,
  action_comic: ACTION_COMIC_PROFILE,
};

/**
 * Get consistency profile for a comic mode
 */
export function getConsistencyProfile(comicMode: string | null | undefined): ConsistencyProfile {
  if (comicMode === "action") {
    return ACTION_COMIC_PROFILE;
  }
  return NORMAL_PROFILE;
}

