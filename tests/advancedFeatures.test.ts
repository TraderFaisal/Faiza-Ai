import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoundedTaskQueue } from '../src/utils/concurrencyQueue.ts';
import { getContextualFollowUps } from '../src/utils/chatFollowUps.ts';

test('createBoundedTaskQueue enforces max concurrency of 2 and finishes all queued tasks in FIFO order', async () => {
  const queue = createBoundedTaskQueue(2);
  let currentRunning = 0;
  let maxObserved = 0;
  const startedOrder: number[] = [];

  await new Promise<void>((resolve) => {
    let completed = 0;
    const total = 7;
    for (let i = 0; i < total; i++) {
      queue.enqueue(async () => {
        startedOrder.push(i);
        currentRunning += 1;
        maxObserved = Math.max(maxObserved, currentRunning);
        assert.ok(currentRunning <= 2, `Expected <= 2 concurrent tasks, got ${currentRunning}`);
        await new Promise((r) => setTimeout(r, 15));
        currentRunning -= 1;
        completed += 1;
        if (completed === total) resolve();
      });
    }
  });

  await new Promise((r) => setTimeout(r, 10));
  assert.equal(maxObserved, 2);
  assert.deepEqual(startedOrder, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(queue.getActiveCount(), 0);
  assert.equal(queue.getPendingCount(), 0);
});

test('createBoundedTaskQueue isolates task errors and supports clearPending', async () => {
  const queue = createBoundedTaskQueue(2);
  const ran: string[] = [];

  await new Promise<void>((resolve) => {
    let finished = 0;
    const markDone = () => {
      finished += 1;
      if (finished === 3) resolve();
    };
    queue.enqueue(async () => {
      ran.push('first');
      markDone();
      throw new Error('simulated 429');
    });
    queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 10));
      ran.push('second');
      markDone();
    });
    queue.enqueue(async () => {
      ran.push('third');
      markDone();
    });
  });

  assert.equal(ran.length, 3);
  assert.ok(ran.includes('first') && ran.includes('second') && ran.includes('third'));

  const canceledQueue = createBoundedTaskQueue(1);
  let ranAfterClear = false;
  canceledQueue.enqueue(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
  canceledQueue.enqueue(async () => {
    ranAfterClear = true;
  });
  canceledQueue.clearPending();
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(ranAfterClear, false);
});

test('getContextualFollowUps returns empty array for empty or very short replies', () => {
  assert.deepEqual(getContextualFollowUps({ lastAssistantText: '', mode: 'default' }), []);
  assert.deepEqual(getContextualFollowUps({ lastAssistantText: 'Ok done.', mode: 'savage' }), []);
});

test('getContextualFollowUps adapts to Savage, Islamic, Business, and Code/Bangla contexts', () => {
  const savageBn = getContextualFollowUps({
    lastAssistantText: 'তোর ঘুমের শিডিউল দেখে আমার এআই ব্রেইন নিজেই বিশ্রাম চাইছে!',
    mode: 'savage',
  });
  assert.equal(savageBn.length, 3);
  assert.ok(savageBn.some((c) => c.label.includes('পাল্টা')));

  const islamicSalah = getContextualFollowUps({
    lastAssistantText: 'ফজর ও মাগরিব নামাজ নিয়মিত আদায় করলে মনে প্রশান্তি আসে এবং ওযু পবিত্রতা আনে।',
    mode: 'islamic',
  });
  assert.equal(islamicSalah.length, 3);
  assert.ok(islamicSalah.some((c) => c.prompt.includes('দোয়া')));

  const businessEn = getContextualFollowUps({
    lastAssistantText: 'To grow your B2B SaaS gross margin above 75%, tighten onboarding churn first.',
    mode: 'business',
  });
  assert.equal(businessEn.length, 3);
  assert.ok(businessEn.some((c) => c.id === 'biz-risk'));

  const codeEn = getContextualFollowUps({
    lastAssistantText: 'Here is the updated handler:\n```ts\nexport function run() { return 1; }\n```',
    mode: 'default',
    hasCodeBlock: true,
  });
  assert.equal(codeEn.length, 3);
  assert.ok(codeEn.some((c) => c.id === 'dev-test'));
});
