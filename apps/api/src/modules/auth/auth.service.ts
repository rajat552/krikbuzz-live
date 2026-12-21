import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import type { LoginRequest, SignupRequest } from '@krikbuzz/contracts';
import { env } from '../../config/env.js';
import { prisma } from '../../db/client.js';
import { ConflictError, UnauthorizedError } from '../../shared/errors.js';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
}

function issueToken(user: PublicUser): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: env.JWT_TTL_SECONDS,
    }
  );
}

export async function signupFan(
  input: SignupRequest
): Promise<{ token: string; user: PublicUser }> {
  const canonicalEmail = input.email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: canonicalEmail },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError('An account with this email already exists.', 'EMAIL_EXISTS');
  }

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  // Role is ALWAYS forced to 'fan' on public signup
  const created = await prisma.user.create({
    data: {
      email: canonicalEmail,
      name: input.name.trim(),
      passwordHash,
      role: 'fan',
    },
    select: { id: true, email: true, name: true, role: true },
  });

  const user: PublicUser = {
    id: created.id,
    email: created.email,
    name: created.name,
    role: created.role,
  };

  return {
    token: issueToken(user),
    user,
  };
}

export async function loginUser(
  input: LoginRequest
): Promise<{ token: string; user: PublicUser }> {
  const canonicalEmail = input.email.trim().toLowerCase();

  const found = await prisma.user.findUnique({
    where: { email: canonicalEmail },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      role: true,
      disabledAt: true,
    },
  });

  if (!found || found.disabledAt) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const valid = await argon2.verify(found.passwordHash, input.password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const user: PublicUser = {
    id: found.id,
    email: found.email,
    name: found.name,
    role: found.role,
  };

  return {
    token: issueToken(user),
    user,
  };
}
