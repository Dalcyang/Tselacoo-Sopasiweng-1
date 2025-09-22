import { useEffect, useRef } from "react";

interface MapProps {
  center: { lat: number; lng: number } | null;
  zoom?: number;
  className?: string;
}

export default function Map({ center, zoom = 15, className = "w-full h-full" }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || !center) return;

    // Initialize Google Maps
    const initMap = () => {
      if (window.google && window.google.maps) {
        mapInstanceRef.current = new window.google.maps.Map(mapRef.current!, {
          center,
          zoom,
          styles: [
            {
              featureType: "poi",
              elementType: "labels",
              stylers: [{ visibility: "off" }],
            },
          ],
        });

        // Add marker for current location
        new window.google.maps.Marker({
          position: center,
          map: mapInstanceRef.current,
          title: "Current Location",
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: "#0d9488",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
          },
        });
      }
    };

    // Load Google Maps API if not already loaded
    if (!window.google) {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'YOUR_API_KEY'}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = initMap;
      document.head.appendChild(script);
    } else {
      initMap();
    }
  }, [center, zoom]);

  // Update map center when center prop changes
  useEffect(() => {
    if (mapInstanceRef.current && center) {
      mapInstanceRef.current.setCenter(center);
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
            <p className="text-sm text-muted-foreground mt-1">Google Maps Integration</p>
          </div>
        </div>
      )}
    </div>
  );
}
