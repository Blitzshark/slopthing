import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  randomUUID,
  randomBytes,
  scrypt as crypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(crypt),
  LIFETIME = 90 * 86400 * 1000;
export const sessionToken = (headers) =>
  headers.cookie
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("session="))
    ?.slice(8) || null;
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
export class AccountError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export class Accounts {
  constructor(file = ":memory:") {
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    // Reuse the previous game's tables, hashes and session format without overwriting accounts.
    this.db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS fps_accounts(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,salt TEXT NOT NULL,password_hash TEXT NOT NULL,created INTEGER NOT NULL,credits INTEGER NOT NULL DEFAULT 300,inventory TEXT NOT NULL DEFAULT '["steel"]',finish TEXT NOT NULL DEFAULT 'steel',models TEXT NOT NULL DEFAULT '{}',kills INTEGER NOT NULL DEFAULT 0,rounds INTEGER NOT NULL DEFAULT 0,wins INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS fps_sessions(hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES fps_accounts(id),expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS wizard_account_profiles(account_id TEXT PRIMARY KEY REFERENCES fps_accounts(id),profile_id TEXT NOT NULL UNIQUE);`);
  }
  async register(username, password) {
    username = typeof username === "string" ? username.trim() : "";
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username))
      throw new AccountError("Use 3–20 letters, numbers or underscores.");
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      throw new AccountError("Use a password between 10 and 128 characters.");
    if (
      this.db
        .prepare("SELECT id FROM fps_accounts WHERE username=? COLLATE NOCASE")
        .get(username)
    )
      throw new AccountError("That username already exists. Use Sign in.", 409);
    const salt = randomBytes(16).toString("hex"),
      hash = (await scrypt(password, salt, 64)).toString("hex"),
      id = randomUUID();
    try {
      this.db
        .prepare(
          "INSERT INTO fps_accounts(id,username,salt,password_hash,created) VALUES(?,?,?,?,?)",
        )
        .run(id, username, salt, hash, Date.now());
    } catch (e) {
      if (e.message.includes("UNIQUE"))
        throw new AccountError(
          "That username already exists. Use Sign in.",
          409,
        );
      throw e;
    }
    return { id, username };
  }
  async login(username, password) {
    username = typeof username === "string" ? username.trim() : "";
    if (
      !/^[A-Za-z0-9_]{3,20}$/.test(username) ||
      typeof password !== "string" ||
      !password.length ||
      password.length > 128
    )
      throw new AccountError("Check your username and password.", 401);
    const account = this.db
        .prepare(
          "SELECT id,username,salt,password_hash FROM fps_accounts WHERE username=? COLLATE NOCASE",
        )
        .get(username),
      hash = await scrypt(
        password,
        account?.salt || "unknown-account-salt",
        64,
      ),
      stored = Buffer.from(account?.password_hash || "", "hex");
    if (!account)
      throw new AccountError("No saved account found for that username.", 404);
    if (stored.length !== hash.length || !timingSafeEqual(stored, hash))
      throw new AccountError("That password does not match this account.", 401);
    return { id: account.id, username: account.username };
  }
  session(id) {
    const token = randomBytes(32).toString("hex");
    this.db
      .prepare("DELETE FROM fps_sessions WHERE expires<=?")
      .run(Date.now());
    this.db
      .prepare(
        "INSERT INTO fps_sessions(hash,account_id,expires) VALUES(?,?,?)",
      )
      .run(hashToken(token), id, Date.now() + LIFETIME);
    return token;
  }
  current(token) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
    return (
      this.db
        .prepare(
          "SELECT a.id,a.username FROM fps_accounts a JOIN fps_sessions s ON s.account_id=a.id WHERE s.hash=? AND s.expires>?",
        )
        .get(hashToken(token), Date.now()) || null
    );
  }
  renew(token) {
    if (token)
      this.db
        .prepare("UPDATE fps_sessions SET expires=? WHERE hash=?")
        .run(Date.now() + LIFETIME, hashToken(token));
  }
  logout(token) {
    if (token)
      this.db
        .prepare("DELETE FROM fps_sessions WHERE hash=?")
        .run(hashToken(token));
  }
  linked(id) {
    return (
      this.db
        .prepare(
          "SELECT profile_id FROM wizard_account_profiles WHERE account_id=?",
        )
        .get(id)?.profile_id || null
    );
  }
  profileOwner(id) {
    return (
      this.db
        .prepare(
          "SELECT account_id FROM wizard_account_profiles WHERE profile_id=?",
        )
        .get(id)?.account_id || null
    );
  }
  link(id, profile) {
    this.db
      .prepare(
        "INSERT INTO wizard_account_profiles(account_id,profile_id) VALUES(?,?)",
      )
      .run(id, profile);
  }
  close() {
    this.db.close();
  }
}
