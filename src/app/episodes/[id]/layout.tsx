
import { SocketProvider } from "@/contexts/SocketContext";
import { use } from "react";

export default function EpisodeLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);

    return (
        <SocketProvider episodeId={id}>
            {children}
        </SocketProvider>
    );
}
