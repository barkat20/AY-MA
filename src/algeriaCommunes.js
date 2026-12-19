import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CITIES_JSON_PATH = path.join(__dirname, "algeriaCities.json");

export function normalizeCommuneName(str = "") {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’\-_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Verified DHD Livraison Stop Desk communes per wilaya (exact spellings matching algeriaCities.json)
// Wilayas without DHD Stop Desks (50 Bordj Badji Mokhtar, 52 Béni Abbès, 54 In Guezzam, 56 Djanet, 57 El M'Ghair) have empty lists.
export const DHD_DESK_COMMUNES_BY_WILAYA = {
  1: ["Adrar"],
  2: ["Chlef", "Tenes"],
  3: ["Laghouat", "Aflou"],
  4: ["Oum El Bouaghi", "Aïn M'lila", "Ain Fekroun"],
  5: ["Batna", "Barika"],
  6: ["Bejaia"],
  7: ["Biskra"],
  8: ["Bechar"],
  9: ["Blida", "Boufarik", "Beni Mered", "Ouled Yaich"],
  10: ["Bouira"],
  11: ["Tamanrasset"],
  12: ["Tebessa", "Cheria"],
  13: ["Tlemcen", "Remchi", "Maghnia", "Chetouane"],
  14: ["Tiaret"],
  15: ["Tizi Ouzou", "Tizi Gheniff", "Azazga", "Ain Zaouia"],
  16: [
    "Alger Centre",
    "Bab El Oued",
    "Bab Ezzouar",
    "Baraki",
    "Bir Mourad Rais",
    "Bordj El Kiffan",
    "Cheraga",
    "Dar El Beida",
    "Djasr Kasentina",
    "Draria",
    "El Achour",
    "Kouba",
    "Reghaia",
    "Rouiba",
    "Staoueli",
    "Zeralda",
  ],
  17: ["Djelfa", "Ain Oussera"],
  18: ["Jijel", "El Milia", "Taher"],
  19: ["Setif", "El Eulma", "Ain Oulmene", "Guellal", "Ouled Sabor"],
  20: ["Saida"],
  21: ["Skikda", "Azzaba", "Collo", "El Arrouch"],
  22: ["Sidi Bel Abbes"],
  23: ["Annaba", "El Bouni"],
  24: ["Guelma", "Oued Zenati"],
  25: ["Constantine", "Didouche Mourad", "El Khroub"],
  26: ["Medea", "Beni Slimane", "Tablat"],
  27: ["Mostaganem"],
  28: ["M'Sila", "Bou Saada", "Sidi Aissa", "Berhoum"],
  29: ["Mascara"],
  30: ["Ouargla", "Hassi Messaoud"],
  31: ["Oran", "Arzew", "Bir El Djir", "Es Senia"],
  32: ["El Bayadh"],
  33: ["Illizi"],
  34: ["B. B. Arreridj"],
  35: ["Boumerdes", "Boudouaou", "Hammedi"],
  36: ["El Tarf", "Drean"],
  37: ["Tindouf"],
  38: ["Tissemsilt"],
  39: ["El Oued"],
  40: ["Khenchela"],
  41: ["Souk Ahras"],
  42: ["Tipaza", "Cherchell", "Hadjout", "Kolea"],
  43: ["Mila", "Chelghoum Laid", "Sidi Merouane"],
  44: ["Ain Defla", "Miliana", "Khemis Miliana"],
  45: ["Mecheria", "Naama"],
  46: ["Ain Temouchent", "Beni Saf"],
  47: ["Ghardaia", "Bounoura"],
  48: ["Relizane"],
  49: ["Timimoun"],
  50: [],
  51: ["Ouled Djellal"],
  52: [],
  53: ["Ain Salah"],
  54: [],
  55: ["Touggourt"],
  56: [],
  57: [],
  58: ["El Meniaa"],
};

const DHD_DESK_LOOKUP = new Map(
  Object.entries(DHD_DESK_COMMUNES_BY_WILAYA).map(([code, names]) => [
    Number(code),
    new Set((names || []).map(normalizeCommuneName)),
  ])
);

let cachedCommunes = null;

export function loadAllCommunes() {
  if (cachedCommunes) return cachedCommunes;
  const raw = JSON.parse(fs.readFileSync(CITIES_JSON_PATH, "utf8"));
  cachedCommunes = (Array.isArray(raw) ? raw : []).map((c) => {
    const wilayaCode = Number(c.wilayaCode);
    const name = String(c.name || "").trim();
    const nameAr = String(c.nameAr || "").trim();
    const deskSet = DHD_DESK_LOOKUP.get(wilayaCode);
    const hasDhdDesk = Boolean(
      deskSet && (deskSet.has(normalizeCommuneName(name)) || deskSet.has(normalizeCommuneName(nameAr)))
    );
    return {
      wilayaCode,
      name,
      nameAr,
      hasDhdDesk,
    };
  });
  return cachedCommunes;
}

export function getCommunesForWilaya(wilayaCode, { deliveryType = "home", liveDesksMap = null } = {}) {
  const code = Number(wilayaCode);
  const all = loadAllCommunes().filter((c) => c.wilayaCode === code);
  if (deliveryType !== "desk") {
    return all;
  }
  const liveSet = liveDesksMap?.get?.(code) || null;
  return all.filter((c) => {
    if (liveSet) {
      return liveSet.has(normalizeCommuneName(c.name)) || liveSet.has(normalizeCommuneName(c.nameAr));
    }
    return c.hasDhdDesk;
  });
}

export function findCommuneInWilaya(wilayaCode, communeInput, { deliveryType = "home", liveDesksMap = null } = {}) {
  const normTarget = normalizeCommuneName(communeInput);
  if (!normTarget) return null;
  const allInWilaya = getCommunesForWilaya(wilayaCode, { deliveryType: "home" });
  const matched = allInWilaya.find(
    (c) => normalizeCommuneName(c.name) === normTarget || normalizeCommuneName(c.nameAr) === normTarget
  );
  if (!matched) return null;
  if (deliveryType === "desk") {
    const deskList = getCommunesForWilaya(wilayaCode, { deliveryType: "desk", liveDesksMap });
    if (deskList.length === 0) return null;
    const isDesk = deskList.some((d) => normalizeCommuneName(d.name) === normalizeCommuneName(matched.name));
    if (!isDesk) return null;
  }
  return matched;
}
