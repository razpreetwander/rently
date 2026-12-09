import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

let activeMap: maplibregl.Map | null = null;
let activeMarker: maplibregl.Marker | null = null;
let activeCircleData: { lat: number; lng: number; km: number } | null = null;

function createCircleGeoJSON(lat: number, lng: number, radiusKm: number, points = 64) {
  const coords: [number, number][] = [];
  const earthR = 6371;
  const d = Math.max(0.2, radiusKm) / earthR;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;

  for (let i = 0; i <= points; i++) {
    const brng = (2 * Math.PI * i) / points;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(d) + Math.cos(latRad) * Math.sin(d) * Math.cos(brng)
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(brng) * Math.sin(d) * Math.cos(latRad),
        Math.cos(d) - Math.sin(latRad) * Math.sin(pLat)
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'Polygon' as const,
          coordinates: [coords],
        },
      },
    ],
  };
}

function zoomForRadius(km: number): number {
  if (km <= 1) return 13.8;
  if (km <= 3) return 12.4;
  if (km <= 5) return 11.6;
  if (km <= 10) return 10.6;
  if (km <= 25) return 9.3;
  return 8.3;
}

function applyCircleLayer(map: maplibregl.Map, lat: number, lng: number, km: number) {
  const geo = createCircleGeoJSON(lat, lng, km);
  const src = map.getSource('radius-circle') as maplibregl.GeoJSONSource | undefined;
  if (src) {
    src.setData(geo);
  } else {
    map.addSource('radius-circle', { type: 'geojson', data: geo });
    map.addLayer({
      id: 'radius-fill',
      type: 'fill',
      source: 'radius-circle',
      paint: {
        'fill-color': '#FFC400',
        'fill-opacity': 0.22,
      },
    });
    map.addLayer({
      id: 'radius-stroke',
      type: 'line',
      source: 'radius-circle',
      paint: {
        'line-color': '#111111',
        'line-width': 2,
      },
    });
  }
}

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

  activeCircleData = { lat, lng, km: radiusKm };

  const map = new maplibregl.Map({
    container,
    center: [lng, lat],
    zoom: zoomForRadius(radiusKm),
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

  map.on('load', () => {
    if (activeCircleData) {
      applyCircleLayer(map, activeCircleData.lat, activeCircleData.lng, activeCircleData.km);
    }
  });

  const updatePoint = (newLat: number, newLng: number) => {
    marker.setLngLat([newLng, newLat]);
    const km = activeCircleData?.km || radiusKm;
    activeCircleData = { lat: newLat, lng: newLng, km };
    if (map.isStyleLoaded()) {
      applyCircleLayer(map, newLat, newLng, km);
    }
    onPick?.({ lat: newLat, lng: newLng });
  };

  marker.on('dragend', () => {
    const pos = marker.getLngLat();
    updatePoint(pos.lat, pos.lng);
  });

  map.on('click', (e: maplibregl.MapMouseEvent) => {
    updatePoint(e.lngLat.lat, e.lngLat.lng);
  });

  activeMap = map;
  activeMarker = marker;
}

export function updateMapZoom(radiusKm: number, lat?: number, lng?: number): void {
  if (!activeMap) return;
  const center = activeMap.getCenter();
  const cLat = typeof lat === 'number' ? lat : center.lat;
  const cLng = typeof lng === 'number' ? lng : center.lng;

  activeCircleData = { lat: cLat, lng: cLng, km: radiusKm };
  if (activeMap.isStyleLoaded()) {
    applyCircleLayer(activeMap, cLat, cLng, radiusKm);
  }
  if (activeMarker) {
    activeMarker.setLngLat([cLng, cLat]);
  }
  activeMap.easeTo({
    center: [cLng, cLat],
    zoom: zoomForRadius(radiusKm),
    duration: 350,
  });
}
