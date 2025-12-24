import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db";
import { Button, Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { WorkflowStepper, ProjectStatusBadge } from "@/components/project";
import {
    ArrowLeft,
    BookText,
    Users,
    LayoutGrid,
    Wand2,
    Download,
    Settings,
    ChevronRight
} from "lucide-react";

interface ProjectPageProps {
    params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: ProjectPageProps) {
    const { id } = await params;

    const project = await prisma.project.findUnique({
        where: { id },
        include: {
            story: true,
            characters: {
                include: { referenceImage: true },
            },
            panels: true,
        },
    });

    if (!project) {
        notFound();
    }

    const steps = [
        {
            title: "故事输入",
            description: "输入或粘贴你的故事文本，AI 将自动解析分镜",
            icon: BookText,
            href: `/projects/${id}/story`,
            disabled: false,
            status: project.story ? "done" : "current",
        },
        {
            title: "角色确认",
            description: "确认角色设定并生成角色母图",
            icon: Users,
            href: `/projects/${id}/characters`,
            disabled: !project.story,
            status: project.characters.some(c => c.referenceImage?.isConfirmed)
                ? "done"
                : project.story
                    ? "current"
                    : "pending",
        },
        {
            title: "分镜编辑",
            description: "预览和调整分镜设置",
            icon: LayoutGrid,
            href: `/projects/${id}/storyboard`,
            disabled: !project.characters.some(c => c.referenceImage?.isConfirmed),
            status: project.panels.length > 0 ? "done" : "pending",
        },
        {
            title: "生成漫画",
            description: "开始生成一致性漫画",
            icon: Wand2,
            href: `/projects/${id}/generate`,
            disabled: project.panels.length === 0,
            status: project.panels.some(p => p.imageUrl) ? "done" : "pending",
        },
        {
            title: "导出",
            description: "下载 Webtoon、PNG 或 PDF 格式",
            icon: Download,
            href: `/projects/${id}/export`,
            disabled: !project.panels.some(p => p.imageUrl),
            status: project.status === "DONE" ? "done" : "pending",
        },
    ];

    return (
        <div className="min-h-screen">
            {/* Header */}
            <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Link
                                href="/"
                                className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                <span className="hidden sm:inline">返回项目列表</span>
                            </Link>
                            <div className="h-4 w-px bg-border" />
                            <h1 className="font-semibold truncate max-w-[200px] sm:max-w-none">
                                {project.name}
                            </h1>
                            <ProjectStatusBadge status={project.status} />
                        </div>

                        <Button variant="ghost" size="icon">
                            <Settings className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Workflow stepper */}
                <Card className="mb-8">
                    <CardContent className="py-6">
                        <WorkflowStepper currentStatus={project.status} />
                    </CardContent>
                </Card>

                {/* Description */}
                {project.description && (
                    <Card className="mb-8">
                        <CardContent className="py-4">
                            <p className="text-muted-foreground">{project.description}</p>
                        </CardContent>
                    </Card>
                )}

                {/* Steps grid */}
                <div className="grid gap-4">
                    {steps.map((step, index) => (
                        <Link
                            key={step.title}
                            href={step.disabled ? "#" : step.href}
                            className={step.disabled ? "cursor-not-allowed" : ""}
                        >
                            <Card
                                variant={step.disabled ? "default" : "interactive"}
                                className={step.disabled ? "opacity-50" : ""}
                            >
                                <CardContent className="p-6">
                                    <div className="flex items-center gap-4">
                                        <div className={`
                      flex h-12 w-12 shrink-0 items-center justify-center rounded-xl
                      ${step.status === "done"
                                                ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400"
                                                : step.status === "current"
                                                    ? "bg-primary-100 text-primary-600 dark:bg-primary-900 dark:text-primary-400"
                                                    : "bg-muted text-muted-foreground"
                                            }
                    `}>
                                            <step.icon className="h-6 w-6" />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-muted-foreground">
                                                    步骤 {index + 1}
                                                </span>
                                                {step.status === "done" && (
                                                    <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded-full dark:bg-green-900 dark:text-green-400">
                                                        已完成
                                                    </span>
                                                )}
                                            </div>
                                            <h3 className="font-semibold mt-0.5">{step.title}</h3>
                                            <p className="text-sm text-muted-foreground mt-1">
                                                {step.description}
                                            </p>
                                        </div>

                                        {!step.disabled && (
                                            <ChevronRight className="h-5 w-5 text-muted-foreground" />
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    ))}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 mt-8">
                    <Card>
                        <CardContent className="py-4 text-center">
                            <div className="text-2xl font-bold">{project.characters.length}</div>
                            <div className="text-sm text-muted-foreground">角色</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="py-4 text-center">
                            <div className="text-2xl font-bold">{project.panels.length}</div>
                            <div className="text-sm text-muted-foreground">分镜</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="py-4 text-center">
                            <div className="text-2xl font-bold">
                                {project.panels.filter(p => p.imageUrl).length}
                            </div>
                            <div className="text-sm text-muted-foreground">已生成</div>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
