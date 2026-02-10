import { ReactNode } from "react";

interface ResizableSplitLayoutProps {
    sidebar: ReactNode;
    content: ReactNode;
    sidebarWidth: number;
    isSidebarVisible: boolean;
    onResizeStart: (e: React.MouseEvent) => void;
}

export function ResizableSplitLayout({
    sidebar,
    content,
    sidebarWidth,
    isSidebarVisible,
    onResizeStart
}: ResizableSplitLayoutProps) {
    return (
        <div className="flex-1 flex overflow-hidden relative">
            {/* Left Panel: Sidebar (Collapsible) */}
            <div
                className={`border-r bg-muted/10 flex flex-col transition-all duration-300 ease-in-out relative z-10 ${isSidebarVisible ? "" : "w-0 opacity-0 overflow-hidden"}`}
                style={{ width: isSidebarVisible ? sidebarWidth : 0 }}
            >
                <div className="absolute inset-0 overflow-y-auto custom-scrollbar">
                    {sidebar}
                </div>
            </div>

            {/* Drag Handle */}
            {isSidebarVisible && (
                <div
                    className="w-1 hover:w-1.5 cursor-col-resize bg-border hover:bg-primary/50 transition-colors z-20 -ml-0.5 relative flex flex-col justify-center items-center group"
                    onMouseDown={onResizeStart}
                >
                    <div className="h-8 w-1 rounded-full bg-border group-hover:bg-primary transition-colors" />
                </div>
            )}

            {/* Right Panel: Content */}
            <div className="flex-1 overflow-y-auto bg-background p-6 custom-scrollbar min-w-[300px]">
                {content}
            </div>
        </div>
    );
}
