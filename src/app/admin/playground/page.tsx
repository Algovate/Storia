"use client";

import Link from "next/link";
import { Image as ImageIcon, Video, Mic, MessageSquare, ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function PlaygroundLandingPage() {
    const categories = [
        {
            id: "image",
            title: "Image Generation",
            description: "Test text-to-image models like Gemini, Doubao, and Flux.",
            icon: ImageIcon,
            href: "/admin/playground/image",
            color: "text-blue-500",
            bgColor: "bg-blue-500/10",
        },
        {
            id: "video",
            title: "Video Generation",
            description: "Test text-to-video and image-to-video capabilities.",
            icon: Video,
            href: "/admin/playground/video",
            color: "text-purple-500",
            bgColor: "bg-purple-500/10",
        },
        {
            id: "tts",
            title: "Text to Speech",
            description: "Evaluate voice synthesis models and voice cloning.",
            icon: Mic,
            href: "/admin/playground/tts",
            color: "text-amber-500",
            bgColor: "bg-amber-500/10",
        },
        {
            id: "text",
            title: "Text / LLM",
            description: "Experiment with prompt engineering and LLM responses.",
            icon: MessageSquare,
            href: "/admin/playground/text",
            color: "text-green-500",
            bgColor: "bg-green-500/10",
        },
    ];

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-5xl mx-auto space-y-8">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Model Playground</h1>
                    <p className="text-muted-foreground mt-2 text-lg">
                        Select a category to test and evaluate different AI models.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {categories.map((category) => (
                        <Link key={category.id} href={category.href} className="block group h-full">
                            <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md cursor-pointer">
                                <CardHeader>
                                    <div className="flex items-start justify-between">
                                        <div className={`p-3 rounded-lg ${category.bgColor} ${category.color} mb-4`}>
                                            <category.icon className="w-6 h-6" />
                                        </div>
                                        <ArrowRight className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0" />
                                    </div>
                                    <CardTitle className="text-xl">{category.title}</CardTitle>
                                    <CardDescription className="text-base mt-2">
                                        {category.description}
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}
