/**
 * Pure domain helpers for per-session auto-assigned 6-digit PINs, identity
 * passphrase normalization, constant-time PIN verification, and safe initials.
 *
 * Strictly zero DOM, Node, or browser-storage dependencies.
 */

import { sha256HexSync } from "./answerHash";
import type { SessionPinAuth, StudentProfile } from "./types";

const PIN_SALT_RE = /^[0-9a-f]{16,64}$/;
const SIX_DIGIT_PIN_RE = /^\d{6}$/;

function normalizeIdentityField(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Strips spaces and hyphens from a typed PIN string.
 */
export function normalizePinInput(raw: string): string {
  return raw.replace(/[\s-]+/g, "").trim();
}

/**
 * Formats a 6-digit PIN string (e.g. `"482915"`) as `"482 915"` for display.
 */
export function formatPinDisplay(pin: string): string {
  const norm = normalizePinInput(pin);
  if (norm.length !== 6) return norm;
  return `${norm.slice(0, 3)} ${norm.slice(3)}`;
}

/**
 * Builds the canonical passphrase used both for PIN hash verification and
 * Web Crypto PBKDF2 key derivation for encrypted local recovery.
 */
export function buildIdentityPassphrase(student: StudentProfile, rawPin: string): string {
  const first = normalizeIdentityField(student.firstName);
  const last = normalizeIdentityField(student.lastName);
  const group = normalizeIdentityField(student.group);
  return `aprende-bd-v1|${first}|${last}|${group}|${normalizePinInput(rawPin)}`;
}

/**
 * Computes the salted SHA-256 verification digest for a student's PIN.
 */
export function computeSessionPinHash(
  student: StudentProfile,
  rawPin: string,
  pinSalt: string,
): string {
  return sha256HexSync(`pin-verify|${pinSalt}|${buildIdentityPassphrase(student, rawPin)}`);
}

/**
 * Generates a unique 6-digit PIN and its salted hash from student identity
 * plus fresh per-session cryptographic entropy hex.
 */
export function generateSessionPin(
  student: StudentProfile,
  entropyHex: string,
): { readonly pin: string; readonly pinAuth: SessionPinAuth } {
  const pinSalt = sha256HexSync(`pin-salt|${entropyHex}`).slice(0, 32);
  const seedHex = sha256HexSync(
    `pin-gen|${pinSalt}|${buildIdentityPassphrase(student, "")}|${entropyHex}`,
  );
  const num = ((parseInt(seedHex.slice(0, 8), 16) >>> 0) % 900_000) + 100_000;
  const pin = String(num);
  const pinHash = computeSessionPinHash(student, pin, pinSalt);
  return { pin, pinAuth: { pinSalt, pinHash } };
}

/**
 * Verifies a user-entered PIN against stored `SessionPinAuth` using a
 * constant-time comparison.
 */
export function verifySessionPin(
  student: StudentProfile,
  rawPin: string,
  pinAuth: SessionPinAuth,
): boolean {
  const norm = normalizePinInput(rawPin);
  if (!SIX_DIGIT_PIN_RE.test(norm)) return false;
  if (!PIN_SALT_RE.test(pinAuth.pinSalt)) return false;
  const candidateHash = computeSessionPinHash(student, norm, pinAuth.pinSalt);
  return constantTimeHexEqual(candidateHash, pinAuth.pinHash);
}

/**
 * Returns privacy-preserving uppercase initials (e.g. `"E. C."`) for the
 * local recovery notice without exposing the student's full name.
 */
export function buildStudentInitials(student: StudentProfile): string {
  const firstInitial = student.firstName.trim().charAt(0).toUpperCase();
  const lastInitial = student.lastName.trim().charAt(0).toUpperCase();
  const parts = [firstInitial, lastInitial].filter(Boolean).map((ch) => `${ch}.`);
  return parts.join(" ");
}
