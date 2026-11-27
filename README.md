# kettu-xcode-dark-theme

为 **Kettu**（`kettu.sh`）打造的 **`Xcode-Dark`** 双模式主题，灵感与配色源自 IntelliJ IDEA 经典插件 [antelle/intellij-xcode-dark-theme](https://github.com/antelle/intellij-xcode-dark-theme)，并配套 Apple Xcode Light 浅色变体。

## 特点

- **全量 Token 覆盖**：完整定义 Kettu 官方全部 113 个颜色 Token（Light & Dark），无缺口回退。
- **原味 Xcode 语法高亮**：深色采用 `#292a30` 灰蓝底搭配粉红关键字、珊瑚红字符串、海蓝函数、亮青类型与暖沙数字；浅色还原经典 Apple Xcode Light。
- **WCAG 对比度全通过**：内置零依赖校验脚本，复刻 Kettu 源码三层底色最差值算法，确保 `Settings › Appearance` 零低对比度告警。

## 安装与使用

### 方式一：直接导入主题 JSON 文件（推荐）

直接下载主题文件 [`themes/xcode-dark.json`](./themes/xcode-dark.json)（[Raw 直链](https://raw.githubusercontent.com/jiangdengke/kettu-xcode-dark-theme/main/themes/xcode-dark.json)）：

```bash
curl -fsSL https://raw.githubusercontent.com/jiangdengke/kettu-xcode-dark-theme/main/themes/xcode-dark.json -o xcode-dark.json
```

然后在 Kettu 打开 **Settings › Appearance（设置 › 外观） › More themes › From a file**，选择下载的 `xcode-dark.json` 即可生效。

### 方式二：克隆仓库校验并本地安装

适合需要自定义配色或重新校验 WCAG 对比度的场景：

```bash
# 校验主题格式与 WCAG 对比度
npm run validate

# 校验并安装到本机 Kettu 主题目录
npm run install:local
```

安装完成后，在 Kettu 打开 **Settings › Appearance（设置 › 外观）** 选择 **Xcode-Dark** 即可生效。

## 目录结构

- [`themes/xcode-dark.json`](./themes/xcode-dark.json) — Kettu 主题文件（`kettuTheme: 1`）
- [`scripts/validate.mjs`](./scripts/validate.mjs) — Schema、113 Token 白名单与 WCAG 对比度校验脚本
- [`scripts/install.mjs`](./scripts/install.mjs) — 校验并一键安装到本机 Kettu 主题目录

## License

[MIT](./LICENSE)
