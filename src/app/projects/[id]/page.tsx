import { notFound } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/db";
import { Button, Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { Header, Sidebar, PageContainer, PageHeader, Breadcrumb } from "@/components/layout";
import { WorkflowStepper, ProjectStatusBadge } from "@/components/project";
import {
    BookText,
    Users,
    LayoutGrid,
    Wand2,
    Download,
    Settings,
    Users as UsersIcon,
    FileText,
    Image as ImageIcon,
} from "lucide-react";
import { PROJECT_STATUS_CONFIG } from "@/lib/constants";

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

    const statusConfig = PROJECT_STATUS_CONFIG[project.status];

    const sidebarSteps = [
        {
            id: "story",
            title: "故事输入",
            description: "输入故事文本",
            icon: "BookText" as const,
            href: `/projects/${id}/story`,
            status: project.story
                ? ("completed" as const)
                : project.status === "INIT"
                    ? ("current" as const)
                    : ("pending" as const),
        },
        {
            id: "characters",
            title: "角色确认",
            description: "生成角色母图",
            icon: "Users" as const,
            href: `/projects/${id}/characters`,
            status: project.characters.some((c) => c.referenceImage?.isConfirmed)
                ? ("completed" as const)
                : project.story
                    ? ("current" as const)
                    : ("disabled" as const),
        },
        {
            id: "storyboard",
            title: "分镜编辑",
            description: "调整分镜设置",
            icon: "LayoutGrid" as const,
            href: `/projects/${id}/storyboard`,
            status: project.panels.length > 0
                ? ("completed" as const)
                : project.characters.some((c) => c.referenceImage?.isConfirmed)
                    ? ("current" as const)
                    : ("disabled" as const),
        },
        {
            id: "generate",
            title: "生成漫画",
            description: "开始生成",
            icon: "Wand2" as const,
            href: `/projects/${id}/generate`,
            status: project.panels.some((p) => p.imageUrl)
                ? ("completed" as const)
                : project.panels.length > 0
                    ? ("current" as const)
                    : ("disabled" as const),
        },
        {
            id: "export",
            title: "导出",
            description: "下载作品",
            icon: "Download" as const,
            href: `/projects/${id}/export`,
            status: project.status === "DONE"
                ? ("completed" as const)
                : project.panels.some((p) => p.imageUrl)
                    ? ("current" as const)
                    : ("disabled" as const),
        },
    ];

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header
                showNewProject={true}
                projectName={project.name}
                projectStatus={statusConfig.label}
            />

            <div className="flex flex-1 overflow-hidden">
                <Sidebar projectId={id} steps={sidebarSteps} />

                <main className="flex-1 overflow-y-auto">
                    <div className="py-8">
                        <PageContainer>
                            <Breadcrumb
                                items={[
                                    { label: "项目", href: "/" },
                                    { label: project.name },
                                ]}
                                className="mb-6"
                            />

                            <div className="mb-8">
                                <div className="flex items-start justify-between gap-4 mb-4">
                                    <div className="flex-1 min-w-0">
                                        <h1 className="text-3xl font-bold tracking-tight mb-2">
                                            {project.name}
                                        </h1>
                                        {project.description && (
                                            <p className="text-muted-foreground max-w-2xl">
                                                {project.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        <ProjectStatusBadge status={project.status} />
                                        <Button variant="ghost" size="icon" className="hidden sm:flex">
                                            <Settings className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>

                                {/* Workflow stepper - visible on mobile, hidden on desktop (sidebar shows it) */}
                                <Card className="lg:hidden mb-6">
                                    <CardContent className="py-4">
                                        <WorkflowStepper currentStatus={project.status} />
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Stats grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                                <Card>
                                    <CardContent className="p-6">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm text-muted-foreground mb-1">角色数量</p>
                                                <p className="text-3xl font-bold">{project.characters.length}</p>
                                            </div>
                                            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                                                <UsersIcon className="h-6 w-6 text-primary" />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="p-6">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm text-muted-foreground mb-1">分镜数量</p>
                                                <p className="text-3xl font-bold">{project.panels.length}</p>
                                            </div>
                                            <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                                <FileText className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="p-6">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm text-muted-foreground mb-1">已生成</p>
                                                <p className="text-3xl font-bold">
                                                    {project.panels.filter((p) => p.imageUrl).length}
                                                </p>
                                            </div>
                                            <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                                                <ImageIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Quick actions */}
                            <Card>
                                <CardHeader>
                                    <CardTitle>快速操作</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {sidebarSteps.map((step) => {
                                            const IconComponent = step.icon === "BookText" ? BookText :
                                                                 step.icon === "Users" ? Users :
                                                                 step.icon === "LayoutGrid" ? LayoutGrid :
                                                                 step.icon === "Wand2" ? Wand2 :
                                                                 step.icon === "Download" ? Download : BookText;
                                            return (
                                                <Link
                                                    key={step.id}
                                                    href={step.status === "disabled" ? "#" : step.href}
                                                    className={step.status === "disabled" ? "pointer-events-none" : ""}
                                                >
                                                    <Card
                                                        variant={step.status === "disabled" ? "default" : "interactive"}
                                                        className={step.status === "disabled" ? "opacity-50" : ""}
                                                    >
                                                        <CardContent className="p-4">
                                                            <div className="flex items-center gap-3">
                                                                <div
                                                                    className={`
                                                                    flex h-10 w-10 shrink-0 items-center justify-center rounded-lg
                                                                    ${
                                                                        step.status === "completed"
                                                                            ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400"
                                                                            : step.status === "current"
                                                                                ? "bg-primary-100 text-primary-600 dark:bg-primary-900 dark:text-primary-400"
                                                                                : "bg-muted text-muted-foreground"
                                                                    }
                                                                `}
                                                                >
                                                                    <IconComponent className="h-5 w-5" />
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <p className="font-medium text-sm">{step.title}</p>
                                                                    <p className="text-xs text-muted-foreground line-clamp-1">
                                                                        {step.description}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                        </PageContainer>
                    </div>
                </main>
            </div>
        </div>
    );
}
