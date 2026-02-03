import { Card, CardContent } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import { PanelCardHeader } from "./components/PanelCardHeader";
import { PanelImageDisplay } from "./components/PanelImageDisplay";
import { PanelViewMode } from "./components/PanelViewMode";
import { PanelEditForm } from "./components/PanelEditForm";

interface PanelEditCardProps {
    panel: Panel;
    isEditing: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string, value: string) => void;
    onAIPlan?: () => Promise<void>;
}

export function PanelEditCard({
    panel,
    isEditing,
    isSaving,
    hasUnsavedChanges,
    onEdit,
    onCancel,
    onSave,
    onChange,
    onAIPlan,
}: PanelEditCardProps) {
    return (
        <Card
            className={cn(
                "transition-all hover:shadow-md overflow-hidden",
                isEditing && "ring-2 ring-primary shadow-lg",
                hasUnsavedChanges && !isEditing && "ring-1 ring-yellow-500/50"
            )}
        >
            <PanelCardHeader
                order={panel.order}
                isEditing={isEditing}
                isSaving={isSaving}
                hasUnsavedChanges={hasUnsavedChanges}
                onEdit={onEdit}
                onCancel={onCancel}
                onSave={onSave}
            />

            <CardContent className="p-3 space-y-3">
                <PanelImageDisplay
                    imageUrl={panel.imageUrl}
                    dialogue={panel.dialogue}
                    order={panel.order}
                    isEditing={isEditing}
                />

                {isEditing ? (
                    <PanelEditForm
                        panel={panel}
                        onChange={onChange}
                        onAIPlan={onAIPlan}
                    />
                ) : (
                    <PanelViewMode panel={panel} />
                )}
            </CardContent>
        </Card>
    );
}
