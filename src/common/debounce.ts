type DebounceOptions<KArgs extends any[]> = {
  /** Invoke on the first call of a burst instead of after the last one. */
  leading?: boolean;
  /** Debounce calls separately per key. Keys are compared as strings. */
  keyFn?: (...args: KArgs) => any;
};

/** A burst of calls that share one invocation, and so one promise. */
type Burst<T> = {
  promise: Promise<T>;
  resolve: (value: any) => void;
  reject: (reason: unknown) => void;
  timer?: ReturnType<typeof setTimeout>;
};

function createBurst<T>() {
  const burst = {} as Burst<T>;
  burst.promise = new Promise<T>((resolve, reject) => {
    burst.resolve = resolve;
    burst.reject = reject;
  });
  return burst;
}

/**
 * Debounces a function's invocation.
 *
 * Every call in a burst returns the same promise, which settles with the result
 * of the burst's one invocation.
 */
export function debounce<KArgs extends any[]>(
  wait: number,
  options?: DebounceOptions<KArgs>
) {
  const { leading = false, keyFn } = options || {};

  return <FArgs extends KArgs, FReturn>(fn: (...args: FArgs) => FReturn) => {
    const bursts = new Map<PropertyKey, Burst<Awaited<FReturn>>>();

    function newFn(...args: Parameters<typeof fn>) {
      // @ts-ignore TS2683
      const rawKey = keyFn?.apply(this, args);
      const key = typeof rawKey === "symbol" ? rawKey : String(rawKey);

      const active = bursts.get(key);
      const burst = active ?? createBurst<Awaited<FReturn>>();
      bursts.set(key, burst);

      const invoke = () => {
        try {
          // @ts-ignore TS2683
          burst.resolve(fn.apply(this, args));
        } catch (e) {
          burst.reject(e);
        }
      };

      if (leading && !active) invoke();

      clearTimeout(burst.timer);
      burst.timer = setTimeout(() => {
        bursts.delete(key);
        if (!leading) invoke();
      }, wait);

      return burst.promise;
    }

    // Copy properties to new function
    Object.entries(Object.getOwnPropertyDescriptors(fn)).forEach(
      ([prop, descriptor]) => {
        Object.defineProperty(newFn, prop, descriptor);
      }
    );
    return newFn;
  };
}
