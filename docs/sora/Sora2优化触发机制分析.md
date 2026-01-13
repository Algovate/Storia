# Sora 2 优化触发机制分析

## 一、当前机制

### 1.1 被动触发（已实现）

**位置**: `src/lib/story/motionPlanner.ts:367-372`

```typescript
// Build enhanced prompt for Sora/GPTProto models
// These models benefit from more explicit motion and camera descriptions
const isSoraModel = modelName.includes('sora') || modelName.includes('gptproto');

if (isSoraModel && !options.skipInference) {
    // Use AI to generate optimized Sora prompt
    const aiResult = await generateSoraPromptWithAI({...});
    finalPrompt = aiResult.prompt;
    finalNegativePrompt = aiResult.negativePrompt;
}
```

**触发条件**:
- ✅ 模型名称包含 `'sora'` 或 `'gptproto'`
- ✅ 用户已手动选择 Sora 2 系列模型
- ✅ 未设置 `skipInference` 选项

**问题**:
- ❌ **没有主动推荐** - 用户不知道什么时候应该选择 Sora 2
- ❌ **没有场景检测** - 不会根据分镜特征自动推荐
- ❌ **没有提示** - 用户不知道当前分镜是否适合 Sora 2

### 1.2 模型选择流程

**当前流程**:
1. 用户在 `VideoAudioTab.tsx` 或 `ModelSelectors.tsx` 中手动选择视频模型
2. 选择后，模型名称存储在 `episode.videoModel`
3. 生成视频时，`motionPlanner.ts` 检测模型名称
4. 如果是 Sora 模型，自动应用 AI Prompt 优化

**缺失环节**:
- ❌ 没有"推荐使用 Sora 2"的提示
- ❌ 没有基于分镜特征的自动推荐
- ❌ 没有"优化为 Sora 2"的一键操作

## 二、应该何时使用 Sora 2？

### 2.1 基于文档分析的最佳场景

根据 `docs/sora/prompt_1` 和 `docs/Sora2宝藏级提示词.txt`：

**适合使用 Sora 2 的场景**:
1. ✅ **连续剧情视频** - 需要分镜连贯性
2. ✅ **对话密集场景** - 需要角色一致性
3. ✅ **长镜头场景** - 需要 15-25 秒的复杂动作序列
4. ✅ **关键帧序列** - 需要精确的起始帧控制
5. ✅ **角色一致性要求高** - 需要起始帧锁定角色外观
6. ✅ **场景转换** - 需要视觉连贯性

**不适合使用 Sora 2 的场景**:
- ❌ 简单静态场景（可以用 Seedance）
- ❌ 不需要连贯性的独立分镜
- ❌ 成本敏感的场景（Sora 2 API 成本较高）

### 2.2 基于技术能力的判断

**Sora 2 的优势场景**:
1. **起始帧精确控制** - 当分镜有高质量静态图像，需要视频起始画面完全匹配
2. **长时长支持** - 当分镜时长 > 12秒，特别是需要 15-25 秒
3. **高质量输出** - 当需要 1080p 分辨率
4. **离散时长** - 当需要精确的 4/8/12/15/20/25 秒时长

**当前模型对比**:

| 特性 | Seedance 1.5 Pro | Sora 2 | Sora 2 Pro |
|------|-----------------|--------|------------|
| 最大时长 | 12秒 | 12秒 | 25秒 |
| 起始帧控制 | ✅ | ✅ | ✅ |
| 结束帧控制 | ✅ | ❌ | ❌ |
| 角色参考 | ❌ | ❌ | ✅ (Reverse) |
| 音频生成 | ✅ | ❌ | ❌ |
| 成本 | 中等 | 较高 | 高 |

## 三、推荐检测规则设计

### 3.1 自动推荐 Sora 2 的条件

```typescript
interface Sora2Recommendation {
    shouldUse: boolean;
    reason: string;
    recommendedModel: 'sora2' | 'gptproto-sora2' | 'gptproto-sora2-pro';
    confidence: number; // 0-1
}

function shouldRecommendSora2(panel: Panel, episode: Episode): Sora2Recommendation {
    const reasons: string[] = [];
    let score = 0;
    
    // 1. 时长需求 (权重: 30%)
    const duration = panel.videoDuration || 5;
    if (duration > 12) {
        reasons.push('时长超过 12 秒，需要 Sora 2 Pro (25秒)');
        score += 0.3;
    } else if (duration >= 8) {
        reasons.push('时长 8-12 秒，适合 Sora 2');
        score += 0.2;
    }
    
    // 2. 关键帧序列 (权重: 25%)
    const hasKeyframes = panel.keyframes && JSON.parse(panel.keyframes).length > 0;
    if (hasKeyframes) {
        reasons.push('存在关键帧序列，需要精确起始帧控制');
        score += 0.25;
    }
    
    // 3. 分镜连贯性需求 (权重: 20%)
    const isSceneStart = panel.isSceneStart;
    const isSceneEnd = panel.isSceneEnd;
    const hasTransition = panel.transitionType && ['fade', 'dissolve'].includes(panel.transitionType);
    if (isSceneStart || isSceneEnd || hasTransition) {
        reasons.push('场景转换需要视觉连贯性');
        score += 0.2;
    }
    
    // 4. 角色一致性需求 (权重: 15%)
    const hasMultipleCharacters = panel.charactersOnScreen && 
        JSON.parse(panel.charactersOnScreen).length > 1;
    const hasCharacterRef = panel.characterReferenceUrl;
    if (hasMultipleCharacters || hasCharacterRef) {
        reasons.push('多角色场景需要角色一致性');
        score += 0.15;
    }
    
    // 5. 高质量需求 (权重: 10%)
    const needsHighQuality = episode.aspectRatio === '16:9' && 
        episode.videoResolution === '1080p';
    if (needsHighQuality) {
        reasons.push('需要 1080p 高质量输出');
        score += 0.1;
    }
    
    // 决定推荐的模型
    let recommendedModel: 'sora2' | 'gptproto-sora2' | 'gptproto-sora2-pro';
    if (duration > 15 || hasKeyframes) {
        recommendedModel = 'gptproto-sora2-pro'; // 需要长时长
    } else if (duration >= 8) {
        recommendedModel = 'gptproto-sora2'; // 标准 Sora 2
    } else {
        recommendedModel = 'sora2'; // 基础 Sora 2
    }
    
    return {
        shouldUse: score >= 0.4, // 阈值：40% 以上推荐
        reason: reasons.join('; '),
        recommendedModel,
        confidence: Math.min(1.0, score)
    };
}
```

### 3.2 批量检测（剧集级别）

```typescript
function analyzeEpisodeForSora2(panels: Panel[]): {
    recommendedPanels: Array<{ panelId: string; reason: string; model: string }>;
    overallRecommendation: 'use_sora2' | 'mixed' | 'use_seedance';
} {
    const recommendations = panels.map(panel => ({
        panelId: panel.id,
        ...shouldRecommendSora2(panel, episode)
    }));
    
    const sora2Count = recommendations.filter(r => r.shouldUse).length;
    const ratio = sora2Count / panels.length;
    
    let overallRecommendation: 'use_sora2' | 'mixed' | 'use_seedance';
    if (ratio >= 0.7) {
        overallRecommendation = 'use_sora2'; // 70% 以上分镜适合 Sora 2
    } else if (ratio >= 0.3) {
        overallRecommendation = 'mixed'; // 混合使用
    } else {
        overallRecommendation = 'use_seedance'; // 主要用 Seedance
    }
    
    return {
        recommendedPanels: recommendations
            .filter(r => r.shouldUse)
            .map(r => ({ panelId: r.panelId, reason: r.reason, model: r.recommendedModel })),
        overallRecommendation
    };
}
```

## 四、实现建议

### 4.1 阶段一：检测和提示（优先级: 高）

**功能**:
1. 在分镜编辑时，检测是否适合 Sora 2
2. 显示推荐提示："此分镜建议使用 Sora 2 Pro（原因：时长 15 秒 + 关键帧序列）"
3. 在模型选择器中高亮推荐模型

**实现位置**:
- 新建: `src/lib/video/sora2Recommender.ts`
- 修改: `src/components/episode/toolbar/ModelSelectors.tsx` - 添加推荐标记
- 修改: `src/components/episode/panels/PanelPreviewCard.tsx` - 显示推荐提示

### 4.2 阶段二：一键优化（优先级: 中）

**功能**:
1. 提供"优化为 Sora 2"按钮
2. 自动选择推荐的 Sora 2 模型变体
3. 自动应用 Sora 2 优化的 prompt

**实现位置**:
- 修改: `src/components/episode/panels/PanelPreviewCard.tsx`
- 修改: `src/lib/story/motionPlanner.ts` - 添加一键优化逻辑

### 4.3 阶段三：批量推荐（优先级: 低）

**功能**:
1. 在剧集设置中显示"Sora 2 适用度分析"
2. 批量检测所有分镜，显示推荐统计
3. 提供"批量应用推荐"功能

**实现位置**:
- 新建: `src/app/api/episodes/[id]/video/recommend-model/route.ts`
- 修改: `src/components/episode/settings/VideoAudioTab.tsx` - 添加批量推荐面板

## 五、当前缺失的功能

### 5.1 检测机制
- ❌ 没有自动检测分镜特征
- ❌ 没有推荐算法
- ❌ 没有推荐理由说明

### 5.2 用户提示
- ❌ 没有"建议使用 Sora 2"的提示
- ❌ 没有推荐模型标记
- ❌ 没有推荐原因说明

### 5.3 自动化
- ❌ 没有一键优化功能
- ❌ 没有批量推荐功能
- ❌ 没有自动切换逻辑

## 六、总结

**当前状态**:
- ✅ Sora 2 优化已实现（被动触发）
- ❌ 没有主动推荐机制
- ❌ 用户不知道何时应该使用 Sora 2

**改进方向**:
1. **实现检测算法** - 基于分镜特征判断是否适合 Sora 2
2. **添加用户提示** - 在 UI 中显示推荐和建议
3. **提供一键优化** - 方便用户快速应用 Sora 2 优化

**关键判断依据**:
- 视频时长（>12秒 → Sora 2 Pro）
- 关键帧序列（存在 → 需要起始帧控制）
- 分镜连贯性（场景转换 → 需要视觉连贯）
- 角色一致性（多角色 → 需要角色锁定）
- 质量需求（1080p → Sora 2 优势）
