/**
 * Metadata card component for displaying dry run context information
 */

import type { MediaType, DryRunMetadata } from '../types';
import { MetadataField } from './shared/MetadataField';
import { getMediaTypeLabel, formatSceneText, formatPanelText } from '../utils/formatters';

interface MetadataCardProps {
    mediaType?: MediaType;
    metadata?: DryRunMetadata;
}

export function MetadataCard({ mediaType, metadata }: MetadataCardProps) {
    if (!metadata) return null;

    return (
        <div className="mb-4 p-3 bg-muted/30 rounded-lg border space-y-2 shrink-0">
            <div className="flex items-center gap-4 flex-wrap text-xs">
                {/* Media Type */}
                {mediaType && (
                    <MetadataField
                        label="类型"
                        value={getMediaTypeLabel(mediaType)}
                        variant="badge"
                    />
                )}

                {/* Episode Title */}
                <MetadataField
                    label="剧集"
                    value={metadata.episodeTitle}
                />

                {/* Resource-specific metadata */}
                {metadata.characterName && (
                    <MetadataField label="角色" value={metadata.characterName} />
                )}

                {metadata.itemName && (
                    <div className="flex items-center gap-1.5">
                        <span className="text-muted-foreground">物品:</span>
                        <span className="font-medium">{metadata.itemName}</span>
                        {metadata.category && (
                            <code className="px-1.5 py-0.5 bg-muted rounded text-xs">
                                {metadata.category}
                            </code>
                        )}
                    </div>
                )}

                {metadata.locationName && (
                    <MetadataField label="地点" value={metadata.locationName} />
                )}

                {/* Scene info */}
                {metadata.sceneNumber !== undefined && (
                    <MetadataField
                        label="场景"
                        value={formatSceneText(metadata.sceneNumber, metadata.sceneName) || undefined}
                        variant="code"
                    />
                )}

                {/* Panel info */}
                {metadata.panelOrder !== undefined && (
                    <MetadataField
                        label="分镜"
                        value={formatPanelText(metadata.panelOrder, metadata.totalPanels) || undefined}
                        variant="code"
                    />
                )}

                {/* Image type (for character references) */}
                {metadata.imageType && (
                    <MetadataField
                        label="图像类型"
                        value={metadata.imageType}
                        variant="code"
                    />
                )}
            </div>

            {/* Panel Action */}
            {metadata.panelAction && (
                <div className="text-xs">
                    <span className="text-muted-foreground">动作:</span>
                    <span className="ml-2 text-foreground/80 italic">
                        &quot;{metadata.panelAction}&quot;
                    </span>
                </div>
            )}
        </div>
    );
}
