#!/bin/bash

# 数据库备份脚本
# 使用方式:
#   ./scripts/backup-db.sh
# 或在 cron 中设置每日备份:
#   0 2 * * * /var/www/storia/scripts/backup-db.sh

set -e

# 配置
BACKUP_DIR="${BACKUP_DIR:-/var/backups/storia}"
DB_NAME="${DB_NAME:-storia}"
DB_USER="${DB_USER:-storia}"
DB_HOST="${DB_HOST:-localhost}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

# 创建备份目录
mkdir -p "$BACKUP_DIR"

# 生成备份文件名
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/db_${DATE}.sql"

# 执行备份
echo "开始备份数据库: $DB_NAME"
PGPASSWORD="${DB_PASSWORD:-changeme}" pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE"

# 压缩备份文件
gzip "$BACKUP_FILE"
BACKUP_FILE="${BACKUP_FILE}.gz"

echo "备份完成: $BACKUP_FILE"

# 清理旧备份（保留最近 N 天）
find "$BACKUP_DIR" -name "db_*.sql.gz" -mtime +$RETENTION_DAYS -delete
echo "已清理 $RETENTION_DAYS 天前的备份文件"

# 可选：上传到云存储
# if [ -n "$OSS_BUCKET" ]; then
#     ossutil cp "$BACKUP_FILE" "oss://$OSS_BUCKET/backups/"
# fi

exit 0
