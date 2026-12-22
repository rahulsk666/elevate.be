import { jwtPayload } from 'src/types/jwtPayload.types';

export type RequestWithUser = Request & {
  user: jwtPayload;
  accesstoken?: string;
  refreshtoken?: string;
};

export type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  email_verified_at: string | null;
  refresh_token: string | null;
  created_at: string;
  updated_at: string;
};

export type SocialUser = {
  name: string;
  email: string;
  image: string;
};

export type PasswordUser = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  avatarUrl: string;
  bio: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  hashedRefreshToken: string | null;
  passwordHash: string | null;
};

export type CreatePasswordUserInput = {
  name: string;
  email: string;
  username: string;
  passwordHash: string;
};
