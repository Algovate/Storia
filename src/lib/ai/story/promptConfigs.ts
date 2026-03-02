/**
 * AI Prompts and Schemas for Resource Analysis
 */

export const CHARACTER_SCHEMA = `  "characters": [
    {
      "name": "角色名",
      "description": "角色简介",
      "appearance": "外貌描述（发型、眼睛、脸型等）",
      "clothing": "服装描述",
      "colors": "主要颜色（如：金色头发，蓝色眼睛，白色衣服）",
      "gender": "性别（male/female/other，根据描述推断）",
      "ageRange": "年龄感（child/teen/adult/elder，根据描述推断）",
      "profession": "职业（可选，从描述中推断）",
      "storyRole": "剧情定位（可选，从描述和剧情推断）",
      "personality": "性格特征（可选，从描述中提取）",
      "seriesCharacterRef": "系列角色名（可选，如匹配系列角色则填写）",
      "seriesCharacterForm": "系列角色形态（可选，兼容旧字段；若有多形态请优先用 seriesCharacterForms）",
      "seriesCharacterForms": ["系列角色形态A", "系列角色形态B"]
    }
  ]`;

export const CHARACTER_REQUIREMENTS = `**角色分析：**
1. 提取所有有名字或有具体描述的登场角色，避免重复，同一角色只保留一条。
2. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）。
3. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）。
4. 提取角色的性格特征（personality）。
5. 视觉描述（appearance, clothing, colors）尽可能详细，以便后续生成一致的角色形象。
6. **【多形态角色处理-重要】**：
   - 如果系列角色资产中某角色有多种形态（例如"狐狸书生"有"狐形"和"书生形态"），请识别角色在剧情中可能以不同称呼出现（如"狐狸"、"书生"、"狐狸书生"）。
   - **关键规则**: 无论角色以何种形态或称呼出现，都应该提取为**同一个角色条目**，并通过以下字段进行系列关联：
     * **name**: 保持剧本中的实际称呼（如剧本写"狐狸"就用"狐狸"，写"狐狸书生"就用"狐狸书生"）
     * **seriesCharacterRef**: 必须填写**系列角色的完整名称**（如"狐狸书生"），用于系统关联
     * **seriesCharacterForms**: 当剧情中存在形态切换时，填写该角色在剧情中出现过的**形态名称数组**（如["狐形","书生形态"]），必须与系列资产中的形态名称完全一致
     * **seriesCharacterForm**: 仅在确定单一形态时填写；若已填写 \`seriesCharacterForms\`，可省略该字段
   - **示例**:
     * 单形态：{name: "狐狸", seriesCharacterRef: "狐狸书生", seriesCharacterForm: "狐形"}
     * 多形态：{name: "狐狸", seriesCharacterRef: "狐狸书生", seriesCharacterForms: ["狐形", "书生形态"]}
   - **禁止**: 绝对不要为同一角色的不同形态或不同称呼创建多个角色条目。
   - 如果角色在剧情中会在多个形态间切换，必须尽量完整列出 \`seriesCharacterForms\`，按剧情出现顺序排列。不要退化为只保留一个形态。 
7. 如果某字段无法确定，请返回 null。`;

export const LOCATION_SCHEMA = `  "locations": [
    {
      "name": "地点名称",
      "description": "地点简介（特点、作用等）",
      "setting": "场景描述（环境、氛围、时间等）",
      "mood": "氛围情绪（如：神秘、温馨、紧张）",
      "seriesLocationRef": "系列地点名（可选，如匹配系列地点则填写）"
    }
  ]`;

export const LOCATION_REQUIREMENTS = `**地点分析：**
1. 提取所有对剧情有影响或作为故事发生场所的重要地点，避免重复。
2. 描述地点的物理环境和氛围特征。
3. 不提取仅一笔带过的无关紧要的背景地点。
4. 如果某字段无法确定，请返回 null。`;

export const ITEM_SCHEMA = `  "items": [
    {
      "name": "物品名称",
      "description": "物品简介（用途、来源等）",
      "type": "物品类型（如：weapon, vehicle, electronics, key_item, clothing, furniture, other）",
      "appearance": "视觉外观描述（颜色、材质、形状、新旧程度等，用于绘图参考）",
      "storyRole": "剧情作用（可选，如：作案工具、定情信物）",
      "seriesItemRef": "系列物品名（可选，如匹配系列物品则填写）"
    }
  ]`;

export const ITEM_REQUIREMENTS = `**物品分析：**
1. 提取所有对剧情有影响或视觉上显著的物品（不提取背景中无关紧要的杂杂物），避免重复。
2. 根据故事描述推断物品的类型（type）。
3. 视觉描述（appearance）尽可能详细，以便后续生成一致的物品形象。
4. 如果某字段无法确定，请返回 null。`;
