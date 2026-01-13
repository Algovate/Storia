# STYLE C 与 prompt_1 文档对比分析

## 一、核心差异概览

### 1.1 设计目标差异

**STYLE C (当前实现)**:
- 通用化的叙事/角色场景描述模板
- 面向单分镜的独立描述
- 强调专业术语和镜头语言
- 适用于各种视频生成场景

**prompt_1 文档**:
- 专门针对连续剧情视频的生成规范
- 强调分镜之间的连贯性和一致性
- 包含完整的角色映射系统
- 针对特定工作流（有角色库、场景库）

### 1.2 关键能力对比

| 能力维度 | STYLE C | prompt_1 | 重要性 |
|---------|---------|----------|--------|
| **分镜连贯性** | ❌ 无 | ✅ 强制 | 🔴 高 |
| **时间分段描述** | ❌ 无 | ✅ 详细 | 🔴 高 |
| **角色映射系统** | ❌ 无 | ✅ 完整 | 🟡 中 |
| **镜头分段结构** | ❌ 无 | ✅ 3-5镜头 | 🟡 中 |
| **机位锁定规则** | ⚠️ 基础 | ✅ 详细 | 🟡 中 |
| **音频时间标注** | ❌ 无 | ✅ 完整 | 🟢 低 |
| **内容来源限制** | ⚠️ 基础 | ✅ 严格 | 🟡 中 |

## 二、详细功能对比

### 2.1 分镜连贯性系统

**STYLE C (当前)**:
```
Scene Setting...
Subject Action: Explicit movements...
Camera Work: Tracking/Panning details...
Atmosphere: Lighting, weather, mood...
```
- ❌ 没有考虑前后分镜的衔接
- ❌ 没有检查动作的连续性
- ❌ 没有确保场景/时间的一致性

**prompt_1 文档**:
```
## 上下文参考
- **前一个分镜：** {{前面分镜:1}}
- **后一个分镜：** {{后面分镜:1}}

## 生成规则
2. **保持连续性**：你必须参考【前一个分镜】和【后一个分镜】的信息，
   确保新分镜的起始状态与前一镜的结束状态无缝衔接，
   同时为后一镜的开始做好铺垫。
```

**融合建议**:
- ✅ **必须实现**: 在生成 prompt 时，传入前后分镜信息
- ✅ **检查项**: 动作状态、场景位置、时间、光线的一致性
- ✅ **衔接描述**: 在 prompt 开头添加"承接上一镜..."的描述

### 2.2 时间分段描述

**STYLE C (当前)**:
- ❌ 没有时间分段
- ❌ 没有动作时间线
- ❌ 没有音频时间标注

**prompt_1 文档**:
```
当前0秒-0.15秒为废帧
镜头保持静止，叶辰和林清雪在书架间对峙。
叶辰向前迈出一步，身体前倾，抬起右手指向林清雪。
叶辰嘴巴张开，说出台词。
叶辰保持手指指向林清雪的姿势，嘴巴闭合，胸口起伏。
00:00-00:07: (环境音)
00:07-00:10: (人声) 林辰说："林清雪，你竟敢骗我？"
00:10-00:15: (环境音)
```

**融合建议**:
- ✅ **必须实现**: 根据视频时长自动生成时间分段
- ✅ **动作时间线**: `[0-2s] 动作A, [2-5s] 动作B...`
- 🟡 **音频标注**: 可选，如果应用有音频系统则添加

### 2.3 角色映射系统

**STYLE C (当前)**:
- ❌ 没有角色映射概念
- ⚠️ 使用自然语言描述角色

**prompt_1 文档**:
```
**角色信息库 (用于映射)：**
- 角色：叶辰, 描述： @zdh202301.eliquietst 叶辰
- 角色：林清雪, 描述：@zdh202301.viperpurple 林清雪

**输出示例：**
@zdh202301.eliquietst 叶辰
@zdh202301.viperpurple 林清雪
@f2e3a14f0.lattelenz 咖啡厅
```

**融合建议**:
- 🟡 **评估需求**: 检查应用是否支持角色映射系统
- 🟡 **可选实现**: 如果支持，添加映射代码到 prompt 末尾
- ⚠️ **注意**: Sora 2 可能不支持这种特殊代码，需要验证

### 2.4 镜头分段结构

**STYLE C (当前)**:
- ❌ 单一描述，无分段
- ❌ 没有机位详细设定

**prompt_1 / Sora2宝藏级提示词**:
```
镜头一｜中景（御座视角 · 俯视 · 老臣出列跪谏）

机位设定：
机位位于【高阶御座前方】，高度高于殿中官员视线，固定俯视角度，朝向文官队列。

镜头语言：
中景，稳定机位，无推拉，强调"臣子自下而上进言"。

动作描述：
一位白发苍苍的老臣自文官队列中踉跄出列，步伐略显凌乱。
他行至大殿中轴线前方，抬头望向高阶御座，随即重重跪倒在地...

背景音乐：
音乐转为低沉、缓慢的弦乐，持续低音，压抑而紧绷。

音效：
老臣跪地时衣袍与石地摩擦的声音，在空旷大殿中格外清晰。

配音：
老臣（悲愤，声音微颤却竭力高声）："皇后娘娘，陛下如今才二十有五..."
```

**融合建议**:
- ✅ **长镜头分段**: 当视频时长 >= 12秒时，自动分段为 3-5 个镜头
- ✅ **机位详细描述**: 添加机位设定、镜头语言、动作描述的详细结构
- 🟡 **音频系统**: 如果应用有音频系统，添加背景音乐、音效、配音标注

### 2.5 机位锁定规则

**STYLE C (当前)**:
```
Camera Work: Tracking/Panning details...
```
- ⚠️ 基础描述，没有详细规则

**prompt_1 / Sora2宝藏级提示词**:
```
【机位三条铁律】
机位绝对不乱
权力层级清晰
台词时镜头固定

具体执行：
不绕人、不越轴
不自动切视角
台词时段：
❌ 不切镜头
❌ 不推拉
✔ 镜头固定
✔ 嘴型与台词严格同步
```

**融合建议**:
- ✅ **机位规则**: 添加机位锁定规则到 prompt 生成逻辑
- ✅ **台词处理**: 检测到对话时，强制使用固定机位
- ✅ **越轴检查**: 检查前后分镜的机位是否越轴

### 2.6 内容来源限制

**STYLE C (当前)**:
- ⚠️ 基础的内容过滤
- ⚠️ 可能允许一定程度的联想

**prompt_1 文档**:
```
## 输入文案规则
输入文案是台词唯一来源，图片提示词和是视频提示词必须十分符合当前输入文案，
并且需要有绝对的连贯性,提示词 (prompt) 和 视频提示词 (video_prompt) 都严格限定在提供的
【输入文案】的信息范围之内，绝不进行任何超出原文的联想或创造。

## 生成规则
1. **内容来源**：生成的所有内容必须严格基于【当前分镜的核心文案】。
   绝不允许虚构、联想或添加文案中未提及的任何情节、动作、场景或角色心理。
```

**融合建议**:
- ✅ **严格限制**: 在 prompt 生成时，明确要求只基于输入文案
- ✅ **违禁词过滤**: 实现完整的违禁词检测和替换系统
- ✅ **内容验证**: 生成后验证 prompt 是否超出原文范围

## 三、融合方案设计

### 3.1 增强的 STYLE C 模板结构

```typescript
interface EnhancedStyleC {
  // 基础部分 (保留原有 STYLE C)
  sceneSetting: string;
  subjectAction: string;
  cameraWork: string;
  atmosphere: string;
  
  // 新增：连贯性系统
  continuityCheck: {
    previousPanel?: PanelInfo;
    nextPanel?: PanelInfo;
    continuityDescription: string; // "承接上一镜..."
  };
  
  // 新增：时间分段
  timeSegments: Array<{
    timeRange: string; // "0-2s", "2-5s"
    action: string;
    audio?: {
      type: 'environment' | 'voice' | 'sound_effect';
      description: string;
    };
  }>;
  
  // 新增：镜头分段 (长镜头场景)
  shotSegments?: Array<{
    shotNumber: number;
    shotType: string; // "中景", "特写"
    cameraPosition: string;
    cameraAngle: string;
    action: string;
    music?: string;
    soundEffect?: string;
    dialogue?: string;
  }>;
  
  // 新增：角色映射 (可选)
  characterMappings?: Array<{
    characterId: string;
    characterName: string;
    mappingCode?: string; // "@xxx"
  }>;
  
  // 新增：一致性锁定
  consistencyLock: {
    characterAppearance: boolean;
    sceneContinuity: boolean;
    timeContinuity: boolean;
  };
}
```

### 3.2 实现优先级

#### 🔴 高优先级 (必须实现)

1. **分镜连贯性系统**
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 功能: 在生成 prompt 时传入前后分镜信息
   - 检查: 动作状态、场景、时间、光线的连续性

2. **时间分段描述**
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 功能: 根据视频时长自动生成时间分段
   - 格式: `[0-2s] Action A, [2-5s] Action B...`

3. **内容来源严格限制**
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 功能: 在 prompt 中明确要求只基于输入文案
   - 验证: 生成后检查是否超出原文

#### 🟡 中优先级 (建议实现)

4. **镜头分段结构** (长镜头场景)
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 触发条件: 视频时长 >= 12秒
   - 结构: 3-5 个镜头，每个包含机位、动作、音频

5. **机位锁定规则**
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 功能: 检测对话时强制固定机位
   - 检查: 前后分镜机位是否越轴

6. **角色映射系统** (如果应用支持)
   - 文件: `src/lib/video/aiSoraPrompt.ts`
   - 前提: 需要验证 Sora 2 是否支持特殊映射代码
   - 功能: 在 prompt 末尾添加角色映射

#### 🟢 低优先级 (可选实现)

7. **音频时间标注**
   - 前提: 应用有完整的音频系统
   - 功能: 添加环境音、人声、音效的时间标注

## 四、具体实现建议

### 4.1 修改 `generateSoraPromptWithAI` 函数

```typescript
export async function generateSoraPromptWithAI(
    input: SoraPromptInput & {
        previousPanel?: PanelInfo;
        nextPanel?: PanelInfo;
        charactersOnScreen?: CharacterInfo[];
        hasDialogue?: boolean;
    }
): Promise<SoraPromptResult> {
    // 1. 检测场景类型，选择模板
    const sceneType = detectSceneType(input.action);
    
    // 2. 如果是叙事场景 (STYLE C)，使用增强版
    if (sceneType === 'narrative') {
        return generateEnhancedStyleC(input);
    }
    
    // 3. 其他场景使用原有模板
    // ...
}

function generateEnhancedStyleC(input: SoraPromptInput & {...}): SoraPromptResult {
    const prompt = buildEnhancedStyleCPrompt(input);
    return {
        prompt,
        negativePrompt: generateNegativePrompt(input),
        confidence: 0.9
    };
}

function buildEnhancedStyleCPrompt(input: SoraPromptInput & {...}): string {
    const parts: string[] = [];
    
    // 1. 连贯性描述
    if (input.previousPanel) {
        parts.push(`承接上一镜 ${input.previousPanel.endState}，`);
    }
    
    // 2. 场景设定
    parts.push(`场景：${extractScene(input.action)}`);
    
    // 3. 时间分段动作描述
    const timeSegments = generateTimeSegments(input);
    parts.push(timeSegments);
    
    // 4. 镜头分段 (长镜头)
    if (input.duration && input.duration >= 12) {
        const shotSegments = generateShotSegments(input);
        parts.push(shotSegments);
    }
    
    // 5. 机位描述
    if (input.hasDialogue) {
        parts.push('镜头固定，无推拉，嘴型与台词严格同步');
    } else {
        parts.push(`Camera Work: ${input.cameraMotion || 'static'}`);
    }
    
    // 6. 氛围
    parts.push(`Atmosphere: ${input.emotion || 'neutral'}`);
    
    // 7. 角色映射 (如果支持)
    if (input.charactersOnScreen && supportsCharacterMapping()) {
        const mappings = generateCharacterMappings(input.charactersOnScreen);
        parts.push(mappings);
    }
    
    return parts.join('\n\n');
}
```

### 4.2 添加连贯性检查函数

```typescript
function checkContinuity(
    currentPanel: Panel,
    previousPanel?: Panel,
    nextPanel?: Panel
): ContinuityIssues {
    const issues: ContinuityIssues = [];
    
    if (previousPanel) {
        // 检查场景一致性
        if (currentPanel.sceneId !== previousPanel.sceneId) {
            // 场景切换，需要转场描述
        }
        
        // 检查时间一致性
        if (currentPanel.timeOfDay !== previousPanel.timeOfDay) {
            issues.push('time_inconsistency');
        }
        
        // 检查动作连贯性
        if (!isActionContinuous(previousPanel.action, currentPanel.action)) {
            issues.push('action_discontinuity');
        }
    }
    
    return issues;
}
```

### 4.3 添加时间分段生成函数

```typescript
function generateTimeSegments(
    input: SoraPromptInput,
    duration: number
): string {
    const segments: string[] = [];
    const segmentDuration = Math.ceil(duration / 3); // 分为3段
    
    // 分析动作，分配到时间段
    const actions = parseActions(input.action);
    
    for (let i = 0; i < 3; i++) {
        const startTime = i * segmentDuration;
        const endTime = Math.min((i + 1) * segmentDuration, duration);
        const action = actions[i] || '保持当前状态';
        
        segments.push(`[${startTime}-${endTime}s] ${action}`);
    }
    
    return segments.join('\n');
}
```

## 五、实施路线图

### Phase 1: 核心功能 (1-2周)
- ✅ 实现分镜连贯性检查
- ✅ 添加时间分段描述
- ✅ 增强内容来源限制

### Phase 2: 高级功能 (2-3周)
- ✅ 实现长镜头分段结构
- ✅ 添加机位锁定规则
- ✅ 实现连贯性验证

### Phase 3: 可选功能 (按需)
- 🟡 角色映射系统 (需验证 Sora 2 支持)
- 🟡 音频时间标注 (需音频系统支持)

## 六、注意事项

1. **Sora 2 能力限制**: 
   - 需要验证 Sora 2 是否支持特殊映射代码 (`@xxx`)
   - 需要测试长 prompt 的效果

2. **性能考虑**:
   - 连贯性检查需要访问前后分镜，可能影响性能
   - 长镜头分段会增加 prompt 长度

3. **兼容性**:
   - 保持与现有系统的兼容
   - 提供开关，允许用户选择是否使用增强功能

4. **测试重点**:
   - 连贯性检查的准确性
   - 时间分段的合理性
   - 长镜头分段的效果

---

**总结**: STYLE C 需要融合 prompt_1 文档的最佳实践，特别是连贯性系统、时间分段和内容限制。这将显著提升连续剧情视频的生成质量。