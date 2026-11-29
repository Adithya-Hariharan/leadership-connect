import bcrypt from "bcryptjs"
import { createHash, randomBytes } from "node:crypto"

export const hashPassword = (plain: string) => bcrypt.hash(plain, 10)
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash)

/** Random URL-safe token plus the SHA-256 hash we store (never the raw token). */
export function createToken() {
  const token = randomBytes(32).toString("base64url")
  return { token, tokenHash: hashToken(token) }
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")
