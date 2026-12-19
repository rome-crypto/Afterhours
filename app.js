import "@fontsource-variable/space-grotesk";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "./style.css";
import roads from "./roads.json" with { type: "json" };
import { places, initial, clock, summary, leg, optimize } from "./model";
import { restore, save, share, notice } from "./storage";
const $ = (id) => document.getElementById(id);
const venueIcons = {
  Art: '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="m4 14 4-5 3 3 2-2 4 4"/>',
  Food: '<path d="M5 3v5a2 2 0 0 0 4 0V3M7 3v14m7 0V3c-2 2-3 5-3 8h3"/>',
  Music: '<path d="M8 15V5l8-2v10"/><ellipse cx="5.5" cy="15" rx="2.5" ry="2"/><ellipse cx="13.5" cy="13" rx="2.5" ry="2"/>',
  Film: '<rect x="3" y="3" width="14" height="14" rx="1"/><path d="M6 3v14m8-14v14M3 8h3m8 0h3M3 12h3m8 0h3"/>',
};
const routeTime = (minutes) => clock(minutes) + (minutes >= 1440 ? " +1" : "");
let p = structuredClone(initial),
  filter = "All";
const center = [40.722, -73.988];
const map = L.map("map", {
  preferCanvas: true,
  zoomControl: false,
  scrollWheelZoom: false,
  zoomAnimation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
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
  color: "#46616a",
  weight: 1.7,
  opacity: 0.85,
  interactive: false,
}).addTo(map);
for (const [name, point] of [
  ["Nolita", [40.723, -73.995]],
  ["East Village", [40.7274, -73.984]],
  ["Lower East Side", [40.7158, -73.9828]],
  ["Chinatown", [40.715, -73.998]],
]) {
  L.marker(point, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({ className: "district", html: name, iconSize: [132, 16] }),
  }).addTo(map);
}
// Label anchors sampled from NYC Open Data street centerlines (inkn-q76z).
for (const [name, point] of [
  ["Bowery", [40.72408, -73.99255]],
  ["Broadway", [40.72812, -73.99450]],
  ["E Houston St", [40.72325, -73.98939]],
  ["Delancey St", [40.71772, -73.98495]],
  ["Canal St", [40.71633, -73.99562]],
  ["Allen St", [40.71562, -73.99209]],
  ["Lafayette St", [40.72195, -73.99744]],
]) {
  L.marker(point, {
    interactive: false,
    keyboard: false,
    icon: L.divIcon({ className: "street-label", html: name, iconSize: [90, 14] }),
  }).addTo(map);
}
const layer = L.layerGroup().addTo(map);
function fit() {
  const all = places.map((x) => x.point);
  map.fitBounds(all, {
    animate: false,
    paddingTopLeft: [32, 32],
    paddingBottomRight: [52, 40],
    maxZoom: 15.75,
  });
}
new ResizeObserver(() => map.invalidateSize({ animate: false, pan: false })).observe($("map"));
function button(parent, text, cls, fn, title = text) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.className = cls;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.dataset.control = title;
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
  const previous = document.activeElement;
  const previousStop = previous?.closest("[data-stop]")?.dataset.stop;
  const s = summary(p);
  $("start").value = p.start;
  $("end").textContent = p.ids.length ? routeTime(s.end) : "—";
  $("walk").textContent = s.walk + " min";
  $("total").textContent = "$" + s.total;
  $("sort").disabled = p.ids.length < 2;
  $("export").disabled = !p.ids.length;
  $("alert").textContent = s.conflicts
    ? "Closing time conflict — try an earlier start or a different order."
    : "";
  for (const id of ["filters", "places", "plan"]) $(id).replaceChildren();
  for (const type of ["All", ...Object.keys(venueIcons)]) {
    const filterButton = button($("filters"), type, "", () => {
      filter = type;
      render();
    });
    filterButton.setAttribute("aria-pressed", type === filter);
  }
  layer.clearLayers();
  const route = p.ids.slice(1).map((id, i) => leg(p.ids[i], id).path);
  if (route.length) {
    L.polyline(route, {
      weight: 8,
      color: "#19252b",
      interactive: false,
    }).addTo(layer);
    L.polyline(route, {
      weight: 4,
      color: "#f5c66f",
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
        html: chosen ? i + 1 : `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5">${venueIcons[v.type]}</svg>`,
        iconSize: [36, 36],
      }),
      zIndexOffset: chosen ? 1000 : 0,
    }).addTo(layer);
    marker.getElement()?.setAttribute("aria-label", chosen ? `Stop ${i + 1}: ${v.name}` : `${v.name}, ${v.type.toLowerCase()}`);
    if (chosen) marker.bindTooltip(v.name, {
      permanent: true,
      direction: "top",
      offset: [0, -18],
      className: "stop-label",
      opacity: 1,
    });
    const details = document.createElement("div");
    details.innerHTML = `<b>${v.name}</b><br>${v.note}<br>${clock(v.open)} – ${clock(v.close)} · $${v.price}`;
    button(details, chosen ? "Remove" : "Add stop", "bright", () => toggle(v.id));
    marker.bindPopup(details);
    marker.on("popupopen", () => {
      if (document.activeElement === marker.getElement()) details.querySelector("button").focus();
    });
    if (chosen || (filter !== "All" && v.type !== filter)) continue;
    const card = document.createElement("div");
    card.className = "venue";
    card.innerHTML = `<div class="venue-copy"><small>${v.type} · ${clock(v.open)} – ${clock(v.close)} · $${v.price}</small><h3>${v.name}</h3><p>${v.note}</p></div>`;
    const actions = document.createElement("div");
    actions.className = "actions";
    button(actions, "Map", "", () => {
      jumpTo("map-section");
      map.panTo(v.point, { animate: false });
      marker.openPopup();
      details.querySelector("button").focus({ preventScroll: true });
    }, "Show " + v.name + " on map");
    button(actions, "Add", "add", () => toggle(v.id), "Add " + v.name);
    card.append(actions);
    $("places").append(card);
  }
  if (!$("places").children.length)
    $("places").textContent = "All matching venues are on your route.";
  if (!p.ids.length) {
    $("plan").innerHTML = '<li class="empty">Add a stop from Discover or select a map marker.</li>';
  }
  for (const [i, row] of s.rows.entries()) {
    const v = places[row.id],
      item = document.createElement("li");
    item.className = "stop";
    item.dataset.stop = v.id;
    if (i) item.innerHTML = `<small class="walk-leg">${row.minutes} min walk</small>`;
    item.insertAdjacentHTML("beforeend", `<div class="stoprow"><span class="stop-number" aria-hidden="true">${i + 1}</span><div class="stop-copy"><h3>${v.name}</h3><p>${routeTime(row.begin)} – ${routeTime(row.end)} · $${v.price}</p></div></div>`);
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
        `<small class="stop-note">Wait ${row.wait} min until opening</small>`,
      );
    if (row.late)
      item.insertAdjacentHTML(
        "beforeend",
        `<small class="stop-note late">Closing conflict · closes at ${clock(v.close)}</small>`,
      );
    $("plan").append(item);
  }
  if (previous && !previous.isConnected) {
    const matching = [...document.querySelectorAll("button[data-control]:not(:disabled)")].find(
      (control) => control.dataset.control === previous.dataset.control,
    );
    const adjacent = previousStop === undefined ? null : document.querySelector(`[data-stop="${previousStop}"] button:not(:disabled)`);
    const fallback = previousStop === undefined ? document.querySelector("#places .add") || $("discover") : $("route");
    (matching || adjacent || fallback).focus({ preventScroll: true });
  }
}
function jumpTo(id) {
  const section = $(id);
  section.focus({ preventScroll: true });
  section.scrollIntoView();
}
for (const control of document.querySelectorAll("[data-jump]")) {
  control.onclick = () => jumpTo(control.dataset.jump);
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
        `${r.minutes} min walk · ${r.wait} min wait · ${routeTime(r.begin)}–${routeTime(r.end)} ${places[r.id].name}${r.late ? " (closing time conflict)" : ""}`,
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
