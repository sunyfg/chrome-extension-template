# Chrome 插件开发通用模板

基于 **WXT + React 19 + TypeScript** 的浏览器扩展（Chrome / Firefox）开发模板，用于快速搭建新的 Chrome 插件项目。当前仓库仅为脚手架，不包含具体业务逻辑。

## 技术栈

- [WXT](https://wxt.dev/) — 浏览器扩展框架，根据 `entrypoints/` 自动生成 manifest
- React 19 + TypeScript（`strict` + `noUncheckedIndexedAccess`）
- Tailwind CSS v4 + [shadcn/ui](https://ui.shadcn.com/)（new-york 风格，neutral 主题）
- Axios 请求封装（`src/services/api/request.ts`）
- 数据存储封装（`src/services/storage/`：Chrome Storage + IndexedDB）
- 状态管理封装（`src/stores/`：Zustand + Chrome Storage 持久化）
- pnpm（项目使用 `pnpm-lock.yaml`，请勿使用 npm / yarn）
- 已预装但尚未接入配置：`vitest`、`@playwright/test`、`zod`

## 快速开始

```bash
# 安装依赖（postinstall 会自动执行 wxt prepare 生成 .wxt/）
pnpm install

# 启动开发模式（HMR，自动打开浏览器）
pnpm dev

# 类型检查
pnpm compile
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm install` | 安装依赖，并执行 `wxt prepare` 生成 `.wxt/` |
| `pnpm dev` | Chrome 开发模式，带 HMR 并启动浏览器 |
| `pnpm dev:firefox` | Firefox 开发模式 |
| `pnpm build` | 构建 Chrome 生产包，输出到 `.output/chrome-mv3`（已 gitignore） |
| `pnpm build:firefox` | 构建 Firefox 生产包 |
| `pnpm zip` | 打包 Chrome 扩展 zip |
| `pnpm zip:firefox` | 打包 Firefox 扩展 zip |
| `pnpm compile` | `tsc --noEmit` 类型检查，**唯一的校验脚本** |

> 项目没有 `lint` / `test` 脚本，`pnpm test`、`pnpm lint` 会直接失败。

## 目录结构

```
├── entrypoints/          # 扩展入口，WXT 按文件/目录名推导 manifest
│   ├── background.ts     # background service worker
│   ├── content.ts        # content script
│   └── popup/            # popup 页面（React）
│       ├── index.html
│       ├── main.tsx
│       ├── App.tsx
│       └── style.css     # Tailwind 入口 + shadcn/ui 主题变量
├── src/
│   ├── components/ui/    # shadcn/ui 组件
│   ├── services/api/     # Axios 请求封装
│   ├── services/storage/ # Chrome Storage + IndexedDB 封装（使用说明见同目录 README.md）
│   ├── stores/           # Zustand 状态管理封装（使用说明见同目录 README.md）
│   ├── utils/cn.ts       # className 合并工具
│   └── ...               # components / constants / hooks / types / utils
├── public/               # 原样拷贝，通过绝对路径引用（如 /wxt.svg）
├── assets/               # 通过 import 引入的静态资源
├── components.json       # shadcn/ui 配置
├── wxt.config.ts         # WXT 配置（已接入 @tailwindcss/vite）
└── tsconfig.json         # 继承 .wxt/tsconfig.json
```

## 开发约定

- **入口即配置**：在 `entrypoints/` 下新增文件或目录即可添加扩展功能，没有手写的 `manifest.json`。例如新增 `entrypoints/options/index.html` 即可得到 options 页面。
- **Popup manifest 字段**：通过 `entrypoints/popup/index.html` 中的 meta 标签声明，例如 `<meta name="manifest.type" content="browser_action" />`。
- **静态资源**：`public/` 下的文件原样拷贝，用绝对路径引用（`/wxt.svg`）；`assets/` 下的资源通过 `import` 引入。
- **路径别名**：`@/` 和 `~/` 指向**仓库根目录**，业务代码放在 `src/` 下，因此导入写法为 `@/src/services/api/request`。
- **shadcn/ui**：通过 `components.json` 管理，组件生成在 `src/components/ui`。新增组件：

  ```bash
  pnpm dlx shadcn@latest add card
  ```

  Tailwind 全局样式与主题变量位于 `entrypoints/popup/style.css`，class 合并使用 `@/src/utils/cn`。
- **`.wxt/` 为生成目录**：已 gitignore，不要手动编辑。`tsconfig.json` 继承 `.wxt/tsconfig.json`，新克隆仓库后需先执行 `wxt prepare`（或 `pnpm install`）再做类型检查。
- **自动导入**：`defineBackground`、`defineContentScript`、`browser`、`storage` 以及 React hooks 由 WXT 自动导入，无需手写 import。
- **跨浏览器 API**：统一使用 `browser.*` 而非 `chrome.*`，WXT 会为两种浏览器做兼容。
- **TypeScript**：开启 `strict` 与 `noUncheckedIndexedAccess`，请确保类型安全。

## 注意事项

- `vitest`、`@playwright/test`、`zod` 虽然已安装，但**尚未配置生效**：没有 test / playwright 配置文件。在使用前需要先完成对应配置。
- 构建由 Vite（WXT）完成，`build` 不包含 `tsc`；React / TS 的类型检查需单独运行 `pnpm compile`。
- 首次使用请修改 `package.json` 中的 `name`、`description` 以及 `public/icon/` 下的图标，并更新 `entrypoints/popup/index.html` 中的标题。
