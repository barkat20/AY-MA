import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cloneDefaultConfig } from "../src/config.js";
import { createApp } from "../src/server.js";
import {
  VOICE_CATALOG,
  applyDarijaSpeechTashkeel,
  buildVoiceScript,
  extractSpokenDarijaNumbers,
  fixDarijaNumberPhrases,
  formatPriceInAlgerianDarija,
  generateVoiceAudio,
  numberToAlgerianDarija,
  pcmToWavBuffer,
  stripLeadingGreeting,
} from "../src/voiceGenerator.js";

test("numberToAlgerianDarija and formatPriceInAlgerianDarija convert prices accurately", () => {
  assert.equal(numberToAlgerianDarija(3200), "تلت آلاف وميتين");
  assert.equal(numberToAlgerianDarija(2500), "ألفين وخمسمية");
  assert.equal(numberToAlgerianDarija(1500), "ألف وخمسمية");
  assert.equal(numberToAlgerianDarija(3290), "تلت آلاف وميتين وتسعين");

  const cfg = cloneDefaultConfig();
  assert.equal(
    formatPriceInAlgerianDarija(3200, cfg),
    "تلت آلاف وميتين دينار، يعني تلتمية وعشرين ألف"
  );
});

test("buildVoiceScript optimizes mixed Darija/French price text for natural TTS", () => {
  const cfg = cloneDefaultConfig();
  cfg.brand.storeName = "Boutique El Bahia";
  cfg.products[0].name = "Veste Hiver";
  cfg.products[0].price = 3200;

  const mixed = buildVoiceScript({
    config: cfg,
    customText: "Salam le price 3200 DA livraison 58 wilayas",
  });
  assert.match(mixed, /سلام/);
  assert.match(mixed, /السعر/);
  assert.match(mixed, /تلت آلاف وميتين دينار، يعني تلتمية وعشرين ألف/);
  assert.match(mixed, /التوصيل/);
});

test("VOICE_CATALOG includes both female and male voices for every TTS engine", () => {
  for (const [provider, group] of Object.entries(VOICE_CATALOG)) {
    const hasFemale = group.voices.some((v) => v.gender === "female");
    const hasMale = group.voices.some((v) => v.gender === "male");
    assert.equal(hasFemale, true, `${provider} missing female voice`);
    assert.equal(hasMale, true, `${provider} missing male voice`);
  }
});

test("generateVoiceAudio synthesizes & caches Azure ar-DZ MP3 and Gemini PCM->WAV", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-vg-"));
  try {
    let azureCalls = 0;
    const mockFetch = async (url, options = {}) => {
      if (url.includes("tts.speech.microsoft.com")) {
        azureCalls++;
        assert.match(options.body, /ar-DZ-IsmaelNeural/);
        assert.match(options.body, /تلت آلاف وميتين دينار/);
        return {
          ok: true,
          arrayBuffer: async () => Buffer.from("ID3-AZURE-AR-DZ").buffer,
        };
      }
      if (url.includes("generativelanguage.googleapis.com")) {
        const pcm = Buffer.alloc(64, 1);
        return {
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: "audio/L16;rate=24000",
                        data: pcm.toString("base64"),
                      },
                    },
                  ],
                },
              },
            ],
          }),
        };
      }
      throw new Error("Unexpected URL: " + url);
    };

    const cfg = cloneDefaultConfig();
    cfg.products[0].price = 3200;
    cfg.messaging.voiceGenerator.enabled = true;
    cfg.messaging.voiceGenerator.useAiDarijaRewrite = false;
    cfg.messaging.voiceGenerator.gender = "male";
    cfg.messaging.voiceGenerator.voiceId = "ar-DZ-IsmaelNeural";

    const first = await generateVoiceAudio({
      config: cfg,
      envSettings: {
        publicBaseUrl: "https://ayma.example.com",
        azureSpeechKey: "az-key",
        azureSpeechRegion: "francecentral",
      },
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });
    assert.equal(first.ok, true);
    assert.equal(first.cached, false);
    assert.equal(first.provider, "azure");
    assert.equal(first.voiceId, "ar-DZ-IsmaelNeural");
    assert.match(first.url, /^https:\/\/ayma\.example\.com\/media\/generated\/gen_azure_/);

    // Second identical request hits disk cache without re-calling Azure
    const second = await generateVoiceAudio({
      config: cfg,
      envSettings: {
        publicBaseUrl: "https://ayma.example.com",
        azureSpeechKey: "az-key",
        azureSpeechRegion: "francecentral",
      },
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });
    assert.equal(second.cached, true);
    assert.equal(azureCalls, 1);

    // Gemini PCM -> valid RIFF WAV
    const wavTest = pcmToWavBuffer(Buffer.alloc(32, 2), 24000);
    assert.equal(wavTest.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(wavTest.subarray(8, 12).toString("ascii"), "WAVE");

    const gemRes = await generateVoiceAudio({
      config: cfg,
      envSettings: {
        publicBaseUrl: "https://ayma.example.com",
        geminiApiKey: "gem-key",
      },
      overrides: { provider: "gemini", voiceId: "Aoede", gender: "female", useAiDarijaRewrite: false },
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });
    assert.equal(gemRes.ok, true);
    assert.equal(gemRes.provider, "gemini");
    assert.match(gemRes.filename, /\.wav$/);
    const savedHeader = fs.readFileSync(gemRes.localPath).subarray(0, 4).toString("ascii");
    assert.equal(savedHeader, "RIFF");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("End-to-end webhook & simulator send generated Algerian Darija voice when Voice Generator is activated", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-vg-e2e-"));
  const configPath = path.join(tmpDir, "ayma.json");
  const audioDir = path.join(tmpDir, "audio");
  const dataDir = path.join(tmpDir, "data");
  const outboundCalls = [];

  const mockFetch = async (url, options = {}) => {
    if (url.includes("tts.speech.microsoft.com")) {
      return {
        ok: true,
        arrayBuffer: async () => Buffer.from("ID3-DARIJA-VOICE").buffer,
      };
    }
    outboundCalls.push({ url, body: JSON.parse(options.body) });
    return {
      ok: true,
      json: async () => ({ message_id: `mid.${outboundCalls.length}` }),
    };
  };

  const { app } = createApp({ configPath, audioDir, dataDir, fetchFn: mockFetch });
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fetch(`${baseUrl}/api/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        integrations: {
          publicBaseUrl: "https://ayma.example.com",
          metaPageAccessToken: "fb-tok-1",
          metaAppSecret: "sec-1",
          azureSpeechKey: "az-key-1",
          azureSpeechRegion: "francecentral",
        },
        products: [
          {
            id: "p1",
            name: "جاكيت شتوي",
            price: 3200,
            keywords: ["جاكيت", "jacket"],
            active: true,
            isDefault: true,
          },
        ],
        messaging: {
          sendOrder: "voice_then_text",
          voiceGenerator: {
            enabled: true,
            provider: "azure",
            gender: "female",
            voiceId: "ar-DZ-AminaNeural",
            useAiDarijaRewrite: false,
          },
        },
      }),
    });

    // 1. Simulator generates and returns playable /media/generated/... URL
    const simRes = await fetch(`${baseUrl}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "شحال السعر؟", channel: "instagram" }),
    });
    const simData = await simRes.json();
    assert.equal(simData.replySteps[0].type, "audio");
    assert.equal(simData.replySteps[0].generated, true);
    assert.equal(simData.replySteps[0].ttsProvider, "azure");
    assert.match(simData.replySteps[0].previewUrl, /^\/media\/generated\/gen_azure_/);

    // 2. Generated file is served via HTTP 200
    const mediaRes = await fetch(`${baseUrl}${simData.replySteps[0].previewUrl}`);
    assert.equal(mediaRes.status, 200);

    // 3. Real webhook delivers generated audio URL to Meta
    const payload = JSON.stringify({
      object: "page",
      entry: [
        {
          id: "page-1",
          messaging: [
            {
              sender: { id: "user-1" },
              recipient: { id: "page-1" },
              message: { mid: "m-vg-1", text: "كم السعر؟" },
            },
          ],
        },
      ],
    });
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", "sec-1").update(payload).digest("hex");
    const whRes = await fetch(`${baseUrl}/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Hub-Signature-256": sig,
        "x-ayma-sync": "true",
      },
      body: payload,
    });
    assert.equal(whRes.status, 200);
    assert.equal(outboundCalls.length, 2);
    assert.equal(outboundCalls[0].body.message.attachment.type, "audio");
    assert.match(
      outboundCalls[0].body.message.attachment.payload.url,
      /^https:\/\/ayma\.example\.com\/media\/generated\/gen_azure_/
    );
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Gemini TTS retries HTTP 503 high-demand spikes and fails over to backup TTS model", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-vg-503-"));
  const seenUrls = [];
  const mockFetch = async (url) => {
    const s = String(url);
    seenUrls.push(s);
    if (s.includes("gemini-3.8-flash-tts:")) {
      return {
        ok: false,
        status: 503,
        text: async () =>
          JSON.stringify({
            error: {
              code: 503,
              message: "This model is currently experiencing high demand.",
              status: "UNAVAILABLE",
            },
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
                  inlineData: {
                    mimeType: "audio/L16;rate=24000",
                    data: Buffer.from([1, 2, 3, 4, 5, 6]).toString("base64"),
                  },
                },
              ],
            },
          },
        ],
      }),
    };
  };

  try {
    const res = await generateVoiceAudio({
      config: {
        brand: { storeName: "Test Store" },
        pricing: { defaultPrice: 3200 },
        products: [{ id: "p1", name: "Produit", price: 3200, isDefault: true }],
        messaging: {
          voiceGenerator: {
            enabled: true,
            provider: "gemini",
            gender: "female",
            voiceId: "Aoede",
            useAiDarijaRewrite: false,
          },
        },
      },
      envSettings: {
        geminiApiKey: "gem-503-test",
        geminiTtsModel: "gemini-3.8-flash-tts",
      },
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });

    assert.equal(res.ok, true);
    assert.equal(res.provider, "gemini");
    assert.ok(seenUrls.some((u) => u.includes("gemini-3.8-flash-tts:")));
    assert.ok(seenUrls.some((u) => u.includes("gemini-3.8-flash-lite-tts:")));
    assert.ok(fs.existsSync(res.localPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fixDarijaNumberPhrases and stripLeadingGreeting clean AI Darija voice scripts", () => {
  const bad =
    "سَلامْ، مَرحبا بيكْ عَنْدِي فالمَحَلْ! سِعْرْ هاذْ المَنْتُوجْ هُوَ زُوجْ آلَافْ وخَمْسَمْيِتْ دِينَارْ، يَعْنِي زُوجْ مْيَة وخَمْسِينْ أَلْفْ، والتَّوْصِيلْ مْتَوَفَّرْ لِجَمِيعْ الوِلايَاتْ، مَرحبا بيكْ!";
  const fixedNums = fixDarijaNumberPhrases(bad);
  assert.doesNotMatch(fixedNums, /زُ?وجْ?\s*آل|زُ?وجْ?\s*مْ?ي/);
  assert.match(fixedNums, /ألفين/);
  assert.match(fixedNums, /ميتين/);

  const noGreeting = stripLeadingGreeting(fixedNums);
  assert.doesNotMatch(noGreeting, /^سَ?لام|^مَ?رحبا/);
  assert.match(noGreeting, /^سِعْرْ/);
  assert.doesNotMatch(noGreeting, /مَ?رحبا بيكْ!$/);
});

test("generateVoiceAudio pre-polish cache skips repeat AI rewrite and TTS calls", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-precache-"));
  let rewriteCalls = 0;
  let ttsCalls = 0;
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes("-tts")) {
      ttsCalls += 1;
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
                      data: Buffer.alloc(64, 5).toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        }),
      };
    }
    rewriteCalls += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: "سِعْرْ المَنْتُوجْ أَلْفَيْنْ وخَمْسَمْيَة دِينَارْ" }],
            },
          },
        ],
      }),
    };
  };

  const cfg = cloneDefaultConfig();
  cfg.messaging.voiceGenerator.enabled = true;
  cfg.messaging.voiceGenerator.provider = "gemini";
  cfg.messaging.voiceGenerator.voiceId = "Puck";
  cfg.messaging.voiceGenerator.useAiDarijaRewrite = true;
  const env = { geminiApiKey: "gem-cache-key", geminiTtsModel: "gemini-3.8-flash-tts" };

  try {
    const first = await generateVoiceAudio({
      config: cfg,
      envSettings: env,
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });
    assert.equal(first.ok, true);
    assert.equal(first.cached, false);
    assert.equal(rewriteCalls, 1);
    assert.equal(ttsCalls, 1);

    // Second call with identical inputs hits pre-polish cache immediately: 0 rewrite & 0 TTS calls
    const second = await generateVoiceAudio({
      config: cfg,
      envSettings: env,
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });
    assert.equal(second.ok, true);
    assert.equal(second.cached, true);
    assert.equal(rewriteCalls, 1);
    assert.equal(ttsCalls, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Converts Arabic دج (ألف) totals accurately and rejects AI rewrite number hallucinations (2950 vs 3950)", async () => {
  const cfg = cloneDefaultConfig();
  const totalReply =
    "السعر الإجمالي لولاية وهران (Flagship Product):\n🏠 مع التوصيل للمنزل: 3150 دج (315 ألف)\n🏢 مع التوصيل للمكتب: 2950 دج (295 ألف)";

  const built = buildVoiceScript({ config: cfg, customText: totalReply });
  assert.doesNotMatch(built, /\d|دج/);
  assert.match(built, /تلت آلاف ومية وخمسين دينار، يعني تلتمية وخمسطاش ألف/);
  assert.match(built, /ألفين وتسعمية وخمسين دينار، يعني ميتين وخمسة وتسعين ألف/);
  assert.deepEqual(extractSpokenDarijaNumbers(built), [3150, 315000, 2950, 295000]);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ayma-num-guard-"));
  const mockFetch = async (url) => {
    if (String(url).includes("-tts")) {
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
                      data: Buffer.alloc(64, 9).toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        }),
      };
    }
    // Simulate corrupted AI rewrite turning 3150->3250 and 2950->3950
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: "تَلاثْ آلَافْ ومِيتَيْنْ وخَمْسِينْ دِينَارْ مَعَ التَّوْصِيلْ لِلْدَارْ، وَتَلاثْ آلَافْ وتِسْعَمْيَة وخَمْسِينْ دِينَارْ كِي يَكُونْ التَّوْصِيلْ لِلْمَكْتَبْ.",
                },
              ],
            },
          },
        ],
      }),
    };
  };

  try {
    cfg.messaging.voiceGenerator.enabled = true;
    cfg.messaging.voiceGenerator.provider = "gemini";
    cfg.messaging.voiceGenerator.voiceId = "Puck";
    cfg.messaging.voiceGenerator.useAiDarijaRewrite = true;

    const audio = await generateVoiceAudio({
      config: cfg,
      envSettings: { geminiApiKey: "gem-num-guard", geminiTtsModel: "gemini-3.8-flash-tts" },
      customText: totalReply,
      audioDir: tmpDir,
      fetchFn: mockFetch,
    });

    assert.equal(audio.ok, true);
    // Corrupted 3250/3950 rejected; exact 3150 and 2950 preserved with TTS tashkeel!
    assert.deepEqual(extractSpokenDarijaNumbers(audio.script), [3150, 315000, 2950, 295000]);
    assert.match(audio.script, /أَلْفَيْنْ/);
    assert.match(audio.script, /تْلَتْ آلَافْ/);
    assert.doesNotMatch(audio.script, /تِسْعَمْيَة.*تِسْعَمْيَة|تَلاثْ آلَافْ وتِسْعَمْيَة/);
    assert.match(applyDarijaSpeechTashkeel("ألفين وتسعمية وخمسين"), /أَلْفَيْنْ وَتَسْعَمْيَة|أَلْفَيْنْ وتسعمية|أَلْفَيْنْ و?تَسْعَمْيَة/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});




