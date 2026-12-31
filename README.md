# 词匣 WordBox

[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg)](https://nodejs.org/)
[![Android APK](https://img.shields.io/badge/Android-Capacitor%207-3ddc84.svg)](capacitor.config.json)

一款轻量、离线优先、支持 **安卓原生 APK + 电脑桌面 PWA** 跨端云同步的开源英语记单词应用。

- **零外部运行时依赖**：服务端基于原生 Node.js（`>= 18`），无需安装数据库即可本地运行。
- **双引擎查词与真人发音**：内置 215+ 高频词离线词典，联网自动获取完整多词性释义、美/英音标、词形变化与双语例句，支持真人美音（US）与英音（UK）MP3 朗读。
- **单词本与选义复习**：支持多词本分组、展开完整释义、一键补全释义、四选一选义练习、错词攻克与间隔记忆追踪。
- **24 小时跨端云同步**：采用离线优先 + 双向时间戳合并（LWW + 删除墓碑），支持 **Supabase 免费云端（Header 级 RLS 隔离）**、**Cloudflare Workers + KV** 与 **自建 Node 服务**，一键复制配置码配对手机与电脑。

---

## 功能一览

| 模块 | 核心特性 |
| --- | --- |
| **查词翻译** | 实时输入联想；内置 215+ 离线高频词典；联网查询有道完整词典（无截断多词性释义、词形变化、双语例句）+ Free Dictionary + MyMemory 兜底；支持美音 / 英音真人 MP3 朗读 |
| **单词本管理** | 一键收藏与多词本分组；按状态（新词 / 学习中 / 已掌握）筛选；长释义卡片支持点击「展开完整释义 / 收起」；编辑释义与助记笔记；一键导入 12 个示例词；JSON 备份导入导出 |
| **选义复习** | 根据英文单词四选一选择正确汉语意思；智能复习 / 错词攻克 / 新词首练 / 全部随机四种模式；不足 4 词自动补充词典干扰项；答题即时反馈与例句解析；复习报告与「只复习本次错词」；桌面快捷键 `1-4`、`Enter`、`R` |
| **全天候跨端同步** | 手机与电脑各自离线增删改查、背词，联网后自动双向合并；支持 Supabase（推荐免费）、Cloudflare Workers、自建服务器；`WB1:...` 配置码一键配对设备 |

---

## 快速开始

### 1. 电脑端运行（Web / 桌面独立 PWA）

需要 **Node.js 18+**（运行 Web 服务无需 `npm install`）：

```bash
git clone https://github.com/wy202877-maker/wordbox.git
cd wordbox
npm start
```

启动后浏览器访问：`http://127.0.0.1:3000`

- **安装为桌面 App**：使用 Chrome 或 Edge 打开后，点击地址栏右侧的「安装 词匣 WordBox」图标，即可以独立桌面窗口运行（支持离线打开）。
- **自定义端口 / 访问密钥**：
  ```bash
  PORT=8080 SYNC_TOKEN=your-secret npm start
  ```

### 2. 安卓手机端安装（编译 `.apk`）

#### 方式 A：通过 GitHub Actions 云端自动打包（无需本地安装 Android Studio）
1. Fork 或推送本仓库到你的 GitHub 账号。
2. 打开仓库顶部的 **Actions → CI & Android APK Build**，等待构建完成。
3. 在构建详情页底部的 **Artifacts** 中下载 `WordBox-android-apk` 解压得到 `.apk` 并安装到手机。

#### 方式 B：在 Linux / macOS 本机直接编译 `.apk`
1. 安装 npm 依赖（Capacitor CLI）：
   ```bash
   npm install
   ```
2. 如本机尚未安装 JDK 21 与 Android SDK 35，Linux x64 可一键安装便携版编译环境到 `~/Android`：
   ```bash
   bash scripts/setup-android-sdk.sh
   ```
3. 编译生成可安装的 `dist/WordBox-android.apk`：
   ```bash
   npm run android:build
   ```
4. 将 `dist/WordBox-android.apk` 传到安卓手机点击安装即可。

> **可选：打包前预置个人默认云同步配置**  
> 如果希望自己编译出的 APK 打开即连上自己的云端，可复制模板文件并填写：
> ```bash
> cp public/sync-defaults.example.js public/sync-defaults.local.js
> ```
> `public/sync-defaults.local.js` 已写入 `.gitignore`，不会被提交到 Git 仓库，确保个人隐私安全。

---

## 配置安卓 ↔ 电脑 24 小时云同步

点击应用右上角 **「云同步」** 即可配置以下任意一种免费云端方案：

### 方案 1：Supabase 免费版（推荐，1 分钟配置）

1. 注册并登录 [Supabase](https://supabase.com)，新建一个免费项目（建议选新加坡 `ap-southeast-1` 或东京 `ap-northeast-1`）。
2. 打开左侧 **SQL Editor → New Query**，粘贴并运行 [supabase/schema.sql](supabase/schema.sql)（该脚本会创建 `public.wordbox_sync` 表并开启基于 `x-wordbox-space-id` 请求头的 **RLS 行级安全隔离**，不知道你的空间口令无法读取任何数据）。
3. 在 **Project Settings → API** 复制 `Project URL` 与 `Publishable Key`（或 `anon public` Key）。
4. 在电脑端 WordBox 点击右上角 **「云同步」**，填入：
   - **同步空间口令**：自定义 6 位以上高强度口令（如 `my-vocab-9x2k7p`）
   - **Supabase Project URL** 与 **Key**
   - 点击 **「保存并同步」**。
5. 点击弹窗中的 **「复制当前配置码」**，把 `WB1:...` 配置码发到手机，在安卓 App 的「云同步」中粘贴并点击 **「导入配对」**，即可实现全天候自动互通！

> 电脑端运行时会自动通过本地同源代理 `/api/supabase-sync` 访问 Supabase，避免桌面浏览器代理或跨域策略导致的同步失败；安卓 APK 直接通过原生 HTTP 连接 Supabase。

### 方案 2：Cloudflare Workers + KV（永久免费额度）

1. 安装 Wrangler 并登录：`npx wrangler login`
2. 创建 KV 命名空间：
   ```bash
   npx wrangler kv namespace create WORDBOX_KV
   ```
3. 将返回的 `id` 填入 [cloud/wrangler.toml](cloud/wrangler.toml)。
4. 部署 Worker：
   ```bash
   npx wrangler deploy --config cloud/wrangler.toml
   ```
5. 在应用的 **「云同步 → Cloudflare / 自建服务器」** 填入 Worker 地址与空间口令即可。

### 方案 3：自建云服务（Render / Railway / 个人 VPS）

直接将本项目部署到支持 Node.js 的云平台并运行 `node server.js`（可通过环境变量 `SYNC_TOKEN` 开启鉴权），既可直接作为在线网页版使用，也内置了 `POST /api/sync` 跨端同步接口供安卓 APK 连接。

---

## 目录结构

```text
.
├── server.js                      # 零依赖 Node.js HTTP 服务（查词/TTS发音/云同步代理/静态托管）
├── package.json                   # 项目脚本与 Capacitor 依赖
├── capacitor.config.json          # Capacitor Android 打包配置
├── public/                        # 前端应用（Web PWA 与 Android APK 共用）
│   ├── index.html                 # 主页面与弹窗结构
│   ├── styles.css                 # 响应式样式（桌面端顶部导航 + 移动端底部导航）
│   ├── app.js                     # 查词、单词本、选义复习、美/英音朗读逻辑
│   ├── storage.js                 # 离线优先词库引擎、题库生成与跨端双向合并算法
│   ├── sync.js                    # Supabase / Cloudflare / 自建服务云同步客户端
│   ├── builtin-dict.js            # 215+ 高频词内置离线词典（Node 与浏览器共用）
│   ├── sync-defaults.example.js   # 本地预置同步配置模板
│   ├── manifest.webmanifest       # PWA 安装清单
│   ├── sw.js                      # Service Worker 离线壳缓存
│   └── icon.svg                   # 应用图标
├── lib/
│   ├── dictionary.js              # 服务端词典查询与缓存模块
│   └── store.js                   # 服务端本地 JSON 存储模块
├── supabase/
│   └── schema.sql                 # Supabase 建表与 Header 级 RLS 安全策略 SQL
├── cloud/
│   ├── cloudflare-worker.js       # Cloudflare Workers + KV 同步后端
│   └── wrangler.toml              # Wrangler 部署配置
├── android/                       # Capacitor Android 原生工程
├── scripts/
│   ├── setup-android-sdk.sh       # Linux x64 便携版 JDK 21 + Android SDK 35 安装脚本
│   └── build-apk.sh               # 一键同步资源并编译 Android APK
├── .github/workflows/
│   └── ci-and-apk.yml             # GitHub Actions 自动化测试与 APK 构建工作流
└── test/
    └── app.test.js                # Node 原生自动化测试套件
```

---

## 开发与测试

运行全部自动化测试（涵盖词典解析、离线双向合并冲突解决、多设备同步接口、单词本增删改查、测验出题与掌握度演进）：

```bash
npm test
```

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎自由使用、修改与二次分发。
