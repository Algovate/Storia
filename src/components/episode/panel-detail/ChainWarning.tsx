import { AlertTriangle } from "lucide-react";

interface ChainWarningProps {
    message: string;
    detail?: string;
}

/**
 * Warning display for chain-related issues (e.g., missing end frame on previous panel)
 */
export function ChainWarning({ message, detail }: ChainWarningProps) {
    return (
        <div className="relative aspect-video rounded-md border border-dashed border-red-300 bg-red-50 dark:bg-red-900/10 flex flex-col items-center justify-center gap-2 p-2 text-center text-red-600 dark:text-red-400">
            <AlertTriangle className="h-5 w-5 opacity-80" />
            <span className="text-[10px] font-medium">{message}</span>
            {detail && <span className="text-[9px] opacity-80">{detail}</span>}
        </div>
    );
}
