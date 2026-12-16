// The camera of the zoom video's LAST frame, and the maths to draw things exactly where the video
// shows them. At the end of the zoom the camera looks straight down at 80.7 degrees east,
// 22.6 degrees north, and the globe is 1595 pixels in radius in a 1920 x 1080 frame.
export const FRAME_W = 1920;
export const FRAME_H = 1080;
export const LON0 = 80.7;
export const LAT0 = 22.6;
export const RADIUS = 1595.3105;

const rad = (degrees) => (degrees * Math.PI) / 180;
const SIN_P0 = Math.sin(rad(LAT0));
const COS_P0 = Math.cos(rad(LAT0));

// Where a place on Earth lands in the 1920 x 1080 frame.
export function project(lon, lat) {
  const l = rad(lon - LON0);
  const p = rad(lat);
  const x = Math.cos(p) * Math.sin(l);
  const y = COS_P0 * Math.sin(p) - SIN_P0 * Math.cos(p) * Math.cos(l);
  const facingUs = SIN_P0 * Math.sin(p) + COS_P0 * Math.cos(p) * Math.cos(l) > 0;
  return { x: FRAME_W / 2 + RADIUS * x, y: FRAME_H / 2 - RADIUS * y, visible: facingUs };
}

// A GeoJSON polygon, or several, as one SVG path in frame coordinates.
export function geometryToPath(geometry) {
  const polygons = geometry.type === "MultiPolygon" ? geometry.coordinates : [geometry.coordinates];
  let d = "";
  for (const polygon of polygons) {
    for (const ring of polygon) {
      let started = false;
      for (const [lon, lat] of ring) {
        const point = project(lon, lat);
        if (!point.visible) continue; // the far side of the planet is not drawn
        d += `${started ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
        started = true;
      }
      if (started) d += "Z";
    }
  }
  return d;
}