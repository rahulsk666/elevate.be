import { UUID } from 'crypto';

export class User {
  id: UUID;
  name: string;
  email: string;
  username: string | null;
  avatarUrl: string;
  bio: string;
  emailVerifiedAt: Date | null;
  emailVerified: boolean;
  hasPassword: boolean;
  readonly createdAt: Date;
  updatedAt: Date;
  hashedRefreshToken: string | null;
}
