/** 索引定义 */
export interface IndexSchema {
  /** 索引名称 */
  name: string;
  /** 索引字段路径 */
  keyPath: string | string[];
  /** 是否唯一索引，默认 `false` */
  unique?: boolean;
  /** 是否对数组字段的每个元素建立索引，默认 `false` */
  multiEntry?: boolean;
}

/** object store（表）定义 */
export interface ObjectStoreSchema {
  /** store 名称 */
  name: string;
  /** 主键路径；不设置时需在写入时显式传入 key */
  keyPath?: string | string[];
  /** 主键是否自增，默认 `false` */
  autoIncrement?: boolean;
  /** 需要创建的索引列表 */
  indexes?: IndexSchema[];
}

/** IndexedDBStorage 构造选项 */
export interface IndexedDBOptions {
  /** 数据库名称 */
  name: string;
  /** 数据库版本，结构变更时需递增；不传时使用浏览器默认版本 */
  version?: number;
  /** 首次创建或升级时确保存在的表结构 */
  stores: ObjectStoreSchema[];
}

/**
 * IndexedDB 封装，基于原生 API 提供 Promise 化的 CRUD 与事务能力。
 *
 * - 数据库连接惰性创建，首次调用时打开
 * - 新增 store / index 等结构变更时需递增 `version`
 * - 支持自定义 `transaction()` 在多个 store 间执行原子操作
 *
 * @example
 * ```ts
 * const db = new IndexedDBStorage({
 *   name: 'my-extension',
 *   version: 1,
 *   stores: [
 *     { name: 'notes', keyPath: 'id', indexes: [{ name: 'byType', keyPath: 'type' }] },
 *   ],
 * });
 * await db.put('notes', { id: 1, type: 'text', content: 'hello' });
 * const notes = await db.getAllByIndex('notes', 'byType', 'text');
 * ```
 */
export class IndexedDBStorage {
  private readonly name: string;
  private readonly version?: number;
  private readonly stores: ObjectStoreSchema[];
  private dbPromise: Promise<IDBDatabase> | null = null;

  /**
   * @param options 数据库名称、版本与表结构定义
   */
  constructor(options: IndexedDBOptions) {
    this.name = options.name;
    this.version = options.version;
    this.stores = options.stores;
  }

  /**
   * 打开数据库连接（已打开时复用同一连接）
   * @returns 数据库实例
   */
  open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request =
        this.version === undefined
          ? indexedDB.open(this.name)
          : indexedDB.open(this.name, this.version);

      // 首次创建或版本升级时，根据 stores 配置补齐 store 与索引
      request.onupgradeneeded = () => {
        const db = request.result;
        const tx = request.transaction;
        if (!tx) return;

        for (const storeSchema of this.stores) {
          const store = db.objectStoreNames.contains(storeSchema.name)
            ? tx.objectStore(storeSchema.name)
            : db.createObjectStore(storeSchema.name, {
                keyPath: storeSchema.keyPath,
                autoIncrement: storeSchema.autoIncrement,
              });

          for (const index of storeSchema.indexes ?? []) {
            if (!store.indexNames.contains(index.name)) {
              store.createIndex(index.name, index.keyPath, {
                unique: index.unique,
                multiEntry: index.multiEntry,
              });
            }
          }
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        // 其他连接触发版本升级时主动关闭当前连接，避免阻塞升级
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error('打开 IndexedDB 失败'));
      request.onblocked = () => reject(new Error('IndexedDB 升级被其他连接阻塞'));
    }).catch((error: unknown) => {
      this.dbPromise = null;
      throw error;
    });

    return this.dbPromise;
  }

  /** 关闭数据库连接 */
  async close(): Promise<void> {
    if (!this.dbPromise) return;

    const db = await this.dbPromise.catch(() => null);
    db?.close();
    this.dbPromise = null;
  }

  /**
   * 按主键读取单条数据
   * @param storeName store 名称
   * @param key 主键值
   * @returns 对应的数据，不存在时返回 `undefined`
   */
  async get<T = unknown>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
    return this.run<T | undefined>(storeName, 'readonly', (store) => store.get(key));
  }

  /**
   * 读取 store 中的全部数据
   * @param storeName store 名称
   * @param query 可选的 key 或范围过滤
   * @param count 可选的最大返回条数
   */
  async getAll<T = unknown>(
    storeName: string,
    query?: IDBValidKey | IDBKeyRange,
    count?: number,
  ): Promise<T[]> {
    return this.run<T[]>(storeName, 'readonly', (store) => store.getAll(query, count));
  }

  /**
   * 通过索引查询数据
   * @param storeName store 名称
   * @param indexName 索引名称
   * @param query 可选的索引 key 或范围过滤
   * @param count 可选的最大返回条数
   */
  async getAllByIndex<T = unknown>(
    storeName: string,
    indexName: string,
    query?: IDBValidKey | IDBKeyRange,
    count?: number,
  ): Promise<T[]> {
    return this.run<T[]>(storeName, 'readonly', (store) =>
      store.index(indexName).getAll(query, count),
    );
  }

  /**
   * 读取 store 中所有主键
   * @param storeName store 名称
   * @param query 可选的 key 或范围过滤
   * @param count 可选的最大返回条数
   */
  async getAllKeys(
    storeName: string,
    query?: IDBValidKey | IDBKeyRange,
    count?: number,
  ): Promise<IDBValidKey[]> {
    return this.run<IDBValidKey[]>(storeName, 'readonly', (store) =>
      store.getAllKeys(query, count),
    );
  }

  /**
   * 统计记录数量
   * @param storeName store 名称
   * @param query 可选的 key 或范围过滤
   */
  async count(storeName: string, query?: IDBValidKey | IDBKeyRange): Promise<number> {
    return this.run<number>(storeName, 'readonly', (store) => store.count(query));
  }

  /**
   * 新增数据，主键已存在时会报错
   * @param storeName store 名称
   * @param value 要写入的数据
   * @param key 可选的外部主键（store 未设置 keyPath 时使用）
   * @returns 写入后的主键
   */
  async add<T>(storeName: string, value: T, key?: IDBValidKey): Promise<IDBValidKey> {
    return this.run<IDBValidKey>(storeName, 'readwrite', (store) =>
      key === undefined ? store.add(value) : store.add(value, key),
    );
  }

  /**
   * 写入数据，主键已存在时会覆盖
   * @param storeName store 名称
   * @param value 要写入的数据
   * @param key 可选的外部主键（store 未设置 keyPath 时使用）
   * @returns 写入后的主键
   */
  async put<T>(storeName: string, value: T, key?: IDBValidKey): Promise<IDBValidKey> {
    return this.run<IDBValidKey>(storeName, 'readwrite', (store) =>
      key === undefined ? store.put(value) : store.put(value, key),
    );
  }

  /**
   * 按主键删除单条数据
   * @param storeName store 名称
   * @param key 主键值
   */
  async delete(storeName: string, key: IDBValidKey): Promise<void> {
    await this.run(storeName, 'readwrite', (store) => store.delete(key));
  }

  /**
   * 清空整个 store
   * @param storeName store 名称
   */
  async clear(storeName: string): Promise<void> {
    await this.run(storeName, 'readwrite', (store) => store.clear());
  }

  /**
   * 执行自定义事务，回调内可操作多个 object store
   * @param storeNames 参与事务的 store 名称
   * @param mode 事务模式，`readonly` 或 `readwrite`
   * @param callback 事务回调，可返回任意结果
   * @returns 回调的返回值（事务提交后 resolve）
   */
  async transaction<T>(
    storeNames: string | string[],
    mode: IDBTransactionMode,
    callback: (tx: IDBTransaction) => T | Promise<T>,
  ): Promise<T> {
    const db = await this.open();
    const tx = db.transaction(storeNames, mode);

    const completed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 事务失败'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 事务已中止'));
    });

    try {
      const result = await callback(tx);
      await completed;
      return result;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // 事务已结束，忽略中止异常
      }
      throw error;
    }
  }

  /**
   * 在单个 store 上执行一次请求，并等待事务提交完成
   * @param storeName store 名称
   * @param mode 事务模式
   * @param fn 接收 object store 并返回 IDBRequest 的回调
   */
  private async run<T>(
    storeName: string,
    mode: IDBTransactionMode,
    fn: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await this.open();

    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = fn(tx.objectStore(storeName));
      let result!: T;

      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => reject(request.error ?? new Error('IndexedDB 请求失败'));
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 事务失败'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 事务已中止'));
    });
  }
}
