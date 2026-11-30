'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl, { type Map as MapLibreMap, type Marker as MapLibreMarker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Crosshair, Layers, LocateFixed } from 'lucide-react';
import type { MapConfig, MapMarker, MapResponse } from '@/lib/types';
import { categoryColor, categoryLabel, statusLabel } from '@/lib/constants';
import { formatDate } from '@/lib/utils';

interface CityMapProps {
  data?: MapResponse;
  config: MapConfig;
  height?: number;
  selectable?: boolean;
  selected?: [number, number] | null;
  onPickLocation?: (longitude: number, latitude: number) => void;
  onMarkerClick?: (marker: MapMarker) => void;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char);
}

function popupHtml(marker: MapMarker): string {
  return `<div style="padding:14px 16px;min-width:210px;font-family:inherit">
    <p style="margin:0 0 4px;font-size:10px;font-weight:700;letter-spacing:.08em;color:#0891b2">${escapeHtml(marker.reference)}</p>
    <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0f2b4c">${escapeHtml(marker.title)}</p>
    <p style="margin:0 0 4px;font-size:11px;color:#475569">${escapeHtml(categoryLabel(marker.category))} · ${escapeHtml(statusLabel(marker.status))}</p>
    <p style="margin:0;font-size:10px;color:#94a3b8">${formatDate(marker.created_at)}${marker.is_demo_data ? ' · Demo data' : ''}</p>
  </div>`;
}

export function CityMap({
  data,
  config,
  height = 520,
  selectable = false,
  selected,
  onPickLocation,
  onMarkerClick,
}: CityMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<MapLibreMarker | null>(null);
  const clickHandlerRef = useRef<((event: maplibregl.MapMouseEvent) => void) | null>(null);
  const dataRef = useRef(data);
  const markerClickRef = useRef(onMarkerClick);
  const pickRef = useRef(onPickLocation);
  dataRef.current = data;
  markerClickRef.current = onMarkerClick;
  pickRef.current = onPickLocation;
  const [legendOpen, setLegendOpen] = useState(true);
  const [locating, setLocating] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          // Required by MapLibre for the cluster-count symbol layer.
          glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
          sources: {
            osm: {
              type: 'raster',
              tiles: [config.tile_url],
              tileSize: 256,
              attribution: config.attribution,
            },
          },
          layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
        },
        center: config.default_center,
        zoom: config.default_zoom,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
      mapRef.current = map;
    } catch (error) {
      setMapError(error instanceof Error ? error.message : 'Map failed to initialise');
    }
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [config]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const onLoad = () => {
      if (!map.getSource('reports')) {
        map.addSource('reports', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] } as never,
        });
        map.addLayer({
          id: 'reports-circles',
          type: 'circle',
          source: 'reports',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 5, 14, 9],
            'circle-color': ['get', 'color'],
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 2,
            'circle-opacity': 0.92,
          },
        });
        map.addLayer({
          id: 'cluster-circles',
          type: 'circle',
          source: 'reports',
          filter: ['has', 'cluster_count'],
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['get', 'cluster_count'], 2, 18, 12, 32],
            'circle-color': '#0f2b4c',
            'circle-stroke-color': '#22d3ee',
            'circle-stroke-width': 3,
            'circle-opacity': 0.85,
          },
        });
        map.addLayer({
          id: 'cluster-labels',
          type: 'symbol',
          source: 'reports',
          filter: ['has', 'cluster_count'],
          layout: {
            'text-field': ['get', 'cluster_count'],
            'text-size': 13,
            'text-allow-overlap': true,
          },
          paint: { 'text-color': '#ffffff' },
        });

        map.on('click', 'reports-circles', (event) => {
          const feature = event.features?.[0];
          if (!feature) return;
          const properties = feature.properties as Record<string, string>;
          if (properties.cluster_count) return;
          const id = properties.id;
          const marker = dataRef.current?.markers.find((item) => item.id === id);
          if (marker) {
            new maplibregl.Popup({ offset: 12, maxWidth: '260px' })
              .setLngLat([marker.longitude, marker.latitude])
              .setHTML(popupHtml(marker))
              .addTo(map);
            markerClickRef.current?.(marker);
          }
        });
        map.on('mouseenter', 'reports-circles', () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'reports-circles', () => { map.getCanvas().style.cursor = ''; });
      }

      if (!selectable && clickHandlerRef.current) {
        map.off('click', clickHandlerRef.current);
        clickHandlerRef.current = null;
      }
      if (selectable && !clickHandlerRef.current) {
        clickHandlerRef.current = (event) => pickRef.current?.(event.lngLat.lng, event.lngLat.lat);
        map.on('click', clickHandlerRef.current);
      }
    };

    if (map.loaded()) onLoad();
    else map.once('load', onLoad);

    return () => {
      if (clickHandlerRef.current) {
        map.off('click', clickHandlerRef.current);
        clickHandlerRef.current = null;
      }
    };
  }, [selectable]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getSource('reports')) return;
    const features = [
      ...(data?.markers ?? []).map((marker) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [marker.longitude, marker.latitude] },
        properties: {
          id: marker.id,
          title: marker.title,
          color: categoryColor(marker.category),
          category: categoryLabel(marker.category),
        },
      })),
      ...(data?.clusters ?? []).map((cluster, index) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [cluster.longitude, cluster.latitude] },
        properties: {
          id: `cluster-${index}`,
          cluster_count: cluster.count,
          color: '#0f2b4c',
        },
      })),
    ];
    (map.getSource('reports') as maplibregl.GeoJSONSource).setData({
      type: 'FeatureCollection',
      features,
    } as never);
  }, [data]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markerRef.current?.remove();
    markerRef.current = null;
    if (selectable && selected) {
      markerRef.current = new maplibregl.Marker({ color: '#0891b2' })
        .setLngLat(selected)
        .addTo(map);
    }
  }, [selected, selectable]);

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coordinates: [number, number] = [position.coords.longitude, position.coords.latitude];
        mapRef.current?.flyTo({ center: coordinates, zoom: 14 });
        onPickLocation?.(coordinates[0], coordinates[1]);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      <div ref={containerRef} style={{ height }} className="w-full" />
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/90 p-6 text-center text-sm text-red-600">
          Map could not load: {mapError}
        </div>
      )}

      <div className="absolute left-3 top-3 z-10 flex flex-col gap-2">
        {selectable && (
          <button onClick={locate} className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-navy-800 shadow-md hover:bg-cyan-50" disabled={locating}>
            <LocateFixed className="h-4 w-4 text-cyan-600" /> {locating ? 'Locating…' : 'Use my GPS'}
          </button>
        )}
        <button onClick={() => setLegendOpen((value) => !value)} className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-navy-800 shadow-md hover:bg-cyan-50">
          <Layers className="h-4 w-4 text-cyan-600" /> {legendOpen ? 'Hide' : 'Show'} legend
        </button>
      </div>

      {legendOpen && (
        <div className="absolute bottom-8 left-3 z-10 max-h-64 w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-card">
          <p className="mb-2 font-bold uppercase tracking-wide text-navy-900">Map legend</p>
          <div className="space-y-1.5">
            {config.categories.map((item) => (
              <div key={item.key} className="flex items-center gap-2 text-slate-600">
                <span className="h-3 w-3 rounded-full border-2 border-white shadow" style={{ backgroundColor: item.color }} />
                <span className="truncate">{item.label}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 border-t border-slate-100 pt-2 text-slate-600">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-navy-800 text-[9px] font-bold text-white">2+</span>
              Nearby report cluster
            </div>
          </div>
        </div>
      )}

      {selectable && (
        <div className="pointer-events-none absolute bottom-8 right-3 z-10 rounded-lg bg-white/95 px-3 py-2 text-xs text-navy-800 shadow-md">
          <Crosshair className="mr-1 inline h-3.5 w-3.5 text-cyan-600" />
          Click the map to place the issue location
        </div>
      )}
    </div>
  );
}
