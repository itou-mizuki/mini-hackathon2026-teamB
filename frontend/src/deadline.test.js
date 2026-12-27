import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlineInfo } from './deadline.js';
const now = Date.parse('2026-12-27T09:00:00+09:00');
const afterHours = hours => new Date(now + hours * 3600000).toISOString();
test('deadline urgency follows the 24 and 72 hour boundaries', () => {
  assert.equal(deadlineInfo(afterHours(24), 'todo', now).tone, 'urgent');
  assert.equal(deadlineInfo(afterHours(24.01), 'todo', now).tone, 'soon');
  assert.equal(deadlineInfo(afterHours(72), 'todo', now).tone, 'soon');
  assert.equal(deadlineInfo(afterHours(72.01), 'todo', now).tone, 'normal');
});
test('countdown distinguishes minutes, hours, days and the exact deadline', () => {
  assert.equal(deadlineInfo(afterHours(0.5), 'todo', now).label, 'あと30分');
  assert.equal(deadlineInfo(afterHours(30), 'todo', now).label, 'あと30時間');
  assert.equal(deadlineInfo(afterHours(96), 'todo', now).label, 'あと4日');
  assert.equal(deadlineInfo(afterHours(97), 'todo', now).label, 'あと4日1時間');
  assert.equal(deadlineInfo(afterHours(0), 'todo', now).label, '今が締切です');
});
test('overdue and completed tasks do not claim future urgency', () => {
  assert.equal(deadlineInfo(afterHours(-1), 'todo', now).tone, 'overdue');
  assert.equal(deadlineInfo(afterHours(-1), 'completed', now).tone, 'completed');
});
