import { AsyncLocalStorage } from "node:async_hooks";

const requestBudget = new AsyncLocalStorage<AbortSignal>();

export function runWithDashboardBudget<T>(task: () => Promise<T>, timeoutMs = 24_000) {
  return requestBudget.run(AbortSignal.timeout(timeoutMs), task);
}

export function dashboardRequestSignal(timeoutMs = 8_000) {
  const budget = requestBudget.getStore();
  return budget ? AbortSignal.any([budget, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs);
}

export function dashboardBudgetExpired() {
  return requestBudget.getStore()?.aborted ?? false;
}
