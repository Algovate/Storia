import React from "react";
import Image from "next/image";
import { User, Users } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface CharacterThumbnailProps {
    imageUrl: string | null;
    name: string;
    size?: "sm" | "md" | "lg";
    overlay?: React.ReactNode;
    iconVariant?: "single" | "multiple";
    priority?: boolean;
}

const sizeClasses = {
    sm: "w-[71px] h-10",
    md: "w-[100px] h-14",
    lg: "w-[142px] h-20"
};

const iconSizes = {
    sm: "w-5 h-5",
    md: "w-6 h-6",
    lg: "w-8 h-8"
};

const imageSizes = {
    sm: "71px",
    md: "100px",
    lg: "142px"
};

/**
 * Reusable character thumbnail component with consistent styling
 */
export const CharacterThumbnail = React.memo(({
    imageUrl,
    name,
    size = "md",
    overlay,
    iconVariant = "single",
    priority
}: CharacterThumbnailProps) => {
    const Icon = iconVariant === "multiple" ? Users : User;

    return (
        <div className={cn(
            "rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative",
            sizeClasses[size]
        )}>
            {imageUrl ? (
                <Image
                    src={imageUrl}
                    alt={name}
                    fill
                    className="object-cover"
                    sizes={imageSizes[size]}
                    priority={priority}
                />
            ) : (
                <Icon className={cn("text-muted-foreground/50", iconSizes[size])} />
            )}
            {overlay}
        </div>
    );
});

CharacterThumbnail.displayName = "CharacterThumbnail";
