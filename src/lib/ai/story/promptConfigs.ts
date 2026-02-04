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
      "seriesCharacterForm": "系列角色形态（可选，如该角色有多种形态且匹配特定形态，则填写形态名称）"
    }
  ]`;

export const CHARACTER_REQUIREMENTS = `**角色分析：**
1. 提取所有有名字或有具体描述的登场角色，避免重复，同一角色只保留一条。
2. 根据故事描述推断角色的性别（gender）和年龄感（ageRange）。
3. 尝试从角色描述中提取职业（profession）和剧情定位（storyRole）。
4. 提取角色的性格特征（personality）。
5. 视觉描述（appearance, clothing, colors）尽可能详细，以便后续生成一致的角色形象。
6. **【多形态角色处理】**：如果系列角色资产中某角色有多种形态（如"狐形"、"书生形态"），请根据故事描述判断该角色在本剧集中以何种形态出现，并在 seriesCharacterForm 字段中填写对应的形态名称。如果角色在故事中以不同形态出现，可以分别提取为不同条目，每条使用相应的形态名。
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
