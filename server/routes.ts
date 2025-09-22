import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertUserSchema, insertDriverSchema, insertRideSchema, insertRatingSchema, type User } from "@shared/schema";
import { z } from "zod";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";

// Extend Express Request to include authenticated user
interface AuthenticatedRequest extends Request {
  user: User;
}

// Type guard to check if request has authenticated user
function isAuthenticated(req: Request): req is AuthenticatedRequest {
  return req.isAuthenticated && req.isAuthenticated() && req.user !== undefined;
}

// WebSocket clients map
const wsClients = new Map<string, WebSocket>();

export async function registerRoutes(app: Express): Promise<Server> {
  // Session configuration
  app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
  }));

  app.use(passport.initialize());
  app.use(passport.session());

  // Passport configuration
  passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password'
  }, async (email, password, done) => {
    try {
      const user = await storage.verifyPassword(email, password);
      return done(null, user || false);
    } catch (error) {
      return done(error);
    }
  }));

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Authentication middleware
  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    if (isAuthenticated(req)) {
      return next();
    }
    res.status(401).json({ message: 'Authentication required' });
  };

  const requireRole = (roles: string[]) => (req: Request, res: Response, next: NextFunction) => {
    if (!isAuthenticated(req) || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };

  // Auth routes
  app.post('/api/auth/register', async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      const existingUser = await storage.getUserByEmail(userData.email);
      
      if (existingUser) {
        return res.status(400).json({ message: 'Email already exists' });
      }

      const user = await storage.createUser(userData);
      req.login(user, (err) => {
        if (err) return res.status(500).json({ message: 'Login failed' });
        res.json({ user: { ...user, password: undefined } });
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post('/api/auth/login', passport.authenticate('local'), (req, res) => {
    res.json({ user: { ...req.user, password: undefined } });
  });

  app.post('/api/auth/logout', (req, res) => {
    req.logout(() => {
      res.json({ message: 'Logged out successfully' });
    });
  });

  app.get('/api/auth/me', (req, res) => {
    if (req.isAuthenticated()) {
      res.json({ user: { ...req.user, password: undefined } });
    } else {
      res.status(401).json({ message: 'Not authenticated' });
    }
  });

  // Driver routes
  app.post('/api/drivers/register', requireAuth, async (req, res) => {
    try {
      const driverData = insertDriverSchema.parse({
        ...req.body,
        userId: req.user.id
      });
      const driver = await storage.createDriver(driverData);
      res.json(driver);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get('/api/drivers/profile', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver profile not found' });
      }
      res.json(driver);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/drivers/status', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const { isOnline } = req.body;
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
      await storage.updateDriverStatus(driver.id, isOnline);
      res.json({ message: 'Status updated' });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/drivers/location', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const { lat, lng } = req.body;
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
      await storage.updateDriverLocation(driver.id, { lat, lng });
      res.json({ message: 'Location updated' });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get('/api/drivers/earnings', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
      const earnings = await storage.getDriverEarnings(driver.id);
      res.json(earnings);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Ride routes
  app.post('/api/rides', requireAuth, requireRole(['passenger']), async (req, res) => {
    try {
      const rideData = insertRideSchema.parse({
        ...req.body,
        passengerId: req.user.id
      });
      const ride = await storage.createRide(rideData);
      
      // Notify available drivers via WebSocket
      wsClients.forEach((ws, clientId) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'new_ride_request',
            data: ride
          }));
        }
      });

      res.json(ride);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/rides/:id/accept', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const { id } = req.params;
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
      
      await storage.assignDriver(id, driver.id);
      const otp = await storage.generateOtp(id);
      const ride = await storage.getRide(id);
      
      // Notify passenger via WebSocket
      wsClients.forEach((ws, clientId) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'ride_accepted',
            data: { ride, otp }
          }));
        }
      });

      res.json({ ride, otp });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/rides/:id/verify-otp', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { otp } = req.body;
      
      const isValid = await storage.verifyOtp(id, otp);
      if (!isValid) {
        return res.status(400).json({ message: 'Invalid OTP' });
      }

      const ride = await storage.updateRide(id, {
        status: 'in_progress',
        startedAt: new Date()
      });

      // Notify both parties via WebSocket
      wsClients.forEach((ws, clientId) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'ride_started',
            data: ride
          }));
        }
      });

      res.json(ride);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/rides/:id/complete', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const { id } = req.params;
      const { fare } = req.body;
      
      const ride = await storage.updateRide(id, {
        status: 'completed',
        completedAt: new Date(),
        fare
      });

      res.json(ride);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get('/api/rides/user', requireAuth, async (req, res) => {
    try {
      const rides = await storage.getUserRides(req.user.id);
      res.json(rides);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get('/api/rides/driver', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }
      const rides = await storage.getDriverRides(driver.id);
      res.json(rides);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Payment routes - Cash payments for now
  app.post('/api/payments/cash', requireAuth, async (req, res) => {
    try {
      const { amount, rideId } = req.body;
      
      const payment = await storage.createPayment({
        rideId,
        amount: amount.toString(),
        stripePaymentIntentId: null // No Stripe for cash payments
      });

      // Update payment status to completed for cash payments
      await storage.updatePayment(payment.id, { status: 'completed' });

      res.json({ status: 'completed', paymentMethod: 'cash' });
    } catch (error: any) {
      res.status(500).json({ message: "Error processing cash payment: " + error.message });
    }
  });

  app.post('/api/payouts/request', requireAuth, requireRole(['driver']), async (req, res) => {
    try {
      const { amount } = req.body;
      const driver = await storage.getDriverByUserId(req.user.id);
      if (!driver) {
        return res.status(404).json({ message: 'Driver not found' });
      }

      const earnings = await storage.getDriverEarnings(driver.id);
      if (earnings.available < amount) {
        return res.status(400).json({ message: 'Insufficient funds' });
      }

      const payout = await storage.createPayout({
        driverId: driver.id,
        amount: amount.toString(),
        status: 'completed', // For cash payouts, mark as completed immediately
        stripeTransferId: null
      });

      res.json(payout);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Rating routes
  app.post('/api/ratings', requireAuth, async (req, res) => {
    try {
      const ratingData = insertRatingSchema.parse({
        ...req.body,
        passengerId: req.user.id
      });
      const rating = await storage.createRating(ratingData);
      res.json(rating);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Admin routes
  app.get('/api/admin/drivers/pending', requireAuth, requireRole(['admin']), async (req, res) => {
    try {
      const drivers = await storage.getPendingDrivers();
      res.json(drivers);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/admin/drivers/:id/approve', requireAuth, requireRole(['admin']), async (req, res) => {
    try {
      const { id } = req.params;
      await storage.approveDriver(id);
      res.json({ message: 'Driver approved' });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch('/api/admin/drivers/:id/reject', requireAuth, requireRole(['admin']), async (req, res) => {
    try {
      const { id } = req.params;
      await storage.rejectDriver(id);
      res.json({ message: 'Driver rejected' });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get('/api/admin/rides/active', requireAuth, requireRole(['admin']), async (req, res) => {
    try {
      const rides = await storage.getActiveRides();
      res.json(rides);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Create HTTP server
  const httpServer = createServer(app);

  // WebSocket setup
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws, req) => {
    const clientId = Math.random().toString(36).substring(7);
    wsClients.set(clientId, ws);
    
    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        // Handle specific WebSocket messages here
        if (data.type === 'location_update') {
          // Broadcast location updates to relevant clients
          wsClients.forEach((clientWs, id) => {
            if (clientWs !== ws && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify(data));
            }
          });
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });
    
    ws.on('close', () => {
      wsClients.delete(clientId);
    });
  });

  return httpServer;
}
