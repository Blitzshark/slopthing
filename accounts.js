import { finishById, rollFinish } from "./public/cosmetics.js";
import { appearance } from "./public/shared.js";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
const scrypt = promisify(scryptCallback),
  MONTH = 30 * 24 * 60 * 60 * 1000,
  SESSION_LIFETIME = 90 * 24 * 60 * 60 * 1000;
export function accountStore(filename) {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,salt TEXT NOT NULL,hash TEXT NOT NULL,renamed_at INTEGER NOT NULL,appearance TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS friendships(requester TEXT REFERENCES accounts(id),target TEXT REFERENCES accounts(id),status TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(requester,target),CHECK(requester!=target));
 CREATE TABLE IF NOT EXISTS cosmetics(account_id TEXT PRIMARY KEY REFERENCES accounts(id),crates INTEGER NOT NULL DEFAULT 3 CHECK(crates>=0),salvage INTEGER NOT NULL DEFAULT 0,equipped TEXT NOT NULL DEFAULT 'steel',inventory TEXT NOT NULL DEFAULT '["steel"]');
 CREATE TABLE IF NOT EXISTS cosmetic_awards(account_id TEXT REFERENCES accounts(id),match_id TEXT NOT NULL,PRIMARY KEY(account_id,match_id));`);
  if (
    !db
      .prepare("PRAGMA table_info(cosmetics)")
      .all()
      .some((c) => c.name === "weapon_skins")
  )
    db.exec(
      "ALTER TABLE cosmetics ADD COLUMN weapon_skins TEXT NOT NULL DEFAULT '{}'",
    );
  const publicAccount = (a) =>
    a
      ? {
          id: a.id,
          username: a.username,
          appearance: appearance(JSON.parse(a.appearance)),
          renameAvailableAt: a.renamed_at + MONTH,
          finish: cosmetics(a).equipped,
          skins: cosmetics(a).weaponSkins,
        }
      : null;
  const tokenHash = (token) => createHash("sha256").update(token).digest("hex");
  function current(token) {
    if (!token) return null;
    return (
      db
        .prepare(
          "SELECT a.* FROM accounts a JOIN sessions s ON s.account_id=a.id WHERE s.token=? AND s.expires>?",
        )
        .get(tokenHash(token), Date.now()) || null
    );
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

  function cosmetics(a) {
    db.prepare("INSERT OR IGNORE INTO cosmetics(account_id) VALUES (?)").run(
      a.id,
    );
    const row = db
      .prepare("SELECT * FROM cosmetics WHERE account_id=?")
      .get(a.id);
    return {
      crates: row.crates,
      salvage: row.salvage,
      equipped: row.equipped,
      inventory: JSON.parse(row.inventory),
      weaponSkins: JSON.parse(row.weapon_skins),
    };
  }
  function crateAction(a, data, draw = null) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const profile = cosmetics(a);
      let reward = null,
        duplicate = false;
      if (data.action === "open") {
        if (profile.crates < 1)
          throw Error("No crates available. Complete a match to earn more.");
        reward = rollFinish(draw === null ? randomInt(10000) : draw);
        profile.crates--;
        duplicate = profile.inventory.includes(reward.id);
        if (duplicate) profile.salvage++;
        else profile.inventory.push(reward.id);
      } else if (data.action === "equip") {
        if (
          !finishById(data.finish) ||
          !profile.inventory.includes(data.finish)
        )
          throw Error("Finish is not owned.");
        const item = finishById(data.finish);
        if (item.weapon) profile.weaponSkins[item.weapon] = item.id;
        else profile.equipped = data.finish;
      } else if (data.action === "unequip-skin") {
        if (data.weapon !== "rpg") throw Error("Unknown weapon skin slot.");
        delete profile.weaponSkins.rpg;
      } else if (data.action === "exchange") {
        if (profile.salvage < 5) throw Error("Five salvage required.");
        profile.salvage -= 5;
        profile.crates++;
      } else throw Error("Unknown crate action.");
      db.prepare(
        "UPDATE cosmetics SET crates=?,salvage=?,equipped=?,inventory=?,weapon_skins=? WHERE account_id=?",
      ).run(
        profile.crates,
        profile.salvage,
        profile.equipped,
        JSON.stringify(profile.inventory),
        JSON.stringify(profile.weaponSkins),
        a.id,
      );
      db.exec("COMMIT");
      return { profile, reward, duplicate };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function awardCrates(a, matchId, amount) {
    db.exec("BEGIN IMMEDIATE");
    try {
      cosmetics(a);
      const result = db
        .prepare("INSERT OR IGNORE INTO cosmetic_awards VALUES (?,?)")
        .run(a.id, matchId);
      if (result.changes)
        db.prepare(
          "UPDATE cosmetics SET crates=MIN(100,crates+?) WHERE account_id=?",
        ).run(amount, a.id);
      db.exec("COMMIT");
      return !!result.changes;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function saveLook(a, value) {
    db.prepare("UPDATE accounts SET appearance=? WHERE id=?").run(
      JSON.stringify(appearance(value)),
      a.id,
    );
    return db.prepare("SELECT * FROM accounts WHERE id=?").get(a.id);
  }
  return {
    register,
    cosmetics,
    crateAction,
    awardCrates,
    login,
    current,
    session,
    renew,
    logout,
    rename,
    saveLook,
    publicAccount,
    social,
    friend,
    close: () => db.close(),
  };
}
