import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeConversationTurn,
  analyzeMessage,
  fallbackDetectPriceInquiry,
  matchProductInText,
} from "../src/detector.js";
import { cloneDefaultConfig } from "../src/config.js";

test("fallbackDetectPriceInquiry detects price across languages and custom keywords", () => {
  const cfg = cloneDefaultConfig();
  cfg.messaging.customPriceKeywords = ["tarif vip", "combo price"];

  for (const msg of [
    "How much does this cost?",
    "كم السعر من فضلك؟",
    "بشحال هادشي؟",
    "C'est combien le tarif ?",
    "Can I get the combo price?",
  ]) {
    const res = fallbackDetectPriceInquiry(msg, cfg);
    assert.equal(res.isPriceInquiry, true, `Expected true for ${msg}`);
  }
});

test("matchProductInText matches dynamic products by keywords", () => {
  const cfg = cloneDefaultConfig();
  cfg.products = [
    {
      id: "p1",
      name: "Winter Coat",
      price: 6500,
      keywords: ["coat", "manteau", "معطف"],
      active: true,
      isDefault: true,
    },
    {
      id: "p2",
      name: "Leather Bag",
      price: 4200,
      keywords: ["bag", "sac", "حقيبة"],
      active: true,
      isDefault: false,
    },
  ];
  assert.equal(matchProductInText("How much is the sac?", cfg).id, "p2");
  assert.equal(matchProductInText("Prix svp", cfg).id, "p1");
});

test("analyzeConversationTurn respects ignoreKeywords and uses OpenAI when configured", async () => {
  const cfg = cloneDefaultConfig();
  cfg.messaging.ignoreKeywords = ["spam_ignore"];

  const ignored = await analyzeConversationTurn({
    text: "This is spam_ignore message with price",
    config: cfg,
    envSettings: {},
  });
  assert.equal(ignored.intent, "ignore");

  let calledOpenAI = false;
  const mockFetch = async (url) => {
    if (url.includes("api.openai.com")) {
      calledOpenAI = true;
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  intent: "send_voice_and_price",
                  wilayaCode: null,
                  smartReply: null,
                  generalReply: null,
                  reason: "Customer asked price via OpenAI",
                }),
              },
            },
          ],
        }),
      };
    }
    throw new Error("Unexpected fetch URL: " + url);
  };

  const result = await analyzeConversationTurn({
    text: "Combien coute cet article ?",
    config: cfg,
    envSettings: {
      aiProvider: "openai",
      openaiApiKey: "sk-test-123",
      openaiModel: "gpt-4o-mini",
    },
    fetchFn: mockFetch,
  });
  assert.equal(calledOpenAI, true);
  assert.equal(result.intent, "send_voice_and_price");
  assert.equal(result.provider, "openai:gpt-4o-mini");
});

test("analyzeMessage uses Gemini when configured and falls back cleanly", async () => {
  const cfg = cloneDefaultConfig();
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  isPriceInquiry: true,
                  confidence: 0.99,
                  reason: "Price question",
                  generalReply: null,
                }),
              },
            ],
          },
        },
      ],
    }),
  });

  const res = await analyzeMessage("كم الثمن؟", cfg, {
    aiProvider: "gemini",
    geminiApiKey: "gem-test",
    geminiModel: "gemini-2.5-flash",
  }, { fetchFn: mockFetch });
  assert.equal(res.isPriceInquiry, true);
  assert.equal(res.provider, "gemini:gemini-2.5-flash");
});
