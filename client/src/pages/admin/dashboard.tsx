import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import VerificationPanel from "@/components/admin/verification-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell, Users, TrendingUp, Star, Activity } from "lucide-react";

export default function AdminDashboard() {
  const { user, logout } = useAuth();

  // Get pending drivers
  const { data: pendingDrivers = [] } = useQuery({
    queryKey: ["/api/admin/drivers/pending"],
    enabled: user?.role === "admin",
  });

  // Get active rides
  const { data: activeRides = [] } = useQuery({
    queryKey: ["/api/admin/rides/active"],
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              Access denied. Admin privileges required.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      {/* Header */}
      <div className="bg-card border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold" data-testid="text-admin-title">Tselacoo Admin</h1>
            <p className="text-sm text-muted-foreground">Platform Management Portal</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Bell className="text-muted-foreground" size={20} data-testid="icon-admin-notifications" />
              <div className="notification-badge">7</div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              data-testid="button-admin-logout"
            >
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Dashboard */}
      <div className="p-4">
        <h2 className="font-semibold mb-4">Today's Overview</h2>
        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card className="bg-primary/10">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-primary" data-testid="stat-active-rides">
                {activeRides.length}
              </div>
              <div className="text-sm text-muted-foreground">Active Rides</div>
            </CardContent>
          </Card>
          
          <Card className="bg-secondary/10">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-secondary" data-testid="stat-total-drivers">
                1,256
              </div>
              <div className="text-sm text-muted-foreground">Total Drivers</div>
            </CardContent>
          </Card>
          
          <Card className="bg-accent/10">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-accent-foreground" data-testid="stat-revenue">
                R89,430
              </div>
              <div className="text-sm text-muted-foreground">Revenue Today</div>
            </CardContent>
          </Card>
          
          <Card className="bg-muted">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-foreground" data-testid="stat-avg-rating">
                4.9
              </div>
              <div className="text-sm text-muted-foreground">Avg Rating</div>
            </CardContent>
          </Card>
        </div>

        {/* Pending Verifications */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Pending Verifications</h3>
            <span className="text-sm px-2 py-1 bg-destructive/10 text-destructive rounded-full" data-testid="text-pending-count">
              {pendingDrivers.length} pending
            </span>
          </div>
          
          <VerificationPanel drivers={pendingDrivers} />
        </div>

        {/* Live Monitoring */}
        <div className="mb-6">
          <h3 className="font-semibold mb-3">Live Ride Monitoring</h3>
          <div className="space-y-3">
            {activeRides.slice(0, 3).map((ride: any, index: number) => (
              <Card key={ride.id || index}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-accent rounded-full animate-pulse" />
                      <span className="font-medium" data-testid={`ride-id-${index}`}>
                        Ride #{ride.id?.substring(0, 8) || `R24000${index + 1}`}
                      </span>
                    </div>
                    <span className="text-sm text-muted-foreground" data-testid={`ride-status-${index}`}>
                      {ride.status || 'In Progress'}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Driver: {ride.driverId || 'Sipho M.'} → Passenger: {ride.passengerId || 'Nomsa D.'}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Route: {ride.pickupLocation?.address || 'Melrose Arch'} → {ride.dropoffLocation?.address || 'Sandton City'}
                  </div>
                </CardContent>
              </Card>
            ))}
            
            {activeRides.length === 0 && (
              <Card>
                <CardContent className="p-4 text-center text-muted-foreground">
                  No active rides at the moment
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h3 className="font-semibold mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-auto p-3 flex flex-col items-center gap-2"
              data-testid="button-manage-drivers"
            >
              <Users className="text-primary" size={20} />
              <div className="font-medium">Manage Drivers</div>
            </Button>
            
            <Button
              variant="outline"
              className="h-auto p-3 flex flex-col items-center gap-2"
              data-testid="button-analytics"
            >
              <TrendingUp className="text-secondary" size={20} />
              <div className="font-medium">Analytics</div>
            </Button>
            
            <Button
              variant="outline"
              className="h-auto p-3 flex flex-col items-center gap-2"
              data-testid="button-settings"
            >
              <Activity className="text-muted-foreground" size={20} />
              <div className="font-medium">Settings</div>
            </Button>
            
            <Button
              variant="outline"
              className="h-auto p-3 flex flex-col items-center gap-2"
              data-testid="button-support"
            >
              <Star className="text-accent" size={20} />
              <div className="font-medium">Support</div>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
