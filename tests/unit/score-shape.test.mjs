import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreShape } from '../../js/render/score-shape.js';

const RESULTS = [true, false, true, true, true, true, false, false, true]; // 6 of 9
const kinds = svg => [...svg.matchAll(/score-piece--(\w+)/g)].map(m => m[1]);

/** Each piece's [start, end], in radians clockwise from the first one's start. */
function angles(svg) {
  const at = (x, y) => Math.atan2(y - 254, x - 256);
  const pieces = [...svg.matchAll(/d="M(\S+) (\S+)A98 98 0 0 1 (\S+) ([^"]+)"/g)]
    .map(([, ...n]) => { const [x1, y1, x2, y2] = n.map(Number); return [at(x1, y1), at(x2, y2)]; });
  const turn = a => (a - pieces[0][0] + 4 * Math.PI + 1e-3) % (2 * Math.PI) - 1e-3;
  return { first: pieces[0][0], pieces: pieces.map(p => p.map(turn)) };
}

test('the Q fills clockwise from its tail, whichever answers were right', () => {
  const svg = scoreShape(RESULTS, 'q');
  assert.deepEqual(kinds(svg), [...Array(6).fill('on'), ...Array(3).fill('off')]);
  assert.match(svg, /score-tail/);
  assert.ok(Math.abs(angles(svg).first - (Math.PI / 4 + 0.31)) < 0.001);
});

test('the ring keeps the order of the answers and has no tail', () => {
  const svg = scoreShape(RESULTS, 'ring');
  assert.deepEqual(kinds(svg), RESULTS.map(r => (r ? 'hit' : 'miss')));
  assert.doesNotMatch(svg, /score-tail/);
  assert.ok(Math.abs(angles(svg).first - (-Math.PI / 2 + 0.045)) < 0.001);
});

test('equal pieces with equal gaps go round once', () => {
  for (const [name, gap, opening] of [['q', 0.07, 0.62], ['ring', 0.09, 0.09]]) {
    for (const total of [9, 14]) {
      const { pieces } = angles(scoreShape(Array(total).fill(true), name));
      assert.equal(pieces.length, total);
      const length = pieces[0][1];
      pieces.forEach(([start, end], i) => {
        assert.ok(Math.abs(end - start - length) < 0.002);
        if (i) assert.ok(Math.abs(start - pieces[i - 1][1] - gap) < 0.002);
      });
      assert.ok(Math.abs(2 * Math.PI - pieces[total - 1][1] - opening) < 0.002);
    }
  }
});
