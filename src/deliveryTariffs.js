// Dynamic Delivery Zones & Tariffs Engine (preloaded with Algerian Wilayas DHD baseline)

export function adjustHomeTariff(rawHome) {
  if (rawHome === 400) return 450;
  if (rawHome === 600) return 650;
  if (rawHome === 700) return 650;
  if (rawHome === 750) return 700;
  if (rawHome === 800) return 750;
  if (rawHome > 800) return rawHome - 100;
  return rawHome;
}

export function adjustDeskTariff(code, rawDesk) {
  if (rawDesk === 0) return null;
  if (code === 9 || code === 16) return 300;
  if (rawDesk === 400) return 450;
  if (rawDesk === 500) return 450;
  if (rawDesk === 550) return 500;
  if (rawDesk === 600) return 550;
  return rawDesk;
}

const RAW_WILAYAS = [
  { code: 1, nameFr: "Adrar", nameAr: "أدرار", rawHome: 1100, rawDesk: 600, aliases: ["ادرار", "أدرار", "adrar"] },
  { code: 2, nameFr: "Chlef", nameAr: "الشلف", rawHome: 700, rawDesk: 400, aliases: ["الشلف", "شلف", "chlef"] },
  { code: 3, nameFr: "Laghouat", nameAr: "الأغواط", rawHome: 900, rawDesk: 500, aliases: ["الأغواط", "الاغواط", "لاغواط", "اغواط", "laghouat"] },
  { code: 4, nameFr: "Oum El Bouaghi", nameAr: "أم البواقي", rawHome: 800, rawDesk: 400, aliases: ["أم البواقي", "ام البواقي", "oum el bouaghi", "oum bouaghi"] },
  { code: 5, nameFr: "Batna", nameAr: "باتنة", rawHome: 800, rawDesk: 400, aliases: ["باتنة", "باتنه", "batna"] },
  { code: 6, nameFr: "Béjaïa", nameAr: "بجاية", rawHome: 700, rawDesk: 400, aliases: ["بجاية", "بجايه", "bejaia", "bgayet"] },
  { code: 7, nameFr: "Biskra", nameAr: "بسكرة", rawHome: 900, rawDesk: 500, aliases: ["بسكرة", "بسكره", "biskra"] },
  { code: 8, nameFr: "Béchar", nameAr: "بشار", rawHome: 1100, rawDesk: 600, aliases: ["بشار", "bechar"] },
  { code: 9, nameFr: "Blida", nameAr: "البليدة", rawHome: 500, rawDesk: 250, aliases: ["البليدة", "بليدة", "بليده", "blida"] },
  { code: 10, nameFr: "Bouira", nameAr: "البويرة", rawHome: 650, rawDesk: 400, aliases: ["البويرة", "بويرة", "بويره", "bouira"] },
  { code: 11, nameFr: "Tamanrasset", nameAr: "تمنراست", rawHome: 1300, rawDesk: 800, aliases: ["تمنراست", "تامنراست", "tamanrasset", "tam"] },
  { code: 12, nameFr: "Tébessa", nameAr: "تبسة", rawHome: 800, rawDesk: 500, aliases: ["تبسة", "تبسه", "tebessa"] },
  { code: 13, nameFr: "Tlemcen", nameAr: "تلمسان", rawHome: 800, rawDesk: 400, aliases: ["تلمسان", "tlemcen"] },
  { code: 14, nameFr: "Tiaret", nameAr: "تيارت", rawHome: 800, rawDesk: 400, aliases: ["تيارت", "tiaret"] },
  { code: 15, nameFr: "Tizi Ouzou", nameAr: "تيزي وزو", rawHome: 650, rawDesk: 400, aliases: ["تيزي وزو", "تيزي", "tizi ouzou", "tizi-ouzou", "tizi"] },
  { code: 16, nameFr: "Alger", nameAr: "الجزائر العاصمة", rawHome: 400, rawDesk: 200, aliases: ["الجزائر العاصمة", "الجزائر", "العاصمة", "جزائر", "دزاير", "الجي", "ألجي", "alger", "algiers", "ager", "alge", "dzair"] },
  { code: 17, nameFr: "Djelfa", nameAr: "الجلفة", rawHome: 900, rawDesk: 500, aliases: ["الجلفة", "جلفة", "جلفه", "djelfa"] },
  { code: 18, nameFr: "Jijel", nameAr: "جيجل", rawHome: 700, rawDesk: 400, aliases: ["جيجل", "jijel"] },
  { code: 19, nameFr: "Sétif", nameAr: "سطيف", rawHome: 700, rawDesk: 400, aliases: ["سطيف", "ستيف", "setif"] },
  { code: 20, nameFr: "Saïda", nameAr: "سعيدة", rawHome: 800, rawDesk: 400, aliases: ["سعيدة", "سعيده", "saida"] },
  { code: 21, nameFr: "Skikda", nameAr: "سكيكدة", rawHome: 700, rawDesk: 400, aliases: ["سكيكدة", "سكيكده", "skikda"] },
  { code: 22, nameFr: "Sidi Bel Abbès", nameAr: "سيدي بلعباس", rawHome: 700, rawDesk: 400, aliases: ["سيدي بلعباس", "بلعباس", "sidi bel abbes", "bel abbes", "sba"] },
  { code: 23, nameFr: "Annaba", nameAr: "عنابة", rawHome: 700, rawDesk: 400, aliases: ["عنابة", "عنابه", "annaba"] },
  { code: 24, nameFr: "Guelma", nameAr: "قالمة", rawHome: 800, rawDesk: 400, aliases: ["قالمة", "قالما", "قالمه", "guelma"] },
  { code: 25, nameFr: "Constantine", nameAr: "قسنطينة", rawHome: 700, rawDesk: 400, aliases: ["قسنطينة", "قسنطينه", "constantine"] },
  { code: 26, nameFr: "Médéa", nameAr: "المدية", rawHome: 600, rawDesk: 400, aliases: ["المدية", "مدية", "مديه", "medea"] },
  { code: 27, nameFr: "Mostaganem", nameAr: "مستغانم", rawHome: 700, rawDesk: 400, aliases: ["مستغانم", "mostaganem", "mosta"] },
  { code: 28, nameFr: "M'Sila", nameAr: "المسيلة", rawHome: 800, rawDesk: 500, aliases: ["المسيلة", "مسيلة", "مسيله", "msila", "m sila"] },
  { code: 29, nameFr: "Mascara", nameAr: "معسكر", rawHome: 700, rawDesk: 400, aliases: ["معسكر", "mascara"] },
  { code: 30, nameFr: "Ouargla", nameAr: "ورقلة", rawHome: 1000, rawDesk: 500, aliases: ["ورقلة", "ورقله", "ouargla"] },
  { code: 31, nameFr: "Oran", nameAr: "وهران", rawHome: 700, rawDesk: 400, aliases: ["وهران", "oran", "wahran"] },
  { code: 32, nameFr: "El Bayadh", nameAr: "البيض", rawHome: 1000, rawDesk: 500, aliases: ["البيض", "el bayadh", "bayadh"] },
  { code: 33, nameFr: "Illizi", nameAr: "إليزي", rawHome: 1300, rawDesk: 600, aliases: ["إليزي", "اليزي", "illizi", "ilizi"] },
  { code: 34, nameFr: "Bordj Bou Arreridj", nameAr: "برج بوعريريج", rawHome: 700, rawDesk: 400, aliases: ["برج بوعريريج", "بوعريريج", "البرج", "bordj bou arreridj", "bordj", "bba"] },
  { code: 35, nameFr: "Boumerdès", nameAr: "بومرداس", rawHome: 600, rawDesk: 350, aliases: ["بومرداس", "boumerdes"] },
  { code: 36, nameFr: "El Tarf", nameAr: "الطارف", rawHome: 800, rawDesk: 400, aliases: ["الطارف", "طارف", "el tarf", "tarf"] },
  { code: 37, nameFr: "Tindouf", nameAr: "تندوف", rawHome: 1300, rawDesk: 600, aliases: ["تندوف", "tindouf"] },
  { code: 38, nameFr: "Tissemsilt", nameAr: "تيسمسيلت", rawHome: 800, rawDesk: 400, aliases: ["تيسمسيلت", "تسمسيلت", "tissemsilt"] },
  { code: 39, nameFr: "El Oued", nameAr: "الوادي", rawHome: 900, rawDesk: 500, aliases: ["الوادي", "وادي سوف", "واد سوف", "el oued", "oued souf"] },
  { code: 40, nameFr: "Khenchela", nameAr: "خنشلة", rawHome: 800, rawDesk: 500, aliases: ["خنشلة", "خنشله", "khenchela"] },
  { code: 41, nameFr: "Souk Ahras", nameAr: "سوق أهراس", rawHome: 800, rawDesk: 500, aliases: ["سوق أهراس", "سوق اهراس", "souk ahras", "souk-ahras"] },
  { code: 42, nameFr: "Tipaza", nameAr: "تيبازة", rawHome: 600, rawDesk: 350, aliases: ["تيبازة", "تيبازه", "tipaza"] },
  { code: 43, nameFr: "Mila", nameAr: "ميلة", rawHome: 700, rawDesk: 400, aliases: ["ميلة", "ميله", "mila"] },
  { code: 44, nameFr: "Aïn Defla", nameAr: "عين الدفلى", rawHome: 600, rawDesk: 400, aliases: ["عين الدفلى", "عين دفلى", "ain defla"] },
  { code: 45, nameFr: "Naâma", nameAr: "النعامة", rawHome: 1000, rawDesk: 500, aliases: ["النعامة", "نعامة", "نعامه", "naama"] },
  { code: 46, nameFr: "Aïn Témouchent", nameAr: "عين تموشنت", rawHome: 700, rawDesk: 500, aliases: ["عين تموشنت", "تموشنت", "ain temouchent", "temouchent"] },
  { code: 47, nameFr: "Ghardaïa", nameAr: "غرداية", rawHome: 1000, rawDesk: 500, aliases: ["غرداية", "غردايه", "ghardaia"] },
  { code: 48, nameFr: "Relizane", nameAr: "غليزان", rawHome: 700, rawDesk: 400, aliases: ["غليزان", "relizane"] },
  { code: 49, nameFr: "Timimoun", nameAr: "تيميمون", rawHome: 1300, rawDesk: 600, aliases: ["تيميمون", "تميمون", "timimoun"] },
  { code: 50, nameFr: "Bordj Badji Mokhtar", nameAr: "برج باجي مختار", rawHome: 1300, rawDesk: 0, aliases: ["برج باجي مختار", "باجي مختار", "bordj badji mokhtar", "bbm"] },
  { code: 51, nameFr: "Ouled Djellal", nameAr: "أولاد جلال", rawHome: 900, rawDesk: 500, aliases: ["أولاد جلال", "اولاد جلال", "وادي جلال", "oued djellal", "ouled djellal"] },
  { code: 52, nameFr: "Béni Abbès", nameAr: "بني عباس", rawHome: 1300, rawDesk: 0, aliases: ["بني عباس", "beni abbes"] },
  { code: 53, nameFr: "In Salah", nameAr: "عين صالح", rawHome: 1300, rawDesk: 600, aliases: ["عين صالح", "ان صالح", "إن صالح", "in salah", "ain salah"] },
  { code: 54, nameFr: "In Guezzam", nameAr: "عين قزام", rawHome: 1400, rawDesk: 0, aliases: ["عين قزام", "ان قزام", "in guezzam", "ain guezzam"] },
  { code: 55, nameFr: "Touggourt", nameAr: "تقرت", rawHome: 900, rawDesk: 500, aliases: ["تقرت", "توقرت", "touggourt"] },
  { code: 56, nameFr: "Djanet", nameAr: "جانت", rawHome: 1300, rawDesk: 0, aliases: ["جانت", "djanet"] },
  { code: 57, nameFr: "El M'Ghair", nameAr: "المغير", rawHome: 900, rawDesk: 0, aliases: ["المغير", "مغير", "el mghair", "mghair", "el m ghair"] },
  { code: 58, nameFr: "El Meniaa", nameAr: "المنيعة", rawHome: 1000, rawDesk: 500, aliases: ["المنيعة", "منيعة", "منيعه", "el meniaa", "el menia", "meniaa"] },
];

export const WILAYA_TARIFFS = RAW_WILAYAS.map((w) => ({
  ...w,
  homePrice: adjustHomeTariff(w.rawHome),
  deskPrice: adjustDeskTariff(w.code, w.rawDesk),
  available: true,
  isCustom: false,
}));

const BASE_WILAYA_BY_CODE = new Map(WILAYA_TARIFFS.map((w) => [w.code, w]));

function getOverridesMap(config) {
  return config?.delivery?.overrides || config?.deliveryOverrides || {};
}

export function applyDeliveryOverrides(wilaya, config) {
  if (!wilaya) return null;
  const overrides = getOverridesMap(config);
  const override = overrides[String(wilaya.code)];
  if (!override || typeof override !== "object") return wilaya;
  return {
    ...wilaya,
    homePrice:
      override.homePrice !== undefined && Number.isFinite(Number(override.homePrice))
        ? Number(override.homePrice)
        : wilaya.homePrice,
    deskPrice:
      override.deskPrice === null
        ? null
        : override.deskPrice !== undefined && Number.isFinite(Number(override.deskPrice))
        ? Number(override.deskPrice)
        : wilaya.deskPrice,
    available:
      typeof override.available === "boolean"
        ? override.available
        : wilaya.available !== false,
    isOverridden: true,
  };
}

export function getEffectiveZones(config = null) {
  const byCode = new Map();
  for (const raw of WILAYA_TARIFFS) {
    byCode.set(raw.code, applyDeliveryOverrides({ ...raw }, config));
  }
  const customZones = Array.isArray(config?.delivery?.customZones)
    ? config.delivery.customZones
    : [];
  for (const cz of customZones) {
    const code = Number(cz.code);
    if (!Number.isInteger(code) || code <= 0) continue;
    const base = byCode.get(code);
    const mergedAliases = Array.from(
      new Set([
        ...(base?.aliases || []),
        ...(Array.isArray(cz.aliases) ? cz.aliases : []),
        cz.nameAr,
        cz.nameFr,
      ].filter(Boolean))
    );
    const zone = {
      code,
      nameFr: cz.nameFr || base?.nameFr || `Zone ${code}`,
      nameAr: cz.nameAr || base?.nameAr || `منطقة ${code}`,
      homePrice: Number.isFinite(Number(cz.homePrice))
        ? Number(cz.homePrice)
        : base?.homePrice ?? 0,
      deskPrice:
        cz.deskPrice === null
          ? null
          : Number.isFinite(Number(cz.deskPrice))
          ? Number(cz.deskPrice)
          : base?.deskPrice ?? null,
      aliases: mergedAliases,
      available: cz.available !== false,
      isCustom: !base,
      isOverridden: Boolean(base),
    };
    byCode.set(code, applyDeliveryOverrides(zone, config));
  }
  return Array.from(byCode.values()).sort((a, b) => a.code - b.code);
}

export function getWilayaByCode(code, config = null) {
  const zones = getEffectiveZones(config);
  return zones.find((z) => z.code === Number(code)) || null;
}

export function getBaseWilayaByCode(code) {
  return BASE_WILAYA_BY_CODE.get(Number(code)) || null;
}

export function normalizeWilayaText(str) {
  if (!str || typeof str !== "string") return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .replace(/['’\-_.،,?؟!:/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findWilayaInText(text, { allowBareCode = false, config = null } = {}) {
  if (!text || typeof text !== "string") return null;
  const norm = normalizeWilayaText(text);
  if (!norm) return null;

  const zones = getEffectiveZones(config);
  const byCode = new Map(zones.map((z) => [z.code, z]));

  const aliasEntries = zones
    .flatMap((w) =>
      (w.aliases || [w.nameAr, w.nameFr]).map((alias) => ({
        wilaya: w,
        norm: normalizeWilayaText(alias),
      }))
    )
    .filter((e) => e.norm)
    .sort((a, b) => b.norm.length - a.norm.length);

  const padded = ` ${norm} `;
  for (const entry of aliasEntries) {
    if (entry.norm === "tam") continue;
    const escaped = entry.norm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(
      `(?:^|\\s)(?:و?(?:لل|ل|ب|ف))?(?:ولايه\\s+)?${escaped}(?:\\s|$)`
    );
    if (regex.test(padded)) {
      return entry.wilaya;
    }
  }

  const explicitCodeMatch = norm.match(
    /(?:ولايه|wilaya|code|zone|توصيل|التوصيل|^ل)\s*0?(\d{1,3})\b/
  );
  if (explicitCodeMatch) {
    const code = Number(explicitCodeMatch[1]);
    if (byCode.has(code)) return byCode.get(code);
  }

  if (allowBareCode) {
    const bareMatch = norm.match(/^0?(\d{1,3})$/);
    if (bareMatch) {
      const code = Number(bareMatch[1]);
      if (byCode.has(code)) return byCode.get(code);
    }
  }

  return null;
}

export function isExplicitProductPriceQuestion(text, config = null) {
  if (!text || typeof text !== "string") return false;
  const lower = text.toLowerCase();
  const products = Array.isArray(config?.products) ? config.products : [];
  for (const p of products) {
    if (p.active === false) continue;
    const tokens = [p.name, ...(Array.isArray(p.keywords) ? p.keywords : [])]
      .map((t) => String(t || "").trim().toLowerCase())
      .filter((t) => t.length >= 2);
    if (tokens.some((tok) => lower.includes(tok))) {
      return true;
    }
  }
  return /(المنتج|السعر|ثمن|سعر|الشال|شال|produit|product|article)/i.test(text);
}

const DELIVERY_PRICE_PATTERNS = [
  /(سعر|ثمن|سومه|سومة|تمن|تكلفه|تكلفة|بشحال|شحال|كم|بكم|قداه|قديش)\s*(?:ال)?(?:توصيل|ليفرزون|ليفريزون|شحن|توصيلكم)/i,
  /(?:التوصيل|توصيل|ليفرزون|ليفريزون)\s*(?:بشحال|شحال|بكم|كم|قداه|قديش|سعره|ثمنه|تمنه|بقداش)/i,
  /(?:سعر\s*)?(?:التوصيل|توصيل)\s*(?:ل|الي|إلى|الى|لولاية|لولايه|عندنا)/i,
  /\b(prix|tarif|co[uû]t|frais|combien|ch7al|chhal|chhalle|bch7al|bchhal|si3r|si3re|se3r)\b.*\b(livraison|livrison|transport|delivery|shipping|tawsil|tawsile|tawssil|twsil)\b/i,
  /\b(livraison|livrison|delivery|shipping|tawsil|tawsile|tawssil|twsil)\b.*\b(prix|tarif|cost|price|how much|combien|ch7al|chhal|chhalle|bch7al|bchhal|si3r|si3re|se3r)\b/i,
  /^(?:ال)?(?:توصيل|ليفرزون|ليفريزون|livraison|livrison|delivery|tawsil|tawsile)\s*[؟?!.]*$/i,
];

export function isDeliveryPriceInquiry(text, config = null) {
  if (!text || typeof text !== "string") return false;
  if (config?.delivery?.enabled === false) return false;
  const trimmed = text.trim();
  if (/(?:^|\s)(متى|وقتاش|quand|when)(?=\s|$|[؟?!,.])/i.test(trimmed)) {
    return false;
  }
  if (DELIVERY_PRICE_PATTERNS.some((p) => p.test(trimmed))) {
    return true;
  }
  if (
    !isExplicitProductPriceQuestion(trimmed, config) &&
    findWilayaInText(trimmed, { allowBareCode: false, config })
  ) {
    return true;
  }
  return false;
}

export const ASK_WILAYA_TEXT = "لأي ولاية أخي / أختي؟";

function formatWilayaToPhrase(nameAr) {
  const clean = String(nameAr || "").trim();
  if (clean.startsWith("ال")) {
    return `ل${clean.slice(1)}`;
  }
  return `ل${clean}`;
}

export function formatWilayaReply(wilaya, config = null) {
  const effective = applyDeliveryOverrides(wilaya, config);
  if (!effective) return "";
  if (effective.available === false) {
    return (
      config?.delivery?.unavailableMessage ||
      "عذراً، التوصيل لهذه الولاية غير متوفر حالياً في جدول التوصيل."
    );
  }

  const currency =
    config?.pricing?.currencyLabel?.toLowerCase() === "da"
      ? "da"
      : config?.pricing?.currencyLabel || "da";
  const deskUnavailable = config?.delivery?.deskUnavailableLabel || "غير متوفر";
  const courier = config?.delivery?.courierName ?? "DHD Livraison";
  const template =
    config?.delivery?.replyTemplate ||
    "التوصيل {toZone} :\nللبيت :{homePrice} {currency}\nللمكتب :{deskPrice}\n{courier}";

  const toZone = formatWilayaToPhrase(effective.nameAr || effective.nameFr);
  const deskText =
    effective.deskPrice !== null && effective.deskPrice !== undefined
      ? `${effective.deskPrice} ${currency}`
      : deskUnavailable;

  const vars = {
    wilaya: effective.nameAr || effective.nameFr,
    wilayaAr: effective.nameAr || effective.nameFr,
    wilayaFr: effective.nameFr || effective.nameAr,
    toZone,
    homePrice: String(effective.homePrice),
    deskPrice: deskText,
    currency,
    courier,
  };

  return template
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (m, key) =>
      Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : m
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
