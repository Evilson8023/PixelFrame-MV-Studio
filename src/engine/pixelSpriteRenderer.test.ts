import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCustomPixelSprite } from './pixelSpriteRenderer';

test('normalizeCustomPixelSprite pads rows, validates hex colors, and strips unknown keys', () => {
  const sprite = normalizeCustomPixelSprite({
    id: 'test-cup',
    name: '热咖啡',
    width: 8,
    height: 8,
    palette: { A: '#ffffff', B: 'invalid-hex', C: '#78350f' },
    grid: ['..AA....', '..ZZ....', '.CCCC...'],
    defaultPlacement: 'foreground',
  });

  assert.equal(sprite.width, 8);
  assert.equal(sprite.height, 8);
  assert.equal(sprite.grid.length, 8);
  assert.equal(sprite.grid[0], '..AA....');
  assert.equal(sprite.grid[1], '........'); // unknown Z becomes transparent
  assert.equal(sprite.palette.B, '#fbbf24'); // invalid hex falls back
  assert.equal(sprite.grid[7].length, 8);
});
