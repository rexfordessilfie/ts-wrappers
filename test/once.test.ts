import test from "ava";
import { once } from "../src";
import { expectExactType } from "./_types";

test("maintains reference to this", async (t) => {
  const store = {
    val: 0,
    onceInc: once(function (this: any) {
      this.val++;
    }),
  };

  store.onceInc();

  t.is(store.val, 1);
});

test("maintains function properties", async (t) => {
  let val = 0;

  function incBy(this: any, num: number, _dummyArg?: any) {
    val += num;
    return num;
  }

  incBy.prototype.foo = "bar";

  const onceIncBy = once(incBy);

  onceIncBy(10);

  t.is(val, 10);
  t.is(onceIncBy.name, "incBy");
  t.is(onceIncBy.length, 2);
  t.is(onceIncBy.prototype.foo, "bar");
});

test("only executes once", async (t) => {
  let val = 0;

  const onceInc = once(() => {
    val++;
  });

  onceInc();
  onceInc();
  onceInc();

  t.is(val, 1);
});

test("returns the first result from later calls", async (t) => {
  let val = 0;
  const inc = once((by: number) => (val += by));

  t.is(inc(1), 1);
  t.is(inc(5), 1);

  const connect = once(async () => ({ connected: true }));
  t.is(await connect(), await connect());
});

test("throws the first error again from later calls", (t) => {
  let calls = 0;
  const fail = once(() => {
    calls++;
    throw new Error("boom");
  });

  t.throws(fail, { message: "boom" });
  t.throws(fail, { message: "boom" });
  t.is(calls, 1);
});

test("keeps the type of the wrapped function", (t) => {
  function parse(value: string): string;
  function parse(value: string, radix: number): number;
  function parse(value: string, radix?: number) {
    return radix ? parseInt(value, radix) : value;
  }

  const parseOnce = once(parse);
  expectExactType<typeof parse>()(parseOnce);

  t.is(parseOnce("ff", 16), 255);
});
