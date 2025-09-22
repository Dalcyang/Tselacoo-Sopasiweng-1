import { eq, and, desc, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { 
  users, drivers, rides, payments, payouts, emergencyContacts, ratings,
  type User, type InsertUser, type Driver, type InsertDriver, 
  type Ride, type InsertRide, type Payment, type InsertPayment,
  type Payout, type EmergencyContact, type InsertEmergencyContact,
  type Rating, type InsertRating
} from "@shared/schema";
import { randomUUID } from "crypto";
import bcrypt from "bcrypt";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  verifyPassword(email: string, password: string): Promise<User | null>;

  // Driver operations
  getDriver(id: string): Promise<Driver | undefined>;
  getDriverByUserId(userId: string): Promise<Driver | undefined>;
  createDriver(driver: InsertDriver): Promise<Driver>;
  updateDriver(id: string, updates: Partial<Driver>): Promise<Driver | undefined>;
  getAvailableDrivers(location: {lat: number, lng: number}, radius: number): Promise<Driver[]>;
  updateDriverLocation(driverId: string, location: {lat: number, lng: number}): Promise<void>;
  updateDriverStatus(driverId: string, isOnline: boolean): Promise<void>;
  getPendingDrivers(): Promise<Driver[]>;
  approveDriver(driverId: string): Promise<void>;
  rejectDriver(driverId: string): Promise<void>;

  // Ride operations
  getRide(id: string): Promise<Ride | undefined>;
  createRide(ride: InsertRide): Promise<Ride>;
  updateRide(id: string, updates: Partial<Ride>): Promise<Ride | undefined>;
  getUserRides(userId: string): Promise<Ride[]>;
  getDriverRides(driverId: string): Promise<Ride[]>;
  getActiveRides(): Promise<Ride[]>;
  assignDriver(rideId: string, driverId: string): Promise<void>;
  generateOtp(rideId: string): Promise<string>;
  verifyOtp(rideId: string, otp: string): Promise<boolean>;

  // Payment operations
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: string, updates: Partial<Payment>): Promise<Payment | undefined>;
  createPayout(payout: Omit<Payout, 'id' | 'createdAt'>): Promise<Payout>;
  updatePayout(id: string, updates: Partial<Payout>): Promise<void>;
  getDriverEarnings(driverId: string): Promise<{total: number, available: number}>;

  // Emergency contacts
  getEmergencyContacts(userId: string): Promise<EmergencyContact[]>;
  createEmergencyContact(contact: InsertEmergencyContact): Promise<EmergencyContact>;

  // Ratings
  createRating(rating: InsertRating): Promise<Rating>;
  getDriverRating(driverId: string): Promise<{rating: number, count: number}>;
}

export class MemStorage implements IStorage {
  private userMap: Map<string, User> = new Map();
  private driverMap: Map<string, Driver> = new Map();
  private rideMap: Map<string, Ride> = new Map();
  private paymentMap: Map<string, Payment> = new Map();
  private payoutMap: Map<string, Payout> = new Map();
  private emergencyContactMap: Map<string, EmergencyContact> = new Map();
  private ratingMap: Map<string, Rating> = new Map();

  async getUser(id: string): Promise<User | undefined> {
    return this.userMap.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.userMap.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const hashedPassword = await bcrypt.hash(insertUser.password, 10);
    const user: User = {
      ...insertUser,
      id,
      password: hashedPassword,
      profilePicture: null,
      isVerified: false,
      createdAt: new Date(),
    };
    this.userMap.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.userMap.get(id);
    if (!user) return undefined;
    const updatedUser = { ...user, ...updates };
    this.userMap.set(id, updatedUser);
    return updatedUser;
  }

  async verifyPassword(email: string, password: string): Promise<User | null> {
    const user = await this.getUserByEmail(email);
    if (!user) return null;
    const isValid = await bcrypt.compare(password, user.password);
    return isValid ? user : null;
  }

  async getDriver(id: string): Promise<Driver | undefined> {
    return this.driverMap.get(id);
  }

  async getDriverByUserId(userId: string): Promise<Driver | undefined> {
    return Array.from(this.driverMap.values()).find(driver => driver.userId === userId);
  }

  async createDriver(insertDriver: InsertDriver): Promise<Driver> {
    const id = randomUUID();
    const driver: Driver = {
      ...insertDriver,
      id,
      status: "pending",
      isOnline: false,
      currentLocation: null,
      rating: "0.00",
      totalRides: 0,
      earnings: "0.00",
      createdAt: new Date(),
    };
    this.driverMap.set(id, driver);
    return driver;
  }

  async updateDriver(id: string, updates: Partial<Driver>): Promise<Driver | undefined> {
    const driver = this.driverMap.get(id);
    if (!driver) return undefined;
    const updatedDriver = { ...driver, ...updates };
    this.driverMap.set(id, updatedDriver);
    return updatedDriver;
  }

  async getAvailableDrivers(location: {lat: number, lng: number}, radius: number): Promise<Driver[]> {
    // Simple distance calculation for demo purposes
    return Array.from(this.driverMap.values()).filter(driver => 
      driver.isOnline && 
      driver.status === "approved" &&
      driver.currentLocation
    );
  }

  async updateDriverLocation(driverId: string, location: {lat: number, lng: number}): Promise<void> {
    const driver = this.driverMap.get(driverId);
    if (driver) {
      driver.currentLocation = location;
      this.driverMap.set(driverId, driver);
    }
  }

  async updateDriverStatus(driverId: string, isOnline: boolean): Promise<void> {
    const driver = this.driverMap.get(driverId);
    if (driver) {
      driver.isOnline = isOnline;
      this.driverMap.set(driverId, driver);
    }
  }

  async getPendingDrivers(): Promise<Driver[]> {
    return Array.from(this.driverMap.values()).filter(driver => driver.status === "pending");
  }

  async approveDriver(driverId: string): Promise<void> {
    const driver = this.driverMap.get(driverId);
    if (driver) {
      driver.status = "approved";
      this.driverMap.set(driverId, driver);
    }
  }

  async rejectDriver(driverId: string): Promise<void> {
    const driver = this.driverMap.get(driverId);
    if (driver) {
      driver.status = "rejected";
      this.driverMap.set(driverId, driver);
    }
  }

  async getRide(id: string): Promise<Ride | undefined> {
    return this.rideMap.get(id);
  }

  async createRide(insertRide: InsertRide): Promise<Ride> {
    const id = randomUUID();
    const ride: Ride = {
      ...insertRide,
      id,
      status: "pending",
      fare: null,
      distance: null,
      duration: null,
      otpCode: null,
      createdAt: new Date(),
      acceptedAt: null,
      startedAt: null,
      completedAt: null,
    };
    this.rideMap.set(id, ride);
    return ride;
  }

  async updateRide(id: string, updates: Partial<Ride>): Promise<Ride | undefined> {
    const ride = this.rideMap.get(id);
    if (!ride) return undefined;
    const updatedRide = { ...ride, ...updates };
    this.rideMap.set(id, updatedRide);
    return updatedRide;
  }

  async getUserRides(userId: string): Promise<Ride[]> {
    return Array.from(this.rideMap.values())
      .filter(ride => ride.passengerId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getDriverRides(driverId: string): Promise<Ride[]> {
    return Array.from(this.rideMap.values())
      .filter(ride => ride.driverId === driverId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getActiveRides(): Promise<Ride[]> {
    return Array.from(this.rideMap.values())
      .filter(ride => ["pending", "accepted", "in_progress"].includes(ride.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async assignDriver(rideId: string, driverId: string): Promise<void> {
    const ride = this.rideMap.get(rideId);
    if (ride) {
      ride.driverId = driverId;
      ride.status = "accepted";
      ride.acceptedAt = new Date();
      this.rideMap.set(rideId, ride);
    }
  }

  async generateOtp(rideId: string): Promise<string> {
    const otp = Math.floor(1000 + Math.random() * 9000).toString();
    const ride = this.rideMap.get(rideId);
    if (ride) {
      ride.otpCode = otp;
      this.rideMap.set(rideId, ride);
    }
    return otp;
  }

  async verifyOtp(rideId: string, otp: string): Promise<boolean> {
    const ride = this.rideMap.get(rideId);
    return ride?.otpCode === otp;
  }

  async createPayment(insertPayment: InsertPayment): Promise<Payment> {
    const id = randomUUID();
    const payment: Payment = {
      ...insertPayment,
      id,
      status: "pending",
      createdAt: new Date(),
    };
    this.paymentMap.set(id, payment);
    return payment;
  }

  async updatePayment(id: string, updates: Partial<Payment>): Promise<Payment | undefined> {
    const payment = this.paymentMap.get(id);
    if (!payment) return undefined;
    const updatedPayment = { ...payment, ...updates };
    this.paymentMap.set(id, updatedPayment);
    return updatedPayment;
  }

  async createPayout(payout: Omit<Payout, 'id' | 'createdAt'>): Promise<Payout> {
    const id = randomUUID();
    const newPayout: Payout = {
      ...payout,
      id,
      createdAt: new Date(),
    };
    this.payoutMap.set(id, newPayout);
    return newPayout;
  }

  async updatePayout(id: string, updates: Partial<Payout>): Promise<void> {
    const payout = this.payoutMap.get(id);
    if (payout) {
      const updatedPayout = { ...payout, ...updates };
      this.payoutMap.set(id, updatedPayout);
    }
  }

  async getDriverEarnings(driverId: string): Promise<{total: number, available: number}> {
    const driver = this.driverMap.get(driverId);
    const total = parseFloat(driver?.earnings || "0");
    const payouts = Array.from(this.payoutMap.values())
      .filter(payout => payout.driverId === driverId && payout.status === "completed");
    const paid = payouts.reduce((sum, payout) => sum + parseFloat(payout.amount), 0);
    return { total, available: total - paid };
  }

  async getEmergencyContacts(userId: string): Promise<EmergencyContact[]> {
    return Array.from(this.emergencyContactMap.values())
      .filter(contact => contact.userId === userId);
  }

  async createEmergencyContact(insertContact: InsertEmergencyContact): Promise<EmergencyContact> {
    const id = randomUUID();
    const contact: EmergencyContact = { ...insertContact, id };
    this.emergencyContactMap.set(id, contact);
    return contact;
  }

  async createRating(insertRating: InsertRating): Promise<Rating> {
    const id = randomUUID();
    const rating: Rating = {
      ...insertRating,
      id,
      createdAt: new Date(),
    };
    this.ratingMap.set(id, rating);
    return rating;
  }

  async getDriverRating(driverId: string): Promise<{rating: number, count: number}> {
    const ratings = Array.from(this.ratingMap.values())
      .filter(rating => rating.driverId === driverId);
    const count = ratings.length;
    const average = count > 0 
      ? ratings.reduce((sum, rating) => sum + rating.rating, 0) / count 
      : 0;
    return { rating: average, count };
  }
}

export const storage = new MemStorage();
