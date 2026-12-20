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

test("Custom Reply Rules support text_only, voice_only, both, and intentModes output control", async () => {
  const mockFetch = async () => ({
    ok: true,
    arrayBuffer: async () => Buffer.from("ID3customrulemock"),
  });
  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    const saveRes = await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "keyword",
          azureSpeechKey: "az-rule-key",
          azureSpeechRegion: "francecentral",
        },
        messaging: {
          intentModes: {
            deliveryTariff: "both",
          },
          customRules: [
            {
              id: "rule_cod",
              name: "COD Info",
              enabled: true,
              keywords: ["paiement", "استلام"],
              responseMode: "text_only",
              replyText: "الدفع عند الاستلام فقط",
              aiAnalyzeContext: true,
            },
            {
              id: "rule_promo",
              name: "Promo Voice Only",
              enabled: true,
              keywords: ["promo", "تخفيض"],
              responseMode: "voice_only",
              replyText: "كاين تخفيض هايل",
              voiceSource: "ai_voice",
              voiceGender: "male",
              voiceScript: "مرحبا خويا كاين تخفيض هايل اليوم!",
              aiAnalyzeContext: true,
            },
            {
              id: "rule_warranty",
              name: "Warranty Both",
              enabled: true,
              keywords: ["garantie", "ضمان"],
              responseMode: "both",
              sendOrder: "voice_then_text",
              replyText: "المنتج مضمون 100%",
              voiceSource: "ai_voice",
              voiceGender: "female",
              voiceScript: "أكيد عندنا ضمان على المنتج!",
              aiAnalyzeContext: true,
            },
          ],
        },
      }),
    });
    assert.equal(saveRes.status, 200);

    // 1. text_only rule
    const codRes = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "كيفاش الدفع عند الاستلام؟" }),
    });
    const codData = await codRes.json();
    assert.equal(codData.analysis.matchedRule, "COD Info");
    assert.equal(codData.replySteps.length, 1);
    assert.equal(codData.replySteps[0].type, "text");
    assert.match(codData.replySteps[0].text, /الدفع عند الاستلام/);

    // 2. voice_only rule (male)
    const promoRes = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "هل يوجد تخفيض؟" }),
    });
    const promoData = await promoRes.json();
    assert.equal(promoData.analysis.matchedRule, "Promo Voice Only");
    assert.equal(promoData.replySteps.length, 1);
    assert.equal(promoData.replySteps[0].type, "audio");
    assert.equal(promoData.replySteps[0].ready, true);
    assert.equal(promoData.replySteps[0].voiceId, "ar-DZ-IsmaelNeural");

    // 3. both rule (voice_then_text, female)
    const warRes = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "كاين ضمان؟" }),
    });
    const warData = await warRes.json();
    assert.equal(warData.analysis.matchedRule, "Warranty Both");
    assert.equal(warData.replySteps.length, 2);
    assert.equal(warData.replySteps[0].type, "audio");
    assert.equal(warData.replySteps[0].voiceId, "ar-DZ-AminaNeural");
    assert.equal(warData.replySteps[1].type, "text");

    // 4. Built-in deliveryTariff set to "both" sends text + voice
    const delivRes = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "توصيل وهران شحال؟" }),
    });
    const delivData = await delivRes.json();
    assert.equal(delivData.replySteps.length, 2);
    assert.equal(delivData.replySteps[0].type, "text");
    assert.equal(delivData.replySteps[1].type, "audio");
    assert.equal(delivData.replySteps[1].ready, true);
  } finally {
    ctx.cleanup();
  }
});

test("AI analyzes conversation history before answering custom rule with tailored text & voice", async () => {
  let lastGeminiPrompt = "";
  const mockFetch = async (url, opts) => {
    if (String(url).includes("tts.speech.microsoft.com")) {
      return {
        ok: true,
        arrayBuffer: async () => Buffer.from("ID3contextmp3"),
      };
    }
    const body = JSON.parse(opts.body);
    lastGeminiPrompt = body.contents[0].parts[0].text;
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "custom_rule",
                    matchedRuleId: "rule_orig",
                    matchedProductId: "prod_watch",
                    wilayaCode: null,
                    adaptedReply: "نعم خويا ساعة Smart Watch Pro أصلية 100% وفيها ضمان سنة كاملة.",
                    adaptedVoiceScript: "أكيد خويا الساعة الذكية أصلية مية بالمية وفيها ضمان عام كامل!",
                    contextSummary: "Follow-up on Smart Watch Pro authenticity",
                    reason: "Matched Warranty rule with Smart Watch Pro from conversation history",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-test-ctx",
          azureSpeechKey: "az-test-ctx",
          azureSpeechRegion: "francecentral",
        },
        products: [
          {
            id: "prod_watch",
            name: "Smart Watch Pro",
            price: 4500,
            keywords: ["watch", "ساعة"],
            active: true,
            isDefault: true,
          },
        ],
        messaging: {
          analyzeBeforeReply: true,
          voiceGenerator: {
            enabled: true,
            provider: "azure",
            useAiDarijaRewrite: false,
          },
          customRules: [
            {
              id: "rule_orig",
              name: "Originality & Warranty",
              enabled: true,
              condition: "Customer asks if item is original or about warranty",
              keywords: [],
              responseMode: "both",
              sendOrder: "text_then_voice",
              replyText: "المنتج أصلي مع ضمان.",
              voiceSource: "ai_voice",
              voiceGender: "female",
              voiceScript: "",
              aiAnalyzeContext: true,
            },
          ],
        },
      }),
    });

    // Turn 1: Customer mentions Smart Watch Pro price
    await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "شحال سعر الساعة Smart Watch Pro؟" }),
    });

    // Turn 2: Customer asks follow-up WITHOUT repeating product name
    const turn2 = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "بصح راهي أصلية؟" }),
    });
    const turn2Data = await turn2.json();

    assert.match(lastGeminiPrompt, /Full recent conversation:/);
    assert.match(lastGeminiPrompt, /Smart Watch Pro/);
    assert.equal(turn2Data.analysis.matchedRule, "Originality & Warranty");
    assert.equal(turn2Data.analysis.product, "Smart Watch Pro");
    assert.equal(turn2Data.analysis.contextSummary, "Follow-up on Smart Watch Pro authenticity");
    assert.equal(turn2Data.replySteps.length, 2);
    assert.equal(turn2Data.replySteps[0].type, "text");
    assert.match(turn2Data.replySteps[0].text, /Smart Watch Pro أصلية/);
    assert.equal(turn2Data.replySteps[1].type, "audio");
    assert.equal(turn2Data.replySteps[1].ready, true);
    assert.match(turn2Data.replySteps[1].generatedScript, /الساعة الذكية أصلية/);
  } finally {
    ctx.cleanup();
  }
});

test("Webhook listens to incoming customer voice attachment, answers clearly, gently clarifies once when unclear, and stays silent on 2nd unclear voice", async () => {
  const sentMessages = [];
  let audioScenario = "unclear"; // "unclear" | "clear"

  const mockFetch = async (url, opts) => {
    const urlStr = String(url);
    if (urlStr.includes("cdn.fbsbx.com/audio/")) {
      return {
        ok: true,
        headers: { get: () => "audio/mp4" },
        arrayBuffer: async () => Buffer.alloc(512, 0x11),
      };
    }
    if (urlStr.includes("generativelanguage.googleapis.com")) {
      const body = JSON.parse(opts.body);
      const hasInlineAudio = body.contents?.[0]?.parts?.some((p) => p.inlineData);
      if (hasInlineAudio) {
        if (audioScenario === "unclear") {
          return {
            ok: true,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          understood: false,
                          clarity: "unclear",
                          transcript: "",
                          unclearPart: "background noise obscured the city name",
                          gentleClarification:
                            "عذراً خويا، ما فهمتش مليح هذا الجزء في الفوكال 🙏 تقدر تعاود توضحهولي؟",
                          detectedLanguage: "ar-dz",
                          detectedGender: "male",
                          confidence: 0.2,
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
          };
        }
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        understood: true,
                        clarity: "clear",
                        transcript: "شحال سعر الساعة؟",
                        unclearPart: null,
                        gentleClarification: null,
                        detectedLanguage: "ar-dz",
                        detectedGender: "male",
                        confidence: 0.94,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      intent: "send_voice_and_price",
                      matchedProductId: "prod_watch",
                      wilayaCode: null,
                      reason: "Customer voice asked about watch price",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      };
    }

    if (urlStr.includes("/messages")) {
      const payload = JSON.parse(opts.body);
      sentMessages.push(payload);
      const id = `mid_${sentMessages.length}`;
      return {
        ok: true,
        json: async () => ({ message_id: id }),
        text: async () => JSON.stringify({ message_id: id }),
      };
    }

    return { ok: true, json: async () => ({}), text: async () => "{}" };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-voice-ear",
          metaPageId: "page_1",
          metaPageAccessToken: "fb-token-123",
        },
        products: [
          {
            id: "prod_watch",
            name: "Smart Watch Pro",
            price: 4500,
            keywords: ["watch", "ساعة"],
            active: true,
            isDefault: true,
          },
        ],
        messaging: {
          sendOrder: "text_only",
          voiceListener: {
            enabled: true,
            unclearResponseMode: "text_only",
          },
        },
      }),
    });

    const sendVoiceWebhook = (mid, senderId = "cust_voice_1") =>
      fetch(`${ctx.baseUrl}/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          object: "page",
          entry: [
            {
              id: "page_1",
              messaging: [
                {
                  sender: { id: senderId },
                  recipient: { id: "page_1" },
                  message: {
                    mid,
                    attachments: [
                      {
                        type: "audio",
                        payload: { url: "https://cdn.fbsbx.com/audio/clip.mp4" },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        }),
      });

    // 1st unclear voice -> asks gently once
    const r1 = await sendVoiceWebhook("m_unclear_1");
    assert.equal(r1.status, 200);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(sentMessages.length, 1);
    assert.match(sentMessages[0].message.text, /ما فهمتش مليح/);

    // 2nd unclear voice in a row -> stays silent!
    const r2 = await sendVoiceWebhook("m_unclear_2");
    assert.equal(r2.status, 200);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(sentMessages.length, 1);

    // Clear voice from same sender -> resets unclear counter and answers!
    audioScenario = "clear";
    const r3 = await sendVoiceWebhook("m_clear_1");
    assert.equal(r3.status, 200);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(sentMessages.length, 2);
    assert.match(sentMessages[1].message.text, /4500/);

    // Check logs reflect all 3 outcomes cleanly
    const logsData = await (await fetch(`${ctx.baseUrl}/api/logs`)).json();
    const actions = logsData.logs.map((l) => l.action);
    assert.ok(actions.includes("replied_voice_unclear_first"));
    assert.ok(actions.includes("ignored_voice_unclear_repeat"));
    assert.ok(actions.includes("replied_price_voice_and_text"));
  } finally {
    ctx.cleanup();
  }
});

test("POST /api/simulate/voice handles base64/upload voice notes and repeat unclear silence", async () => {
  let clarityMode = "unclear";
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify(
                  clarityMode === "unclear"
                    ? {
                        understood: false,
                        clarity: "unclear",
                        transcript: "",
                        unclearPart: "audio muffled",
                        gentleClarification: "عذراً، الصوت ما كانش واضح 🙏 ممكن تعاود؟",
                        confidence: 0.1,
                      }
                    : {
                        understood: true,
                        clarity: "clear",
                        transcript: "سعر المنتج كم؟",
                        confidence: 0.95,
                      }
                ),
              },
            ],
          },
        },
      ],
    }),
  });

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-sim-ear",
        },
        messaging: {
          sendOrder: "text_only",
        },
      }),
    });

    const b64 = Buffer.alloc(256, 0x22).toString("base64");

    // 1st unclear in simulator -> replies gently
    const res1 = await (
      await fetch(`${ctx.baseUrl}/api/simulate/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: b64, mimeType: "audio/mp4" }),
      })
    ).json();
    assert.equal(res1.analysis.unclearVoice, true);
    assert.equal(res1.analysis.firstTime, true);
    assert.equal(res1.replySteps.length, 1);
    assert.match(res1.replySteps[0].text, /الصوت ما كانش واضح/);

    // 2nd unclear in simulator -> stays silent
    const res2 = await (
      await fetch(`${ctx.baseUrl}/api/simulate/voice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: b64, mimeType: "audio/mp4" }),
      })
    ).json();
    assert.equal(res2.analysis.unclearVoice, true);
    assert.equal(res2.analysis.firstTime, false);
    assert.equal(res2.replySteps.length, 0);
  } finally {
    ctx.cleanup();
  }
});

test("fullAiManager analyzes conversation + product info before answering and honors voice_only / text_only / both", async () => {
  let capturedPrompt = "";
  const mockFetch = async (url, opts) => {
    if (String(url).includes("tts.speech.microsoft.com")) {
      return { ok: true, arrayBuffer: async () => Buffer.from("ID3fullaimp3") };
    }
    const body = JSON.parse(opts.body);
    capturedPrompt = body.contents[0].parts[0].text;
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "answer_smart",
                    matchedProductId: "prod_shoes",
                    smartReply: "نعم متوفر باللون الأسود والأبيض بمقاسات 40-44 وسعره 5200 دج.",
                    adaptedVoiceScript: "أيه خويا الصباط متوفر في الكحل والبيض، بـ خمس آلاف وميتين دينار.",
                    contextSummary: "Customer asked available colors for Sport Shoes",
                    reason: "Answered using Active Products Catalog variants",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    // Set fullAiManager ON with voice_only (even with voiceGenerator.enabled=false initially!)
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-full-ai",
          azureSpeechKey: "az-full-ai",
          azureSpeechRegion: "francecentral",
        },
        products: [
          {
            id: "prod_shoes",
            name: "Sport Shoes",
            price: 5200,
            variants: "Black, White / 40-44",
            description: "Lightweight running shoes",
            keywords: ["shoes", "صباط"],
            active: true,
            isDefault: true,
          },
        ],
        messaging: {
          smartFaqReplies: false,
          replyToGeneralMessages: false,
          voiceGenerator: {
            enabled: false,
            provider: "azure",
            useAiDarijaRewrite: false,
          },
          fullAiManager: {
            enabled: true,
            responseMode: "voice_only",
          },
        },
      }),
    });

    // 1. voice_only mode
    const resVoiceOnly = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "سلام واش الألوان اللي كاينين في الصباط؟" }),
      })
    ).json();

    assert.match(capturedPrompt, /FULL AI CONVERSATION MANAGER ACTIVE/);
    assert.match(capturedPrompt, /Black, White \/ 40-44/);
    assert.match(capturedPrompt, /Lightweight running shoes/);
    assert.equal(resVoiceOnly.replySteps.length, 1);
    assert.equal(resVoiceOnly.replySteps[0].type, "audio");
    assert.equal(resVoiceOnly.replySteps[0].ready, true);

    // 2. Switch to text_only mode
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messaging: { fullAiManager: { enabled: true, responseMode: "text_only" } } }),
    });
    const resTextOnly = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "والمقاسات؟" }),
      })
    ).json();
    assert.equal(resTextOnly.replySteps.length, 1);
    assert.equal(resTextOnly.replySteps[0].type, "text");

    // 3. Switch to both mode
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messaging: { fullAiManager: { enabled: true, responseMode: "both" } } }),
    });
    const resBoth = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "أوكي شكراً صحا" }),
      })
    ).json();
    assert.equal(resBoth.replySteps.length, 2);
    assert.equal(resBoth.replySteps[0].type, "text");
    assert.equal(resBoth.replySteps[1].type, "audio");
    assert.equal(resBoth.replySteps[1].ready, true);
  } finally {
    ctx.cleanup();
  }
});

test("Memorizes wilaya across conversation turns and never re-asks (screenshot scenario)", async () => {
  let callIndex = 0;
  const mockFetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes("generativelanguage.googleapis.com")) {
      callIndex += 1;
      const aiPayload =
        callIndex === 1
          ? {
              intent: "answer_smart",
              wilayaCode: null,
              matchedProductId: "prod_default",
              smartReply: "التوصيل متوفر إلى ولاية الجزائر العاصمة.",
              adaptedVoiceScript: "التوصيل متوفر للجزائر العاصمة",
              contextSummary: "Customer asked about Alger delivery",
              reason: "AI answered smart instead of delivery tariff",
            }
          : {
              intent: "ask_wilaya",
              wilayaCode: null,
              matchedProductId: "prod_default",
              smartReply: null,
              reason: "AI tried to re-ask wilaya",
            };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(aiPayload) }],
              },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected fetch URL: ${urlStr}`);
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-wilaya-mem",
        },
        messaging: {
          smartFaqReplies: true,
          fullAiManager: {
            enabled: true,
            responseMode: "text_only",
          },
        },
      }),
    });

    // Turn 1: Arabizi + typo "el tawsile l ager ?"
    const turn1 = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "whatsapp", text: "el tawsile l ager ?" }),
      })
    ).json();

    assert.match(turn1.analysis.reason, /Matched zone:.*\(16\)/);
    assert.match(turn1.replySteps[0].text, /450|300/);
    assert.equal(ctx.store.getKnownWilaya("whatsapp", "simulator")?.code, 16);

    // Turn 2: Arabizi delivery cost follow-up "chhalle el si3re ta3e el tawsile"
    const turn2 = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "whatsapp",
          text: "chhalle el si3re ta3e el tawsile",
        }),
      })
    ).json();

    assert.match(turn2.analysis.reason, /Matched zone:.*\(16\)/);
    assert.match(turn2.replySteps[0].text, /450|300/);
    assert.doesNotMatch(turn2.replySteps[0].text, /لأي ولاية/);
  } finally {
    ctx.cleanup();
  }
});

test("Greets with Salam only on first reply and fixes 'زوج آلاف'/'زوج مية' to ألفين/ميتين", async () => {
  let simStep = 0;
  const mockFetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.includes("generativelanguage.googleapis.com")) {
      // Gemini TTS audio response
      if (urlStr.includes("-tts")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "audio/L16;rate=24000",
                        data: Buffer.alloc(64, 3).toString("base64"),
                      },
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      simStep += 1;
      // Call 1: turn 1 ("salam") -> greeting reply
      if (simStep === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        intent: "general_reply",
                        generalReply: "وعليكم السلام ورحمة الله، مرحبا بك في My Store. واش راك حاب تستفسر عليه اليوم؟",
                        reason: "Customer greeted store",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      // Call 2: turn 2 ("hab chhal") -> price inquiry
      if (simStep === 2) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        intent: "send_voice_and_price",
                        matchedProductId: "prod_default",
                        reason: "Price inquiry",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      // Call 3: refineScriptForDarijaSpeech returns bad Gemini output ("سَلامْ... زُوجْ آلَافْ ... زُوجْ مْيَة")
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: "سَلامْ، مَرحبا بيكْ عَنْدِي فالمَحَلْ! سِعْرْ هاذْ المَنْتُوجْ هُوَ زُوجْ آلَافْ وخَمْسَمْيِتْ دِينَارْ، يَعْنِي زُوجْ مْيَة وخَمْسِينْ أَلْفْ، والتَّوْصِيلْ مْتَوَفَّرْ لِجَمِيعْ الوِلايَاتْ، مَرحبا بيكْ!",
                  },
                ],
              },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected URL: ${urlStr}`);
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pricing: { defaultPrice: 2500 },
        products: [{ id: "prod_default", name: "Test Product", price: 2500, isDefault: true, active: true }],
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-greeting-num",
        },
        messaging: {
          replyToGeneralMessages: true,
          voiceGenerator: {
            enabled: true,
            provider: "gemini",
            gender: "male",
            voiceId: "Puck",
            useAiDarijaRewrite: true,
          },
          fullAiManager: {
            enabled: true,
            responseMode: "both",
          },
        },
      }),
    });

    // Turn 1: customer says "salam" -> greeting is allowed on first reply
    const turn1 = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "whatsapp", text: "salam" }),
      })
    ).json();
    assert.match(turn1.replySteps[0].text, /وعليكم السلام/);

    // Turn 2: customer asks for price -> NO repeated Salam/Marhba AND no "زوج آلاف"/"زوج مية"
    const turn2 = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "whatsapp", text: "hab nchof chhal prix" }),
      })
    ).json();

    const textStep = turn2.replySteps.find((s) => s.type === "text");
    const audioStep = turn2.replySteps.find((s) => s.type === "audio");
    assert.ok(textStep);
    assert.ok(audioStep);
    assert.doesNotMatch(textStep.text, /مرحباً بك|سلام/);
    assert.match(textStep.text, /2500/);
    assert.doesNotMatch(audioStep.generatedScript, /^سَ?لام|^مَ?رحبا/);
    assert.doesNotMatch(audioStep.generatedScript, /زُ?وجْ?\s*آل|زُ?وجْ?\s*مْ?ي/);
    assert.match(audioStep.generatedScript, /أَ?لْ?فَ?يْ?ن/);
    assert.match(audioStep.generatedScript, /مِ?يتَ?يْ?ن/);
  } finally {
    ctx.cleanup();
  }
});

test("Skips thinkingConfig on lite models and retries on HTTP 400 INVALID_ARGUMENT", async () => {
  const seenBodies = [];
  const mockFetch = async (_url, opts = {}) => {
    const body = JSON.parse(opts.body || "{}");
    seenBodies.push(body);
    if (body?.generationConfig?.thinkingConfig) {
      return {
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            error: {
              code: 400,
              message: "Request contains an invalid argument.",
              status: "INVALID_ARGUMENT",
            },
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "send_voice_and_price",
                    matchedProductId: "prod_default",
                    reason: "Recovered cleanly without thinkingConfig",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    // 1. Default lite model skips thinkingConfig immediately (no 400)
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-400-test",
          geminiModel: "gemini-3.5-flash-lite",
        },
        messaging: {
          voiceGenerator: { enabled: false },
          intentModes: { priceInquiry: "text_only" },
        },
      }),
    });

    const liteRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "شحال السعر؟" }),
      })
    ).json();
    assert.equal(liteRes.analysis.provider, "gemini:gemini-3.5-flash-lite");
    assert.equal(seenBodies[0].generationConfig.thinkingConfig, undefined);

    // 2. Non-lite model that rejects thinkingConfig with generic INVALID_ARGUMENT retries and succeeds
    seenBodies.length = 0;
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          geminiModel: "gemini-3.8-flash",
        },
      }),
    });
    const flashRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "كم الثمن؟" }),
      })
    ).json();
    assert.equal(flashRes.analysis.provider, "gemini:gemini-3.8-flash");
    assert.equal(seenBodies.length, 2);
    assert.ok(seenBodies[0].generationConfig.thinkingConfig);
    assert.equal(seenBodies[1].generationConfig.thinkingConfig, undefined);
  } finally {
    ctx.cleanup();
  }
});

test("Surfaces clear voice diagnostics when TTS key exists but Voice Generator is OFF or TTS fails", async () => {
  const mockFetch = async (url) => {
    if (String(url).includes("-tts")) {
      return {
        ok: false,
        status: 400,
        text: async () => "Invalid argument in TTS request",
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "send_voice_and_price",
                    matchedProductId: "prod_default",
                    reason: "Price inquiry",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    const testAudioDir = path.join(path.dirname(ctx.configPath), "audio");
    fs.rmSync(path.join(testAudioDir, "default.mp3"), { force: true });
    fs.rmSync(path.join(testAudioDir, "bag.mp3"), { force: true });

    // 1. Gemini key present, Voice Generator OFF, no static audio
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-diag-test",
        },
        messaging: {
          voiceGenerator: { enabled: false },
          intentModes: { priceInquiry: "default" },
        },
      }),
    });

    const offRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "شحال السعر؟" }),
      })
    ).json();
    const offAudio = offRes.replySteps.find((s) => s.type === "audio");
    assert.ok(offAudio);
    assert.equal(offAudio.ready, false);
    assert.match(offAudio.error, /AI Voice Generator is OFF/);

    // 2. Voice Generator ON + TTS HTTP 400 (no static audio) -> surfaces real TTS error, not "not configured"
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging: {
          voiceGenerator: { enabled: true, useAiDarijaRewrite: false, fallbackToStaticVoice: true },
        },
      }),
    });
    const failRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "كم الثمن؟" }),
      })
    ).json();
    const failAudio = failRes.replySteps.find((s) => s.type === "audio");
    assert.ok(failAudio);
    assert.equal(failAudio.ready, false);
    assert.match(failAudio.error, /Gemini TTS HTTP 400/);
  } finally {
    ctx.cleanup();
  }
});

test("Fails over from Azure HTTP 401 to Gemini TTS in auto mode and converts delivery answer_smart without wilaya to ask_wilaya", async () => {
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes("tts.speech.microsoft.com")) {
      return {
        ok: false,
        status: 401,
        text: async () => "Unauthorized",
      };
    }
    if (u.includes("-tts")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/L16;rate=24000",
                      data: Buffer.alloc(64, 7).toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: "answer_smart",
                    wilayaCode: null,
                    smartReply: "يرجى إخبارنا بولايتك لمعرفة السعر الدقيق للتوصيل.",
                    reason: "AI returned answer_smart instead of ask_wilaya",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          aiProvider: "gemini",
          geminiApiKey: "gem-failover-ok",
          azureSpeechKey: "bad-azure-401",
          azureSpeechRegion: "francecentral",
        },
        messaging: {
          voiceGenerator: {
            enabled: true,
            provider: "auto",
            useAiDarijaRewrite: false,
          },
          intentModes: {
            askWilaya: "both",
            deliveryTariff: "text_only",
          },
        },
      }),
    });

    // 1. "سعر التوصيل" -> converts answer_smart to ask_wilaya AND fails over Azure 401 -> Gemini TTS
    const askRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "whatsapp", text: "سعر التوصيل" }),
      })
    ).json();
    const askText = askRes.replySteps.find((s) => s.type === "text");
    const askAudio = askRes.replySteps.find((s) => s.type === "audio");
    assert.ok(askText);
    assert.match(askText.text, /لأي ولاية/);
    assert.ok(askAudio);
    assert.equal(askAudio.ready, true);
    assert.equal(askAudio.ttsProvider, "gemini");

    // 2. Follow-up "وهران" hits awaitingWilaya -> sends Oran delivery tariff immediately
    const oranRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "whatsapp", text: "وهران" }),
      })
    ).json();
    assert.match(oranRes.analysis.reason, /Matched zone:.*\(31\)/);
    assert.match(oranRes.replySteps[0].text, /وهران/);

    // 3. Even when provider is explicitly set to "azure" and returns 401, fails over to Gemini TTS
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging: {
          voiceGenerator: { enabled: true, provider: "azure", useAiDarijaRewrite: false },
          intentModes: { askWilaya: "both" },
        },
      }),
    });
    const explicitFailoverRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "instagram", text: "سعر التوصيل" }),
      })
    ).json();
    const explicitAudio = explicitFailoverRes.replySteps.find((s) => s.type === "audio");
    assert.ok(explicitAudio);
    assert.equal(explicitAudio.ready, true);
    assert.equal(explicitAudio.ttsProvider, "gemini");
  } finally {
    ctx.cleanup();
  }
});

test("Delivery Company API live tracking, order timeline card, and Simulator track_order replies", async () => {
  let courierStatusStage = "en_livraison";
  const courierRequests = [];
  const mockFetch = async (url, opts = {}) => {
    courierRequests.push({ url, headers: opts.headers || {} });
    if (String(url).includes("/api/v1/get/wilayas")) {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify([{ code: 16, name: "Alger" }]),
      };
    }
    if (String(url).includes("/api/v1/get/orders")) {
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: [
              {
                tracking: "UC56831",
                status: courierStatusStage,
                last_status_detail:
                  courierStatusStage === "livré"
                    ? "Delivered to recipient."
                    : "Expected between 2 PM - 4 PM today.",
                updated_at: "2026-12-19T10:30:00Z",
              },
            ],
          }),
      };
    }
    if (String(url).includes("graph.facebook.com")) {
      return { ok: true, status: 200, json: async () => ({ message_id: "m_track_1" }) };
    }
    throw new Error(`Unexpected external fetch: ${url}`);
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    // 1. Save Delivery Company API config & test connection
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          metaPageAccessToken: "fb-test-token",
          courierApi: {
            enabled: true,
            provider: "dhd_ecotrack",
            courierName: "DHD Livraison",
            baseUrl: "https://courier.example.com",
            trackingUrlTemplate: "{baseUrl}/api/v1/get/orders?tracking={tracking}",
            apiToken: "courier-secret-tok",
            autoNotifyCustomer: true,
          },
        },
        products: [
          {
            id: "prod_sneaker",
            name: "Men's Sneaker",
            price: 2950,
            variants: "Navy Blue - UK 9",
            imageUrl: "https://example.com/sneaker.png",
            isDefault: true,
          },
        ],
      }),
    });

    const testRes = await (
      await fetch(`${ctx.baseUrl}/api/integrations/courier/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    ).json();
    assert.equal(testRes.ok, true);
    assert.match(testRes.message, /DHD Livraison/);

    // Check secret stripping on export
    const exported = await (await fetch(`${ctx.baseUrl}/api/config/export`)).json();
    assert.equal(exported.integrations.courierApi.apiToken, "");

    // 2. Create tracked order via API (auto-fetches live courier status -> out_for_delivery)
    const createOrderRes = await (
      await fetch(`${ctx.baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Priya",
          phone: "0550998877",
          wilaya: "Alger",
          channel: "facebook",
          senderId: "fb_user_track_1",
          productId: "prod_sneaker",
          productName: "Men's Sneaker",
          variant: "Navy Blue - UK 9",
          qty: 1,
          price: 2950,
          trackingNumber: "#UC56831",
        }),
      })
    ).json();
    assert.equal(createOrderRes.ok, true);
    assert.equal(createOrderRes.order.status, "out_for_delivery");
    assert.equal(createOrderRes.tracking.statusKey, "out_for_delivery");
    assert.equal(createOrderRes.tracking.statusTitle, "In Transit");
    assert.equal(createOrderRes.tracking.steps.length, 4);
    assert.equal(createOrderRes.tracking.steps[0].state, "done");
    assert.equal(createOrderRes.tracking.steps[1].state, "done");
    assert.equal(createOrderRes.tracking.steps[2].state, "active");
    assert.equal(createOrderRes.tracking.steps[3].state, "pending");
    assert.equal(createOrderRes.tracking.product.imageUrl, "https://example.com/sneaker.png");

    // 3. Simulator inquiry returns both text message AND visual tracking_card step
    const simTrackRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "whatsapp",
          text: "وين وصلت طلبيتي؟ #UC56831",
        }),
      })
    ).json();
    const textStep = simTrackRes.replySteps.find((s) => s.type === "text");
    const cardStep = simTrackRes.replySteps.find((s) => s.type === "tracking_card");
    assert.ok(textStep);
    assert.match(textStep.text, /#UC56831/);
    assert.ok(cardStep);
    assert.equal(cardStep.tracking.statusKey, "out_for_delivery");
    assert.equal(cardStep.tracking.product.name, "Men's Sneaker");

    // 4. Advance courier to Delivered and sync + notify customer via /api/orders/:id/track
    courierStatusStage = "livré";
    const trackUpdateRes = await (
      await fetch(`${ctx.baseUrl}/api/orders/${createOrderRes.order.id}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifyCustomer: true }),
      })
    ).json();
    assert.equal(trackUpdateRes.order.status, "delivered");
    assert.equal(trackUpdateRes.tracking.statusKey, "delivered");
    assert.equal(trackUpdateRes.tracking.steps[3].state, "done");
    assert.equal(trackUpdateRes.notified, true);
    assert.match(trackUpdateRes.message, /Delivered!/);
  } finally {
    ctx.cleanup();
  }
});

test("POST /api/simulate/voice accepts live microphone audio/webm multipart upload", async () => {
  const ctx = setupTestServer({
    fetchFn: async (url) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        understood: true,
                        clarity: "clear",
                        language: "darija",
                        gender: "male",
                        transcript: "وين وصلت طلبيتي #UC56831",
                        meaningSummary: "Customer asking for order tracking status",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: { geminiApiKey: "fake-gemini-key" },
      }),
    });

    await fetch(`${ctx.baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Yacine",
        phone: "0551223344",
        trackingNumber: "#UC56831",
        status: "shipped",
      }),
    });

    const form = new FormData();
    form.append("channel", "instagram");
    form.append(
      "audio",
      new Blob([Buffer.alloc(256, 7)], { type: "audio/webm" }),
      "mic-voice.webm"
    );

    const res = await fetch(`${ctx.baseUrl}/api/simulate/voice`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.voiceListener.understood, true);
    assert.match(data.voiceListener.transcript, /#UC56831/);
    assert.ok(data.replySteps.some((s) => s.type === "tracking_card"));
  } finally {
    ctx.cleanup();
  }
});

test("Voice listener disables Gemini thinkingBudget and completes text reply in a single Gemini pass", async () => {
  const geminiBodies = [];
  const ctx = setupTestServer({
    fetchFn: async (url, opts = {}) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        const body = JSON.parse(opts.body);
        geminiBodies.push(body);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        understood: true,
                        clarity: "clear",
                        language: "darija",
                        gender: "female",
                        transcript: "السلام شحال يدير هاد السبرديلة",
                        intent: "send_voice_and_price",
                        adaptedVoiceScript: "سلام السعر الفين و تسعمية و خمسين",
                        confidence: 0.96,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          geminiApiKey: "fake-gem-key",
          geminiModel: "gemini-3.8-flash",
        },
        messaging: {
          voiceGenerator: { enabled: false },
          intentModes: { priceInquiry: "text_only" },
        },
      }),
    });

    const form = new FormData();
    form.append("channel", "whatsapp");
    form.append(
      "audio",
      new Blob([Buffer.alloc(256, 9)], { type: "audio/webm" }),
      "fast-mic.webm"
    );

    const res = await fetch(`${ctx.baseUrl}/api/simulate/voice`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(geminiBodies.length, 1);
    assert.deepEqual(geminiBodies[0].generationConfig.thinkingConfig, { thinkingBudget: 0 });
    assert.equal(data.analysis.provider, "voice-single-pass");
    assert.equal(data.analysis.isPriceInquiry, true);
    assert.ok(data.replySteps.some((s) => s.type === "text"));
  } finally {
    ctx.cleanup();
  }
});

test("Voice listener API/timeout errors do not increment unclear counter or mute next clear voice note", async () => {
  let failAllGeminiCalls = true;
  const ctx = setupTestServer({
    fetchFn: async (url) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        if (failAllGeminiCalls) {
          const err = new Error("The operation was aborted due to timeout");
          err.name = "TimeoutError";
          throw err;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        understood: true,
                        clarity: "clear",
                        language: "darija",
                        gender: "male",
                        transcript: "شحال السعر؟",
                        intent: "send_voice_and_price",
                        confidence: 0.95,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
  });

  try {
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: { geminiApiKey: "gem-timeout-test" },
        messaging: {
          voiceGenerator: { enabled: false },
          intentModes: { priceInquiry: "text_only" },
        },
      }),
    });

    const makeForm = () => {
      const f = new FormData();
      f.append("channel", "instagram");
      f.append("audio", new Blob([Buffer.alloc(256, 5)], { type: "audio/webm" }), "mic.webm");
      return f;
    };

    const errRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate/voice`, { method: "POST", body: makeForm() })
    ).json();
    assert.equal(errRes.analysis.voiceError, true);
    assert.match(errRes.replySteps[0].text, /Voice listener error/);

    // Next clear voice must answer immediately without getting muted by prior timeout!
    failAllGeminiCalls = false;
    const okRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate/voice`, { method: "POST", body: makeForm() })
    ).json();
    assert.equal(okRes.analysis.isPriceInquiry, true);
    assert.equal(okRes.analysis.provider, "voice-single-pass");
  } finally {
    ctx.cleanup();
  }
});

test("SaaS Auth: Owner setup locks APIs, guests test Simulator & order COD/BaridiMob (WhatsApp 0652333066), clients cannot access Integrations", async () => {
  const ctx = setupTestServer();
  try {
    // 1. Before setup, visitor can inspect public store & test Simulator
    const meGuest0 = await (await fetch(`${ctx.baseUrl}/api/auth/me`)).json();
    assert.equal(meGuest0.authenticated, false);
    assert.equal(meGuest0.role, "guest");
    assert.equal(meGuest0.hasAdminConfigured, false);

    // 2. Owner sets Admin Password + saves secret Gemini/Meta API keys
    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "owner", password: "OwnerPass!2026" }),
    });
    assert.equal(setupRes.status, 200);
    const setupData = await setupRes.json();
    assert.equal(setupData.role, "admin");
    assert.ok(setupData.token);
    const adminToken = setupData.token;

    // Duplicate setup-admin must be rejected (403)
    const dupSetupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "hacker", password: "hacked" }),
    });
    assert.equal(dupSetupRes.status, 403);

    // Owner configures product price & sensitive API secrets
    const cfgSaveRes = await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": adminToken },
      body: JSON.stringify({
        integrations: {
          geminiApiKey: "SECRET-GEMINI-KEY-1234",
          metaPageAccessToken: "SECRET-META-TOKEN-9999",
        },
        products: [
          { id: "prod_ayma", name: "AY-MA Pro", price: 3200, isDefault: true, active: true, keywords: ["prix", "سعر"] },
        ],
        auth: {
          hideIntegrationsForClients: true,
          publicDemoEnabled: true,
          baridiMobWhatsapp: "0652333066",
        },
      }),
    });
    assert.equal(cfgSaveRes.status, 200);

    // 3. Unauthenticated guest MUST get 401 on /api/config, /api/users, /api/integrations/*
    assert.equal((await fetch(`${ctx.baseUrl}/api/config`)).status, 401);
    assert.equal((await fetch(`${ctx.baseUrl}/api/users`)).status, 401);
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/integrations/test`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target: "gemini" }) })).status,
      401
    );

    // 4. Unauthenticated guest CAN still test Simulator & load Public Store
    const storeRes = await (await fetch(`${ctx.baseUrl}/api/public/store`)).json();
    assert.equal(storeRes.products[0].price, 3200);
    assert.equal(storeRes.checkout.baridiMobWhatsapp, "0652333066");
    assert.ok(Array.isArray(storeRes.tariffs) && storeRes.tariffs.length >= 48);

    const simRes = await fetch(`${ctx.baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "chhal prix ?", channel: "messenger" }),
    });
    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.analysis.isPriceInquiry, true);

    // 5. Guest places a COD Home order and a BaridiMob Desk order -> generates WhatsApp 0652333066 link
    const badOrderRes = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ali", phone: "0550112233", wilayaCode: 16, commune: "" }),
    });
    assert.equal(badOrderRes.status, 400);

    const codRes = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: "prod_ayma",
        qty: 1,
        name: "Karim Mansouri",
        phone: "0550123456",
        wilayaCode: 16,
        commune: "Bab Ezzouar",
        deliveryType: "home",
        paymentMethod: "cod",
      }),
    });
    assert.equal(codRes.status, 201);
    const codData = await codRes.json();
    assert.equal(codData.order.paymentMethod, "cod");
    assert.equal(codData.order.deliveryType, "home");
    assert.equal(codData.order.commune, "Bab Ezzouar");
    assert.equal(codData.order.productSubtotal, 3200);
    assert.ok(codData.order.totalPrice >= 3200);

    const baridiRes = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: "prod_ayma",
        qty: 1,
        name: "Sara Belkacem",
        phone: "0661987654",
        wilayaCode: 31,
        commune: "Bir El Djir",
        deliveryType: "desk",
        paymentMethod: "baridi_mob",
      }),
    });
    assert.equal(baridiRes.status, 201);
    const baridiData = await baridiRes.json();
    assert.equal(baridiData.order.paymentMethod, "baridi_mob");
    assert.equal(baridiData.order.deliveryType, "desk");
    assert.equal(baridiData.whatsappNumber, "0652333066");
    assert.match(baridiData.whatsappUrl, /^https:\/\/wa\.me\/213652333066\?text=/);
    assert.match(decodeURIComponent(baridiData.whatsappUrl), /BaridiMob/i);
    assert.match(decodeURIComponent(baridiData.whatsappUrl), /Bir El Djir/);

    // 6. Owner creates a client username + password (integrations hidden by default)
    const createUserRes = await fetch(`${ctx.baseUrl}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": adminToken },
      body: JSON.stringify({
        username: "sara_shop",
        password: "ClientPass99",
        displayName: "Sara Boutique",
        phone: "0661987654",
        notes: "Paid BaridiMob - Oran",
        canViewIntegrations: false,
      }),
    });
    assert.equal(createUserRes.status, 201);
    const createdUser = (await createUserRes.json()).user;
    assert.equal(createdUser.username, "sara_shop");
    assert.equal(createdUser.canViewIntegrations, false);

    // 7. Client logs in with username & password
    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "sara_shop", password: "ClientPass99" }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.role, "customer");
    assert.equal(loginData.canViewIntegrations, false);
    const clientToken = loginData.token;

    // Client /api/config returns stripped secrets (never leaks Gemini/Meta keys!)
    const clientCfg = await (
      await fetch(`${ctx.baseUrl}/api/config`, { headers: { "x-auth-token": clientToken } })
    ).json();
    assert.notEqual(clientCfg.integrations.geminiApiKey, "SECRET-GEMINI-KEY-1234");
    assert.equal(clientCfg.integrations.geminiApiKey, "");
    assert.equal(clientCfg.integrations.metaPageAccessToken, "");

    // Client gets 403 Forbidden on /api/users, /api/integrations/*, and /api/config/export?includeSecrets=true
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/users`, { headers: { "x-auth-token": clientToken } })).status,
      403
    );
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/integrations/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ target: "gemini" }),
      })).status,
      403
    );

    // Client gets 403 Forbidden on /api/orders and /api/logs (Owner-only)
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/orders`, { headers: { "x-auth-token": clientToken } })).status,
      403
    );
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/logs`, { headers: { "x-auth-token": clientToken } })).status,
      403
    );

    // 8. Pausing the client account prevents future login (403)
    await fetch(`${ctx.baseUrl}/api/users/${createdUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-auth-token": adminToken },
      body: JSON.stringify({ active: false }),
    });
    const pausedLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "sara_shop", password: "ClientPass99" }),
    });
    assert.equal(pausedLogin.status, 403);
  } finally {
    ctx.cleanup();
  }
});

test("AY-MA product info in simulator, all 1541 Algerian communes + DHD Stop Desk filtering, and security hardening", async () => {
  const ctx = setupTestServer();
  try {
    // 1. Security headers + guest canViewIntegrations: false even before setup
    const meRes = await fetch(`${ctx.baseUrl}/api/auth/me`);
    assert.equal(meRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(meRes.headers.get("x-frame-options"), "DENY");
    assert.equal(meRes.headers.get("x-powered-by"), null);
    assert.match(meRes.headers.get("content-security-policy") || "", /default-src 'self'/);
    const meData = await meRes.json();
    assert.equal(meData.canViewIntegrations, false);

    // 2. Default catalog & AY-MA product info in simulator (works even without AI key!)
    const storeData = await (await fetch(`${ctx.baseUrl}/api/public/store`)).json();
    assert.equal(storeData.brand.storeName, "AY-MA");
    assert.equal(storeData.products[0].name, "AY-MA Standard (1 Mois)");
    assert.equal(storeData.products[0].price, 3900);
    assert.equal(storeData.tariffs.length, 58);

    const infoArRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "معلومات على AY-MA", channel: "instagram" }),
      })
    ).json();
    assert.match(infoArRes.analysis.reason, /AY-MA \/ product information/);
    assert.match(infoArRes.replySteps[0].text, /AY-MA/);
    assert.match(infoArRes.replySteps[0].text, /3900/);
    assert.match(infoArRes.replySteps[0].text, /0652333066/);

    const infoFrRes = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "C'est quoi AY-MA ?", channel: "facebook" }),
      })
    ).json();
    assert.match(infoFrRes.analysis.reason, /AY-MA \/ product information/);
    assert.match(infoFrRes.replySteps[0].text, /AY-MA/);

    // 3. All 1541 Algerian communes + DHD Stop Desk filtering & order validation
    const allComm = await (await fetch(`${ctx.baseUrl}/api/public/communes`)).json();
    assert.equal(allComm.total, 1541);

    const algerHome = await (
      await fetch(`${ctx.baseUrl}/api/public/communes?wilayaCode=16&deliveryType=home`)
    ).json();
    const algerDesk = await (
      await fetch(`${ctx.baseUrl}/api/public/communes?wilayaCode=16&deliveryType=desk`)
    ).json();
    assert.equal(algerHome.total, 57);
    assert.equal(algerDesk.total, 16);
    assert.ok(algerDesk.communes.every((c) => c.hasDhdDesk === true));
    assert.ok(algerDesk.communes.some((c) => c.name === "Bab Ezzouar"));

    const bbmDesk = await (
      await fetch(`${ctx.baseUrl}/api/public/communes?wilayaCode=50&deliveryType=desk`)
    ).json();
    assert.equal(bbmDesk.total, 0);

    // Non-desk commune in Alger must be rejected for Stop Desk delivery
    const badDeskOrder = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: "prod_default",
        qty: 1,
        name: "Yacine Test",
        phone: "0550112233",
        wilayaCode: 16,
        commune: "Mahelma",
        deliveryType: "desk",
        paymentMethod: "cod",
      }),
    });
    assert.equal(badDeskOrder.status, 400);

    // Valid DHD Stop Desk commune in Alger succeeds
    const okDeskOrder = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: "prod_default",
        qty: 1,
        name: "Yacine Test",
        phone: "0550112233",
        wilayaCode: 16,
        commune: "Bab Ezzouar",
        deliveryType: "desk",
        paymentMethod: "cod",
      }),
    });
    assert.equal(okDeskOrder.status, 201);

    // 4. Weak password rejected (< 6 chars), cookie set on setup, and logout revokes JTI immediately
    const weakRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "owner", password: "123" }),
    });
    assert.equal(weakRes.status, 400);

    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "owner", password: "StrongPassword123!" }),
    });
    assert.equal(setupRes.status, 200);
    const setCookie = setupRes.headers.get("set-cookie") || "";
    assert.match(setCookie, /ayma_session=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    const { token } = await setupRes.json();

    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/config`, { headers: { "x-auth-token": token } })).status,
      200
    );

    // Logout revokes token server-side immediately
    await fetch(`${ctx.baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { "x-auth-token": token },
    });
    assert.equal(
      (await fetch(`${ctx.baseUrl}/api/config`, { headers: { "x-auth-token": token } })).status,
      401
    );

    // 5. Brute-force login rate limiter returns 429 after repeated failures
    let saw429 = false;
    for (let i = 0; i < 16; i += 1) {
      const r = await fetch(`${ctx.baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "owner", password: "wrong-password" }),
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true);
  } finally {
    ctx.cleanup();
  }
});

test("Multi-tenant client isolation: new clients get blank APIs, never inherit Owner or env keys, and use dedicated webhooks", async () => {
  const seenUrls = [];
  const mockFetch = async (url, options = {}) => {
    seenUrls.push({ url, headers: options.headers, body: options.body });
    if (String(url).includes("generativelanguage.googleapis.com")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ message_id: "mid_tenant_1" }),
    };
  };

  const ctx = setupTestServer({
    fetchFn: mockFetch,
    envOverrides: {
      GEMINI_API_KEY: "OWNER-ENV-GEMINI-KEY",
      OPENAI_API_KEY: "OWNER-ENV-OPENAI-KEY",
      META_PAGE_ACCESS_TOKEN: "OWNER-ENV-META-TOKEN",
    },
  });

  try {
    // 1. Setup Owner Admin & configure Owner's own store API keys
    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "owner", password: "OwnerPassword123!" }),
    });
    const { token: ownerToken } = await setupRes.json();

    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({
        brand: { storeName: "AY-MA Owner Store" },
        integrations: {
          geminiApiKey: "OWNER-CFG-GEMINI-SECRET",
          metaPageAccessToken: "OWNER-CFG-META-TOKEN",
          courierApi: { enabled: true, apiId: "OWN_ID", apiToken: "OWN_TOKEN" },
        },
      }),
    });

    // 2. Owner creates Client A ("karim_shop") without passing canViewIntegrations -> defaults to true
    const c1Res = await fetch(`${ctx.baseUrl}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({
        username: "karim_shop",
        password: "KarimPass123!",
        displayName: "Karim Store",
      }),
    });
    assert.equal(c1Res.status, 201);
    const c1Data = await c1Res.json();
    assert.equal(c1Data.user.canViewIntegrations, true);
    assert.equal(c1Data.tenant.webhookPath, "/webhook/u/karim_shop");

    // 3. Karim logs in -> his /api/status & /api/config have ZERO Owner API keys & ZERO env keys!
    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "karim_shop", password: "KarimPass123!" }),
    });
    const { token: karimToken, canViewIntegrations } = await loginRes.json();
    assert.equal(canViewIntegrations, true);

    const kStatus = await (
      await fetch(`${ctx.baseUrl}/api/status`, { headers: { "x-auth-token": karimToken } })
    ).json();
    assert.equal(kStatus.scope.isTenant, true);
    assert.equal(kStatus.scope.webhookPath, "/webhook/u/karim_shop");
    assert.equal(kStatus.integrations.geminiConfigured, false);
    assert.equal(kStatus.integrations.openaiConfigured, false);
    assert.equal(kStatus.integrations.facebookTokenConfigured, false);
    assert.equal(kStatus.integrations.courierApiConfigured, false);

    const kCfg = await (
      await fetch(`${ctx.baseUrl}/api/config`, { headers: { "x-auth-token": karimToken } })
    ).json();
    assert.equal(kCfg.integrations.geminiApiKey, "");
    assert.equal(kCfg.integrations.metaPageAccessToken, "");
    assert.equal(kCfg.integrations.courierApi.apiToken, "");
    assert.equal(kCfg.products.length, 0);
    assert.equal(kCfg.messaging.storeKnowledge, "");
    assert.equal(kCfg.messaging.priceReplyText, "");
    assert.equal(kCfg.messaging.generalReplyText, "");
    assert.equal(kCfg.delivery.courierName, "");

    // Client adds his OWN product cleanly
    const addProdRes = await fetch(`${ctx.baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": karimToken },
      body: JSON.stringify({ name: "Karim Sneakers", price: 4200, isDefault: true }),
    });
    assert.equal(addProdRes.status, 200);
    const addProdData = await addProdRes.json();
    assert.equal(addProdData.products.length, 1);
    assert.equal(addProdData.products[0].name, "Karim Sneakers");

    // Client customizes his OWN delivery pricing (les prix de livraison) without affecting Owner
    const dupOwnerRes = await fetch(`${ctx.baseUrl}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({ username: "owner", password: "SomePassword123!" }),
    });
    assert.equal(dupOwnerRes.status, 400);

    await fetch(`${ctx.baseUrl}/api/tariffs`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": karimToken },
      body: JSON.stringify({ code: 16, homePrice: 600, deskPrice: 350, available: true }),
    });
    const kTariffs = await (
      await fetch(`${ctx.baseUrl}/api/tariffs`, { headers: { "x-auth-token": karimToken } })
    ).json();
    const oTariffs = await (
      await fetch(`${ctx.baseUrl}/api/tariffs`, { headers: { "x-auth-token": ownerToken } })
    ).json();
    assert.equal(kTariffs.tariffs.find((t) => t.code === 16).homePrice, 600);
    assert.equal(kTariffs.tariffs.find((t) => t.code === 16).deskPrice, 350);
    assert.equal(oTariffs.tariffs.find((t) => t.code === 16).homePrice, 450);
    assert.equal(oTariffs.tariffs.find((t) => t.code === 16).deskPrice, 300);

    // Testing Gemini as Karim without entering HIS key returns "Gemini API key is empty" (never falls back to Owner's!)
    const kGeminiEmptyTest = await (
      await fetch(`${ctx.baseUrl}/api/integrations/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": karimToken },
        body: JSON.stringify({ target: "gemini" }),
      })
    ).json();
    assert.equal(kGeminiEmptyTest.ok, false);
    assert.match(kGeminiEmptyTest.error, /empty/i);

    // 4. Karim saves his OWN API key & verifies ONLY his key is sent on test, and Owner stays untouched
    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": karimToken },
      body: JSON.stringify({
        brand: { storeName: "Karim Boutique DZ" },
        integrations: {
          geminiApiKey: "KARIM-OWN-GEMINI-KEY",
          metaVerifyToken: "karim_verify_123",
          metaPageAccessToken: "KARIM-META-TOKEN",
        },
      }),
    });

    const kGeminiOwnTest = await (
      await fetch(`${ctx.baseUrl}/api/integrations/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": karimToken },
        body: JSON.stringify({ target: "gemini" }),
      })
    ).json();
    assert.equal(kGeminiOwnTest.ok, true);
    assert.ok(seenUrls.some((c) => c.url.includes("KARIM-OWN-GEMINI-KEY")));
    assert.ok(!seenUrls.some((c) => c.url.includes("OWNER-ENV-GEMINI-KEY")));
    assert.ok(!seenUrls.some((c) => c.url.includes("OWNER-CFG-GEMINI-SECRET")));

    const ownerCfgCheck = await (
      await fetch(`${ctx.baseUrl}/api/config`, { headers: { "x-auth-token": ownerToken } })
    ).json();
    assert.equal(ownerCfgCheck.brand.storeName, "AY-MA Owner Store");
    assert.equal(ownerCfgCheck.integrations.geminiApiKey, "OWNER-CFG-GEMINI-SECRET");
    assert.notEqual(ownerCfgCheck.products[0].name, "Karim Sneakers");

    // 5. Dedicated tenant webhook GET verification & POST isolation + client cannot view Owner /api/orders
    const whVerify = await fetch(
      `${ctx.baseUrl}/webhook/u/karim_shop?hub.mode=subscribe&hub.verify_token=karim_verify_123&hub.challenge=9911`
    );
    assert.equal(whVerify.status, 200);
    assert.equal(await whVerify.text(), "9911");

    const whPost = await fetch(`${ctx.baseUrl}/webhook/u/karim_shop`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ayma-sync": "true" },
      body: JSON.stringify({
        object: "page",
        entry: [
          {
            id: "page_karim",
            messaging: [
              {
                sender: { id: "buyer_k1" },
                recipient: { id: "page_karim" },
                message: { mid: "mid_k1", text: "Amine 0551223344 Oran" },
              },
            ],
          },
        ],
      }),
    });
    assert.equal(whPost.status, 200);

    const kOrdersRes = await fetch(`${ctx.baseUrl}/api/orders`, {
      headers: { "x-auth-token": karimToken },
    });
    const oOrders = await (
      await fetch(`${ctx.baseUrl}/api/orders`, { headers: { "x-auth-token": ownerToken } })
    ).json();
    assert.equal(kOrdersRes.status, 403);
    assert.equal(oOrders.orders.length, 0);
  } finally {
    ctx.cleanup();
  }
});

test("Instant order notifications: Telegram and Webhook alerts dispatch on public order and /api/alerts/test", async () => {
  const alertCalls = [];
  const mockFetch = async (url, options = {}) => {
    alertCalls.push({ url: String(url), body: JSON.parse(options.body || "{}") });
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };

  const ctx = setupTestServer({ fetchFn: mockFetch });
  try {
    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "owner", password: "OwnerPassword123!" }),
    });
    const { token: ownerToken } = await setupRes.json();

    // Save Telegram & Custom Webhook alerts
    const saveAlerts = await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({
        alerts: {
          telegramBotToken: "123456:TEST_BOT_TOKEN",
          telegramChatId: "99887766",
          webhookUrl: "https://hooks.example.test/ayma-orders",
          browserSoundEnabled: true,
        },
      }),
    });
    assert.equal(saveAlerts.status, 200);

    // 1. Test Alert Endpoint
    const testRes = await fetch(`${ctx.baseUrl}/api/alerts/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({}),
    });
    assert.equal(testRes.status, 200);
    const testJson = await testRes.json();
    assert.equal(testJson.ok, true);
    assert.deepEqual(testJson.channels, ["telegram", "webhook"]);
    assert.equal(alertCalls.length, 2);

    // 2. Public storefront COD order automatically triggers Telegram + Webhook alerts
    alertCalls.length = 0;
    const orderRes = await fetch(`${ctx.baseUrl}/api/public/order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Yassine B.",
        phone: "0554112233",
        wilayaCode: 16,
        commune: "Bab Ezzouar",
        deliveryType: "desk",
        paymentMethod: "cod",
      }),
    });
    assert.equal(orderRes.status, 201);

    // Allow microtask/fetch promise tick to resolve
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(alertCalls.length, 2);
    const tgCall = alertCalls.find((c) => c.url.includes("api.telegram.org"));
    const whCall = alertCalls.find((c) => c.url.includes("hooks.example.test"));
    assert.ok(tgCall);
    assert.equal(tgCall.body.chat_id, "99887766");
    assert.match(tgCall.body.text, /Yassine B\./);
    assert.match(tgCall.body.text, /0554112233/);
    assert.ok(whCall);
    assert.equal(whCall.body.event, "new_order");
    assert.equal(whCall.body.order.commune, "Bab Ezzouar");
  } finally {
    ctx.cleanup();
  }
});

test("Empty client account flows, role enforcement (/api/alerts/test, /api/toggle, /api/voice), and tenant media isolation", async () => {
  const ctx = setupTestServer();
  try {
    // 1. Setup Owner with secret keys & courier name
    const setupRes = await fetch(`${ctx.baseUrl}/api/auth/setup-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "aymen_barkat", password: "OwnerSecret2026" }),
    });
    assert.equal(setupRes.status, 200);
    const { token: ownerToken } = await setupRes.json();

    await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({
        brand: { storeName: "Owner Brand" },
        delivery: { courierName: "Owner Secret Courier" },
        integrations: {
          geminiApiKey: "OWNER-ONLY-GEMINI",
          metaPageAccessToken: "OWNER-ONLY-META",
        },
        alerts: {
          telegramBotToken: "123:OWNER_TG",
          telegramChatId: "111222",
          webhookUrl: "https://owner.example.test/hook",
        },
      }),
    });

    // 2. Create brand-new client with canViewIntegrations=false (empty workspace)
    const userRes = await fetch(`${ctx.baseUrl}/api/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": ownerToken },
      body: JSON.stringify({
        username: "empty_client",
        password: "ClientPass123",
        displayName: "Empty Client Shop",
        canViewIntegrations: false,
      }),
    });
    assert.equal(userRes.status, 201);
    const { tenant } = await userRes.json();

    const loginRes = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "empty_client", password: "ClientPass123" }),
    });
    assert.equal(loginRes.status, 200);
    const { token: clientToken, role, canViewIntegrations } = await loginRes.json();
    assert.equal(role, "customer");
    assert.equal(canViewIntegrations, false);

    // 3. Role restrictions: client is blocked (403) on Owner-only endpoints including /api/alerts/test and /api/tracking/*
    for (const [method, url] of [
      ["GET", "/api/users"],
      ["GET", "/api/orders"],
      ["GET", "/api/logs"],
      ["GET", "/api/tracking/UC12345"],
      ["POST", "/api/alerts/test"],
    ]) {
      const r = await fetch(`${ctx.baseUrl}${url}`, {
        method,
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: method === "POST" ? JSON.stringify({}) : undefined,
      });
      assert.equal(r.status, 403, `Expected 403 on ${method} ${url}`);
    }

    // Client cannot overwrite auth or integrations via PUT /api/config
    const putCfg = await fetch(`${ctx.baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
      body: JSON.stringify({
        auth: { adminUsername: "hacker" },
        integrations: { geminiApiKey: "hacked" },
      }),
    });
    assert.equal(putCfg.status, 200);
    const putCfgData = await putCfg.json();
    assert.equal(putCfgData.integrations.geminiApiKey, "");

    // /api/toggle & /api/voice must strip integration/alert secrets when canViewIntegrations=false
    const toggleRes = await (
      await fetch(`${ctx.baseUrl}/api/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ enabled: true }),
      })
    ).json();
    assert.equal(toggleRes.ok, true);
    assert.equal(toggleRes.config.integrations.geminiApiKey, "");

    // 4. Empty account simulator edge cases: no crashes, no "0 دج (Product)", no Owner courier leak
    const simPriceEmpty = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "كم السعر؟", channel: "instagram" }),
      })
    ).json();
    assert.equal(simPriceEmpty.analysis.isPriceInquiry, true);
    assert.equal(simPriceEmpty.replySteps.length, 1);
    assert.match(simPriceEmpty.replySteps[0].text, /No products or Price Reply Text/);

    const simInfoEmpty = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "معلومات على المنتج", channel: "instagram" }),
      })
    ).json();
    // Should not reply with a blank "✨ Empty Client Shop" only
    assert.equal(simInfoEmpty.replySteps.length, 0);

    const simDelivOran = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "توصيل وهران", channel: "instagram" }),
      })
    ).json();
    assert.match(simDelivOran.replySteps[0].text, /650/);
    assert.doesNotMatch(simDelivOran.replySteps[0].text, /Owner Secret Courier/);

    const simTotalEmpty = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "شحال كلش مع التوصيل؟", channel: "instagram" }),
      })
    ).json();
    assert.doesNotMatch(
      simTotalEmpty.replySteps.map((s) => s.text || "").join(" "),
      /0 دج \(Product\)/
    );

    const simTrackEmpty = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "وين وصلت طلبيتي؟ #UC1234", channel: "instagram" }),
      })
    ).json();
    assert.ok(simTrackEmpty.replySteps.some((s) => s.type === "tracking_card"));
    assert.doesNotMatch(
      JSON.stringify(simTrackEmpty),
      /Owner Secret Courier/
    );

    // 5. Client adds a product (including imageUrl) WITHOUT setting priceReplyText -> simulator replies with product price automatically
    const addProd = await fetch(`${ctx.baseUrl}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
      body: JSON.stringify({
        name: "Client Watch",
        price: 4200,
        imageUrl: "https://cdn.example.com/watch.jpg",
      }),
    });
    assert.equal(addProd.status, 200);
    const addProdJson = await addProd.json();
    assert.equal(addProdJson.product.imageUrl, "https://cdn.example.com/watch.jpg");

    const simPriceWithProd = await (
      await fetch(`${ctx.baseUrl}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
        body: JSON.stringify({ text: "كم السعر؟", channel: "instagram" }),
      })
    ).json();
    assert.equal(simPriceWithProd.analysis.isPriceInquiry, true);
    assert.match(simPriceWithProd.replySteps[0].text, /Client Watch/);
    assert.match(simPriceWithProd.replySteps[0].text, /4200/);

    // 6. Client uploads voice file -> served under isolated /media/t/<tenantId>/...
    const vForm = new FormData();
    vForm.append("voice", new Blob([Buffer.from("ID3-TENANT")], { type: "audio/mpeg" }), "client_note.mp3");
    const vUpload = await fetch(`${ctx.baseUrl}/api/voice`, {
      method: "POST",
      headers: { "x-auth-token": clientToken },
      body: vForm,
    });
    assert.equal(vUpload.status, 200);
    const vData = await vUpload.json();
    assert.equal(vData.ok, true);
    assert.equal(vData.config.integrations.geminiApiKey, "");
    const mediaFetch = await fetch(
      `${ctx.baseUrl}${tenant.mediaBasePath}/${encodeURIComponent(vData.filename)}`
    );
    assert.equal(mediaFetch.status, 200);

    // 7. Invalid custom zone code is rejected (400)
    const badZone = await fetch(`${ctx.baseUrl}/api/tariffs/zones`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-auth-token": clientToken },
      body: JSON.stringify({ code: -5, nameFr: "Bad", nameAr: "خطأ", homePrice: 500 }),
    });
    assert.equal(badZone.status, 400);
  } finally {
    ctx.cleanup();
  }
});













