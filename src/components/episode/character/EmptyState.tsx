
import { Users } from "lucide-react";

export function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center py-10 px-4 text-center border-2 border-dashed border-border/50 rounded-xl bg-muted/5 hover:bg-muted/10 transition-colors">
            <div className="h-14 w-14 rounded-full bg-muted/50 flex items-center justify-center mb-3 ring-4 ring-background shadow-inner">
                <Users className="h-7 w-7 text-muted-foreground/40" />
            </div>
            <h4 className="text-sm font-semibold text-foreground/80 mb-1">No Characters Yet</h4>
            <p className="text-xs text-muted-foreground max-w-[200px]">
                Parse your story to automatically identify and generate character profiles.
            </p>
        </div>
    );
}
