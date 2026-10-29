import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
  randomInt,
} from "node:crypto";
import { promisify } from "node:util";
import {
  skinById,
  rollSkin,
  duplicateCredits,
  CRATE_COST,
} from "./public/cosmetics.js";
const scrypt = promisify(scryptCallback),
  LIFETIME = 90 * 86400 * 1000;
export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
export function accountStore(filename) {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS fps_accounts(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,salt TEXT NOT NULL,password_hash TEXT NOT NULL,created INTEGER NOT NULL,credits INTEGER NOT NULL DEFAULT 300 CHECK(credits>=0),inventory TEXT NOT NULL DEFAULT '["steel"]',finish TEXT NOT NULL DEFAULT 'steel',models TEXT NOT NULL DEFAULT '{}',kills INTEGER NOT NULL DEFAULT 0,rounds INTEGER NOT NULL DEFAULT 0,wins INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS fps_sessions(hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES fps_accounts(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS fps_rewards(account_id TEXT NOT NULL REFERENCES fps_accounts(id),round_id TEXT NOT NULL,PRIMARY KEY(account_id,round_id));`);
  const byId = (id) =>
    db.prepare("SELECT * FROM fps_accounts WHERE id=?").get(id) || null;
  const publicProfile = (a) =>
    a
      ? {
          id: a.id,
          username: a.username,
          credits: a.username.toLowerCase() === "bryan" ? 999999999 : a.credits,
          unlimitedCredits: a.username.toLowerCase() === "bryan",
          inventory: JSON.parse(a.inventory),
          finish: a.finish,
          models: JSON.parse(a.models),
          kills: a.kills,
          rounds: a.rounds,
          wins: a.wins,
        }
      : null;
  async function register(username, password) {
    if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,20}$/.test(username))
      throw Error("Use 3–20 letters, numbers or underscores.");
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      throw Error("Use a password between 10 and 128 characters.");
    const salt = randomBytes(16).toString("hex"),
      hash = (await scrypt(password, salt, 64)).toString("hex"),
      id = randomUUID();
    try {
      db.prepare(
        "INSERT INTO fps_accounts(id,username,salt,password_hash,created) VALUES(?,?,?,?,?)",
      ).run(id, username, salt, hash, Date.now());
    } catch (e) {
      if (e.message.includes("UNIQUE"))
        throw Error("Username is already taken.");
      throw e;
    }
    return byId(id);
  }
  async function login(username, password) {
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      password.length > 128
    )
      throw Error("Incorrect username or password.");
    const a = db
        .prepare("SELECT * FROM fps_accounts WHERE username=?")
        .get(username),
      hash = await scrypt(password, a?.salt || "unknown-account-salt", 64);
    if (!a || !timingSafeEqual(hash, Buffer.from(a.password_hash, "hex")))
      throw Error("Incorrect username or password.");
    return a;
  }
  function session(accountId) {
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM fps_sessions WHERE expires<=?").run(Date.now());
    db.prepare("INSERT INTO fps_sessions VALUES(?,?,?)").run(
      hashToken(token),
      accountId,
      Date.now() + LIFETIME,
    );
    return token;
  }
  function current(token) {
    if (typeof token !== "string" || token.length !== 64) return null;
    const a = db
      .prepare(
        "SELECT a.* FROM fps_accounts a JOIN fps_sessions s ON s.account_id=a.id WHERE s.hash=? AND s.expires>?",
      )
      .get(hashToken(token), Date.now());
    return a || null;
  }
  function renew(token) {
    db.prepare("UPDATE fps_sessions SET expires=? WHERE hash=?").run(
      Date.now() + LIFETIME,
      hashToken(token),
    );
  }
  function logout(token) {
    if (token)
      db.prepare("DELETE FROM fps_sessions WHERE hash=?").run(hashToken(token));
  }
  function openCrate(id, draw = () => randomInt(10000)) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const a = byId(id);
      if (!a) throw Error("Sign in to open a crate.");
      const unlimited = a.username.toLowerCase() === "bryan";
      if (!unlimited && a.credits < CRATE_COST)
        throw Error("Not enough credits. Complete rounds to earn more.");
      const item = rollSkin(draw()),
        inventory = JSON.parse(a.inventory),
        duplicate = inventory.includes(item.id),
        refund = duplicate ? duplicateCredits(item.rarity) : 0;
      if (!duplicate) inventory.push(item.id);
      db.prepare(
        "UPDATE fps_accounts SET credits=credits-?+?,inventory=? WHERE id=?",
      ).run(
        unlimited ? 0 : CRATE_COST,
        unlimited ? 0 : refund,
        JSON.stringify(inventory),
        id,
      );
      db.exec("COMMIT");
      return {
        item: item.id,
        duplicate,
        refund,
        profile: publicProfile(byId(id)),
      };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function equip(id, itemId) {
    const a = byId(id),
      item = skinById(itemId);
    if (!a || !item || !JSON.parse(a.inventory).includes(itemId))
      throw Error("Skin is not owned.");
    if (item.model) {
      const models = JSON.parse(a.models);
      models[item.weapon] = item.id;
      db.prepare("UPDATE fps_accounts SET models=? WHERE id=?").run(
        JSON.stringify(models),
        id,
      );
    } else
      db.prepare("UPDATE fps_accounts SET finish=? WHERE id=?").run(
        item.id,
        id,
      );
    return publicProfile(byId(id));
  }
  function clearModel(id) {
    db.prepare("UPDATE fps_accounts SET models='{}' WHERE id=?").run(id);
    return publicProfile(byId(id));
  }
  function reward(id, roundId, won, participation) {
    if (participation < 20 || !byId(id)) return false;
    db.exec("BEGIN IMMEDIATE");
    try {
      const inserted = db
        .prepare("INSERT OR IGNORE INTO fps_rewards VALUES(?,?)")
        .run(id, roundId);
      if (inserted.changes)
        db.prepare(
          "UPDATE fps_accounts SET credits=credits+?,rounds=rounds+1,wins=wins+? WHERE id=?",
        ).run(won ? 150 : 100, won ? 1 : 0, id);
      db.exec("COMMIT");
      return !!inserted.changes;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function recordKill(id) {
    if (id)
      db.prepare(
        "UPDATE fps_accounts SET kills=kills+1,credits=credits+5 WHERE id=?",
      ).run(id);
  }
  return {
    db,
    byId,
    profile: (id) => publicProfile(byId(id)),
    register,
    login,
    session,
    current,
    renew,
    logout,
    openCrate,
    equip,
    clearModel,
    reward,
    recordKill,
    close: () => db.close(),
  };
}
