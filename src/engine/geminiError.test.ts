import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeminiError, runWithBackoff } from './geminiError';

test('parseGeminiError extracts 503 status and friendly Chinese message from SDK JSON string', () => {
  const err = new Error(
    JSON.stringify({
      error: {
        code: 503,
        message:
          'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.',
        status: 'UNAVAILABLE',
      },
    })
  );
  const parsed = parseGeminiError(err);
  assert.equal(parsed.status, 503);
  assert.equal(parsed.isTransient, true);
  assert.ok(parsed.userMessage.includes('503'));
  assert.ok(!parsed.userMessage.startsWith('{'));
});

test('parseGeminiError identifies non-transient 403 API key errors', () => {
  const err = new Error(
    JSON.stringify({
      error: {
        code: 403,
        message: 'API_KEY_INVALID',
        status: 'PERMISSION_DENIED',
      },
    })
  );
  const parsed = parseGeminiError(err);
  assert.equal(parsed.status, 403);
  assert.equal(parsed.isTransient, false);
  assert.ok(parsed.userMessage.includes('API Key'));
});

test('runWithBackoff retries transient errors with exponential delays and succeeds', async () => {
  const delays: number[] = [];
  let calls = 0;

  const result = await runWithBackoff(
    async () => {
      calls++;
      if (calls < 3) {
        throw new Error(
          JSON.stringify({ error: { code: 503, status: 'UNAVAILABLE', message: 'busy' } })
        );
      }
      return 'ok';
    },
    {
      maxAttempts: 4,
      baseDelayMs: 500,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.equal(result, 'ok');
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test('runWithBackoff stops immediately on non-transient error', async () => {
  let calls = 0;
  await assert.rejects(async () => {
    await runWithBackoff(
      async () => {
        calls++;
        throw new Error(
          JSON.stringify({ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'bad' } })
        );
      },
      {
        maxAttempts: 3,
        baseDelayMs: 10,
        sleep: async () => {},
      }
    );
  });
  assert.equal(calls, 1);
});
