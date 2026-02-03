import { ScrollArea } from "@/components/ui/scroll-area";
import { Image as ImageIcon } from "lucide-react";
import { GridImageSection } from './GridImageSection';
import { ReferenceImagesPanel } from './ReferenceImagesPanel';
import type { ClassifiedImage } from '../utils/imageClassifier';
import { LABELS } from '../constants';

interface ReferenceAssetsPanelProps {
    gridImageUrl: string | null;
    useGridReference: boolean;
    onToggleGrid: (value: boolean) => void;
    classifiedImages: ClassifiedImage[];
}

export function ReferenceAssetsPanel({
    gridImageUrl,
    useGridReference,
    onToggleGrid,
    classifiedImages
}: ReferenceAssetsPanelProps) {
    return (
        <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
            <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                    {LABELS.ASSETS_SECTION_TITLE}
                </h3>
            </div>

            <ScrollArea className="flex-1 bg-muted/5">
                <div className="p-4 space-y-6">
                    {/* Grid Image Section */}
                    <GridImageSection
                        gridImageUrl={gridImageUrl}
                        useGridReference={useGridReference}
                        onToggleGrid={onToggleGrid}
                    />

                    {/* Reference Images */}
                    {classifiedImages.length > 0 ? (
                        <ReferenceImagesPanel images={classifiedImages} />
                    ) : gridImageUrl ? null : (
                        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground opacity-50 space-y-2">
                            <ImageIcon className="w-8 h-8 stroke-1" />
                            <span className="text-xs font-mono">{LABELS.NO_ASSETS}</span>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
