import { Express } from 'express';
import authRoutes from './auth';
import rideRoutes from './rides';

// Import other route files as needed

export const registerRoutes = async (app: Express) => {
  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/rides', rideRoutes);
  
  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // 404 handler for API routes
  app.use('/api/*', (req, res) => {
    res.status(404).json({ message: 'API endpoint not found' });
  });

  // For all other routes, we'll let the client-side router handle them
  // This should be the last route
  app.get('*', (req, res, next) => {
    // If the request has a file extension, it's probably a static file
    if (req.path.includes('.')) {
      return next();
    }
    // Otherwise, serve the index.html for client-side routing
    res.sendFile('index.html', { root: 'client/dist' });
  });

  return app;
};

export default registerRoutes;
