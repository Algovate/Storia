import Image from "next/image";
import { MapPin } from "lucide-react";
import type { LocationInfo } from "../hooks/useContextHelpers";

interface ContextLocationProps {
    location: LocationInfo;
}

export function ContextLocation({ location }: ContextLocationProps) {
    return (
        <div className="relative group rounded-md overflow-hidden border border-border/40 bg-muted/20">
            {/* Background Image / Placeholder */}
            <div className="h-24 w-full relative bg-muted/30 flex items-center justify-center overflow-hidden">
                {location.imageUrl ? (
                    <Image
                        src={location.imageUrl}
                        alt={location.name}
                        fill
                        className="object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <MapPin className="h-8 w-8 text-muted-foreground/20" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />

                {/* Overlay Text */}
                <div className="absolute bottom-2 left-3 right-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-foreground/80 mb-0.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                        <span>{location.source}</span>
                    </div>
                    <div className="text-sm font-bold text-foreground truncate pl-5">
                        {location.name}
                    </div>
                </div>
            </div>
        </div>
    );
}
