import { BUILDINGS, ISLAND_REQUIREMENTS, type BuildingId } from '../calculations/building-data';
import { goodLabel } from '../calculations/good-labels';
import type { GoodId } from '../calculations/goods';
import type { Faction } from '../calculations/population';
import { FACTION_CONFIGS } from '../model';
import { BUILDING_TRANSLATIONS, type NonEnglishGameLanguage } from './building-translations';
import { GOOD_TRANSLATIONS } from './good-translations';

export type GameLanguage = 'en' | NonEnglishGameLanguage;

export type GameLanguageOption = Readonly<{
  code: GameLanguage;
  flag: string;
  label: string;
}>;

export const DEFAULT_GAME_LANGUAGE: GameLanguage = 'en';

export const GAME_LANGUAGES: readonly GameLanguageOption[] = [
  { code: 'en', flag: '🇬🇧', label: 'English' },
  { code: 'de', flag: '🇩🇪', label: 'Deutsch' },
  { code: 'fr', flag: '🇫🇷', label: 'Français' },
  { code: 'es', flag: '🇪🇸', label: 'Español' },
  { code: 'it', flag: '🇮🇹', label: 'Italiano' },
  { code: 'pl', flag: '🇵🇱', label: 'Polski' },
  { code: 'cs', flag: '🇨🇿', label: 'Čeština' },
  { code: 'ru', flag: '🇷🇺', label: 'Русский' },
] as const;

const GAME_LANGUAGE_CODES: ReadonlySet<string> = new Set(GAME_LANGUAGES.map((entry) => entry.code));

export function isGameLanguage(value: unknown): value is GameLanguage {
  return typeof value === 'string' && GAME_LANGUAGE_CODES.has(value);
}

// Official Anno 2070 population tier names per faction and language.
const ECO_TYCOON_TIERS: Readonly<Record<NonEnglishGameLanguage, readonly [string, string, string, string]>> = {
  de: ['Arbeiter', 'Angestellte', 'Ingenieure', 'Executives'],
  fr: ['Ouvriers', 'Employés', 'Ingénieurs', 'Responsables'],
  es: ['Trabajadores', 'Empleados', 'Ingenieros', 'Directores'],
  it: ['Manodopera', 'Dipendenti', 'Ingegneri', 'Manager'],
  pl: ['Robotnicy', 'Pracownicy', 'Budowniczowie', 'Kierownicy'],
  cs: ['Dělníci', 'Zaměstnanci', 'Inženýři', 'Manažeři'],
  ru: ['Рабочие', 'Служащие', 'Инженеры', 'Управляющие'],
};

const TECH_TIERS: Readonly<Record<NonEnglishGameLanguage, readonly [string, string, string]>> = {
  de: ['Laboranten', 'Forscher', 'Genies'],
  fr: ['Assistants', 'Chercheurs', 'Génies'],
  es: ['Ayudantes', 'Investigadores', 'Genios'],
  it: ['Assistenti', 'Ricercatori', 'Geni'],
  pl: ['Asystenci', 'Badacze', 'Geniusze'],
  cs: ['Asistenti', 'Výzkumníci', 'Géniové'],
  ru: ['Ассистенты', 'Исследователи', 'Гении'],
};

const TIER_TRANSLATIONS: Readonly<Record<Faction, Readonly<Record<NonEnglishGameLanguage, readonly string[]>>>> = {
  eco: ECO_TYCOON_TIERS,
  tycoon: ECO_TYCOON_TIERS,
  tech: TECH_TIERS,
};

// Official Anno 2070 island fertility and deposit names.
const REQUIREMENT_TRANSLATIONS: Readonly<Record<string, Partial<Record<NonEnglishGameLanguage, string>>>> = {
  tea: { de: 'Tee', fr: 'Thé', es: 'Té', it: 'Tè', pl: 'Herbata', cs: 'Čaj', ru: 'Чай' },
  rice: { de: 'Reis', fr: 'Riz', es: 'Arroz', it: 'Riso', pl: 'Ryż', cs: 'Rýže', ru: 'Рис' },
  vegetable: { de: 'Gemüse', fr: 'Légumes', es: 'Verduras', it: 'Verdure', pl: 'Warzywa', cs: 'Zelenina', ru: 'Овощи' },
  fruit: { de: 'Obst', fr: 'Fruits', es: 'Frutas', it: 'Frutta', pl: 'Owoce', cs: 'Ovoce', ru: 'Фрукты' },
  durumWheat: { de: 'Hartweizen', fr: 'Blé dur', es: 'Trigo duro', it: 'Grano duro', pl: 'Pszenica durum', cs: 'Tvrdá pšenice', ru: 'Твёрдая пшеница' },
  corn: { de: 'Mais', fr: 'Maïs', es: 'Maíz', it: 'Mais', pl: 'Kukurydza', cs: 'Kukuřice', ru: 'Кукуруза' },
  coffee: { de: 'Kaffee', fr: 'Café', es: 'Café', it: 'Caffè', pl: 'Kawa', cs: 'Káva', ru: 'Кофе' },
  sugar: { de: 'Zucker', fr: 'Sucre', es: 'Azúcar', it: 'Zucchero', pl: 'Cukier', cs: 'Cukr', ru: 'Сахар' },
  grapes: { de: 'Trauben', fr: 'Raisins', es: 'Uvas', it: 'Uva', pl: 'Winogrona', cs: 'Hrozny', ru: 'Виноград' },
  truffle: { de: 'Trüffel', fr: 'Truffes', es: 'Trufas', it: 'Tartufi', pl: 'Trufle', cs: 'Lanýže', ru: 'Трюфели' },
  algae: { de: 'Algen', fr: 'Algues', es: 'Algas', it: 'Alghe', pl: 'Algi', cs: 'Řasy', ru: 'Водоросли' },
  diamond: { de: 'Diamanten', fr: 'Diamants', es: 'Diamantes', it: 'Diamanti', pl: 'Diamenty', cs: 'Diamanty', ru: 'Алмазы' },
  manganeseNodule: { de: 'Manganknollen', fr: 'Nodules de manganèse', es: 'Nódulos de manganeso', it: 'Noduli di manganese', pl: 'Konkrecje manganowe', cs: 'Manganové konkrece', ru: 'Марганцевые конкреции' },
  spongeCultures: { de: 'Schwammkulturen', fr: 'Cultures d’éponges', es: 'Cultivos de esponjas', it: 'Colture di spugne', pl: 'Hodowle gąbek', cs: 'Kultury hub', ru: 'Колонии губок' },
  copperDeposit: { de: 'Kupfervorkommen', fr: 'Gisement de cuivre', es: 'Yacimiento de cobre', it: 'Giacimento di rame', pl: 'Złoże miedzi', cs: 'Ložisko mědi', ru: 'Месторождение меди' },
  coalDeposit: { de: 'Kohlevorkommen', fr: 'Gisement de charbon', es: 'Yacimiento de carbón', it: 'Giacimento di carbone', pl: 'Złoże węgla', cs: 'Ložisko uhlí', ru: 'Месторождение угля' },
  ironOreDeposit: { de: 'Eisenerzvorkommen', fr: 'Gisement de minerai de fer', es: 'Yacimiento de hierro', it: 'Giacimento di ferro', pl: 'Złoże rudy żelaza', cs: 'Ložisko železné rudy', ru: 'Месторождение железной руды' },
  sandDeposit: { de: 'Sandvorkommen (Flussbauplatz)', fr: 'Gisement de sable (rivière)' },
  goldDeposit: { de: 'Goldvorkommen (Flussbauplatz)', fr: 'Gisement d’or (rivière)' },
  oilLand: { de: 'Rohöl (Land)', fr: 'Pétrole brut (terre)' },
  oilUnderwater: { de: 'Rohöl (Unterwasser)', fr: 'Pétrole brut (sous-marin)' },
  blackSmoker: { de: 'Black Smoker', fr: 'Fumeur noir' },
  basaltDeposit: { de: 'Basaltvorkommen', fr: 'Gisement de basalte' },
  limestoneDeposit: { de: 'Kalksteinvorkommen', fr: 'Gisement de calcaire' },
  uraniumDeposit: { de: 'Uranvorkommen', fr: 'Gisement d’uranium', es: 'Yacimiento de uranio', it: 'Giacimento di uranio', pl: 'Złoże uranu', cs: 'Ložisko uranu', ru: 'Месторождение урана' },
  rubbleHeap: { de: 'Geröllhaufen', fr: 'Tas de gravats' },
  damSlot: { de: 'Staudamm-Bauplatz', fr: 'Emplacement de barrage' },
  geothermalVent: { de: 'Geothermie-Bauplatz', fr: 'Source géothermique' },
  riverSlot: { de: 'Flussbauplatz', fr: 'Emplacement de rivière' },
};

const ENGLISH_REQUIREMENT_LABELS: ReadonlyMap<string, string> = new Map(
  ISLAND_REQUIREMENTS.map((requirement) => [requirement.id, requirement.label]),
);

export function localizedBuildingLabel(id: BuildingId, lang: GameLanguage): string {
  const english = BUILDINGS[id].label;
  if (lang === 'en') return english;
  return BUILDING_TRANSLATIONS[id]?.[lang] ?? english;
}

export function localizedTierLabel(faction: Faction, tierIndex: number, lang: GameLanguage): string {
  const english = FACTION_CONFIGS[faction].tierLabels[tierIndex] ?? '';
  if (lang === 'en') return english;
  return TIER_TRANSLATIONS[faction][lang]?.[tierIndex] ?? english;
}

export function localizedGoodLabel(id: GoodId, lang: GameLanguage): string {
  const english = goodLabel(id);
  if (lang === 'en') return english;
  return GOOD_TRANSLATIONS[id]?.[lang] ?? english;
}

export function localizedRequirementLabel(id: string, lang: GameLanguage): string {
  const english = ENGLISH_REQUIREMENT_LABELS.get(id) ?? id;
  if (lang === 'en') return english;
  return REQUIREMENT_TRANSLATIONS[id]?.[lang] ?? english;
}
