import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Car, MapPin, Clock, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import OtpInput from "@/components/ui/otp-input";

interface RideBookingProps {
  currentLocation: { lat: number; lng: number } | null;
  onRideCreated: (ride: any) => void;
  activeRide: any;
}

export default function RideBooking({ currentLocation, onRideCreated, activeRide }: RideBookingProps) {
  const [destination, setDestination] = useState("");
  const [selectedRideType, setSelectedRideType] = useState("standard");
  const [otpCode, setOtpCode] = useState("");
  const { toast } = useToast();

  const createRideMutation = useMutation({
    mutationFn: async (rideData: any) => {
      const response = await apiRequest("POST", "/api/rides", rideData);
      return response.json();
    },
    onSuccess: (ride) => {
      onRideCreated(ride);
      toast({
        title: "Ride Requested",
        description: "Looking for available drivers nearby",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to request ride",
        variant: "destructive",
      });
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async ({ rideId, otp }: { rideId: string; otp: string }) => {
      const response = await apiRequest("PATCH", `/api/rides/${rideId}/verify-otp`, { otp });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Trip Started",
        description: "Have a safe journey!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Invalid Code",
        description: "Please check the code and try again",
        variant: "destructive",
      });
    },
  });

  const handleBookRide = () => {
    if (!currentLocation || !destination.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter your destination",
        variant: "destructive",
      });
      return;
    }

    const rideData = {
      pickupLocation: {
        lat: currentLocation.lat,
        lng: currentLocation.lng,
        address: "Current Location"
      },
      dropoffLocation: {
        lat: currentLocation.lat + 0.01, // Demo offset
        lng: currentLocation.lng + 0.01,
        address: destination
      },
      rideType: selectedRideType
    };

    createRideMutation.mutate(rideData);
  };

  const handleVerifyOtp = () => {
    if (otpCode.length === 4 && activeRide?.id) {
      verifyOtpMutation.mutate({ rideId: activeRide.id, otp: otpCode });
    }
  };

  // Show active ride card if there's an active ride
  if (activeRide) {
    return (
      <div className="p-4 bg-white border-t border-border">
        <Card className="border-accent border-2">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <img 
                src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=48&h=48"
                alt="Driver photo" 
                className="w-12 h-12 rounded-full object-cover"
                data-testid="img-active-driver"
              />
              <div className="flex-1">
                <div className="font-semibold" data-testid="text-driver-name">Sipho Mthembu</div>
                <div className="text-sm text-muted-foreground">Toyota Corolla • CA 123 GP</div>
              </div>
              <div className="text-right">
                <div className="text-sm">⭐ 4.9</div>
                <div className="text-sm text-muted-foreground">2 min away</div>
              </div>
            </div>
            
            {/* OTP Verification */}
            {activeRide.status === 'accepted' && (
              <div className="bg-accent/10 border border-accent/30 rounded-lg p-3 mb-3">
                <div className="font-medium text-sm mb-2">Trip Code Verification</div>
                <div className="flex gap-2">
                  <OtpInput
                    value={otpCode}
                    onChange={setOtpCode}
                    length={4}
                    data-testid="input-otp"
                  />
                  <Button 
                    onClick={handleVerifyOtp}
                    disabled={otpCode.length !== 4 || verifyOtpMutation.isPending}
                    className="bg-accent text-accent-foreground"
                    data-testid="button-verify-otp"
                  >
                    Verify
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground mt-1">Ask your driver for the trip code</div>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" data-testid="button-call-driver">
                Call
              </Button>
              <Button variant="outline" className="flex-1" data-testid="button-message-driver">
                Message
              </Button>
              <Button variant="destructive" size="icon" data-testid="button-cancel-ride">
                ✕
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 bg-white">
      {/* Search Box */}
      <div className="bg-white rounded-lg shadow-lg p-4 space-y-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-accent rounded-full" />
          <Input
            type="text"
            placeholder="Where to?"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="border-0 p-0 text-sm font-medium"
            data-testid="input-destination"
          />
        </div>
        <hr className="border-border" />
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 border-2 border-primary rounded-full" />
          <span className="text-sm text-muted-foreground">Current location</span>
        </div>
      </div>

      {/* Ride Options */}
      <h3 className="font-semibold mb-3">Choose your ride</h3>
      <div className="space-y-3 mb-4">
        <Card 
          className={`cursor-pointer transition-colors ${
            selectedRideType === 'standard' ? 'border-primary' : 'hover:border-primary'
          }`}
          onClick={() => setSelectedRideType('standard')}
          data-testid="card-standard-ride"
        >
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Car className="text-primary" size={24} />
                <div>
                  <div className="font-medium">Tselacoo Standard</div>
                  <div className="text-sm text-muted-foreground">4 seats • Affordable</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold">R25-30</div>
                <div className="text-sm text-muted-foreground">5 min</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className={`cursor-pointer transition-colors ${
            selectedRideType === 'premium' ? 'border-primary' : 'hover:border-primary'
          }`}
          onClick={() => setSelectedRideType('premium')}
          data-testid="card-premium-ride"
        >
          <CardContent className="p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Car className="text-secondary" size={24} />
                <div>
                  <div className="font-medium">Tselacoo Premium</div>
                  <div className="text-sm text-muted-foreground">4 seats • Comfort</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold">R35-45</div>
                <div className="text-sm text-muted-foreground">3 min</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Book Ride Button */}
      <Button
        onClick={handleBookRide}
        disabled={createRideMutation.isPending || !destination.trim()}
        className="w-full"
        data-testid="button-book-ride"
      >
        {createRideMutation.isPending ? "Requesting ride..." : "Book Ride"}
      </Button>

      {/* Recent Trips */}
      <div className="mt-6">
        <h3 className="font-semibold mb-3">Recent trips</h3>
        <div className="space-y-3">
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-3">
                <Clock className="text-muted-foreground" size={16} />
                <div className="flex-1">
                  <div className="font-medium">Sandton City Mall</div>
                  <div className="text-sm text-muted-foreground">Dec 18, 2:30 PM</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">R28</div>
                  <div className="text-sm text-accent">⭐ Rate trip</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center gap-3">
                <Clock className="text-muted-foreground" size={16} />
                <div className="flex-1">
                  <div className="font-medium">OR Tambo Airport</div>
                  <div className="text-sm text-muted-foreground">Dec 17, 6:45 AM</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">R185</div>
                  <div className="text-sm text-muted-foreground">⭐ 5.0</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
