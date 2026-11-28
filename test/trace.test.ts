import test from "ava";
import type { ExecutionContext } from "ava";
import { trace } from "../src";

test("maintains reference to this", async (t) => {
  const data = {
    val: 1,
    tracedInc: trace(function inc(this: any) {
      return ++this.val;
    }),
  };

  data.tracedInc();
  t.is(data.val, 2);
});

test("maintains function properties", async (t) => {
  let val = 0;

  function incBy(this: any, num: number, _dummyArg?: any) {
    val += num;
    return num;
  }

  incBy.prototype.foo = "bar";

  const tracedIncBy = trace(incBy);

  tracedIncBy(10);

  t.is(val, 10);
  t.is(tracedIncBy.name, "incBy");
  t.is(tracedIncBy.length, 2);
  t.is(tracedIncBy.prototype.foo, "bar");
});

test("returns correct value for sync functions", async (t) => {
  function inc(x: number) {
    return x + 1;
  }

  const tracedInc = trace(inc);

  t.is(tracedInc(2), 3);
});

test("returns correct value for async functions", async (t) => {
  async function inc(x: number) {
    return new Promise<number>((resolve) => {
      setTimeout(() => {
        resolve(x + 1);
      }, 1000);
    });
  }

  const tracedInc = trace(inc);

  // with await
  t.is(await tracedInc(2), 3);

  // with chaining
  await tracedInc(2)
    .then((x) => {
      t.is(x, 3);
      return inc(x);
    })
    .then((x) => {
      t.is(x, 4);
    });
});

function captureTimers(t: ExecutionContext) {
  const started: string[] = [];
  const ended: string[] = [];
  const { time, timeEnd } = console;
  console.time = (label = "default") => {
    started.push(label);
  };
  console.timeEnd = (label = "default") => {
    ended.push(label);
  };
  t.teardown(() => {
    console.time = time;
    console.timeEnd = timeEnd;
  });
  return { started, ended };
}

test.serial("ends timers for void, null and non-thenable returns", (t) => {
  const { started, ended } = captureTimers(t);
  function returnsVoid(): void {}

  t.is(trace(returnsVoid)(), undefined);
  t.is(trace(() => null)(), null);
  const value = { then: true };
  t.is(trace(() => value)(), value);
  t.is(started.length, 3);
  t.deepEqual(ended, started);
});

test.serial("ends timers and preserves synchronous errors", (t) => {
  const { started, ended } = captureTimers(t);
  const failure = new Error("traced failure");

  t.throws(trace(() => {
    throw failure;
  }), { is: failure });
  const throwingGetter = {
    get then(): never {
      throw failure;
    },
  };
  t.throws(trace(() => throwingGetter), { is: failure });
  t.is(started.length, 2);
  t.deepEqual(ended, started);
});

test.serial("ends separate timers for overlapping rejected promises", async (t) => {
  const { started, ended } = captureTimers(t);
  const failure = new Error("traced rejection");
  const reject = trace(function reject() {
    return Promise.reject(failure);
  });

  const first = reject();
  const second = reject();
  t.is(started.length, 2);
  t.not(started[0], started[1]);
  t.is(ended.length, 0);
  await Promise.all([
    t.throwsAsync(first, { is: failure }),
    t.throwsAsync(second, { is: failure }),
  ]);
  t.deepEqual(ended, started);
});
