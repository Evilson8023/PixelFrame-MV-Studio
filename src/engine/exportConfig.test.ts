import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendExportHistory,
  computeExportTimeStats,
  estimateExportSizeMB,
  formatBitrateMbps,
  formatFileSize,
  getExportProfile,
  type ExportHistoryItem,
} from './exportConfig';

test('getExportProfile returns integer pixel-scaled dimensions for 720p and 1080p', () => {
  const p720 = getExportProfile({ resolution: '720p', quality: 'high' });
  assert.equal(p720.width, 1280);
  assert.equal(p720.height, 720);
  assert.equal(p720.pixelScale, 4);

  const p1080 = getExportProfile({ resolution: '1080p', quality: 'high' });
  assert.equal(p1080.width, 1920);
  assert.equal(p1080.height, 1080);
  assert.equal(p1080.pixelScale, 6);
});

test('getExportProfile scales MediaRecorder bitrate monotonically across quality and resolution', () => {
  const s720 = getExportProfile({ resolution: '720p', quality: 'standard' });
  const h720 = getExportProfile({ resolution: '720p', quality: 'high' });
  const u720 = getExportProfile({ resolution: '720p', quality: 'ultra' });

  assert.ok(s720.videoBitsPerSecond < h720.videoBitsPerSecond);
  assert.ok(h720.videoBitsPerSecond < u720.videoBitsPerSecond);

  const s1080 = getExportProfile({ resolution: '1080p', quality: 'standard' });
  const h1080 = getExportProfile({ resolution: '1080p', quality: 'high' });
  const u1080 = getExportProfile({ resolution: '1080p', quality: 'ultra' });

  assert.ok(s1080.videoBitsPerSecond > s720.videoBitsPerSecond);
  assert.ok(h1080.videoBitsPerSecond > h720.videoBitsPerSecond);
  assert.ok(u1080.videoBitsPerSecond > u720.videoBitsPerSecond);
});

test('estimateExportSizeMB and formatBitrateMbps format accurately', () => {
  const size = estimateExportSizeMB(44, 8_500_000, 192_000);
  assert.ok(size > 40 && size < 55, `Expected ~45.6 MB, got ${size}`);
  assert.equal(formatBitrateMbps(8_500_000), '8.5 Mbps');
});

test('computeExportTimeStats clamps elapsed and computes remaining seconds accurately', () => {
  const mid = computeExportTimeStats(15_000, 40_000);
  assert.equal(mid.progress, 0.375);
  assert.equal(mid.elapsedSeconds, 15);
  assert.equal(mid.totalSeconds, 40);
  assert.equal(mid.remainingSeconds, 25);

  const over = computeExportTimeStats(50_000, 40_000);
  assert.equal(over.progress, 1);
  assert.equal(over.remainingSeconds, 0);
});

test('formatFileSize formats KB and MB cleanly', () => {
  assert.equal(formatFileSize(0), '0 KB');
  assert.equal(formatFileSize(512 * 1024), '512 KB');
  assert.equal(formatFileSize(12.5 * 1024 * 1024), '12.5 MB');
});

test('appendExportHistory prepends latest item and evicts excess items', () => {
  const makeItem = (id: string): ExportHistoryItem => ({
    id,
    title: `Song ${id}`,
    fileName: `song_${id}.webm`,
    resolution: '1080p',
    quality: 'high',
    videoBitsPerSecond: 8_500_000,
    duration: 44,
    fileSizeBytes: 10_000_000,
    createdAtLabel: '20:40:00',
    status: 'completed',
    settings: { resolution: '1080p', quality: 'high' },
  });

  let history: ExportHistoryItem[] = [];
  let evictedTotal: ExportHistoryItem[] = [];
  for (let i = 1; i <= 5; i++) {
    const res = appendExportHistory(history, makeItem(String(i)), 3);
    history = res.next;
    evictedTotal = [...evictedTotal, ...res.evicted];
  }

  assert.equal(history.length, 3);
  assert.equal(history[0].id, '5');
  assert.equal(history[2].id, '3');
  assert.equal(evictedTotal.length, 2);
});
