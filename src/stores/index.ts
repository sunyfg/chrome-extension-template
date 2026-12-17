/**
 * Zustand 状态管理封装统一出口：
 * - `createAppStore`：内置 devtools 与可选 Chrome Storage 持久化的 store 工厂
 * - `createChromeStorageAdapter`：将 ChromeStorage 适配为 Zustand persist 存储
 */
export * from './chrome-storage-adapter';
export * from './create-app-store';
