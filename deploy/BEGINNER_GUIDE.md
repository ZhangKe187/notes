# 小白上线教程：从零部署小张便签

这是一份尽量不省略步骤的上线教程，适合第一次接触服务器部署的人。

> 本教程以 **Ubuntu 22.04 / 24.04**、**腾讯云或阿里云服务器** 为例。
> 如果你使用其他系统，命令会略有不同，但整体思路一致。

---

## 0. 先搞清楚上线需要什么

上线后大概是这样：

```text
微信小程序  ───────►  https://api.example.com  ───────►  Node 后端
     │                                                     │
     │                                                     └── MySQL
     │
后台浏览器  ───────►  https://admin.example.com  ───────►  Nginx 静态页面
                                                           │
                                                           └── /api、/uploads 转发给 Node
```

你需要准备：

1. 一台云服务器
2. 一个域名（已完成实名认证和 ICP 备案）
3. 微信小程序 AppID、AppSecret
4. 本地已经装好 HBuilderX、微信开发者工具
5. 一个 SSH 工具，推荐 FinalShell 或 Windows 自带终端

建议使用两个子域名：

```text
api.example.com     后端接口
admin.example.com   后台管理端
```

把 `example.com` 换成你自己的域名。

> 国内服务器 + 国内域名通常需要 ICP 备案，备案可能需要几天到几周，建议提前办理。
> 如果没有备案，可以先用香港服务器测试，但正式上线建议按平台要求完成备案。

---

## 1. 购买并登录服务器

### 1.1 购买服务器

在腾讯云、阿里云或华为云购买：

- 系统：Ubuntu 22.04 或 Ubuntu 24.04
- 配置：2 核 2G 起步
- 磁盘：40G 以上
- 带宽：按需选择
- 公网 IP：必须要有

购买后记录：

```text
服务器公网 IP：例如 123.123.123.123
root 密码：购买时设置
```

#### 你的 Windows 和服务器系统是什么关系？

你的本地电脑是 Windows，**不需要把本地电脑换成 Ubuntu**。

服务器是云端的另一台电脑，购买时单独选择它的系统。你只是用 Windows 上的 SSH 工具远程连接它。

#### 购买时具体在哪里选 Ubuntu？

以腾讯云或阿里云的“轻量应用服务器”为例，步骤基本一致：

1. 打开云厂商官网，注册账号并完成实名认证
2. 搜索“轻量应用服务器”或“云服务器”
3. 进入购买页面，选择地域：
   - 正式上线且在国内：选离用户近的中国大陆地域，并办理 ICP 备案
   - 暂时没有备案、只想测试：可以选中国香港地域
4. 找到“镜像”或“系统镜像”：
   - 选择“系统镜像 / 公共镜像”
   - 选择 `Ubuntu`
   - 选择 `Ubuntu 22.04 LTS 64位` 或 `Ubuntu 24.04 LTS 64位`
   - 不确定就选 **Ubuntu 22.04 LTS**
5. 套餐选择：
   - 2 核 2G
   - 系统盘 40G 以上
   - 带宽 3Mbps 以上
6. 购买时长选择 1 年
7. 设置 root 密码，或者购买后在控制台重置密码
8. 在购买页或控制台配置防火墙 / 安全组：
   - 放行 22、80、443
   - 不要放行 3000、3306
9. 支付完成后，在控制台找到服务器的“公网 IP”
10. 用 Windows 的 PowerShell 或 FinalShell 连接这个公网 IP

注意：

- 不要在镜像里选 `Windows Server`，因为你要部署的是 Node.js + Nginx + MySQL，用 Ubuntu 更简单
- 不要选“宝塔”“WordPress”等应用镜像，选干净的 Ubuntu 系统镜像
- 如果购买页默认显示 CentOS 或 Debian，在镜像筛选里手动切换到 Ubuntu
- 如果已经误买了 Windows Server，不需要重新买服务器，在控制台“重装系统”里选择 Ubuntu 即可，重装会清空数据
- Ubuntu 22.04 LTS 教程更多、更稳，第一次部署建议选它

#### 中国内地地域怎么选？

常见地域有北京、上海、广州、深圳、成都等，主要区别：

- **离用户越近，访问延迟越低**：用户主要在哪个区域，就优先选附近地域
- **价格和活动略有差异**：不同地域、不同时间的优惠可能不同，2 核 2G 跑这个项目都够用
- **都需要 ICP 备案**：内地地域不能跳过备案；备案通常和云厂商、服务器有关，换厂商可能需要办理接入备案
- **可用区**：只有一台服务器时选默认可用区即可，不需要纠结

建议：

- 不确定用户主要在哪：选上海或广州
- 用户集中在北方：选北京
- 用户集中在西南：选成都
- 正式上线微信小程序：建议内地地域 + 已备案域名
- 香港/海外地域只适合临时测试；按微信平台要求，正式 request 域名需要备案

### 1.2 配置安全组 / 防火墙

在云服务器控制台的安全组里放行：

- 22：SSH 登录
- 80：HTTP
- 443：HTTPS

不要放行：

- 3000：Node 后端端口，只让 Nginx 内部访问
- 3306：MySQL 端口，禁止公网访问

#### 需不需要额外设置“拒绝 3000 和 3306”？

通常**不需要**专门添加拒绝规则。

云服务器安全组一般是“默认拒绝、只放行你添加的端口”。只要你不添加 3000 和 3306 的允许规则，它们就不会对公网开放。

但一定要检查有没有下面这种错误规则：

```text
协议：全部
端口：全部 / 1-65535
来源：0.0.0.0/0
```

如果有“全部端口放行”的规则，3000 和 3306 也会被暴露，需要删除或改成只允许 22、80、443。

部署完成后可以检查监听地址：

```bash
sudo ss -lntp | grep -E '3000|3306'
```

预期：

- MySQL 3306 只监听 `127.0.0.1:3306`
- Node 3000 可能监听 `0.0.0.0:3000`，但安全组不开放 3000，公网无法访问，Nginx 通过本机 127.0.0.1 访问它

如果 MySQL 显示 `0.0.0.0:3306`，需要修改 MySQL 配置：

```bash
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
```

把：

```text
bind-address = 127.0.0.1
```

设置好，然后重启：

```bash
sudo systemctl restart mysql
```

如果你还启用了 Ubuntu 的 ufw 防火墙，先放行 SSH，再启用，避免把自己锁在服务器外面：

```bash
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

不要执行：

```bash
sudo ufw allow 3000
sudo ufw allow 3306
```

### 1.3 登录服务器（打开 SSH 窗口）

SSH 窗口不是服务器屏幕上的窗口，而是在你 Windows 电脑上打开一个终端，远程连接到服务器。

下面三种方式任选一种。

#### 方式一：Windows 自带的 PowerShell（最简单）

1. 按键盘 `Win + R`
2. 输入 `powershell`，按回车
3. 在弹出的蓝色窗口里输入：

```powershell
ssh root@123.123.123.123
```

把 `123.123.123.123` 换成你云服务器控制台里的**公网 IP**。

4. 第一次连接会提示：

```text
Are you sure you want to continue connecting (yes/no)?
```

输入 `yes`，按回车。

5. 然后输入服务器 root 密码。

注意：输入密码时屏幕上不会显示任何字符，这是正常的，输完直接按回车。

6. 登录成功后，提示符会变成：

```text
root@VM-xxx:~#
```

这时你已经进入服务器，可以开始执行 Linux 命令了。

正确格式只有一个 `@`，两边不能有空格：

```powershell
ssh root@123.123.123.123
```

不要写成：

```text
ssh root @123.123.123.123
ssh 123.123.123.123@root
ssh root@你的服务器IP
```

如果报错：

```text
ssh: Could not resolve hostname root: ...
```

说明格式写错了，按上面的正确格式重新输入。

#### 方式二：FinalShell（推荐小白使用）

FinalShell 是图形化 SSH 工具，连接成功后不仅有终端，还能直接拖拽上传文件。

1. 在 Windows 上安装 FinalShell
2. 打开 FinalShell
3. 点击左上角的“文件夹”或“+”按钮
4. 选择“SSH 连接（Linux）”
5. 填写：
   - 名称：随便填，例如“小张便签服务器”
   - 主机：服务器**公网 IP**（只填 IP，不要填 `root@IP`）
   - 端口：`22`
   - 用户名：`root`
   - 密码：服务器 root 密码
6. 点击“确定”保存
7. 双击刚创建的连接
8. 第一次连接会提示保存密钥，选择“接受并保存”
9. 连接成功后会出现终端窗口

FinalShell 下方一般还有文件管理面板，之后上传 `server`、`admin`、`deploy` 会用到。

#### 方式三：云控制台网页登录

如果本地 SSH 连不上，可以先用云厂商网页终端：

- 腾讯云：控制台 → 云服务器 → 找到实例 → 登录 → 标准登录 / 一键登录
- 阿里云：控制台 → ECS 实例 → 远程连接 → Workbench

这种方式不需要本地安装 SSH 工具，适合临时排查问题。

#### 常见连接问题

**1. 提示 `ssh` 不是内部或外部命令**

说明 Windows 没安装 OpenSSH 客户端：

- 设置 → 应用 → 可选功能 → 添加功能
- 搜索 `OpenSSH 客户端` 并安装
- 或者直接用 FinalShell

**2. 连接超时 / Connection timed out**

检查：

- 公网 IP 是否填对
- 服务器是否正在运行
- 安全组 / 防火墙是否放行了 `22` 端口

**3. Permission denied（权限拒绝）**

检查：

- 用户名是不是 `root`
- 密码是否正确
- 可以在云控制台重置 root 密码后重试

有些 Ubuntu 镜像默认用户名是 `ubuntu`，如果 `root` 登录失败，可以试：

```powershell
ssh ubuntu@你的公网IP
```

具体用户名以云厂商控制台的说明为准。

**4. 重装系统后提示主机密钥变化**

在 Windows 执行：

```powershell
ssh-keygen -R 你的公网IP
```

然后重新连接。

### 1.4 更新系统

```bash
apt update
apt upgrade -y
```

如果提示需要重启，可以执行：

```bash
reboot
```

重启后重新用 SSH 登录。

---

## 2. 域名解析和备案

### 2.1 在哪里购买域名

域名和服务器是两个独立的商品。你只需要买 **一个域名**，然后用它的两个子域名：

```text
example.com        你购买的域名
api.example.com    后端接口子域名
admin.example.com  后台管理端子域名
```

不需要买两个域名。

推荐购买渠道：

- 腾讯云：控制台里的“域名注册”
- 阿里云：控制台里的“域名”
- 华为云：控制台里的“域名注册”

建议在**你购买服务器的那家云厂商**买域名，好处是：

- 实名认证、DNS 解析、ICP 备案、SSL 证书都在一个控制台
- 备案时更容易关联你同厂商的服务器
- 出问题只需要找一个客服

不建议：

- 从来路不明的小代理商买域名
- 为了便宜买奇怪的域名后缀，部分后缀可能无法备案或不被微信小程序支持
- 买与知名品牌商标高度相似的域名

购买时注意：

1. 先注册云厂商账号并完成实名认证
2. 搜索你想要的域名，优先选择 `.com` 或 `.cn`
3. 看清**首年价格**和**续费价格**，续费通常比首年贵
4. 购买 1 年以上
5. 完成域名实名认证，通常需要 1 个工作日左右
6. 购买后在同一控制台管理 DNS 解析

如果你使用海外注册商（例如 Cloudflare、Namecheap），域名本身可以用，但国内服务器备案和微信小程序正式上线会更麻烦，第一次上线建议直接用国内云厂商。

#### `.top` 域名可以用吗？

可以用，但正式上线前必须确认它能完成 ICP 备案。

判断方法：

1. 在云厂商的备案系统里输入这个 `.top` 域名
2. 如果提示“该域名后缀不支持备案”，就不能用于国内服务器正式上线
3. 如果备案系统允许继续填写，再按要求完成实名认证和备案

注意：

- 能注册 `.top` 不等于一定能备案
- `.top` 通常首年便宜，但续费价格可能较高，购买前看清续费价
- 部分用户或安全软件对 `.top` 信任度较低，正式商业项目更推荐 `.com` 或 `.cn`
- 如果 `.top` 已经买了，并且确认可以备案，也可以正常使用

### 2.2 域名实名认证

在购买域名的平台完成实名认证，通常需要 1 个工作日左右。

### 2.3 ICP 备案

如果服务器在中国大陆，域名需要进行 ICP 备案。

备案通常在云服务器提供商的备案系统里操作，需要：

- 身份证
- 手机号
- 服务器信息
- 网站名称等信息

备案期间可以先用 IP 做测试，但微信小程序正式请求域名要求 HTTPS，并且通常要求备案。

### 2.4 添加 DNS 解析

需要添加两条 A 记录：

```text
主机记录：api      记录类型：A      记录值：你的服务器公网IP
主机记录：admin    记录类型：A      记录值：你的服务器公网IP
```

#### 阿里云操作步骤

1. 登录阿里云控制台
2. 进入“域名” → “域名列表”
3. 找到你的域名，点击“解析设置”
4. 点击“添加记录”
5. 填写：
   - 记录类型：`A`
   - 主机记录：`api`
   - 记录值：你的服务器公网 IP
   - 解析线路：默认
   - TTL：10 分钟
6. 保存
7. 再添加一条 `admin` 记录

#### 填写时最容易犯的错误

- 主机记录不要写完整域名：
  - 正确：`api`
  - 错误：`api.example.com`
- 记录值必须是**公网 IP**：
  - 正确：`123.123.123.123`
  - 错误：`10.x.x.x`、`172.16.x.x`、`192.168.x.x`
- 两条记录的类型都必须是 `A`
- 如果你在腾讯云买了域名，但服务器在阿里云，也可以在腾讯云域名控制台添加解析；只要记录指向阿里云服务器的公网 IP 即可

#### 检查是否生效

等待 5-10 分钟后，在 Windows PowerShell 中执行：

```powershell
nslookup api.example.com
nslookup admin.example.com
```

或者：

```powershell
ping api.example.com
ping admin.example.com
```

返回的 IP 应该是你的服务器公网 IP。

如果还是查不到：

1. 检查记录是否保存成功
2. 检查主机记录是否只填了 `api` / `admin`
3. 检查记录值是否是正确的公网 IP
4. 再等 10 分钟
5. 如果域名不是在当前云厂商购买的，确认域名的 DNS 服务器是否指向当前云厂商

> 如果你使用 Cloudflare 管理 DNS，做 Let's Encrypt 证书申请时，建议先把这两条记录的代理状态设为“仅 DNS / 灰云”，否则证书验证可能失败。

---

## 3. 安装服务器软件

以下命令都在服务器 SSH 窗口里执行。

### 3.1 安装 Node.js 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v
```

`node -v` 应显示类似：

```text
v20.x.x
```

### 3.2 安装 MySQL 8

```bash
sudo apt install -y mysql-server
sudo systemctl enable --now mysql
sudo systemctl status mysql
```

看到 `active (running)` 就表示启动成功。

进入 MySQL：

```bash
sudo mysql
```

看到 `mysql>` 提示符即可，先输入 `exit` 退出。

### 3.3 安装 Nginx

```bash
sudo apt install -y nginx
sudo systemctl enable --now nginx
sudo systemctl status nginx
```

### 3.4 安装 PM2

PM2 用来让 Node 后端在后台一直运行。

```bash
sudo npm install -g pm2
pm2 -v
```

### 3.5 安装 Certbot（申请免费 HTTPS 证书）

```bash
sudo apt install -y certbot
certbot --version
```

---

## 4. 创建数据库

### 4.1 进入 MySQL

```bash
sudo mysql
```

### 4.2 创建数据库和账号

把下面的 `请改成强密码` 换成你自己的密码，并记下来。

```sql
CREATE DATABASE xiaozhang_notes
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'notes_app'@'127.0.0.1' IDENTIFIED BY '请改成强密码';

GRANT ALL PRIVILEGES ON xiaozhang_notes.* TO 'notes_app'@'127.0.0.1';

FLUSH PRIVILEGES;

EXIT;
```

### 4.3 测试数据库账号

```bash
mysql -u notes_app -p xiaozhang_notes -e "SELECT 1;"
```

输入刚才设置的密码，如果输出了 `1`，说明成功。

> 数据库不需要手动建表，后端第一次启动时会自动建表。

---

## 5. 上传项目文件

### 5.1 推荐使用 FinalShell

FinalShell 左边可以连接服务器，下面有文件管理面板，可以直接拖拽上传。

在服务器创建项目目录：

```bash
mkdir -p /var/www/xiaozhang-notes
cd /var/www/xiaozhang-notes
```

### 5.2 上传哪些文件

从本地 Windows 目录：

```text
D:\project\notes
```

上传以下三个目录：

```text
server
admin
deploy
```

最终服务器目录应为：

```text
/var/www/xiaozhang-notes/server
/var/www/xiaozhang-notes/admin
/var/www/xiaozhang-notes/deploy
```

注意：

- 不需要上传 `notes` 小程序目录到服务器，小程序代码是在本地用 HBuilderX 编译后上传到微信平台的
- 不要把本地 `node_modules` 上传上去
- `server/uploads/seed` 里是示例菜谱图片，可以一起上传
- 本地 `server/.env` 不要上传，服务器上会重新创建生产环境配置

后台管理端的两种部署方式：

1. **服务器构建**：服务器内存 4G 以上时，可以上传 `admin` 源码，在服务器执行 `npm run build`
2. **本机构建（推荐小内存服务器）**：在本地 Windows 构建，然后把 `admin/dist` 里的内容上传到服务器 `/var/www/xiaozhang-admin`

本教程后面的第 9 节采用**本机构建**方式，避免 2G 服务器构建时内存不足。

`admin/dist` 是构建产物，不需要上传到项目源码目录；本地构建完成后，只把 `dist` 里面的 `index.html`、`assets` 等文件上传到 Nginx 网站根目录。

### 5.3 检查目录

```bash
ls /var/www/xiaozhang-notes
```

应该能看到：

```text
admin  deploy  server
```

---

## 6. 配置并启动后端

### 6.1 进入后端目录

```bash
cd /var/www/xiaozhang-notes/server
```

### 6.2 复制生产配置模板

```bash
cp .env.production.example .env
```

### 6.3 编辑 .env

使用 nano 编辑器：

```bash
nano .env
```

nano 的操作方式：

- 用方向键移动光标
- 直接输入修改
- `Ctrl + O` 保存，按回车确认
- `Ctrl + X` 退出

把文件改成下面这样，注意替换成你自己的值：

```env
NODE_ENV=production
PORT=3000
PUBLIC_BASE_URL=https://api.example.com

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=notes_app
DB_PASSWORD=第 4 步设置的数据库密码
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

生成 `JWT_SECRET` 的方法，在服务器执行：

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

把输出复制到 `JWT_SECRET=` 后面。不要把生成的值发到聊天、截图或代码仓库里。

密码建议使用字母、数字和下划线组合，尽量不要包含空格、`#` 等特殊字符。如果必须包含特殊字符，在 `.env` 里用双引号包起来，例如：

```env
ADMIN_PASSWORD="MyPass#2026"
```

注意：

- `PUBLIC_BASE_URL` 不要带结尾斜杠
- `ENABLE_DEMO_LOGIN=false` 表示正式环境关闭演示登录
- `ADMIN_PASSWORD` 只在第一次创建管理员时生效
- `.env` 里的密码和密钥不要发给别人

### 6.4 安装后端依赖

```bash
npm ci --omit=dev
```

如果提示 `npm: command not found`，说明 Node.js 没装好，回到第 3 步。

### 6.5 创建上传和日志目录

```bash
mkdir -p uploads logs
```

### 6.6 初始化数据库

```bash
npm run init-db
```

成功时会看到：

```text
[数据库] 连接成功：xiaozhang_notes
[数据库] 初始化完成
```

### 6.7 临时启动测试

```bash
node src/app.js
```

另开一个 SSH 窗口，执行：

```bash
curl http://127.0.0.1:3000/api/health
```

如果返回类似下面内容，说明后端正常：

```json
{"code":0,"message":"ok","data":{"ok":true}}
```

按 `Ctrl + C` 停止临时服务。

### 6.8 用 PM2 正式启动

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

`pm2 startup` 可能会输出一行命令，按提示复制执行。

查看状态：

```bash
pm2 status
```

看到 `online` 即可。

查看日志：

```bash
pm2 logs xiaozhang-notes-server
```

按 `Ctrl + C` 退出日志查看。

---

## 7. 申请 HTTPS 证书

HTTPS 是必须的，微信小程序只允许 HTTPS 请求。

下面使用免费的 Let's Encrypt 证书。

### 7.1 先停止 Nginx

Certbot standalone 模式需要占用 80 端口，所以先停止 Nginx：

```bash
sudo systemctl stop nginx
```

### 7.2 申请 API 域名证书

把 `api.example.com` 换成你的域名：

```bash
sudo certbot certonly --standalone -d api.example.com
```

按提示输入邮箱、同意协议。

证书会生成在：

```text
/etc/letsencrypt/live/api.example.com/
```

### 7.3 申请后台域名证书

```bash
sudo certbot certonly --standalone -d admin.example.com
```

证书会生成在：

```text
/etc/letsencrypt/live/admin.example.com/
```

### 7.4 配置自动续期钩子

因为续期时也需要占用 80 端口，添加两个钩子：

```bash
sudo mkdir -p /etc/letsencrypt/renewal-hooks/pre /etc/letsencrypt/renewal-hooks/post

sudo tee /etc/letsencrypt/renewal-hooks/pre/stop-nginx.sh > /dev/null <<'EOF'
#!/bin/sh
systemctl stop nginx
EOF

sudo tee /etc/letsencrypt/renewal-hooks/post/start-nginx.sh > /dev/null <<'EOF'
#!/bin/sh
systemctl start nginx
EOF

sudo chmod +x /etc/letsencrypt/renewal-hooks/pre/stop-nginx.sh
sudo chmod +x /etc/letsencrypt/renewal-hooks/post/start-nginx.sh
```

测试续期：

```bash
sudo certbot renew --dry-run
```

> 如果你使用云厂商免费 SSL 证书，可以跳过 Certbot，直接上传证书，并在 Nginx 配置里修改证书路径。

---

## 8. 配置 Nginx

### 8.1 复制配置模板

```bash
sudo cp /var/www/xiaozhang-notes/deploy/nginx/xiaozhang-api.conf /etc/nginx/conf.d/
sudo cp /var/www/xiaozhang-notes/deploy/nginx/xiaozhang-admin.conf /etc/nginx/conf.d/
```

### 8.2 修改 API 配置

```bash
sudo nano /etc/nginx/conf.d/xiaozhang-api.conf
```

把所有 `api.example.com` 替换成你的 API 域名。

确认证书路径是：

```text
/etc/letsencrypt/live/api.example.com/fullchain.pem
/etc/letsencrypt/live/api.example.com/privkey.pem
```

### 8.3 修改后台配置

```bash
sudo nano /etc/nginx/conf.d/xiaozhang-admin.conf
```

把所有 `admin.example.com` 替换成你的后台域名。

确认：

- `root /var/www/xiaozhang-admin;`
- 证书路径是 `/etc/letsencrypt/live/admin.example.com/...`

#### `root /var/www/xiaozhang-admin;` 是什么意思？

这里的 `root` 不是 Linux 的 root 用户，而是 Nginx 的**网站根目录**配置。

它的意思是：

```text
浏览器访问 https://admin.example.com/ 时
Nginx 去 /var/www/xiaozhang-admin/ 目录里找 index.html 等静态文件
```

例如访问：

```text
https://admin.example.com/index.html
```

Nginx 实际读取：

```text
/var/www/xiaozhang-admin/index.html
```

分号 `;` 是 Nginx 配置的结束符，不能省略。

所以后台构建完成后，必须把 `admin/dist` 里的文件放到：

```text
/var/www/xiaozhang-admin/
```

检查：

```bash
ls -la /var/www/xiaozhang-admin
ls -la /var/www/xiaozhang-admin/index.html
```

如果目录为空，执行：

```bash
sudo mkdir -p /var/www/xiaozhang-admin
sudo cp -r /var/www/xiaozhang-notes/admin/dist/* /var/www/xiaozhang-admin/
```

如果路径写错，访问后台可能会看到 403、404 或 Nginx 默认页面。

如果你采用**本机构建**方式，现在 `/var/www/xiaozhang-admin` 为空是正常的。先继续完成 8.4、8.5 的 Nginx 配置，然后按第 9 节在本地构建并上传 `dist`，上传后不用重启 Nginx，刷新页面即可。

### 8.4 删除默认站点（可选）

如果担心冲突：

```bash
sudo rm -f /etc/nginx/sites-enabled/default
```

### 8.5 检查并启动 Nginx

```bash
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

如果 `nginx -t` 报错，按报错提示检查证书路径、域名和分号。

### 8.6 测试 API 域名

浏览器打开：

```text
https://api.example.com/api/health
```

看到 JSON 就说明 HTTPS、Nginx、Node 全部打通了。

如果显示 502，说明 Node 没启动，执行：

```bash
pm2 status
pm2 logs xiaozhang-notes-server
```

---

## 9. 本机构建并部署后台管理端

> 2 核 2G 服务器不建议在服务器执行 `npm run build`，容易内存不足。
> 这里改成：**Windows 本地构建 → 上传 `dist` 静态文件**。

### 9.1 清理服务器上失败的构建

如果之前在服务器执行过 `npm run build` 并导致内存不足，先清理。

查看内存和进程：

```bash
free -h
sudo ps aux --sort=-%mem | head -20
```

停止可能残留的构建进程：

```bash
sudo pkill -f '[v]ite build' || true
sudo pkill -f '[n]pm run build' || true
```

再次查看内存：

```bash
free -h
```

如果 SSH 已经卡死、无法执行命令，去云厂商控制台的网页终端或“重启服务器”功能重启一次，然后继续。

如果服务器只有 2G 内存，建议增加 2G swap（已经有的可以跳过）：

```bash
sudo swapon --show
```

没有输出时执行：

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

删除服务器上不需要的构建产物：

```bash
cd /var/www/xiaozhang-notes/admin
sudo rm -rf node_modules dist
npm cache clean --force
```

注意：

- 不要停止正在运行的 PM2 后端
- 不要在服务器上再执行 `npm ci` 或 `npm run build`（后台部分）
- 服务器只保留源码和最终的静态文件即可

### 9.2 在 Windows 本地构建后台

打开 PowerShell：

```powershell
cd D:\project\notes\admin
node -v
npm ci
npm run build
```

`node -v` 必须是 v18 以上，推荐 v20。

构建成功后检查：

```powershell
dir dist
```

应该能看到：

```text
index.html
assets
favicon.svg
```

本地构建产物在：

```text
D:\project\notes\admin\dist
```

不要上传本地的 `node_modules`。

### 9.3 上传 dist 到服务器

先在服务器创建网站目录：

```bash
sudo mkdir -p /var/www/xiaozhang-admin
```

用 FinalShell 上传：

1. 在 FinalShell 文件管理面板进入服务器目录 `/var/www/xiaozhang-admin`
2. 在本地文件面板进入 `D:\project\notes\admin\dist`
3. 把 `dist` **里面的内容**上传到 `/var/www/xiaozhang-admin`
   - 正确：上传 `index.html`、`assets`、`favicon.svg`
   - 错误：把整个 `dist` 文件夹上传成 `/var/www/xiaozhang-admin/dist`
4. 如果已经传成 `dist` 子目录，在服务器执行：

```bash
sudo mv /var/www/xiaozhang-admin/dist/* /var/www/xiaozhang-admin/
sudo rmdir /var/www/xiaozhang-admin/dist
```

设置权限并检查：

```bash
sudo chown -R www-data:www-data /var/www/xiaozhang-admin
sudo find /var/www/xiaozhang-admin -type d -exec chmod 755 {} \;
sudo find /var/www/xiaozhang-admin -type f -exec chmod 644 {} \;

ls -la /var/www/xiaozhang-admin
ls -la /var/www/xiaozhang-admin/index.html
```

必须能看到 `index.html`。

如果你之前还没执行 8.5，现在执行：

```bash
sudo nginx -t
sudo systemctl restart nginx
```

如果 Nginx 已经在运行，上传静态文件后不需要重启，直接刷新浏览器即可。

### 9.4 打开后台

浏览器访问：

```text
https://admin.example.com
```

使用 `.env` 中设置的账号和密码登录。

如果出现 403/404：

```bash
ls -la /var/www/xiaozhang-admin/index.html
sudo nginx -t
sudo systemctl reload nginx
tail -n 50 /var/log/nginx/error.log
```

如果登录失败：

1. 检查 `https://api.example.com/api/health` 是否正常
2. 检查 Nginx 后台配置里的 `/api/` 反向代理
3. 查看 `pm2 logs xiaozhang-notes-server`

### 9.5 修改后台密码

如果数据库已经初始化，再改 `.env` 不会自动更新密码，使用命令修改：

```bash
cd /var/www/xiaozhang-notes/server
npm run set-admin-password -- '新的强密码'
```

### 9.6 以后更新后台

以后更新后台仍然采用本地构建：

```powershell
cd D:\project\notes\admin
npm run build
```

然后用 FinalShell 删除 `/var/www/xiaozhang-admin` 里的旧文件，重新上传 `dist` 里的内容。

服务器端不需要再执行后台构建。

---

## 10. 配置微信小程序

### 10.1 获取 AppID 和 AppSecret

登录微信公众平台：

```text
https://mp.weixin.qq.com
```

进入：

```text
开发 → 开发管理 → 开发设置
```

找到 AppID 和 AppSecret。

注意：

- AppSecret 不要写进小程序前端
- AppSecret 只放在服务器 `server/.env`
- AppSecret 如果泄露，请在平台上重置

### 10.2 修改小程序后端地址

在本地 Windows 打开：

```text
D:\project\notes\notes\common\config.js
```

改成：

```js
export const baseURL = 'https://api.example.com'
```

同时确认微信小程序 AppID 正确：

```text
D:\project\notes\notes\manifest.json
```

找到 `mp-weixin` 下的：

```json
"appid": "你的小程序AppID"
```

它应该和微信公众平台里的 AppID 一致，也要和服务器 `.env` 里的 `WECHAT_APPID` 一致。

### 10.3 用 HBuilderX 发行微信小程序

1. 用 HBuilderX 打开 `D:\project\notes\notes`
2. 选择“发行” → “小程序-微信”
3. 填写版本号和备注
4. 编译完成后会生成：

```text
D:\project\notes\notes\unpackage\dist\build\mp-weixin
```

### 10.4 配置微信服务器域名

在微信公众平台：

```text
开发 → 开发管理 → 开发设置 → 服务器域名
```

配置：

```text
request 合法域名：https://api.example.com
uploadFile 合法域名：https://api.example.com
downloadFile 合法域名：https://api.example.com
```

注意：

- 必须带 `https://`
- 不要带路径
- 不要带端口
- 域名必须已经备案并通过 HTTPS 验证
- 修改次数有限，确认后再保存

### 10.5 在微信开发者工具中测试

用微信开发者工具打开：

```text
D:\project\notes\notes\unpackage\dist\build\mp-weixin
```

检查：

1. 游客可以浏览菜谱
2. 点击登录，微信一键登录成功
3. 登录后可以新增待办、收藏菜谱
4. 菜谱图片可以正常显示
5. 后台新增的菜谱在小程序中能看到

如果登录失败：

- 检查服务器 `.env` 里的 AppID/AppSecret
- 检查 `https://api.example.com/api/health`
- 检查微信后台 request 合法域名
- 查看 `pm2 logs xiaozhang-notes-server`

### 10.6 上传代码并提交审核

在微信开发者工具中：

1. 点击“上传”
2. 填写版本号和备注
3. 登录微信公众平台
4. 进入“管理 → 版本管理”
5. 找到开发版本，提交审核
6. 审核通过后点击发布

---

## 11. 上线后检查

### 11.1 基础检查

- [ ] `https://api.example.com/api/health` 正常
- [ ] `https://admin.example.com` 能打开并登录
- [ ] 微信小程序能正常登录
- [ ] 待办增删改正常
- [ ] 菜谱列表、详情、图片正常
- [ ] 收藏功能正常
- [ ] 后台数据概览有真实数据
- [ ] 图片上传正常

### 11.2 数据说明

- 系统不会预置埋点数据
- 后台统计在初始阶段为空是正常的
- 真实用户使用后才会出现活跃数据
- 示例菜谱如果不想保留，可以在后台上删除

### 11.3 常用命令

```bash
# 查看后端状态
pm2 status

# 查看后端日志
pm2 logs xiaozhang-notes-server

# 重启后端
pm2 restart xiaozhang-notes-server

# 查看 Nginx 状态
systemctl status nginx

# 检查 Nginx 配置
nginx -t

# 重载 Nginx
systemctl reload nginx
```

---

## 12. 以后如何更新

### 12.1 更新后端

把新的 `server` 源码上传覆盖服务器文件，然后执行：

```bash
cd /var/www/xiaozhang-notes/server
npm ci --omit=dev
pm2 restart xiaozhang-notes-server
pm2 save
```

如果数据库结构有变化，再执行：

```bash
npm run init-db
```

### 12.2 更新后台

后台不要再到服务器上构建。流程是：

1. 在 Windows 本地执行：

```powershell
cd D:\project\notes\admin
npm run build
```

2. 用 FinalShell 删除 `/var/www/xiaozhang-admin` 里的旧文件
3. 把本地 `D:\project\notes\admin\dist` 里的内容重新上传到 `/var/www/xiaozhang-admin`
4. 浏览器刷新即可

如果你已经把 `admin/dist` 上传到了服务器的 `/var/www/xiaozhang-notes/admin/dist`，也可以执行部署脚本：

```bash
cd /var/www/xiaozhang-notes
./deploy/deploy.sh
```

`deploy.sh` 默认不会在服务器构建后台，只会复制 `admin/dist`（存在时）；如果不存在会跳过后台复制。

如果服务器内存有 4G 以上，想临时在服务器构建，可以执行：

```bash
cd /var/www/xiaozhang-notes
BUILD_ADMIN_ON_SERVER=true ./deploy/deploy.sh
```

### 12.3 更新微信小程序

1. 本地修改代码
2. HBuilderX 重新发行微信小程序
3. 微信开发者工具重新上传
4. 微信公众平台重新提交审核
5. 审核通过后发布

---

## 13. 常见问题

### 13.1 打开网站显示 502

原因：Node 后端没有运行。

```bash
pm2 status
pm2 logs xiaozhang-notes-server
pm2 restart xiaozhang-notes-server
```

### 13.2 后台刷新页面 404

检查 Nginx 后台配置是否有：

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

修改后执行：

```bash
nginx -t
systemctl reload nginx
```

### 13.3 小程序提示 request 合法域名错误

检查微信公众平台服务器域名：

- 是否填写 `https://api.example.com`
- 是否备案
- 是否 HTTPS 可访问
- 是否带了路径或端口

### 13.4 小程序登录失败

检查：

- `server/.env` 的 `WECHAT_APPID`、`WECHAT_SECRET`
- AppSecret 是否重置过
- 后端日志
- 服务器时间是否正常

### 13.5 后台登录失败

- 首次部署检查 `.env` 的 `ADMIN_PASSWORD`
- 数据库已初始化后改 `.env` 无效，用 `npm run set-admin-password` 修改
- 检查后台 Nginx 的 `/api/` 代理

### 13.6 图片上传失败

- 检查 `server/uploads` 目录是否存在且可写
- 检查 Nginx `client_max_body_size 10m`
- 检查微信 uploadFile 合法域名
- 检查 `PUBLIC_BASE_URL` 是否是 HTTPS 域名

### 13.7 数据库连接失败

```bash
mysql -u notes_app -p xiaozhang_notes -e "SELECT 1;"
```

检查 `.env` 里的 `DB_USER`、`DB_PASSWORD`、`DB_HOST`、`DB_NAME`。

### 13.8 服务器重启后网站打不开

```bash
pm2 status
pm2 save
pm2 startup
```

确保 PM2 和 Nginx 都设置了开机自启。

### 13.9 `node -v` 显示 v12 怎么办

Node.js 12 太旧，本项目需要 Node.js 18 以上，推荐 Node.js 20。后台的 Vite 构建也要求新版本 Node。

先确认当前版本和安装位置：

```bash
node -v
npm -v
which -a node
```

#### Ubuntu 服务器升级到 Node.js 20

```bash
sudo apt update
sudo apt install -y curl

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

检查：

```bash
node -v
npm -v
```

应该显示：

```text
v20.x.x
10.x.x
```

如果仍然是 v12，先移除旧版本再重装：

```bash
sudo apt remove -y nodejs npm
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

然后关闭 SSH 窗口，重新登录，执行：

```bash
hash -r
node -v
```

如果 `which -a node` 显示多个路径，说明机器上装了多份 Node，需要把旧的卸载掉或调整 PATH。

如果使用的是 nvm：

```bash
nvm install 20
nvm use 20
nvm alias default 20
node -v
```

#### Windows 本地升级

如果你说的是本地 Windows：

1. 打开 Windows 设置 → 应用，卸载旧版 Node.js
2. 到 Node.js 官网下载 Windows 20 LTS 安装包
3. 安装后重新打开 PowerShell
4. 执行：

```powershell
node -v
npm -v
```

#### 升级后重新安装依赖

Node 版本变化后，旧的 `node_modules` 可能不兼容，重新安装：

```bash
cd /var/www/xiaozhang-notes/server
npm ci --omit=dev

cd /var/www/xiaozhang-notes/admin
npm ci
```

然后再重启后端并重新构建后台。

### 13.10 PM2 报 File ecosystem.config.js not found

先确认你当前在哪个目录：

```bash
pwd
ls -la
```

PM2 必须在 `server` 目录里执行：

```bash
cd /var/www/xiaozhang-notes/server
ls -la ecosystem.config.js
pm2 start ecosystem.config.js
```

也可以直接使用绝对路径：

```bash
pm2 start /var/www/xiaozhang-notes/server/ecosystem.config.js
```

如果 `ls` 看不到 `ecosystem.config.js`，说明文件没有上传上去。把本地：

```text
D:\project\notes\server\ecosystem.config.js
```

上传到服务器：

```text
/var/www/xiaozhang-notes/server/
```

或者直接在服务器上创建：

```bash
cd /var/www/xiaozhang-notes/server

cat > ecosystem.config.js <<'EOF'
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
EOF
```

然后重新启动：

```bash
pm2 start ecosystem.config.js
pm2 status
curl http://127.0.0.1:3000/api/health
```

临时备用方案：如果暂时不想用配置文件，也可以直接启动：

```bash
cd /var/www/xiaozhang-notes/server
pm2 start src/app.js --name xiaozhang-notes-server
```

但推荐还是使用 `ecosystem.config.js`，因为日志和进程参数更完整。

### 13.11 `pm2 status` 显示 errored

`errored` 表示进程启动后崩溃了，不是命令本身出错。先看日志：

```bash
pm2 describe xiaozhang-notes-server
pm2 logs xiaozhang-notes-server --lines 100 --nostream
```

也可以直接看日志文件：

```bash
cd /var/www/xiaozhang-notes/server
cat logs/error.log
```

最有效的排查方式是手动启动一次，让错误直接打印在屏幕上：

```bash
cd /var/www/xiaozhang-notes/server
node src/app.js
```

常见原因：

**1. Node 版本太旧**

```bash
node -v
```

必须是 v18 以上，推荐 v20。

**2. 启动目录不对**

如果日志里出现：

```text
Cannot find module '/root/src/app.js'
```

说明 PM2 在错误目录启动了。先进入正确目录：

```bash
cd /var/www/xiaozhang-notes/server
pm2 delete xiaozhang-notes-server
pm2 start ecosystem.config.js
```

**3. 依赖没装**

日志里出现 `Cannot find module 'express'` 等：

```bash
cd /var/www/xiaozhang-notes/server
npm ci --omit=dev
pm2 restart xiaozhang-notes-server
```

**4. 端口被占用**

日志里出现：

```text
EADDRINUSE: address already in use 0.0.0.0:3000
```

说明已经有一个进程占用了 3000 端口，PM2 再启动就会失败。

先找出占用 3000 的进程：

```bash
sudo ss -lntp | grep ':3000'
```

输出示例：

```text
LISTEN 0 511 0.0.0.0:3000 0.0.0.0:* users:(("node",pid=1234,fd=21))
```

其中 `pid=1234` 就是占用端口的进程。

先看这个进程是什么：

```bash
ps -fp 1234
```

如果它是之前手动执行 `node src/app.js` 留下的测试进程，结束它：

```bash
sudo kill 1234
```

如果还是占着，可以强制结束：

```bash
sudo kill -9 1234
```

如果 `pm2 list` 里有两个相同项目的进程，先删除多余的：

```bash
pm2 list
pm2 delete 进程ID或名称
```

确认 3000 已经没有进程占用：

```bash
sudo ss -lntp | grep ':3000'
```

没有输出就说明端口空了。

然后重新启动：

```bash
cd /var/www/xiaozhang-notes/server
pm2 delete xiaozhang-notes-server
pm2 start ecosystem.config.js
pm2 status
curl http://127.0.0.1:3000/api/health
```

如果实在找不到占用进程，可以用：

```bash
sudo fuser -k 3000/tcp
```

但这会强制结束所有使用 3000 端口的进程，执行前先确认没有其他业务在用 3000。

**5. 数据库连接失败**

日志里出现 `Access denied`、`ECONNREFUSED`、`Unknown database`：

```bash
systemctl status mysql
mysql -u notes_app -p xiaozhang_notes -e "SELECT 1;"
```

检查 `server/.env` 里的 `DB_USER`、`DB_PASSWORD`、`DB_NAME`。

**6. `.env` 不存在或配置错误**

```bash
cd /var/www/xiaozhang-notes/server
ls -la .env
```

如果不存在：

```bash
cp .env.production.example .env
nano .env
```

**7. 日志目录没有权限**

确保目录存在：

```bash
cd /var/www/xiaozhang-notes/server
mkdir -p logs uploads
```

处理完后重新启动：

```bash
pm2 delete xiaozhang-notes-server
pm2 start ecosystem.config.js --update-env
pm2 save
pm2 status
```

如果还是 errored，把下面几条命令的输出发出来：

```bash
node -v
pm2 status
pm2 logs xiaozhang-notes-server --lines 100 --nostream
```

### 13.12 Nginx 报 cannot load certificate

报错示例：

```text
nginx: [emerg] cannot load certificate "/etc/letsencrypt/live/admin.corezhang.com/fullchain.pem":
BIO_new_file() failed ... No such file or directory
```

意思是 Nginx 配置里写了证书路径，但服务器上这个证书文件不存在。

先看服务器上实际有哪些证书：

```bash
sudo certbot certificates
sudo ls -la /etc/letsencrypt/live/
```

常见情况：

**1. 只申请了主域名证书，没有申请 `admin` 子域名证书**

检查 DNS 是否解析正确：

```bash
nslookup admin.corezhang.com
```

返回的应该是你的服务器公网 IP。

停止 Nginx（释放 80 端口）：

```bash
sudo systemctl stop nginx
```

申请后台域名证书：

```bash
sudo certbot certonly --standalone -d admin.corezhang.com
```

成功后检查：

```bash
sudo ls -la /etc/letsencrypt/live/admin.corezhang.com/
```

然后测试并启动 Nginx：

```bash
sudo nginx -t
sudo systemctl start nginx
```

**2. 证书名称或路径不一致**

如果 `certbot certificates` 显示证书路径是：

```text
/etc/letsencrypt/live/corezhang.com/fullchain.pem
```

那就要把 Nginx 配置改成实际路径，例如：

```nginx
ssl_certificate     /etc/letsencrypt/live/corezhang.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/corezhang.com/privkey.pem;
```

**3. DNS 还没生效、80 端口没开放、Cloudflare 代理开启**

- `nslookup` 必须返回服务器 IP
- 安全组必须放行 80 端口
- 如果用了 Cloudflare，先把代理状态改成“仅 DNS / 灰云”，否则 standalone 证书验证可能失败

**4. 想用一个证书同时覆盖多个域名**

```bash
sudo systemctl stop nginx
sudo certbot certonly --standalone \
  -d corezhang.com \
  -d api.corezhang.com \
  -d admin.corezhang.com
```

证书目录会以第一个域名为准，例如：

```text
/etc/letsencrypt/live/corezhang.com/
```

然后把两个 Nginx 配置的证书路径都改成这个实际目录。

修好证书路径后：

```bash
sudo nginx -t
sudo systemctl restart nginx
```

---

## 14. 安全下线检查

上线前一定要做：

- [ ] 重置曾泄露的 AppSecret
- [ ] 修改后台默认密码
- [ ] 修改数据库密码
- [ ] 重新生成 `JWT_SECRET`
- [ ] `ENABLE_DEMO_LOGIN=false`
- [ ] MySQL 3306 不对公网开放
- [ ] Node 3000 不对公网开放
- [ ] 定期备份数据库
- [ ] 定期备份 `server/uploads`
- [ ] 建议把图片迁移到对象存储
- [ ] 不要把 `.env` 上传到代码仓库

备份数据库示例：

```bash
mysqldump -u notes_app -p xiaozhang_notes > /root/xiaozhang_notes_$(date +%F).sql
```

---

## 15. 最适合小白的上线顺序

最后再帮你总结一遍顺序：

1. 买服务器，装 Ubuntu
2. 买域名，实名认证，备案
3. DNS 添加 `api` 和 `admin` 两条 A 记录
4. SSH 登录服务器
5. 安装 Node、MySQL、Nginx、PM2、Certbot
6. 创建数据库和数据库账号
7. 上传 `server`、`admin`、`deploy`
8. 配置 `server/.env`
9. `npm ci --omit=dev`、`npm run init-db`
10. PM2 启动后端
11. 申请 HTTPS 证书
12. 配置 Nginx 并启动
13. Windows 本地构建后台，把 `dist` 内容上传到 `/var/www/xiaozhang-admin`
14. 打开后台，修改管理员密码
15. 微信公众平台配置服务器域名
16. 本地修改 `common/config.js` 为正式 API 域名
17. HBuilderX 发行微信小程序
18. 微信开发者工具上传代码
19. 微信公众平台提交审核
20. 审核通过后发布

照着顺序做，遇到报错就先看第 13 节“常见问题”，再查看：

```bash
pm2 logs xiaozhang-notes-server
```

和 Nginx 日志：

```bash
tail -f /var/log/nginx/error.log
```
