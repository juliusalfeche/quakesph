// All the settings in one place. Change things here, not deep inside the code.

export const START_YEAR = 2025;           // first year, for the copyright line
export const REFRESH_MS = 60_000;         // auto-refresh every minute
export const FETCH_TIMEOUT_MS = 15_000;   // give up on a slow data source after 15 s
export const ALERT_MIN_MAG = 4;          // notify for quakes of this magnitude and up
export const LIST_PAGE_SIZE = 50;         // quakes shown before "Show more"

// Philippine Area of Responsibility (PAR), as defined by PAGASA, as [lat, lon] corners.
// PHIVOLCS publishes no area of its own for earthquake monitoring, so PAGASA's PAR is used.
// Source: https://www.pagasa.dost.gov.ph/learning-tools/philippine-area-of-responsibility
export const PAR_POLYGON = [
    [25, 120], [25, 135], [5, 135], [5, 115], [15, 115], [21, 120]
];

// The seismic networks only accept a rectangle, so we ask for the box around the PAR
// and then drop every quake that falls outside the real PAR outline.
export const PH_BOUNDS = {
    south: Math.min(...PAR_POLYGON.map((p) => p[0])),
    north: Math.max(...PAR_POLYGON.map((p) => p[0])),
    west: Math.min(...PAR_POLYGON.map((p) => p[1])),
    east: Math.max(...PAR_POLYGON.map((p) => p[1]))
};

// Where the map starts, and how far people can pan.
export const MAP_VIEW = [[4.2, 116.5], [21.2, 127.2]];
export const MAP_LIMITS = [[-2, 108], [28, 145]];

export const PERIODS = {
    hour: { label: 'Last hour', ms: 60 * 60 * 1000 },
    day: { label: 'Last day', ms: 24 * 60 * 60 * 1000 },
    week: { label: 'Last week', ms: 7 * 24 * 60 * 60 * 1000 },
    month: { label: 'Last month', ms: 30 * 24 * 60 * 60 * 1000 }
};

// Magnitude classes. "min" is inclusive, so 4.0 counts as Light.
export const MAG_CLASSES = [
    { key: 'major', label: 'Major', min: 7, color: '#e040fb' },
    { key: 'strong', label: 'Strong', min: 6, color: '#ff5252' },
    { key: 'moderate', label: 'Moderate', min: 5, color: '#ff9800' },
    { key: 'light', label: 'Light', min: 4, color: '#ffd54f' },
    { key: 'minor', label: 'Minor', min: -Infinity, color: '#5dade2' }
];

// Only links to these hosts are ever shown (protects against bad data).
export const TRUSTED_LINK_HOSTS = ['earthquake.usgs.gov'];

export const DEFAULTS = { period: 'day', minMag: '0', basemap: 'dark', plates: true };
