# 生产部署指南

> 第一次上线、没有服务器经验，请先看：[小白上线教程](./BEGINNER_GUIDE.md)。
> 本文档适合已经了解 Linux、Node、Nginx 基本操作的人。

本文档对应以下部署结构：

- `api.example.com`：后端 API
- `admin.example.com`：后台管理端，Nginx 同时反向代理 `/api`、`/uploads`
- 微信小程序请求 `https://api.example.com`

请把 `example.com` 替换成你自己的域名。

## 1. 服务器准备

推荐配置：

- Linux 云服务器（2 核 2G 起）
- Node.js 20
- MySQL 8
- Nginx
- PM2
- 已备案域名 + HTTPS 证书

安装 PM2：

```bash
npm install -g pm2
```

## 2. 上传代码

把项目上传到服务器，例如：

```text
/var/www/xiaozhang-notes
├── server
├── admin
└── notes
```

不要把本地 `node_modules` 上传到服务器。后台默认推荐在本地构建，然后把 `admin/dist` 里的内容上传到 `/var/www/xiaozhang-admin`；不要把本地测试图片带到生产 `server/uploads`。

## 3. 配置后端

进入 `server` 目录：

```bash
cd /var/www/xiaozhang-notes/server
cp .env.production.example .env
```

编辑 `.env`：

```env
NODE_ENV=production
PORT=3000
PUBLIC_BASE_URL=https://api.example.com

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=notes_app
DB_PASSWORD=生产数据库密码
DB_NAME=xiaozhang_notes

JWT_SECRET=随机长字符串
JWT_EXPIRES_IN=7d

WECHAT_APPID=你的小程序AppID
WECHAT_SECRET=重置后的AppSecret

ENABLE_DEMO_LOGIN=false

ADMIN_USERNAME=admin
ADMIN_PASSWORD=新的后台强密码
UPLOAD_MAX_SIZE=5
```

说明：

- `ENABLE_DEMO_LOGIN=false` 会关闭演示登录，只允许微信 code 登录
- `ADMIN_PASSWORD` 只在第一次创建管理员时生效
- `PUBLIC_BASE_URL` 必须是正式 HTTPS 域名
- `.env` 不要提交到 Git

### 创建数据库

```sql
CREATE DATABASE xiaozhang_notes
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'notes_app'@'127.0.0.1' IDENTIFIED BY '生产数据库密码';
GRANT ALL PRIVILEGES ON xiaozhang_notes.* TO 'notes_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

当前后端启动时会自动建表；如果数据库账号没有建库权限，请确保数据库已经提前创建。

## 4. 配置 Nginx

复制示例配置：

```text
deploy/nginx/xiaozhang-api.conf
deploy/nginx/xiaozhang-admin.conf
```

到 `/etc/nginx/conf.d/` 或 `/etc/nginx/sites-enabled/`，替换：

- `api.example.com`
- `admin.example.com`
- `/var/www/xiaozhang-admin`
- SSL 证书路径

然后执行：

```bash
nginx -t
systemctl reload nginx
```

### HTTPS 证书

如果使用 certbot：

```bash
certbot --nginx -d api.example.com
certbot --nginx -d admin.example.com
```

## 5. 执行部署

首次给脚本执行权限：

```bash
chmod +x /var/www/xiaozhang-notes/deploy/deploy.sh
```

执行：

```bash
cd /var/www/xiaozhang-notes
./deploy/deploy.sh
```

脚本会：

1. 安装后端依赖、初始化数据库
2. 用 PM2 启动或重载后端
3. 部署后台静态文件：
   - 如果 `/var/www/xiaozhang-notes/admin/dist/index.html` 存在，复制到 `/var/www/xiaozhang-admin`
   - 如果已经把本地 `dist` 直接上传到 `/var/www/xiaozhang-admin`，会跳过复制
4. 校验并重载 Nginx

默认不会在服务器构建后台，避免小内存服务器 OOM。如果服务器内存 4G 以上，想强制服务器构建：

```bash
cd /var/www/xiaozhang-notes
BUILD_ADMIN_ON_SERVER=true ./deploy/deploy.sh
```

如果部署用户没有 Nginx 或 systemctl 权限，请使用 `sudo` 执行最后两步，或提前配置好 sudo 权限。

### 后台构建（默认本机）

在 Windows 本地执行：

```powershell
cd D:\project\notes\admin
npm ci
npm run build
```

然后用 FinalShell/SFTP 把 `D:\project\notes\admin\dist` **里面的内容**上传到：

```text
/var/www/xiaozhang-admin
```

不要上传成 `/var/www/xiaozhang-admin/dist`，也不要在 2G 服务器上执行后台 `npm run build`。

也可以手动执行后端部署：

```bash
# 后端
cd /var/www/xiaozhang-notes/server
npm ci --omit=dev
mkdir -p uploads logs
npm run init-db
pm2 startOrReload ecosystem.config.js --env production
pm2 save

# 后台静态文件（如果已上传到 admin/dist）
sudo mkdir -p /var/www/xiaozhang-admin
sudo find /var/www/xiaozhang-admin -mindepth 1 -maxdepth 1 -exec rm -rf {} +
sudo cp -r /var/www/xiaozhang-notes/admin/dist/* /var/www/xiaozhang-admin/
sudo chown -R www-data:www-data /var/www/xiaozhang-admin

nginx -t
systemctl reload nginx
```

PM2 开机自启（只执行一次）：

```bash
pm2 startup
pm2 save
```

## 6. 配置微信小程序

修改客户端后端地址：

```js
// notes/common/config.js
export const baseURL = 'https://api.example.com'
```

然后：

1. 用 HBuilderX 发行微信小程序
2. 微信公众平台 → 开发管理 → 开发设置 → 服务器域名，配置：
   - request 合法域名：`https://api.example.com`
   - uploadFile 合法域名：`https://api.example.com`
   - downloadFile 合法域名：`https://api.example.com`
3. 微信开发者工具上传 `unpackage/dist/build/mp-weixin`
4. 微信公众平台提交审核
5. 审核通过后发布

## 7. 常见运维操作

### 修改后台密码

首次部署时直接改 `.env` 里的 `ADMIN_PASSWORD`。如果数据库已经初始化：

```bash
cd /var/www/xiaozhang-notes/server
npm run set-admin-password -- '新的强密码'
```

### 查看后端日志

```bash
pm2 logs xiaozhang-notes-server
```

### 重启后端

```bash
pm2 restart xiaozhang-notes-server
```

### 关闭演示登录

确认 `.env` 中：

```env
ENABLE_DEMO_LOGIN=false
```

重启后端：

```bash
pm2 restart xiaozhang-notes-server
```

客户端的演示登录入口会通过 `/api/client/config` 自动隐藏。

注意：关闭演示登录后，H5 页面将无法登录，因为 H5 没有微信小程序登录能力。如果正式上线 H5，需要单独接入微信网页授权，或者仅发布微信小程序。

## 8. 上线检查清单

- [ ] 修改数据库密码
- [ ] 修改 `JWT_SECRET`
- [ ] 修改后台管理员密码
- [ ] 重置并更换 AppSecret
- [ ] 设置 `ENABLE_DEMO_LOGIN=false`
- [ ] 配置 HTTPS 证书
- [ ] 配置微信小程序合法域名
- [ ] 确认 `notes/common/config.js` 不再使用 localhost
- [ ] 后台刷新页面不 404（`try_files` 已配置）
- [ ] `server/uploads` 可写并纳入备份
- [ ] 数据库定时备份
- [ ] 确认示例菜谱是否需要保留
- [ ] 确认初始统计为空是正常现象，真实使用后才会产生数据

## 9. 生产建议

- 图片建议迁移到 OSS / COS / S3，不要只依赖本地磁盘
- 限制后端 CORS 来源
- 为登录、上传等接口增加限流
- 不要对公网开放 MySQL 3306 和 Node 3000
- 定期执行数据库备份：

```bash
mysqldump -u notes_app -p xiaozhang_notes > /backup/xiaozhang_notes_$(date +%F).sql
```

## 10. 项目官网（corezhang.com）

`site/` 是纯静态单页官网，不需要构建、不依赖 Node，直接丢给 Nginx 即可。

本地文件：

```text
site/
├── index.html
└── assets/
    ├── style.css
    ├── app.js
    ├── favicon.svg
    └── miniprogram-qr.png   # 占位图，替换成真实小程序码
```

### 10.1 上传

```bash
sudo mkdir -p /var/www/corezhang-site
# 本地执行（把 site 里面的内容传上去，不要传成 /var/www/corezhang-site/site）
scp -r site/* root@服务器IP:/var/www/corezhang-site/
```

也可以先用 SFTP 把 `site` 里的 `index.html` 和 `assets` 传到 `/var/www/corezhang-site`。

### 10.2 配置 Nginx

把 `deploy/nginx/xiaozhang-site.conf` 放到 `/etc/nginx/conf.d/`：

```bash
sudo cp deploy/nginx/xiaozhang-site.conf /etc/nginx/conf.d/corezhang-site.conf
sudo nginx -t && sudo systemctl reload nginx
```

### 10.3 申请证书

前提是 `corezhang.com` 和 `www.corezhang.com` 的 A 记录都已指向本机公网 IP，安全组放行 80/443：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d corezhang.com -d www.corezhang.com
```

大陆机房未备案时 80 端口会被拦截，`certbot` 的 HTTP-01 验证会超时，此时改用 DNS-01：

```bash
sudo apt install -y python3-certbot-dns-aliyun
sudo certbot certonly --authenticator dns-aliyun \
  --dns-aliyun-credentials /root/.secrets/aliyun.ini \
  -d corezhang.com -d www.corezhang.com
```

证书签发后把 `xiaozhang-site.conf` 里的 `ssl_certificate` 路径指向新证书目录，再执行 `nginx -t && systemctl reload nginx`。

### 10.4 页面里需要按实际情况修改的地方

- `miniprogram-qr.png`：换成微信公众平台下载的真实小程序码（缺失时页面会自动降级为「微信搜索：小张便签」的文字提示）
- 页脚 ICP 备案号：把「ICP 备案号（待填写）」替换成真实备案号
- 「进入后台管理 / 接口服务」两个入口依赖 `admin.corezhang.com`、`api.corezhang.com` 的证书就位

### 10.5 更新官网

改了 `site/` 里的文件后重新上传，`index.html` 已配置为不缓存，`assets/` 缓存 7 天：

```bash
scp -r site/* root@服务器IP:/var/www/corezhang-site/
```
