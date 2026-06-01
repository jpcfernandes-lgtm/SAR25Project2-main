import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { Request, Response } from 'express';
import * as jwt from 'jsonwebtoken';
import config from '../config/config';
import User from '../models/user';
interface AuthBody {
  name?: string; 
  email?: string; 
  username?: string; 
  password?: string;
  latitude?: number;
  longitude?: number;
}
const hashPassword = (password: string): string => {
  const salt = randomBytes(16).toString('hex');
  const hashedPassword = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hashedPassword}`;
};
const verifyPassword = (password: string, storedPassword: string): boolean => {
  const [salt, storedHash] = storedPassword.split(':');
  if (!salt || !storedHash) {
    return false;
  }
  const hashedPassword = scryptSync(password, salt, 64);
  const storedBuffer = Buffer.from(storedHash, 'hex');
  if (storedBuffer.length !== hashedPassword.length) {
    return false;
  }
  return timingSafeEqual(storedBuffer, hashedPassword);
};
const sendAuthError = (res: Response, err: unknown): void => {
  if (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    err.name === 'ValidationError' &&
    'message' in err &&
    typeof err.message === 'string'
  ) {
    res.status(400).json({ message: err.message });
    return;
  }
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 11000
  ) {
    const duplicateField = 'keyPattern' in err && typeof err.keyPattern === 'object' && err.keyPattern !== null
      ? Object.keys(err.keyPattern)[0]
      : 'field';
    res.status(409).json({ message: `${duplicateField} already exists.` });
    return;
  }
  console.error(err);
  res.status(500).json({ message: 'Internal server error.' });
};
export const authenticate = async (req: Request, res: Response): Promise<void> => { 
  const { username, password, latitude, longitude } = req.body as AuthBody;
  if (!username || !password) {
    res.status(400).json({ message: 'Username and password are required.' });
    return;
  }
  try {
    const user = await User.findOne({ username }).select('+password');
    if (!user || !verifyPassword(password, user.password)) {
      res.status(401).json({ message: 'Invalid username or password.' });
      return;
    }
    user.islogged = true; 
    user.latitude = typeof latitude === 'number' ? latitude : user.latitude;
    user.longitude = typeof longitude === 'number' ? longitude : user.longitude;
    await user.save();
    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username
      },
      config.jwtSecret,
      { expiresIn: '12h' }
    );
    res.json({
      username: user.username,
      token
    });
  } catch (err) {
    sendAuthError(res, err);
  }
};
export const registerUser = async (req: Request, res: Response): Promise<void> => {
  const { name, email, username, password } = req.body as AuthBody;
  if (!name || !email || !username || !password) { 
    res.status(400).json({ message: 'Name, email, username and password are required.' });
    return;
  }
  try {
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    }).lean();
    if (existingUser) {
      const duplicateField = existingUser.email === email ? 'Email' : 'Username';
      res.status(409).json({ message: `${duplicateField} already exists.` });
      return;
    }
    const user = await User.create({
      name,
      email,
      username,
      password: hashPassword(password)
    });
    res.status(201).json({
      name: user.name,
      email: user.email,
      username: user.username,
      islogged: user.islogged,
      latitude: user.latitude,
      longitude: user.longitude,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    });
  } catch (err) {
    sendAuthError(res, err);
  }
};
export const getUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const users = await User.find({ islogged: true })
      .select('name email username islogged latitude longitude createdAt updatedAt')
      .lean();
    res.json(users);
  } catch (err) {
    sendAuthError(res, err);
  }
};
export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    const decodedToken = (req as { auth?: { username?: string; sub?: string } }).auth;
    if (!decodedToken || !decodedToken.username) {
      res.status(400).json({ message: 'User information not found in token' });
      return;
    }
   
    const user = await User.findOneAndUpdate(
      { username: decodedToken.username },
      { islogged: false },
      { new: true }
    ).select('name email username islogged latitude longitude createdAt updatedAt');
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.json({
      message: 'User logged out successfully',
      user
    });
  } catch (err) {
    sendAuthError(res, err);
  }
};
