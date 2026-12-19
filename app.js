import "@fontsource-variable/space-grotesk";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "./style.css";
import roads from "./roads.json" with { type: "json" };
import { places, initial, clock, summary, leg, optimize } from "./model";
import { restore, save, share, notice } from "./storage";
const $ = (id) => document.getElementById(id);
const symbols = { Art: "✳", Food: "◒", Music: "♫", Film: "◩" };
let p = structuredClone(initial),
  filter = "All";
const center = [40.722, -73.988];
const map = L.map("map", {
  preferCanvas: true,
  zoomControl: false,
  scrollWheelZoom: false,
  zoomSnap: 0.25,
  minZoom: 13.5,
  maxZoom: 17,
  maxBounds: [
    [40.706, -74.012],
    [40.74, -73.966],
  ],
}).setView(center, 15);
map.attributionControl.setPrefix(false);
map.attributionControl.addAttribution(
  '<a href="https://data.cityofnewyork.us/d/inkn-q76z">NYC Open Data</a> · Leaflet',
);
L.control.zoom({ position: "topright" }).addTo(map);
L.polyline(roads, {
  color: "#443657",
  weight: 5,
  opacity: 0.75,
  interactive: false,
}).addTo(map);
L.polyline(roads, { color: "#2a2339", weight: 3, interactive: false }).addTo(
  map,
);
for (const [name, point] of [
  ["NOLITA", [40.723, -73.995]],
  ["EAST VILLAGE", [40.728, -73.984]],
  ["LOWER EAST SIDE", [40.716, -73.985]],
  ["BOWERY", [40.7258, -73.991]],
  ["CHINATOWN", [40.716, -73.998]],
]) {
  L.marker(point, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({ className: "district", html: name, iconSize: [160, 16] }),
  }).addTo(map);
}
const layer = L.layerGroup().addTo(map);
function fit() {
  const all = places.map((x) => x.point);
  map.fitBounds(all, {
    animate: false,
    paddingTopLeft: [42, 103],
    paddingBottomRight: [49, 51],
    maxZoom: 15.75,
  });
}
new ResizeObserver(() => {
  map.invalidateSize();
  fit();
}).observe($("map"));
function button(parent, text, cls, fn, title = text) {
  const b = document.createElement("button");
  b.textContent = text;
  b.className = cls;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.onclick = fn;
  parent.append(b);
  return b;
}
function toggle(id) {
  if (p.ids.includes(id)) p.ids = p.ids.filter((i) => i !== id);
  else if (p.ids.length === 6)
    return notice("Six stops maximum — remove one first");
  else p.ids.push(id);
  render();
}
function render() {
  const s = summary(p);
  $("start").value = p.start;
  $("end").textContent = p.ids.length
    ? clock(s.end) + (s.end >= 1440 ? " +1" : "")
    : "—";
  $("walk").textContent = s.walk + " min";
  $("total").textContent = "$" + s.total;
  $("sort").disabled = p.ids.length < 2;
  $("export").disabled = !p.ids.length;
  $("alert").textContent = s.conflicts
    ? "Closing time conflict — try an earlier start or a different order."
    : "";
  for (const id of ["filters", "places", "plan"]) $(id).replaceChildren();
  for (const type of ["All", ...Object.keys(symbols)])
    button($("filters"), type, type === filter ? "selected" : "", () => {
      filter = type;
      render();
    });
  layer.clearLayers();
  const route = p.ids.slice(1).map((id, i) => leg(p.ids[i], id).path);
  if (route.length) {
    L.polyline(route, {
      weight: 12,
      color: "#dbff62",
      opacity: 0.14,
      interactive: false,
    }).addTo(layer);
    L.polyline(route, {
      weight: 4,
      color: "#daff60",
      interactive: false,
    }).addTo(layer);
  }
  for (const v of places) {
    const i = p.ids.indexOf(v.id),
      chosen = i >= 0;
    if (!chosen && filter !== "All" && v.type !== filter) continue;
    const marker = L.marker(v.point, {
      title: v.name,
      icon: L.divIcon({
        className: "pin " + (chosen ? "active" : ""),
        html: chosen ? i + 1 : symbols[v.type],
        iconSize: [36, 36],
      }),
      zIndexOffset: chosen ? 1000 : 0,
    }).addTo(layer);
    const details = document.createElement("div");
    details.innerHTML = `<b>${v.name}</b><br>${v.note}<br>${clock(v.open)} – ${clock(v.close)} · $${v.price}`;
    button(details, chosen ? "Remove" : "Add stop", "bright", () =>
      toggle(v.id),
    );
    marker.bindPopup(details);
    if (chosen || (filter !== "All" && v.type !== filter)) continue;
    const card = document.createElement("div");
    card.className = "card " + v.type;
    card.innerHTML = `<div class="poster"><span>${symbols[v.type]}</span><small>${v.type}</small></div><b>${v.name}</b><div>${v.note}</div><small>${clock(v.open)} – ${clock(v.close)} · $${v.price}</small>`;
    button(card, "+", "add", () => toggle(v.id), "Add " + v.name);
    card.querySelector(".poster").onclick = () => {
      map.panTo(v.point);
      marker.openPopup();
    };
    $("places").append(card);
  }
  if (!$("places").children.length)
    $("places").textContent = "All matching venues are on your route.";
  if (!p.ids.length)
    $("plan").textContent = "Add a stop from Discover or tap a map marker.";
  for (const [i, row] of s.rows.entries()) {
    const v = places[row.id],
      item = document.createElement("div");
    item.className = "stop";
    if (i) item.innerHTML = `<small>┊ &nbsp; ${row.minutes} min walk</small>`;
    item.innerHTML += `<div class="stoprow"><em>${i + 1}</em><div><b>${v.name}</b><div>${clock(row.begin)} – ${clock(row.end)} · $${v.price}</div></div></div>`;
    const actions = document.createElement("div");
    actions.className = "actions";
    function move(d) {
      [p.ids[i], p.ids[i + d]] = [p.ids[i + d], p.ids[i]];
      render();
    }
    button(
      actions,
      "↑",
      "up",
      () => move(-1),
      "Move " + v.name + " earlier",
    ).disabled = i === 0;
    button(
      actions,
      "↓",
      "down",
      () => move(1),
      "Move " + v.name + " later",
    ).disabled = i === p.ids.length - 1;
    button(actions, "×", "remove", () => toggle(v.id), "Remove " + v.name);
    item.querySelector(".stoprow").append(actions);
    if (row.wait)
      item.insertAdjacentHTML(
        "beforeend",
        `<small>Wait ${row.wait} min until opening</small>`,
      );
    if (row.late)
      item.insertAdjacentHTML(
        "beforeend",
        `<small class="late">Closes at ${clock(v.close)}</small>`,
      );
    $("plan").append(item);
  }
}
for (let m = 1020; m <= 1410; m += 30) $("start").add(new Option(clock(m), m));
$("start").onchange = (e) => {
  p.start = Number(e.target.value);
  render();
};
$("clear").onclick = () => {
  p.ids = [];
  render();
};
$("sort").onclick = () => {
  const prev = p.ids.join();
  p = optimize(p);
  render();
  notice(
    prev === p.ids.join()
      ? "Already the best order"
      : "Reordered for opening hours and finish time",
  );
};
$("save").onclick = () => save(p);
$("share").onclick = () => share(p);
$("fit").onclick = fit;
$("export").onclick = () => {
  const s = summary(p);
  const text = [
    "Afterhours / NYC — fictional itinerary",
    ...s.rows.map(
      (r) =>
        `${r.minutes} min walk · ${r.wait} min wait · ${clock(r.begin)}–${clock(r.end)} ${places[r.id].name}${r.late ? " (closing time conflict)" : ""}`,
    ),
    `Total: $${s.total} per person · ${s.walk} min walking`,
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text.join("\n")], { type: "text/plain" }),
  );
  a.download = "Afterhours.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
restore(p).then((value) => {
  p = value;
  render();
  fit();
});
