import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Loader2, Upload, Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import { useToast } from "@/components/ui";

interface ImageUploadInputProps {
    imageUrl: string;
    onImageUrlChange: (url: string) => void;
    onFileSelect: (file: File | null) => void;
    label?: string;
    isUploading?: boolean;
    className?: string;
}

export function ImageUploadInput({
    imageUrl,
    onImageUrlChange,
    onFileSelect,
    label = "参考图片",
    isUploading = false,
    className
}: ImageUploadInputProps) {
    const toast = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isValidImage, setIsValidImage] = useState(true);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        // Create preview
        const objectUrl = URL.createObjectURL(file);
        setPreviewUrl(objectUrl);
        onFileSelect(file);
        onImageUrlChange(""); // Clear URL input to avoid confusion
        setIsValidImage(true);

        // Reset file input
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleUrlChange = (value: string) => {
        onImageUrlChange(value);
        if (value) {
            setPreviewUrl(null);
            onFileSelect(null);
            setIsValidImage(true);
        }
    };

    return (
        <div className={className}>
            <Label htmlFor="image-upload">{label}</Label>
            <div className="space-y-2 mt-1">
                <div className="flex gap-2">
                    <input
                        id="image-upload"
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="flex-1"
                    >
                        {isUploading ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                上传中...
                            </>
                        ) : (
                            <>
                                <Upload className="h-4 w-4 mr-2" />
                                上传本地图片
                            </>
                        )}
                    </Button>
                </div>
                <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">或输入图片 URL</Label>
                    <Input
                        value={imageUrl}
                        onChange={(e) => handleUrlChange(e.target.value)}
                        placeholder="https://example.com/image.png"
                        className="font-mono text-xs"
                    />
                </div>
                {(previewUrl || imageUrl) && (
                    <div className="relative aspect-video w-full rounded-lg border overflow-hidden bg-muted">
                        <Image
                            src={previewUrl || imageUrl}
                            alt="Preview"
                            fill
                            className="object-cover"
                            sizes="(max-width: 768px) 100vw, 50vw"
                            onLoad={() => setIsValidImage(true)}
                            onError={() => setIsValidImage(false)}
                            unoptimized
                        />
                        {!isValidImage && (
                            <div className="absolute inset-0 flex items-center justify-center bg-destructive/10 text-destructive text-xs">
                                无效的图片链接
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
