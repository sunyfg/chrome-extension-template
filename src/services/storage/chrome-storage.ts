import { browser } from 'wxt/browser';

export type StorageAreaName = 'local' | 'sync' | 'session';

export interface ChromeStorageOptions {
  /** 存储区域，默认 local */
  area?: StorageAreaName;
  /** key 前缀，用于隔离不同模块的数据 */
  prefix?: string;
}

/**
 * Chrome Storage 封装，支持 local / sync / session 三种存储区域。
 * 数据需为 JSON 可序列化类型，key 会自动拼接 prefix。
 */
export class ChromeStorage {
  private readonly area: StorageAreaName;
  private readonly prefix: string;

  constructor(options: ChromeStorageOptions = {}) {
    this.area = options.area ?? 'local';
    this.prefix = options.prefix ?? '';
  }

  private get storageArea() {
    return browser.storage[this.area];
  }

  private fullKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get<T>(key: string): Promise<T | undefined>;
  async get<T>(key: string, defaultValue: T): Promise<T>;
  async get<T>(key: string, defaultValue?: T): Promise<T | undefined> {
    const fullKey = this.fullKey(key);
    const result = await this.storageArea.get(fullKey);
    const value = result[fullKey] as T | undefined;
    return value === undefined ? defaultValue : value;
  }

  async getMany(keys: string[]): Promise<Record<string, unknown>> {
    if (keys.length === 0) return {};

    const fullKeys = keys.map((key) => this.fullKey(key));
    const result = await this.storageArea.get(fullKeys);
    const values: Record<string, unknown> = {};
    for (const key of keys) {
      values[key] = result[this.fullKey(key)];
    }
    return values;
  }

  async set<T>(key: string, value: T): Promise<void> {
    await this.storageArea.set({ [this.fullKey(key)]: value });
  }

  async setMany(entries: Record<string, unknown>): Promise<void> {
    const items: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entries)) {
      items[this.fullKey(key)] = value;
    }
    await this.storageArea.set(items);
  }

  async has(key: string): Promise<boolean> {
    const result = await this.storageArea.get(this.fullKey(key));
    return this.fullKey(key) in result;
  }

  async remove(key: string): Promise<void> {
    await this.storageArea.remove(this.fullKey(key));
  }

  async removeMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.storageArea.remove(keys.map((key) => this.fullKey(key)));
  }

  /** 返回当前实例命名空间下的所有 key（不含 prefix） */
  async keys(): Promise<string[]> {
    const result = await this.storageArea.get(null);
    return Object.keys(result)
      .filter((key) => key.startsWith(this.prefix))
      .map((key) => key.slice(this.prefix.length));
  }

  /** 清空当前实例命名空间下的所有数据 */
  async clear(): Promise<void> {
    const keys = await this.keys();
    if (keys.length === 0) return;
    await this.removeMany(keys);
  }
}

export const localStore = new ChromeStorage({ area: 'local' });
export const syncStore = new ChromeStorage({ area: 'sync' });
export const sessionStore = new ChromeStorage({ area: 'session' });
