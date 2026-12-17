const FEMALE_TEXT_CUES = [
  /(?:^|\s)(راني\s+حابة|حابة|باغية|مهتمة|حابّة|محتاجة|مليحة|شابة|اختي|أختي|ختي|حبيبتي|مدام)(?=\s|$|[؟?!,.])/i,
  /\b(madame|mme|femme|fille|soeur|sœur)\b/i,
];

const MALE_TEXT_CUES = [
  /(?:^|\s)(راني\s+حاب|حاب|باغي|مهتم|محتاج|خويا|اخي|أخي|خوك)(?=\s|$|[؟?!,.])/i,
  /\b(monsieur|homme|frere|frère|bro)\b/i,
];

const FEMALE_NAMES = new Set([
  "sarah", "sara", "meriem", "meryem", "mariam", "maryam", "amina", "fatima",
  "zahra", "zohra", "khadija", "houda", "hoda", "imane", "iman", "ines",
  "yasmine", "yasmina", "manel", "amira", "nesrine", "sabrina", "lydia",
  "linda", "camelia", "kamelia", "asma", "asmaa", "salma", "malak", "nour",
  "ikram", "chaima", "chaimaa", "souad", "nadia", "nabila", "karima",
  "samira", "farida", "radia", "hanane", "wafa", "wafaa", "souhila",
  "sihem", "rania", "marwa", "feriel", "ryma", "rima", "hadjer", "hajar",
  "leila", "lilia", "kenza", "dounia", "sabah", "nawel", "ilhem", "dalila",
  "hassina", "lamia", "ouarda", "warda", "aya", "yousra", "wissam", "amel",
  "سارة", "ساره", "مريم", "أمينة", "امينة", "فاطمة", "فاطمه", "الزهرة",
  "خديجة", "هدى", "إيمان", "ايمان", "إيناس", "ايناس", "ياسمين", "ياسمينة",
  "منال", "أميرة", "اميرة", "نسرين", "صابرينة", "أسماء", "اسماء", "سلمى",
  "ملاك", "نور", "إكرام", "اكرام", "شيماء", "سعاد", "نادية", "نبيلة",
  "كريمة", "سميرة", "فريدة", "حنان", "وفاء", "سهيلة", "سهام", "رانيا",
  "مروة", "فريال", "ريما", "هاجر", "ليلى", "كنزة", "دنيا", "صباح", "نوال",
  "إلهام", "دليلة", "لمياء", "وردة", "آية", "اية", "يسرى", "أمل", "امل",
]);

const MALE_NAMES = new Set([
  "aymen", "ayman", "mohamed", "mohammed", "muhammad", "ahmed", "amine",
  "yacine", "yassine", "karim", "walid", "bilal", "bilel", "sofiane",
  "youcef", "youssef", "islam", "oussama", "adel", "mehdi", "riad", "ryad",
  "nabil", "samir", "mourad", "farid", "rachid", "hakim", "hamza", "ilyes",
  "ilies", "anas", "adam", "rayan", "iskander", "mohcin", "mouhcine",
  "mohcine", "mohssen", "ali", "omar", "khalid", "khaled", "tarek",
  "tarik", "zakaria", "abdelkader", "abderrahmane", "abdelhak", "abdou",
  "nassim", "wassim", "redouane", "sidali", "fouad", "lotfi", "sami",
  "rami", "ramzi", "badis", "imad", "faycal", "aziz", "hakou",
  "أيمن", "ايمن", "محمد", "أحمد", "احمد", "أمين", "امين", "ياسين",
  "كريم", "وليد", "بلال", "سفيان", "يوسف", "إسلام", "اسلام", "أسامة",
  "اسامة", "عادل", "مهدي", "رياض", "نبيل", "سمير", "مراد", "فريد",
  "رشيد", "حكيم", "حمزة", "إلياس", "الياس", "أنس", "انس", "آدم", "ادم",
  "ريان", "إسكندر", "محسن", "علي", "عمر", "خالد", "طارق", "زكريا",
  "عبد القادر", "عبد الرحمن", "نسيم", "وسيم", "رضوان", "فؤاد", "لطفي",
  "سامي", "رامي", "رمزي", "عماد", "فيصل", "عزيز",
]);

function normalizeToken(val) {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .toLowerCase()
    .trim();
}

export function inferGenderFromRules({ text = "", profile = null } = {}) {
  if (profile?.gender === "male" || profile?.gender === "female") {
    return profile.gender;
  }

  if (text && typeof text === "string") {
    if (FEMALE_TEXT_CUES.some((p) => p.test(text))) return "female";
    if (MALE_TEXT_CUES.some((p) => p.test(text))) return "male";
  }

  const rawName =
    profile?.first_name ||
    (profile?.name ? String(profile.name).split(/\s+/)[0] : "") ||
    "";
  const firstToken = normalizeToken(rawName);
  if (firstToken) {
    if (FEMALE_NAMES.has(firstToken)) return "female";
    if (MALE_NAMES.has(firstToken)) return "male";
  }

  const username = normalizeToken(profile?.username || "");
  if (username) {
    for (const name of FEMALE_NAMES) {
      if (name.length >= 4 && username.includes(name)) return "female";
    }
    for (const name of MALE_NAMES) {
      if (name.length >= 4 && username.includes(name)) return "male";
    }
  }

  return "unknown";
}

async function inferGenderWithGemini({ text, profile, envSettings, fetchFn }) {
  const model = envSettings.geminiModel || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;

  const prompt = [
    "Determine whether the customer is male, female, or unknown based on their profile info and message.",
    'Return ONLY JSON: {"gender": "male" | "female" | "unknown"}.',
    `Profile name: ${JSON.stringify(profile?.name || profile?.first_name || "")}`,
    `Profile username: ${JSON.stringify(profile?.username || "")}`,
    `Message: ${JSON.stringify(text || "")}`,
  ].join("\n");

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!response.ok) return "unknown";
  const data = await response.json().catch(() => ({}));
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    if (parsed.gender === "male" || parsed.gender === "female") {
      return parsed.gender;
    }
  } catch {
    return "unknown";
  }
  return "unknown";
}

export async function detectSenderGender({
  text = "",
  profile = null,
  envSettings = {},
  fetchFn = globalThis.fetch,
} = {}) {
  const ruleGuess = inferGenderFromRules({ text, profile });
  if (ruleGuess !== "unknown") return ruleGuess;

  const hasNameSignal = Boolean(
    profile?.first_name || profile?.name || profile?.username
  );
  if (hasNameSignal && envSettings.geminiApiKey) {
    try {
      return await inferGenderWithGemini({
        text,
        profile,
        envSettings,
        fetchFn,
      });
    } catch {
      return "unknown";
    }
  }

  return "unknown";
}

export function formatAskWilayaPrompt(gender, config = null) {
  const prompts = config?.delivery?.askPrompts || {};
  if (gender === "male") return prompts.male || "لأي ولاية أخي؟";
  if (gender === "female") return prompts.female || "لأي ولاية أختي؟";
  return prompts.neutral || "لأي ولاية؟";
}
