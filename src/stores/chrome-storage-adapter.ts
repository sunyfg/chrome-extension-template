import type { StateStorage } from 'zustand/middleware';

import { ChromeStorage, localStore } from '@/src/services/storage';

/**
 * 将 ChromeStorage 适配为 Zustand persist 可用的 StateStorage。
 *
 * 传入的 ChromeStorage 实例决定持久化区域（local / sync / session）与 key 前缀。
 *
 * @example
 * ```ts
 * const adapter = createChromeStorageAdapter(
 *   new ChromeStorage({ area: 'local', prefix: 'zustand:' }),
 * );
 * ```
 */
export function createChromeStorageAdapter(storage: ChromeStorage): StateStorage {
  return {
    getItem: async (name) => {
      const value = await storage.get<string>(name);
      return value ?? null;
    },
    setItem: async (name, value) => {
      await storage.set(name, value);
    },
    removeItem: async (name) => {
      await storage.remove(name);
    },
  };
}

/** 默认适配器：使用 Chrome Storage local 区域持久化 */
export const chromeLocalStorage = createChromeStorageAdapter(localStore);
