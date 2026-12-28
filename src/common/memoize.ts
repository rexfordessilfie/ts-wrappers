import { Any } from "src/common/types";

/** A cache such as a `Map`. Without `delete`, rejected promises stay cached. */
type KeyedCache = {
  has(key: any): boolean;
  get(key: any): any;
  set(key: any, value: any): unknown;
  delete?(key: any): unknown;
};

type MemoizeCache = KeyedCache | Record<string, any>;

function isKeyedCache(cache: MemoizeCache): cache is KeyedCache {
  return [cache.has, cache.get, cache.set].every(
    (method) => typeof method === "function"
  );
}

/** Gives a plain object the interface of a `Map`, ignoring inherited keys. */
function fromObject(cache: Record<PropertyKey, any>): KeyedCache {
  return {
    has: (key) => Object.prototype.hasOwnProperty.call(cache, key),
    get: (key) => cache[key],
    set: (key, value) => (cache[key] = value),
    delete: (key) => delete cache[key],
  };
}

/**
 * Memoizes a function by the key that `hash` returns for its arguments.
 *
 * Each wrapped function gets its own `Map` unless a cache is passed. Array keys
 * are converted to strings so that equal contents match. Promises that reject
 * are removed from the cache.
 */
export function memoize<H extends Any.Function>(hash: H, cache?: MemoizeCache) {
  const sharedStore =
    cache && (isKeyedCache(cache) ? cache : fromObject(cache));

  return <Fn extends Any.Function>(fn: Fn) => {
    const store: KeyedCache = sharedStore ?? new Map();

    function newFn(...args: Parameters<typeof fn>): ReturnType<typeof fn> {
      // @ts-expect-error TS2683
      const rawKey = hash.apply(this, args);
      const key = Array.isArray(rawKey) ? String(rawKey) : rawKey;

      if (store.has(key)) return store.get(key);

      // @ts-expect-error TS2683
      let result = fn.apply(this, args);

      if (result instanceof Promise) {
        const pending = result.catch((e) => {
          if (store.get(key) === pending) store.delete?.(key);
          throw e;
        });
        result = pending;
      }

      store.set(key, result);
      return result;
    }

    // Copy properties to new function
    Object.entries(Object.getOwnPropertyDescriptors(fn)).forEach(
      ([prop, descriptor]) => {
        Object.defineProperty(newFn, prop, descriptor);
      }
    );

    return newFn as Fn;
  };
}
