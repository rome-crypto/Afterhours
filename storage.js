import { valid } from "./model";
const key = location.pathname + "-v1";
export function notice(text) {
  const t = document.querySelector("output");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => (t.hidden = true), 3500);
}
export async function restore(fallback) {
  try {
    const id = new URLSearchParams(location.search).get("id");
    const value = location.hash
      ? JSON.parse(decodeURIComponent(location.hash.slice(1)))
      : id
        ? (
            await (
              await fetch("./api/projects/" + encodeURIComponent(id))
            ).json()
          ).project
        : JSON.parse(localStorage.getItem(key));
    if (valid(value)) return value;
    if (id || location.hash) notice("Invalid link — loaded the example");
  } catch {
    notice("Could not restore project");
  }
  return fallback;
}
export function save(value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    history.replaceState(null, "", location.pathname);
    notice("Saved on this device");
  } catch {
    notice("Storage unavailable — use Share");
  }
}
export async function share(value) {
  const link = new URL(location.pathname, location.origin);
  try {
    if (!import.meta.env.DEV && location.hostname !== "rome-crypto.github.io") {
      const response = await fetch("./api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      if (!response.ok) throw Error();
      link.searchParams.set("id", (await response.json()).id);
    } else throw Error();
  } catch {
    link.hash = encodeURIComponent(JSON.stringify(value));
  }
  try {
    await navigator.clipboard.writeText(link.href);
    notice("Link copied — anyone with it can view");
  } catch {
    prompt("Copy this link", link.href);
  }
}
