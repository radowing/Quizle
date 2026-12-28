// The score as a shape on the results: one piece per question, drawn in the
// units of the splash logo in index.html. js/config.js picks the shape.

const CX = 256;
const CY = 254;
const R  = 98;

// `gap` and `opening` are in radians; angles grow clockwise from the right.
const SHAPES = {
  // The logo's Q: the right answers fill it clockwise from the tail
  q:    { viewBox: '138 136 242 250', gap: 0.07, opening: 0.62, middle: Math.PI / 4 },
  // A ring from the top, right and wrong in the order they were answered
  ring: { viewBox: '144 142 224 224', gap: 0.09, opening: 0.09, middle: -Math.PI / 2 },
};

const TAIL = '<path class="score-tail" d="M312 291L377 354L347 384L283 321z" />';

const point = angle => `${(CX + R * Math.cos(angle)).toFixed(2)} ${(CY + R * Math.sin(angle)).toFixed(2)}`;

/** The arcs of `total` equal pieces, clockwise from the shape's opening. */
function arcs(total, { gap, opening, middle }) {
  const length = (2 * Math.PI - opening - gap * (total - 1)) / total;
  return Array.from({ length: total }, (_, i) => {
    const start = middle + opening / 2 + i * (length + gap);
    return `M${point(start)}A${R} ${R} 0 ${length > Math.PI ? 1 : 0} 1 ${point(start + length)}`;
  });
}

/** The SVG for `results`: true or false per question, in the order answered. */
export function scoreShape(results, name) {
  const shape   = SHAPES[name];
  const correct = results.filter(Boolean).length;
  const kind    = name === 'q'
    ? i => (i < correct ? 'on' : 'off')
    : i => (results[i] ? 'hit' : 'miss');
  const pieces = arcs(results.length, shape)
    .map((d, i) => `<path class="score-piece score-piece--${kind(i)}" d="${d}" />`)
    .join('');
  return `<svg class="score-shape score-shape--${name}" viewBox="${shape.viewBox}" aria-hidden="true">${pieces}${name === 'q' ? TAIL : ''}</svg>`;
}
