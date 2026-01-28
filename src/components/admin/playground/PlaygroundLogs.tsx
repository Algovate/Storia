import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEffect, useRef } from "react";

export interface Log {
    time: string;
    message: string;
    type: 'info' | 'success' | 'error' | 'warning';
}

interface PlaygroundLogsProps {
    logs: Log[];
    onClear: () => void;
    className?: string; // For margin/width customization
    height?: string; // 'h-64' or 'max-h-80' etc.
}

export function PlaygroundLogs({ logs, onClear, className = "", height = "h-40" }: PlaygroundLogsProps) {
    const logsEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll logs
    useEffect(() => {
        if (logsEndRef.current) {
            logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs]);

    if (logs.length === 0) return null;

    return (
        <div className={`bg-muted/30 rounded-lg overflow-hidden border ${className}`}>
            <div className="bg-muted/50 px-3 py-1.5 flex items-center justify-between text-[10px] font-medium text-muted-foreground border-b">
                <span>运行日志</span>
                <Button variant="ghost" size="sm" className="h-4 w-4 p-0 hover:bg-muted" onClick={onClear}>
                    <X className="h-3 w-3" />
                </Button>
            </div>
            <div className={`p-2 space-y-0.5 ${height} overflow-y-auto text-[10px] font-mono bg-card/50`}>
                {logs.map((log, i) => (
                    <div key={i} className={`flex gap-2 ${log.type === 'error' ? 'text-red-500' :
                        log.type === 'success' ? 'text-green-500' :
                            log.type === 'warning' ? 'text-amber-500' :
                                'text-muted-foreground'
                        }`}>
                        <span className="opacity-50 shrink-0">[{log.time}]</span>
                        <span className="break-all">{log.message}</span>
                    </div>
                ))}
                <div ref={logsEndRef} />
            </div>
        </div>
    );
}
