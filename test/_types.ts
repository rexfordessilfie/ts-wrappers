type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <
  T
>() => T extends B ? 1 : 2
  ? true
  : false;

/**
 * Fails type checking unless the value's type is exactly `Expected`.
 *
 * `expectType` from tsd accepts any assignable type when checked with plain tsc.
 */
export const expectExactType =
  <Expected>() =>
  <Actual>(
    _value: Actual,
    ..._mismatch: Equal<Actual, Expected> extends true ? [] : [never]
  ) => {};
