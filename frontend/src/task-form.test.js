import test from 'node:test';
import assert from 'node:assert/strict';
import { endOfDay, deadlinePreset, localDateTime, importanceChoices } from './task-form.js';

test('today and tomorrow use local end of day across month and year boundaries', () => {
  const now = new Date(2026,11,31,18,30);
  assert.equal(endOfDay(0,now),'2026-12-31T23:59');
  assert.equal(endOfDay(1,now),'2027-01-01T23:59');
  assert.equal(endOfDay(1,new Date(2028,1,28,10)),'2028-02-29T23:59');
});
test('existing exact deadlines remain custom rather than being silently replaced', () => {
  const now = new Date(2026,11,27,10);
  assert.equal(deadlinePreset('2026-12-27T23:59',now),'today');
  assert.equal(deadlinePreset('2026-12-28T23:59',now),'tomorrow');
  assert.equal(deadlinePreset('2026-12-28T09:00',now),'custom');
  assert.equal(deadlinePreset('2026-12-26T23:59',now),'custom');
  assert.equal(localDateTime(new Date(2026,11,28,9,30)),'2026-12-28T09:30');
});
test('every saved importance value has exactly one understandable choice', () => {
  for (let value=1;value<=5;value++) assert.equal(importanceChoices.filter(choice=>choice.matches(value)).length,1);
});
