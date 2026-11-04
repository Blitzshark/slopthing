import {
  readFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
  constants,
} from "node:fs";
import { resolve, join } from "node:path";
export function mountPoints() {
  try {
    return readFileSync("/proc/self/mountinfo", "utf8")
      .split("\n")
      .map((line) => line.split(" ")[4])
      .filter(Boolean)
      .map((p) => p.replace(/\\040/g, " "));
  } catch {
    return [];
  }
}
export function accountStorage(
  root,
  env = process.env,
  mounts = mountPoints(),
) {
  const oldDir = resolve(root, "data"),
    mount =
      env.RAILWAY_VOLUME_MOUNT_PATH ||
      (mounts.includes("/data") ? "/data" : null),
    dir = resolve(env.DATA_DIR || mount || oldDir),
    persistentVolume =
      !!(
        mount &&
        (dir === resolve(mount) || dir.startsWith(resolve(mount) + "/"))
      ) ||
      mounts.some(
        (p) =>
          p !== "/" && (dir === p || dir.startsWith(p + "/")) && p === "/data",
      );
  return {
    dir,
    oldDir,
    persistentVolume,
    railway: !!env.RAILWAY_ENVIRONMENT_ID,
  };
}
export function migrateAccountStore(from, to) {
  if (resolve(from) === resolve(to)) return false;
  const source = join(from, "accounts.json"),
    target = join(to, "accounts.json");
  if (existsSync(target) || !existsSync(source)) return false;
  const state = JSON.parse(readFileSync(source, "utf8"));
  if (
    state.version !== 1 ||
    !Array.isArray(state.users) ||
    !Array.isArray(state.sessions)
  )
    throw Error("Invalid existing account store");
  mkdirSync(to, { recursive: true, mode: 0o700 });
  try {
    copyFileSync(source, target, constants.COPYFILE_EXCL);
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
    return false;
  }
  return true;
}
