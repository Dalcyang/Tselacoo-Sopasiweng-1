import { Router } from 'express';
import { db } from '../db';
import { rides, users, drivers } from '../../shared/schema';
import { eq, and, or, gte, lte, desc } from 'drizzle-orm';
import { auth, requireRole } from '../middleware/auth';
import { z } from 'zod';
import { insertRideSchema } from '../../shared/schema';

const router = Router();

// Create a new ride request
router.post('/', auth, requireRole(['passenger']), async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { pickupLocation, dropoffLocation, rideType = 'standard' } = req.body;

    // Validate input
    const rideData = insertRideSchema.parse({
      passengerId: req.user.id,
      pickupLocation,
      dropoffLocation,
      rideType,
    });

    // Create ride request
    const [ride] = await db.insert(rides).values(rideData).returning();

    // In a real app, we would also:
    // 1. Calculate fare based on distance and ride type
    // 2. Find nearby available drivers
    // 3. Send push notifications to drivers

    res.status(201).json(ride);
  } catch (error) {
    console.error('Ride request error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Error creating ride request' });
  }
});

// Get ride details
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const ride = await db.query.rides.findFirst({
      where: eq(rides.id, id),
      with: {
        passenger: {
          columns: {
            id: true,
            name: true,
            phone: true,
            profilePicture: true,
          },
        },
        driver: {
          columns: {
            id: true,
          },
          with: {
            user: {
              columns: {
                id: true,
                name: true,
                phone: true,
                profilePicture: true,
              },
            },
          },
        },
      },
    });

    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }

    // Only allow the passenger, driver, or admin to view the ride
    if (
      req.user?.role !== 'admin' &&
      req.user?.id !== ride.passengerId &&
      (ride.driverId ? req.user?.id !== ride.driverId : true)
    ) {
      return res.status(403).json({ message: 'Not authorized to view this ride' });
    }

    res.json(ride);
  } catch (error) {
    console.error('Fetch ride error:', error);
    res.status(500).json({ message: 'Error fetching ride details' });
  }
});

// Get user's ride history
router.get('/history/:userId?', auth, async (req, res) => {
  try {
    const userId = req.params.userId || req.user?.id;
    
    if (!userId) {
      return res.status(400).json({ message: 'User ID is required' });
    }

    // Only allow users to view their own history or admins to view any user's history
    if (req.user?.id !== userId && req.user?.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to view this ride history' });
    }

    const userRides = await db.query.rides.findMany({
      where: or(
        eq(rides.passengerId, userId),
        eq(rides.driverId, userId)
      ),
      orderBy: [desc(rides.createdAt)],
      limit: 50,
    });

    res.json(userRides);
  } catch (error) {
    console.error('Ride history error:', error);
    res.status(500).json({ message: 'Error fetching ride history' });
  }
});

// Update ride status (for drivers and passengers)
router.patch('/:id/status', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, otpCode } = req.body;

    if (!status) {
      return res.status(400).json({ message: 'Status is required' });
    }

    // Get the current ride
    const ride = await db.query.rides.findFirst({
      where: eq(rides.id, id),
    });

    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }

    // Check if the user is authorized to update this ride
    const isPassenger = ride.passengerId === req.user?.id;
    const isDriver = ride.driverId === req.user?.id;
    const isAdmin = req.user?.role === 'admin';

    if (!isPassenger && !isDriver && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to update this ride' });
    }

    // Define valid status transitions based on user role
    const validTransitions: Record<string, string[]> = {
      passenger: ['cancelled'],
      driver: ['accepted', 'in_progress', 'completed'],
      admin: ['cancelled', 'completed'],
    };

    // Check if the status transition is valid
    const allowedStatuses = [
      ...(validTransitions[req.user?.role as keyof typeof validTransitions] || []),
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ 
        message: `Invalid status transition for ${req.user?.role}`,
        allowedStatuses,
      });
    }

    // Prepare update data
    const updateData: any = { status };
    
    // Set timestamps based on status
    const now = new Date();
    if (status === 'accepted' && !ride.acceptedAt) {
      updateData.acceptedAt = now;
    } else if (status === 'in_progress' && !ride.startedAt) {
      updateData.startedAt = now;
    } else if (status === 'completed' && !ride.completedAt) {
      updateData.completedAt = now;
    }

    // For OTP verification (when driver marks ride as in_progress)
    if (status === 'in_progress' && otpCode) {
      if (otpCode !== ride.otpCode) {
        return res.status(400).json({ message: 'Invalid OTP code' });
      }
      updateData.otpVerified = true;
    }

    // Update ride status
    const [updatedRide] = await db
      .update(rides)
      .set(updateData)
      .where(eq(rides.id, id))
      .returning();

    // In a real app, we would also:
    // 1. Send push notifications to the other party
    // 2. Update driver's location in real-time
    // 3. Handle payment processing for completed rides

    res.json(updatedRide);
  } catch (error) {
    console.error('Update ride status error:', error);
    res.status(500).json({ message: 'Error updating ride status' });
  }
});

// Get available drivers (simplified for demo)
router.get('/drivers/available', auth, async (req, res) => {
  try {
    // In a real app, this would query drivers who are:
    // 1. Online
    // 2. Within a certain radius of the pickup location
    // 3. Available to accept rides
    
    const availableDrivers = await db.query.drivers.findMany({
      where: and(
        eq(drivers.isOnline, true),
        // Additional filters would go here
      ),
      with: {
        user: {
          columns: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
      },
      limit: 20,
    });

    res.json(availableDrivers);
  } catch (error) {
    console.error('Fetch available drivers error:', error);
    res.status(500).json({ message: 'Error fetching available drivers' });
  }
});

export default router;
