export interface IndexSchema {
  name: string;
  keyPath: string | string[];
  unique?: boolean;
  multiEntry?: boolean;
}

export interface ObjectStoreSchema {
  name: string;
  keyPath?: string | string[];
  autoIncrement?: boolean;
  indexes?: IndexSchema[];
}

export interface IndexedDBOptions {
  name: string;
  /** 数据库版本，结构变更时需递增 */
  version?: number;
  /** 首次创建或升级时确保存在的表结构 */
  stores: ObjectStoreSchema[];
}

/**
 * IndexedDB 封装，基于原生 API 提供 Promise 化的 CRUD 与事务能力。
 * 数据库连接惰性创建，结构变更时需递增 version。
 */
export class IndexedDBStorage {
  private readonly name: string;
  private readonly version?: number;
  private readonly stores: ObjectStoreSchema[];
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(options: IndexedDBOptions) {
    this.name = options.name;
    this.version = options.version;
    this.stores = options.stores;
  }

  open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request =
        this.version === undefined
          ? indexedDB.open(this.name)
          : indexedDB.open(this.name, this.version);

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

  async close(): Promise<void> {
    if (!this.dbPromise) return;

    const db = await this.dbPromise.catch(() => null);
    db?.close();
    this.dbPromise = null;
  }

  async get<T = unknown>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
    return this.run<T | undefined>(storeName, 'readonly', (store) => store.get(key));
  }

  async getAll<T = unknown>(
    storeName: string,
    query?: IDBValidKey | IDBKeyRange,
    count?: number,
  ): Promise<T[]> {
    return this.run<T[]>(storeName, 'readonly', (store) => store.getAll(query, count));
  }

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

  async getAllKeys(
    storeName: string,
    query?: IDBValidKey | IDBKeyRange,
    count?: number,
  ): Promise<IDBValidKey[]> {
    return this.run<IDBValidKey[]>(storeName, 'readonly', (store) =>
      store.getAllKeys(query, count),
    );
  }

  async count(storeName: string, query?: IDBValidKey | IDBKeyRange): Promise<number> {
    return this.run<number>(storeName, 'readonly', (store) => store.count(query));
  }

  async add<T>(storeName: string, value: T, key?: IDBValidKey): Promise<IDBValidKey> {
    return this.run<IDBValidKey>(storeName, 'readwrite', (store) =>
      key === undefined ? store.add(value) : store.add(value, key),
    );
  }

  async put<T>(storeName: string, value: T, key?: IDBValidKey): Promise<IDBValidKey> {
    return this.run<IDBValidKey>(storeName, 'readwrite', (store) =>
      key === undefined ? store.put(value) : store.put(value, key),
    );
  }

  async delete(storeName: string, key: IDBValidKey): Promise<void> {
    await this.run(storeName, 'readwrite', (store) => store.delete(key));
  }

  async clear(storeName: string): Promise<void> {
    await this.run(storeName, 'readwrite', (store) => store.clear());
  }

  /** 执行自定义事务，回调内可操作多个 object store */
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
