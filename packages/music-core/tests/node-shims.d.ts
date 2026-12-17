// Minimal types for node:test so tsc can check tests without @types/node.
declare module "node:test" {
  export function test(name: string, fn: () => void | Promise<void>): void;
}
declare module "node:assert/strict" {
  const assert: {
    (value: unknown, message?: string): void;
    equal(a: unknown, b: unknown, message?: string): void;
    deepEqual(a: unknown, b: unknown, message?: string): void;
    ok(value: unknown, message?: string): void;
    throws(fn: () => unknown, re?: RegExp): void;
    rejects(p: Promise<unknown>, re?: RegExp): Promise<void>;
  };
  export default assert;
}
