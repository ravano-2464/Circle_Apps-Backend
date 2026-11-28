import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

export const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET || process.env.SECRET_KEY;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return secret;
};

export const verifyToken = (token: string) => {
  return jwt.verify(token, getJwtSecret());
};

export const hashPassword = (password: string): string => {
  return bcrypt.hashSync(password, 10);
};
