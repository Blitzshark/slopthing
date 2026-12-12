(function (root) {
  "use strict";
  function normal(previous, mirror, next) {
    const a = Math.hypot(mirror.x - previous.x, mirror.y - previous.y) || 1,
      b = Math.hypot(next.x - mirror.x, next.y - mirror.y) || 1,
      nx = (mirror.x - previous.x) / a - (next.x - mirror.x) / b,
      ny = (mirror.y - previous.y) / a - (next.y - mirror.y) / b;
    return Math.hypot(nx, ny) > 1e-8
      ? Math.atan2(ny, nx)
      : Math.atan2(next.y - mirror.y, next.x - mirror.x) + Math.PI / 2;
  }
  function install(Game, api) {
    const { dist } = api,
      finish = Game.prototype.finishWave;
    Game.prototype.finishWave = function () {
      const fades = new Map();
      for (const t of this.towers) {
        const b = t.mirrorBeam;
        if (b?.visualPoints && (!b.idle || b.fadeUntil > this.time))
          fades.set(t.id, {
            ...b,
            idle: true,
            fadeAt: b.fadeAt ?? this.time,
            fadeUntil: b.fadeUntil ?? this.time + 0.9,
            visualPoints: b.visualPoints.map((p) => ({ ...p })),
          });
      }
      const result = finish.call(this);
      for (const t of this.towers)
        if (fades.has(t.id)) t.mirrorAfterglow = fades.get(t.id);
      return result;
    };
    Object.assign(Game.prototype, {
      mirrorLeader(t) {
        if (t.mimic) return t;
        const leaders = this.towers.filter(
          (q) =>
            q.kind === "mirror" &&
            q.owner === t.owner &&
            !q.mirrorPanel &&
            !q.mimic &&
            q.level >= 3 &&
            q.stunUntil <= this.time &&
            !(q.disabledUntil > this.time),
        );
        return (
          leaders.sort((a, b) =>
            String(a.id).localeCompare(String(b.id), undefined, {
              numeric: true,
            }),
          )[0] || (!t.mirrorPanel ? t : null)
        );
      },
      mirrorMembers(t) {
        if (t.level < 3 || t.mimic) return [];
        const available = this.towers
            .filter(
              (m) =>
                m !== t &&
                m.kind === "mirror" &&
                m.owner === t.owner &&
                !m.mimic &&
                m.stunUntil <= this.time &&
                !(m.disabledUntil > this.time),
            )
            .slice(0, 4),
          connected = [],
          frontier = [t];
        while (frontier.length) {
          const from = frontier.shift();
          for (const m of available)
            if (!connected.includes(m) && dist(from, m) <= api.CELL * 6) {
              connected.push(m);
              frontier.push(m);
            }
        }
        return connected;
      },
      chargeMirror(t, beam) {
        beam.start = this.time;
        let at = this.time + 0.2,
          previous = t;
        beam.segmentAt = [];
        beam.segmentEnd = [];
        const points = [
          ...beam.nodes.map((id) => this.towers.find((m) => m.id === id)),
          this.enemies.find((e) => e.id === beam.target),
        ].filter(Boolean);
        for (let i = 0; i < points.length; i++) {
          beam.segmentAt.push(at);
          at +=
            0.18 +
            dist(previous, points[i]) / 900 +
            (i < beam.nodes.length ? 0.22 : 0);
          beam.segmentEnd.push(at);
          previous = points[i];
        }
        beam.hitAt = at;
        beam.pulseAt = at;
        beam.until = at + 8;
      },
      mirrorNetwork(t) {
        return this.mirrorMembers(t)
          .map((m) => m.id + ":" + m.c + "," + m.r)
          .sort()
          .join(";");
      },
      mirrorFindTarget(t, beam, s = this.stats(t)) {
        const members = this.mirrorMembers(t),
          points = [t, ...members],
          covered = (e) =>
            this.visibleTo(e, s) && points.some((m) => dist(m, e) < s.range);
        const current = this.enemies.find(
          (e) => e.id === beam?.target && covered(e),
        );
        if (current) return current;
        return this.targets(t, { ...s, range: 1e9 }).find(covered) || null;
      },
      mirrorRoute(t, s = this.stats(t), allowIdle = false) {
        const members = this.mirrorMembers(t),
          e = this.mirrorFindTarget(t, t.mirrorBeam, s);
        if (!e && !allowIdle) return null;
        // One physical ray: every reflector appears exactly once. Keep its order until
        // a reflector is built, sold or disrupted; changing enemies never shuffles it.
        const live = new Set(members.map((m) => m.id)),
          ids = [...new Set(t.mirrorBeam?.nodes || [])].filter((id) =>
            live.has(id),
          );
        if (!ids.length && members.length) {
          const end = members
            .slice()
            .sort((a, b) =>
              e
                ? dist(a, e) - dist(b, e)
                : String(a.id).localeCompare(String(b.id)),
            )[0];
          const remaining = members.filter((m) => m !== end);
          let at = t;
          while (remaining.length) {
            remaining.sort(
              (a, b) =>
                dist(at, a) - dist(at, b) ||
                String(a.id).localeCompare(String(b.id)),
            );
            const m = remaining.shift();
            ids.push(m.id);
            at = m;
          }
          ids.push(end.id);
        } else {
          const additions = members
            .filter((m) => !ids.includes(m.id))
            .sort((a, b) => String(a.id).localeCompare(String(b.id)));
          ids.splice(
            Math.max(0, ids.length - 1),
            0,
            ...additions.map((m) => m.id),
          );
        }
        return { nodes: ids, target: e };
      },
      rerouteMirror(t, beam, route) {
        if (!route || route.nodes.join(",") === beam.nodes.join(",")) return;
        beam.nodes = route.nodes;
        beam.network = this.mirrorNetwork(t);
        this.acquireMirrorTarget(t, beam);
        this.chargeMirror(t, beam);
      },
      acquireMirrorTarget(t, beam, s = this.stats(t)) {
        const e = this.mirrorFindTarget(t, beam, s);
        beam.target = e?.id || null;
        t.target = beam.target;
        beam.idle = !e;
        if (!e && beam.fadeAt === undefined && beam.visualPoints) {
          beam.fadeAt = this.time;
          beam.fadeUntil = this.time + 0.9;
        }
        if (e) {
          delete beam.fadeAt;
          delete beam.fadeUntil;
          beam.aimX = e.x;
          beam.aimY = e.y;
        }
        return e;
      },
      orientMirrorChain(t, beam, e) {
        const nodes = beam.nodes.map((id) =>
          this.towers.find((m) => m.id === id),
        );
        if (nodes.some((m) => !m)) return;
        const points = [t, ...nodes, e];
        beam.visualPoints = points.map((p) => ({ x: p.x, y: p.y }));
        t.angle = Math.atan2(points[1].y - t.y, points[1].x - t.x);
        for (let i = 0; i < nodes.length; i++) {
          const m = nodes[i];
          m.mirrorDriver = t.id;
          m.mirrorLitUntil =
            this.time >= (beam.segmentEnd?.[i] ?? beam.hitAt)
              ? this.time + 0.08
              : 0;
          m.angle = m.mirrorPanel
            ? normal(points[i], m, points[i + 2])
            : Math.atan2(points[i + 2].y - m.y, points[i + 2].x - m.x);
        }
      },
      fireMirror(t) {
        if (
          t.mirrorPanel ||
          this.mirrorLeader(t) !== t ||
          t.stunUntil > this.time ||
          t.disabledUntil > this.time ||
          t.fireAt > this.time ||
          t.mirrorCoolUntil > this.time ||
          t.mirrorBeam
        )
          return;
        const s = this.stats(t),
          route = this.mirrorRoute(t, s);
        if (!route) return;
        const e = route.target;
        if (t.level === 1) {
          t.angle = Math.atan2(e.y - t.y, e.x - t.x);
          this.specialShot(t, e, s, 1, 0.18);
          t.fireAt = this.time + s.rate;
          return;
        }
        const warmup = 0.2;
        t.mirrorAfterglow = null;
        t.mirrorBeam = {
          nodes: route.nodes,
          target: e.id,
          aimX: e.x,
          aimY: e.y,
          idle: false,
          start: this.time,
          hitAt: this.time + warmup,
          pulseAt: this.time + warmup,
          until: this.time + warmup + 8,
          damage: s.damage * (1 + 0.6 * route.nodes.length),
          network: this.mirrorNetwork(t),
          segmentAt: Array(route.nodes.length + 1).fill(this.time),
        };
        this.chargeMirror(t, t.mirrorBeam);
        t.fireAt = this.time;
        this.orientMirrorChain(t, t.mirrorBeam, e);
      },
      updateMirror(t, dt = api.DT) {
        if (
          t.mirrorPanel ||
          this.mirrorLeader(t) !== t ||
          t.stunUntil > this.time ||
          t.disabledUntil > this.time
        ) {
          t.mirrorBeam = null;
          return;
        }
        if (t.mirrorCoolUntil > this.time) {
          t.mirrorBeam = null;
          t.mirrorHeat = (8 * (t.mirrorCoolUntil - this.time)) / 4;
          return;
        }
        if (t.mirrorCoolUntil) {
          t.mirrorCoolUntil = 0;
          t.mirrorHeat = 0;
        }
        const beam = t.mirrorBeam;
        if (!beam) {
          t.mirrorHeat = Math.max(0, (t.mirrorHeat || 0) - dt * 0.7);
          return;
        }
        if (beam.network !== this.mirrorNetwork(t))
          this.rerouteMirror(t, beam, this.mirrorRoute(t, this.stats(t), true));
        const s = this.stats(t),
          e = this.acquireMirrorTarget(t, beam, s);
        beam.until = Math.max(beam.hitAt + 0.2, this.time + 8);
        if (!e) {
          t.mirrorHeat = Math.max(0, (t.mirrorHeat || 0) - dt * 0.7);
          return;
        }
        this.orientMirrorChain(t, beam, e);
        beam.damage = s.damage * (1 + 0.6 * beam.nodes.length);
        if (this.time >= beam.hitAt) {
          t.mirrorHeat = (t.mirrorHeat || 0) + dt;
          if (this.time + 1e-9 >= beam.pulseAt) {
            this.hit(e, beam.damage, t.owner, s.pierce, t);
            if (!e.dead) {
              this.slowEnemy(e, s.slow, 0.4);
              e.mirrorSlowUntil = this.time + 0.4;
            }
            beam.pulseAt = this.time + s.rate;
            beam.lastHitAt = this.time;
            if (e.dead) {
              const next = this.acquireMirrorTarget(t, beam, s);
              if (next) this.orientMirrorChain(t, beam, next);
            }
          }
        }
        if (t.mirrorHeat >= 8) {
          t.mirrorCoolUntil = this.time + 4;
          t.mirrorBeam = null;
          t.fireAt = t.mirrorCoolUntil;
        }
      },
      refreshMirrorVisuals() {
        for (const t of this.towers)
          if (t.kind === "mirror" && t.mirrorBeam) {
            if (this.mirrorLeader(t) !== t) {
              t.mirrorBeam = null;
              continue;
            }
            const e = this.acquireMirrorTarget(t, t.mirrorBeam);
            if (e) this.orientMirrorChain(t, t.mirrorBeam, e);
          }
      },
      mirrorVisualPath(t, beam) {
        if (beam?.idle && beam.fadeUntil > this.time && beam.visualPoints)
          return beam.visualPoints;
        if (
          !beam ||
          beam.idle ||
          this.mirrorLeader(t) !== t ||
          t.stunUntil > this.time ||
          t.mirrorCoolUntil > this.time
        )
          return null;
        const e = this.enemies.find(
          (e) => e.id === beam.target && this.visibleTo(e, this.stats(t)),
        );
        if (!e) return null;
        const nodes = beam.nodes.map((id) =>
          this.towers.find((m) => m.id === id),
        );
        if (nodes.some((m) => !m)) return null;
        return [t, ...nodes, e];
      },
    });
  }
  const api = { install, normal };
  root.GridMirror = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
