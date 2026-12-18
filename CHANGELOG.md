# Changelog

## [1.2.0] - 2026-12-18

### Added
- **Get Notified** switch: alerts for new M4+ quakes, even when the app is closed (Web Push). A free Cloudflare Worker checks USGS every minute and sends alerts through Firebase Cloud Messaging.
- Alerts show the place and, when location is on, how far it is from you. The distance is worked out on your device from a saved location, which is removed when you turn Get Notified off.
- Test display button for a dummy quake, shown only when the page is opened with `?test`.
- `worker/`, `assets/js/alerts.js`, `assets/js/push.js` and `.gitignore`, with tests.

### Changed
- Alerts are limited to M4+ (`ALERT_MIN_MAG`). EMSC only reports below M4, so alerts use USGS only.
- The Worker only accepts sign-ups from the live site and keeps its keys as encrypted secrets.
- Button labels now use title case: Reset View, Plate Boundaries, Update my Location.
- README, privacy text and Content Security Policy updated for Firebase and the Worker.

## [1.1.0] - 2026-12-10

### Added
- Quakes are now limited to PAGASA's official Philippine Area of Responsibility (PAR), a six-corner outline: 25°N 120°E, 25°N 135°E, 5°N 135°E, 5°N 115°E, 15°N 115°E and 21°N 120°E. PHIVOLCS publishes no area of its own, so PAGASA's is used.
- `pointInPolygon` helper in `utils.js` and `filterByPar` in `quakes.js`, with tests.
- `PAR_POLYGON` setting in `config.js`.

### Changed
- The dashed outline on the map is now the PAR polygon instead of a rectangle.
- The area requested from USGS and EMSC is now the box around the PAR (5–25°N, 115–135°E), replacing the old 4–21°N, 116–135°E square. Quakes outside the real PAR outline are dropped after fetching.
- Service worker cache renamed to `quakesph-v1.1.0` so installed copies pick up the new files.

### Removed
- Quakes in the old square that fall outside the PAR (for example, south of 5°N) are no longer shown.

## [1.0.0]

### Added
- Initial release: live Philippine earthquake map and list using USGS and EMSC data, time and magnitude filters, three map styles, plate boundaries layer, distance to the latest quake, auto-refresh, and offline-capable PWA.

[1.2.0]: https://github.com/juliusalfeche/quakesph/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/juliusalfeche/quakesph/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/juliusalfeche/quakesph/releases/tag/v1.0.0
