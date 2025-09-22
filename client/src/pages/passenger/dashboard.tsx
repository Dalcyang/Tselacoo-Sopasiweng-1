import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useWebSocket } from "@/hooks/use-websocket";
import RideBooking from "@/components/passenger/ride-booking";
import Map from "@/components/ui/map";
import { Button } from "@/components/ui/button";
import { Bell, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function PassengerDashboard() {
  const { user, logout } = useAuth();
  const { latitude, longitude } = useGeolocation();
  const { isConnected, lastMessage } = useWebSocket();
  const { toast } = useToast();
  const [activeRide, setActiveRide] = useState(null);

  const handleSOS = () => {
    if (latitude && longitude) {
      toast({
        title: "SOS Alert Sent",
        description: "Emergency services have been notified",
        variant: "destructive",
      });
      // TODO: Implement actual SOS functionality
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20">
      {/* Header */}
      <div className="flex justify-between items-center p-4 bg-white">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-bold">T</span>
          </div>
          <span className="font-bold text-lg text-primary">Tselacoo</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Bell className="text-muted-foreground" size={20} data-testid="icon-notifications" />
            <div className="notification-badge">3</div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            data-testid="button-logout"
          >
            Logout
          </Button>
        </div>
      </div>

      {/* Map Container */}
      <div className="map-container h-96 relative">
        <Map 
          center={latitude && longitude ? { lat: latitude, lng: longitude } : null}
          zoom={15}
        />
        
        {/* SOS Button */}
        <Button
          variant="destructive"
          size="icon"
          className="absolute bottom-4 left-4 w-12 h-12 rounded-full shadow-lg"
          onClick={handleSOS}
          data-testid="button-sos"
        >
          <AlertTriangle className="text-white" size={20} />
        </Button>

        {/* Connection Status */}
        <div className="absolute top-4 right-4">
          <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
        </div>
      </div>

      {/* Ride Booking Component */}
      <RideBooking 
        currentLocation={latitude && longitude ? { lat: latitude, lng: longitude } : null}
        onRideCreated={setActiveRide}
        activeRide={activeRide}
      />

      {/* Welcome Message */}
      <div className="p-4">
        <h2 className="text-lg font-semibold" data-testid="text-welcome">
          Welcome back, {user?.name}!
        </h2>
        <p className="text-sm text-muted-foreground">
          Where would you like to go today?
        </p>
      </div>
    </div>
  );
}
