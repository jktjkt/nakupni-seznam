# Shopping list

This is vibe-coded personal slop.
It is a shopping list for exactly one household, written by an AI and barely looked at by a human.
There is no support, no roadmap and nothing to see here.
Please move along.

## Notes to self

- It is a static page with no server and no build step, and the UI is in Czech.
- The list lives in `localStorage` on the device.
- A list can be shared as text or as a link (`?z=...`, compressed and with a checksum), which offers to add to or replace the current list when opened.
- On iOS, the home screen app does not share storage with Safari and links always open in Safari.
  To move a list into the app, use "Kopírovat odkaz" (copy link) in Safari and "Vložit ze schránky" (paste from clipboard) in the app.
- The service worker is there only so that the app opens without a signal in the shop.
- When changing any file the app serves, bump `CACHE` in `sw.js` and `VERSION` in `index.html`.
- If an old version is stuck, use "Vynutit aktualizaci" (force update) in the ⋯ menu, which drops the service worker and its cache and reloads the page.
- It is deployed by GitHub Pages from the root of the `master` branch, at <https://nakup.kundratovi.cz/>.
- The list belongs to one exact address, so `http://`, `https://` and any other domain each have their own.
- The checks in `tests/` need Node.js and Google Chrome, and each file starts with how to run it.
- `tools/render.mjs` renders the PNG icons and the link preview image.
