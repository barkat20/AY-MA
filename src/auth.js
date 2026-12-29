import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { queueStateSave } from "./db.js";

export function hashPassword(password, saltHex = null) {
  const clean = String(password || "");
  if (!clean) throw new Error("Password cannot be empty");
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(clean, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(String(password), salt, 64);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function signSessionToken(payload, signingSecret) {
  const secret = String(signingSecret || "");
  if (!secret) throw new Error("Missing session signing secret");
  const now = Date.now();
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      jti: crypto.randomBytes(12).toString("hex"),
      iat: now,
      exp: now + 7 * 24 * 60 * 60 * 1000,
    }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token, signingSecret) {
  if (!token || typeof token !== "string" || !signingSecret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expected = crypto
      .createHmac("sha256", String(signingSecret))
      .update(body)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > Number(parsed.exp)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export class TokenRevocationStore {
  constructor() {
    this.revoked = new Map();
  }

  revoke(jti, exp = Date.now() + 7 * 24 * 60 * 60 * 1000) {
    if (!jti || typeof jti !== "string") return;
    if (this.revoked.size > 10000) {
      const now = Date.now();
      for (const [k, expiry] of this.revoked.entries()) {
        if (expiry <= now) this.revoked.delete(k);
      }
    }
    this.revoked.set(jti, Number(exp) || Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  isRevoked(jti) {
    if (!jti) return false;
    const expiry = this.revoked.get(jti);
    if (!expiry) return false;
    if (expiry <= Date.now()) {
      this.revoked.delete(jti);
      return false;
    }
    return true;
  }
}

export class UserStore {
  constructor({ usersPath = null } = {}) {
    this.usersPath = usersPath;
    this.users = [];
    this.load();
  }

  load() {
    if (!this.usersPath || !fs.existsSync(this.usersPath)) {
      this.users = [];
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.usersPath, "utf8"));
      this.users = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.users = [];
    }
  }

  save() {
    if (!this.usersPath) return;
    try {
      fs.mkdirSync(path.dirname(this.usersPath), { recursive: true });
      fs.writeFileSync(
        this.usersPath,
        JSON.stringify(this.users, null, 2) + "\n",
        "utf8"
      );
      queueStateSave(this.usersPath, this.users);
    } catch {
      // ignore write errors in test temp contexts if removed
    }
  }

  sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName || u.username,
      phone: u.phone || "",
      notes: u.notes || "",
      role: u.role === "admin" ? "admin" : "customer",
      canViewIntegrations: Boolean(u.canViewIntegrations),
      active: u.active !== false,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt || null,
    };
  }

  listUsers() {
    return this.users.map((u) => this.sanitizeUser(u));
  }

  findByUsername(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!clean) return null;
    return this.users.find((u) => String(u.username || "").trim().toLowerCase() === clean) || null;
  }

  findById(id) {
    return this.users.find((u) => u.id === id) || null;
  }

  createUser({
    username,
    password,
    displayName = "",
    phone = "",
    notes = "",
    role = "customer",
    canViewIntegrations = true,
    active = true,
  }) {
    const cleanUsername = String(username || "").trim();
    if (!cleanUsername || cleanUsername.length < 3 || !/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)) {
      throw new Error("Username must be at least 3 characters (letters, numbers, _, -, .)");
    }
    if (!password || String(password).length < 6) {
      throw new Error("Password must be at least 6 characters");
    }
    if (this.findByUsername(cleanUsername)) {
      throw new Error(`Username "${cleanUsername}" already exists`);
    }
    const record = {
      id: `usr_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      username: cleanUsername,
      displayName: String(displayName || cleanUsername).trim(),
      phone: String(phone || "").trim(),
      notes: String(notes || "").trim(),
      role: role === "admin" ? "admin" : "customer",
      canViewIntegrations: Boolean(canViewIntegrations),
      active: active !== false,
      tokenVersion: 1,
      passwordHash: hashPassword(String(password)),
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    this.users.unshift(record);
    this.save();
    return this.sanitizeUser(record);
  }

  updateUser(id, patch = {}) {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    const curr = this.users[idx];
    const next = { ...curr, tokenVersion: Number(curr.tokenVersion || 1) };
    if (typeof patch.displayName === "string") next.displayName = patch.displayName.trim() || curr.username;
    if (typeof patch.phone === "string") next.phone = patch.phone.trim();
    if (typeof patch.notes === "string") next.notes = patch.notes.trim();
    if (typeof patch.active === "boolean") {
      if (patch.active !== (curr.active !== false)) {
        next.tokenVersion += 1;
      }
      next.active = patch.active;
    }
    if (typeof patch.canViewIntegrations === "boolean") {
      next.canViewIntegrations = patch.canViewIntegrations;
    }
    if (typeof patch.password === "string" && patch.password.trim()) {
      if (patch.password.trim().length < 6) {
        throw new Error("Password must be at least 6 characters");
      }
      next.passwordHash = hashPassword(patch.password.trim());
      next.tokenVersion += 1;
    }
    this.users[idx] = next;
    this.save();
    return this.sanitizeUser(next);
  }

  markLogin(id) {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return;
    this.users[idx].lastLoginAt = new Date().toISOString();
    this.save();
  }

  deleteUser(id) {
    const before = this.users.length;
    this.users = this.users.filter((u) => u.id !== id);
    if (this.users.length !== before) {
      this.save();
      return true;
    }
    return false;
  }
}
