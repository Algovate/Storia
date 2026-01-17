import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";

// Issue severity levels
type IssueSeverity = "blocking" | "warning" | "suggestion";

// Issue categories
type IssueCategory = "timeline" | "plot" | "character" | "pacing" | "completeness" | "continuity";

interface ConsistencyIssue {
    id: string;
    severity: IssueSeverity;
    category: IssueCategory;
    title: string;
    description: string;
    entityType?: "brief" | "thread" | "character" | "scene" | "element" | "event";
    entityId?: string;
    episodeNumber?: number;
    suggestion?: string;
}

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: {
                plotThreads: {
                    include: {
                        episodes: true
                    }
                },
                timelineEvents: {
                    orderBy: { eventTime: "asc" }
                },
                usedElements: true,
                characters: true,
                outline: {
                    include: {
                        episodeBriefs: {
                            orderBy: { episodeNumber: "asc" }
                        }
                    }
                },
                episodes: {
                    select: {
                        id: true,
                        name: true,
                        panels: {
                            select: { id: true, action: true, narration: true },
                            orderBy: { order: "asc" }
                        }
                    },
                    orderBy: { createdAt: "asc" }
                }
            },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const issues: ConsistencyIssue[] = [];
        const episodeBriefs = series.outline?.episodeBriefs || [];

        // ========================================
        // 1. TIMELINE CHECKS
        // ========================================

        // Check for events without time
        const eventsWithoutTime = series.timelineEvents.filter(e => !e.eventTime);
        if (eventsWithoutTime.length > 0) {
            issues.push({
                id: "timeline-missing-time",
                severity: "warning",
                category: "timeline",
                title: "时间线事件缺少时间",
                description: `${eventsWithoutTime.length} 个时间线事件未设置具体时间`,
                suggestion: "为每个重要事件设置故事内时间，以便追踪时间线一致性"
            });
        }

        // Check for timeline conflicts (same time, incompatible events)
        const eventsByTime = new Map<string, typeof series.timelineEvents>();
        for (const event of series.timelineEvents) {
            if (event.eventTime) {
                const key = event.eventTime;
                if (!eventsByTime.has(key)) {
                    eventsByTime.set(key, []);
                }
                eventsByTime.get(key)!.push(event);
            }
        }

        for (const [time, events] of eventsByTime) {
            if (events.length > 3) {
                issues.push({
                    id: `timeline-crowded-${time}`,
                    severity: "suggestion",
                    category: "timeline",
                    title: "时间点过于拥挤",
                    description: `时间点 "${time}" 有 ${events.length} 个事件发生`,
                    suggestion: "考虑分散事件到不同时间点，提高叙事清晰度"
                });
            }
        }

        // ========================================
        // 2. PLOT THREAD CHECKS
        // ========================================

        for (const thread of series.plotThreads) {
            // Unused plot threads
            if (thread.episodes.length === 0) {
                issues.push({
                    id: `unused-thread-${thread.id}`,
                    severity: "warning",
                    category: "plot",
                    title: `未使用的剧情线：${thread.name}`,
                    description: "此剧情线已创建但未关联任何剧集",
                    entityType: "thread",
                    entityId: thread.id,
                    suggestion: "将剧情线关联到相关剧集，或删除不需要的剧情线"
                });
            }

            // Stalled plot threads (setup but not progressing)
            if (thread.status === "setup" && thread.episodes.length > 0 && thread.episodes.length < 2 && episodeBriefs.length > 3) {
                issues.push({
                    id: `stalled-thread-${thread.id}`,
                    severity: "warning",
                    category: "plot",
                    title: `停滞的剧情线：${thread.name}`,
                    description: "此剧情线已设置但发展缓慢，可能导致观众遗忘",
                    entityType: "thread",
                    entityId: thread.id,
                    suggestion: "在后续剧集中推进此剧情线，保持观众记忆"
                });
            }

            // Unresolved plot threads when series has many episodes
            if (thread.status === "setup" && episodeBriefs.length >= 5 && thread.episodes.length >= 3) {
                issues.push({
                    id: `unresolved-thread-${thread.id}`,
                    severity: "suggestion",
                    category: "plot",
                    title: `待解决的伏笔：${thread.name}`,
                    description: "此剧情线已出现多集但仍未解决",
                    entityType: "thread",
                    entityId: thread.id,
                    suggestion: "考虑在近期剧集中推进或解决此伏笔"
                });
            }
        }

        // ========================================
        // 3. EPISODE BRIEF COMPLETENESS
        // ========================================

        for (const brief of episodeBriefs) {
            // Missing or short synopsis
            if (!brief.synopsis || brief.synopsis.length < 50) {
                issues.push({
                    id: `brief-incomplete-${brief.id}`,
                    severity: "warning",
                    category: "completeness",
                    title: `分集简介不完整：第 ${brief.episodeNumber} 集`,
                    description: "剧情概要为空或过短",
                    entityType: "brief",
                    entityId: brief.id,
                    episodeNumber: brief.episodeNumber,
                    suggestion: "完善剧情概要以便后续制作"
                });
            }

            // Missing goal or hook
            if (!brief.goal && !brief.hook) {
                issues.push({
                    id: `brief-no-hook-${brief.id}`,
                    severity: "suggestion",
                    category: "pacing",
                    title: `缺少叙事钩子：第 ${brief.episodeNumber} 集`,
                    description: "未设置本集叙事目标或开场钩子",
                    entityType: "brief",
                    entityId: brief.id,
                    episodeNumber: brief.episodeNumber,
                    suggestion: "添加叙事目标和开场钩子以增强观众粘性"
                });
            }

            // Missing cliffhanger for non-final episodes
            if (!brief.cliffhanger && brief.episodeNumber < episodeBriefs.length) {
                issues.push({
                    id: `brief-no-cliffhanger-${brief.id}`,
                    severity: "suggestion",
                    category: "pacing",
                    title: `缺少结尾悬念：第 ${brief.episodeNumber} 集`,
                    description: "非最终集未设置结尾悬念",
                    entityType: "brief",
                    entityId: brief.id,
                    episodeNumber: brief.episodeNumber,
                    suggestion: "添加结尾悬念以吸引观众继续观看"
                });
            }
        }

        // ========================================
        // 4. OVERUSED ELEMENTS
        // ========================================

        for (const element of series.usedElements) {
            if (element.usageCount > 5) {
                issues.push({
                    id: `overused-element-${element.id}`,
                    severity: "warning",
                    category: "continuity",
                    title: `过度使用的元素`,
                    description: `"${element.description.substring(0, 30)}..." 已使用 ${element.usageCount} 次`,
                    entityType: "element",
                    entityId: element.id,
                    suggestion: "考虑添加变体或替换为新元素以保持新鲜感"
                });
            } else if (element.usageCount > 3) {
                issues.push({
                    id: `repeated-element-${element.id}`,
                    severity: "suggestion",
                    category: "continuity",
                    title: `重复使用的元素`,
                    description: `"${element.description.substring(0, 30)}..." 已使用 ${element.usageCount} 次`,
                    entityType: "element",
                    entityId: element.id,
                    suggestion: "可考虑添加变化以避免观众疲劳"
                });
            }
        }

        // ========================================
        // 5. CHARACTER CONTINUITY
        // ========================================

        // Check for characters without appearances
        for (const character of series.characters) {
            // Check if character appears in any episode
            let appearanceCount = 0;
            for (const episode of series.episodes) {
                const hasAppearance = episode.panels.some(p =>
                    p.action?.includes(character.name) ||
                    p.narration?.includes(character.name)
                );
                if (hasAppearance) appearanceCount++;
            }

            if (series.episodes.length > 0 && appearanceCount === 0) {
                issues.push({
                    id: `unused-character-${character.id}`,
                    severity: "suggestion",
                    category: "character",
                    title: `未出场的角色：${character.name}`,
                    description: "此角色已创建但未在任何剧集中出场",
                    entityType: "character",
                    entityId: character.id,
                    suggestion: "在相关剧集中安排此角色出场，或删除不需要的角色"
                });
            }
        }

        // ======================================== ========================================
        // SUMMARY
        // ========================================

        const summary = {
            total: issues.length,
            blocking: issues.filter(i => i.severity === "blocking").length,
            warning: issues.filter(i => i.severity === "warning").length,
            suggestion: issues.filter(i => i.severity === "suggestion").length,
            byCategory: {
                timeline: issues.filter(i => i.category === "timeline").length,
                plot: issues.filter(i => i.category === "plot").length,
                character: issues.filter(i => i.category === "character").length,
                pacing: issues.filter(i => i.category === "pacing").length,
                completeness: issues.filter(i => i.category === "completeness").length,
                continuity: issues.filter(i => i.category === "continuity").length,
            }
        };

        return successResponse({
            issues,
            summary,
            checkedAt: new Date().toISOString()
        });
    } catch (error) {
        return handleApiError(error, "run consistency checks");
    }
}
