/**
 * Deep plain copy for Comlink `postMessage` (Vue reactive proxies are not structured-cloneable).
 */
export const plainWorkerArgs = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value)) as T;