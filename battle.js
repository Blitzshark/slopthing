import { EXECUTION_SECONDS } from "./public/execution-timing.js";
import { Chess } from "chess.js";
import { shotDistance, combatEye } from "./public/combat.js";
import {
  PIECES,
  createArena,
  validSkins,
  blocked,
  direction,
  pathStep,
} from "./public/rules.js";
export class Match {
  constructor(code, random = Math.random) {
    this.code = code;
    this.random = random;
    this.people = { w: null, b: null };
    this.names = { w: "Guest White", b: "Guest Black" };
    this.members = { w: null, b: null };
    this.chat = [];
    this.chatSequence = 0;
    this.chess = new Chess();
    this.phase = "board";
    this.time = 0;
    this.duel = null;
    this.result = "";
    this.events = [];
    this.log = [];
    this.botAt = 1.5;
    this.sequence = 0;
    this.arenaCount = 0;
    this.skins = { w: validSkins(), b: validSkins() };
  }
  canRematch(color) {
    return (
      (color === "w" || color === "b") &&
      !!this.people[color] &&
      ["board", "finished"].includes(this.phase) &&
      (color === "w" || !this.people.w)
    );
  }
  leave(color, connection) {
    if (this.people[color] !== connection) return;
    this.people[color] = null;
    this.members[color] = null;
    this.names[color] = "Guest " + (color === "w" ? "White" : "Black");
    const p = this.duel?.players[color];
    if (p) {
      p.input = {};
      p.lastInput = this.time;
      p.botSightAt = null;
      p.botAimAt = 0;
    }
    if (this.phase === "board" && this.chess.turn() === color)
      this.botAt = this.time;
    this.emit("opponent-left", { color });
  }
  addChat(color, text) {
    const message = {
      id: ++this.chatSequence,
      color,
      name: this.names[color],
      verified: !!this.members[color],
      text,
      at: this.time,
    };
    this.chat.push(message);
    if (this.chat.length > 50) this.chat.shift();
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.sequence, type, ...data });
    if (this.events.length > 100) this.events.shift();
  }
  start() {
    this.chess.reset();
    this.phase = "board";
    this.duel = null;
    this.result = "";
    this.log = [];
    this.botAt = this.time + 1.5;
    this.emit("reset");
  }
  move(color, from, to) {
    if (this.phase !== "board" || this.chess.turn() !== color) return false;
    const move = this.chess
      .moves({ verbose: true })
      .find((m) => m.from === from && m.to === to);
    if (!move) return false;
    if (move.captured) {
      this.phase = "duel";
      this.duel = {
        move: { from, to, promotion: "q" },
        attacker: color,
        start: this.time + 2.5,
        end: this.time + 47.5,
        players: {},
        arena: createArena(
          this.arenaCount++,
          Math.floor(this.random() * 4294967295),
        ),
      };
      for (const side of ["w", "b"]) {
        const type = side === color ? move.piece : move.captured;
        this.duel.players[side] = {
          color: side,
          type,
          x: side === "w" ? -2 : 2,
          y: 0,
          z: side === "w" ? 18 : -18,
          vy: 0,
          yaw: side === "w" ? 0 : Math.PI,
          pitch: 0,
          health: 100,
          vx: 0,
          vz: 0,
          stamina: 100,
          eyeHeight: 1.5,
          lean: 0,
          slideUntil: 0,
          slideReady: 0,
          slideX: 0,
          slideZ: 0,
          crouchHeld: false,
          lastSprint: -10,
          ammo: PIECES[type].mag,
          reloadUntil: 0,
          nextFire: 0,
          input: {},
          lastInput: this.time,
        };
      }
      this.emit("duel", { from, to, attacker: color });
    } else {
      this.chess.move({ from, to, promotion: "q" });
      this.log.push(move.san);
      this.afterMove();
    }
    return true;
  }
  afterMove() {
    this.botAt = this.time + 1.3;
    if (this.chess.isCheckmate()) {
      this.phase = "finished";
      this.result =
        (this.chess.turn() === "w" ? "Black" : "White") + " wins by checkmate";
    } else if (this.chess.isDraw()) {
      this.phase = "finished";
      this.result = "Draw";
    }
    this.emit("board");
  }
  input(color, input) {
    const p = this.duel?.players[color];
    if (this.phase !== "duel" || !p) return;
    p.input = {
      forward: Math.max(-1, Math.min(1, Number(input.forward) || 0)),
      strafe: Math.max(-1, Math.min(1, Number(input.strafe) || 0)),
      fire: !!input.fire,
      reload: !!input.reload,
      jump: !!input.jump,
      sprint: !!input.sprint,
      aim: !!input.aim,
      crouch: !!input.crouch,
      lean: Math.max(-1, Math.min(1, Number(input.lean) || 0)),
    };
    if (Number.isFinite(input.yaw)) p.yaw = input.yaw % (Math.PI * 2);
    if (Number.isFinite(input.pitch))
      p.pitch = Math.max(-1.35, Math.min(1.35, input.pitch));
    p.lastInput = this.time;
  }
  bot(p, enemy, dt = 1 / 60) {
    const dx = enemy.x - p.x,
      dz = enemy.z - p.z,
      dist = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dx, -dz);
    const visible =
      shotDistance(
        combatEye(p, this.duel.arena),
        direction(yaw, 0),
        dist,
        this.duel.arena,
      ) >=
      dist - 0.6;
    let forward = dist > 12 ? 0.65 : dist < 7 ? -0.4 : 0;
    let strafe = Math.sin(this.time * 0.7) > 0 ? 0.7 : -0.7;
    if (!p.botAimAt || this.time >= p.botAimAt) {
      p.botAimAt = this.time + 0.28 + this.random() * 0.2;
      p.botYawError = (this.random() - 0.5) * (0.12 + dist * 0.004);
      p.botPitchError = (this.random() - 0.5) * 0.13;
    }
    const desiredYaw = yaw + (p.botYawError || 0),
      angle = Math.atan2(
        Math.sin(desiredYaw - p.yaw),
        Math.cos(desiredYaw - p.yaw),
      );
    p.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, angle));
    if (!visible || dist > 12) {
      if (
        !p.routeAt ||
        this.time >= p.routeAt ||
        !p.route ||
        Math.hypot(p.route.x - p.x, p.route.z - p.z) < 0.4
      ) {
        p.route = pathStep(
          p.x,
          p.z,
          enemy.x,
          enemy.z,
          this.duel.arena.cover,
          this.duel.arena.bounds,
        );
        p.routeAt = this.time + 0.7;
      }
      if (p.route) {
        const rx = p.route.x - p.x,
          rz = p.route.z - p.z,
          l = Math.hypot(rx, rz) || 1;
        forward = (-Math.sin(p.yaw) * rx - Math.cos(p.yaw) * rz) / l;
        strafe = (Math.cos(p.yaw) * rx - Math.sin(p.yaw) * rz) / l;
      }
    }
    const desiredPitch =
      Math.atan2(enemy.y - p.y - 0.35, Math.max(1, dist)) +
      (p.botPitchError || 0);
    p.pitch += (desiredPitch - p.pitch) * (1 - Math.exp(-6 * dt));
    if (visible) {
      if (p.botSightAt == null) p.botSightAt = this.time;
    } else p.botSightAt = null;
    const since = p.botSightAt == null ? -1 : this.time - p.botSightAt - 0.95,
      burst = since >= 0 && since % 1.8 < 0.5;
    p.input = {
      forward,
      strafe,
      fire: visible && burst && Math.abs(angle) < 0.18,
      reload: p.ammo === 0,
      sprint: !visible,
    };
  }
  shoot(p) {
    if (this.phase !== "duel" || p.health <= 0 || this.time < this.duel.start)
      return;
    const gun = PIECES[p.type];
    if (this.time < p.nextFire || this.time < p.reloadUntil || p.ammo <= 0)
      return;
    p.ammo--;
    p.nextFire =
      this.time +
      (this.people[p.color] ? gun.interval : Math.max(0.45, gun.interval));
    const enemy = this.duel.players[p.color === "w" ? "b" : "w"];
    const origin = combatEye(p, this.duel.arena);
    for (let i = 0; i < gun.pellets; i++) {
      const spread =
        gun.spread * (p.input.aim ? (p.type === "n" ? 0.65 : 0.45) : 1);
      const dir = direction(
        p.yaw + (this.random() - 0.5) * spread * 2,
        p.pitch + (this.random() - 0.5) * spread * 2,
      );
      let length = shotDistance(origin, dir, gun.range, this.duel.arena);
      const enemyEye = combatEye(enemy, this.duel.arena);
      const center = {
        x: enemyEye.x,
        y: enemy.y + ((enemy.eyeHeight ?? 1.5) < 1.2 ? 0.65 : 0.95),
        z: enemyEye.z,
      };
      const ox = origin.x - center.x,
        oy = origin.y - center.y,
        oz = origin.z - center.z;
      const proj = -(ox * dir.x + oy * dir.y + oz * dir.z);
      const radius = (enemy.eyeHeight ?? 1.5) < 1.2 ? 0.5 : 0.65;
      let hit = false;
      if (
        proj > 0 &&
        proj < length &&
        (ox + dir.x * proj) ** 2 +
          (oy + dir.y * proj) ** 2 +
          (oz + dir.z * proj) ** 2 <
          radius ** 2
      ) {
        length = proj;
        hit = true;
        const damage =
          gun.damage *
          (p.type === "n" ? Math.max(0.12, 1 - proj / 22) : 1) *
          (this.people[p.color] ? 1 : 0.7);
        enemy.health = Math.max(0, enemy.health - damage);
        this.duel.lastHit = {
          origin: { ...origin },
          end: {
            x: origin.x + dir.x * length,
            y: origin.y + dir.y * length,
            z: origin.z + dir.z * length,
          },
        };
      }
      this.emit("shot", {
        color: p.color,
        piece: p.type,
        origin,
        end: {
          x: origin.x + dir.x * length,
          y: origin.y + dir.y * length,
          z: origin.z + dir.z * length,
        },
        hit,
        impact: !hit && length < gun.range,
      });
    }
    if (enemy.health <= 0) this.beginExecution(p.color);
  }
  beginExecution(winner) {
    if (this.phase !== "duel") return;
    this.phase = "cinematic";
    this.duel.execution = {
      winner,
      loser: winner === "w" ? "b" : "w",
      start: this.time,
      end: this.time + EXECUTION_SECONDS,
      shot: this.duel.lastHit || null,
      style: this.duel.players[winner].type,
    };
    for (const p of Object.values(this.duel.players)) {
      p.input = {};
      p.vx = p.vz = 0;
    }
    this.emit("execution", { winner, style: this.duel.execution.style });
  }
  resolve(winner) {
    if (!["duel", "cinematic"].includes(this.phase)) return;
    const d = this.duel,
      attacker = d.attacker,
      piece = d.players[attacker];
    if (winner === attacker) {
      this.chess.move(d.move);
      this.log.push(`${d.move.from}×${d.move.to} · attacker won`);
    } else {
      this.chess.remove(d.move.from);
      this.log.push(`${d.move.from}×${d.move.to} · defender held`);
      if (piece.type === "k") {
        this.phase = "finished";
        this.result =
          (winner === "w" ? "White" : "Black") + " wins — king eliminated";
      } else {
        const fen = this.chess.fen().split(" ");
        fen[1] = attacker === "w" ? "b" : "w";
        fen[3] = "-";
        fen[4] = "0";
        if (attacker === "b") fen[5] = String(Number(fen[5]) + 1);
        this.chess.load(fen.join(" "));
      }
    }
    this.emit("resolved", {
      winner,
      attacker,
      from: d.move.from,
      to: d.move.to,
    });
    this.duel = null;
    if (this.phase !== "finished") {
      this.phase = "board";
      this.afterMove();
    }
  }
  tick(dt = 1 / 60) {
    this.time += dt;
    if (
      this.phase === "board" &&
      !this.people[this.chess.turn()] &&
      this.time >= this.botAt
    ) {
      const moves = this.chess.moves({ verbose: true });
      if (moves.length) {
        const captures = moves.filter((m) => m.captured);
        const choices =
          captures.length && this.random() < 0.75 ? captures : moves;
        const m = choices[Math.floor(this.random() * choices.length)];
        this.move(this.chess.turn(), m.from, m.to);
      }
    }
    if (this.phase === "cinematic") {
      if (this.time >= this.duel.execution.end)
        this.resolve(this.duel.execution.winner);
      return;
    }
    if (this.phase !== "duel") return;
    const d = this.duel;
    if (this.time < d.start) return;
    for (const p of Object.values(d.players)) {
      if (this.phase !== "duel") break;
      const enemy = d.players[p.color === "w" ? "b" : "w"];
      if (!this.people[p.color]) this.bot(p, enemy, dt);
      else if (this.time - p.lastInput > 0.5) p.input = {};
      const input = p.input;
      let f = input.forward || 0,
        s = input.strafe || 0;
      const len = Math.max(1, Math.hypot(f, s));
      const moving = Math.hypot(f, s) > 0.1,
        wasSpeed = Math.hypot(p.vx, p.vz),
        grounded = p.y <= 0.01;
      if (
        input.crouch &&
        !p.crouchHeld &&
        input.sprint &&
        wasSpeed > 4.8 &&
        grounded &&
        p.stamina >= 25 &&
        this.time >= p.slideReady
      ) {
        p.slideUntil = this.time + 0.8;
        p.slideReady = this.time + 1.6;
        p.slideX = p.vx / wasSpeed;
        p.slideZ = p.vz / wasSpeed;
        p.stamina -= 25;
        this.emit("slide", { color: p.color });
      }
      p.crouchHeld = !!input.crouch;
      const sliding = this.time < p.slideUntil,
        sprinting =
          input.sprint &&
          !input.crouch &&
          !input.aim &&
          moving &&
          p.stamina > 2 &&
          !sliding;
      if (sprinting) {
        p.stamina = Math.max(0, p.stamina - 20 * dt);
        p.lastSprint = this.time;
      } else if (this.time - p.lastSprint > 0.6 && !sliding)
        p.stamina = Math.min(100, p.stamina + 15 * dt);
      let speed = input.crouch ? 2.4 : input.aim ? 2.8 : sprinting ? 6.8 : 4.3;
      let targetX =
          ((-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) / len) * speed,
        targetZ = ((-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) / len) * speed;
      if (sliding) {
        const age = 1 - (p.slideUntil - this.time) / 0.8,
          slideSpeed = 9.2 - age * 4.5;
        targetX = p.slideX * slideSpeed;
        targetZ = p.slideZ * slideSpeed;
      }
      const alpha = 1 - Math.exp(-(moving || sliding ? 14 : 20) * dt);
      p.vx += (targetX - p.vx) * alpha;
      p.vz += (targetZ - p.vz) * alpha;
      const dx = p.vx * dt,
        dz = p.vz * dt;
      if (!blocked(p.x + dx, p.z, 0.4, d.arena.cover, d.arena.bounds))
        p.x += dx;
      else {
        p.vx = 0;
        if (sliding) p.slideUntil = this.time;
      }
      if (!blocked(p.x, p.z + dz, 0.4, d.arena.cover, d.arena.bounds))
        p.z += dz;
      else {
        p.vz = 0;
        if (sliding) p.slideUntil = this.time;
      }
      p.eyeHeight +=
        ((sliding ? 0.78 : input.crouch ? 1 : 1.5) - p.eyeHeight) *
        (1 - Math.exp(-16 * dt));
      const targetLean = !sprinting && !sliding ? input.lean || 0 : 0;
      p.lean += (targetLean - p.lean) * (1 - Math.exp(-12 * dt));
      p.sprinting = !!sprinting;
      if (input.jump && p.y <= 0) {
        p.vy = 5.6;
        p.slideUntil = this.time;
      }
      p.vy -= 15 * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      if (p.y === 0) p.vy = 0;
      if (p.reloadUntil && this.time >= p.reloadUntil) {
        p.ammo = PIECES[p.type].mag;
        p.reloadUntil = 0;
      }
      if (
        (input.reload || p.ammo === 0) &&
        !p.reloadUntil &&
        p.ammo < PIECES[p.type].mag
      )
        p.reloadUntil = this.time + PIECES[p.type].reload;
      if (input.fire) this.shoot(p);
    }
    if (this.phase === "duel" && this.time >= d.end) {
      const w = d.players.w.health,
        b = d.players.b.health;
      this.resolve(
        w === b ? (d.attacker === "w" ? "b" : "w") : w > b ? "w" : "b",
      );
    }
  }
  snapshot(color) {
    return {
      code: this.code,
      canRematch: this.canRematch(color),
      time: this.time,
      phase: this.phase,
      fen: this.chess.fen(),
      turn: this.chess.turn(),
      check: this.chess.isCheck(),
      board: this.chess.board().flat().filter(Boolean),
      moves:
        this.phase === "board" && color === this.chess.turn()
          ? this.chess
              .moves({ verbose: true })
              .map((m) => ({ from: m.from, to: m.to, capture: !!m.captured }))
          : [],
      duel: this.duel,
      result: this.result,
      skins: this.skins,
      names: {
        w: this.people.w ? this.names.w : "BOT",
        b: this.people.b ? this.names.b : "BOT",
      },
      chat: this.chat,
      people: {
        w: this.people.w ? "PLAYER" : "BOT",
        b: this.people.b ? "PLAYER" : "BOT",
      },
      log: this.log.slice(-8),
    };
  }
}
