import test from "node:test";
import assert from "node:assert/strict";
import {
  valid,
  initial,
  clock,
  leg,
  places,
  summary,
  optimize,
} from "./model.js";
test("all pairs have street paths in both directions", () => {
  for (const a of places)
    for (const b of places)
      if (a !== b) {
        const r = leg(a.id, b.id);
        assert(r.path.length > 3, `${a.name} to ${b.name}`);
        assert.equal(r.meters, leg(b.id, a.id).meters);
      }
});
test("opening times, closing conflicts and midnight rollover", () => {
  assert.equal(summary({ start: 1020, ids: [5] }).rows[0].wait, 240);
  const s = summary({ start: 1410, ids: [0] });
  assert.equal(s.conflicts, 1);
  assert.equal(clock(s.end), "00:15");
  assert(!valid({ ...initial, ids: [0, 0] }));
  assert(!valid({ ...initial, ids: [0, 1, 2, 3, 4, 5, 6] }));
});
test("reorder fixes a late arrival without losing stops", () => {
  const p = { start: 1200, ids: [5, 0] };
  assert.equal(summary(p).conflicts, 1);
  const best = optimize(p);
  assert.deepEqual(best.ids, [0, 5]);
  assert.equal(summary(best).conflicts, 0);
  assert.equal(summary(best).total, 34);
});
