export function toPublicUrl(imagePath: string | null | undefined): string | null {
    if (!imagePath) return null;
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) return imagePath;

    const baseUrl = process.env.PUBLIC_BASE_URL;
    if (!baseUrl) return imagePath;

    const cleanBase = baseUrl.replace(/\/$/, "");
    const cleanPath = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
    return `${cleanBase}${cleanPath}`;
}

export function isPublicUrl(imagePath: string | null | undefined): boolean {
    if (!imagePath) return false;
    return imagePath.startsWith("http://") || imagePath.startsWith("https://");
}
