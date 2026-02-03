/**
 * Reference images panel component
 * Displays categorized reference images in organized sections
 */

import { ImageGroup } from './shared/ImageGroup';
import { groupImagesByType, type ClassifiedImage } from '../utils/imageClassifier';

interface ReferenceImagesPanelProps {
    images: ClassifiedImage[];
}

export function ReferenceImagesPanel({ images }: ReferenceImagesPanelProps) {
    const grouped = groupImagesByType(images);

    return (
        <div className="space-y-4">
            {/* Start Frame (with highlight) */}
            <ImageGroup
                title="起始帧 (Start Frame)"
                images={grouped.start}
                columns={2}
                aspectRatio="video"
                highlight
            />

            {/* Character References */}
            <ImageGroup
                title="角色参考"
                images={grouped.char}
                columns={4}
                aspectRatio="square"
            />

            {/* Scene References */}
            <ImageGroup
                title="场景参考"
                images={grouped.scene}
                columns={3}
                aspectRatio="video"
            />

            {/* Prop References */}
            <ImageGroup
                title="道具参考"
                images={grouped.prop}
                columns={4}
                aspectRatio="square"
            />

            {/* Other References - if any */}
            {grouped.other.length > 0 && (
                <ImageGroup
                    title="其他参考"
                    images={grouped.other}
                    columns={3}
                />
            )}
        </div>
    );
}
