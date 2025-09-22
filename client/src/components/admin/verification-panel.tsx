import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, XCircle, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface VerificationPanelProps {
  drivers: any[];
}

export default function VerificationPanel({ drivers }: VerificationPanelProps) {
  const { toast } = useToast();

  const approveMutation = useMutation({
    mutationFn: async (driverId: string) => {
      const response = await apiRequest("PATCH", `/api/admin/drivers/${driverId}/approve`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/drivers/pending"] });
      toast({
        title: "Driver Approved",
        description: "Driver has been approved and can now start accepting rides",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (driverId: string) => {
      const response = await apiRequest("PATCH", `/api/admin/drivers/${driverId}/reject`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/drivers/pending"] });
      toast({
        title: "Driver Rejected",
        description: "Driver application has been rejected",
      });
    },
  });

  if (drivers.length === 0) {
    return (
      <Card>
        <CardContent className="p-4 text-center text-muted-foreground">
          No pending verifications
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {drivers.map((driver, index) => (
        <Card key={driver.id || index}>
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <img 
                  src={`https://images.unsplash.com/photo-${index % 2 === 0 ? '1472099645785-5658abf4ff4e' : '1507003211169-0a1dd7228f2d'}?ixlib=rb-4.0.3&auto=format&fit=crop&w=40&h=40`}
                  alt="Driver photo" 
                  className="w-10 h-10 rounded-full object-cover"
                  data-testid={`img-driver-${index}`}
                />
                <div>
                  <div className="font-medium" data-testid={`text-driver-name-${index}`}>
                    {driver.userId || `Driver ${index + 1}`}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Driver ID: D2024{String(index + 1).padStart(3, '0')}
                  </div>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">2 hours ago</div>
            </div>
            
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="text-xs">
                <span className="text-muted-foreground">Documents:</span>
                <div className="text-accent">✓ ID, License</div>
              </div>
              <div className="text-xs">
                <span className="text-muted-foreground">Vehicle:</span>
                <div className="text-primary">
                  {driver.vehicleDetails?.make || 'Toyota'} {driver.vehicleDetails?.model || 'Corolla'}
                </div>
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="destructive"
                onClick={() => rejectMutation.mutate(driver.id)}
                disabled={rejectMutation.isPending}
                data-testid={`button-reject-${index}`}
              >
                <XCircle size={16} className="mr-1" />
                Reject
              </Button>
              <Button
                size="sm"
                variant="outline"
                data-testid={`button-review-${index}`}
              >
                <Eye size={16} className="mr-1" />
                Review
              </Button>
              <Button
                size="sm"
                onClick={() => approveMutation.mutate(driver.id)}
                disabled={approveMutation.isPending}
                data-testid={`button-approve-${index}`}
              >
                <CheckCircle size={16} className="mr-1" />
                Approve
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
