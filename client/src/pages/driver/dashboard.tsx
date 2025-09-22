import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import RideRequest from "@/components/driver/ride-request";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Wallet, TrendingUp, Clock, Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DriverDashboard() {
  const { user, logout } = useAuth();
  const { isConnected, lastMessage, sendMessage } = useWebSocket();
  const { latitude, longitude } = useGeolocation();
  const { toast } = useToast();
  const [isOnline, setIsOnline] = useState(false);
  const [pendingRide, setPendingRide] = useState(null);

  // Get driver profile
  const { data: driver } = useQuery({
    queryKey: ["/api/drivers/profile"],
    enabled: user?.role === "driver",
  });

  // Get driver earnings
  const { data: earnings } = useQuery({
    queryKey: ["/api/drivers/earnings"],
    enabled: user?.role === "driver",
  });

  // Update driver status
  const statusMutation = useMutation({
    mutationFn: async (online: boolean) => {
      const response = await apiRequest("PATCH", "/api/drivers/status", { isOnline: online });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/drivers/profile"] });
    },
  });

  // Update driver location
  const locationMutation = useMutation({
    mutationFn: async (location: { lat: number; lng: number }) => {
      const response = await apiRequest("PATCH", "/api/drivers/location", location);
      return response.json();
    },
  });

  // Handle online status toggle
  const handleStatusToggle = (checked: boolean) => {
    setIsOnline(checked);
    statusMutation.mutate(checked);
    
    if (checked && latitude && longitude) {
      locationMutation.mutate({ lat: latitude, lng: longitude });
      // Send location updates via WebSocket
      sendMessage({
        type: 'location_update',
        data: { lat: latitude, lng: longitude, driverId: driver?.id }
      });
    }
  };

  // Listen for ride requests
  useEffect(() => {
    if (lastMessage?.type === 'new_ride_request' && isOnline) {
      setPendingRide(lastMessage.data);
      toast({
        title: "New Ride Request",
        description: "You have a new ride request",
      });
    }
  }, [lastMessage, isOnline, toast]);

  // Update location periodically when online
  useEffect(() => {
    if (isOnline && latitude && longitude) {
      const interval = setInterval(() => {
        locationMutation.mutate({ lat: latitude, lng: longitude });
        sendMessage({
          type: 'location_update',
          data: { lat: latitude, lng: longitude, driverId: driver?.id }
        });
      }, 30000); // Update every 30 seconds

      return () => clearInterval(interval);
    }
  }, [isOnline, latitude, longitude, driver?.id]);

  if (user?.role !== "driver") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              You need to register as a driver to access this page.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      {/* Header */}
      <div className="bg-primary text-primary-foreground p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <img 
              src={`https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=48&h=48`}
              alt="Driver photo" 
              className="w-12 h-12 rounded-full object-cover border-2 border-white"
              data-testid="img-driver-avatar"
            />
            <div>
              <div className="font-semibold" data-testid="text-greeting">Good morning, {user?.name}!</div>
              <div className="text-sm opacity-90">Ready to earn today?</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm opacity-90">Status</div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-accent' : 'bg-white/50'}`} />
              <span className="font-medium">{isOnline ? 'Online' : 'Offline'}</span>
            </div>
          </div>
        </div>

        {/* Online/Offline Toggle */}
        <div className="bg-white/10 rounded-lg p-3 flex items-center justify-between">
          <div>
            <div className="font-medium">Go Online</div>
            <div className="text-sm opacity-90">Start accepting ride requests</div>
          </div>
          <Switch
            checked={isOnline}
            onCheckedChange={handleStatusToggle}
            disabled={statusMutation.isPending}
            data-testid="switch-online-status"
          />
        </div>
      </div>

      {/* Earnings Summary */}
      <div className="p-4">
        <Card className="earnings-card text-white mb-4">
          <CardContent className="p-4">
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="text-sm opacity-90">Today's Earnings</div>
                <div className="text-2xl font-bold" data-testid="text-earnings">
                  R{earnings?.available?.toFixed(2) || "0.00"}
                </div>
              </div>
              <TrendingUp size={24} />
            </div>
            <div className="flex justify-between text-sm">
              <div>
                <div className="opacity-90">Trips</div>
                <div className="font-semibold">0</div>
              </div>
              <div>
                <div className="opacity-90">Hours</div>
                <div className="font-semibold">0</div>
              </div>
              <div>
                <div className="opacity-90">Rating</div>
                <div className="font-semibold">⭐ 5.0</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <Button
            variant="outline"
            className="h-auto p-3 flex flex-col items-center gap-2"
            data-testid="button-request-payout"
          >
            <Wallet className="text-primary" size={20} />
            <div className="text-center">
              <div className="font-medium">Request Payout</div>
              <div className="text-sm text-muted-foreground">
                R{earnings?.available?.toFixed(2) || "0.00"} available
              </div>
            </div>
          </Button>
          <Button
            variant="outline"
            className="h-auto p-3 flex flex-col items-center gap-2"
            data-testid="button-track-expenses"
          >
            <Clock className="text-secondary" size={20} />
            <div className="text-center">
              <div className="font-medium">Track Expenses</div>
              <div className="text-sm text-muted-foreground">Fuel & maintenance</div>
            </div>
          </Button>
        </div>

        {/* Pending Ride Request */}
        {pendingRide && (
          <RideRequest
            ride={pendingRide}
            onAccept={() => setPendingRide(null)}
            onDecline={() => setPendingRide(null)}
          />
        )}

        {/* Driver Status */}
        {driver && (
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">Document Status</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Verification Status</span>
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    driver.status === 'approved' 
                      ? 'bg-primary/10 text-primary' 
                      : driver.status === 'pending'
                      ? 'bg-accent/10 text-accent-foreground'
                      : 'bg-destructive/10 text-destructive'
                  }`}>
                    {driver.status === 'approved' ? '✓ Verified' : 
                     driver.status === 'pending' ? '⏳ Pending' : '✗ Rejected'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Connection Status */}
        <div className="mt-4 text-center">
          <div className={`inline-flex items-center gap-2 text-sm ${
            isConnected ? 'text-green-600' : 'text-red-600'
          }`}>
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            {isConnected ? 'Connected' : 'Disconnected'}
          </div>
        </div>
      </div>
    </div>
  );
}
