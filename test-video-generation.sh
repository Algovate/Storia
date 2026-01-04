#!/bin/bash
# 测试分镜 #7 视频生成脚本
# 直接调用 API 跳过 UI

PROJECT_ID="cmjybf47g00001i14h40te5no"
PANEL_ID="cmjybgvwb000y1i14169maevr"
API_URL="http://localhost:3000/api/projects/${PROJECT_ID}/shots/generate"

# 可选：指定模型（覆盖项目默认配置）
# 可选值: local-ffmpeg, volcengine-seedance, sora2, gptproto-sora2, gptproto-sora2-reverse 等
MODEL="${1:-gptproto-sora2}"

echo "=========================================="
echo "测试分镜视频生成 - Panel #7"
echo "=========================================="
echo "项目 ID: ${PROJECT_ID}"
echo "分镜 ID: ${PANEL_ID}"
echo "视频模型: ${MODEL}"
echo "API URL: ${API_URL}"
echo ""

# 发送视频生成请求
echo "正在发送视频生成请求..."
RESPONSE=$(curl -s -X POST "${API_URL}" \
  -H "Content-Type: application/json" \
  -d "{
    \"panelIds\": [\"${PANEL_ID}\"],
    \"model\": \"${MODEL}\",
    \"skipInference\": false
  }")

echo "$RESPONSE" | jq .

TASK_ID=$(echo "$RESPONSE" | jq -r '.tasks[0].id')

if [ "$TASK_ID" == "null" ]; then
    echo "错误：未能创建任务"
    exit 1
fi

echo ""
echo "任务已创建: ${TASK_ID}"
echo ""

# 触发任务处理
echo "正在触发任务处理..."
curl -s -X POST "http://localhost:3000/api/projects/${PROJECT_ID}/tasks" \
  -H "Content-Type: application/json" \
  -d '{}' | jq .

echo ""
echo "=========================================="
echo "任务状态查询："
echo "  sqlite3 prisma/dev.db \"SELECT id, status, model, error FROM AsyncTask WHERE id = '${TASK_ID}'\""
echo "=========================================="
