import roads from "./roads.json" with { type: "json" };
export const places = [
  [
    "Paper Moon",
    "Art",
    40.72421,
    -73.99413,
    17,
    22,
    45,
    12,
    "Printmaking & tiny zines",
  ],
  [
    "Red Lantern",
    "Food",
    40.72151,
    -73.98841,
    18,
    24,
    60,
    24,
    "Hand-pulled noodles",
  ],
  [
    "Side B",
    "Music",
    40.71871,
    -73.98668,
    20,
    27,
    90,
    18,
    "Vinyl listening room",
  ],
  [
    "Soft Serve",
    "Food",
    40.72648,
    -73.98552,
    17,
    24,
    30,
    8,
    "Black sesame ice cream",
  ],
  [
    "Blue Hour",
    "Art",
    40.72228,
    -73.99161,
    18,
    23,
    45,
    0,
    "Analog photography",
  ],
  [
    "Static Club",
    "Music",
    40.72108,
    -73.98459,
    21,
    28,
    90,
    22,
    "Late-night synth sets",
  ],
  [
    "Slow Motion",
    "Film",
    40.72703,
    -73.99244,
    19,
    25,
    100,
    16,
    "Independent short films",
  ],
  [
    "Neon Garden",
    "Art",
    40.71917,
    -73.99168,
    19,
    26,
    40,
    10,
    "Immersive light pieces",
  ],
  [
    "Luna Slice",
    "Food",
    40.72345,
    -73.98076,
    17,
    27,
    30,
    7,
    "Sicilian pizza by the slice",
  ],
  [
    "Lost Signal",
    "Film",
    40.71781,
    -73.98925,
    20,
    27,
    75,
    14,
    "Cult cinema screenings",
  ],
].map(([name, type, lat, lng, open, close, duration, price, note], id) => ({
  name,
  type,
  point: [lat, lng],
  open: open * 60,
  close: close * 60,
  duration,
  price,
  note,
  id,
}));
export const initial = { start: 1140, ids: [0, 1, 2] };
export const valid = (p) =>
  !!p &&
  Object.keys(p).length === 2 &&
  Number.isInteger(p.start) &&
  p.start >= 1020 &&
  p.start <= 1410 &&
  p.start % 30 === 0 &&
  Array.isArray(p.ids) &&
  p.ids.length <= 6 &&
  new Set(p.ids).size === p.ids.length &&
  p.ids.every((i) => Number.isInteger(i) && i >= 0 && i < places.length);
export const clock = (m) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const distance = (a, b) =>
  Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 84200);
const graph = new Map();
function vertex(point) {
  const key = point.join(",");
  if (!graph.has(key)) graph.set(key, { point, edges: [] });
  return graph.get(key);
}
for (const road of roads) {
  let prev;
  for (const point of road) {
    const node = vertex(point);
    if (prev) {
      const d = distance(prev.point, point);
      prev.edges.push([node, d]);
      node.edges.push([prev, d]);
    }
    prev = node;
  }
}
const stops = places.map((p) => {
  let best,
    meters = Infinity;
  for (const node of graph.values()) {
    const d = distance(node.point, p.point);
    if (d < meters) {
      best = node;
      meters = d;
    }
  }
  return best;
});
const cache = new Map();
export function leg(from, to) {
  const key = from + ":" + to;
  if (cache.has(key)) return cache.get(key);
  const a = stops[from],
    b = stops[to];
  const cost = new Map([[a, 0]]),
    via = new Map(),
    queue = new Set([a]);
  while (queue.size) {
    let head,
      min = Infinity;
    for (const n of queue) {
      const score = cost.get(n) + distance(n.point, b.point);
      if (score < min) {
        min = score;
        head = n;
      }
    }
    queue.delete(head);
    if (head === b) break;
    for (const [next, len] of head.edges) {
      const d = cost.get(head) + len;
      if (d < (cost.get(next) ?? Infinity)) {
        cost.set(next, d);
        via.set(next, head);
        queue.add(next);
      }
    }
  }
  const path = [places[to].point];
  if (cost.has(b)) for (let n = b; n; n = via.get(n)) path.unshift(n.point);
  path.unshift(places[from].point);
  const meters = Math.round(
    path.slice(1).reduce((sum, pt, i) => sum + distance(path[i], pt), 0),
  );
  const result = { path, meters, minutes: Math.ceil(meters / 75) };
  cache.set(key, result);
  return result;
}
export function summary({ start, ids }) {
  let end = start,
    walk = 0,
    total = 0,
    conflicts = 0;
  const rows = ids.map((id, i) => {
    const p = places[id];
    const minutes = i ? leg(ids[i - 1], id).minutes : 0;
    const arrival = end + minutes;
    const begin = Math.max(p.open, arrival);
    end = begin + p.duration;
    walk += minutes;
    total += p.price;
    if (end > p.close) conflicts++;
    return {
      id,
      minutes,
      begin,
      end,
      wait: begin - arrival,
      late: end > p.close,
    };
  });
  return { rows, walk, total, end, conflicts };
}
export function optimize(p) {
  let best = p,
    score = Infinity;
  function visit(ids, left) {
    if (!left.length) {
      const plan = { ...p, ids };
      const s = summary(plan);
      const rank = s.conflicts * 100000 + s.end * 10 + s.walk;
      if (rank < score) {
        score = rank;
        best = plan;
      }
    } else
      for (const id of left)
        visit(
          [...ids, id],
          left.filter((i) => i !== id),
        );
  }
  visit([], p.ids);
  return best;
}
