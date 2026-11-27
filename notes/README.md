# 小张便签小程序客户端

> 官网：<https://corezhang.com> ｜ 开源仓库：<https://gitee.com/zhang_ke_mayun/notes>

uni-app（Vue2）+ uView 2.0 实现，底部四个 Tab：便签、待办、菜谱、我的。主题色：`#FA9C2B`。

## 已实现功能

- 便签：列表按创建日期分组（本年显示月日，往年带年份），右下角加号进入独立编辑页（标题 + 富文本，可对选中文字加粗、改黑/灰/红/绿/蓝/橙色，实时字数），列表只显示纯文本，左滑删除
- 待办：游客引导登录；登录后新增、编辑内容、切换完成状态、删除（左滑删除）
- 菜谱：游客可浏览分类和菜谱列表，支持关键字搜索；菜谱详情包含图片、耗时、卡路里、食材清单、图文详情
- 收藏：登录后可收藏/取消收藏，并在“我的收藏”查看
- 买菜清单：菜谱详情可一键把食材加入今日待办
- 点菜菜单：菜谱页可进入“我要点菜”，生成菜单、我的菜单列表，并分享给微信好友
- 分享：菜谱详情支持分享；菜单分享每日首次免费，超出后观看激励视频，分享页需登录并展示插屏广告
- 我的：游客默认头像昵称、联系客服、登录；登录后可编辑微信头像、使用微信昵称、退出登录
- 意见反馈：登录后可提交文本和最多 3 张图片
- 版本更新：我的页面可查看版本列表，便签首页展示最新版本文本滚动通知
- 登录：微信一键登录（不需要手机号）；没有微信登录能力时支持演示登录
- 埋点：菜谱详情浏览、便签详情页浏览与便签增删改、待办增删改、生成/删除点菜菜单（只打开列表页不记录）
- 图片：菜谱图片、菜品图片、头像加载失败时自动显示缺省图（uView 的 `u--image` + `error-icon`）

## 运行步骤

1. 先启动后端：

```powershell
cd D:\project\notes\server
npm run dev
```

2. 用 HBuilderX 打开项目目录：

```text
D:\project\notes\notes
```

3. 在 HBuilderX 中运行到微信开发者工具，或运行到浏览器（H5）。

## 后端地址

`common/config.js` 中默认：

```js
export const baseURL = 'http://192.168.1.10:3000'
```

- 电脑和手机同时调试时，用电脑的局域网 IP（手机需与电脑同一网络）
- 换网络后 IP 会变，需要同步修改 `server/.env` 的 `PUBLIC_BASE_URL`
- 正式上线需要 HTTPS 域名，并在小程序后台配置 request 合法域名

## 登录说明

- 微信小程序内点击“微信一键登录”，客户端调用 `uni.login` 获取 code，后端用 code 换取 openid
- 整个登录流程不需要手机号授权，也不采集手机号
- 后端 `server/.env` 已配置小程序 AppID 和 AppSecret，真实登录可直接使用
- 如果微信登录失败，或当前是 H5 环境，可以点击“使用演示账号登录 / 一键登录（演示）”
- 演示登录由后端 `ENABLE_DEMO_LOGIN` 控制；生产环境设为 `false` 后，客户端会自动隐藏演示入口
- 演示账号基于本机 visitorId 生成，同一设备会保持同一个演示用户

## 构建产物

HBuilderX 发行后输出在：

- H5：`unpackage/dist/build/web`
- 微信小程序：`unpackage/dist/build/mp-weixin`

H5 产物需要使用 Web 服务器访问（不能直接双击 index.html），微信小程序产物可用微信开发者工具打开。

## 微信小程序 AppID（重要）

小程序 AppID 固定为 `wx3aaf4a5a6289b796`，不要修改。

HBuilderX CLI 每次 `publish --platform mp-weixin` 都会把 `manifest.json` 的 `mp-weixin.appid`
清成 `null`，产物 `project.config.json` 会变成 `touristappid`（游客模式，微信开发者工具里 AppID 就不对了）。
所以发布小程序请用：

```bash
node notes/scripts/publish-mp.js     # 编译 + 自动写回固定 AppID
```

已经编译过但 AppID 被改掉时，单独补一次：

```bash
node notes/scripts/fix-mp-appid.js
```

## 测试情况

- H5 已通过自动化浏览器测试：游客待办、登录、新增/编辑/完成待办、菜谱分类与列表、详情收藏、我的收藏、编辑昵称
- 微信小程序端已通过 HBuilderX 编译验证，确认微信登录、选择头像、联系客服等条件编译代码正确生成
