# 小张便签后端

> 官网：<https://corezhang.com> ｜ 开源仓库：<https://gitee.com/zhang_ke_mayun/notes>

Node.js + Express + MySQL 实现的后端服务，当前完成：

- 数据库自动建库建表、默认管理员、默认分类、示例菜谱（埋点数据不预置）
- 后台管理员登录、小程序微信/演示登录、JWT 鉴权、图片上传
- 待办增删改查与状态筛选
- 菜谱分类、菜谱、食材、多分类关联
- 用户资料、头像上传、收藏
- 待办/菜谱埋点、近 7 天活跃统计、菜谱访问 Top10

## 环境要求

- Node.js 18 及以上（当前使用 Node.js 20）
- MySQL 8.0 及以上

## 启动步骤

```powershell
cd D:\project\notes\server
npm install
npm run init-db   # 第一次运行时执行，自动建库建表
npm start         # 或 npm run dev（修改代码自动重启）
```

启动成功后访问：

- 健康检查：http://localhost:3000/api/health
- 图片目录：http://localhost:3000/uploads/

## 配置文件

复制 `.env.example` 为 `.env`，按实际环境修改。当前 `.env` 已配置：

- MySQL：`root`，空密码，数据库 `xiaozhang_notes`
- 后台管理员：`admin / admin123456`
- 微信小程序 AppID / AppSecret 已填写
- `ENABLE_DEMO_LOGIN=true`：本地开发允许演示登录；生产环境建议改为 `false`

> `.env` 已加入 `.gitignore`，不会提交到 Git。生产环境请更换 `JWT_SECRET` 和数据库密码。

生产环境配置模板：`.env.production.example`。

修改后台密码：

```powershell
npm run set-admin-password -- 新的强密码
```

完整上线步骤见根目录 `deploy/README.md`，包含 Nginx、PM2、部署脚本、HTTPS 和微信域名配置。

## 登录说明

### 后台登录

```http
POST /api/admin/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123456"
}
```

### 小程序登录

微信登录（已配置 AppID / AppSecret，客户端调用 `uni.login` 获取 code）：

```json
{
  "code": "uni.login 返回的 code",
  "visitorId": "设备唯一标识（可选，用于未配置密钥时回退演示登录）"
}
```

微信登录不需要手机号授权。后端仍保留可选 `phoneCode` 参数兼容旧调用，但当前客户端不会采集手机号。

演示模式（H5 预览、没有小程序权限时）：

```json
{
  "visitorId": "设备唯一标识",
  "demo": true
}
```

如果 AppSecret 未配置或 H5 环境拿不到 code，客户端会自动走演示模式。

## 当前接口

### 通用与登录

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 |
| POST | `/api/admin/login` | 后台登录 |
| GET | `/api/admin/me` | 当前管理员信息 |
| POST | `/api/client/login` | 小程序微信登录 |
| GET | `/api/client/config` | 客户端公开配置（是否允许演示登录） |
| GET | `/api/client/me` | 当前小程序用户 |
| POST | `/api/admin/upload` | 后台图片上传（字段名 `file`） |

### 待办（需要小程序登录）

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/client/todos?status=active\|done` | 待办列表，可按状态筛选 |
| POST | `/api/client/todos` | 新增待办，body：`{ content }` |
| PUT | `/api/client/todos/:id` | 修改内容或状态，body：`{ content?, status? }` |
| DELETE | `/api/client/todos/:id` | 删除待办 |

### 菜谱浏览（游客可访问）

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/client/categories` | 客户端分类，只返回有菜谱的分类 |
| GET | `/api/client/recipes?categoryId=&keyword=` | 菜谱列表 |
| GET | `/api/client/recipes/:id` | 菜谱详情，自动记录浏览埋点 |

### 收藏与个人资料（需要小程序登录）

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/client/favorites` | 我的收藏 |
| POST | `/api/client/favorites/:recipeId` | 收藏菜谱 |
| DELETE | `/api/client/favorites/:recipeId` | 取消收藏 |
| PUT | `/api/client/profile` | 修改昵称/头像，body：`{ nickname?, avatar? }` |
| POST | `/api/client/profile/avatar` | 上传头像（字段名 `file`） |
| POST | `/api/client/track` | 主动埋点，body：`{ event, recipeId?, visitorId? }` |

### 后台管理（需要后台登录）

| 方法 | 地址 | 说明 |
|---|---|---|
| GET | `/api/admin/categories` | 分类列表（含菜谱数量） |
| POST | `/api/admin/categories` | 新增分类，body：`{ name }` |
| PUT | `/api/admin/categories/:id` | 修改分类名称 |
| DELETE | `/api/admin/categories/:id` | 删除分类，菜谱自动归入默认分类；默认分类不可删 |
| GET | `/api/admin/recipes?categoryId=&keyword=` | 菜谱列表 |
| GET | `/api/admin/recipes/:id` | 菜谱详情 |
| POST | `/api/admin/recipes` | 新增菜谱 |
| PUT | `/api/admin/recipes/:id` | 修改菜谱 |
| DELETE | `/api/admin/recipes/:id` | 删除菜谱 |
| GET | `/api/admin/users?keyword=` | 用户列表 |
| GET | `/api/admin/stats/dashboard` | 首页统计：待办/菜谱近 7 天活跃、Top10、总数 |
| GET | `/api/admin/stats/todo-active` | 待办近 7 天活跃用户 |
| GET | `/api/admin/stats/recipe-active` | 菜谱近 7 天活跃用户 |
| GET | `/api/admin/stats/recipe-top` | 近 7 天菜谱访问 Top10 |

新增/修改菜谱的请求体示例：

```json
{
  "name": "番茄炒蛋",
  "image": "/uploads/xxx.png",
  "cookTime": 15,
  "calories": 220,
  "categoryIds": [2, 4],
  "ingredients": [
    { "name": "番茄", "amount": "2 个" },
    { "name": "鸡蛋", "amount": "3 个" }
  ],
  "content": "<h3>做法</h3><p>这里是图文详情 HTML 内容</p>"
}
```

> 菜谱图片字段保存相对路径（如 `/uploads/xxx.png`），前端展示时拼接后端地址。

## 示例数据

首次启动且菜谱表为空时会自动写入：

- 分类：默认、家常菜、减脂餐、早餐
- 4 道示例菜谱：番茄炒蛋、鸡胸肉沙拉、牛奶燕麦粥、红烧牛肉

不会预置任何用户或埋点数据。后台的活跃统计、菜谱访问排行全部来自真实使用。

“默认”分类本身没有示例菜谱，因此客户端分类列表暂时不会显示它；删除其他分类时，相关菜谱会自动归入默认分类。

## 测试

```powershell
npm run smoke
```

会使用 3100 端口启动临时服务，覆盖：健康检查、后台/客户端登录、鉴权拦截、图片上传、分类与菜谱浏览、后台分类增删改、菜谱增删改、分类删除迁移、收藏、待办增删改查、用户资料、埋点与统计。测试结束后会自动清理测试数据。

## 中文乱码说明

- 数据库、数据表统一使用 `utf8mb4`
- 接口返回 JSON 带 `charset=utf-8`
- Windows 控制台如出现中文日志乱码，先执行 `chcp 65001` 再运行服务
