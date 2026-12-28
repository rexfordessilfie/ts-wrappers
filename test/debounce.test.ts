import test from "ava";
import { debounce } from "../src";

async function sleep(time: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, time);
  });
}

// IDEA: add prev wrapper that caches the result of the last function invocation in a `ref` object

test("maintains reference to this", async (t) => {
  const store = {
    val: 1,
    debouncedInc: debounce(0)(function (this: any) {
      return ++this.val;
    }),
  };

  await store.debouncedInc().then((x) => {
    t.is(x, store.val);
  });
});

test("maintains function properties", async (t) => {
  let val = 0;

  function incBy(this: any, num: number, _dummyArg?: any) {
    val += num;
    return num;
  }

  incBy.prototype.foo = "bar";

  const debouncedIncBy = debounce(0)(incBy);

  await debouncedIncBy(10);

  t.is(val, 10);
  t.is(debouncedIncBy.name, "incBy");
  t.is(debouncedIncBy.length, 2);
  t.is(debouncedIncBy.prototype.foo, "bar");
});

test("debounces with promise then", async (t) => {
  const durations = [50, 400, 100, 50, 600, 40];

  function inc(this: any) {
    this.val++;
  }

  const store = {
    val: 0,
    debouncedInc: debounce(400)(inc),
  };

  let last: any;

  for (const duration of durations) {
    const oldVal = store.val;

    last = store.debouncedInc().then(() => {
      t.truthy(store.val > oldVal, "Expected increment");
    });

    await sleep(duration);
  }

  await last;

  t.is(store.val, 3);
});

test("debounces with leading", async (t) => {
  let val = 0;
  function inc() {
    val++;
  }

  const debouncedInc = debounce(100, { leading: true })(inc);

  debouncedInc();
  t.is(val, 1);
  await sleep(200);
  debouncedInc();
  debouncedInc();
  await sleep(200);
  t.is(val, 2);
});

test("debounces keyed function", async (t) => {
  function incBy(this: any, num = 1) {
    this.val += num;
  }

  const store = {
    val: 0,
    debouncedIncBy: debounce(40, {
      keyFn: (...args: any[]) => {
        // using any here to let types of eventual function to passthrough
        return args[0];
      },
    })(incBy),
  };

  store.debouncedIncBy(1);
  await sleep(30); // Don't wait for long, then issue new operation to cancel first
  store.debouncedIncBy(1);

  store.debouncedIncBy(2); // Issue new operation but should not cancel other
  await sleep(30);
  store.debouncedIncBy(2); // Issue new operation before function can execute

  await sleep(50); // Wait for remaining operations to complete

  t.is(store.val, 3);
});

test("does not share timers between functions from one debounce", async (t) => {
  const calls: string[] = [];
  const debounced = debounce(10);
  const save = debounced(() => calls.push("save"));
  const track = debounced(() => calls.push("track"));

  await Promise.all([save(), track()]);

  t.deepEqual(calls.sort(), ["save", "track"]);
});

test("settles superseded calls with the eventual result", async (t) => {
  const seen: number[] = [];
  const debounced = debounce(10)((x: number) => {
    seen.push(x);
    return x;
  });

  t.deepEqual(await Promise.all([debounced(1), debounced(2)]), [2, 2]);
  t.deepEqual(seen, [2]);
});

test("rejects every superseded call when the function throws", async (t) => {
  const debounced = debounce(10)(() => {
    throw new Error("boom");
  });

  const results = await Promise.allSettled([debounced(), debounced()]);

  t.deepEqual(
    results.map((r) => r.status === "rejected" && r.reason.message),
    ["boom", "boom"]
  );
});

test("settles suppressed leading calls with the leading result", async (t) => {
  const debounced = debounce(10, { leading: true })((x: number) => x);

  t.deepEqual(await Promise.all([debounced(1), debounced(2)]), [1, 1]);
});

test("rejects when a leading call throws or rejects", async (t) => {
  const options = { leading: true };
  const throws = debounce(0, options)(() => {
    throw new Error("sync");
  });
  const rejects = debounce(0, options)(async () => {
    throw new Error("async");
  });

  await t.throwsAsync(throws(), { message: "sync" });
  await t.throwsAsync(rejects(), { message: "async" });
});

test("fires the leading call again once a key's wait has passed", async (t) => {
  let calls = 0;
  const debounced = debounce(10, { leading: true, keyFn: (key: string) => key })(
    (_key: string) => ++calls
  );

  // "constructor" exists on every plain object, so it must not look like a pending key
  for (const key of ["a", "constructor"]) {
    calls = 0;
    debounced(key);
    debounced(key);
    t.is(calls, 1);
    await sleep(50);
    debounced(key);
    t.is(calls, 2);
  }
});

test("treats array keys with the same contents as one key", async (t) => {
  let calls = 0;
  const debounced = debounce(10, { keyFn: (...args: any[]) => args })(
    (_a: number, _b: number) => ++calls
  );

  await Promise.all([debounced(1, 2), debounced(1, 2)]);

  t.is(calls, 1);
});
