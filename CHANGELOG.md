# Changelog

## 0.1.0 (unreleased)

### Breaking changes

- Node.js 22.18 or later is required.
- In native ES modules, the default import is now the `wrapper` function itself. Replace `tsWrappers.default(...)` with `tsWrappers(...)`. Named imports and CommonJS are unchanged.
- ES modules and CommonJS now load separate builds, so `instanceof RetryError` is false for an error thrown by the other build.
- `once` returns its first result from later calls instead of `undefined`, and throws its first error again.
- `debounce` settles the promises of superseded calls with the result of the invocation that replaced them. They used to stay pending forever. Calls suppressed by `leading: true` settle with the leading call's result.
- `memoize` no longer stores results in a plain object by default. Keys such as `1` and `"1"`, or two different objects, are now separate. Arrays are still converted to strings.
- `memoize` uses the `has`, `get` and `set` methods of a cache that has them, such as a `Map`.
- `memoize` no longer keeps promises that reject.
- `memoize` and `debounce` no longer share state between functions wrapped by the same configured wrapper. To share a `memoize` cache, pass one explicitly.
- `retry` throws a `RangeError` unless the number of attempts is a positive integer or `Infinity`. It used to return `undefined`, in some cases without calling the function.

### Fixes

- `wrapper` infers the wrapped function's return type again. This broke in 0.0.3.
- `delay` rejects when the function throws, instead of crashing the process.
- `debounce` with `leading: true` rejects when the function fails, instead of leaving the promise pending with an unhandled rejection.
- `debounce` with `leading: true` and `keyFn` fires more than once per key, and no longer keeps every key in memory.
- `memoize` ignores inherited keys such as `toString` when given a plain object cache.
- `once` keeps the overloads and properties of the wrapped function in its type.
- `trace` handles functions that return `undefined` or `null`, and ends its timer when a function throws or rejects.

### Packaging

- Added a native ES module entry point and matching type declarations.
