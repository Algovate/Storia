import { Button, CardHeader } from "@/components/ui";
import { Loader2, Save, Edit2, X } from "lucide-react";
import { PANEL_UI } from "@/lib/config/constants";

interface PanelCardHeaderProps {
    order: number;
    isEditing: boolean;
    isSaving: boolean;
    hasUnsavedChanges: boolean;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
}

export function PanelCardHeader({
    order,
    isEditing,
    isSaving,
    hasUnsavedChanges,
    onEdit,
    onCancel,
    onSave,
}: PanelCardHeaderProps) {
    return (
        <CardHeader className="py-2.5 px-3 border-b bg-muted/30">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {order + 1}
                    </span>
                    <span className="text-sm font-medium text-foreground">{PANEL_UI.LABEL} {order + 1}</span>
                    {hasUnsavedChanges && !isEditing && (
                        <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" title={PANEL_UI.UNSAVED} />
                    )}
                </div>
                {isEditing ? (
                    <div className="flex gap-1">
                        <Button size="sm" onClick={onSave} disabled={isSaving} className="h-7 px-2 text-xs">
                            {isSaving ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                                <Save className="h-3 w-3" />
                            )}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={onCancel} className="h-7 px-2">
                            <X className="h-3 w-3" />
                        </Button>
                    </div>
                ) : (
                    <Button size="sm" variant="ghost" onClick={onEdit} className="h-7 px-2 text-xs gap-1">
                        <Edit2 className="h-3 w-3" />
                        {PANEL_UI.EDIT}
                    </Button>
                )}
            </div>
        </CardHeader>
    );
}
