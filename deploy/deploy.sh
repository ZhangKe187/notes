#!/usr/bin/env bash
# 小张便签 Linux 服务器部署脚本
# 默认目录：
#   /var/www/xiaozhang-notes   项目代码
#   /var/www/xiaozhang-admin   后台构建产物
# 可通过环境变量覆盖：
#   APP_DIR、WEB_ROOT、PM2_NAME、ADMIN_DIST_DIR
# 默认不在服务器构建后台，使用已上传的 admin/dist；
# 如果服务器内存足够，可执行：
#   BUILD_ADMIN_ON_SERVER=true ./deploy/deploy.sh
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/xiaozhang-notes}"
WEB_ROOT="${WEB_ROOT:-/var/www/xiaozhang-admin}"
PM2_NAME="${PM2_NAME:-xiaozhang-notes-server}"
ADMIN_DIST_DIR="${ADMIN_DIST_DIR:-$APP_DIR/admin/dist}"
BUILD_ADMIN_ON_SERVER="${BUILD_ADMIN_ON_SERVER:-false}"

if [ ! -d "$APP_DIR/server" ] || [ ! -d "$APP_DIR/admin" ]; then
  echo "项目目录不正确：$APP_DIR"
  exit 1
fi

if [ ! -f "$APP_DIR/server/.env" ]; then
  echo "缺少 $APP_DIR/server/.env，请先根据 .env.production.example 创建"
  exit 1
fi

echo "==> 1/4 安装后端依赖并初始化数据库"
cd "$APP_DIR/server"
npm ci --omit=dev
mkdir -p uploads logs
npm run init-db

echo "==> 2/4 启动/重载后端"
if command -v pm2 >/dev/null 2>&1; then
  pm2 startOrReload ecosystem.config.js --env production
  pm2 save
else
  echo "未找到 pm2，请先安装：npm install -g pm2"
  exit 1
fi

echo "==> 3/4 部署后台静态文件"
if [ "$BUILD_ADMIN_ON_SERVER" = "true" ]; then
  echo "正在服务器构建后台..."
  cd "$APP_DIR/admin"
  npm ci
  npm run build
fi

if [ -f "$ADMIN_DIST_DIR/index.html" ]; then
  mkdir -p "$WEB_ROOT"
  find "$WEB_ROOT" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  cp -r "$ADMIN_DIST_DIR"/* "$WEB_ROOT"/
  echo "后台文件已复制到 $WEB_ROOT"
else
  echo "未找到 $ADMIN_DIST_DIR/index.html"
  echo "如果已经把本地构建的 dist 直接上传到 $WEB_ROOT，可以忽略这一步"
fi

echo "==> 4/4 校验并重载 Nginx"
if command -v nginx >/dev/null 2>&1; then
  nginx -t
  systemctl reload nginx
else
  echo "未找到 nginx，请手动部署后台静态文件并配置反向代理"
fi

echo ""
echo "部署完成"
echo "后端进程：$PM2_NAME"
echo "后台目录：$WEB_ROOT"
