# 状态管理（Zustand）

基于 [Zustand](https://zustand.docs.pmnd.rs/) 封装，统一从 `@/src/stores` 导入，提供：

- `createAppStore`：自动接入 devtools（默认仅开发环境）与可选持久化的 store 工厂
- `createChromeStorageAdapter`：将 Chrome Storage 适配为 Zustand `persist` 的底层存储

## 基础用法

```ts
import { createAppStore } from '@/src/stores';

interface CounterState {
  count: number;
  increment: () => void;
  reset: () => void;
}

const initialState = { count: 0 };

export const useCounterStore = createAppStore<CounterState>(
  (set) => ({
    ...initialState,
    increment: () => set((state) => ({ count: state.count + 1 })),
    reset: () => set(initialState),
  }),
  { name: 'counter' },
);

// 在 React 组件中使用（按需选择状态，避免无关重渲染）
// const count = useCounterStore((state) => state.count);
// const increment = useCounterStore((state) => state.increment);

// 在非 React 环境（如 background / content script）中直接读写
// useCounterStore.getState().increment();
// useCounterStore.setState({ count: 10 });
```

## 持久化

`persist: true` 默认使用 Chrome Storage `local` 区域，store 的 `name` 作为存储 key：

```ts
export const useSettingsStore = createAppStore<SettingsState>(
  (set) => ({
    theme: 'light',
    setTheme: (theme) => set({ theme }),
  }),
  {
    name: 'settings',
    persist: {
      // 只持久化 theme 字段
      partialize: (state) => ({ theme: state.theme }),
      version: 1,
      migrate: (persistedState, version) => {
        // 根据旧版本数据结构做迁移
        return persistedState as { theme: string };
      },
    },
  },
);
```

指定其他存储区域或 key 前缀：

```ts
import { ChromeStorage } from '@/src/services/storage';
import { createAppStore, createChromeStorageAdapter } from '@/src/stores';

export const useSyncSettingsStore = createAppStore<SettingsState>(
  (set) => ({
    theme: 'light',
    setTheme: (theme) => set({ theme }),
  }),
  {
    name: 'settings',
    persist: {
      storage: createChromeStorageAdapter(
        new ChromeStorage({ area: 'sync', prefix: 'zustand:' }),
      ),
    },
  },
);
```

> 持久化是异步恢复的（Chrome Storage 为异步 API）。如需在恢复完成后执行逻辑，可使用返回 store 上的 `persist.onFinishHydration` / `persist.hasHydrated()`，或传入 `onRehydrateStorage`。

## 选项说明

`createAppStore(initializer, options)`：

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | store 名称，用于 devtools 面板与持久化 key |
| `persist` | `boolean \| PersistConfig<T>` | 是否持久化及持久化配置，默认不持久化 |
| `devtools` | `boolean` | 是否启用 Redux DevTools，默认仅开发环境启用 |

`PersistConfig<T>` 继承 Zustand `PersistOptions`（除 `name`、`storage` 外），常用字段：`partialize`、`version`、`migrate`、`merge`、`onRehydrateStorage`、`skipHydration`，并通过 `storage` 自定义底层存储适配器。
