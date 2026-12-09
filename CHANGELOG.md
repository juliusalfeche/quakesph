# Changelog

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

[1.1.0]: https://github.com/juliusalfeche/quakesph/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/juliusalfeche/quakesph/releases/tag/v1.0.0
