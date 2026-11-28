import type { Any } from "./types";

const activeTimers = new Set<string>();

export const trace = <Fn extends Any.Function>(fn: Fn) => {
  function newFn(this: ThisParameterType<Fn>, ...args: Parameters<Fn>) {
    const label = `${fn.name}(${args}) | duration`;
    let tag = label;
    for (let suffix = 2; activeTimers.has(tag); suffix++) {
      tag = `${label} #${suffix}`;
    }
    console.time(tag);
    activeTimers.add(tag);

    const endTimer = () => {
      activeTimers.delete(tag);
      console.timeEnd(tag);
    };

    let endsAsynchronously = false;
    try {
      const result = fn.apply(this, args);
      if (typeof result?.then === "function") {
        const pending = Promise.resolve(result).finally(endTimer);
        endsAsynchronously = true;
        return pending;
      }
      return result;
    } finally {
      if (!endsAsynchronously) endTimer();
    }
  }

  // Copy properties to new function
  Object.entries(Object.getOwnPropertyDescriptors(fn)).forEach(
    ([prop, descriptor]) => {
      Object.defineProperty(newFn, prop, descriptor);
    }
  );

  return newFn as Fn;
};
