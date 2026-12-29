import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import {
  ALLOWED_AUDIO_EXTENSIONS,
  AUDIO_DIR,
  CONFIG_PATH,
  DATA_DIR,
  ROOT_DIR,
  cloneDefaultConfig,
  deleteAudioFile,
  ensureDirectories,
  getDefaultProduct,
  getEnvSettings,
  listAudioFiles,
  loadConfig,
  resolveVoiceSource,
  saveConfig,
} from "./config.js";
import { analyzeConversationTurn, matchProductInText } from "./detector.js";
import {
  findWilayaInText,
  formatWilayaReply,
  getBaseWilayaByCode,
  getEffectiveZones,
  getWilayaByCode,
} from "./deliveryTariffs.js";
import {
  detectSenderGender,
  formatAskWilayaPrompt,
} from "./genderDetector.js";
import {
  fetchRecentUnansweredComments,
  getFacebookPageSubscriptions,
  resolveFacebookPageContext,
  sendTextMessage,
  subscribeFacebookPageWebhook,
  testInstagramConnection,
} from "./metaClient.js";
import {
  COURIER_PRESETS,
  buildTrackingCard,
  fetchCourierTracking,
  formatTrackingReplyMessage,
  testCourierConnection,
} from "./courierTracker.js";
import { isOrderMessage } from "./orderDetector.js";
import { ActivityStore } from "./store.js";
import {
  VOICE_CATALOG,
  generateVoiceAudio,
  resolveAvailableTtsProviders,
} from "./voiceGenerator.js";
import {
  inferAudioMimeType,
  listenAndUnderstandVoice,
} from "./voiceListener.js";
import {
  handleSingleCommentEvent,
  handleUnclearVoiceOutcome,
  processWebhookPayload,
  resolveEffectiveVoiceForProduct,
  resolveIntentOutputPlan,
  resolvePriceReplyForProduct,
  resolveVoiceForReply,
  verifyMetaSignature,
} from "./webhookHandler.js";
import {
  TokenRevocationStore,
  UserStore,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "./auth.js";
import {
  findCommuneInWilaya,
  getCommunesForWilaya,
  loadAllCommunes,
  normalizeCommuneName,
} from "./algeriaCommunes.js";
import {
  flushDbWrites,
  initDatabase,
  isDbEnabled,
  queueMediaSave,
  queueStateSave,
  queueTenantDelete,
  restoreMediaFile,
} from "./db.js";

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[m]);
}

function csvCell(val) {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function sanitizeBodyObject(val, depth = 0) {
  if (depth > 8 || val === null || typeof val !== "object") return val;
  if (Array.isArray(val)) return val.map((item) => sanitizeBodyObject(item, depth + 1));
  const clean = {};
  for (const key of Object.keys(val)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    clean[key] = sanitizeBodyObject(val[key], depth + 1);
  }
  return clean;
}

function parseCookies(cookieHeader = "") {
  const out = {};
  for (const part of String(cookieHeader || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function isHttpsRequest(req) {
  return Boolean(
    req.secure ||
      String(req.headers["x-forwarded-proto"] || "")
        .split(",")[0]
        .trim()
        .toLowerCase() === "https"
  );
}

function setAuthCookie(req, res, token) {
  const attrs = [
    `ayma_session=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isHttpsRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearAuthCookie(req, res) {
  const attrs = [
    "ayma_session=",
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttpsRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function createRateLimiter({ windowMs = 60_000, max = 120, message = "Too many requests" } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const ip =
      String(req.ip || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "local")
        .split(",")[0]
        .trim() || "local";
    const now = Date.now();
    let rec = hits.get(ip);
    if (!rec || now > rec.resetAt) {
      if (hits.size > 5000) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      rec = { count: 0, resetAt: now + windowMs };
      hits.set(ip, rec);
    }
    rec.count += 1;
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - rec.count)));
    if (rec.count > max) {
      const retrySec = Math.max(1, Math.ceil((rec.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ error: `${message}. Please retry in ${retrySec}s.` });
    }
    return next();
  };
}

function stripConfigSecrets(cfg, { stripIntegrations = true } = {}) {
  const copy = JSON.parse(JSON.stringify(cfg || {}));
  if (copy.auth) {
    copy.auth.adminPasswordHash = "";
    copy.auth.sessionSecret = "";
  }
  if (stripIntegrations && copy.integrations) {
    copy.integrations.adminSecret = "";
    copy.integrations.metaAppSecret = "";
    copy.integrations.metaPageAccessToken = "";
    copy.integrations.metaIgAccessToken = "";
    copy.integrations.geminiApiKey = "";
    copy.integrations.openaiApiKey = "";
    copy.integrations.azureSpeechKey = "";
    copy.integrations.elevenLabsApiKey = "";
    if (copy.integrations.courierApi) {
      copy.integrations.courierApi.apiId = "";
      copy.integrations.courierApi.apiToken = "";
    }
  }
  if (stripIntegrations && copy.alerts) {
    copy.alerts.telegramBotToken = "";
    copy.alerts.webhookUrl = "";
  }
  return copy;
}

async function notifyNewOrder({
  order = {},
  config = {},
  fetchFn = globalThis.fetch,
  alertsOverride = null,
  label = "New Command",
} = {}) {
  const alerts =
    alertsOverride && typeof alertsOverride === "object"
      ? { ...(config?.alerts || {}), ...alertsOverride }
      : config?.alerts || {};
  const botToken = String(alerts.telegramBotToken || "").trim();
  const chatId = String(alerts.telegramChatId || "").trim();
  const webhookUrl = String(alerts.webhookUrl || "").trim();

  if (!(botToken && chatId) && !webhookUrl) {
    return { ok: true, sent: false, channels: [], results: {} };
  }

  const ref = order.id ? `#${String(order.id).slice(-6)}` : "#TEST";
  const storeName = config?.brand?.storeName || config?.brand?.agentName || "AY-MA";
  const currency = order.currency || config?.pricing?.currencyLabel || "DA";
  const deliveryLabel =
    order.deliveryType === "desk"
      ? "Stop Desk (Bureau)"
      : order.deliveryType === "home"
      ? "Domicile (Maison)"
      : order.location || "—";
  const payLabel =
    order.paymentMethod === "baridi_mob"
      ? "BaridiMob"
      : order.paymentMethod === "cod"
      ? "COD (À la livraison)"
      : order.paymentMethod || "DM";

  const lines = [
    `🛒 ${storeName} — ${label} (${ref})`,
    order.name ? `👤 Client: ${order.name}` : null,
    order.phone ? `📞 Tel: ${order.phone}` : null,
    order.wilaya ? `📍 Wilaya: ${order.wilaya}` : null,
    order.commune ? `🏘️ Commune: ${order.commune}` : null,
    `🚚 Delivery: ${deliveryLabel}`,
    `💳 Payment: ${payLabel}`,
    order.productName
      ? `📦 Product: ${order.productName}${Number(order.qty) > 1 ? ` x${order.qty}` : ""}`
      : null,
    order.totalPrice || order.price
      ? `💰 Total: ${order.totalPrice || order.price} ${currency}`
      : null,
    order.channel ? `📡 Source: ${String(order.channel).toUpperCase()}` : null,
  ].filter(Boolean);
  const text = lines.join("\n");

  const channels = [];
  const results = {};

  if (botToken && chatId) {
    channels.push("telegram");
    try {
      const tgRes = await fetchFn(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text }),
          signal: AbortSignal.timeout(6000),
        }
      );
      const tgData = await tgRes.json().catch(() => ({}));
      results.telegram = {
        ok: Boolean(tgRes.ok && tgData?.ok !== false),
        status: tgRes.status,
        error: tgRes.ok ? null : tgData?.description || `HTTP ${tgRes.status}`,
      };
    } catch (err) {
      results.telegram = { ok: false, error: err.message };
    }
  }

  if (/^https?:\/\//i.test(webhookUrl)) {
    channels.push("webhook");
    try {
      const whRes = await fetchFn(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "new_order",
          label,
          storeName,
          content: text,
          text,
          order,
        }),
        signal: AbortSignal.timeout(6000),
      });
      results.webhook = {
        ok: Boolean(whRes.ok),
        status: whRes.status,
        error: whRes.ok ? null : `HTTP ${whRes.status}`,
      };
    } catch (err) {
      results.webhook = { ok: false, error: err.message };
    }
  }

  const anyOk = Object.values(results).some((r) => r?.ok);
  return { ok: anyOk, sent: channels.length > 0, channels, results, text };
}

export function createApp({
  configPath = CONFIG_PATH,
  audioDir = AUDIO_DIR,
  dataDir = DATA_DIR,
  env = process.env,
  fetchFn = globalThis.fetch,
  store = null,
} = {}) {
  ensureDirectories(configPath, audioDir, dataDir);
  const activeStore =
    store ||
    new ActivityStore({
      ordersPath: dataDir ? path.join(dataDir, "orders.json") : null,
      logsPath: dataDir ? path.join(dataDir, "logs.json") : null,
    });
  const userStore = new UserStore({
    usersPath: dataDir ? path.join(dataDir, "users.json") : null,
  });
  const tokenRevocations = new TokenRevocationStore();
  const fallbackSigningSecret = crypto.randomBytes(32).toString("hex");

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many authentication attempts",
  });
  const publicOrderLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many checkout requests",
  });
  const simLimiter = createRateLimiter({
    windowMs: 2 * 60 * 1000,
    max: 60,
    message: "Too many simulator requests",
  });
  const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 240,
    message: "Rate limit exceeded",
  });

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)"
    );
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; ")
    );
    if (isHttpsRequest(req)) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.setHeader("Pragma", "no-cache");
    }
    next();
  });

  app.use("/api/", apiLimiter);

  app.use(
    express.json({
      limit: "4mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") {
      req.body = sanitizeBodyObject(req.body);
    }
    next();
  });

  function safeSecretEqual(a, b) {
    const s1 = String(a || "");
    const s2 = String(b || "");
    if (!s1 || !s2) return false;
    const b1 = Buffer.from(s1, "utf8");
    const b2 = Buffer.from(s2, "utf8");
    if (b1.length !== b2.length) return false;
    return crypto.timingSafeEqual(b1, b2);
  }

  function getContext() {
    const config = loadConfig(configPath, audioDir);
    const envSettings = getEnvSettings(env, config);
    envSettings.mediaBasePath = "/media";
    return { config, envSettings };
  }

  const tenantSafeEnv = {};
  if (env?.PUBLIC_BASE_URL) tenantSafeEnv.PUBLIC_BASE_URL = env.PUBLIC_BASE_URL;
  if (env?.RENDER_EXTERNAL_URL) tenantSafeEnv.RENDER_EXTERNAL_URL = env.RENDER_EXTERNAL_URL;
  if (env?.RAILWAY_PUBLIC_DOMAIN) tenantSafeEnv.RAILWAY_PUBLIC_DOMAIN = env.RAILWAY_PUBLIC_DOMAIN;

  const tenantScopes = new Map();
  const tenantRootBase = dataDir
    ? path.join(dataDir, "tenants")
    : path.join(path.dirname(configPath), "tenants");

  function createBlankTenantConfig(user) {
    const defaults = cloneDefaultConfig();
    const storeName = String(user?.displayName || user?.username || "My Store").trim() || "My Store";
    defaults.brand = {
      ...defaults.brand,
      agentName: storeName,
      storeName,
      storeTagline: "",
      contactEmail: "",
    };
    defaults.pricing = {
      ...defaults.pricing,
      defaultPrice: 0,
    };
    defaults.products = [];
    defaults.messaging = {
      ...defaults.messaging,
      voiceFile: "",
      voiceUrl: "",
      priceReplyText: "",
      commentReplyText: "",
      generalReplyText: "",
      storeKnowledge: "",
      welcomeReply: "",
      aiSystemPrompt: "",
      customRules: [],
      customPriceKeywords: [],
      customOrderKeywords: [],
      ignoreKeywords: [],
    };
    defaults.delivery = {
      ...defaults.delivery,
      enabled: true,
      courierName: "",
      customZones: [],
      overrides: {},
    };
    defaults.auth = {
      ...defaults.auth,
      adminUsername: "",
      adminPasswordHash: "",
      sessionSecret: "",
      baridiMobWhatsapp: "",
      baridiMobNote: "",
    };
    defaults.integrations = {
      ...defaults.integrations,
      publicBaseUrl: "",
      adminSecret: "",
      metaVerifyToken: `ayma_${crypto.randomBytes(6).toString("hex")}`,
      metaAppSecret: "",
      metaPageId: "",
      metaPageAccessToken: "",
      metaIgAccountId: "",
      metaIgAccessToken: "",
      metaIgUseInstagramGraph: false,
      geminiApiKey: "",
      openaiApiKey: "",
      azureSpeechKey: "",
      elevenLabsApiKey: "",
      courierApi: {
        ...(defaults.integrations?.courierApi || {}),
        enabled: false,
        apiId: "",
        apiToken: "",
      },
    };
    defaults.alerts = {
      telegramBotToken: "",
      telegramChatId: "",
      webhookUrl: "",
      browserSoundEnabled: true,
    };
    return defaults;
  }

  function getTenantScope(user) {
    const userId = String(user?.id || "").trim();
    if (!userId) return ownerScope;
    const tDir = path.join(tenantRootBase, userId);
    const tConfigPath = path.join(tDir, "ayma.json");
    const tAudioDir = path.join(tDir, "audio");
    fs.mkdirSync(tAudioDir, { recursive: true });
    if (!fs.existsSync(tConfigPath)) {
      const blank = createBlankTenantConfig(user);
      fs.writeFileSync(tConfigPath, JSON.stringify(blank, null, 2) + "\n", "utf8");
      queueStateSave(tConfigPath, blank);
    }
    let scope = tenantScopes.get(userId);
    if (!scope) {
      const tStore = new ActivityStore({
        ordersPath: dataDir ? path.join(tDir, "orders.json") : null,
        logsPath: dataDir ? path.join(tDir, "logs.json") : null,
      });
      const mediaBasePath = `/media/t/${encodeURIComponent(userId)}`;
      const latestUser = () => userStore.findById(userId) || user;
      scope = {
        isTenant: true,
        tenantId: userId,
        get username() {
          return latestUser()?.username || user.username;
        },
        configPath: tConfigPath,
        audioDir: tAudioDir,
        store: tStore,
        env: tenantSafeEnv,
        mediaBasePath,
        get webhookPath() {
          return `/webhook/u/${encodeURIComponent(latestUser()?.username || user.username)}`;
        },
        getContext() {
          const config = loadConfig(tConfigPath, tAudioDir);
          const envSettings = getEnvSettings(tenantSafeEnv, config);
          envSettings.mediaBasePath = mediaBasePath;
          return { config, envSettings };
        },
      };
      tenantScopes.set(userId, scope);
    }
    return scope;
  }

  const ownerScope = {
    isTenant: false,
    tenantId: "owner",
    username: null,
    configPath,
    audioDir,
    store: activeStore,
    env,
    mediaBasePath: "/media",
    webhookPath: "/webhook",
    getContext,
  };

  function getReqScope(req) {
    if (
      req?.auth?.authenticated &&
      req.auth.role === "customer" &&
      req.auth.user?.id
    ) {
      const u = userStore.findById(req.auth.user.id) || req.auth.user;
      return getTenantScope(u);
    }
    return ownerScope;
  }

  function getTenantScopeByUsername(username) {
    const clean = String(username || "").trim();
    if (!clean) return null;
    const u = userStore.findByUsername(clean);
    if (!u || u.role !== "customer" || u.active === false) return null;
    return { user: u, scope: getTenantScope(u) };
  }

  function getSigningSecret(config, envSettings) {
    return (
      envSettings.adminSecret ||
      config.auth?.sessionSecret ||
      fallbackSigningSecret
    );
  }

  function hasAuthLock(config, envSettings) {
    return Boolean(
      envSettings.adminSecret ||
        config.auth?.adminPasswordHash ||
        userStore.listUsers().length > 0
    );
  }

  function resolveAuth(req) {
    const { config, envSettings } = getContext();
    const headerSecret = String(req.headers["x-admin-secret"] || "").trim();
    const bearer = String(req.headers.authorization || "")
      .replace(/^Bearer\s+/i, "")
      .trim();
    const cookies = parseCookies(req.headers.cookie || "");
    const token =
      String(req.headers["x-auth-token"] || "").trim() ||
      bearer ||
      String(cookies.ayma_session || "").trim();

    if (
      envSettings.adminSecret &&
      (safeSecretEqual(headerSecret, envSettings.adminSecret) ||
        safeSecretEqual(bearer, envSettings.adminSecret))
    ) {
      return {
        authenticated: true,
        role: "admin",
        canViewIntegrations: true,
        tokenPayload: null,
        user: {
          id: "admin",
          username: config.auth?.adminUsername || "admin",
          displayName: "Owner (Admin)",
          role: "admin",
          canViewIntegrations: true,
        },
      };
    }

    if (token) {
      const decoded = verifySessionToken(
        token,
        getSigningSecret(config, envSettings)
      );
      if (decoded && !tokenRevocations.isRevoked(decoded.jti)) {
        if (decoded.role === "admin") {
          const expectedTv = Number(config.auth?.adminTokenVersion || 1);
          if (decoded.tv !== undefined && Number(decoded.tv) !== expectedTv) {
            return { authenticated: false, role: "guest", canViewIntegrations: false, user: null };
          }
          return {
            authenticated: true,
            role: "admin",
            canViewIntegrations: true,
            tokenPayload: decoded,
            user: {
              id: "admin",
              username: decoded.username || config.auth?.adminUsername || "admin",
              displayName: "Owner (Admin)",
              role: "admin",
              canViewIntegrations: true,
            },
          };
        }
        if (decoded.userId) {
          const u = userStore.findById(decoded.userId);
          const expectedTv = Number(u?.tokenVersion || 1);
          if (
            u &&
            u.active !== false &&
            (decoded.tv === undefined || Number(decoded.tv) === expectedTv)
          ) {
            const allowInteg =
              u.role === "admin" ||
              (config.auth?.hideIntegrationsForClients === false
                ? true
                : Boolean(u.canViewIntegrations));
            return {
              authenticated: true,
              role: u.role === "admin" ? "admin" : "customer",
              canViewIntegrations: allowInteg,
              tokenPayload: decoded,
              user: {
                ...userStore.sanitizeUser(u),
                canViewIntegrations: allowInteg,
              },
            };
          }
        }
      }
    }

    return {
      authenticated: false,
      role: "guest",
      canViewIntegrations: false,
      tokenPayload: null,
      user: null,
    };
  }

  app.use((req, _res, next) => {
    req.auth = resolveAuth(req);
    next();
  });

  function requireAdminIfConfigured(req, res, next) {
    const { config, envSettings } = getContext();
    if (!hasAuthLock(config, envSettings)) return next();
    if (req.auth?.authenticated) return next();
    return res.status(401).json({ error: "Authentication required" });
  }

  function requireOwnerAdmin(req, res, next) {
    const { config, envSettings } = getContext();
    if (!hasAuthLock(config, envSettings)) return next();
    if (!req.auth?.authenticated) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (req.auth.role === "admin") return next();
    return res.status(403).json({ error: "Forbidden: Owner admin access required" });
  }

  function requireIntegrationsAccess(req, res, next) {
    const { config, envSettings } = getContext();
    if (!hasAuthLock(config, envSettings)) return next();
    if (!req.auth?.authenticated) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (req.auth.role === "admin" || req.auth.canViewIntegrations) return next();
    return res
      .status(403)
      .json({ error: "Forbidden: APIs & Integrations is hidden for your account" });
  }

  function canReqSeeIntegrations(req) {
    const { config: ownerCfg, envSettings: ownerEnv } = getContext();
    const locked = hasAuthLock(ownerCfg, ownerEnv);
    return !locked || req.auth?.role === "admin" || Boolean(req.auth?.canViewIntegrations);
  }

  function asyncHandler(fn) {
    return (req, res, next) =>
      Promise.resolve(fn(req, res, next)).catch((err) => {
        if (res.headersSent) return next(err);
        return res.status(500).json({ error: err?.message || "Internal server error" });
      });
  }

  function requireDemoOrAuth(req, res, next) {
    const { config, envSettings } = getContext();
    if (!hasAuthLock(config, envSettings)) return next();
    if (config.auth?.publicDemoEnabled !== false) return next();
    if (req.auth?.authenticated) return next();
    return res.status(401).json({ error: "Please sign in to use the simulator" });
  }

  const storage = multer.diskStorage({
    destination: (req, _file, cb) => {
      const targetAudioDir = getReqScope(req).audioDir;
      fs.mkdirSync(targetAudioDir, { recursive: true });
      cb(null, targetAudioDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const base = path
        .basename(file.originalname || "voice", ext)
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 48);
      cb(null, `${base || "ayma_voice"}_${Date.now()}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
        return cb(
          new Error(
            `Unsupported audio extension "${ext}". Allowed: ${Array.from(
              ALLOWED_AUDIO_EXTENSIONS
            ).join(", ")}`
          )
        );
      }
      cb(null, true);
    },
  });

  const simVoiceUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
  });

  // Healthcheck
  app.get("/health", (_req, res) => {
    const { config, envSettings } = getContext();
    const voice = resolveVoiceSource(config, envSettings, audioDir);
    res.json({
      ok: true,
      enabled: config.enabled !== false,
      db: isDbEnabled() ? "postgres" : "local",
      agent: config.brand.agentName,
      store: config.brand.storeName,
      voiceReady: voice.ready,
      voiceMode: voice.mode,
      channels: config.channels,
    });
  });

  // Dynamic Privacy Policy & Data Deletion pages for Meta App Review
  app.get("/privacy", (_req, res) => {
    const { config } = getContext();
    const storeName = escapeHtml(config.brand.storeName || "My Store");
    const agentName = escapeHtml(config.brand.agentName || "AY-MA");
    const email = escapeHtml(config.brand.contactEmail || "support@example.com");
    const customBody = config.brand.privacyPolicyText?.trim();

    res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Privacy Policy — ${storeName} (${agentName})</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.65;color:#1e293b}h1{font-size:1.65rem}h2{font-size:1.15rem;margin-top:24px}</style></head>
<body>
<h1>Privacy Policy — ${storeName} (${agentName})</h1>
${
  customBody
    ? `<div style="white-space:pre-wrap;">${escapeHtml(customBody)}</div>`
    : `<p>This Privacy Policy describes how the <strong>${agentName}</strong> automated messaging assistant for <strong>${storeName}</strong> handles messages received through Facebook Messenger and Instagram Direct Messages.</p>
<h2>1. Information We Process</h2>
<p>When you message ${storeName} on Facebook Messenger or Instagram, our app receives your platform sender ID and message text solely in order to respond to product, pricing, and delivery questions.</p>
<h2>2. Data Storage &amp; Sharing</h2>
<p>We do not sell, rent, or share customer messages with third-party marketers. Order details voluntarily provided by customers are stored strictly for order fulfillment.</p>
<h2>3. Data Deletion &amp; Contact</h2>
<p>To request deletion of any data or ask questions about this policy, email us at <a href="mailto:${email}">${email}</a> or see our <a href="/data-deletion">Data Deletion Instructions</a>.</p>`
}
</body></html>`);
  });

  app.get("/data-deletion", (_req, res) => {
    const { config } = getContext();
    const storeName = escapeHtml(config.brand.storeName || "My Store");
    const agentName = escapeHtml(config.brand.agentName || "AY-MA");
    const email = escapeHtml(config.brand.contactEmail || "support@example.com");
    const customBody = config.brand.dataDeletionText?.trim();

    res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>User Data Deletion — ${storeName} (${agentName})</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.65;color:#1e293b}h1{font-size:1.65rem}</style></head>
<body>
<h1>User Data Deletion Instructions</h1>
${
  customBody
    ? `<div style="white-space:pre-wrap;">${escapeHtml(customBody)}</div>`
    : `<p><strong>${storeName} (${agentName})</strong> respects your privacy and lets you request full removal of any conversation logs or order records associated with your Facebook or Instagram account.</p>
<ol>
  <li>Send an email to <a href="mailto:${email}">${email}</a> with the subject <strong>Data Deletion Request</strong> and your Facebook/Instagram username.</li>
  <li>We will confirm and erase your records within 48 hours.</li>
</ol>`
}
</body></html>`);
  });

  // Meta Webhook Verification
  const handleWebhookVerify = (scope, req, res) => {
    const { envSettings } = scope.getContext();
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === envSettings.verifyToken) {
      return res.status(200).send(String(challenge || ""));
    }
    return res.status(403).send("Forbidden: webhook verification failed");
  };

  const dispatchCapturedOrderAlerts = (outcomes, targetConfig) => {
    if (!Array.isArray(outcomes)) return;
    for (const out of outcomes) {
      if (out?.action === "ignored_order_message" && (out.savedOrder || out.extractedOrder)) {
        const orderObj = out.savedOrder || {
          ...out.extractedOrder,
          channel: out.channel,
          senderId: out.senderId,
          rawText: out.incomingText,
        };
        notifyNewOrder({ order: orderObj, config: targetConfig, fetchFn }).catch(() => {});
      }
    }
  };

  const handleWebhookIncoming = async (scope, req, res) => {
    const { config, envSettings } = scope.getContext();
    const signature = req.headers["x-hub-signature-256"];

    if (!verifyMetaSignature(req.rawBody, signature, envSettings.appSecret)) {
      scope.store.addLog({
        action: "rejected_invalid_signature",
        reason: "X-Hub-Signature-256 mismatch",
      });
      return res.status(403).json({ error: "Invalid webhook signature" });
    }

    const voiceSource = resolveVoiceSource(config, envSettings, scope.audioDir);

    if (req.headers["x-ayma-sync"] === "true" || req.headers["x-masoode-sync"] === "true") {
      const outcomes = await processWebhookPayload({
        payload: req.body,
        config,
        envSettings,
        voiceSource,
        audioDir: scope.audioDir,
        store: scope.store,
        fetchFn,
      });
      dispatchCapturedOrderAlerts(outcomes, config);
      return res.status(200).json({ status: "ok", outcomes });
    }

    res.status(200).send("EVENT_RECEIVED");
    processWebhookPayload({
      payload: req.body,
      config,
      envSettings,
      voiceSource,
      audioDir: scope.audioDir,
      store: scope.store,
      fetchFn,
    })
      .then((outcomes) => dispatchCapturedOrderAlerts(outcomes, config))
      .catch((err) => {
        scope.store.addLog({
          action: "webhook_processing_error",
          error: err.message,
        });
      });
  };

  // Meta Webhook Verification (Owner)
  app.get("/webhook", (req, res) => handleWebhookVerify(ownerScope, req, res));

  // Meta Webhook Incoming Events (Owner)
  app.post("/webhook", asyncHandler((req, res) => handleWebhookIncoming(ownerScope, req, res)));

  // Meta Webhook Verification & Events (Isolated Client Tenant)
  app.get("/webhook/u/:username", (req, res) => {
    const resolved = getTenantScopeByUsername(req.params.username);
    if (!resolved) {
      return res.status(404).send("Unknown or paused tenant webhook");
    }
    return handleWebhookVerify(resolved.scope, req, res);
  });

  app.post("/webhook/u/:username", asyncHandler((req, res) => {
    const resolved = getTenantScopeByUsername(req.params.username);
    if (!resolved) {
      return res.status(404).json({ error: "Unknown or paused tenant webhook" });
    }
    return handleWebhookIncoming(resolved.scope, req, res);
  }));

  // Public media endpoints (static + generated TTS voice notes)
  const serveAudioFile = async (dir, rawName, res) => {
    const safeName = path.basename(rawName || "");
    const ext = path.extname(safeName).toLowerCase();
    if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
      return res.status(400).json({ error: "Invalid audio file type" });
    }
    const fullPath = path.join(dir, safeName);
    if (!fs.existsSync(fullPath)) {
      await restoreMediaFile(fullPath);
    }
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "Voice file not found" });
    }
    const contentTypes = {
      ".mp3": "audio/mpeg",
      ".m4a": "audio/mp4",
      ".aac": "audio/aac",
      ".wav": "audio/wav",
      ".ogg": "audio/ogg",
      ".opus": "audio/opus",
    };
    if (contentTypes[ext]) {
      res.type(contentTypes[ext]);
    }
    return res.sendFile(fullPath);
  };

  app.get(
    "/media/t/:tenantId/generated/:filename",
    asyncHandler(async (req, res) => {
      const user = userStore.findById(req.params.tenantId);
      if (!user || user.role !== "customer") {
        return res.status(404).json({ error: "Tenant media not found" });
      }
      const scope = getTenantScope(user);
      return serveAudioFile(path.join(scope.audioDir, "generated"), req.params.filename, res);
    })
  );

  app.get(
    "/media/t/:tenantId/:filename",
    asyncHandler(async (req, res) => {
      const user = userStore.findById(req.params.tenantId);
      if (!user || user.role !== "customer") {
        return res.status(404).json({ error: "Tenant media not found" });
      }
      const scope = getTenantScope(user);
      return serveAudioFile(scope.audioDir, req.params.filename, res);
    })
  );

  app.get(
    "/media/generated/:filename",
    asyncHandler(async (req, res) => {
      return serveAudioFile(path.join(audioDir, "generated"), req.params.filename, res);
    })
  );

  app.get(
    "/media/:filename",
    asyncHandler(async (req, res) => {
      return serveAudioFile(audioDir, req.params.filename, res);
    })
  );

  const docsDir = path.join(ROOT_DIR, "docs");
  app.get("/docs/:filename", (req, res) => {
    const safeName = path.basename(String(req.params.filename || ""));
    if (!safeName || !safeName.toLowerCase().endsWith(".pdf")) {
      return res.status(404).json({ error: "Document not found" });
    }
    const fullPath = path.join(docsDir, safeName);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "Document not found" });
    }
    return res.download(fullPath, safeName);
  });

  // Public & Authenticated User Info
  app.get("/api/auth/me", (req, res) => {
    const { config, envSettings } = getContext();
    const locked = hasAuthLock(config, envSettings);
    res.json({
      authenticated: req.auth?.authenticated || false,
      role: req.auth?.role || "guest",
      user: req.auth?.user || null,
      canViewIntegrations: Boolean(
        req.auth?.authenticated && req.auth?.canViewIntegrations
      ),
      hasAdminConfigured: Boolean(
        envSettings.adminSecret || config.auth?.adminPasswordHash
      ),
      authEnforced: locked,
      publicDemoEnabled: config.auth?.publicDemoEnabled !== false,
      hideIntegrationsForClients: config.auth?.hideIntegrationsForClients !== false,
      baridiMobWhatsapp: config.auth?.baridiMobWhatsapp || "0652333066",
      baridiMobNote: config.auth?.baridiMobNote || "",
    });
  });

  // First-time Owner Admin Password Setup (only when no admin password or ADMIN_SECRET exists yet)
  app.post("/api/auth/setup-admin", authLimiter, (req, res) => {
    const { config, envSettings } = getContext();
    if (envSettings.adminSecret || config.auth?.adminPasswordHash) {
      return res.status(403).json({
        error: "Owner admin account is already configured. Please Sign In.",
      });
    }
    const username = String(req.body?.username || "admin").trim() || "admin";
    const password = String(req.body?.password || "").trim();
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Admin password must be at least 6 characters" });
    }
    const sessionSecret =
      config.auth?.sessionSecret || crypto.randomBytes(32).toString("hex");
    const adminTokenVersion = Number(config.auth?.adminTokenVersion || 1);
    const updated = saveConfig(
      {
        auth: {
          adminUsername: username,
          adminPasswordHash: hashPassword(password),
          sessionSecret,
          adminTokenVersion,
        },
      },
      configPath,
      audioDir
    );
    const token = signSessionToken(
      { role: "admin", username: updated.auth.adminUsername, tv: adminTokenVersion },
      sessionSecret
    );
    setAuthCookie(req, res, token);
    activeStore.addLog({
      action: "admin_setup",
      reason: `Owner admin account "${updated.auth.adminUsername}" configured`,
    });
    res.json({
      ok: true,
      token,
      role: "admin",
      canViewIntegrations: true,
      user: {
        id: "admin",
        username: updated.auth.adminUsername,
        displayName: "Owner (Admin)",
        role: "admin",
        canViewIntegrations: true,
      },
    });
  });

  // Sign In (Owner Admin OR Client User)
  app.post("/api/auth/login", authLimiter, (req, res) => {
    const { config, envSettings } = getContext();
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "").trim();
    const secret = String(req.body?.secret || "").trim();
    const candidatePass = secret || password;

    if (!candidatePass) {
      return res.status(400).json({ error: "Username and password are required" });
    }

    const sessionSecret = getSigningSecret(config, envSettings);
    const adminUser = String(config.auth?.adminUsername || "admin").trim();

    // 1. Check Owner Admin (via ADMIN_SECRET passphrase OR adminPasswordHash)
    const isAdminUsernameInput =
      !username ||
      username.toLowerCase() === adminUser.toLowerCase() ||
      username.toLowerCase() === "admin";
    const isAdminPassMatch =
      (envSettings.adminSecret &&
        isAdminUsernameInput &&
        safeSecretEqual(candidatePass, envSettings.adminSecret)) ||
      (config.auth?.adminPasswordHash &&
        (!username || username.toLowerCase() === adminUser.toLowerCase()) &&
        verifyPassword(candidatePass, config.auth.adminPasswordHash));

    if (isAdminPassMatch) {
      if (!config.auth?.sessionSecret && !envSettings.adminSecret) {
        saveConfig(
          { auth: { sessionSecret } },
          configPath,
          audioDir
        );
      }
      const adminTv = Number(config.auth?.adminTokenVersion || 1);
      const token = signSessionToken(
        { role: "admin", username: adminUser, tv: adminTv },
        sessionSecret
      );
      setAuthCookie(req, res, token);
      return res.json({
        ok: true,
        token,
        role: "admin",
        canViewIntegrations: true,
        user: {
          id: "admin",
          username: adminUser,
          displayName: "Owner (Admin)",
          role: "admin",
          canViewIntegrations: true,
        },
      });
    }

    // 2. Check Customer / Client Account
    if (username) {
      const u = userStore.findByUsername(username);
      if (u && verifyPassword(candidatePass, u.passwordHash)) {
        if (u.active === false) {
          return res
            .status(403)
            .json({ error: "Account is currently paused. Contact administrator." });
        }
        if (!config.auth?.sessionSecret && !envSettings.adminSecret) {
          saveConfig({ auth: { sessionSecret } }, configPath, audioDir);
        }
        userStore.markLogin(u.id);
        const allowInteg =
          u.role === "admin" ||
          (config.auth?.hideIntegrationsForClients === false
            ? true
            : Boolean(u.canViewIntegrations));
        const token = signSessionToken(
          {
            userId: u.id,
            username: u.username,
            role: u.role,
            tv: Number(u.tokenVersion || 1),
          },
          sessionSecret
        );
        setAuthCookie(req, res, token);
        return res.json({
          ok: true,
          token,
          role: u.role === "admin" ? "admin" : "customer",
          canViewIntegrations: allowInteg,
          user: {
            ...userStore.sanitizeUser(u),
            canViewIntegrations: allowInteg,
          },
        });
      }
    }

    return res.status(401).json({ error: "Invalid username or password" });
  });

  app.post("/api/auth/logout", (req, res) => {
    if (req.auth?.tokenPayload?.jti) {
      tokenRevocations.revoke(
        req.auth.tokenPayload.jti,
        req.auth.tokenPayload.exp
      );
    }
    clearAuthCookie(req, res);
    res.json({ ok: true });
  });

  // Owner Admin: Client Accounts CRUD
  app.get("/api/users", requireOwnerAdmin, (_req, res) => {
    res.json({ users: userStore.listUsers() });
  });

  app.post("/api/users", requireOwnerAdmin, (req, res) => {
    try {
      const { config: ownerCfg } = getContext();
      const reservedAdmin = String(ownerCfg.auth?.adminUsername || "admin").trim().toLowerCase();
      const requestedUser = String(req.body?.username || "").trim();
      if (requestedUser && requestedUser.toLowerCase() === reservedAdmin) {
        return res.status(400).json({ error: "This username is reserved for the Owner account." });
      }
      const created = userStore.createUser({
        username: req.body?.username,
        password: req.body?.password,
        displayName: req.body?.displayName,
        phone: req.body?.phone,
        notes: req.body?.notes,
        role: "customer",
        canViewIntegrations:
          req.body?.canViewIntegrations === undefined
            ? true
            : Boolean(req.body.canViewIntegrations),
        active: req.body?.active !== false,
      });
      // Immediately provision blank isolated workspace (empty API keys, separate orders/logs/audio)
      const tenantScope = getTenantScope(created);
      activeStore.addLog({
        action: "user_created",
        reason: `Created isolated client account "${created.username}" (${created.displayName}) — webhook: ${tenantScope.webhookPath}`,
      });
      res.status(201).json({
        ok: true,
        user: created,
        tenant: {
          tenantId: tenantScope.tenantId,
          webhookPath: tenantScope.webhookPath,
          mediaBasePath: tenantScope.mediaBasePath,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.patch("/api/users/:id", requireOwnerAdmin, (req, res) => {
    try {
      const updated = userStore.updateUser(req.params.id, req.body || {});
      if (!updated) return res.status(404).json({ error: "User not found" });
      res.json({ ok: true, user: updated });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/users/:id", requireOwnerAdmin, (req, res) => {
    const ok = userStore.deleteUser(req.params.id);
    if (!ok) return res.status(404).json({ error: "User not found" });
    tenantScopes.delete(req.params.id);
    queueTenantDelete(req.params.id);
    try {
      fs.rmSync(path.join(tenantRootBase, path.basename(req.params.id)), {
        recursive: true,
        force: true,
      });
    } catch {}
    res.json({ ok: true });
  });

  // Public Storefront & Demo Checkout (Safe — no API keys or private orders exposed)
  app.get("/api/public/store", (_req, res) => {
    const { config, envSettings } = getContext();
    const voice = resolveVoiceSource(config, envSettings, audioDir);
    const ttsProviders = resolveAvailableTtsProviders(envSettings);
    const vgEnabled = config.messaging?.voiceGenerator?.enabled === true;
    const activeProducts = (config.products || [])
      .filter((p) => p.active !== false)
      .map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        variants: p.variants || "",
        description: p.description || "",
        imageUrl: p.imageUrl || "",
        isDefault: Boolean(p.isDefault),
      }));

    res.json({
      enabled: config.enabled !== false,
      brand: {
        agentName: config.brand?.agentName || "AY-MA",
        storeName: config.brand?.storeName || "AY-MA",
        storeTagline: config.brand?.storeTagline || "",
        contactEmail: config.brand?.contactEmail || "",
        primaryColor: config.brand?.primaryColor || "#0ea5e9",
        uiLanguage: config.brand?.uiLanguage || "en",
      },
      pricing: config.pricing,
      products: activeProducts,
      delivery: {
        enabled: config.delivery?.enabled !== false,
        courierName: config.delivery?.courierName || "DHD Livraison",
        deskUnavailableLabel: config.delivery?.deskUnavailableLabel || "غير متوفر",
      },
      tariffs: getEffectiveZones(config).filter((z) => z.available !== false),
      checkout: {
        baridiMobWhatsapp: config.auth?.baridiMobWhatsapp || "0652333066",
        baridiMobNote: config.auth?.baridiMobNote || "",
      },
      voiceReady:
        voice.ready || (vgEnabled && Object.values(ttsProviders).some(Boolean)),
    });
  });

  app.get("/api/public/communes", (req, res) => {
    const wilayaCode = req.query.wilayaCode ? Number(req.query.wilayaCode) : null;
    const deliveryType = req.query.deliveryType === "desk" ? "desk" : "home";
    const list =
      wilayaCode && Number.isInteger(wilayaCode)
        ? getCommunesForWilaya(wilayaCode, { deliveryType })
        : deliveryType === "desk" && req.query.deliveryType
        ? loadAllCommunes().filter((c) => c.hasDhdDesk)
        : loadAllCommunes();
    res.json({
      total: list.length,
      wilayaCode: wilayaCode || null,
      deliveryType: req.query.deliveryType ? deliveryType : "all",
      communes: list,
    });
  });

  app.post("/api/public/order", publicOrderLimiter, (req, res) => {
    const body = req.body || {};
    const { config } = getContext();
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const commune = String(body.commune || "").trim();
    const wilayaCode = Number(body.wilayaCode);
    const wilayaInput = String(body.wilaya || "").trim();
    const deliveryType = body.deliveryType === "desk" ? "desk" : "home";
    const paymentMethod = body.paymentMethod === "baridi_mob" ? "baridi_mob" : "cod";
    const qty = Number(body.qty) > 0 ? Math.min(99, Math.round(Number(body.qty))) : 1;

    if (!name || name.length < 2) {
      return res.status(400).json({ error: "Please enter your full name" });
    }
    if (!phone || phone.replace(/\D/g, "").length < 8) {
      return res.status(400).json({ error: "Please enter a valid phone number" });
    }
    if (!commune) {
      return res.status(400).json({ error: "Please select your commune" });
    }

    const zones = getEffectiveZones(config);
    const zone =
      (Number.isInteger(wilayaCode) && zones.find((z) => Number(z.code) === wilayaCode)) ||
      (wilayaInput ? findWilayaInText(wilayaInput, { allowBareCode: true, config }) : null);
    if (!zone) {
      return res.status(400).json({ error: "Please select your wilaya" });
    }

    if (deliveryType === "desk" && (zone.deskPrice === null || zone.deskPrice === undefined)) {
      return res.status(400).json({
        error: `Stop Desk delivery is not available in ${zone.nameFr || zone.nameAr}. Please choose Home Delivery.`,
      });
    }

    if (deliveryType === "desk") {
      const deskList = getCommunesForWilaya(zone.code, { deliveryType: "desk" });
      if (deskList.length > 0) {
        const validDesk = findCommuneInWilaya(zone.code, commune, { deliveryType: "desk" });
        if (!validDesk) {
          return res.status(400).json({
            error: `DHD Stop Desk is not available in "${commune}". Please pick one of the DHD Stop Desk communes for ${zone.nameFr || zone.nameAr}.`,
          });
        }
      }
    }

    const products = Array.isArray(config.products) ? config.products : [];
    const prod =
      products.find((p) => p.id && p.id === body.productId) ||
      getDefaultProduct(config);
    const unitPrice = Number(prod?.price ?? config.pricing?.defaultPrice ?? 0);
    const productSubtotal = unitPrice * qty;
    const deliveryFee =
      config.delivery?.enabled === false
        ? 0
        : Number(deliveryType === "desk" ? zone.deskPrice : zone.homePrice) || 0;
    const totalPrice = productSubtotal + deliveryFee;
    const currency = config.pricing?.currencyLabel || "DA";
    const wilayaLabel = zone.nameFr
      ? `${String(zone.code).padStart(2, "0")} - ${zone.nameFr} (${zone.nameAr})`
      : zone.nameAr;

    const order = activeStore.addOrder({
      channel: "storefront",
      source: "public_checkout",
      senderId: `guest_${phone.replace(/\D/g, "")}`,
      name,
      phone,
      wilaya: wilayaLabel,
      wilayaCode: zone.code,
      commune,
      location: `${commune} · ${deliveryType === "desk" ? "Stop Desk" : "Domicile / Home"}`,
      deliveryType,
      paymentMethod,
      productId: prod?.id || "",
      productName: prod?.name || "AY-MA Product",
      variant: prod?.variants || "Standard",
      qty,
      price: unitPrice,
      deliveryFee,
      totalPrice,
      imageUrl: prod?.imageUrl || "",
      status: "new",
      rawText: `${name} | ${phone} | ${wilayaLabel} - ${commune} | ${deliveryType.toUpperCase()} | ${
        paymentMethod === "baridi_mob" ? "BaridiMob" : "COD"
      } | Total: ${totalPrice} ${currency}`,
    });

    activeStore.addLog({
      channel: "storefront",
      senderId: phone,
      product: prod?.name || null,
      action:
        paymentMethod === "baridi_mob"
          ? "storefront_order_baridimob"
          : "storefront_order_cod",
      reason: `New ${paymentMethod === "baridi_mob" ? "BaridiMob" : "COD"} order from ${name} (${wilayaLabel} / ${commune}, ${deliveryType}) — ${totalPrice} ${currency}`,
    });

    notifyNewOrder({ order, config, fetchFn, label: "New Storefront Command" }).catch(
      () => {}
    );

    const rawWa = String(config.auth?.baridiMobWhatsapp || "0652333066").replace(/\D/g, "");
    const intlWa = rawWa.startsWith("0")
      ? `213${rawWa.slice(1)}`
      : rawWa.startsWith("213")
      ? rawWa
      : `213${rawWa}`;
    const waText = [
      `Salam! Je veux commander ${prod?.name || "AY-MA"} avec paiement BaridiMob :`,
      `- Commande: #${order.id.slice(-6)}`,
      `- Nom: ${name}`,
      `- Téléphone: ${phone}`,
      `- Wilaya: ${zone.nameFr || zone.nameAr}`,
      `- Commune: ${commune}`,
      `- Livraison: ${deliveryType === "desk" ? "Stop Desk (Bureau)" : "Domicile (Maison)"}`,
      `- Total: ${totalPrice} ${currency}`,
      `Merci de m'envoyer les informations BaridiMob.`,
    ].join("\n");
    const whatsappUrl = `https://wa.me/${intlWa}?text=${encodeURIComponent(waText)}`;

    res.status(201).json({
      ok: true,
      order: {
        id: order.id,
        reference: `#${order.id.slice(-6)}`,
        name: order.name,
        phone: order.phone,
        wilaya: order.wilaya,
        commune: order.commune,
        deliveryType: order.deliveryType,
        paymentMethod: order.paymentMethod,
        productName: order.productName,
        qty: order.qty,
        productSubtotal,
        deliveryFee,
        totalPrice,
        currency,
      },
      whatsappNumber: config.auth?.baridiMobWhatsapp || "0652333066",
      whatsappUrl,
    });
  });

  // Admin API: Status & Readiness
  app.get("/api/status", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const { config, envSettings } = scope.getContext();
    const voice = resolveVoiceSource(config, envSettings, scope.audioDir);
    const detectedBaseUrl = `${req.protocol}://${req.get("host")}`;
    const ttsProviders = resolveAvailableTtsProviders(envSettings);
    const vgEnabled = config.messaging?.voiceGenerator?.enabled === true;

    let aiLabel = "keyword-fallback (no AI key set)";
    if (envSettings.aiProvider === "keyword") {
      aiLabel = "keyword-only (forced)";
    } else if (
      envSettings.geminiApiKey &&
      (envSettings.aiProvider === "auto" || envSettings.aiProvider === "gemini")
    ) {
      aiLabel = `gemini (${envSettings.geminiModel})`;
    } else if (
      envSettings.openaiApiKey &&
      (envSettings.aiProvider === "auto" || envSettings.aiProvider === "openai")
    ) {
      aiLabel = `openai (${envSettings.openaiModel})`;
    }

    res.json({
      enabled: config.enabled !== false,
      agentName: config.brand.agentName,
      storeName: config.brand.storeName,
      scope: {
        isTenant: scope.isTenant,
        tenantId: scope.tenantId,
        username: scope.username,
        webhookPath: scope.webhookPath,
        mediaBasePath: scope.mediaBasePath,
      },
      voice:
        vgEnabled && Object.values(ttsProviders).some(Boolean)
          ? { ...voice, ready: true, mode: "ai_voice_generator" }
          : voice,
      voiceGenerator: {
        enabled: vgEnabled,
        providers: ttsProviders,
        activeProvider: config.messaging?.voiceGenerator?.provider || "auto",
        voiceId: config.messaging?.voiceGenerator?.voiceId || "ar-DZ-AminaNeural",
      },
      availableAudioFiles: listAudioFiles(scope.audioDir),
      detectedBaseUrl,
      stats: scope.store.getStats(),
      integrations: {
        facebookTokenConfigured: Boolean(envSettings.pageAccessToken),
        instagramTokenConfigured: Boolean(envSettings.igAccessToken),
        appSecretConfigured: Boolean(envSettings.appSecret),
        verifyTokenConfigured: Boolean(envSettings.verifyToken),
        publicBaseUrlConfigured: Boolean(envSettings.publicBaseUrl),
        geminiConfigured: Boolean(envSettings.geminiApiKey),
        openaiConfigured: Boolean(envSettings.openaiApiKey),
        azureSpeechConfigured: ttsProviders.azure,
        elevenLabsConfigured: ttsProviders.elevenlabs,
        courierApiConfigured: Boolean(
          envSettings.courierApi?.enabled &&
            (envSettings.courierApi?.apiToken ||
              envSettings.courierApi?.trackingUrlTemplate)
        ),
        adminSecretConfigured: Boolean(
          envSettings.adminSecret || config.auth?.adminPasswordHash
        ),
        aiProvider: aiLabel,
      },
    });
  });

  // Admin API: Config CRUD + Export / Import / Reset
  app.get("/api/config", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    const canSeeKeys = canReqSeeIntegrations(req);
    res.json(stripConfigSecrets(cfg, { stripIntegrations: !canSeeKeys }));
  });

  app.put("/api/config", requireAdminIfConfigured, (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Invalid configuration patch object" });
    }
    const scope = getReqScope(req);
    const { config: ownerCfg, envSettings: ownerEnv } = getContext();
    const locked = hasAuthLock(ownerCfg, ownerEnv);
    const patch = { ...req.body };
    if (scope.isTenant || (locked && req.auth?.role !== "admin")) {
      delete patch.auth;
      if (!req.auth?.canViewIntegrations) {
        delete patch.integrations;
        delete patch.alerts;
      }
    }
    const updated = saveConfig(patch, scope.configPath, scope.audioDir);
    const canSeeKeys = canReqSeeIntegrations(req);
    res.json(stripConfigSecrets(updated, { stripIntegrations: !canSeeKeys }));
  });

  app.post("/api/alerts/test", requireOwnerAdmin, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { config } = scope.getContext();
    const alertsOverride =
      req.body?.alerts && typeof req.body.alerts === "object" ? req.body.alerts : null;
    const sampleOrder = {
      id: "ord_test_alert",
      name: "Karim Test",
      phone: "0550123456",
      wilaya: "16 - Alger (الجزائر)",
      commune: "Hydra",
      deliveryType: "desk",
      paymentMethod: "cod",
      productName: getDefaultProduct(config)?.name || "AY-MA Pro",
      qty: 1,
      totalPrice: Number(getDefaultProduct(config)?.price || 9900) + 500,
      currency: config.pricing?.currencyLabel || "DA",
      channel: "test",
    };
    const result = await notifyNewOrder({
      order: sampleOrder,
      config,
      fetchFn,
      alertsOverride,
      label: "Test Order Alert",
    });
    if (!result.sent) {
      return res.status(400).json({
        ok: false,
        error: "Enter a Telegram Bot Token + Chat ID or a Webhook URL first.",
      });
    }
    res.json(result);
  }));

  app.get("/api/config/export", requireIntegrationsAccess, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    const includeSecrets = req.query.includeSecrets === "true";
    res.setHeader("Content-Disposition", 'attachment; filename="ay-ma-config.json"');
    res.json(stripConfigSecrets(cfg, { stripIntegrations: !includeSecrets }));
  });

  app.post("/api/config/import", requireIntegrationsAccess, (req, res) => {
    const scope = getReqScope(req);
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Invalid configuration JSON" });
    }
    const cleanImport = { ...body };
    if (scope.isTenant || req.auth?.role !== "admin") {
      delete cleanImport.auth;
    }
    const updated = saveConfig(cleanImport, scope.configPath, scope.audioDir);
    scope.store.addLog({
      action: "config_imported",
      reason: "Configuration imported from JSON backup",
    });
    res.json({ ok: true, config: stripConfigSecrets(updated, { stripIntegrations: false }) });
  });

  app.post("/api/config/reset", requireIntegrationsAccess, (req, res) => {
    const scope = getReqScope(req);
    const defaults = scope.isTenant
      ? createBlankTenantConfig(req.auth?.user || { username: scope.username })
      : cloneDefaultConfig();
    fs.mkdirSync(path.dirname(scope.configPath), { recursive: true });
    fs.writeFileSync(scope.configPath, JSON.stringify(defaults, null, 2) + "\n", "utf8");
    queueStateSave(scope.configPath, defaults);
    const fresh = loadConfig(scope.configPath, scope.audioDir);
    scope.store.addLog({
      action: "config_reset",
      reason: "Configuration reset to clean defaults",
    });
    res.json({ ok: true, config: stripConfigSecrets(fresh, { stripIntegrations: false }) });
  });

  // Admin API: Toggle Agent On/Off
  app.post("/api/toggle", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const current = loadConfig(scope.configPath, scope.audioDir);
    const nextEnabled =
      typeof req.body?.enabled === "boolean"
        ? req.body.enabled
        : current.enabled === false;
    const updated = saveConfig({ enabled: nextEnabled }, scope.configPath, scope.audioDir);
    scope.store.addLog({
      action: nextEnabled ? "agent_started" : "agent_stopped",
      reason: nextEnabled
        ? `${updated.brand.agentName} started from dashboard`
        : `${updated.brand.agentName} stopped/paused from dashboard`,
    });
    const canSeeKeys = canReqSeeIntegrations(req);
    res.json({
      ok: true,
      enabled: updated.enabled,
      config: stripConfigSecrets(updated, { stripIntegrations: !canSeeKeys }),
    });
  });

  // Courier API Presets & Live Test
  app.get("/api/courier/presets", requireIntegrationsAccess, (_req, res) => {
    res.json({ presets: Object.values(COURIER_PRESETS) });
  });

  app.post("/api/integrations/courier/test", requireIntegrationsAccess, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { config } = scope.getContext();
    const overrideCourier =
      req.body?.courierApi && typeof req.body.courierApi === "object"
        ? { ...(config.integrations?.courierApi || {}), ...req.body.courierApi }
        : config.integrations?.courierApi;
    const tempCfg = {
      ...config,
      integrations: { ...config.integrations, courierApi: overrideCourier },
    };
    const envSettings = getEnvSettings(scope.env, tempCfg);
    const startedAt = Date.now();
    const result = await testCourierConnection({
      config: tempCfg,
      envSettings,
      fetchFn,
    });
    res.json({ target: "courier", latencyMs: Date.now() - startedAt, ...result });
  }));

  // Admin API: Test Integrations Live (Facebook, Instagram, Gemini, OpenAI, Courier)
  app.post("/api/integrations/test", requireIntegrationsAccess, asyncHandler(async (req, res) => {
    const target = String(req.body?.target || "").toLowerCase();
    const scope = getReqScope(req);
    const { config } = scope.getContext();
    const overrideInteg =
      req.body?.integrations && typeof req.body.integrations === "object"
        ? { ...config.integrations, ...req.body.integrations }
        : config.integrations;
    const envSettings = getEnvSettings(scope.env, { ...config, integrations: overrideInteg });

    const startedAt = Date.now();
    if (target === "courier") {
      const result = await testCourierConnection({
        config: { ...config, integrations: overrideInteg },
        envSettings,
        fetchFn,
      });
      return res.json({
        target: "courier",
        latencyMs: Date.now() - startedAt,
        ...result,
      });
    }

    if (target === "facebook") {
      const result = await resolveFacebookPageContext({ envSettings, fetchFn });
      return res.json({
        target: "facebook",
        latencyMs: Date.now() - startedAt,
        ...result,
        pageToken: undefined,
      });
    }

    if (target === "instagram") {
      const result = await testInstagramConnection({ envSettings, fetchFn });
      return res.json({
        target: "instagram",
        latencyMs: Date.now() - startedAt,
        ...result,
      });
    }

    if (target === "gemini") {
      if (!envSettings.geminiApiKey) {
        return res.json({ ok: false, target: "gemini", error: "Gemini API key is empty" });
      }
      const configuredModel = String(envSettings.geminiModel || "").trim();
      const preferredModel =
        !configuredModel || /^gemini-(1\.|2\.)/i.test(configuredModel)
          ? "gemini-3.5-flash-lite"
          : configuredModel;
      const candidates = [
        preferredModel,
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-4-hydrogen",
      ].filter((m, i, a) => m && a.indexOf(m) === i);

      let lastErrMsg = "Gemini test failed";
      let lastModel = candidates[0];
      try {
        for (const model of candidates) {
          lastModel = model;
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;
          const response = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: 'Reply with {"ok":true}' }] }],
              generationConfig: { temperature: 0, responseMimeType: "application/json" },
            }),
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok) {
            return res.json({
              ok: true,
              target: "gemini",
              model,
              latencyMs: Date.now() - startedAt,
              message: `Connected to ${model}`,
            });
          }
          lastErrMsg = data?.error?.message || `HTTP ${response.status}`;
          const retryable =
            response.status === 404 ||
            response.status === 410 ||
            ((response.status === 400 || response.status === 403) &&
              /(no longer available|not found|not supported|deprecated|retired|shut down)/i.test(
                lastErrMsg
              ));
          if (!retryable) break;
        }
        return res.json({
          ok: false,
          target: "gemini",
          model: lastModel,
          latencyMs: Date.now() - startedAt,
          error: lastErrMsg,
        });
      } catch (err) {
        return res.json({
          ok: false,
          target: "gemini",
          latencyMs: Date.now() - startedAt,
          error: err.message,
        });
      }
    }

    if (target === "openai") {
      if (!envSettings.openaiApiKey) {
        return res.json({ ok: false, target: "openai", error: "OpenAI API key is empty" });
      }
      try {
        const model = envSettings.openaiModel || "gpt-4o-mini";
        const response = await fetchFn("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${envSettings.openaiApiKey}`,
          },
          body: JSON.stringify({
            model,
            max_tokens: 16,
            messages: [{ role: "user", content: "Say OK" }],
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          return res.json({
            ok: false,
            target: "openai",
            model,
            latencyMs: Date.now() - startedAt,
            error: data?.error?.message || `HTTP ${response.status}`,
          });
        }
        return res.json({
          ok: true,
          target: "openai",
          model,
          latencyMs: Date.now() - startedAt,
          message: `Connected to ${model}`,
        });
      } catch (err) {
        return res.json({
          ok: false,
          target: "openai",
          latencyMs: Date.now() - startedAt,
          error: err.message,
        });
      }
    }

    if (target === "azure") {
      if (!envSettings.azureSpeechKey || !envSettings.azureSpeechRegion) {
        return res.json({
          ok: false,
          target: "azure",
          error: "Azure Speech Key and Region are required",
        });
      }
      try {
        const resVoices = await fetchFn(
          `https://${encodeURIComponent(
            envSettings.azureSpeechRegion
          )}.tts.speech.microsoft.com/cognitiveservices/voices/list`,
          {
            method: "GET",
            headers: { "Ocp-Apim-Subscription-Key": envSettings.azureSpeechKey },
          }
        );
        if (!resVoices.ok) {
          const errText = await resVoices.text().catch(() => "");
          return res.json({
            ok: false,
            target: "azure",
            latencyMs: Date.now() - startedAt,
            error: `HTTP ${resVoices.status}: ${errText || "Unauthorized"}`,
          });
        }
        const voices = await resVoices.json().catch(() => []);
        const dzVoices = Array.isArray(voices)
          ? voices.filter((v) => String(v.Locale || "").toLowerCase() === "ar-dz").length
          : 0;
        return res.json({
          ok: true,
          target: "azure",
          latencyMs: Date.now() - startedAt,
          message: `Connected (${envSettings.azureSpeechRegion}, ${dzVoices} Algerian ar-DZ voices ready)`,
        });
      } catch (err) {
        return res.json({
          ok: false,
          target: "azure",
          latencyMs: Date.now() - startedAt,
          error: err.message,
        });
      }
    }

    if (target === "elevenlabs") {
      if (!envSettings.elevenLabsApiKey) {
        return res.json({
          ok: false,
          target: "elevenlabs",
          error: "ElevenLabs API key is empty",
        });
      }
      try {
        const elRes = await fetchFn("https://api.elevenlabs.io/v1/user", {
          method: "GET",
          headers: { "xi-api-key": envSettings.elevenLabsApiKey },
        });
        const data = await elRes.json().catch(() => ({}));
        if (!elRes.ok) {
          return res.json({
            ok: false,
            target: "elevenlabs",
            latencyMs: Date.now() - startedAt,
            error: data?.detail?.message || `HTTP ${elRes.status}`,
          });
        }
        return res.json({
          ok: true,
          target: "elevenlabs",
          latencyMs: Date.now() - startedAt,
          message: `Connected (${data?.subscription?.tier || "active"})`,
        });
      } catch (err) {
        return res.json({
          ok: false,
          target: "elevenlabs",
          latencyMs: Date.now() - startedAt,
          error: err.message,
        });
      }
    }

    return res.status(400).json({ error: "Unknown integration target" });
  }));

  // Admin API: Fetch live available Gemini models for user's API key
  app.post("/api/integrations/gemini/models", requireIntegrationsAccess, asyncHandler(async (req, res) => {
    const { envSettings } = getReqScope(req).getContext();
    const apiKey = String(req.body?.geminiApiKey || envSettings.geminiApiKey || "").trim();
    if (!apiKey) {
      return res.status(400).json({ ok: false, error: "Enter your Gemini API Key first" });
    }

    try {
      const response = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(
          apiKey
        )}`,
        { method: "GET", signal: AbortSignal.timeout(8000) }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(response.status).json({
          ok: false,
          error: data?.error?.message || `Gemini HTTP ${response.status}`,
        });
      }

      const rawList = Array.isArray(data.models) ? data.models : [];
      const scoreModel = (id) => {
        if (/^gemini-3\.5-flash-lite/i.test(id)) return 100;
        if (/^gemini-3\.8-flash-tts/i.test(id)) return 99;
        if (/^gemini-3\.8-flash-lite-tts/i.test(id)) return 98;
        if (/^gemini-4-/i.test(id)) return 95;
        if (/^gemini-3\.8-/i.test(id)) return 92;
        if (/^gemini-3\.6-/i.test(id)) return 90;
        if (/^gemini-3\.5-/i.test(id)) return 88;
        if (/^gemini-3/i.test(id)) return 80;
        if (/^gemini-2\.5/i.test(id)) return 40;
        if (/^gemini-2\.0/i.test(id)) return 20;
        return 50;
      };

      const usable = rawList
        .filter((m) => {
          const methods = Array.isArray(m.supportedGenerationMethods)
            ? m.supportedGenerationMethods
            : [];
          const id = String(m.name || "").replace(/^models\//, "");
          if (!methods.includes("generateContent")) return false;
          if (/(embedding|imagen|veo|lyria|aqa|bisheng)/i.test(id)) return false;
          return /^gemini-/i.test(id);
        })
        .map((m) => {
          const id = String(m.name || "").replace(/^models\//, "");
          return {
            id,
            displayName: m.displayName || id,
            description: m.description || "",
            isTts: /tts/i.test(id),
          };
        })
        .sort((a, b) => scoreModel(b.id) - scoreModel(a.id) || a.id.localeCompare(b.id));

      const textModels = usable.filter((m) => !m.isTts);
      const ttsModels = usable.filter((m) => m.isTts);

      return res.json({
        ok: true,
        textModels,
        ttsModels,
        total: usable.length,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }));

  // Admin API: Voice Generator Catalog & Preview Synthesis
  app.get("/api/voice/catalog", requireAdminIfConfigured, (req, res) => {
    const { envSettings } = getReqScope(req).getContext();
    res.json({
      providers: resolveAvailableTtsProviders(envSettings),
      catalog: VOICE_CATALOG,
    });
  });

  app.post("/api/voice/generate", requireAdminIfConfigured, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { config, envSettings } = scope.getContext();
    const body = req.body || {};
    const samplePriceNum = Number(body.samplePrice);
    const product =
      (body.productId && (config.products || []).find((p) => p.id === body.productId)) ||
      (body.samplePrice !== undefined && Number.isFinite(samplePriceNum) && samplePriceNum >= 0
        ? { ...getDefaultProduct(config), price: samplePriceNum }
        : getDefaultProduct(config));

    try {
      const result = await generateVoiceAudio({
        config,
        envSettings,
        product,
        customText: typeof body.text === "string" ? body.text : "",
        overrides: {
          provider: body.provider,
          voiceId: body.voiceId,
          customVoiceId: body.customVoiceId,
          gender: body.gender,
          darijaTone: body.darijaTone,
          speakingRate: body.speakingRate,
          useAiDarijaRewrite: body.useAiDarijaRewrite,
          forceRegenerate: body.forceRegenerate === true,
        },
        audioDir: scope.audioDir,
        fetchFn,
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }));

  // Admin API: Voice Library (List, Upload, Delete)
  app.get("/api/voice", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const { config, envSettings } = scope.getContext();
    res.json({
      files: listAudioFiles(scope.audioDir),
      activeFile: config.messaging.voiceFile,
      voiceUrl: config.messaging.voiceUrl,
      voice: resolveVoiceSource(config, envSettings, scope.audioDir),
    });
  });

  app.post(
    "/api/voice",
    requireAdminIfConfigured,
    (req, res, next) => {
      upload.single("voice")(req, res, (err) => {
        if (err) {
          return res.status(400).json({ error: err.message });
        }
        next();
      });
    },
    (req, res) => {
      if (!req.file) {
        return res.status(400).json({ error: "No audio file uploaded (field name: voice)" });
      }
      queueMediaSave(req.file.path, req.file.mimetype);
      const scope = getReqScope(req);
      const setActive = req.query.setActive !== "false";
      const updated = setActive
        ? saveConfig(
            { messaging: { voiceFile: req.file.filename, voiceUrl: "" } },
            scope.configPath,
            scope.audioDir
          )
        : loadConfig(scope.configPath, scope.audioDir);
      const envSettings = getEnvSettings(scope.env, updated);
      envSettings.mediaBasePath = scope.mediaBasePath;
      const voice = resolveVoiceSource(updated, envSettings, scope.audioDir);
      scope.store.addLog({
        action: "voice_uploaded",
        filename: req.file.filename,
      });
      const canSeeKeys = canReqSeeIntegrations(req);
      return res.json({
        ok: true,
        filename: req.file.filename,
        availableAudioFiles: listAudioFiles(scope.audioDir),
        voice,
        config: stripConfigSecrets(updated, { stripIntegrations: !canSeeKeys }),
      });
    }
  );

  app.delete("/api/voice/:filename", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const safeName = path.basename(req.params.filename || "");
    const deleted = deleteAudioFile(safeName, scope.audioDir);
    if (!deleted) {
      return res.status(404).json({ error: "Audio file not found" });
    }
    const current = loadConfig(scope.configPath, scope.audioDir);
    if (current.messaging.voiceFile === safeName) {
      saveConfig({ messaging: { voiceFile: "" } }, scope.configPath, scope.audioDir);
    }
    res.json({ ok: true, availableAudioFiles: listAudioFiles(scope.audioDir) });
  });

  // Admin API: Dynamic Products Catalog
  app.get("/api/products", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    res.json({ products: cfg.products, pricing: cfg.pricing });
  });

  app.post("/api/products", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    const body = req.body || {};
    const id = `prod_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
    const newProd = {
      id,
      name: String(body.name || "").trim() || "New Product",
      price: Number(body.price ?? cfg.pricing.defaultPrice ?? 0),
      variants: String(body.variants || "").trim(),
      description: String(body.description || "").trim(),
      keywords: body.keywords || [],
      priceReplyText: String(body.priceReplyText || ""),
      voiceFile: String(body.voiceFile || ""),
      voiceUrl: String(body.voiceUrl || "").trim(),
      imageUrl: String(body.imageUrl || "").trim(),
      active: body.active !== false,
      isDefault: Boolean(body.isDefault),
    };
    const nextProducts = cfg.products.map((p) =>
      newProd.isDefault ? { ...p, isDefault: false } : p
    );
    nextProducts.push(newProd);
    const updated = saveConfig({ products: nextProducts }, scope.configPath, scope.audioDir);
    res.json({ ok: true, product: updated.products.find((p) => p.id === id), products: updated.products });
  });

  app.put("/api/products/:id", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    const targetId = req.params.id;
    const idx = cfg.products.findIndex((p) => p.id === targetId);
    if (idx === -1) {
      return res.status(404).json({ error: "Product not found" });
    }
    const body = req.body || {};
    const makeDefault = body.isDefault === true;
    const nextProducts = cfg.products.map((p, i) => {
      if (i === idx) {
        return { ...p, ...body, id: targetId };
      }
      return makeDefault ? { ...p, isDefault: false } : p;
    });
    const updated = saveConfig({ products: nextProducts }, scope.configPath, scope.audioDir);
    res.json({
      ok: true,
      product: updated.products.find((p) => p.id === targetId),
      products: updated.products,
    });
  });

  app.delete("/api/products/:id", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const cfg = loadConfig(scope.configPath, scope.audioDir);
    const nextProducts = cfg.products.filter((p) => p.id !== req.params.id);
    if (nextProducts.length === cfg.products.length) {
      return res.status(404).json({ error: "Product not found" });
    }
    const updated = saveConfig({ products: nextProducts }, scope.configPath, scope.audioDir);
    res.json({ ok: true, products: updated.products });
  });

  // Admin API: Delivery Tariffs & Dynamic Zones
  app.get("/api/tariffs", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const config = loadConfig(scope.configPath, scope.audioDir);
    const zones = getEffectiveZones(config);
    res.json({
      delivery: config.delivery,
      askPrompts: {
        male: formatAskWilayaPrompt("male", config),
        female: formatAskWilayaPrompt("female", config),
        neutral: formatAskWilayaPrompt("unknown", config),
      },
      unavailableMessage: config.delivery.unavailableMessage,
      tariffs: zones.map((w) => {
        const base = getBaseWilayaByCode(w.code);
        return {
          code: w.code,
          nameFr: w.nameFr,
          nameAr: w.nameAr,
          deskPrice: w.deskPrice,
          homePrice: w.homePrice,
          available: w.available !== false,
          aliases: w.aliases || [],
          isCustom: Boolean(w.isCustom),
          defaultDeskPrice: base ? base.deskPrice : w.deskPrice,
          defaultHomePrice: base ? base.homePrice : w.homePrice,
          isOverridden: Boolean(w.isOverridden),
          replyText: formatWilayaReply(w, config),
        };
      }),
    });
  });

  app.put("/api/tariffs", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const body = req.body || {};
    const codeNum = Number(body.code);
    const config = loadConfig(scope.configPath, scope.audioDir);
    const existingZone = getWilayaByCode(codeNum, config);
    if (!existingZone) {
      return res.status(400).json({ error: "Unknown delivery zone code." });
    }

    const nextOverrides = { ...(config.delivery.overrides || {}) };
    const key = String(existingZone.code);

    if (body.reset === true) {
      delete nextOverrides[key];
    } else {
      const homePrice = Number(body.homePrice);
      if (!Number.isFinite(homePrice) || homePrice < 0) {
        return res.status(400).json({ error: "Home delivery price must be non-negative." });
      }
      let deskPrice = null;
      if (
        body.deskPrice !== null &&
        body.deskPrice !== undefined &&
        String(body.deskPrice).trim() !== ""
      ) {
        const parsedDesk = Number(body.deskPrice);
        if (!Number.isFinite(parsedDesk) || parsedDesk < 0) {
          return res.status(400).json({ error: "Desk delivery price must be non-negative or blank." });
        }
        deskPrice = Math.round(parsedDesk);
      }
      nextOverrides[key] = {
        homePrice: Math.round(homePrice),
        deskPrice,
        available: body.available !== false,
      };
    }

    const updatedConfig = saveConfig(
      { delivery: { overrides: nextOverrides } },
      scope.configPath,
      scope.audioDir
    );
    const updatedZone = getWilayaByCode(existingZone.code, updatedConfig);
    const base = getBaseWilayaByCode(existingZone.code);
    res.json({
      ok: true,
      tariff: {
        code: updatedZone.code,
        nameFr: updatedZone.nameFr,
        nameAr: updatedZone.nameAr,
        deskPrice: updatedZone.deskPrice,
        homePrice: updatedZone.homePrice,
        available: updatedZone.available !== false,
        isCustom: Boolean(updatedZone.isCustom),
        defaultDeskPrice: base ? base.deskPrice : updatedZone.deskPrice,
        defaultHomePrice: base ? base.homePrice : updatedZone.homePrice,
        isOverridden: Boolean(updatedZone.isOverridden),
        replyText: formatWilayaReply(updatedZone, updatedConfig),
      },
    });
  });

  app.post("/api/tariffs/bulk", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const body = req.body || {};
    const config = loadConfig(scope.configPath, scope.audioDir);
    const zones = getEffectiveZones(config);

    if (body.action === "reset_all") {
      saveConfig({ delivery: { overrides: {} } }, scope.configPath, scope.audioDir);
      return res.json({ ok: true, message: "All zone tariffs reset to defaults" });
    }

    const deltaHome = Number(body.deltaHome || 0);
    const deltaDesk = Number(body.deltaDesk || 0);
    const flatHome =
      body.flatHome !== undefined && body.flatHome !== "" && body.flatHome !== null
        ? Number(body.flatHome)
        : null;
    const flatDesk =
      body.flatDesk !== undefined && body.flatDesk !== "" && body.flatDesk !== null
        ? Number(body.flatDesk)
        : null;

    const nextOverrides = { ...(config.delivery.overrides || {}) };
    for (const z of zones) {
      const nextHome =
        flatHome !== null && Number.isFinite(flatHome)
          ? Math.max(0, Math.round(flatHome))
          : Math.max(0, Math.round(z.homePrice + (Number.isFinite(deltaHome) ? deltaHome : 0)));
      const nextDesk =
        z.deskPrice === null && flatDesk === null
          ? null
          : flatDesk !== null && Number.isFinite(flatDesk)
          ? Math.max(0, Math.round(flatDesk))
          : Math.max(
              0,
              Math.round((z.deskPrice ?? 0) + (Number.isFinite(deltaDesk) ? deltaDesk : 0))
            );
      nextOverrides[String(z.code)] = {
        homePrice: nextHome,
        deskPrice: nextDesk,
        available: z.available !== false,
      };
    }

    saveConfig({ delivery: { overrides: nextOverrides } }, scope.configPath, scope.audioDir);
    res.json({ ok: true, count: zones.length });
  });

  app.post("/api/tariffs/zones", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const body = req.body || {};
    const config = loadConfig(scope.configPath, scope.audioDir);
    const existing = getEffectiveZones(config);
    const maxCode = existing.reduce((m, z) => Math.max(m, z.code), 58);
    const hasExplicitCode =
      body.code !== undefined && body.code !== null && String(body.code).trim() !== "";
    const parsedCode = Number(body.code);
    if (hasExplicitCode && (!Number.isInteger(parsedCode) || parsedCode < 1)) {
      return res.status(400).json({ error: "Zone code must be a positive integer." });
    }
    const homePrice = Number(body.homePrice ?? 500);
    if (!Number.isFinite(homePrice) || homePrice < 0) {
      return res.status(400).json({ error: "Home price must be non-negative." });
    }
    const code = hasExplicitCode ? parsedCode : maxCode + 1;
    const customZones = [...(config.delivery.customZones || [])].filter(
      (z) => Number(z.code) !== code
    );
    customZones.push({
      code,
      nameFr: body.nameFr || body.nameAr || `Zone ${code}`,
      nameAr: body.nameAr || body.nameFr || `منطقة ${code}`,
      homePrice,
      deskPrice:
        body.deskPrice !== null && body.deskPrice !== undefined && body.deskPrice !== ""
          ? Number(body.deskPrice)
          : null,
      available: body.available !== false,
      aliases: body.aliases || [],
    });
    saveConfig({ delivery: { customZones } }, scope.configPath, scope.audioDir);
    res.json({ ok: true, code });
  });

  app.delete("/api/tariffs/zones/:code", requireAdminIfConfigured, (req, res) => {
    const scope = getReqScope(req);
    const code = Number(req.params.code);
    const config = loadConfig(scope.configPath, scope.audioDir);
    const nextCustom = (config.delivery.customZones || []).filter(
      (z) => Number(z.code) !== code
    );
    const nextOverrides = { ...(config.delivery.overrides || {}) };
    delete nextOverrides[String(code)];
    saveConfig(
      { delivery: { customZones: nextCustom, overrides: nextOverrides } },
      scope.configPath,
      scope.audioDir
    );
    res.json({ ok: true });
  });

  // Owner Admin API: Activity Logs
  app.get("/api/logs", requireOwnerAdmin, (req, res) => {
    const requestedTenantId = String(req.query?.tenantId || "").trim();
    if (requestedTenantId) {
      const targetUser = userStore.findById(requestedTenantId);
      if (!targetUser || targetUser.role !== "customer") {
        return res.status(404).json({ error: "Client tenant not found" });
      }
      return res.json({ logs: getTenantScope(targetUser).store.getLogs() });
    }
    return res.json({ logs: getReqScope(req).store.getLogs() });
  });

  app.delete("/api/logs", requireOwnerAdmin, (req, res) => {
    getReqScope(req).store.clearLogs();
    res.json({ ok: true });
  });

  // Owner Admin API: Customer Orders & Live Courier Tracking
  app.get("/api/orders", requireOwnerAdmin, (req, res) => {
    res.json({ orders: getReqScope(req).store.getOrders() });
  });

  app.post("/api/orders", requireOwnerAdmin, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const body = req.body || {};
    const { config, envSettings } = scope.getContext();
    const products = Array.isArray(config.products) ? config.products : [];
    const matchedProd =
      products.find((p) => p.id && p.id === body.productId) ||
      products.find(
        (p) =>
          p.name &&
          body.productName &&
          p.name.toLowerCase() === String(body.productName).trim().toLowerCase()
      ) ||
      getDefaultProduct(config);

    const trackingNumber = String(body.trackingNumber || "").trim();
    const created = scope.store.addOrder({
      channel: String(body.channel || "dashboard"),
      senderId: String(body.senderId || "simulator"),
      name: String(body.name || "").trim(),
      phone: String(body.phone || "").trim(),
      wilaya: String(body.wilaya || "").trim(),
      location: String(body.location || "").trim(),
      productId: matchedProd?.id || "",
      productName: String(body.productName || matchedProd?.name || "Order Item").trim(),
      variant: String(body.variant || matchedProd?.variants || "Standard").trim(),
      qty: Number(body.qty) > 0 ? Number(body.qty) : 1,
      price:
        body.price !== undefined && body.price !== "" && Number.isFinite(Number(body.price))
          ? Number(body.price)
          : matchedProd?.price ?? config.pricing?.defaultPrice ?? 0,
      imageUrl: String(body.imageUrl || matchedProd?.imageUrl || "").trim(),
      trackingNumber,
      etaText: String(body.etaText || "").trim(),
      status: String(body.status || (trackingNumber ? "confirmed" : "new")).trim(),
      rawText: String(
        body.rawText ||
          [body.name, body.phone, body.wilaya, trackingNumber].filter(Boolean).join(" | ")
      ),
    });

    let order = created;
    let courierResult = null;
    if (trackingNumber && body.autoFetch !== false) {
      courierResult = await fetchCourierTracking({
        trackingNumber,
        order,
        config,
        envSettings,
        fetchFn,
      });
      if (courierResult.ok) {
        order =
          scope.store.updateOrder(order.id, {
            status: courierResult.statusKey,
            etaText: courierResult.etaText || order.etaText,
            courierTracking: courierResult,
          }) || order;
      }
    }

    const trackingCard = buildTrackingCard({
      order,
      courierResult,
      trackingNumber: order.trackingNumber,
      config,
    });

    res.status(201).json({
      ok: true,
      order,
      tracking: trackingCard,
      message: formatTrackingReplyMessage(trackingCard, config),
      courierResult,
    });
  }));

  app.patch("/api/orders/:id", requireOwnerAdmin, (req, res) => {
    const scope = getReqScope(req);
    const body = req.body || {};
    const patch = {};
    const fields = [
      "status",
      "trackingNumber",
      "name",
      "phone",
      "wilaya",
      "location",
      "productId",
      "productName",
      "variant",
      "qty",
      "price",
      "imageUrl",
      "etaText",
    ];
    for (const k of fields) {
      if (body[k] !== undefined) patch[k] = body[k];
    }
    const updated =
      Object.keys(patch).length === 1 && patch.status !== undefined
        ? scope.store.updateOrderStatus(req.params.id, patch.status)
        : scope.store.updateOrder(req.params.id, patch);
    if (!updated) {
      return res.status(400).json({ error: "Invalid order ID or status" });
    }
    res.json({ ok: true, order: updated });
  });

  app.post("/api/orders/:id/track", requireOwnerAdmin, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { config, envSettings } = scope.getContext();
    const existing = scope.store.getOrders().find((o) => o.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: "Order not found" });
    }
    const trackingNumber = String(
      req.body?.trackingNumber ?? existing.trackingNumber ?? ""
    ).trim();
    const targetOrder =
      trackingNumber && trackingNumber !== existing.trackingNumber
        ? scope.store.updateOrder(existing.id, { trackingNumber })
        : existing;

    const courierResult = await fetchCourierTracking({
      trackingNumber: targetOrder.trackingNumber,
      order: targetOrder,
      config,
      envSettings,
      fetchFn,
    });

    const syncedStatus = courierResult.ok ? courierResult.statusKey : targetOrder.status;
    const updatedOrder =
      scope.store.updateOrder(targetOrder.id, {
        status: syncedStatus,
        etaText: courierResult.etaText || targetOrder.etaText || "",
        courierTracking: courierResult,
      }) || targetOrder;

    const trackingCard = buildTrackingCard({
      order: updatedOrder,
      courierResult,
      trackingNumber: updatedOrder.trackingNumber,
      config,
    });
    const message = formatTrackingReplyMessage(trackingCard, config);

    let notified = false;
    let notifyResult = null;
    const shouldNotify =
      Boolean(req.body?.notifyCustomer) &&
      updatedOrder.senderId &&
      updatedOrder.senderId !== "simulator" &&
      (updatedOrder.channel === "facebook" || updatedOrder.channel === "instagram");
    if (shouldNotify) {
      notifyResult = await sendTextMessage({
        channel: updatedOrder.channel,
        recipientId: updatedOrder.senderId,
        text: message,
        envSettings,
        fetchFn,
      });
      notified = Boolean(notifyResult?.ok);
      if (notified) {
        scope.store.addConversationTurn(
          updatedOrder.channel,
          updatedOrder.senderId,
          config.brand.agentName || "AY-MA",
          message
        );
      }
    }

    scope.store.addLog({
      channel: updatedOrder.channel || "dashboard",
      senderId: updatedOrder.senderId || updatedOrder.id,
      action: "order_tracked",
      trackingNumber: trackingCard.trackingNumber,
      reason: `Tracked ${trackingCard.trackingNumber}: ${trackingCard.statusTitle} (${courierResult.source})`,
    });

    res.json({
      ok: true,
      order: updatedOrder,
      tracking: trackingCard,
      message,
      courierResult,
      notified,
      notifyResult,
    });
  }));

  app.get("/api/tracking/:trackingNumber", requireOwnerAdmin, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { config, envSettings } = scope.getContext();
    const trackingNumber = String(req.params.trackingNumber || "").trim();
    if (!trackingNumber) {
      return res.status(400).json({ error: "Tracking number is required" });
    }
    const order = scope.store.findOrderForTracking({ trackingNumber });
    const courierResult = await fetchCourierTracking({
      trackingNumber,
      order,
      config,
      envSettings,
      fetchFn,
    });
    let updatedOrder = order;
    if (order && courierResult.ok) {
      updatedOrder =
        scope.store.updateOrder(order.id, {
          status: courierResult.statusKey,
          etaText: courierResult.etaText || order.etaText || "",
          courierTracking: courierResult,
        }) || order;
    }
    const trackingCard = buildTrackingCard({
      order: updatedOrder,
      courierResult,
      trackingNumber,
      config,
    });
    res.json({
      ok: true,
      order: updatedOrder,
      tracking: trackingCard,
      message: formatTrackingReplyMessage(trackingCard, config),
      courierResult,
    });
  }));

  app.delete("/api/orders/:id", requireOwnerAdmin, (req, res) => {
    const ok = getReqScope(req).store.deleteOrder(req.params.id);
    if (!ok) return res.status(404).json({ error: "Order not found" });
    res.json({ ok: true });
  });

  app.get("/api/orders/export.csv", requireOwnerAdmin, (req, res) => {
    const orders = getReqScope(req).store.getOrders();
    const header = [
      "ID",
      "Timestamp",
      "Channel",
      "Status",
      "TrackingNumber",
      "Name",
      "Phone",
      "Wilaya",
      "Commune",
      "DeliveryType",
      "PaymentMethod",
      "Location",
      "Product",
      "TotalPrice",
      "RawText",
    ];
    const rows = orders.map((o) =>
      [
        o.id,
        o.timestamp,
        o.channel,
        o.status || "new",
        o.trackingNumber || "",
        o.name || "",
        o.phone || "",
        o.wilaya || "",
        o.commune || "",
        o.deliveryType || "",
        o.paymentMethod || "",
        o.location || "",
        o.productName || "",
        o.totalPrice || o.price || "",
        o.rawText || "",
      ]
        .map(csvCell)
        .join(",")
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="ay-ma-orders.csv"');
    res.send("\uFEFF" + [header.join(","), ...rows].join("\n"));
  });

  // Comment Scanning
  const lastScanErrors = new Map();
  const scanRecentComments = async ({ scope = ownerScope, maxAgeMinutes = 15, logErrors = true } = {}) => {
    const { config, envSettings } = scope.getContext();
    if (config.enabled === false || config.messaging.replyToComments === false) {
      return { ok: true, skipped: true, scanned: 0, outcomes: [] };
    }
    const voiceSource = resolveVoiceSource(config, envSettings, scope.audioDir);

    const outcomes = [];
    let scanned = 0;
    const errors = [];
    const scopeKey = scope.tenantId || "owner";

    if (config.channels?.facebook && envSettings.pageAccessToken) {
      const fbRes = await fetchRecentUnansweredComments({
        channel: "facebook",
        maxAgeMinutes,
        envSettings,
        fetchFn,
      });
      if (!fbRes.ok) {
        errors.push(`facebook: ${fbRes.error}`);
        if (logErrors || fbRes.error !== lastScanErrors.get(scopeKey)) {
          lastScanErrors.set(scopeKey, fbRes.error || "");
          scope.store.addLog({
            channel: "facebook",
            action: "comment_scan_error",
            reason: fbRes.error,
          });
        }
      } else {
        lastScanErrors.delete(scopeKey);
        scanned += fbRes.comments.length;
        for (const commentEvent of fbRes.comments) {
          if (
            scope.store.isBotSentCommentId(commentEvent.commentId) ||
            scope.store.hasSeenMessage(`comment:${commentEvent.commentId}`)
          ) {
            continue;
          }
          const result = await handleSingleCommentEvent({
            event: commentEvent,
            config,
            envSettings,
            voiceSource,
            audioDir: scope.audioDir,
            store: scope.store,
            fetchFn,
          });
          outcomes.push(result);
        }
      }
    }

    return { ok: errors.length === 0, errors, scanned, outcomes };
  };

  app.get("/api/comments/diagnostics", requireAdminIfConfigured, asyncHandler(async (req, res) => {
    const { envSettings } = getReqScope(req).getContext();
    const fb = await getFacebookPageSubscriptions({ envSettings, fetchFn });
    res.json({ facebook: fb });
  }));

  app.post("/api/comments/subscribe", requireAdminIfConfigured, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { envSettings } = scope.getContext();
    const result = await subscribeFacebookPageWebhook({ envSettings, fetchFn });
    scope.store.addLog({
      channel: "facebook",
      action: result.feedSubscribed
        ? "subscribed_page_feed"
        : "subscribe_page_feed_failed",
      reason: result.feedSubscribed
        ? `Page ${result.pageName || result.pageId} subscribed to: ${result.subscribedFields.join(", ")}`
        : result.error || "Could not subscribe feed webhook",
    });
    res.json(result);
  }));

  app.post("/api/comments/scan", requireAdminIfConfigured, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const maxAgeMinutes = Number(req.body?.maxAgeMinutes ?? 60);
    const result = await scanRecentComments({
      scope,
      maxAgeMinutes: Number.isFinite(maxAgeMinutes) ? maxAgeMinutes : 60,
      logErrors: true,
    });
    res.json(result);
  }));

  // Live Chat Simulator
  app.post("/api/simulate/reset", requireDemoOrAuth, (req, res) => {
    const scope = getReqScope(req);
    const channel = req.body?.channel;
    if (channel) {
      scope.store.clearConversation(channel, "simulator");
    } else {
      scope.store.clearConversation("instagram", "simulator");
      scope.store.clearConversation("facebook", "simulator");
    }
    res.json({ ok: true });
  });

  async function runSimulatorTextPipeline({
    scope = ownerScope,
    text = "",
    channel = "instagram",
    senderGender = "",
    voiceMode: rawVoiceMode = "default",
    voiceDetectedGender = "",
    isIncomingVoice = false,
    preAnalyzedTurn = null,
  }) {
    const { config, envSettings } = scope.getContext();
    const tStore = scope.store;
    const tAudioDir = scope.audioDir;
    const agentName = config.brand.agentName || "AY-MA";

    if (config.enabled === false) {
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          provider: "agent-control",
          reason: `${agentName} is currently STOPPED — click Start to resume replies`,
        },
        replySteps: [],
      };
    }

    tStore.resetVoiceUnclearCount(channel, "simulator");
    tStore.addConversationTurn(
      channel,
      "simulator",
      "customer",
      isIncomingVoice ? `[Voice]: ${text}` : text
    );

    if (isOrderMessage(text, config)) {
      tStore.clearAwaitingWilaya(channel, "simulator");
      tStore.markOrderInProgress(channel, "simulator");
      tStore.addLog({
        channel,
        senderId: "simulator",
        incomingText: text,
        action: "simulated_ignored_order",
        reason: "Customer sent order/contact details",
      });
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          provider: "order-detector",
          reason: `Order/contact details detected — ${agentName} stays silent`,
        },
        replySteps: [],
      };
    }

    const awaitingWilaya = tStore.isAwaitingWilaya(channel, "simulator");
    const knownWilaya = tStore.getKnownWilaya(channel, "simulator");
    const history = tStore.getConversationHistory(channel, "simulator");
    const alreadyGreeted = history.some(
      (h) => !["customer", "user"].includes(String(h?.role || "").toLowerCase())
    );

    const turn = await analyzeConversationTurn({
      text,
      history,
      isFirstMessage: !alreadyGreeted,
      alreadyGreeted,
      alreadySentVoice: false,
      awaitingWilaya,
      knownWilaya,
      preAnalyzedTurn,
      config,
      envSettings,
      fetchFn,
    });

    const memWilaya =
      getWilayaByCode(turn.detectedWilayaCode || turn.wilayaCode, config) ||
      findWilayaInText(text, { allowBareCode: awaitingWilaya, config });
    if (memWilaya && tStore?.setKnownWilaya) {
      tStore.setKnownWilaya(channel, "simulator", memWilaya);
    }

    const matchedProduct =
      (config.products || []).find((p) => p.id === turn.matchedProductId) ||
      matchProductInText(text, config) ||
      getDefaultProduct(config);

    const voiceMode = String(rawVoiceMode || "default").trim();
    let simConfig = config;
    let voiceOverrides = {};
    if (voiceMode === "ai_female" || voiceMode === "ai_male") {
      const gender = voiceMode === "ai_female" ? "female" : "male";
      voiceOverrides = { gender, voiceId: "" };
      simConfig = {
        ...config,
        messaging: {
          ...config.messaging,
          voiceGenerator: {
            ...(config.messaging.voiceGenerator || {}),
            enabled: true,
            gender,
            voiceId: "",
          },
        },
      };
    } else if (voiceMode === "static") {
      simConfig = {
        ...config,
        messaging: {
          ...config.messaging,
          voiceGenerator: {
            ...(config.messaging.voiceGenerator || {}),
            enabled: false,
          },
        },
      };
    }

    const buildSimReplySteps = async ({
      intent,
      rule = null,
      replyText = "",
      voiceScript = "",
    }) => {
      const plan = resolveIntentOutputPlan(intent, simConfig, rule);
      let sendText = plan.sendText;
      let sendVoice = plan.sendVoice;

      if (voiceMode === "text_only") {
        sendText = true;
        sendVoice = false;
      } else if (voiceMode === "ai_female" || voiceMode === "ai_male" || voiceMode === "static") {
        sendVoice = true;
      }

      const steps = [];
      let voiceStep = null;
      if (sendVoice) {
        const effectiveRule =
          rule && (voiceMode === "ai_female" || voiceMode === "ai_male")
            ? { ...rule, voiceSource: "ai_voice", voiceGender: voiceOverrides.gender }
            : rule && voiceMode === "static"
            ? {
                ...rule,
                voiceSource: rule.voiceUrl ? "external_url" : "uploaded_file",
                voiceFile: rule.voiceFile || simConfig.messaging.voiceFile,
              }
            : rule;

        const skipAiRewrite = Boolean(
          turn.adaptedVoiceScript && voiceScript === turn.adaptedVoiceScript
        );
        const voice = await resolveVoiceForReply({
          intent,
          rule: effectiveRule,
          textToSpeak: replyText,
          customScript: voiceScript,
          config: simConfig,
          envSettings,
          staticVoiceSource: resolveVoiceSource(simConfig, envSettings, tAudioDir, matchedProduct),
          matchedProduct,
          audioDir: tAudioDir,
          fetchFn,
          voiceOverrides: {
            ...voiceOverrides,
            omitGreeting: alreadyGreeted,
            skipAiRewrite,
          },
        });
        voiceStep = {
          type: "audio",
          ready: voice.ready,
          generated: Boolean(voice.generated),
          ttsProvider: voice.provider || null,
          voiceId: voice.voiceId || null,
          generatedScript: voice.script || null,
          error: voice.error || null,
          filename: voice.filename,
          previewUrl:
            voice.previewUrl ||
            (voice.filename
              ? `${scope.mediaBasePath}/${encodeURIComponent(voice.filename)}`
              : voice.url),
        };
      }

      const textStep = sendText && String(replyText || "").trim()
        ? { type: "text", text: replyText }
        : null;

      if (sendText && sendVoice) {
        if (plan.order === "voice_then_text") {
          if (voiceStep) steps.push(voiceStep);
          if (textStep) steps.push(textStep);
        } else {
          if (textStep) steps.push(textStep);
          if (voiceStep) steps.push(voiceStep);
        }
      } else if (sendVoice && voiceStep) {
        steps.push(voiceStep);
      } else if (textStep) {
        steps.push(textStep);
      }

      return steps;
    };

    if (turn.intent === "custom_rule") {
      const matchedRule = (config?.messaging?.customRules || []).find(
        (r) => r.id === turn.matchedRuleId
      );
      if (matchedRule) {
        tStore.clearAwaitingWilaya(channel, "simulator");
        const replyText = turn.adaptedReply || turn.smartReply || "";
        const voiceScript = turn.adaptedVoiceScript || replyText;
        const replySteps = await buildSimReplySteps({
          intent: "custom_rule",
          rule: matchedRule,
          replyText,
          voiceScript,
        });
        tStore.addConversationTurn(
          channel,
          "simulator",
          agentName,
          replyText || `[Voice rule: ${matchedRule.name}]`
        );
        tStore.addLog({
          channel,
          senderId: "simulator",
          incomingText: text,
          product: matchedProduct?.name || null,
          matchedRule: matchedRule.name,
          action: "simulated_custom_rule",
          reason: turn.reason || `Matched rule: ${matchedRule.name}`,
        });
        return {
          channel,
          analysis: {
            isPriceInquiry: false,
            product: matchedProduct?.name || null,
            matchedRule: matchedRule.name,
            contextSummary: turn.contextSummary || null,
            provider: turn.provider,
            reason: turn.reason || `Matched rule: ${matchedRule.name}`,
          },
          replySteps,
        };
      }
    }

    if (turn.intent === "track_order") {
      tStore.clearAwaitingWilaya(channel, "simulator");
      const order = tStore.findOrderForTracking({
        trackingNumber: turn.trackingNumber || "",
        senderId: "simulator",
        channel,
      });
      const trackingCode = turn.trackingNumber || order?.trackingNumber || "";
      let courierResult = null;
      if (trackingCode) {
        courierResult = await fetchCourierTracking({
          trackingNumber: trackingCode,
          order,
          config,
          envSettings,
          fetchFn,
        });
        if (order && courierResult.ok) {
          tStore.updateOrder(order.id, {
            status: courierResult.statusKey,
            etaText: courierResult.etaText || order.etaText || "",
            courierTracking: courierResult,
          });
        }
      }
      const trackingCard =
        trackingCode || order
          ? buildTrackingCard({
              order,
              courierResult,
              trackingNumber: trackingCode,
              config,
            })
          : null;
      const replyText = trackingCard
        ? formatTrackingReplyMessage(trackingCard, config)
        : "مرحباً بك! لتتبع طلبيتك أرسل لنا رقم التتبع أو رقم الهاتف الخاص بالطلب (مثلاً #UC56831).";

      const replySteps = await buildSimReplySteps({
        intent: "track_order",
        replyText,
        voiceScript: replyText,
      });
      if (trackingCard) {
        replySteps.push({
          type: "tracking_card",
          tracking: trackingCard,
        });
      }

      tStore.addConversationTurn(channel, "simulator", agentName, replyText);
      tStore.addLog({
        channel,
        senderId: "simulator",
        incomingText: text,
        trackingNumber: trackingCard?.trackingNumber || trackingCode || null,
        action: "simulated_order_tracking",
        reason: turn.reason || "Order tracking lookup",
      });
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          product: matchedProduct?.name || null,
          trackingNumber: trackingCard?.trackingNumber || trackingCode || null,
          trackingStatus: trackingCard?.statusTitle || null,
          contextSummary: turn.contextSummary || null,
          provider: turn.provider,
          reason: turn.reason || "Order tracking lookup",
        },
        replySteps,
      };
    }

    if (turn.intent === "send_delivery_tariff") {
      const wilaya =
        getWilayaByCode(turn.wilayaCode, config) ||
        findWilayaInText(text, { allowBareCode: awaitingWilaya, config });
      if (wilaya) {
        tStore.clearAwaitingWilaya(channel, "simulator");
        tStore.setKnownWilaya(channel, "simulator", wilaya);
        const replyText = formatWilayaReply(wilaya, config);
        const replySteps = await buildSimReplySteps({
          intent: "send_delivery_tariff",
          replyText,
          voiceScript: turn.adaptedVoiceScript || replyText,
        });
        tStore.addConversationTurn(channel, "simulator", agentName, replyText);
        tStore.addLog({
          channel,
          senderId: "simulator",
          incomingText: text,
          action: "simulated_delivery_tariff",
          reason: `Zone: ${wilaya.nameAr} (${wilaya.code})`,
        });
        return {
          channel,
          analysis: {
            isPriceInquiry: false,
            product: matchedProduct?.name || null,
            contextSummary: turn.contextSummary || null,
            provider: turn.provider,
            reason: `Matched zone: ${wilaya.nameAr} (${wilaya.code})`,
          },
          replySteps,
        };
      }
    }

    if (turn.intent === "ask_wilaya") {
      const explicitGender =
        senderGender === "male" || senderGender === "female"
          ? senderGender
          : voiceDetectedGender === "male" || voiceDetectedGender === "female"
          ? voiceDetectedGender
          : null;
      const simGender =
        explicitGender ||
        (await detectSenderGender({
          text,
          profile: null,
          envSettings,
          fetchFn,
        }));
      const askText = formatAskWilayaPrompt(simGender, config);
      tStore.setAwaitingWilaya(channel, "simulator");
      const replySteps = await buildSimReplySteps({
        intent: "ask_wilaya",
        replyText: askText,
        voiceScript: askText,
      });
      tStore.addConversationTurn(channel, "simulator", agentName, askText);
      tStore.addLog({
        channel,
        senderId: "simulator",
        incomingText: text,
        action: "simulated_ask_wilaya",
        reason: `Delivery price asked without zone (gender=${simGender})`,
      });
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          product: matchedProduct?.name || null,
          contextSummary: turn.contextSummary || null,
          provider: turn.provider,
          reason: `Delivery price asked without zone (gender=${simGender})`,
        },
        replySteps,
      };
    }

    if (turn.intent === "answer_smart" && turn.smartReply) {
      tStore.clearAwaitingWilaya(channel, "simulator");
      const replySteps = await buildSimReplySteps({
        intent: "answer_smart",
        replyText: turn.smartReply,
        voiceScript: turn.adaptedVoiceScript || turn.smartReply,
      });
      tStore.addConversationTurn(channel, "simulator", agentName, turn.smartReply);
      tStore.addLog({
        channel,
        senderId: "simulator",
        incomingText: text,
        action: "simulated_smart_faq",
        reason: turn.reason || "Smart FAQ / total answer",
      });
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          product: matchedProduct?.name || null,
          contextSummary: turn.contextSummary || null,
          provider: turn.provider,
          reason: turn.reason || "Smart FAQ / total answer",
        },
        replySteps,
      };
    }

    if (turn.intent === "general_reply" && turn.generalReply) {
      const replySteps = await buildSimReplySteps({
        intent: "general_reply",
        replyText: turn.generalReply,
        voiceScript: turn.adaptedVoiceScript || turn.generalReply,
      });
      tStore.addConversationTurn(channel, "simulator", agentName, turn.generalReply);
      tStore.addLog({
        channel,
        senderId: "simulator",
        incomingText: text,
        action: "simulated_general_reply",
        reason: turn.reason || "General message reply",
      });
      return {
        channel,
        analysis: {
          isPriceInquiry: false,
          product: matchedProduct?.name || null,
          contextSummary: turn.contextSummary || null,
          provider: turn.provider,
          reason: turn.reason || "General message reply",
        },
        replySteps,
      };
    }

    let replySteps = [];
    const isPrice = turn.intent === "send_voice_and_price";
    let simReason = turn.reason;
    if (isPrice) {
      const replyText = resolvePriceReplyForProduct(config, matchedProduct, {
        omitGreeting: alreadyGreeted,
      });
      replySteps = await buildSimReplySteps({
        intent: "send_voice_and_price",
        replyText,
      });
      if (
        !String(replyText || "").trim() &&
        !replySteps.some((s) => s.type === "audio" && s.ready) &&
        (!Array.isArray(config.products) || config.products.length === 0)
      ) {
        simReason =
          "Price inquiry detected, but no products or Price Reply Text are configured yet";
        replySteps = [
          {
            type: "text",
            text: "ℹ️ No products or Price Reply Text configured yet. Add a product in Products & Pricing or set Default Price Reply Text in Voice & Messages.",
          },
        ];
      }
      tStore.addConversationTurn(
        channel,
        "simulator",
        agentName,
        `[Sent price reply (${matchedProduct?.name || "default"})]`
      );
    }

    tStore.clearAwaitingWilaya(channel, "simulator");
    tStore.addLog({
      channel,
      senderId: "simulator",
      incomingText: text,
      isPriceInquiry: isPrice,
      product: matchedProduct?.name || null,
      provider: turn.provider,
      reason: simReason,
      action: isPrice ? "simulated_price_reply" : "simulated_ignored",
    });

    return {
      channel,
      analysis: {
        isPriceInquiry: isPrice,
        product: matchedProduct?.name || null,
        contextSummary: turn.contextSummary || null,
        provider: turn.provider,
        reason: simReason,
      },
      replySteps,
    };
  }

  app.post("/api/simulate", simLimiter, requireDemoOrAuth, asyncHandler(async (req, res) => {
    const scope = getReqScope(req);
    const { text = "", channel = "instagram", senderGender = "", voiceMode = "default" } =
      req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Message text is required" });
    }
    const result = await runSimulatorTextPipeline({
      scope,
      text,
      channel,
      senderGender,
      voiceMode,
    });
    res.json(result);
  }));

  app.post(
    "/api/simulate/voice",
    simLimiter,
    requireDemoOrAuth,
    (req, res, next) => {
      simVoiceUpload.single("audio")(req, res, (err) => {
        if (err) {
          return res.status(400).json({ error: err.message });
        }
        next();
      });
    },
    asyncHandler(async (req, res) => {
      const scope = getReqScope(req);
      const tStore = scope.store;
      const tAudioDir = scope.audioDir;
      const channel = String(req.body?.channel || "instagram");
      const senderGender = String(req.body?.senderGender || "");
      const voiceMode = String(req.body?.voiceMode || "default");
      const { config, envSettings } = scope.getContext();
      const agentName = config.brand.agentName || "AY-MA";

      if (config.enabled === false) {
        return res.json({
          channel,
          analysis: {
            isPriceInquiry: false,
            provider: "agent-control",
            reason: `${agentName} is currently STOPPED — click Start to resume replies`,
          },
          replySteps: [],
        });
      }

      if (config.messaging?.voiceListener?.enabled === false) {
        return res.status(400).json({
          error: "Incoming Voice Listener is disabled in Voice & Messages settings.",
        });
      }

      let buffer = req.file?.buffer || null;
      let mimeType = req.file
        ? inferAudioMimeType("", req.file.mimetype, req.file.originalname)
        : String(req.body?.mimeType || "audio/mp4");

      if (!buffer && typeof req.body?.audioBase64 === "string" && req.body.audioBase64.trim()) {
        buffer = Buffer.from(req.body.audioBase64.trim(), "base64");
      }

      if (!buffer || buffer.length === 0) {
        return res.status(400).json({ error: "Audio file is required" });
      }

      const history = tStore.getConversationHistory(channel, "simulator");
      const knownWilaya = tStore.getKnownWilaya(channel, "simulator");
      const alreadyGreeted = history.some(
        (h) => !["customer", "user"].includes(String(h?.role || "").toLowerCase())
      );
      let listenerResult;
      try {
        listenerResult = await listenAndUnderstandVoice({
          buffer,
          mimeType,
          channel,
          history,
          alreadyGreeted,
          knownWilaya,
          config,
          envSettings,
          fetchFn,
        });
      } catch (err) {
        listenerResult = {
          understood: false,
          isError: true,
          clarity: "unclear",
          transcript: "",
          unclearPart: err.message,
          provider: "voice-listener:error",
        };
      }

      if (listenerResult.isError) {
        const errDetail = listenerResult.unclearPart || "Voice listener timeout or API error";
        tStore.addLog({
          channel,
          senderId: "simulator",
          incomingText: "[voice_note]",
          provider: listenerResult.provider,
          action: "simulated_voice_error",
          reason: errDetail,
        });
        return res.json({
          channel,
          voiceListener: listenerResult,
          analysis: {
            isPriceInquiry: false,
            voiceError: true,
            provider: listenerResult.provider,
            reason: `Audio request timed out or failed (${errDetail}) — try again or use gemini-3.5-flash-lite`,
          },
          replySteps: [
            {
              type: "text",
              text: `⚠️ Voice listener error/timeout: ${errDetail}`,
            },
          ],
        });
      }

      if (!listenerResult.understood) {
        const unclearOverrides =
          voiceMode === "ai_female"
            ? { gender: "female", voiceId: "" }
            : voiceMode === "ai_male"
            ? { gender: "male", voiceId: "" }
            : {};
        const outcome = await handleUnclearVoiceOutcome({
          listenerResult,
          channel,
          senderId: "simulator",
          config,
          envSettings,
          staticVoiceSource: resolveVoiceSource(config, envSettings, tAudioDir),
          audioDir: tAudioDir,
          store: tStore,
          fetchFn,
          simulateOnly: true,
          voiceOverrides: unclearOverrides,
        });
        return res.json({
          channel,
          voiceListener: listenerResult,
          analysis: {
            isPriceInquiry: false,
            unclearVoice: true,
            unclearPart: listenerResult.unclearPart || null,
            firstTime: outcome.firstTime,
            provider: listenerResult.provider,
            reason: outcome.record.reason,
          },
          replySteps: outcome.replySteps,
        });
      }

      const result = await runSimulatorTextPipeline({
        scope,
        text: listenerResult.transcript,
        channel,
        senderGender,
        voiceMode,
        voiceDetectedGender: listenerResult.detectedGender,
        isIncomingVoice: true,
        preAnalyzedTurn: listenerResult.preAnalyzedTurn || null,
      });

      return res.json({
        ...result,
        voiceListener: listenerResult,
      });
    })
  );

  // Serve Admin Dashboard UI without stale browser cache
  app.use(
    express.static(path.join(ROOT_DIR, "public"), {
      etag: false,
      maxAge: 0,
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      },
    })
  );

  return { app, store: activeStore, scanRecentComments };
}

export async function startServer() {
  try {
    await initDatabase({
      configPath: CONFIG_PATH,
      audioDir: AUDIO_DIR,
      dataDir: DATA_DIR,
      connectionString: process.env.DATABASE_URL || "",
    });
  } catch (err) {
    console.error("[AY-MA DB] Failed initializing PostgreSQL, falling back to local files:", err.message);
  }
  const initialConfig = loadConfig(CONFIG_PATH, AUDIO_DIR);
  const envSettings = getEnvSettings(process.env, initialConfig);
  const { app, store, scanRecentComments } = createApp();
  const server = app.listen(envSettings.port, () => {
    console.log(
      `[${initialConfig.brand.agentName}] Dynamic Meta Business Suite agent listening on port ${envSettings.port}`
    );

    if (envSettings.pageAccessToken) {
      subscribeFacebookPageWebhook({ envSettings })
        .then((res) => {
          store.addLog({
            channel: "facebook",
            action: res.feedSubscribed
              ? "subscribed_page_feed"
              : "subscribe_page_feed_failed",
            reason: res.feedSubscribed
              ? `Subscribed on boot: ${res.subscribedFields.join(", ")}`
              : res.error || "Could not subscribe feed webhook on boot",
          });
        })
        .catch(() => {});
    }

    let lastPollAt = 0;
    const pollTimer = setInterval(() => {
      const cfg = loadConfig(CONFIG_PATH, AUDIO_DIR);
      if (
        cfg.enabled === false ||
        cfg.messaging.replyToComments === false ||
        cfg.messaging.commentPollingEnabled === false
      ) {
        return;
      }
      const intervalMs =
        Math.max(10, Number(cfg.messaging.commentPollIntervalSeconds || 45)) * 1000;
      if (Date.now() - lastPollAt < intervalMs) return;
      lastPollAt = Date.now();
      scanRecentComments({ maxAgeMinutes: 15, logErrors: false }).catch(() => {});
    }, 10 * 1000);
    pollTimer.unref?.();
  });

  const gracefulFlush = () => {
    flushDbWrites()
      .catch(() => {})
      .finally(() => process.exit(0));
  };
  process.once("SIGTERM", gracefulFlush);
  process.once("SIGINT", gracefulFlush);

  return server;
}

const __filename = fileURLToPath(import.meta.url);
const normalizeEntryPath = (p) =>
  process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p);

const isDirectRun =
  Boolean(process.argv[1]) &&
  normalizeEntryPath(process.argv[1]) === normalizeEntryPath(__filename);

if (isDirectRun) {
  startServer();
}
