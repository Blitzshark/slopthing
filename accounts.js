import { loadout } from "./public/catalog.js";
import {
  SHOP_ITEMS,
  ACCESSORY_SLOTS,
  appearance,
  canStand,
  WORLD_LIMIT,
} from "./public/shared.js";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
const scrypt = promisify(scryptCallback);
const MONTH = 30 * 24 * 60 * 60 * 1000;
const SESSION_LIFETIME = 90 * 24 * 60 * 60 * 1000;
export function accountStore(filename) {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, renamed_at INTEGER NOT NULL, appearance TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS wallets(account_id TEXT PRIMARY KEY REFERENCES accounts(id),coins INTEGER NOT NULL DEFAULT 100 CHECK(coins>=0));
    CREATE TABLE IF NOT EXISTS inventory(account_id TEXT REFERENCES accounts(id),item_id TEXT NOT NULL,PRIMARY KEY(account_id,item_id));
    CREATE TABLE IF NOT EXISTS rewards(account_id TEXT REFERENCES accounts(id),round_id TEXT NOT NULL,PRIMARY KEY(account_id,round_id));
    CREATE TABLE IF NOT EXISTS profiles(account_id TEXT PRIMARY KEY REFERENCES accounts(id),home TEXT,position TEXT,settings TEXT NOT NULL DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS friendships(requester TEXT REFERENCES accounts(id),target TEXT REFERENCES accounts(id),status TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(requester,target),CHECK(requester!=target));
    INSERT OR IGNORE INTO wallets(account_id) SELECT id FROM accounts;`);
  const publicAccount = (a) =>
    a
      ? {
          id: a.id,
          username: a.username,
          appearance: JSON.parse(a.appearance),
          renameAvailableAt: a.renamed_at + MONTH,
          coins:
            db.prepare("SELECT coins FROM wallets WHERE account_id=?").get(a.id)
              ?.coins || 0,
          inventory: owned(a.id),
          profile: profile(a.id),
        }
      : null;
  const tokenHash = (token) => createHash("sha256").update(token).digest("hex");
  function current(token) {
    if (!token) return null;
    return db
      .prepare(
        "SELECT a.* FROM accounts a JOIN sessions s ON s.account_id=a.id WHERE s.token=? AND s.expires>?",
      )
      .get(tokenHash(token), Date.now());
  }
  async function register(username, password, look) {
    if (typeof username !== "string" || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      throw Error("Use 3–20 letters, numbers, or underscores.");
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      throw Error("Use a password between 10 and 128 characters.");
    const salt = randomBytes(16).toString("hex"),
      hash = (await scrypt(password, salt, 64)).toString("hex"),
      id = randomBytes(16).toString("hex");
    try {
      db.prepare("INSERT INTO accounts VALUES (?,?,?,?,?,?)").run(
        id,
        username,
        salt,
        hash,
        Date.now(),
        JSON.stringify({
          ...appearance(look),
          hat: "none",
          face: "none",
          back: "none",
          neck: "none",
        }),
      );
    } catch (e) {
      if (e.code?.includes("CONSTRAINT") || e.message.includes("UNIQUE"))
        throw Error("Username is already taken.");
      throw e;
    }
    db.prepare("INSERT INTO wallets(account_id) VALUES (?)").run(id);
    return db.prepare("SELECT * FROM accounts WHERE id=?").get(id);
  }
  async function login(username, password) {
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      password.length > 128
    )
      throw Error("Incorrect username or password.");
    const a = db
      .prepare("SELECT * FROM accounts WHERE username=?")
      .get(username);
    const result = await scrypt(
      password,
      a?.salt || "not-a-real-account-salt",
      64,
    );
    if (!a || !timingSafeEqual(Buffer.from(a.hash, "hex"), result))
      throw Error("Incorrect username or password.");
    return a;
  }
  function session(a) {
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      tokenHash(token),
      a.id,
      Date.now() + SESSION_LIFETIME,
    );
    return token;
  }
  function renew(token) {
    if (token)
      db.prepare(
        "UPDATE sessions SET expires=? WHERE token=? AND expires>?",
      ).run(Date.now() + SESSION_LIFETIME, tokenHash(token), Date.now());
  }
  function spend(id, amount) {
    if (!Number.isSafeInteger(amount) || amount < 0)
      throw Error("Invalid price.");
    const result = db
      .prepare(
        "UPDATE wallets SET coins=coins-? WHERE account_id=? AND coins>=?",
      )
      .run(amount, id, amount);
    if (!result.changes) throw Error("Not enough coins.");
  }
  function logout(token) {
    if (token)
      db.prepare("DELETE FROM sessions WHERE token=?").run(tokenHash(token));
  }
  function rename(a, username) {
    if (Date.now() < a.renamed_at + MONTH)
      throw Error(
        `You can change your username on ${new Date(a.renamed_at + MONTH).toISOString().slice(0, 10)}.`,
      );
    if (typeof username !== "string" || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      throw Error("Use 3–20 letters, numbers, or underscores.");
    try {
      db.prepare("UPDATE accounts SET username=?,renamed_at=? WHERE id=?").run(
        username,
        Date.now(),
        a.id,
      );
    } catch (e) {
      if (e.message.includes("UNIQUE"))
        throw Error("Username is already taken.");
      throw e;
    }
    return db.prepare("SELECT * FROM accounts WHERE id=?").get(a.id);
  }
  function owned(id) {
    return db
      .prepare("SELECT item_id FROM inventory WHERE account_id=?")
      .all(id)
      .map((row) => row.item_id);
  }
  function authorizeLook(a, value) {
    const look = appearance(value),
      items = a ? owned(a.id) : [];
    for (const slot of ACCESSORY_SLOTS)
      if (look[slot] !== "none" && !items.includes(look[slot]))
        look[slot] = "none";
    return look;
  }
  function saveLook(a, look) {
    look = authorizeLook(a, look);
    db.prepare("UPDATE accounts SET appearance=? WHERE id=?").run(
      JSON.stringify(look),
      a.id,
    );
  }
  function purchase(a, id) {
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (!item) throw Error("Unknown accessory.");
    db.exec("BEGIN IMMEDIATE");
    try {
      if (!owned(a.id).includes(id)) {
        const result = db
          .prepare(
            "UPDATE wallets SET coins=coins-? WHERE account_id=? AND coins>=?",
          )
          .run(item.price, a.id, item.price);
        if (!result.changes)
          throw Error("Not enough coins. Earn more by finishing minigames.");
        db.prepare("INSERT INTO inventory VALUES (?,?)").run(a.id, id);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return db.prepare("SELECT * FROM accounts WHERE id=?").get(a.id);
  }
  function equip(a, id) {
    const look = appearance(JSON.parse(a.appearance));
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (item) {
      if (!owned(a.id).includes(id)) throw Error("Buy this accessory first.");
      look[item.slot] = id;
    } else if (ACCESSORY_SLOTS.includes(id)) look[id] = "none";
    else throw Error("Unknown accessory.");
    saveLook(a, look);
    return db.prepare("SELECT * FROM accounts WHERE id=?").get(a.id);
  }
  function reward(id, roundId, amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || amount > 100)
      return false;
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = db
        .prepare("INSERT OR IGNORE INTO rewards VALUES (?,?)")
        .run(id, roundId);
      if (result.changes)
        db.prepare("UPDATE wallets SET coins=coins+? WHERE account_id=?").run(
          amount,
          id,
        );
      db.exec("COMMIT");
      return !!result.changes;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function profile(id) {
    const p = db.prepare("SELECT * FROM profiles WHERE account_id=?").get(id);
    return p
      ? {
          home: JSON.parse(p.home || "null"),
          position: JSON.parse(p.position || "null"),
          settings: JSON.parse(p.settings),
        }
      : { home: null, position: null, settings: {} };
  }
  function validPosition(p) {
    if (
      !p ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.z) ||
      Math.abs(p.x) > WORLD_LIMIT ||
      Math.abs(p.z) > WORLD_LIMIT ||
      !canStand(p.x, p.z)
    )
      throw Error("Choose a safe place on foot.");
    return { x: p.x, z: p.z };
  }
  function saveProfile(a, { home, position, settings } = {}) {
    const old = profile(a.id);
    if (home !== undefined) old.home = validPosition(home);
    if (position !== undefined) old.position = validPosition(position);
    if (settings) {
      if (settings.loadout) old.settings.loadout = loadout(settings.loadout);
      if (typeof settings.allowGrab === "boolean")
        old.settings.allowGrab = settings.allowGrab;
      for (const k of ["music", "musicVolume", "mouseFree"])
        if (k in settings) {
          if (k === "musicVolume" && Number.isFinite(settings[k]))
            old.settings[k] = Math.max(0, Math.min(1, settings[k]));
          else if (k !== "musicVolume" && typeof settings[k] === "boolean")
            old.settings[k] = settings[k];
        }
    }
    db.prepare(
      "INSERT INTO profiles VALUES (?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET home=excluded.home,position=excluded.position,settings=excluded.settings",
    ).run(
      a.id,
      JSON.stringify(old.home),
      JSON.stringify(old.position),
      JSON.stringify(old.settings),
    );
    return old;
  }
  function social(a) {
    const rows = db
      .prepare(
        `SELECT f.*,r.username AS from_name,t.username AS to_name FROM friendships f JOIN accounts r ON r.id=f.requester JOIN accounts t ON t.id=f.target WHERE f.requester=? OR f.target=?`,
      )
      .all(a.id, a.id);
    return {
      friends: rows
        .filter((r) => r.status === "accepted")
        .map((r) => ({
          id: r.requester === a.id ? r.target : r.requester,
          username: r.requester === a.id ? r.to_name : r.from_name,
        })),
      incoming: rows
        .filter((r) => r.status === "pending" && r.target === a.id)
        .map((r) => ({ id: r.requester, username: r.from_name })),
      outgoing: rows
        .filter((r) => r.status === "pending" && r.requester === a.id)
        .map((r) => ({ id: r.target, username: r.to_name })),
    };
  }
  function friend(a, action, value) {
    if (action === "request") {
      if (typeof value !== "string") throw Error("Enter a username.");
      const target = db
        .prepare("SELECT id FROM accounts WHERE username=?")
        .get(value);
      if (!target) throw Error("Username not found.");
      if (target.id === a.id) throw Error("That is your own account.");
      if (social(a).friends.length >= 100) throw Error("Friend list is full.");
      const existing = db
        .prepare(
          "SELECT * FROM friendships WHERE (requester=? AND target=?) OR (requester=? AND target=?)",
        )
        .get(a.id, target.id, target.id, a.id);
      if (existing) {
        if (existing.requester !== a.id && existing.status === "pending")
          throw Error(
            "This player already sent you a request. Accept it below.",
          );
        return social(a);
      }
      db.prepare("INSERT INTO friendships VALUES (?,?,?,?)").run(
        a.id,
        target.id,
        "pending",
        Date.now(),
      );
    } else if (action === "accept") {
      const result = db
        .prepare(
          "UPDATE friendships SET status='accepted' WHERE requester=? AND target=? AND status='pending'",
        )
        .run(value, a.id);
      if (!result.changes) throw Error("Friend request no longer exists.");
    } else if (action === "remove" || action === "decline") {
      db.prepare(
        "DELETE FROM friendships WHERE (requester=? AND target=?) OR (requester=? AND target=?)",
      ).run(a.id, value, value, a.id);
    } else throw Error("Unknown friend action.");
    return social(a);
  }
  return {
    profile,
    saveProfile,
    social,
    friend,
    purchase,
    equip,
    reward,
    authorizeLook,
    register,
    login,
    current,
    session,
    renew,
    spend,
    logout,
    rename,
    saveLook,
    publicAccount,
    close: () => db.close(),
  };
}
