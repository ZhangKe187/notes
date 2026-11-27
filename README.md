# 小张便签

便签、待办清单与菜谱管理的小程序项目，包含后端服务、微信小程序客户端和 Web 后台管理端。

官网：<https://corezhang.com> ｜ 开源仓库：<https://gitee.com/zhang_ke_mayun/notes> ｜ 小程序：微信搜索「小张便签」

主题色：`#FA9C2B`

## 项目结构

```text
notes/   （仓库根目录）
├── server/      Node.js + Express + MySQL 后端（端口 3000）
├── admin/       Vue3 + Vite + Element Plus + ECharts 后台管理端（端口 5173）
├── notes/       uni-app + uView 2.0 微信小程序客户端
├── site/        项目官网纯静态单页（无需构建）
└── deploy/      生产部署脚本与 Nginx 配置模板
```

## 技术栈

- 后端：Node.js 20、Express、MySQL 8、JWT、multer、bcryptjs
- 后台：Vue3、`<script setup>`、Vite、Element Plus、ECharts、wangEditor
- 客户端：uni-app（Vue2）、uView 2.0，可编译到微信小程序 / H5

## 快速启动

以下命令都在仓库根目录（`notes/`）下执行。

### 1. 启动 MySQL

确保本机 MySQL 已启动，默认连接信息在 `server/.env`：

```text
host: 127.0.0.1
port: 3306
user: root
password: 空
database: xiaozhang_notes
```

数据库和表会在后端启动时自动创建。

### 2. 启动后端

```powershell
cd server
npm install
npm run dev
```

第一次运行或数据库被清空时，可以执行：

```powershell
npm run init-db
```

后端地址：http://localhost:3000

健康检查：http://localhost:3000/api/health

### 3. 启动后台管理端

```powershell
cd admin
npm install
npm run dev
```

访问：http://localhost:5173

默认账号：`admin`

默认密码：`admin123456`

### 4. 运行小程序客户端

用 HBuilderX 打开仓库里的 `notes/` 目录（即小程序客户端目录）：

```text
notes/
```

然后：

- 运行到微信开发者工具：验证微信登录、选择头像、联系客服等能力
- 运行到浏览器：使用演示登录快速查看页面

客户端后端地址在 `notes/common/config.js`：

```js
export const baseURL = 'http://localhost:3000'
```

真机预览时请改成电脑局域网 IP，例如 `http://192.168.1.10:3000`。

## 登录说明

### 后台

- 账号：`admin`
- 密码：`admin123456`
- 首次启动时自动写入数据库，密码使用 bcrypt 加密保存

### 小程序

- 微信环境：点击“微信一键登录”，客户端调用 `uni.login` 获取 code，后端用 code 换取 openid
- 登录流程不需要手机号授权，也不会采集手机号
- H5 / 微信登录失败：可以使用“演示账号登录”
- 演示登录由后端 `ENABLE_DEMO_LOGIN` 控制，生产环境设为 `false` 后客户端会自动隐藏入口
- 演示账号基于本机 visitorId 生成，同一设备会保持同一个演示用户

微信登录需要：

- `server/.env` 中正确配置 `WECHAT_APPID` 和 `WECHAT_SECRET`
- 正式环境需要 HTTPS 域名并配置小程序 request 合法域名

## 已实现功能

### v1.0.2 新增

- 客户端主要列表和详情页加入骨架屏
- 我的页面加入意见反馈，支持文本和最多 3 张图片
- 新增菜谱搜索页，菜谱页提供搜索入口
- 菜谱详情支持分享给微信好友
- 食材清单一键生成今日买菜待办（每种食材一条）
- 菜谱页支持“我要点菜”，生成菜单并分享；每日首次分享免费，超出后观看激励视频
- 分享菜单查看需登录，登录后展示插屏广告
- 我的页面新增我的菜单、版本更新入口
- 便签页（首页）加入最新版本文本滚动通知，我的页面和版本页的版本号统一读取接口最新版本记录（不在客户端写死）
- 后台新增意见反馈、我的菜单、版本更新列表；用户列表提供反馈和菜单行内入口
- tabbar 首项新增“便签”，支持添加/编辑/删除文本便签，按创建日期分组、往期显示年份
- 客户端所有删除统一改为左滑 SwipeAction；菜谱图片和头像加载失败时显示缺省图
- 后台版本更新支持编辑版本号和版本文本

### 后端

- 待办增删改查、按进行中/已完成筛选、用户数据隔离
- 便签增删改查（按创建时间倒序，数据按用户隔离）
- 菜谱分类增删改查，默认分类保护，删除分类自动归入默认分类
- 菜谱增删改查、多分类、食材清单、图文详情、图片上传、关键字搜索
- 小程序用户、昵称头像、收藏
- 意见反馈提交、图片上传和后台查看
- 点菜菜单创建、我的菜单、分享令牌、每日免费分享限制和分享记录
- 版本更新记录，客户端列表/最新版本和后台新增、详情、删除
- 买菜清单一键写入待办
- 待办/菜谱埋点，近 7 天活跃用户统计，菜谱访问 Top10
- 管理员登录、JWT 鉴权、统一错误处理和中文编码

### 后台管理端

- 登录、路由守卫、退出登录
- 数据概览：6 张总数卡片（用户/待办/便签/菜谱/菜单/收藏）、近 7 天待办/便签/菜谱/菜单活跃折线图、菜谱访问 Top10
- 菜谱分类管理
- 菜谱列表、筛选、详情、新增、编辑、删除
- 图片上传、多分类选择、食材动态增删、wangEditor 富文本编辑
- 用户列表，支持跳转该用户的意见反馈和菜单记录
- 意见反馈列表、图片预览、用户筛选
- 我的菜单列表、菜单详情抽屉
- 版本更新列表、添加版本、编辑版本、版本详情、删除

### 小程序客户端

- 底部四个 Tab：便签、待办、菜谱、我的
- 游客登录引导、微信一键登录（不需要手机号）、演示登录
- 便签新增、编辑、删除（标题与富文本正文分开存储；编辑页可对选中文字加粗、切换黑/灰/红/绿/蓝/橙色，显示实时字数；列表只显示纯文本），列表按创建日期分组（本年显示月日，往年带年份），右下角加号进入独立编辑页，左滑删除
- 待办新增、编辑、完成状态切换、删除（左滑删除）
- 菜谱分类、列表、详情、食材清单、图文详情、关键字搜索
- 收藏 / 取消收藏、我的收藏
- 菜谱详情分享、食材一键生成买菜待办
- 我要点菜、我的菜单、菜单分享、激励视频和分享页插屏广告
- 意见反馈、版本更新列表、便签首页版本通知栏
- 我的页面、编辑微信头像昵称、联系客服、退出登录
- 埋点：便签详情浏览/便签增删改、待办增删改、生成/删除菜单、菜谱详情浏览（打开列表不记录）

## 数据库表

- `admin_users` 管理员
- `users` 小程序用户
- `todos` 待办
- `notes` 便签
- `recipe_categories` 菜谱分类
- `recipes` 菜谱
- `recipe_category_relations` 菜谱分类关联
- `recipe_ingredients` 食材清单
- `user_favorites` 用户收藏
- `analytics_events` 埋点事件
- `user_feedback` 意见反馈
- `menus` 点菜菜单
- `menu_items` 菜单菜品
- `menu_share_records` 菜单分享记录
- `app_versions` 版本更新

首次启动会写入：

- 默认管理员
- “默认”分类
- 4 道示例菜谱
- 1.0.2 默认版本更新记录

埋点数据不预置，后台活跃统计和菜谱排行全部来自用户真实使用。

## 测试与构建

### 后端冒烟测试

```powershell
cd server
npm run smoke
```

覆盖登录、鉴权、待办、分类、菜谱、搜索、收藏、用户资料、意见反馈、买菜清单、点菜菜单与分享、版本更新、埋点、统计、图片上传，测试后自动清理测试用户、埋点和其他测试数据。

### 后台构建

```powershell
cd admin
npm run build
```

产物：`admin/dist`

### 小程序构建

在 HBuilderX 中发行：

- H5：`notes/unpackage/dist/build/web`
- 微信小程序：`notes/unpackage/dist/build/mp-weixin`

H5 产物需要部署到 Web 服务器，不能直接双击 `index.html` 打开。

发布微信小程序请用下面这条命令（不要直接用 HBuilderX CLI 的 publish）：

```bash
node notes/scripts/publish-mp.js
```

原因：HBuilderX CLI 每次 `publish --platform mp-weixin` 都会把 `notes/manifest.json` 里的
`mp-weixin.appid` 清成 `null`，产物 `project.config.json` 随之变成 `touristappid`（游客模式）。
这个脚本会在编译后把固定 AppID `wx3aaf4a5a6289b796` 写回 manifest 和产物，不要再改成别的 AppID。

## 已完成验证

- 后端接口冒烟测试全部通过
- 后台管理端构建通过，无头浏览器验证全部页面，运行时错误 0
- 小程序 H5 自动化测试通过，覆盖登录、待办、菜谱、详情、收藏、资料编辑
- 微信小程序编译通过，微信登录、选择头像、联系客服等条件编译代码已确认生成
- 后台 UI 新增菜谱 → 小程序端分类、列表、详情、图片、食材、图文完整展示的联调测试通过
- 演示登录开关已验证：生产模式关闭后，演示登录接口返回 403，客户端自动隐藏演示入口
- 主题色 `#FA9C2B` 已应用到小程序和后台

## 上线前注意事项

1. 修改 `server/.env` 中的数据库密码、`JWT_SECRET` 和后台默认密码
2. 将 `PUBLIC_BASE_URL` 改为正式后端域名
3. 后端和图片服务使用 HTTPS，并在微信小程序后台配置 request / uploadFile 合法域名
4. 正式环境建议把图片上传迁移到对象存储（OSS / COS / S3），不要依赖本地 `uploads` 目录
5. 后台使用 history 路由，Nginx 等 Web 服务器需要配置 `try_files` 回退到 `index.html`
6. AppSecret 曾在开发过程中明文传输过，建议项目完成后在微信公众平台重置一次
7. 真实微信登录需要在真实微信环境中验证，AppID 必须与小程序主体一致

## 生产部署

第一次上线建议先看：`deploy/BEGINNER_GUIDE.md`（从买服务器到发布小程序的手把手教程）。

完整部署说明见 `deploy/README.md`，包含：

- `deploy/nginx/`：API 域名和后台域名的 Nginx 配置模板
- `deploy/deploy.sh`：后端依赖、数据库初始化、后台静态文件部署、PM2 重载、Nginx 重载脚本（默认不在服务器构建后台）
- `server/ecosystem.config.js`：PM2 进程配置
- `server/.env.production.example`：生产环境变量模板
- `npm run set-admin-password`：修改后台管理员密码

生产环境重点：

- `ENABLE_DEMO_LOGIN=false` 关闭演示登录
- `notes/common/config.js` 的后端地址改成正式 HTTPS 域名
- 微信公众平台配置 request / uploadFile / downloadFile 合法域名
- 后台和 API 建议使用子域名，后台通过 Nginx 反向代理 `/api` 和 `/uploads`
- 后台推荐在本地 Windows 构建，只把 `admin/dist` 内容上传到服务器，避免小内存服务器 OOM
- 图片上传建议迁移到对象存储，并定期备份数据库

## 编码说明

- 数据库统一使用 `utf8mb4`
- 后端接口返回 JSON 带 `charset=utf-8`
- 后台 `index.html` 和 Vite 构建均为 UTF-8
- 小程序源码和构建产物均为 UTF-8
- Windows 控制台中文日志乱码时，先执行 `chcp 65001`

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，可自由使用、修改和分发。
