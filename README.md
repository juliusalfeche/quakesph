# 🌋 QuakesPH

**Live earthquake tracker for the Philippines.** See the latest quakes on an interactive map, filter by time and magnitude, and check how far the latest one was from you.

👉 **Live site:** https://juliusalfeche.github.io/quakesph/

![QuakesPH](assets/images/cover.png)

## Features

- **Two data sources, one clean list.** USGS is the main source; EMSC fills in the smaller quakes (below M4). The same quake reported by both is shown once.
- **Philippine Area of Responsibility (PAR).** Only quakes inside PAGASA's PAR outline are shown, and the dashed outline on the map is the PAR itself. PHIVOLCS does not publish an area of its own, so PAGASA's is used (corners: 25°N 120°E, 25°N 135°E, 5°N 135°E, 5°N 115°E, 15°N 115°E, 21°N 120°E). The area is set in `assets/js/config.js`.
- **Interactive map** with circles sized and colored by magnitude, and a pulsing ring on the latest quake. If your device is set to *reduce motion*, the ring fades gently instead of pulsing.
- **Filters:** last hour / day / week / month, and All / M4+ / M5+ / M6+ / M7+. Your choices are remembered on your device.
- **Three map styles, no API key needed:** Dark (Esri Dark Gray), Satellite (Esri imagery) and Streets (OpenStreetMap).
- **Plate Boundaries** layer (on or off), to show where the Philippines sits on the Pacific Ring of Fire.
- **Distance to the latest quake.** Tap *Show my distance*. Your location is used only in your browser. The app remembers only that you chose to share it (not where you are), so it finds you again on your next visit if your browser still allows it. It is never sent anywhere. With Get Notified on, it is saved on your device to show distances, and removed when you turn Get Notified off.
- **Get Notified: alerts for M4+ quakes**, even when the app is closed, with "n km from you" when location is on. Free to run: a Cloudflare Worker checks USGS every minute and Firebase Cloud Messaging delivers. iPhone needs the app added to the Home Screen first. Alerts follow the data, so they arrive minutes after a quake. This is not early warning.
- **Updates every minute** (pauses while the tab is hidden).
- **Installable** as an app (PWA) on Android, iOS and desktop. The app opens offline; live quakes need a connection.
- **Accessible:** keyboard friendly, screen reader labels, visible focus, respects "reduce motion".

## Magnitude colors

| Class | Magnitude | Color |
|---|---|---|
| Minor | below 4 | blue |
| Light | 4 – 4.9 | yellow |
| Moderate | 5 – 5.9 | orange |
| Strong | 6 – 6.9 | red |
| Major | 7 and above | purple |

## Project structure

```
quakesph/
├── index.html
├── sw.js                 offline support
├── manifest.json         app install info
├── assets/
│   ├── css/style.css     all styling and the color palette
│   ├── js/
│   │   ├── config.js     settings: refresh time, colors, map limits
│   │   ├── utils.js      distance, dates, safe links
│   │   ├── quakes.js     cleans and merges the data
│   │   ├── api.js        talks to USGS and EMSC
│   │   ├── alerts.js     alert text and new-quake detection
│   │   ├── push.js       sign-up for push alerts (Firebase)
│   │   ├── map.js        everything Leaflet (map, markers, layers)
│   │   ├── ui.js         draws the list, tiles and popups
│   │   └── main.js       connects everything
│   ├── data/plates-ph.json
│   ├── icons/            logo and app icons
│   └── images/cover.png  social preview image
├── worker/               free Cloudflare Worker that sends the alerts
├── tests/                automatic tests for the data logic
└── README.md, LICENSE
```

## Security and privacy

- No cookies, no analytics and no user accounts. The map and quake data need no API keys.
- If you turn Get Notified on, Google Firebase Cloud Messaging creates an ID for your app install to deliver them, and our Cloudflare Worker passes it to Firebase to subscribe or unsubscribe you.
- A strict **Content Security Policy** limits what the page can load and connect to.
- Outside code: **Leaflet 1.9.4**, pinned and verified with an integrity hash, and the **Firebase 13.4.0** SDK (loaded only for Alerts), pinned to an exact version.
- Text from outside servers is always inserted as plain text, and links are only allowed to USGS over https.
- Map tiles come from Esri and OpenStreetMap, so those services see your IP address when tiles load (the same as any website with a map).

- The alert Worker only accepts sign-ups from this site, keeps its keys as encrypted secrets, and never receives your location.

## Data and credits

- Alerts: [Cloudflare Workers](https://workers.cloudflare.com/) and [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging)
- Earthquakes: [USGS](https://earthquake.usgs.gov/) and [EMSC-CSEM](https://www.seismicportal.eu/)
- Plate boundaries: Peter Bird (2003), *An updated digital model of plate boundaries*
- Maps: [Esri](https://www.esri.com/) and [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Map library: [Leaflet](https://leafletjs.com/)

## Disclaimer

QuakesPH is for information only and is **not an official warning system**. Data can be late, incomplete or revised. For official bulletins, see [PHIVOLCS](https://earthquake.phivolcs.dost.gov.ph/).

## License

MIT. See [LICENSE](LICENSE).
