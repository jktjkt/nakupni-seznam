# Nákupní seznam

Minimalistický nákupní seznam jako PWA, bez serveru a bez sestavování.
Data zůstávají v `localStorage` v zařízení.

Seznam jde poslat jako text nebo jako odkaz (`#l=...`), který ho po otevření nabídne přidat nebo nahradit.

Aktualizaci aplikace lze vynutit v sekci „Další“ tlačítkem „Vynutit aktualizaci aplikace“.
Odregistruje service worker, smaže cache a načte stránku znovu.

Při změně souborů zvyšte `CACHE` v `sw.js` a `VERSION` v `index.html`.

Nasazení: GitHub Pages z větve `master`, kořen repozitáře.
