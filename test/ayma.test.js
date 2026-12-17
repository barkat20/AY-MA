import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/server.js";

function setupTestServer({ fetchFn, envOverrides = {} } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-test-"));
  const configPath = path.join(tmpDir, "ayma.json");
  const audioDir = path.join(tmpDir, "audio");
  const dataDir = path.join(tmpDir, "data");
  fs.mkdirSync(audioDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(audioDir, "default.mp3"), Buffer.from("ID3-DEFAULT"));
  fs.writeFileSync(path.join(audioDir, "bag.mp3"), Buffer.from("ID3-BAG"));

  const { app, store } = createApp({
    configPath,
    audioDir,
    dataDir,
    env: envOverrides,
    fetchFn,
  });
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    store,
    configPath,
    cleanup: () => {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

function signPayload(bodyStr, secret) {
  return (
    "sha256=" +
    crypto.createHmac("sha256", secret).update(bodyStr).digest("hex")
  );
}

test("Dynamic UI API configuration powers Meta webhook, branding, and multi-product replies without .env", async () => {
  const outboundCalls = [];
  const mockFetch = async (url, options = {}) => {
    if (!options.method || options.method === "GET") {
      if (url.includes("/me/accounts")) {
        return {
          ok: false,
          status: 400,
          json: async () => ({ error: { message: "Tried accessing nonexisting field (accounts) on node type (Page)" } }),
        };
      }
      return { ok: true, json: async () => ({ id: "page_1", name: "AY-MA Demo Store" }) };
    }
    outboundCalls.push({ url, body: JSON.parse(options.body) });
    return {
      ok: true,
      json: async () => ({ message_id: `mid.${outboundCalls.length}` }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    // Configure APIs, branding, and products completely dynamically via PUT /api/config
    const cfgRes = await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: {
          agentName: "AY-MA",
          storeName: "Luxe Boutique DZ",
          contactEmail: "contact@luxeboutique.dz",
        },
        integrations: {
          publicBaseUrl: "https://ayma.example.com",
          metaVerifyToken: "ui_verify_token_999",
          metaAppSecret: "ui_app_secret_999",
          metaPageAccessToken: "ui_fb_token_123",
          metaIgAccessToken: "ui_ig_token_456",
        },
        pricing: {
          currencyLabel: "DA",
          currencyArabic: "دج",
        },
        messaging: {
          sendOrder: "voice_then_text",
          voiceFile: "default.mp3",
          priceReplyText: "مرحباً في {storeName}! سعر {productName}: {price} {currency}",
        },
        products: [
          {
            id: "prod_coat",
            name: "Winter Coat",
            price: 6800,
            keywords: ["coat", "معطف"],
            voiceFile: "default.mp3",
            active: true,
            isDefault: true,
          },
          {
            id: "prod_bag",
            name: "Leather Bag",
            price: 4500,
            keywords: ["bag", "حقيبة", "sac"],
            priceReplyText: "سعر الحقيبة {productName} هو {price} {currency} فقط!",
            voiceFile: "bag.mp3",
            active: true,
            isDefault: false,
          },
        ],
      }),
    });
    assert.equal(cfgRes.status, 200);

    // 1. Dynamic /privacy & /data-deletion reflect configured brand
    const privacyHtml = await (await fetch(`${ctx.baseUrl}/privacy`)).text();
    assert.match(privacyHtml, /Luxe Boutique DZ/);
    assert.match(privacyHtml, /contact@luxeboutique\.dz/);

    // 2. Meta webhook verification uses UI-configured verify token
    const verifyOk = await fetch(
      `${ctx.baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=ui_verify_token_999&hub.challenge=5544`
    );
    assert.equal(verifyOk.status, 200);
    assert.equal(await verifyOk.text(), "5544");

    // 3. Incoming IG message asking about "sac" matches Leather Bag + bag.mp3 + custom reply
    const payload = JSON.stringify({
      object: "instagram",
      entry: [
        {
          id: "ig-page-1",
          messaging: [
            {
              sender: { id: "ig-buyer-1" },
              recipient: { id: "ig-page-1" },
              message: { mid: "m-bag-1", text: "Combien le sac svp?" },
            },
          ],
        },
      ],
    });
    const whRes = await fetch(`${ctx.baseUrl}/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Hub-Signature-256": signPayload(payload, "ui_app_secret_999"),
        "x-ayma-sync": "true",
      },
      body: payload,
    });
    const whData = await whRes.json();
    assert.equal(whData.outcomes[0].action, "replied_price_voice_and_text");
    assert.equal(whData.outcomes[0].product, "Leather Bag");
    assert.equal(outboundCalls.length, 2);
    assert.match(outboundCalls[0].url, /ui_ig_token_456/);
    assert.equal(
      outboundCalls[0].body.message.attachment.payload.url,
      "https://ayma.example.com/media/bag.mp3"
    );
    assert.equal(
      outboundCalls[1].body.message.text,
      "سعر الحقيبة Leather Bag هو 4500 دج فقط!"
    );

    // 4. Test integration endpoint works for facebook
    const testFbRes = await fetch(`${ctx.baseUrl}/api/integrations/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: "facebook" }),
    });
    const testFbData = await testFbRes.json();
    assert.equal(testFbData.ok, true);
    assert.equal(testFbData.pageName, "AY-MA Demo Store");
  } finally {
    ctx.cleanup();
  }
});

test("Products CRUD, Tariffs bulk/custom zones, Orders status & CSV export, and Config export/import", async () => {
  const ctx = setupTestServer();
  try {
    // Products CRUD
    const addProd = await fetch(`${ctx.baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Sneakers Pro",
        price: 5500,
        keywords: "sneakers,shoes,حذاء",
      }),
    });
    const addProdJson = await addProd.json();
    assert.equal(addProdJson.ok, true);
    const prodId = addProdJson.product.id;

    const updProd = await fetch(`${ctx.baseUrl}/api/products/${prodId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ price: 5900 }),
    });
    assert.equal((await updProd.json()).product.price, 5900);

    // Custom delivery zone + bulk adjustment
    const addZone = await fetch(`${ctx.baseUrl}/api/tariffs/zones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: 77,
        nameFr: "Custom City",
        nameAr: "مدينة خاصة",
        homePrice: 400,
        deskPrice: 200,
      }),
    });
    assert.equal((await addZone.json()).ok, true);

    const bulkRes = await fetch(`${ctx.baseUrl}/api/tariffs/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deltaHome: 50, deltaDesk: 50 }),
    });
    assert.equal((await bulkRes.json()).ok, true);

    const tariffsData = await (await fetch(`${ctx.baseUrl}/api/tariffs`)).json();
    const customZone = tariffsData.tariffs.find((t) => t.code === 77);
    assert.equal(customZone.homePrice, 450);
    assert.equal(customZone.deskPrice, 250);

    // Orders capture + status update + CSV export
    const order = ctx.store.addOrder({
      channel: "instagram",
      senderId: "u-99",
      name: "Karim",
      wilaya: "Alger",
      phone: "0550112233",
      rawText: "Nom: Karim\n0550112233",
    });
    const patchOrder = await fetch(`${ctx.baseUrl}/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "confirmed" }),
    });
    assert.equal((await patchOrder.json()).order.status, "confirmed");

    const csvText = await (await fetch(`${ctx.baseUrl}/api/orders/export.csv`)).text();
    assert.match(csvText, /Karim/);
    assert.match(csvText, /confirmed/);

    // Export config strips secrets by default
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ integrations: { geminiApiKey: "secret-key-xyz" } }),
    });
    const exported = await (await fetch(`${ctx.baseUrl}/api/config/export`)).json();
    assert.equal(exported.integrations.geminiApiKey, "");

    // Delete added product & custom zone
    const delProd = await fetch(`${ctx.baseUrl}/api/products/${prodId}`, { method: "DELETE" });
    assert.equal((await delProd.json()).ok, true);
    const delZone = await fetch(`${ctx.baseUrl}/api/tariffs/zones/77`, { method: "DELETE" });
    assert.equal((await delZone.json()).ok, true);
  } finally {
    ctx.cleanup();
  }
});

test("POST /api/integrations/test auto-upgrades legacy gemini-2.5-flash to gemini-3.5-flash-lite", async () => {
  const seenUrls = [];
  const mockFetch = async (url) => {
    seenUrls.push(url);
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
      }),
    };
  };
  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    const res = await fetch(`${ctx.baseUrl}/api/integrations/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target: "gemini",
        integrations: {
          geminiApiKey: "test-key-123",
          geminiModel: "gemini-2.5-flash",
        },
      }),
    });
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.model, "gemini-3.5-flash-lite");
    assert.match(seenUrls[0], /gemini-3\.5-flash-lite:generateContent/);
  } finally {
    ctx.cleanup();
  }
});

test("POST /api/integrations/gemini/models lists and filters user-available text & TTS models", async () => {
  const seenUrls = [];
  const mockFetch = async (url) => {
    seenUrls.push(url);
    return {
      ok: true,
      json: async () => ({
        models: [
          {
            name: "models/gemini-2.5-pro",
            displayName: "Gemini 2.5 Pro",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/gemini-3.5-flash-lite",
            displayName: "Gemini 3.5 Flash Lite",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/gemini-3.8-flash-tts",
            displayName: "Gemini 3.8 Flash TTS",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/gemini-embedding-001",
            displayName: "Gemini Embedding",
            supportedGenerationMethods: ["embedContent"],
          },
          {
            name: "models/imagen-4.0-generate",
            displayName: "Imagen 4",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      }),
    };
  };
  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    const res = await fetch(`${ctx.baseUrl}/api/integrations/gemini/models`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ geminiApiKey: "my-live-key" }),
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.match(seenUrls[0], /v1beta\/models\?pageSize=200&key=my-live-key/);
    assert.deepEqual(
      data.textModels.map((m) => m.id),
      ["gemini-3.5-flash-lite", "gemini-2.5-pro"]
    );
    assert.deepEqual(
      data.ttsModels.map((m) => m.id),
      ["gemini-3.8-flash-tts"]
    );
  } finally {
    ctx.cleanup();
  }
});

test("POST /api/simulate honors voiceMode overrides (ai_female, ai_male, text_only)", async () => {
  const mockFetch = async () => ({
    ok: true,
    arrayBuffer: async () => Buffer.from("ID3mockmp3data"),
  });
  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "keyword",
          azureSpeechKey: "az-sim-key",
          azureSpeechRegion: "francecentral",
        },
        messaging: {
          voiceGenerator: {
            enabled: false,
            provider: "azure",
          },
        },
      }),
    });

    const resFemale = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "كم السعر؟", voiceMode: "ai_female" }),
    });
    const dataFemale = await resFemale.json();
    const audioFemale = dataFemale.replySteps.find((s) => s.type === "audio");
    assert.ok(audioFemale);
    assert.equal(audioFemale.ready, true);
    assert.equal(audioFemale.generated, true);
    assert.equal(audioFemale.voiceId, "ar-DZ-AminaNeural");

    const resMale = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "How much?", voiceMode: "ai_male" }),
    });
    const dataMale = await resMale.json();
    const audioMale = dataMale.replySteps.find((s) => s.type === "audio");
    assert.ok(audioMale);
    assert.equal(audioMale.ready, true);
    assert.equal(audioMale.generated, true);
    assert.equal(audioMale.voiceId, "ar-DZ-IsmaelNeural");

    const resTextOnly = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "C'est combien ?", voiceMode: "text_only" }),
    });
    const dataTextOnly = await resTextOnly.json();
    assert.equal(dataTextOnly.replySteps.some((s) => s.type === "audio"), false);
    assert.equal(dataTextOnly.replySteps.length, 1);
    assert.equal(dataTextOnly.replySteps[0].type, "text");
  } finally {
    ctx.cleanup();
  }
});


