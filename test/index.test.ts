import test from "ava";
import wrapper from "../src";

import { expectType } from "tsd";
import { expectExactType } from "./_types";

test("has default export", (t) => {
  t.truthy(wrapper);
});

test("infers function types from wrapper", (t) => {
  const doubleBinNumOp = wrapper((fn, a: number, b: number) => {
    const next = () => fn<number>(a, b);
    next();
    return next();
  });

  let count = 0;

  const addDouble = doubleBinNumOp((a, b) => {
    count += 1;
    return a + b;
  });

  t.is(addDouble(2, 3), 5);
  t.is(count, 2);
});

test("rejects mismatched function argument type", (t) => {
  const doubleBinNumOp = wrapper((fn, a: number, b: number) => {
    const next = () => fn(a, b);
    next();
    return next();
  });

  const badFunc = (a: string, b: string) => {
    return a + b;
  };

  // This should have an error since types do not match
  // @ts-expect-error
  doubleBinNumOp(badFunc);

  t.truthy(true);
});

test("allows function args to extend wrapper args", (t) => {
  const withId = wrapper((fn, ctx: { id?: string }, ...args: any[]) => {
    ctx.id = "1234";
    return fn(ctx, ...args);
  });

  const goodFunc = (ctx: { id?: string; name: string }, _color: string) => {
    return ctx;
  };

  const goodFuncWithId = withId(goodFunc);

  t.deepEqual(goodFuncWithId({ name: "Rex" }, "red"), {
    name: "Rex",
    id: "1234",
  });
});

test("infers wrapper return type when applied", (t) => {
  const greet = () => "yo" as "yo";
  type GreetReturn = ReturnType<typeof greet>;

  const withRandom = wrapper((fn, ...args: any[]) => {
    const rand = Math.random();

    if (rand > 0.2) {
      return "hi";
    }

    if (rand > 0.5) {
      return "hello";
    }

    return fn<GreetReturn>(...args);
  });

  const greetRandomized = withRandom(greet);

  expectType<"hi" | "hello" | "yo">(greetRandomized());
  t.truthy(["hi", "hello", "yo"].includes(greetRandomized()));
});

test("can type the fn return in wrapper definition", (t) => {
  class ApiKey {
    note: string;
    key: string;

    constructor(note: string, key: string) {
      this.note = note;
      this.key = key;
    }
  }

  const sanitizedApiKey = wrapper((fn, ...args: any[]) => {
    const result = fn<ApiKey>(...args);
    if (!(result instanceof ApiKey)) {
      return result;
    }

    return new Proxy(result, {
      get(target, prop, receiver) {
        if (prop === "key") {
          return (
            target.key.slice(0, 3) +
            new Array(target.key.slice(3).length).fill("*").join("")
          );
        }

        return Reflect.get(target, prop, receiver);
      },
    });
  });

  const createApiKey = (note: string, key: string) => new ApiKey(note, key);

  const createApiKeySanitized = sanitizedApiKey(createApiKey);

  const apiKey = createApiKeySanitized("test key", "abc1234");

  t.is(apiKey.key, "abc****");
  t.is(apiKey.note, "test key");
});

test("can invoke internal function", (t) => {
  const negateUnaryNumericOp = wrapper((fn, num: number) => {
    return fn<number>(-num);
  });

  const double = (num: number) => 2 * num;

  const doubleNegate = negateUnaryNumericOp(double);
  const ceilNegate = negateUnaryNumericOp(Math.ceil);

  t.is(double(4), 8);

  t.is(doubleNegate(4), -8);
  t.is(ceilNegate(7.5), -7);
});

test("replaces the untyped fn return with the wrapped function's return", async (t) => {
  const add = (a: number, b: number) => a + b;
  const addAsync = async (a: number, b: number) => a + b;

  const passthrough = wrapper((fn, ...args: any[]) => fn(...args));
  const sum = passthrough(add)(1, 2);
  expectExactType<number>()(sum);
  t.is(sum, 3);

  const pendingSum = passthrough(addAsync)(1, 2);
  expectExactType<Promise<number>>()(pendingSum);
  t.is(await pendingSum, 3);

  const awaited = wrapper(async (fn, ...args: any[]) => {
    const result = await fn(...args);
    return result;
  });
  const awaitedSum = awaited(addAsync)(1, 2);
  expectExactType<Promise<number>>()(awaitedSum);
  t.is(await awaitedSum, 3);

  const orNull = wrapper((fn, ...args: any[]) =>
    args.length ? fn(...args) : null
  );
  const maybeSum = orNull(add)(1, 2);
  expectExactType<number | null>()(maybeSum);
  t.is(maybeSum, 3);

  const identity = passthrough(<T>(x: T) => x);
  const text = identity("text");
  expectExactType<string>()(text);
  t.is(text, "text");
});

test("keeps return types that do not come from fn", (t) => {
  const add = (a: number, b: number) => a + b;

  const explicit = wrapper((fn, ...args: any[]) => fn<string>(...args))(add);
  expectExactType<string>()(null! as ReturnType<typeof explicit>);

  const anything = wrapper((_fn, ..._args: any[]) => null as any)(add);
  expectExactType<any>()(null! as ReturnType<typeof anything>);

  const fails = wrapper((_fn, ..._args: any[]): never => {
    throw new Error("boom");
  })(add);
  expectExactType<never>()(null! as ReturnType<typeof fails>);

  const nothing = wrapper((fn, ...args: any[]) => {
    fn(...args);
  })(add);
  expectExactType<void>()(null! as ReturnType<typeof nothing>);

  class Task<T> extends Promise<T> {
    cancel() {}
  }
  const task = wrapper((_fn, ..._args: any[]) => Task.resolve(1) as Task<number>)(add);
  expectExactType<Task<number>>()(null! as ReturnType<typeof task>);

  t.pass();
});

test("passes this on when the callback forwards it", (t) => {
  const passthrough = wrapper(function (this: any, fn, ...args: any[]) {
    return fn.bind(this)(...args);
  });

  const counter = {
    val: 1,
    add: passthrough(function (this: any, by: number): number {
      return this.val + by;
    }),
  };

  const sum = counter.add(2);
  expectExactType<number>()(sum);
  t.is(sum, 3);
});
