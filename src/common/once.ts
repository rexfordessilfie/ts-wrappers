import type { Any } from "./types";

/**
 * Invokes a function only once.
 *
 * Later calls return the first result, or throw the first error again.
 */
export const once = <Fn extends Any.Function>(fn: Fn) => {
  let executed = false;
  let failed = false;
  let result: ReturnType<Fn>;
  let error: unknown;

  function newFn(this: ThisParameterType<Fn>, ...args: Parameters<Fn>) {
    if (!executed) {
      executed = true;
      try {
        result = fn.apply(this, args);
      } catch (e) {
        failed = true;
        error = e;
      }
    }

    if (failed) throw error;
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
