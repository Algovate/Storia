/**
 * PM2 生态系统配置文件
 * 用于管理生产环境的 Node.js 进程
 *
 * 使用方式:
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup  # 设置开机自启
 */

module.exports = {
  apps: [
    {
      name: 'storia',
      script: 'npm',
      args: 'run start:ws',            // ⚠️ 重要：使用 start:ws 以启用 WebSocket 支持
      cwd: '/var/www/storia',

      // 进程管理
      instances: 1,                    // ⚠️ WebSocket 服务器建议使用单实例（cluster 模式不支持 WebSocket）
      exec_mode: 'fork',               // ⚠️ 改为 fork 模式（WebSocket 不支持 cluster）

      // 环境变量
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '0.0.0.0',
      },

      // 日志配置
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      time: true,

      // 自动重启
      autorestart: true,
      watch: false,                    // 生产环境关闭文件监听
      max_memory_restart: '1G',        // 内存超过 1GB 时重启

      // 优雅关闭
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,

      // 高级配置
      min_uptime: '10s',               // 进程至少运行 10 秒才算成功启动
      max_restarts: 10,                // 10 秒内最多重启 10 次
      restart_delay: 4000,             // 重启延迟 4 秒
    }
  ],

  // 可选：部署配置
  deploy: {
    production: {
      user: 'deploy',
      host: ['your-server.com'],
      ref: 'origin/main',
      repo: 'git@github.com:your-org/storia.git',
      path: '/var/www/storia',
      'post-deploy': 'npm ci --only=production && npx prisma generate && npx prisma db push && npm run build && pm2 reload ecosystem.config.js --env production',
      'pre-setup': '',
      'ssh_options': 'StrictHostKeyChecking=no'
    }
  }
};
