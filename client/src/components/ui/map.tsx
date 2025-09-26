import { useEffect, useRef } from "react";
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

interface MapProps {
  center: { lat: number; lng: number } | null;
  zoom?: number;
  className?: string;
}

export default function Map({ center, zoom = 15, className = "w-full h-full" }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  useEffect(() => {
    if (!mapRef.current || !center) return;

    let isMounted = true;

    const initMapbox = () => {
      // Mapbox requires a public token (starts with pk_). Do not use a secret sk_ token on the client.
      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined;
      mapboxgl.accessToken = token || '';

      if (!token) {
        // Render a basic fallback if no token
        console.warn('VITE_MAPBOX_ACCESS_TOKEN is not set');
        return;
      }

      if (!isMounted) return;

      mapInstanceRef.current = new mapboxgl.Map({
        container: mapRef.current as HTMLElement,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center!.lng, center!.lat],
        zoom,
        attributionControl: true,
      });

      mapInstanceRef.current.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }));

      // Add a marker for current location
      markerRef.current = new mapboxgl.Marker({ color: '#0d9488' })
        .setLngLat([center!.lng, center!.lat])
        .addTo(mapInstanceRef.current);
    };

    initMapbox();

    return () => {
      isMounted = false;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [center, zoom]);

  // Update map center and marker when center prop changes
  useEffect(() => {
    if (mapInstanceRef.current && center) {
      mapInstanceRef.current.setCenter([center.lng, center.lat]);
      if (markerRef.current) {
        markerRef.current.setLngLat([center.lng, center.lat]);
      }
    }
  }, [center]);

  return (
    <div className={className}>
      <div ref={mapRef} className="w-full h-full" data-testid="map-container" />
      {!center && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <div className="text-center">
            <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-white text-2xl">📍</span>
            </div>
            <p className="text-muted-foreground">Interactive Map with Live Tracking</p>
            <p className="text-sm text-muted-foreground mt-1">Mapbox Integration</p>
          </div>
        </div>
      )}
    </div>
  );
}
