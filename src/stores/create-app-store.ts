import { create, type Mutate, type StateCreator, type StoreApi, type UseBoundStore } from 'zustand';
import {
  createJSONStorage,
  devtools,
  persist,
  type PersistOptions,
  type StateStorage,
} from 'zustand/middleware';

import { chromeLocalStorage } from './chrome-storage-adapter';

/** 持久化配置，`storage` 默认使用 Chrome Storage local */
export type PersistConfig<T> = Omit<PersistOptions<T, unknown>, 'name' | 'storage'> & {
  /** 自定义持久化底层存储，可配合 `createChromeStorageAdapter` 指定区域与前缀 */
  storage?: StateStorage;
};

/** `createAppStore` 配置项 */
export interface CreateStoreOptions<T> {
  /** store 名称，同时作为 devtools 面板名称与持久化存储的 key */
  name: string;
  /**
   * 持久化配置：
   * - `false` / 不传：不持久化
   * - `true`：使用默认配置（Chrome Storage local）
   * - 对象：可自定义 `partialize`、`version`、`migrate`、`storage` 等
   */
  persist?: boolean | PersistConfig<T>;
  /** 是否启用 Redux DevTools，默认仅在开发环境启用 */
  devtools?: boolean;
}

type DevtoolsMutator = ['zustand/devtools', never];
type PersistMutator = ['zustand/persist', unknown];

/**
 * 创建带统一中间件的 React store：
 * - 开发环境自动接入 Redux DevTools（可通过 `devtools` 显式开关）
 * - 可选接入 `persist`，默认使用 Chrome Storage local 持久化
 *
 * @example
 * ```ts
 * interface CounterState {
 *   count: number;
 *   increment: () => void;
 * }
 *
 * export const useCounterStore = createAppStore<CounterState>(
 *   (set) => ({
 *     count: 0,
 *     increment: () => set((state) => ({ count: state.count + 1 })),
 *   }),
 *   { name: 'counter', persist: true },
 * );
 * ```
 */
export function createAppStore<T extends object>(
  initializer: StateCreator<T, [], []>,
  options: CreateStoreOptions<T> & { persist: true | PersistConfig<T> },
): UseBoundStore<Mutate<StoreApi<T>, [DevtoolsMutator, PersistMutator]>>;
export function createAppStore<T extends object>(
  initializer: StateCreator<T, [], []>,
  options: CreateStoreOptions<T>,
): UseBoundStore<Mutate<StoreApi<T>, [DevtoolsMutator]>>;
export function createAppStore<T extends object>(
  initializer: StateCreator<T, [], []>,
  options: CreateStoreOptions<T>,
): UseBoundStore<StoreApi<T>> {
  const devtoolsEnabled = options.devtools ?? import.meta.env.DEV;
  const persistEnabled = options.persist !== undefined && options.persist !== false;

  if (persistEnabled) {
    const config = typeof options.persist === 'object' ? options.persist : {};
    const { storage = chromeLocalStorage, ...rest } = config;
    const persistOptions: PersistOptions<T, unknown> = {
      name: options.name,
      storage: createJSONStorage(() => storage),
      ...rest,
    };

    const creator = persist(initializer, persistOptions);
    if (devtoolsEnabled) {
      return create<T>()(devtools(creator, { name: options.name })) as UseBoundStore<StoreApi<T>>;
    }
    return create<T>()(creator) as UseBoundStore<StoreApi<T>>;
  }

  if (devtoolsEnabled) {
    return create<T>()(devtools(initializer, { name: options.name })) as UseBoundStore<StoreApi<T>>;
  }
  return create<T>()(initializer) as UseBoundStore<StoreApi<T>>;
}
