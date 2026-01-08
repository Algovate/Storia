import { AlertTriangle } from "lucide-react";

interface ChainWarningProps {
    message: string;
    detail?: string;
}

export function ChainWarning({ message, detail }: ChainWarningProps) {
    return (
        <div className="flex items-start gap-2 p-2 rounded-md bg-yellow-500/10 text-yellow-500 text-xs text-left w-full h-auto max-w-[140px] whitespace-normal">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
                <p className="font-medium leading-tight">{message}</p>
                {detail && <p className="opacity-90 leading-tight text-[10px]">{detail}</p>}
            </div>
        </div>
    );
}
