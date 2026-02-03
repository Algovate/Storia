/**
 * Shared state components for DryRunDialog
 */
import { LABELS } from '../../constants';

export function LoadingState() {
    return (
        <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="text-center space-y-3">
                <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
                <p className="text-sm text-muted-foreground">{LABELS.LOADING_MESSAGE}</p>
            </div>
        </div>
    );
}

export function ErrorState({ error }: { error: string }) {
    return (
        <div className="p-4 bg-destructive/10 text-destructive rounded-md border border-destructive/20">
            <h4 className="font-semibold mb-1">{LABELS.ERROR_TITLE}</h4>
            <p className="text-sm">{error}</p>
        </div>
    );
}
