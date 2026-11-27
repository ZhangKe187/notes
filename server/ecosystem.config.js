// PM2 进程配置
// 使用方式：在 server 目录执行 pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'xiaozhang-notes-server',
      script: 'src/app.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production'
      },
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      merge_logs: true,
      time: true
    }
  ]
}
