
import Link from 'next/link'
import { Button } from "@/components/ui/Button"
import { Header } from "@/components/layout/Header"
import { AlertCircle } from "lucide-react"

export default function NotFound() {
    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header showNewProject={false} />
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center p-4">
                <div className="rounded-full bg-muted p-6 shadow-sm">
                    <AlertCircle className="h-12 w-12 text-muted-foreground" />
                </div>
                <h2 className="text-3xl font-bold tracking-tight">404 - 页面未找到</h2>
                <p className="text-muted-foreground max-w-[500px] text-lg">
                    很抱歉，我们无法找到您正在寻找的页面。它可能已被移动或删除。
                </p>
                <div className="mt-4">
                    <Link href="/">
                        <Button size="lg">返回首页</Button>
                    </Link>
                </div>
            </div>
        </div>
    )
}
