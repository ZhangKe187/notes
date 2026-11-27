# 小张便签后台管理端

> 官网：<https://corezhang.com> ｜ 开源仓库：<https://gitee.com/zhang_ke_mayun/notes>

Vue3 + `<script setup>` + Vite + Element Plus + ECharts。主题色：`#FA9C2B`。

## 启动步骤

先启动后端：

```powershell
cd D:\project\notes\server
npm run dev
```

再启动后台：

```powershell
cd D:\project\notes\admin
npm install
npm run dev
```

访问 http://localhost:5173

登录账号：`admin`，密码：`admin123456`

## 构建

```powershell
npm run build
```

构建产物在 `admin/dist`。

## 开发代理

`vite.config.js` 已把以下请求代理到后端 `http://127.0.0.1:3000`：

- `/api` 接口
- `/uploads` 图片

## 当前进度

已完成：

- 登录页、后台布局、数据概览（近 7 天待办/菜谱活跃、菜谱 Top10、总数卡片）
- 统计数据不预置，全部来自用户真实使用
- 菜谱分类：列表、新增、编辑、删除；默认分类不可删除，删除分类后菜谱自动归入默认分类
- 菜谱列表：分类/名称筛选、图片预览、详情抽屉（食材清单 + 图文详情）、编辑、删除
- 菜谱新增/编辑：图片上传、多分类、食材清单、wangEditor 富文本图文（支持编辑器内上传图片）
- 用户列表：头像、昵称、手机号、待办数量、收藏数量、注册和最后登录时间

页面路由：

- `/login` 登录
- `/dashboard` 数据概览
- `/recipes/categories` 菜谱分类
- `/recipes/list` 菜谱列表
- `/recipes/create` 新增菜谱
- `/recipes/edit/:id` 编辑菜谱
- `/users` 用户管理
