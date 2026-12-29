import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

let activePool = null;
let activePaths = {
  configPath: path.join(DEFAULT_ROOT, "config", "ayma.json"),
  audioDir: path.join(DEFAULT_ROOT, "audio"),
  dataDir: path.join(DEFAULT_ROOT, "data"),
};

const stateQueues = new Map();
const mediaQueues = new Map();

export function isDbEnabled() {
  return Boolean(activePool);
}

function normalizePath(p) {
  return p ? path.resolve(String(p)) : "";
}

export function stateKeyForPath(filePath) {
  const target = normalizePath(filePath);
  if (!target) return null;

  const ownerCfg = normalizePath(activePaths.configPath);
  if (target === ownerCfg) return "owner_config";

  const dataDir = normalizePath(activePaths.dataDir);
  if (!dataDir) return null;

  if (target === path.join(dataDir, "users.json")) return "users";
  if (target === path.join(dataDir, "orders.json")) return "owner_orders";
  if (target === path.join(dataDir, "logs.json")) return "owner_logs";

  const tenantsDir = path.join(dataDir, "tenants");
  const rel = path.relative(tenantsDir, target);
  if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
    const parts = rel.split(path.sep);
    if (parts.length === 2) {
      const [tenantId, fileName] = parts;
      if (fileName === "ayma.json") return `tenant:${tenantId}:config`;
      if (fileName === "orders.json") return `tenant:${tenantId}:orders`;
      if (fileName === "logs.json") return `tenant:${tenantId}:logs`;
    }
  }
  return null;
}

export function mediaKeyForPath(fullPath) {
  const target = normalizePath(fullPath);
  if (!target) return null;

  const ownerAudio = normalizePath(activePaths.audioDir);
  if (ownerAudio) {
    const rel = path.relative(ownerAudio, target);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
      const normalizedRel = rel.split(path.sep).join("/");
      return `owner/${normalizedRel}`;
    }
  }

  const dataDir = normalizePath(activePaths.dataDir);
  if (dataDir) {
    const tenantsDir = path.join(dataDir, "tenants");
    const rel = path.relative(tenantsDir, target);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
      const parts = rel.split(path.sep);
      if (parts.length >= 3 && parts[1] === "audio") {
        const tenantId = parts[0];
        const rest = parts.slice(2).join("/");
        return `tenant/${tenantId}/${rest}`;
      }
    }
  }
  return null;
}

function trackTask(map, key, workFn) {
  if (!activePool || !key) return Promise.resolve();
  const prev = map.get(key) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(workFn)
    .catch((err) => {
      console.error(`[AY-MA DB] Error syncing "${key}":`, err.message);
    });
  map.set(key, next);
  next.finally(() => {
    if (map.get(key) === next) {
      map.delete(key);
    }
  });
  return next;
}

export function queueStateSave(filePath, data) {
  if (!activePool) return Promise.resolve();
  const key = stateKeyForPath(filePath);
  if (!key) return Promise.resolve();
  const payload = JSON.stringify(data);
  return trackTask(stateQueues, key, async () => {
    await activePool.query(
      `INSERT INTO ayma_state (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, payload]
    );
  });
}

export function queueMediaSave(fullPath, mimeType = "application/octet-stream") {
  if (!activePool || !fullPath) return Promise.resolve();
  const key = mediaKeyForPath(fullPath);
  if (!key) return Promise.resolve();
  let buf;
  try {
    buf = fs.readFileSync(fullPath);
  } catch {
    return Promise.resolve();
  }
  return trackTask(mediaQueues, key, async () => {
    await activePool.query(
      `INSERT INTO ayma_media (key, mime_type, data, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (key) DO UPDATE
       SET mime_type = EXCLUDED.mime_type, data = EXCLUDED.data, updated_at = NOW()`,
      [key, String(mimeType || "application/octet-stream"), buf]
    );
  });
}

export function queueMediaDelete(fullPath) {
  if (!activePool || !fullPath) return Promise.resolve();
  const key = mediaKeyForPath(fullPath);
  if (!key) return Promise.resolve();
  return trackTask(mediaQueues, key, async () => {
    await activePool.query(`DELETE FROM ayma_media WHERE key = $1`, [key]);
  });
}

export async function restoreMediaFile(fullPath) {
  if (!activePool || !fullPath) return false;
  const key = mediaKeyForPath(fullPath);
  if (!key) return false;
  try {
    const res = await activePool.query(
      `SELECT data FROM ayma_media WHERE key = $1`,
      [key]
    );
    if (!res.rows?.length || !res.rows[0].data) return false;
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, res.rows[0].data);
    return true;
  } catch (err) {
    console.error(`[AY-MA DB] Failed restoring media "${key}":`, err.message);
    return false;
  }
}

export function queueTenantDelete(tenantId) {
  const cleanId = String(tenantId || "").trim();
  if (!activePool || !cleanId) return Promise.resolve();
  return trackTask(stateQueues, `delete:${cleanId}`, async () => {
    await activePool.query(`DELETE FROM ayma_state WHERE key LIKE $1`, [
      `tenant:${cleanId}:%`,
    ]);
    await activePool.query(`DELETE FROM ayma_media WHERE key LIKE $1`, [
      `tenant/${cleanId}/%`,
    ]);
  });
}

export async function flushDbWrites() {
  const pending = [...stateQueues.values(), ...mediaQueues.values()];
  if (pending.length > 0) {
    await Promise.allSettled(pending);
  }
}

function writeJsonAtomic(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function readJsonSafe(filePath, fallback = null) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function resolveMediaDiskPath(key) {
  if (!key) return null;
  if (key.startsWith("owner/")) {
    const rel = key.slice("owner/".length);
    return path.join(activePaths.audioDir, ...rel.split("/"));
  }
  if (key.startsWith("tenant/")) {
    const parts = key.slice("tenant/".length).split("/");
    if (parts.length >= 2) {
      const tenantId = parts[0];
      const rest = parts.slice(1);
      return path.join(activePaths.dataDir, "tenants", tenantId, "audio", ...rest);
    }
  }
  return null;
}

export async function initDatabase({
  connectionString = process.env.DATABASE_URL || "",
  configPath = path.join(DEFAULT_ROOT, "config", "ayma.json"),
  audioDir = path.join(DEFAULT_ROOT, "audio"),
  dataDir = path.join(DEFAULT_ROOT, "data"),
} = {}) {
  const url = String(connectionString || "").trim();
  activePaths = {
    configPath: normalizePath(configPath),
    audioDir: normalizePath(audioDir),
    dataDir: normalizePath(dataDir),
  };

  if (!url) {
    activePool = null;
    return { enabled: false, reason: "DATABASE_URL not set" };
  }

  const isLocalHost = /@(localhost|127\.0\.0\.1)(:|\/)/i.test(url);
  const sslDisabled = /sslmode=disable/i.test(url);
  const pool = new Pool({
    connectionString: url,
    ssl: isLocalHost || sslDisabled ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ayma_state (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ayma_media (
      key TEXT PRIMARY KEY,
      mime_type TEXT,
      data BYTEA NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  activePool = pool;

  // Hydrate JSON state from PostgreSQL -> local filesystem
  const { rows } = await pool.query(`SELECT key, value FROM ayma_state`);
  const dbMap = new Map(rows.map((r) => [r.key, r.value]));

  // 1. Users list
  const usersPath = path.join(activePaths.dataDir, "users.json");
  if (dbMap.has("users") && Array.isArray(dbMap.get("users"))) {
    writeJsonAtomic(usersPath, dbMap.get("users"));
  } else {
    const localUsers = readJsonSafe(usersPath, []);
    if (Array.isArray(localUsers) && localUsers.length > 0) {
      await queueStateSave(usersPath, localUsers);
    }
  }

  // 2. Owner config
  const localOwnerCfg = readJsonSafe(activePaths.configPath, null);
  if (dbMap.has("owner_config") && dbMap.get("owner_config") && typeof dbMap.get("owner_config") === "object") {
    const dbCfg = dbMap.get("owner_config");
    // Preserve repo adminPasswordHash/adminUsername if DB copy omitted them
    if (localOwnerCfg?.auth?.adminPasswordHash && !dbCfg?.auth?.adminPasswordHash) {
      dbCfg.auth = { ...(localOwnerCfg.auth || {}), ...(dbCfg.auth || {}) };
    }
    writeJsonAtomic(activePaths.configPath, dbCfg);
  } else if (localOwnerCfg) {
    await queueStateSave(activePaths.configPath, localOwnerCfg);
  }

  // 3. Owner orders & logs
  const ordersPath = path.join(activePaths.dataDir, "orders.json");
  if (dbMap.has("owner_orders") && Array.isArray(dbMap.get("owner_orders"))) {
    writeJsonAtomic(ordersPath, dbMap.get("owner_orders"));
  } else {
    const localOrders = readJsonSafe(ordersPath, []);
    if (Array.isArray(localOrders) && localOrders.length > 0) {
      await queueStateSave(ordersPath, localOrders);
    }
  }

  const logsPath = path.join(activePaths.dataDir, "logs.json");
  if (dbMap.has("owner_logs") && Array.isArray(dbMap.get("owner_logs"))) {
    writeJsonAtomic(logsPath, dbMap.get("owner_logs"));
  } else {
    const localLogs = readJsonSafe(logsPath, []);
    if (Array.isArray(localLogs) && localLogs.length > 0) {
      await queueStateSave(logsPath, localLogs);
    }
  }

  // 4. Tenant configs, orders & logs
  for (const [key, value] of dbMap.entries()) {
    const m = /^tenant:([^:]+):(config|orders|logs)$/.exec(key);
    if (!m) continue;
    const [, tenantId, kind] = m;
    const fileName = kind === "config" ? "ayma.json" : `${kind}.json`;
    const diskPath = path.join(activePaths.dataDir, "tenants", tenantId, fileName);
    writeJsonAtomic(diskPath, value);
  }

  // 5. Restore non-generated uploaded voice library files onto disk immediately
  const mediaRes = await pool.query(
    `SELECT key, data FROM ayma_media WHERE key NOT LIKE '%/generated/%'`
  );
  for (const row of mediaRes.rows || []) {
    const diskPath = resolveMediaDiskPath(row.key);
    if (diskPath && row.data) {
      fs.mkdirSync(path.dirname(diskPath), { recursive: true });
      fs.writeFileSync(diskPath, row.data);
    }
  }

  await flushDbWrites();
  console.log(
    `[AY-MA DB] PostgreSQL persistence active (${rows.length} state records, ${mediaRes.rows?.length || 0} audio files restored)`
  );
  return { enabled: true, stateCount: rows.length, mediaCount: mediaRes.rows?.length || 0 };
}

export async function closeDatabase() {
  await flushDbWrites();
  if (activePool) {
    await activePool.end().catch(() => {});
    activePool = null;
  }
}
