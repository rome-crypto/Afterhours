# Afterhours / Lower Manhattan

The planner is for a small group choosing a few evening stops, checking opening hours and sending a shareable plan. The map is the main surface, and the itinerary is the authoritative list of time, cost and changes. Venue details, walking times and hours remain marked as demonstration estimates.

| Reference | Applied | Left out |
| --- | --- | --- |
| [Wanderlog NYC](https://wanderlog.com/tp/58144/new-york-city-trip-planner) | The public planner shows choosing time separately from places and pairs the itinerary with mapped pins. | Full-screen photography, account flow, multi-day trip hierarchy. |
| [Citymapper New York](https://citymapper.com/nyc) | Time is an explicit input; interruptions sit by the affected route information. The web map did not load on the desktop capture. | Transit modes, live service claims and all-over brand color. |
| [Google Maps, Lower Manhattan](https://www.google.com/maps/@40.722,-73.988,15z) | Distinguish district names, road names and pins by weight and size. Keep zoom and recenter separate from the route. | Commercial POIs, remote tiles, turn-by-turn UI and search chrome. |
| [Mapbox Streets](https://www.mapbox.com/maps/streets) | Keep the local street grid legible with low-chroma strokes, haloed names and a clear point hierarchy. Reviewed the official desktop and mobile style previews. | Their tiles, SDK, map colors and hosted services. |

Use the language of a printed night guide: deep blue-green cartography (`#1a3037`), slate streets (`#46616a`), amber route marks (`#f5c66f`) and a pale mineral route sheet (`#edf2ec`). Space Grotesk stays for type and tabular times; the main heading is 24–32 px, body text is 14–16 px and map labels are 11–14 px. Spacing follows 4/8/12/16/24/32 px. Use square edge rules and 44 px controls, with elevation only for popups. Above 880 px, the planner sits beside the map. Mobile keeps map, route and venues in that order with jump links. Pressed filters, numbered stops, visible focus, written closing conflicts and explicit empty states make color supplementary. Map panning is immediate from the venue list and honors reduced motion.
