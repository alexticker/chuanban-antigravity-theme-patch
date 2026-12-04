# Antigravity 实时上下文信息精简分支 (`feat/metrics-only`)

基于 `chuanban-antigravity-theme-patch` 上游 `v6.3.0` 裁剪的精简版本（适配 Antigravity `2.38.0+`），**仅保留输入框底栏实时上下文信息显示与悬浮详情卡（`metrics`）**，不修改 Antigravity 原生主题、配色、字体、界面语言、右键菜单或设置弹窗，且**无需安装任何第三方字体或插件**。

## 保留功能

- **实时上下文与会话遥测胶囊（`metrics`，需 Node.js `>= 22.13.0`）**
  - 基于原生 `node:sqlite` 只读增量解析本地会话数据库（兼容 Windows WSL2 远程工作区；Remote SSH 无本地库时自动静默隐藏）。
  - 嵌入输入框底栏，默认采用 `compact` 上下文圆环 + 精简悬停详情卡（支持 `260ms` 悬浮意图防误触、动态宽度折行、新建会话/输入框重建即时自愈挂载），亦可在 `user/config.json` 中将 `"metricsMode"` 设为 `"full"` 切换为完整文本模式。
  - 支持多路平铺分屏、`/btw` 支线提问、浮动输入框与子 Agent 独立计量及后代子会话 Token 聚合。
  - 悬停展示生成速度（`tok/s`）、首字耗时（`TTFT`）、本轮净增与缓存命中率、思考链/正文输出比例、真实上下文窗口水位及全会话平均缓存率；支持在 `user/config.json` 中通过 `"metricsLocale": "zh-CN" | "en"` 切换详情卡文案语言。
  - **与 Antigravity 原生风格一致**：胶囊与悬浮详情卡全面复用 Antigravity 原生语义 CSS 变量（`--font-sans`、`--foreground`、`--muted-foreground`、`--popover`、`--card`、`--border`、`--primary`、`--success`、`--warning`、`--error`），自动跟随原生浅色、深色及任意内置/自定义主题。

## 已移除的模块

- 全部自定义主题预设、壁纸、配色桥接与官方主题插件（`morandi` / `absolutely` / `meadow` / `forest-night` / `onyx` / `claude-warm` 等）
- 全部自定义字体替换（`Anthropic Serif` / `Anthropic Mono` / 更纱黑体 / `Google Sans Flex` 覆盖）与字体下载/校验逻辑
- 全界面汉化（`i18n`）与原生右键菜单跨隔离世界汉化钩子
- Token 统计独立 Sidecar 插件与弹窗面板（`tokenAnalytics`）
- 仿 Claude 右键菜单、外部浏览器/IDE 桥接与 Amark 联动桥接
- 设置弹窗开关注入、体验修复钩子（`deadlockHealer`、`coldBootHealer`、`zoomShortcuts`）与上游远程更新检查

> 保留底层必需的 CDP 守护进程（`core/daemon.mjs`）、事件驱动目标发现（`BrowserWatcher`）、`2.33.0+` 单图标 CDP 接力与保活（`cdpAutoRelaunch`）、`user/` 2.5s 热重载、`scripts/build.mjs` 构建脚本与 `install.mjs` 生命周期 CLI。

## 快速使用

```bash
# 1. 环境检查（无需安装任何字体）
node install.mjs doctor

# 2. 安装/升级（自动保留已有 user/ 配置）
node install.mjs install

# 3. 若客户端尚未挂载调试端口，在空闲时执行（或手动重开一次 Antigravity）
node install.mjs relaunch

# 4. 实机验收
node install.mjs verify

# 5. 无损卸载还原
node install.mjs uninstall
```

## 本地构建

修改 `src/styles/` 或 `src/runtime/` 后重新编译 `core/theme.css`、`core/runtime.js` 并刷新 `core/manifest.json`：

```bash
node scripts/build.mjs
node install.mjs build-manifest
```

## 个人配置 (`user/config.json`)

```json
{
  "enabled": true,
  "channel": "auto",
  "metricsMode": "compact",
  "metricsLocale": "zh-CN",
  "contextLimit": 256000,
  "modules": {
    "metrics": true,
    "cdpAutoRelaunch": true,
    "customCss": true,
    "customJs": true
  }
}
```
