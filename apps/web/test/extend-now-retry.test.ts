import { describe, expect, it } from 'vitest';
import { retried } from '../src/lib/extend-now-controller';

describe('retried: the Extend now rent estimate survives a busy RPC', () => {
  it('returns the first success after a transient failure', async () => {
    let calls = 0;
    const waits: number[] = [];
    const out = await retried(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('preflight queue full; retry later');
        return 'quote';
      },
      3,
      1_500,
      async (ms) => {
        waits.push(ms);
      },
    );
    expect(out).toBe('quote');
    expect(calls).toBe(3);
    expect(waits).toEqual([1_500, 3_000]);
  });

  it('gives up after the last try with the last error', async () => {
    let calls = 0;
    await expect(
      retried(
        async () => {
          calls += 1;
          throw new Error(`busy ${calls}`);
        },
        3,
        1,
        async () => {},
      ),
    ).rejects.toThrow('busy 3');
    expect(calls).toBe(3);
  });
});
