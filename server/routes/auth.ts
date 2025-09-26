import { Router } from 'express';
import { db } from '../db';
import { users, drivers } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcrypt';
import { sign } from 'jsonwebtoken';
import { auth, requireRole } from '../middleware/auth';
import { z } from 'zod';
import { insertUserSchema, insertDriverSchema } from '../../shared/schema';

const router = Router();

// Register a new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, phone, role = 'passenger' } = req.body;

    // Validate input
    const userData = insertUserSchema.parse({
      email,
      password,
      name,
      phone,
      role,
    });

    // Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, userData.email),
    });

    if (existingUser) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(userData.password, 10);

    // Create user
    const [newUser] = await db
      .insert(users)
      .values({
        ...userData,
        password: hashedPassword,
      })
      .returning();

    // Create JWT token
    const token = sign(
      { userId: newUser.id, role: newUser.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );

    res.status(201).json({
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
      },
      token,
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// User login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Create JWT token
    const token = sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// Get current user profile
router.get('/me', auth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, req.user.id),
      columns: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        profilePicture: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // If user is a driver, include driver profile
    if (user.role === 'driver') {
      const driverProfile = await db.query.drivers.findFirst({
        where: eq(drivers.userId, user.id),
      });
      return res.json({ ...user, driverProfile });
    }

    res.json(user);
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Error fetching profile' });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { name, phone, profilePicture } = req.body;

    const [updatedUser] = await db
      .update(users)
      .set({
        name,
        phone,
        ...(profilePicture && { profilePicture }),
      })
      .where(eq(users.id, req.user.id))
      .returning({
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        profilePicture: true,
        isVerified: true,
      });

    res.json(updatedUser);
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: 'Error updating profile' });
  }
});

// Apply to become a driver
router.post('/apply-driver', auth, requireRole(['passenger']), async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const { licenseNumber, vehicleDetails, documents } = req.body;

    // Validate input
    const driverData = insertDriverSchema.parse({
      userId: req.user.id,
      licenseNumber,
      vehicleDetails,
      documents,
    });

    // Check if already a driver
    const existingDriver = await db.query.drivers.findFirst({
      where: eq(drivers.userId, req.user.id),
    });

    if (existingDriver) {
      return res.status(400).json({ message: 'Already a driver' });
    }

    // Create driver application
    const [driver] = await db
      .insert(drivers)
      .values(driverData)
      .returning();

    // Update user role to driver (pending approval)
    await db
      .update(users)
      .set({ role: 'driver' })
      .where(eq(users.id, req.user.id));

    res.status(201).json(driver);
  } catch (error) {
    console.error('Driver application error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Error submitting driver application' });
  }
});

export default router;
