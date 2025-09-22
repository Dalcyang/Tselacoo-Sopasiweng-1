import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface RideRequestProps {
  ride: any;
  onAccept: () => void;
  onDecline: () => void;
}

export default function RideRequest({ ride, onAccept, onDecline }: RideRequestProps) {
  const { toast } = useToast();

  const acceptRideMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("PATCH", `/api/rides/${ride.id}/accept`, {});
      return response.json();
    },
    onSuccess: (data) => {
      onAccept();
      toast({
        title: "Ride Accepted",
        description: `Trip code: ${data.otp}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to accept ride",
        variant: "destructive",
      });
    },
  });

  const handleAccept = () => {
    acceptRideMutation.mutate();
  };

  const handleDecline = () => {
    onDecline();
    toast({
      title: "Ride Declined",
      description: "Looking for other opportunities",
    });
  };

  return (
    <Card className="bg-accent/10 border-2 border-accent ride-animation">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold text-lg">New Ride Request</div>
          <div className="text-sm text-muted-foreground">2.3km • 4min</div>
        </div>
        
        <div className="flex items-center gap-3 mb-4">
          <img 
            src="https://images.unsplash.com/photo-1494790108755-2616b612b786?ixlib=rb-4.0.3&auto=format&fit=crop&w=48&h=48"
            alt="Passenger photo" 
            className="w-12 h-12 rounded-full object-cover"
            data-testid="img-passenger-avatar"
          />
          <div className="flex-1">
            <div className="font-medium" data-testid="text-passenger-name">Nomsa Dlamini</div>
            <div className="text-sm text-muted-foreground">⭐ 4.8 • Premium member</div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold text-primary" data-testid="text-estimated-fare">R32</div>
            <div className="text-sm text-muted-foreground">Estimated fare</div>
          </div>
        </div>

        <div className="space-y-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-accent rounded-full" />
            <span className="text-sm font-medium" data-testid="text-pickup-location">
              Pickup: {ride.pickupLocation?.address || 'Melrose Arch'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 border-2 border-primary rounded-full" />
            <span className="text-sm" data-testid="text-dropoff-location">
              Dropoff: {ride.dropoffLocation?.address || 'Sandton City Mall'}
            </span>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="destructive"
            className="flex-1"
            onClick={handleDecline}
            data-testid="button-decline-ride"
          >
            Decline
          </Button>
          <Button
            className="flex-1"
            onClick={handleAccept}
            disabled={acceptRideMutation.isPending}
            data-testid="button-accept-ride"
          >
            {acceptRideMutation.isPending ? "Accepting..." : "Accept Ride"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
