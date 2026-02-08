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
}

const sizeClasses = {
    sm: "w-10 h-10",
    md: "w-14 h-14",
    lg: "w-20 h-20"
};

const iconSizes = {
    sm: "w-5 h-5",
    md: "w-6 h-6",
    lg: "w-8 h-8"
};

const imageSizes = {
    sm: "40px",
    md: "56px",
    lg: "80px"
};

/**
 * Reusable character thumbnail component with consistent styling
 */
export const CharacterThumbnail = React.memo(({
    imageUrl,
    name,
    size = "md",
    overlay,
    iconVariant = "single"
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
                />
            ) : (
                <Icon className={cn("text-muted-foreground/50", iconSizes[size])} />
            )}
            {overlay}
        </div>
    );
});

CharacterThumbnail.displayName = "CharacterThumbnail";
