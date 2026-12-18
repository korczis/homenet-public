// After each test the worker's event loop turns once. Tests that only compute never leave it, so
// on a slow runner the answer to the worker's progress report waited behind them past Vitest's
// 60 s limit, and a run whose every test had passed failed (jetson runner, 2026-12-18).
import { setImmediate } from 'node:timers/promises';
import { afterEach } from 'vitest';

afterEach(() => setImmediate());
