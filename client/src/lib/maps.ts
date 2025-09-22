interface LatLng {
  lat: number;
  lng: number;
}

interface MapOptions {
  center: LatLng;
  zoom: number;
  mapTypeId?: string;
}

interface MarkerOptions {
  position: LatLng;
  title?: string;
  icon?: any;
  draggable?: boolean;
}

export class MapsManager {
  private static instance: MapsManager;
  private isLoaded = false;
  private loadPromise: Promise<void> | null = null;

  static getInstance(): MapsManager {
    if (!MapsManager.instance) {
      MapsManager.instance = new MapsManager();
    }
    return MapsManager.instance;
  }

  async loadGoogleMaps(): Promise<void> {
    if (this.isLoaded) {
      return Promise.resolve();
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = new Promise((resolve, reject) => {
      if (window.google && window.google.maps) {
        this.isLoaded = true;
        resolve();
        return;
      }

      const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        reject(new Error('Google Maps API key not found'));
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry`;
      script.async = true;
      script.defer = true;

      script.onload = () => {
        this.isLoaded = true;
        resolve();
      };

      script.onerror = () => {
        reject(new Error('Failed to load Google Maps API'));
      };

      document.head.appendChild(script);
    });

    return this.loadPromise;
  }

  createMap(element: HTMLElement, options: MapOptions): google.maps.Map {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    return new google.maps.Map(element, {
      center: options.center,
      zoom: options.zoom,
      mapTypeId: options.mapTypeId || google.maps.MapTypeId.ROADMAP,
      styles: [
        {
          featureType: "poi",
          elementType: "labels",
          stylers: [{ visibility: "off" }],
        },
        {
          featureType: "transit",
          elementType: "labels",
          stylers: [{ visibility: "off" }],
        },
      ],
      disableDefaultUI: false,
      zoomControl: true,
      mapTypeControl: false,
      scaleControl: true,
      streetViewControl: false,
      rotateControl: false,
      fullscreenControl: true,
    });
  }

  createMarker(options: MarkerOptions): google.maps.Marker {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    return new google.maps.Marker({
      position: options.position,
      title: options.title,
      icon: options.icon,
      draggable: options.draggable || false,
    });
  }

  calculateDistance(origin: LatLng, destination: LatLng): number {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    const originLatLng = new google.maps.LatLng(origin.lat, origin.lng);
    const destLatLng = new google.maps.LatLng(destination.lat, destination.lng);
    
    return google.maps.geometry.spherical.computeDistanceBetween(originLatLng, destLatLng);
  }

  calculateRoute(
    origin: LatLng,
    destination: LatLng,
    waypoints?: LatLng[]
  ): Promise<google.maps.DirectionsResult> {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    const directionsService = new google.maps.DirectionsService();

    return new Promise((resolve, reject) => {
      const request: google.maps.DirectionsRequest = {
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
        unitSystem: google.maps.UnitSystem.METRIC,
        avoidHighways: false,
        avoidTolls: false,
      };

      if (waypoints && waypoints.length > 0) {
        request.waypoints = waypoints.map(point => ({
          location: point,
          stopover: true,
        }));
      }

      directionsService.route(request, (result, status) => {
        if (status === google.maps.DirectionsStatus.OK && result) {
          resolve(result);
        } else {
          reject(new Error(`Directions request failed: ${status}`));
        }
      });
    });
  }

  createDirectionsRenderer(options?: google.maps.DirectionsRendererOptions): google.maps.DirectionsRenderer {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    return new google.maps.DirectionsRenderer({
      suppressMarkers: false,
      draggable: false,
      ...options,
    });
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
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5 minutes
        }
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
        callback({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      errorCallback,
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000, // 30 seconds
      }
    );
  }

  clearWatch(watchId: number): void {
    navigator.geolocation.clearWatch(watchId);
  }

  createAutocomplete(
    input: HTMLInputElement,
    options?: google.maps.places.AutocompleteOptions
  ): google.maps.places.Autocomplete {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    return new google.maps.places.Autocomplete(input, {
      types: ['geocode'],
      componentRestrictions: { country: 'za' }, // Restrict to South Africa
      ...options,
    });
  }

  geocodeAddress(address: string): Promise<LatLng[]> {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    const geocoder = new google.maps.Geocoder();

    return new Promise((resolve, reject) => {
      geocoder.geocode({ address }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results) {
          const locations = results.map(result => ({
            lat: result.geometry.location.lat(),
            lng: result.geometry.location.lng(),
          }));
          resolve(locations);
        } else {
          reject(new Error(`Geocoding failed: ${status}`));
        }
      });
    });
  }

  reverseGeocode(location: LatLng): Promise<string[]> {
    if (!this.isLoaded) {
      throw new Error('Google Maps API not loaded');
    }

    const geocoder = new google.maps.Geocoder();

    return new Promise((resolve, reject) => {
      geocoder.geocode({ location }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results) {
          const addresses = results.map(result => result.formatted_address);
          resolve(addresses);
        } else {
          reject(new Error(`Reverse geocoding failed: ${status}`));
        }
      });
    });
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
import { useEffect, useRef, useState } from 'react';

export function useGoogleMaps() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mapsManager
      .loadGoogleMaps()
      .then(() => {
        setIsLoaded(true);
      })
      .catch((err) => {
        setError(err.message);
      });
  }, []);

  return { isLoaded, error, mapsManager };
}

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
