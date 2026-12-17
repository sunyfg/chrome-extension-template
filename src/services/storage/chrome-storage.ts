import { browser } from 'wxt/browser';

/** 支持的 Chrome Storage 存储区域 */
export type StorageAreaName = 'local' | 'sync' | 'session';

/** ChromeStorage 构造选项 */
export interface ChromeStorageOptions {
  /** 存储区域，默认 `local` */
  area?: StorageAreaName;
  /** key 前缀，用于隔离不同模块的数据，例如 `user:` */
  prefix?: string;
}

/**
 * Chrome Storage 封装，支持 `local` / `sync` / `session` 三种存储区域。
 *
 * - 数据需为 JSON 可序列化类型
 * - 所有 key 会自动拼接 `prefix`，对外方法使用不含前缀的原始 key
 *
 * @example
 * ```ts
 * const store = new ChromeStorage({ area: 'local', prefix: 'app:' });
 * await store.set('theme', 'dark');
 * const theme = await store.get<string>('theme', 'light');
 * ```
 */
export class ChromeStorage {
  private readonly area: StorageAreaName;
  private readonly prefix: string;

  /**
   * @param options 存储区域与 key 前缀
   */
  constructor(options: ChromeStorageOptions = {}) {
    this.area = options.area ?? 'local';
    this.prefix = options.prefix ?? '';
  }

  /** 当前实例对应的 `browser.storage` 区域 */
  private get storageArea() {
    return browser.storage[this.area];
  }

  /** 拼接前缀得到实际写入存储的 key */
  private fullKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  /**
   * 读取指定 key 的数据
   * @param key 原始 key（不含前缀）
   * @returns 读取到的数据，不存在时返回 `undefined`
   */
  async get<T>(key: string): Promise<T | undefined>;
  /**
   * 读取指定 key 的数据，不存在时返回默认值
   * @param key 原始 key（不含前缀）
   * @param defaultValue key 不存在时返回的默认值
   */
  async get<T>(key: string, defaultValue: T): Promise<T>;
  async get<T>(key: string, defaultValue?: T): Promise<T | undefined> {
    const fullKey = this.fullKey(key);
    const result = await this.storageArea.get(fullKey);
    const value = result[fullKey] as T | undefined;
    return value === undefined ? defaultValue : value;
  }

  /**
   * 批量读取多个 key
   * @param keys 原始 key 列表（不含前缀）
   * @returns 以原始 key 为键的对象，不存在的 key 对应值为 `undefined`
   */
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

  /**
   * 写入单个 key
   * @param key 原始 key（不含前缀）
   * @param value 要存储的数据，需可 JSON 序列化
   */
  async set<T>(key: string, value: T): Promise<void> {
    await this.storageArea.set({ [this.fullKey(key)]: value });
  }

  /**
   * 批量写入多个 key
   * @param entries 以原始 key 为键的对象
   */
  async setMany(entries: Record<string, unknown>): Promise<void> {
    const items: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entries)) {
      items[this.fullKey(key)] = value;
    }
    await this.storageArea.set(items);
  }

  /**
   * 判断指定 key 是否存在
   * @param key 原始 key（不含前缀）
   */
  async has(key: string): Promise<boolean> {
    const result = await this.storageArea.get(this.fullKey(key));
    return this.fullKey(key) in result;
  }

  /**
   * 删除单个 key
   * @param key 原始 key（不含前缀）
   */
  async remove(key: string): Promise<void> {
    await this.storageArea.remove(this.fullKey(key));
  }

  /**
   * 批量删除多个 key
   * @param keys 原始 key 列表（不含前缀）
   */
  async removeMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.storageArea.remove(keys.map((key) => this.fullKey(key)));
  }

  /**
   * 列出当前实例命名空间下的所有 key
   * @returns 不含前缀的 key 列表
   */
  async keys(): Promise<string[]> {
    const result = await this.storageArea.get(null);
    return Object.keys(result)
      .filter((key) => key.startsWith(this.prefix))
      .map((key) => key.slice(this.prefix.length));
  }

  /**
   * 清空当前实例命名空间下的所有数据。
   * 未设置 `prefix` 时会清空整个存储区域，请谨慎使用。
   */
  async clear(): Promise<void> {
    const keys = await this.keys();
    if (keys.length === 0) return;
    await this.removeMany(keys);
  }
}

/** 默认的 `local` 存储实例（持久化，容量较大） */
export const localStore = new ChromeStorage({ area: 'local' });
/** 默认的 `sync` 存储实例（跨设备同步，有容量与单条大小限制） */
export const syncStore = new ChromeStorage({ area: 'sync' });
/** 默认的 `session` 存储实例（仅当前浏览器会话有效） */
export const sessionStore = new ChromeStorage({ area: 'session' });
