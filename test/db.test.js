import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { initDatabase, isDbEnabled, mediaKeyForPath, stateKeyForPath } from "../src/db.js";
import { AUDIO_DIR, CONFIG_PATH, DATA_DIR } from "../src/config.js";

test("db path mapping isolates owner, users, tenants, and ignores external test dirs", async () => {
  const initRes = await initDatabase({
    connectionString: "",
    configPath: CONFIG_PATH,
    audioDir: AUDIO_DIR,
    dataDir: DATA_DIR,
  });
  assert.equal(initRes.enabled, false);
  assert.equal(isDbEnabled(), false);

  assert.equal(stateKeyForPath(CONFIG_PATH), "owner_config");
  assert.equal(stateKeyForPath(path.join(DATA_DIR, "users.json")), "users");
  assert.equal(stateKeyForPath(path.join(DATA_DIR, "orders.json")), "owner_orders");
  assert.equal(stateKeyForPath(path.join(DATA_DIR, "logs.json")), "owner_logs");
  assert.equal(
    stateKeyForPath(path.join(DATA_DIR, "tenants", "usr_123", "ayma.json")),
    "tenant:usr_123:config"
  );
  assert.equal(
    stateKeyForPath(path.join(DATA_DIR, "tenants", "usr_123", "orders.json")),
    "tenant:usr_123:orders"
  );
  assert.equal(stateKeyForPath("/tmp/some-test-dir/users.json"), null);

  assert.equal(
    mediaKeyForPath(path.join(AUDIO_DIR, "sample.mp3")),
    "owner/sample.mp3"
  );
  assert.equal(
    mediaKeyForPath(path.join(DATA_DIR, "tenants", "usr_123", "audio", "generated", "gen.wav")),
    "tenant/usr_123/generated/gen.wav"
  );
  assert.equal(mediaKeyForPath("/tmp/other/audio/sample.mp3"), null);
});
