import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

let activeMap: maplibregl.Map | null = null;
let activeMarker: maplibregl.Marker | null = null;

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=14`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    const data = (await res.json()) as {
      address?: {
        suburb?: string;
        neighbourhood?: string;
        city_district?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
      };
      display_name?: string;
    };
    const a = data.address;
    if (a) {
      const local = a.suburb || a.neighbourhood || a.city_district || a.town || a.village;
      const city = a.city || a.state;
      if (local && city && local !== city) return `${local}, ${city}`;
      if (local || city) return String(local || city);
    }
    if (data.display_name) return data.display_name.split(',').slice(0, 2).join(',').trim();
  } catch {
    // Fallback to coords
  }
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

export async function searchAreaOSM(
  query: string
): Promise<Array<{ name: string; lat: number; lng: number }>> {
  if (!query.trim()) return [];
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=5&q=${encodeURIComponent(query)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return [];
    const arr = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
    return arr.map((x) => ({
      name: x.display_name.split(',').slice(0, 2).join(',').trim(),
      lat: Number(x.lat),
      lng: Number(x.lon),
    }));
  } catch {
    return [];
  }
}

export function mountLocationMap(
  container: HTMLElement,
  lat: number,
  lng: number,
  radiusKm: number,
  onPick?: (coords: { lat: number; lng: number }) => void
): void {
  if (activeMap) {
    activeMap.remove();
    activeMap = null;
    activeMarker = null;
  }

  const zoom = radiusKm <= 2 ? 14 : radiusKm <= 5 ? 12.5 : radiusKm <= 15 ? 11 : 9.8;

  const map = new maplibregl.Map({
    container,
    center: [lng, lat],
    zoom,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: 'osm-tiles',
          type: 'raster',
          source: 'osm',
          minzoom: 0,
          maxzoom: 19,
        },
      ],
    },
  });

  const el = document.createElement('div');
  el.style.cssText =
    'width:22px;height:22px;border-radius:50%;background:#FFC400;border:3px solid #111;box-shadow:0 3px 10px rgba(0,0,0,0.35);';

  const marker = new maplibregl.Marker({ element: el, draggable: true })
    .setLngLat([lng, lat])
    .addTo(map);

  marker.on('dragend', () => {
    const pos = marker.getLngLat();
    onPick?.({ lat: pos.lat, lng: pos.lng });
  });

  map.on('click', (e: maplibregl.MapMouseEvent) => {
    marker.setLngLat([e.lngLat.lng, e.lngLat.lat]);
    onPick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
  });

  activeMap = map;
  activeMarker = marker;
}

export function updateMapZoom(radiusKm: number, lat?: number, lng?: number): void {
  if (!activeMap) return;
  const zoom = radiusKm <= 2 ? 14 : radiusKm <= 5 ? 12.5 : radiusKm <= 15 ? 11 : 9.8;
  activeMap.easeTo({
    center: typeof lat === 'number' && typeof lng === 'number' ? [lng, lat] : activeMap.getCenter(),
    zoom,
    duration: 350,
  });
  if (activeMarker && typeof lat === 'number' && typeof lng === 'number') {
    activeMarker.setLngLat([lng, lat]);
  }
}
