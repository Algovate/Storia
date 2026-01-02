
import { SocketProvider } from "@/contexts/SocketContext";
import { use } from "react";

export default function ProjectLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);

    return (
        <SocketProvider projectId={id}>
            {children}
        </SocketProvider>
    );
}
