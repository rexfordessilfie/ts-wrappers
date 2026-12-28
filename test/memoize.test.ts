import test from "ava";
import { memoize } from "../src";

function hash(...args: any[]) {
  return args;
}

test("maintains reference to this", async (t) => {
  function hash(...args: any[]) {
    return args;
  }

  const data = {
    val: 1,
    add: memoize(hash)(function (this: any, x: number) {
      return this.val + x;
    }),
  };

  t.is(data.add(1), 2);
});

test("maintains function properties", async (t) => {
  let val = 0;

  function incBy(this: any, num: number, _dummyArg?: any) {
    val += num;
    return num;
  }

  incBy.prototype.foo = "bar";

  const memoizedIncBy = memoize(hash)(incBy);

  memoizedIncBy(10);

  t.is(val, 10);
  t.is(memoizedIncBy.name, "incBy");
  t.is(memoizedIncBy.length, 2);
  t.is(memoizedIncBy.prototype.foo, "bar");
});

test("populates cache after invocation", async (t) => {
  let cache: Record<string, any> = {};

  const data = {
    offset: 1,
    add: memoize(
      hash,
      cache
    )(function (this: any, x: number) {
      return this.offset + x;
    }),
  };

  t.is(data.add(1), 2);
  t.is(cache[1], 2);

  t.is(data.add(2), 3);
  t.is(cache[2], 3);

  t.is(data.add(3), 4);
  t.is(cache[3], 4);
});

test("memoizes recursive function calls", (t) => {
  let cache: Record<string, number> = {};

  let fib = function (n: number): number {
    return n < 2 ? n : fib(n - 2) + fib(n - 1);
  };

  fib = memoize(hash, cache)(fib);

  t.is(fib(10), 55);
  for (let i = 0; i < 10; i++) {
    t.assert(i in cache);
  }
});

test("does not share results between functions from one memoize", (t) => {
  const memoized = memoize((x: number) => x);
  const double = memoized((x: number) => x * 2);
  const square = memoized((x: number) => x * x);

  t.is(double(5), 10);
  t.is(square(5), 25);
});

test("shares an explicitly passed cache", (t) => {
  const memoized = memoize((x: number) => x, new Map());
  const first = memoized((_x: number) => "first");
  const second = memoized((_x: number) => "second");

  t.is(first(1), "first");
  t.is(second(1), "first");
});

test("ignores inherited keys of a plain object cache", (t) => {
  const shout = memoize((x: string) => x, {})((x: string) => `${x}!`);

  for (const key of ["toString", "constructor", "__proto__"]) {
    t.is(shout(key), `${key}!`);
    t.is(shout(key), `${key}!`);
  }
});

test("reads and writes a Map cache", (t) => {
  const cache = new Map([[3, "seeded"]]);
  const compute = memoize((x: number) => x, cache)((x: number) => `computed ${x}`);

  t.is(compute(3), "seeded");
  t.is(compute(4), "computed 4");
  t.is(cache.get(4), "computed 4");
});

test("keeps keys of different types and different objects apart", (t) => {
  const typeOf = memoize((x: unknown) => x)((x: unknown) => typeof x);
  t.is(typeOf(1), "number");
  t.is(typeOf("1"), "string");

  const getId = memoize((x: { id: number }) => x)((x: { id: number }) => x.id);
  t.is(getId({ id: 1 }), 1);
  t.is(getId({ id: 2 }), 2);
});

test("treats array hashes with the same contents as one key", (t) => {
  let calls = 0;
  const add = memoize(hash)((a: number, b: number) => {
    calls++;
    return a + b;
  });

  t.is(add(1, 2), 3);
  t.is(add(1, 2), 3);
  t.is(calls, 1);
});

test("caches undefined results", (t) => {
  let calls = 0;
  const noop = memoize(hash)(() => {
    calls++;
  });

  noop();
  noop();
  t.is(calls, 1);
});

for (const [name, createCache] of [
  ["default", () => undefined],
  ["plain object", () => ({})],
  ["Map", () => new Map()],
] as const) {
  test(`does not keep rejected promises in a ${name} cache`, async (t) => {
    let calls = 0;
    const flaky = memoize((x: string) => x, createCache())(async (_x: string) => {
      if (++calls === 1) throw new Error("flaky");
      return "ok";
    });

    // Concurrent calls still share one attempt
    const results = await Promise.allSettled([flaky("a"), flaky("a")]);
    t.deepEqual(
      results.map((r) => r.status),
      ["rejected", "rejected"]
    );
    t.is(calls, 1);

    t.is(await flaky("a"), "ok");
    t.is(await flaky("a"), "ok");
    t.is(calls, 2);
  });
}
