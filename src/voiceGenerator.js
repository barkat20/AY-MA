import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDefaultProduct, interpolateTemplate } from "./config.js";
import { queueMediaSave } from "./db.js";

export const VOICE_CATALOG = {
  azure: {
    label: "Azure Neural (Native Algerian ar-DZ)",
    requiresKey: "azureSpeechKey",
    voices: [
      {
        id: "ar-DZ-AminaNeural",
        name: "Amina (Algerian Native)",
        gender: "female",
        accent: "ar-DZ",
        description: "Authentic Algerian Arabic female voice — warm & natural",
      },
      {
        id: "ar-DZ-IsmaelNeural",
        name: "Ismael (Algerian Native)",
        gender: "male",
        accent: "ar-DZ",
        description: "Authentic Algerian Arabic male voice — confident & friendly",
      },
    ],
  },
  gemini: {
    label: "Gemini AI Voice (Controllable Darija Tone)",
    requiresKey: "geminiApiKey",
    voices: [
      {
        id: "Aoede",
        name: "Aoede (Warm Female)",
        gender: "female",
        accent: "Multi / Darija",
        description: "Breezy, natural & welcoming female voice",
      },
      {
        id: "Kore",
        name: "Kore (Clear Female)",
        gender: "female",
        accent: "Multi / Darija",
        description: "Crisp, trustworthy boutique female voice",
      },
      {
        id: "Leda",
        name: "Leda (Friendly Female)",
        gender: "female",
        accent: "Multi / Darija",
        description: "Youthful, energetic conversational female voice",
      },
      {
        id: "Zephyr",
        name: "Zephyr (Bright Female)",
        gender: "female",
        accent: "Multi / Darija",
        description: "Upbeat, lively customer-care female voice",
      },
      {
        id: "Puck",
        name: "Puck (Friendly Male)",
        gender: "male",
        accent: "Multi / Darija",
        description: "Upbeat, natural & approachable male voice",
      },
      {
        id: "Charon",
        name: "Charon (Calm Male)",
        gender: "male",
        accent: "Multi / Darija",
        description: "Smooth, informative & trustworthy male voice",
      },
      {
        id: "Fenrir",
        name: "Fenrir (Energetic Male)",
        gender: "male",
        accent: "Multi / Darija",
        description: "Excitable, expressive promo male voice",
      },
      {
        id: "Orus",
        name: "Orus (Firm Male)",
        gender: "male",
        accent: "Multi / Darija",
        description: "Clear, authoritative sales male voice",
      },
    ],
  },
  elevenlabs: {
    label: "ElevenLabs (Ultra-Realistic / Cloned Voices)",
    requiresKey: "elevenLabsApiKey",
    voices: [
      {
        id: "EXAVITQu4vr4xnSDxMaL",
        name: "Sarah (Natural Female)",
        gender: "female",
        accent: "Multilingual v2",
        description: "Warm, expressive multilingual female voice",
      },
      {
        id: "XB0fDUnXU5powFXDhCwa",
        name: "Charlotte (Boutique Female)",
        gender: "female",
        accent: "Multilingual v2",
        description: "Polished, engaging female voice",
      },
      {
        id: "pFZP5JQG7iQjIQuC4Bku",
        name: "Lily (Soft Female)",
        gender: "female",
        accent: "Multilingual v2",
        description: "Calm, friendly female voice",
      },
      {
        id: "JBFqnCBsd6RMkjVDRZzb",
        name: "George (Warm Male)",
        gender: "male",
        accent: "Multilingual v2",
        description: "Rich, natural & reassuring male voice",
      },
      {
        id: "onwK4e9ZLuTAKqWW03F9",
        name: "Daniel (Clear Male)",
        gender: "male",
        accent: "Multilingual v2",
        description: "Crisp, trustworthy sales male voice",
      },
      {
        id: "TX3LPaxmHKxFdv7VOQHJ",
        name: "Liam (Conversational Male)",
        gender: "male",
        accent: "Multilingual v2",
        description: "Natural, young conversational male voice",
      },
    ],
  },
  openai: {
    label: "OpenAI Expressive TTS (gpt-4o-mini-tts)",
    requiresKey: "openaiApiKey",
    voices: [
      {
        id: "coral",
        name: "Coral (Warm Female)",
        gender: "female",
        accent: "Steerable Darija",
        description: "Expressive, friendly female voice",
      },
      {
        id: "nova",
        name: "Nova (Bright Female)",
        gender: "female",
        accent: "Steerable Darija",
        description: "Clear, energetic female voice",
      },
      {
        id: "shimmer",
        name: "Shimmer (Soft Female)",
        gender: "female",
        accent: "Steerable Darija",
        description: "Gentle, polite female voice",
      },
      {
        id: "ash",
        name: "Ash (Natural Male)",
        gender: "male",
        accent: "Steerable Darija",
        description: "Conversational, clear male voice",
      },
      {
        id: "onyx",
        name: "Onyx (Deep Male)",
        gender: "male",
        accent: "Steerable Darija",
        description: "Confident, rich male voice",
      },
      {
        id: "echo",
        name: "Echo (Friendly Male)",
        gender: "male",
        accent: "Steerable Darija",
        description: "Smooth, approachable male voice",
      },
    ],
  },
};

const ONES_AR = [
  "",
  "واحد",
  "زوج",
  "تلاتة",
  "ربعة",
  "خمسة",
  "ستة",
  "سبعة",
  "تمنية",
  "تسعة",
  "عشرة",
  "حداش",
  "طناش",
  "تلطاش",
  "ربعطاش",
  "خمسطاش",
  "سطاش",
  "سبعطاش",
  "تمنطاش",
  "تسعطاش",
];

const TENS_AR = [
  "",
  "عشرة",
  "عشرين",
  "تلاتين",
  "ربعين",
  "خمسين",
  "ستين",
  "سبعين",
  "تمنين",
  "تسعين",
];

const HUNDREDS_AR = [
  "",
  "مية",
  "ميتين",
  "تلتمية",
  "ربعمية",
  "خمسمية",
  "ستمية",
  "سبعمية",
  "تمنمية",
  "تسعمية",
];

function underThousandToDarija(n) {
  const num = Math.floor(Math.abs(Number(n) || 0));
  if (num === 0) return "";
  const h = Math.floor(num / 100);
  const rem = num % 100;
  const parts = [];
  if (h > 0) parts.push(HUNDREDS_AR[h]);
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES_AR[rem]);
    } else {
      const t = Math.floor(rem / 10);
      const u = rem % 10;
      if (u > 0) {
        parts.push(`${ONES_AR[u]} و${TENS_AR[t]}`);
      } else {
        parts.push(TENS_AR[t]);
      }
    }
  }
  return parts.join(" و");
}

export function numberToAlgerianDarija(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 0) return String(value ?? "");
  if (num === 0) return "زيرو";
  if (num < 1000) return underThousandToDarija(num);

  const thousands = Math.floor(num / 1000);
  const rest = num % 1000;
  let thousandPhrase = "";

  if (thousands === 1) {
    thousandPhrase = "ألف";
  } else if (thousands === 2) {
    thousandPhrase = "ألفين";
  } else if (thousands >= 3 && thousands <= 10) {
    const unitWord = ["", "", "", "تلت", "ربع", "خمس", "ست", "سبع", "تمن", "تسع", "عشر"][thousands];
    thousandPhrase = `${unitWord} آلاف`;
  } else if (thousands < 1000) {
    thousandPhrase = `${underThousandToDarija(thousands)} ألف`;
  } else {
    return String(num);
  }

  if (rest === 0) return thousandPhrase;
  return `${thousandPhrase} و${underThousandToDarija(rest)}`;
}

export function formatPriceInAlgerianDarija(price, config = null) {
  const num = Math.round(Number(price ?? 0));
  const currencyLabel = String(config?.pricing?.currencyLabel || "DA").trim();
  const isDinar = /^(da|dzd|دج)$/i.test(currencyLabel);
  if (!isDinar) {
    return `${numberToAlgerianDarija(num)} ${config?.pricing?.currencyArabic || currencyLabel}`;
  }
  const dinarWords = `${numberToAlgerianDarija(num)} دينار`;
  if (config?.pricing?.enableAlfDisplay !== false && num >= 100 && num % 10 === 0) {
    const alfVal = Math.round(num / 10);
    const alfWords =
      alfVal === 100
        ? "مية ألف"
        : alfVal === 200
        ? "ميتين ألف"
        : `${underThousandToDarija(alfVal)} ألف`;
    return `${dinarWords}، يعني ${alfWords}`;
  }
  return dinarWords;
}

export function formatPriceAlfDarija(price) {
  const num = Math.round(Number(price ?? 0));
  if (num < 10) return numberToAlgerianDarija(num);
  const alfVal = Math.round(num / 10);
  if (alfVal >= 1000) return `${numberToAlgerianDarija(alfVal)} ألف`;
  return `${underThousandToDarija(alfVal)} ألف`;
}

const OPT_DIAC = "[\\u064B-\\u065F\\u0670]*";

function arFlexPattern(word) {
  return String(word || "")
    .split("")
    .map((ch) => {
      if ("اأإآ".includes(ch)) return `[اأإآ]${OPT_DIAC}`;
      if ("ةته".includes(ch)) return `[ةته]${OPT_DIAC}`;
      if ("يئى".includes(ch)) return `[يئى]${OPT_DIAC}`;
      return `${ch}${OPT_DIAC}`;
    })
    .join("");
}

export function fixDarijaNumberPhrases(text) {
  if (!text || typeof text !== "string") return text;
  const twoPat = `(?:${arFlexPattern("زوج")}|${arFlexPattern("تنين")}|${arFlexPattern("اثنين")}|2)`;
  const onePat = `(?:${arFlexPattern("واحد")}|1)`;
  const thousandPat = `(?:${arFlexPattern("آلاف")}|${arFlexPattern("الاف")})(?=\\s|$|[،.!؟])`;
  const hundredPat = `(?:${arFlexPattern("مية")}|${arFlexPattern("مائة")}|${arFlexPattern("مئة")})(?=\\s|$|[،.!؟])`;

  return text
    .replace(new RegExp(`${twoPat}\\s+${thousandPat}`, "gu"), "ألفين")
    .replace(new RegExp(`${twoPat}\\s+${hundredPat}`, "gu"), "ميتين")
    .replace(
      new RegExp(`(^|\\s)${onePat}\\s+${arFlexPattern("ألف")}(?=\\s|$|[،.!؟])`, "gu"),
      "$1ألف"
    )
    .replace(new RegExp(`(^|\\s)${onePat}\\s+${hundredPat}`, "gu"), "$1مية");
}

export function stripLeadingGreeting(text, { keepIfOnlyGreeting = true } = {}) {
  if (!text || typeof text !== "string") return text;
  const original = text.trim();
  if (!original) return original;

  const honorific = `(?:\\s+(?:${arFlexPattern("أخي")}|${arFlexPattern("أختي")}|${arFlexPattern("خويا")}|${arFlexPattern("اختي")}|${arFlexPattern("الكريم")}|${arFlexPattern("الكريمة")}))*`;
  const sep = "(?:\\s|[!.,،:;-]|\\p{Extended_Pictographic}|\\uFE0F)*";

  const greetingPatterns = [
    new RegExp(
      `^(?:${arFlexPattern("و")}\\s*)?${arFlexPattern("عليكم")}\\s+${arFlexPattern("السلام")}(?:\\s+${arFlexPattern("ورحمة")}\\s+${arFlexPattern("الله")}(?:\\s+${arFlexPattern("وبركاته")})?)?${honorific}${sep}`,
      "iu"
    ),
    new RegExp(
      `^${arFlexPattern("السلام")}\\s+${arFlexPattern("عليكم")}(?:\\s+${arFlexPattern("ورحمة")}\\s+${arFlexPattern("الله")}(?:\\s+${arFlexPattern("وبركاته")})?)?${honorific}${sep}`,
      "iu"
    ),
    new RegExp(
      `^${arFlexPattern("سلام")}(?:\\s+${arFlexPattern("عليكم")})?${honorific}${sep}`,
      "iu"
    ),
    new RegExp(
      `^${arFlexPattern("مرحبا")}(?:\\s+(?:${arFlexPattern("بك")}|${arFlexPattern("بيك")}|${arFlexPattern("بكم")}|${arFlexPattern("بيكم")}))?(?:\\s+(?:${arFlexPattern("في")}|${arFlexPattern("عندنا")}|${arFlexPattern("عندي")}|${arFlexPattern("معنا")})\\s+[^\\n!.,،؟]+)?${honorific}${sep}`,
      "iu"
    ),
    new RegExp(
      `^${arFlexPattern("أهلا")}(?:\\s+${arFlexPattern("وسهلا")})?(?:\\s+(?:${arFlexPattern("بك")}|${arFlexPattern("بيك")}|${arFlexPattern("بكم")}|${arFlexPattern("بيكم")}))?${honorific}${sep}`,
      "iu"
    ),
    new RegExp(
      `^(?:${arFlexPattern("صباح")}|${arFlexPattern("مساء")})\\s+${arFlexPattern("الخير")}${honorific}${sep}`,
      "iu"
    ),
    /^(?:bonjour|bonsoir|salut|salam(?:\s+alikoum)?|slm|hello|hi|hey|welcome(?:\s+to\s+[^\n!.,،؟]+)?)(?:\s|[!.,،:;-]|\p{Extended_Pictographic}|\uFE0F)*/iu,
  ];

  let cleaned = original;
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    for (const pat of greetingPatterns) {
      const next = cleaned.replace(pat, "").trim();
      if (next !== cleaned) {
        cleaned = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const trailingWelcome = new RegExp(
    `[،,\\s]+${arFlexPattern("مرحبا")}(?:\\s+(?:${arFlexPattern("بك")}|${arFlexPattern("بيك")}|${arFlexPattern("بكم")}|${arFlexPattern("بيكم")}))?[!\\s.]*$`,
    "iu"
  );
  const withoutTrailing = cleaned.replace(trailingWelcome, "").trim();
  if (withoutTrailing && withoutTrailing !== cleaned) {
    cleaned = `${withoutTrailing}!`;
  }

  if (!cleaned) {
    return keepIfOnlyGreeting ? original : "";
  }
  return cleaned;
}

export function buildVoiceScript({
  config,
  product = null,
  customText = "",
  omitGreeting = false,
}) {
  const activeProduct = product || getDefaultProduct(config);
  const vg = config?.messaging?.voiceGenerator || {};
  const rawTemplate =
    (typeof customText === "string" && customText.trim()) ||
    vg.scriptTemplate ||
    "سلام مرحبا بيك في {storeName}! سعر {productName} هو {priceDarija}، والتوصيل متوفر لجميع الولايات، مرحبا بيك!";

  const price = Number(activeProduct?.price ?? config?.pricing?.defaultPrice ?? 0);
  const priceDarija = formatPriceInAlgerianDarija(price, config);
  const priceAlfDarija = formatPriceAlfDarija(price);

  let text = rawTemplate
    .replace(/\{priceDarija\}/g, priceDarija)
    .replace(/\{priceAlfDarija\}/g, priceAlfDarija);

  text = interpolateTemplate(text, config, activeProduct);

  if (vg.optimizeDarijaPronunciation !== false) {
    // Strip decorative emojis so TTS reads only clean speech
    text = text.replace(/\p{Extended_Pictographic}|\uFE0F/gu, " ");
    // Replace "3150 دج (315 ألف)" / "3200 DA" using Unicode-safe boundaries (JS \b fails after Arabic letters)
    text = text.replace(
      /(\d{2,6})\s*(?:DA|DZD|دج)(?:\s*\(\s*\d{1,5}\s*ألف\s*\))?(?=[\s.,،!؟)\]:]|$)/gi,
      (_m, n) => formatPriceInAlgerianDarija(Number(n), config)
    );
    text = text.replace(
      /(\d{1,5})\s*ألف(?=[\s.,،!؟)\]:]|$)/gi,
      (_m, n) => `${numberToAlgerianDarija(Number(n))} ألف`
    );
    text = text.replace(
      /(?<![\p{L}\d])(\d{1,6})(?![\p{L}\d])/gu,
      (_m, n) => numberToAlgerianDarija(Number(n))
    );
    text = text.replace(/(?<![\p{L}\d])(?:DA|DZD|دج)(?![\p{L}\d])/gi, "دينار");
    text = text.replace(/\b(?:le prix|le price|price)\b/gi, "السعر");
    text = text.replace(/\bsalam\b/gi, "سلام");
    text = text.replace(/\bmarhba\b/gi, "مرحبا");
    text = text.replace(/\blivraison\b/gi, "التوصيل");
  }

  text = fixDarijaNumberPhrases(text);
  if (omitGreeting) {
    text = stripLeadingGreeting(text);
  }

  return text.replace(/\s+/g, " ").trim();
}

const GEMINI_REWRITE_NO_THINKING = new Set();
const PRE_POLISH_MEM_CACHE = new Map();

const DARIJA_UNIT_VALS = {
  واحد: 1,
  واحده: 1,
  زوج: 2,
  زوز: 2,
  تنين: 2,
  اتنين: 2,
  اثنين: 2,
  تلاته: 3,
  ثلاثه: 3,
  تلات: 3,
  ثلاث: 3,
  تلت: 3,
  ثلت: 3,
  ربعه: 4,
  اربعه: 4,
  ربع: 4,
  اربع: 4,
  خمسه: 5,
  خمس: 5,
  سته: 6,
  ست: 6,
  سبعه: 7,
  سبع: 7,
  تمنيه: 8,
  ثمانيه: 8,
  تمن: 8,
  ثمن: 8,
  تسعه: 9,
  تسع: 9,
  عشره: 10,
  عشر: 10,
  حداش: 11,
  احدعش: 11,
  طناش: 12,
  اثناش: 12,
  تلطاش: 13,
  ثلطاش: 13,
  ربعطاش: 14,
  اربعطاش: 14,
  خمسطاش: 15,
  سطاش: 16,
  سبعطاش: 17,
  تمنطاش: 18,
  ثمنطاش: 18,
  تسعطاش: 19,
};

const DARIJA_TENS_VALS = {
  عشرين: 20,
  تلاتين: 30,
  ثلاثين: 30,
  ربعين: 40,
  اربعين: 40,
  خمسين: 50,
  ستين: 60,
  سبعين: 70,
  تمنين: 80,
  ثمانين: 80,
  تسعين: 90,
};

const DARIJA_HUNDRED_VALS = {
  ميه: 100,
  ميت: 100,
  مائه: 100,
  ميتين: 200,
  مائتين: 200,
  تلتميه: 300,
  تلتميت: 300,
  ثلاثميه: 300,
  ثلثميه: 300,
  ربعميه: 400,
  ربعميت: 400,
  اربعميه: 400,
  خمسميه: 500,
  خمسميت: 500,
  ستميه: 600,
  ستميت: 600,
  سبعميه: 700,
  سبعميت: 700,
  تمنميه: 800,
  تمنميت: 800,
  ثمنميه: 800,
  ثمانميه: 800,
  تسعميه: 900,
  تسعميت: 900,
};

function normArToken(tok) {
  return String(tok || "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .trim();
}

export function extractSpokenDarijaNumbers(text) {
  if (!text || typeof text !== "string") return [];
  const rawTokens = text
    .replace(/([،.,!؟():\[\]\n])/g, " $1 ")
    .split(/\s+/)
    .filter(Boolean);

  const nums = [];
  let inPhrase = false;
  let total = 0;
  let cur = 0;

  const flush = () => {
    if (inPhrase) {
      nums.push(total + cur);
      inPhrase = false;
      total = 0;
      cur = 0;
    }
  };

  for (const rawTok of rawTokens) {
    if (/^\d+$/.test(rawTok)) {
      flush();
      nums.push(Number(rawTok));
      continue;
    }
    let norm = normArToken(rawTok);
    if (!norm) continue;
    const isNumToken = (w) =>
      w === "الف" ||
      w === "الفين" ||
      w === "الاف" ||
      w in DARIJA_UNIT_VALS ||
      w in DARIJA_TENS_VALS ||
      w in DARIJA_HUNDRED_VALS;

    if (!isNumToken(norm) && norm.startsWith("و") && isNumToken(norm.slice(1))) {
      norm = norm.slice(1);
    }

    if (!isNumToken(norm)) {
      flush();
      continue;
    }

    inPhrase = true;
    if (norm === "الفين") {
      total += 2000;
      cur = 0;
    } else if (norm === "الف" || norm === "الاف") {
      total += (cur > 0 ? cur : 1) * 1000;
      cur = 0;
    } else if (norm in DARIJA_HUNDRED_VALS) {
      cur += DARIJA_HUNDRED_VALS[norm];
    } else if (norm in DARIJA_TENS_VALS) {
      cur += DARIJA_TENS_VALS[norm];
    } else if (norm in DARIJA_UNIT_VALS) {
      cur += DARIJA_UNIT_VALS[norm];
    }
  }
  flush();
  return nums;
}

function darijaNumbersMatch(expectedText, actualText) {
  const expected = extractSpokenDarijaNumbers(expectedText);
  if (!expected.length) return true;
  const actual = extractSpokenDarijaNumbers(actualText);
  if (!actual.length) return false;

  const expectedSet = new Set(expected);
  // Reject any invented/altered number >= 10 in AI output that wasn't in expected
  for (const val of actual) {
    if (val >= 10 && !expectedSet.has(val)) {
      return false;
    }
  }
  // Ensure every non-centime number (or main price) from expected is preserved
  const actualSet = new Set(actual);
  for (const val of expected) {
    if (val >= 10 && val < 100000 && !actualSet.has(val)) {
      return false;
    }
  }
  return true;
}

export function applyDarijaSpeechTashkeel(text) {
  if (!text || typeof text !== "string") return text;
  const replacements = [
    ["ألفين", "أَلْفَيْنْ"],
    ["آلاف", "آلَافْ"],
    ["ألف", "أَلْفْ"],
    ["تلت", "تْلَتْ"],
    ["ربع", "رَبْعْ"],
    ["خمس", "خَمْسْ"],
    ["ست", "سَتّْ"],
    ["سبع", "سَبْعْ"],
    ["تمن", "ثْمَنْ"],
    ["تسع", "تَسْعْ"],
    ["عشر", "عَشْرْ"],
    ["ميتين", "مِيتَيْنْ"],
    ["تلتمية", "تَلْتَمْيَة"],
    ["ربعمية", "رَبْعَمْيَة"],
    ["خمسمية", "خَمْسَمْيَة"],
    ["ستمية", "سَتَّمْيَة"],
    ["سبعمية", "سَبْعَمْيَة"],
    ["تمنمية", "ثْمَنَمْيَة"],
    ["تسعمية", "تَسْعَمْيَة"],
    ["مية", "مِيَّة"],
    ["عشرين", "عِشْرِينْ"],
    ["تلاتين", "تْلَاتِينْ"],
    ["ربعين", "رَبْعِينْ"],
    ["خمسين", "خَمْسِينْ"],
    ["ستين", "سَتِّينْ"],
    ["سبعين", "سَبْعِينْ"],
    ["تمنين", "ثْمَانِينْ"],
    ["تسعين", "تَسْعِينْ"],
    ["حداش", "حْدَاشْ"],
    ["طناش", "طْنَاشْ"],
    ["تلطاش", "تْلَطَّاشْ"],
    ["ربعطاش", "رْبَعْطَاشْ"],
    ["خمسطاش", "خَمْسْطَاشْ"],
    ["سطاش", "سَطَّاشْ"],
    ["سبعطاش", "سْبَعْطَاشْ"],
    ["تمنطاش", "ثْمَنْطَاشْ"],
    ["تسعطاش", "تْسَعْطَاشْ"],
    ["دينار", "دِينَارْ"],
    ["يعني", "يَعْنِي"],
    ["التوصيل", "التَّوْصِيلْ"],
    ["للمنزل", "لِلْمَنْزِلْ"],
    ["للمكتب", "لِلْمَكْتَبْ"],
    ["للبيت", "لِلْبَيْتْ"],
    ["الإجمالي", "الإِجْمَالِي"],
  ];

  let out = text;
  for (const [plain, vowelized] of replacements) {
    out = out.replace(
      new RegExp(`(?<![\\p{L}\\d])${plain}(?![\\p{L}\\d])`, "gu"),
      vowelized
    );
  }
  return out;
}

export async function refineScriptForDarijaSpeech({
  script,
  tone = "friendly_store",
  omitGreeting = false,
  envSettings = {},
  fetchFn = globalThis.fetch,
}) {
  if (!script || !script.trim()) return script;
  const toneDesc =
    tone === "energetic_promo"
      ? "upbeat, enthusiastic Algerian e-commerce sales rep"
      : tone === "calm_luxury"
      ? "calm, refined, polite Algerian boutique advisor"
      : "warm, friendly, natural real Algerian shop owner";

  const instruction = [
    `Rewrite the following short voice-note message into natural, authentic spoken Algerian Darija (دارجة جزائرية طبيعية) for a ${toneDesc}.`,
    "CRITICAL RULES:",
    "- Output ONLY Arabic script with light helpful diacritics (تشكيل خفيف) on ambiguous words so a Text-to-Speech engine pronounces the Algerian Darija rhythm and accent naturally.",
    '- STRICT NUMBER INTEGRITY (ZERO MISTAKES): NEVER alter, round, or recalculate ANY number or price from Input! Keep EVERY exact number word identically (for example, 2950 MUST stay "أَلْفَيْنْ وَتَسْعَمْيَة وَخَمْسِينْ", NEVER "تلات آلاف وتسعمية وخمسين"; 3150 MUST stay "تْلَتْ آلَافْ وَمِيَّة وَخَمْسِينْ", NEVER "تلات آلاف وميتين").',
    '- ALGERIAN DARIJA NUMBER PRONUNCIATION: ALWAYS say "أَلْفَيْنْ" for 2000 (NEVER "زوج آلاف") and "مِيتَيْنْ" for 200 (NEVER "زوج مية"). Say "أَلْفْ" for 1000 and "مِيَّة" for 100.',
    "- Keep product/store names clear and faithful; NEVER translate product names into unrelated objects.",
    omitGreeting
      ? '- NO REPEATED GREETING: Do NOT start with or add "سلام", "وعليكم السلام", "السلام عليكم", or "مرحبا" — we ALREADY greeted this customer earlier in the chat. Go straight into the answer.'
      : "- Keep any opening greeting short and natural if present.",
    "- Convert any French/Latin words like 'salam', 'le price', 'livraison' into natural Algerian Arabic spoken equivalents (سلام، السعر، التوصيل).",
    "- Keep it concise (1 to 3 natural sentences) and keep the exact same price and product meaning.",
    "- Return ONLY the final spoken Arabic text, no quotes, no explanation.",
    "",
    `Input: ${script}`,
  ].join("\n");

  if (envSettings.geminiApiKey) {
    const textCandidates = [
      "gemini-3.5-flash-lite",
      envSettings.geminiModel || "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-4-hydrogen",
    ].filter((m, i, a) => m && a.indexOf(m) === i);
    for (const model of textCandidates) {
      for (let tryThinking = 0; tryThinking < 2; tryThinking += 1) {
        const useNoThinking =
          tryThinking === 0 &&
          !GEMINI_REWRITE_NO_THINKING.has(model) &&
          !/lite|pro|tts/i.test(model);
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;
          const generationConfig = {
            temperature: 0.05,
            maxOutputTokens: 200,
            ...(useNoThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          };
          const fetchOpts = {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: instruction }] }],
              generationConfig,
            }),
          };
          if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
            fetchOpts.signal = AbortSignal.timeout(20000);
          }
          const res = await fetchFn(url, fetchOpts);
          if (res.ok) {
            const data = await res.json();
            const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (out) {
              let cleaned = fixDarijaNumberPhrases(out.replace(/^["'«»]|["'«»]$/g, "").trim());
              if (omitGreeting) cleaned = stripLeadingGreeting(cleaned);
              if (darijaNumbersMatch(script, cleaned)) {
                return cleaned;
              }
              return applyDarijaSpeechTashkeel(
                omitGreeting ? stripLeadingGreeting(fixDarijaNumberPhrases(script)) : fixDarijaNumberPhrases(script)
              );
            }
          }
          const errText = await res.text().catch(() => "");
          if (useNoThinking && res.status === 400) {
            GEMINI_REWRITE_NO_THINKING.add(model);
            continue;
          }
          if (res.status !== 404 && res.status !== 400 && res.status !== 429 && res.status < 500) {
            break;
          }
          break;
        } catch {
          break;
        }
      }
    }
  }

  if (envSettings.openaiApiKey) {
    try {
      const fetchOpts = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${envSettings.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: envSettings.openaiModel || "gpt-4o-mini",
          temperature: 0.05,
          max_tokens: 300,
          messages: [
            { role: "system", content: "You output ONLY spoken Algerian Darija Arabic text ready for TTS." },
            { role: "user", content: instruction },
          ],
        }),
      };
      if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
        fetchOpts.signal = AbortSignal.timeout(20000);
      }
      const res = await fetchFn("https://api.openai.com/v1/chat/completions", fetchOpts);
      if (res.ok) {
        const data = await res.json();
        const out = data?.choices?.[0]?.message?.content?.trim();
        if (out) {
          let cleaned = fixDarijaNumberPhrases(out.replace(/^["'«»]|["'«»]$/g, "").trim());
          if (omitGreeting) cleaned = stripLeadingGreeting(cleaned);
          if (darijaNumbersMatch(script, cleaned)) {
            return cleaned;
          }
          return applyDarijaSpeechTashkeel(
            omitGreeting ? stripLeadingGreeting(fixDarijaNumberPhrases(script)) : fixDarijaNumberPhrases(script)
          );
        }
      }
    } catch {
      // Fallback cleanly
    }
  }

  let fallbackOut = fixDarijaNumberPhrases(script);
  if (omitGreeting) fallbackOut = stripLeadingGreeting(fallbackOut);
  return fallbackOut;
}

export function resolveAvailableTtsProviders(envSettings = {}) {
  return {
    azure: Boolean(envSettings.azureSpeechKey && envSettings.azureSpeechRegion),
    gemini: Boolean(envSettings.geminiApiKey),
    elevenlabs: Boolean(envSettings.elevenLabsApiKey),
    openai: Boolean(envSettings.openaiApiKey),
  };
}

export function selectTtsProviderAndVoice({ config, envSettings, overrides = {} }) {
  const vg = config?.messaging?.voiceGenerator || {};
  const available = resolveAvailableTtsProviders(envSettings);
  let provider = overrides.provider || vg.provider || "auto";

  if (provider === "auto") {
    if (available.azure) provider = "azure";
    else if (available.elevenlabs) provider = "elevenlabs";
    else if (available.gemini) provider = "gemini";
    else if (available.openai) provider = "openai";
    else provider = "none";
  }

  const gender = overrides.gender || vg.gender || "female";
  let voiceId = overrides.voiceId !== undefined ? overrides.voiceId : vg.voiceId || "";
  const customVoiceId = overrides.customVoiceId ?? vg.customVoiceId ?? "";

  if (provider === "elevenlabs" && customVoiceId && customVoiceId.trim()) {
    voiceId = customVoiceId.trim();
  } else if (provider !== "none" && VOICE_CATALOG[provider]) {
    const list = VOICE_CATALOG[provider].voices;
    const valid = list.some((v) => v.id === voiceId);
    if (!valid) {
      const byGender = list.find((v) => v.gender === gender) || list[0];
      voiceId = byGender?.id || "";
    }
  }

  return { provider, voiceId, gender, available };
}

export function pcmToWavBuffer(
  pcmBuffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function escapeXml(str) {
  return String(str ?? "").replace(/[<>&'"]/g, (ch) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;",
  })[ch]);
}

async function synthesizeWithAzure({ text, voiceId, speakingRate, envSettings, fetchFn }) {
  const region =
    String(envSettings.azureSpeechRegion || "francecentral")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "") || "francecentral";
  const endpoint = `https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`;
  const rate = /^-?\d+%$/.test(String(speakingRate || "")) ? speakingRate : "0%";
  const ssml = `<speak version='1.0' xml:lang='ar-DZ'><voice name='${escapeXml(
    voiceId || "ar-DZ-AminaNeural"
  )}'><prosody rate='${rate}'>${escapeXml(text)}</prosody></voice></speak>`;

  const fetchOpts = {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": String(envSettings.azureSpeechKey || "").trim(),
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
      "User-Agent": "AY-MA-VoiceGenerator",
    },
    body: ssml,
  };
  if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
    fetchOpts.signal = AbortSignal.timeout(12000);
  }
  const res = await fetchFn(endpoint, fetchOpts);

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Azure TTS HTTP ${res.status}: ${errText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { buffer: buf, ext: ".mp3", mimeType: "audio/mpeg" };
}

async function synthesizeWithGemini({
  text,
  voiceId,
  tone,
  speakingRate,
  envSettings,
  fetchFn,
}) {
  const toneGuide =
    tone === "energetic_promo"
      ? "Warm, energetic, natural Algerian Darija dialect accent like a friendly Algerian shop host sending a voice note. Articulate every Algerian Darija number and price clearly and accurately."
      : tone === "calm_luxury"
      ? "Calm, polite, natural Algerian Darija dialect accent like a warm Algerian boutique advisor sending a voice note. Articulate every Algerian Darija number and price clearly and accurately."
      : "Warm, friendly, natural Algerian Darija dialect accent like a real Algerian store owner sending a voice note. Articulate every Algerian Darija number and price clearly and accurately.";
  const speedHint =
    speakingRate && speakingRate.startsWith("-")
      ? " Slightly unhurried pace."
      : speakingRate && speakingRate.startsWith("+")
      ? " Brisk conversational pace."
      : "";

  const candidates = [
    envSettings.geminiTtsModel || "gemini-3.8-flash-tts",
    "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
    "gemini-3.1-flash-tts-preview",
  ].filter((m, i, a) => m && a.indexOf(m) === i);

  const isTransientStatus = (st) =>
    st === 429 || st === 500 || st === 502 || st === 503 || st === 504;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let lastErr;

  for (let idx = 0; idx < candidates.length; idx += 1) {
    const model = candidates[idx];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;
    const maxAttempts = idx === 0 ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0 && fetchFn === globalThis.fetch) {
        await sleep(300);
      }
      const useMetadata = !GEMINI_REWRITE_NO_THINKING.has(`tts:${model}`);
      const partObj = useMetadata
        ? {
            text,
            speechMetadata: {
              style: `${toneGuide}${speedHint}`,
            },
          }
        : {
            text: `${toneGuide}${speedHint}: ${text}`,
          };
      const fetchOpts = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [partObj],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voiceId || "Aoede",
                },
              },
            },
          },
        }),
      };
      if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
        fetchOpts.signal = AbortSignal.timeout(22000);
      }
      const res = await fetchFn(url, fetchOpts);

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        if (useMetadata && res.status === 400) {
          GEMINI_REWRITE_NO_THINKING.add(`tts:${model}`);
          attempt -= 1;
          continue;
        }
        lastErr = new Error(
          isTransientStatus(res.status)
            ? `Gemini TTS is temporarily busy (HTTP ${res.status} high demand on ${model}). Retried backup TTS models — try again shortly or add Azure Speech / OpenAI in APIs & Integrations.`
            : `Gemini TTS HTTP ${res.status}: ${errText}`
        );
        lastErr.status = res.status;

        if (isTransientStatus(res.status)) {
          if (attempt + 1 < maxAttempts) continue;
          break;
        }
        if (
          res.status === 404 ||
          res.status === 410 ||
          ((res.status === 400 || res.status === 403) &&
            /(no longer available|not found|not supported|deprecated|retired|shut down)/i.test(
              errText
            ))
        ) {
          break;
        }
        throw lastErr;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p?.inlineData?.data);
      if (!audioPart) {
        lastErr = new Error(`Gemini TTS (${model}) returned no audio data`);
        break;
      }
      const rawBuf = Buffer.from(audioPart.inlineData.data, "base64");
      const mime = String(audioPart.inlineData.mimeType || "audio/wav").toLowerCase();

      if (mime.includes("wav")) {
        return { buffer: rawBuf, ext: ".wav", mimeType: "audio/wav", modelUsed: model };
      }
      if (mime.includes("mpeg") || mime.includes("mp3")) {
        return { buffer: rawBuf, ext: ".mp3", mimeType: "audio/mpeg", modelUsed: model };
      }
      // Raw PCM (audio/L16 or audio/pcm) -> wrap with standard 24kHz 16-bit mono WAV header
      const rateMatch = mime.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      return {
        buffer: pcmToWavBuffer(rawBuf, sampleRate, 1, 16),
        ext: ".wav",
        mimeType: "audio/wav",
        modelUsed: model,
      };
    }
  }

  throw lastErr || new Error("Gemini TTS failed");
}

async function synthesizeWithElevenLabs({ text, voiceId, envSettings, fetchFn }) {
  const modelId = envSettings.elevenLabsModel || "eleven_multilingual_v2";
  const targetVoice = voiceId || "EXAVITQu4vr4xnSDxMaL";
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    targetVoice
  )}?output_format=mp3_44100_128`;

  const res = await fetchFn(url, {
    method: "POST",
    headers: {
      "xi-api-key": envSettings.elevenLabsApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability: 0.45,
        similarity_boost: 0.78,
        style: 0.35,
        use_speaker_boost: true,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`ElevenLabs TTS HTTP ${res.status}: ${errText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { buffer: buf, ext: ".mp3", mimeType: "audio/mpeg", modelUsed: modelId };
}

async function synthesizeWithOpenAI({ text, voiceId, tone, envSettings, fetchFn }) {
  const toneGuide =
    tone === "energetic_promo"
      ? "Speak energetically and warmly like a real Algerian store host sending a friendly voice note in natural Algerian Darija."
      : tone === "calm_luxury"
      ? "Speak calmly and politely like a real Algerian boutique advisor sending a clear voice note in natural Algerian Darija."
      : "Speak warmly, clearly, and naturally like a real Algerian person sending a friendly voice note in Algerian Darija.";

  const res = await fetchFn("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${envSettings.openaiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice: voiceId || "coral",
      input: text,
      instructions: toneGuide,
      response_format: "mp3",
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI TTS HTTP ${res.status}: ${errText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { buffer: buf, ext: ".mp3", mimeType: "audio/mpeg", modelUsed: "gpt-4o-mini-tts" };
}

export async function generateVoiceAudio({
  config,
  envSettings,
  product = null,
  customText = "",
  overrides = {},
  audioDir,
  fetchFn = globalThis.fetch,
}) {
  const vg = config?.messaging?.voiceGenerator || {};
  const requestedProvider = overrides.provider || vg.provider || "auto";
  const { provider, voiceId, gender, available } = selectTtsProviderAndVoice({
    config,
    envSettings,
    overrides,
  });

  if (provider === "none") {
    return {
      ok: false,
      error:
        "No TTS provider API key configured. Add an Azure Speech (ar-DZ), Gemini, ElevenLabs, or OpenAI key in APIs & Integrations.",
    };
  }

  const fallbackProviders = ["azure", "elevenlabs", "gemini", "openai"].filter(
    (p) => p !== provider && available[p]
  );
  const candidateProviders = available[provider]
    ? [provider, ...fallbackProviders]
    : fallbackProviders.length
    ? fallbackProviders
    : [provider];

  const omitGreeting = Boolean(overrides.omitGreeting);
  let script = buildVoiceScript({ config, product, customText, omitGreeting });
  const shouldPolish =
    overrides.skipAiRewrite === true
      ? false
      : overrides.useAiDarijaRewrite !== undefined
      ? Boolean(overrides.useAiDarijaRewrite)
      : vg.useAiDarijaRewrite !== false;
  const tone = overrides.darijaTone || vg.darijaTone || "friendly_store";
  const speakingRate = overrides.speakingRate || vg.speakingRate || "0%";

  const generatedDir = path.join(audioDir, "generated");
  fs.mkdirSync(generatedDir, { recursive: true });

  const prePolishKey = crypto
    .createHash("sha1")
    .update(
      JSON.stringify({
        v: 2,
        requestedProvider,
        provider,
        voiceId,
        tone,
        speakingRate,
        shouldPolish,
        omitGreeting,
        rawScript: script,
      })
    )
    .digest("hex")
    .slice(0, 16);
  const memPreKey = `${generatedDir}::${prePolishKey}`;
  const diskPrePath = path.join(generatedDir, `idx_${prePolishKey}.json`);

  if (!overrides.forceRegenerate) {
    let preHit = PRE_POLISH_MEM_CACHE.get(memPreKey) || null;
    if (!preHit && fs.existsSync(diskPrePath)) {
      try {
        preHit = JSON.parse(fs.readFileSync(diskPrePath, "utf8"));
      } catch {
        preHit = null;
      }
    }
    if (preHit?.filename) {
      const preAudioPath = path.join(generatedDir, preHit.filename);
      if (fs.existsSync(preAudioPath)) {
        PRE_POLISH_MEM_CACHE.set(memPreKey, preHit);
        const mediaBase = String(envSettings?.mediaBasePath || "/media").replace(/\/+$/, "");
        const publicUrl = envSettings.publicBaseUrl
          ? `${envSettings.publicBaseUrl}${mediaBase}/generated/${encodeURIComponent(preHit.filename)}`
          : null;
        return {
          ok: true,
          cached: true,
          provider: preHit.provider || provider,
          voiceId: preHit.voiceId || voiceId,
          gender,
          script: preHit.script || script,
          filename: preHit.filename,
          localPath: preAudioPath,
          previewUrl: `${mediaBase}/generated/${encodeURIComponent(preHit.filename)}`,
          url: publicUrl,
          ready: true,
          mode: publicUrl ? "generated_hosted" : "generated_local",
        };
      }
    }
  }

  if (shouldPolish && (envSettings.geminiApiKey || envSettings.openaiApiKey)) {
    script = await refineScriptForDarijaSpeech({
      script,
      tone,
      omitGreeting,
      envSettings,
      fetchFn,
    });
  }
  script = fixDarijaNumberPhrases(script);
  if (omitGreeting) {
    script = stripLeadingGreeting(script);
  }

  const savePreIndex = (filename, usedProvider, usedVoiceId, usedScript) => {
    const entry = {
      filename,
      script: usedScript,
      provider: usedProvider,
      voiceId: usedVoiceId,
    };
    PRE_POLISH_MEM_CACHE.set(memPreKey, entry);
    try {
      fs.writeFileSync(diskPrePath, JSON.stringify(entry));
    } catch {
      // Ignore non-fatal cache index write errors
    }
  };

  let lastSynthErr = null;
  for (const candProvider of candidateProviders) {
    const candVoice =
      candProvider === provider
        ? { provider, voiceId }
        : selectTtsProviderAndVoice({
            config,
            envSettings,
            overrides: { ...overrides, provider: candProvider, voiceId: "" },
          });
    const candVoiceId = candVoice.voiceId;
    const spokenScript =
      candProvider === "azure" ? script : applyDarijaSpeechTashkeel(script);

    const cacheKey = crypto
      .createHash("sha1")
      .update(
        JSON.stringify({
          v: 2,
          provider: candProvider,
          voiceId: candVoiceId,
          tone,
          speakingRate,
          script: spokenScript,
        })
      )
      .digest("hex")
      .slice(0, 16);

    const expectedExt = candProvider === "gemini" ? ".wav" : ".mp3";
    const cachedFilename = `gen_${candProvider}_${cacheKey}${expectedExt}`;
    const cachedPath = path.join(generatedDir, cachedFilename);

    if (!overrides.forceRegenerate && fs.existsSync(cachedPath)) {
      savePreIndex(cachedFilename, candProvider, candVoiceId, spokenScript);
      const mediaBase = String(envSettings?.mediaBasePath || "/media").replace(/\/+$/, "");
      const publicUrl = envSettings.publicBaseUrl
        ? `${envSettings.publicBaseUrl}${mediaBase}/generated/${encodeURIComponent(cachedFilename)}`
        : null;
      return {
        ok: true,
        cached: true,
        provider: candProvider,
        voiceId: candVoiceId,
        gender,
        script: spokenScript,
        filename: cachedFilename,
        localPath: cachedPath,
        previewUrl: `${mediaBase}/generated/${encodeURIComponent(cachedFilename)}`,
        url: publicUrl,
        ready: true,
        mode: publicUrl ? "generated_hosted" : "generated_local",
      };
    }

    try {
      let synth;
      if (candProvider === "azure") {
        synth = await synthesizeWithAzure({
          text: spokenScript,
          voiceId: candVoiceId,
          speakingRate,
          envSettings,
          fetchFn,
        });
      } else if (candProvider === "gemini") {
        synth = await synthesizeWithGemini({
          text: spokenScript,
          voiceId: candVoiceId,
          tone,
          speakingRate,
          envSettings,
          fetchFn,
        });
      } else if (candProvider === "elevenlabs") {
        synth = await synthesizeWithElevenLabs({
          text: spokenScript,
          voiceId: candVoiceId,
          envSettings,
          fetchFn,
        });
      } else if (candProvider === "openai") {
        synth = await synthesizeWithOpenAI({
          text: spokenScript,
          voiceId: candVoiceId,
          tone,
          envSettings,
          fetchFn,
        });
      } else {
        continue;
      }

      const finalFilename = `gen_${candProvider}_${cacheKey}${synth.ext}`;
      const finalPath = path.join(generatedDir, finalFilename);
      fs.writeFileSync(finalPath, synth.buffer);
      queueMediaSave(finalPath, synth.ext === ".wav" ? "audio/wav" : "audio/mpeg");
      savePreIndex(finalFilename, candProvider, candVoiceId, spokenScript);

      const mediaBase = String(envSettings?.mediaBasePath || "/media").replace(/\/+$/, "");
      const publicUrl = envSettings.publicBaseUrl
        ? `${envSettings.publicBaseUrl}${mediaBase}/generated/${encodeURIComponent(finalFilename)}`
        : null;

      return {
        ok: true,
        cached: false,
        provider: candProvider,
        voiceId: candVoiceId,
        gender,
        script: spokenScript,
        filename: finalFilename,
        localPath: finalPath,
        previewUrl: `${mediaBase}/generated/${encodeURIComponent(finalFilename)}`,
        url: publicUrl,
        ready: true,
        mode: publicUrl ? "generated_hosted" : "generated_local",
      };
    } catch (err) {
      lastSynthErr = err;
    }
  }

  if (lastSynthErr) {
    throw lastSynthErr;
  }
  return { ok: false, error: `Unsupported TTS provider: ${provider}` };
}
