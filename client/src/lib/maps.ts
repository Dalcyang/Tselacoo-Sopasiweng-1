import type mapboxgl from 'mapbox-gl';

interface LatLng {
  lat: number;
  lng: number;
}

interface MapOptions {
  center: LatLng;
  zoom: number;
}

interface MarkerOptions {
  position: LatLng;
  color?: string;
  draggable?: boolean;
}

export class MapsManager {
  private static instance: MapsManager;
  private isLoaded = false;
  private loadPromise: Promise<typeof import('mapbox-gl')> | null = null;
  private mapbox: typeof import('mapbox-gl') | null = null;

  static getInstance(): MapsManager {
    if (!MapsManager.instance) {
      MapsManager.instance = new MapsManager();
    }
    return MapsManager.instance;
  }

  async loadMapbox(): Promise<typeof import('mapbox-gl')> {
    if (this.isLoaded && this.mapbox) return this.mapbox;
    if (this.loadPromise) return this.loadPromise;

    this.loadPromise = import('mapbox-gl').then((mb) => {
      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined;
      mb.default.accessToken = token || '';
      this.isLoaded = !!token;
      this.mapbox = mb;
      return mb;
    });

    return this.loadPromise;
  }

  createMap(element: HTMLElement, options: MapOptions): mapboxgl.Map {
    if (!this.mapbox) throw new Error('Mapbox not loaded');
    const map = new this.mapbox.default.Map({
      container: element,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [options.center.lng, options.center.lat],
      zoom: options.zoom,
    });
    map.addControl(new this.mapbox.default.NavigationControl({ visualizePitch: true }));
    return map as unknown as mapboxgl.Map;
  }

  createMarker(options: MarkerOptions): mapboxgl.Marker {
    if (!this.mapbox) throw new Error('Mapbox not loaded');
    const marker = new this.mapbox.default.Marker({ color: options.color || '#111827' })
      .setLngLat([options.position.lng, options.position.lat]);
    return marker as unknown as mapboxgl.Marker;
  }

  // Haversine distance (meters)
  calculateDistance(origin: LatLng, destination: LatLng): number {
    const R = 6371000; // meters
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(destination.lat - origin.lat);
    const dLng = toRad(destination.lng - origin.lng);
    const lat1 = toRad(origin.lat);
    const lat2 = toRad(destination.lat);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  getCurrentLocation(): Promise<LatLng> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => reject(error),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    });
  }

  watchLocation(
    callback: (position: LatLng) => void,
    errorCallback?: (error: GeolocationPositionError) => void
  ): number {
    if (!navigator.geolocation) {
      throw new Error('Geolocation is not supported');
    }
    return navigator.geolocation.watchPosition(
      (position) => {
        callback({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      errorCallback,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  clearWatch(watchId: number): void {
    navigator.geolocation.clearWatch(watchId);
  }
}

// Export singleton instance
export const mapsManager = MapsManager.getInstance();

// Utility functions for common operations
export const calculateFare = (distance: number, rideType: string = 'standard'): number => {
  const baseRate = rideType === 'premium' ? 15 : 10; // Base rate in ZAR
  const perKmRate = rideType === 'premium' ? 2.5 : 1.8; // Rate per km in ZAR
  const distanceInKm = distance / 1000;
  
  return Math.max(baseRate + (distanceInKm * perKmRate), baseRate);
};

export const formatDistance = (distance: number): string => {
  if (distance < 1000) {
    return `${Math.round(distance)}m`;
  }
  return `${(distance / 1000).toFixed(1)}km`;
};

export const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${seconds}s`;
  } else if (seconds < 3600) {
    return `${Math.round(seconds / 60)}min`;
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    return `${hours}h ${minutes}min`;
  }
};

// React hook for easier maps integration
import { useEffect, useState } from 'react';

export function useMapbox() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mapsManager
      .loadMapbox()
      .then(() => setIsLoaded(true))
      .catch((err) => setError(err.message));
  }, []);

  return { isLoaded, error, mapsManager };
}

// Backwards-compatible export name to avoid breaking imports if any existed
export const useGoogleMaps = useMapbox;

export function useCurrentLocation() {
  const [location, setLocation] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mapsManager
      .getCurrentLocation()
      .then((loc) => {
        setLocation(loc);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return { location, error, loading };
}
