import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { type IUser, User, type UserRole } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import type { LoginInput, RegisterInput } from '../../validators/auth.validators.js';

export interface SafeUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResponseDto {
  token: string;
  user: SafeUserDto;
}

function toSafeUser(user: IUser): SafeUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user: IUser): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    options
  );
}

export async function registerUser(input: RegisterInput): Promise<AuthResponseDto> {
  const normalizedEmail = input.email.toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();

  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: normalizedEmail,
    passwordHash,
    role: 'member',
  });

  return {
    token: signAccessToken(user),
    user: toSafeUser(user),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResponseDto> {
  const normalizedEmail = input.email.toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  return {
    token: signAccessToken(user),
    user: toSafeUser(user),
  };
}

export async function getCurrentUser(userId: string): Promise<SafeUserDto> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
  }

  return toSafeUser(user);
}
