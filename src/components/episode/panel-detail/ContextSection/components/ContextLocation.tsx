import Image from "next/image";
import { MapPin } from "lucide-react";
import type { LocationInfo } from "../hooks/useContextHelpers";

interface ContextLocationProps {
    location: LocationInfo;
}

export function ContextLocation({ location }: ContextLocationProps) {
    return (
        <div className="flex flex-col gap-1.5 w-full group">
            <div className="relative h-[60px] w-[106px] rounded-md overflow-hidden bg-muted/40 border border-border/60 flex items-center justify-center shrink-0 transition-all group-hover:border-foreground/40 group-hover:shadow-sm">
                {location.imageUrl ? (
                    <Image
                        src={location.imageUrl}
                        alt={location.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <MapPin className="h-6 w-6 text-muted-foreground/30" />
                )}
            </div>
            <div className="flex flex-col px-0.5 mt-0.5">
                <div className="flex items-center gap-1 text-[9px] text-muted-foreground mb-0.5">
                    <MapPin className="h-3 w-3 text-emerald-500 shrink-0" />
                    <span className="truncate leading-tight">{location.source}</span>
                </div>
                <span className="text-[10px] text-foreground/80 font-medium leading-tight truncate pl-[15px]">
                    {location.name}
                </span>
            </div>
        </div>
    );
}
