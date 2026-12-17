# 数据存储

封装 Chrome Storage 与 IndexedDB，统一从 `@/src/services/storage` 导入。

## Chrome Storage

`ChromeStorage` 基于 `browser.storage`，支持 `local`、`sync`、`session` 三个区域，数据需可 JSON 序列化；通过 `prefix` 隔离不同模块的 key，对外使用不含前缀的原始 key。

```ts
import { ChromeStorage, localStore, syncStore } from '@/src/services/storage';

// 使用默认实例（localStore / syncStore / sessionStore）
await localStore.set('settings', { theme: 'dark' });

const settings = await localStore.get<{ theme: string }>('settings');
const theme = await localStore.get('theme', 'light'); // 带默认值
const exists = await localStore.has('settings');

await localStore.remove('settings');
await localStore.clear(); // 仅清除当前命名空间

// 按模块隔离 key
const userStore = new ChromeStorage({ area: 'local', prefix: 'user:' });
await userStore.set('profile', { id: 1, name: 'max' });
```

可用方法：`get(key, defaultValue?)`、`getMany(keys)`、`set(key, value)`、`setMany(entries)`、`has(key)`、`remove(key)`、`removeMany(keys)`、`keys()`、`clear()`。

> `sync` 区域有容量和单条大小限制；`session` 仅在当前浏览器会话内有效；未设置 `prefix` 时 `clear()` 会清空整个存储区域。

## IndexedDB

`IndexedDBStorage` 基于原生 IndexedDB，提供 Promise 化的 CRUD 与事务能力；连接惰性创建，新增 store / index 等结构变更时需递增 `version`。

```ts
import { IndexedDBStorage } from '@/src/services/storage';

const db = new IndexedDBStorage({
  name: 'my-extension',
  version: 1,
  stores: [
    {
      name: 'notes',
      keyPath: 'id',
      indexes: [{ name: 'byType', keyPath: 'type' }],
    },
  ],
});

// 新增 / 覆盖
await db.add('notes', { id: 1, type: 'text', content: 'hello' });
await db.put('notes', { id: 1, type: 'text', content: 'updated' });

// 查询
const note = await db.get<Note>('notes', 1);
const all = await db.getAll<Note>('notes');
const texts = await db.getAllByIndex<Note>('notes', 'byType', 'text');
const total = await db.count('notes');

// 删除
await db.delete('notes', 1);
await db.clear('notes');

// 自定义事务（跨多个 store 原子操作）
await db.transaction(['notes', 'meta'], 'readwrite', (tx) => {
  tx.objectStore('notes').put({ id: 2, type: 'text', content: 'new' });
  tx.objectStore('meta').put({ key: 'updatedAt', value: Date.now() });
});
```

可用方法：`open()`、`close()`、`get`、`getAll`、`getAllByIndex`、`getAllKeys`、`count`、`add`、`put`、`delete`、`clear`、`transaction`。
