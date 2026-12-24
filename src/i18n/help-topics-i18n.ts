import { HELP_TOPICS, type HelpTopicId } from '../help-topics';
import type { NonEnglishGameLanguage } from './building-translations';
import type { GameLanguage } from './game-terms';

type HelpTopicCopy = Readonly<{ title: string; text: string }>;

const MORE_IN_GUIDE: Readonly<Record<GameLanguage, string>> = {
  en: 'More in the guide',
  de: 'Mehr in der Anleitung',
  fr: 'Plus dans le guide',
  es: 'Más en la guía',
  it: 'Altro nella guida',
  pl: 'Więcej w poradniku',
  cs: 'Více v průvodci',
  ru: 'Подробнее в справке',
};

const HELP_TOPICS_LOCALIZED: Readonly<Record<NonEnglishGameLanguage, Readonly<Record<HelpTopicId, HelpTopicCopy>>>> = {
  de: {
    islandTrade: {
      title: 'Handel',
      text: 'Grün + wird von dieser Insel verschifft; Blau − wird empfangen. Nach dem Punkt steht, was nach dem Handel noch übrig ist oder fehlt.',
    },
    localCoverage: {
      title: 'Lokale Versorgung',
      text: 'Waren, die diese Insel erzeugt oder benötigt, nach Status gruppiert. „Fehlen“ bedeutet nach Importen weiterhin ungedeckt. Die Filter werden je Insel im Browser gespeichert.',
    },
    buildNext: {
      title: 'Als Nächstes bauen',
      text: 'Schnellaktionen für Waren, die hier und gesamt fehlen. Ketten mit Zutaten werden auf Inseln vorgeschlagen, die sie bereits betreiben; Waren mit Überschuss auf anderen Inseln brauchen eine Handelsroute.',
    },
    includeLocked: {
      title: 'Gesperrt oder ungeprüft',
      text: 'Die Liste blendet Gebäude aus, die deine Bevölkerung noch nicht freigeschaltet hat. Aktiviere dies, um alle Gebäude inkl. Forschung, Bauplänen und Events anzuzeigen.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Produktivität dieses Gebäudetyps auf dieser Insel. Skaliert Erzeugung und Zutatenverbrauch, aber keinen Brennstoff.',
    },
    headroom: {
      title: 'Spielraum',
      text: 'Wie viele zusätzliche Einwohner deiner höchsten Stufe deine übrigen Waren versorgen könnten und was zuerst begrenzt.',
    },
    bottlenecks: {
      title: 'Versorgung & Engpässe',
      text: 'Die Waren, die alle Inseln zusammen begrenzen. „X von Y benötigt“ vergleicht Erzeugung (plus Zukauf) für Bewohner mit dem Bedarf; unterversorgte Ketten zeigen die fehlende Zutat.',
    },
    transferNeeds: {
      title: 'Handelsbedarf',
      text: 'Waren, die auf einer Insel fehlen und auf einer anderen übrig sind, oder gesamt fehlen. Übrige Waren können verschifft werden; „fehlen gesamt“ erfordert ein weiteres Gebäude.',
    },
    growthTargets: {
      title: 'Wachstumsziele',
      text: '„Inseln folgen“ plant vom Ist-Stand; „Nach Häusern“, „Nach Einwohnern“ oder „Nach Einheitenlimit“ setzt ein Ziel und erstellt Meilensteine dorthin.',
    },
  },
  fr: {
    islandTrade: {
      title: 'Commerce',
      text: 'Vert + : expédié par cette île ; bleu − : reçu. Après le point : ce qui reste en excédent ou manquant une fois les échanges répartis.',
    },
    localCoverage: {
      title: 'Couverture locale',
      text: 'Biens produits ou requis sur cette île, groupés par statut. « Manquants » signifie non couvert après importations. Les filtres sont mémorisés par île dans ce navigateur.',
    },
    buildNext: {
      title: 'Construire ensuite',
      text: 'Raccourcis pour les biens manquants ici et au total. Les chaînes à intrants sont proposées là où elles tournent déjà ; les biens en excédent ailleurs nécessitent une route commerciale.',
    },
    includeLocked: {
      title: 'Verrouillés ou non vérifiés',
      text: 'La liste masque les bâtiments pas encore débloqués par votre population. Activez cette option pour tout afficher, y compris recherche, plans et événements.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Productivité de ce type de bâtiment sur cette île. Adapte la production et les intrants consommés, mais pas le carburant.',
    },
    headroom: {
      title: 'Marge',
      text: 'Nombre d’habitants supplémentaires de votre niveau le plus élevé que vos excédents peuvent nourrir, et ce qui bloque en premier.',
    },
    bottlenecks: {
      title: 'Couverture & goulots',
      text: 'Les biens qui limitent toutes vos îles réunies. « X sur Y requis » compare la production (plus achats) pour les habitants à leurs besoins ; les chaînes en pénurie pointent l’intrant manquant.',
    },
    transferNeeds: {
      title: 'Besoins de transfert',
      text: 'Biens manquants sur une île et en excédent sur une autre, ou manquants au total. L’excédent peut être transporté ; « manquent au total » demande un bâtiment de plus.',
    },
    growthTargets: {
      title: 'Objectifs de croissance',
      text: '« Suivre les îles » part de l’existant ; « Par maisons », « Par population » ou « Par limite d’unités » fixe un objectif et génère les jalons.',
    },
  },
  es: {
    islandTrade: {
      title: 'Comercio',
      text: 'Verde + es lo que envía esta isla; azul − lo que recibe. Tras el punto: lo que aún sobra o falta al repartir el comercio.',
    },
    localCoverage: {
      title: 'Cobertura local',
      text: 'Bienes que esta isla produce o necesita, agrupados por estado. «Faltan» significa sin cubrir tras importaciones. Los filtros se guardan por isla en este navegador.',
    },
    buildNext: {
      title: 'Construir siguiente',
      text: 'Atajos para bienes que faltan aquí y en total. Las cadenas con insumos se sugieren en islas que ya las tienen; si otra isla tiene sobrante, basta una ruta comercial.',
    },
    includeLocked: {
      title: 'Bloqueados o sin verificar',
      text: 'La lista oculta edificios aún no desbloqueados por tu población. Actívalo para ver todos, incluidos investigación, planos y eventos.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Productividad de este tipo de edificio en esta isla. Escala la producción y los insumos, pero no el combustible.',
    },
    headroom: {
      title: 'Margen',
      text: 'Cuántos habitantes más de tu nivel superior podrían abastecer tus sobrantes y qué te detiene primero.',
    },
    bottlenecks: {
      title: 'Cobertura y cuellos de botella',
      text: 'Los bienes que limitan todas tus islas juntas. «X de Y necesarios» compara lo producido (más compras) para residentes con lo necesario; las cadenas sin insumos señalan el insumo faltante.',
    },
    transferNeeds: {
      title: 'Necesidades de transferencia',
      text: 'Bienes que faltan en una isla mientras sobran en otra, o faltan en total. Lo que sobra se puede enviar; «faltan en total» requiere otro edificio.',
    },
    growthTargets: {
      title: 'Objetivos de crecimiento',
      text: '«Seguir islas» planifica desde lo actual; «Por casas», «Por población» o «Por límite de unidades» fija una meta y crea los hitos.',
    },
  },
  it: {
    islandTrade: {
      title: 'Commercio',
      text: 'Verde + è ciò che questa isola esporta; blu − ciò che riceve. Dopo il punto: quanto resta in eccesso o mancante dopo gli scambi.',
    },
    localCoverage: {
      title: 'Copertura locale',
      text: 'Beni prodotti o richiesti su questa isola, raggruppati per stato. «Mancanti» indica ciò che resta scoperto dopo le importazioni. I filtri sono salvati per isola in questo browser.',
    },
    buildNext: {
      title: 'Costruisci poi',
      text: 'Scorciatoie per i beni mancanti qui e in totale. Le catene con ingredienti sono suggerite dove già operano; i beni in eccesso altrove richiedono una rotta commerciale.',
    },
    includeLocked: {
      title: 'Bloccati o non verificati',
      text: 'L’elenco nasconde gli edifici non ancora sbloccati dalla popolazione. Attivalo per mostrare tutto, inclusi ricerca, progetti ed eventi.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Produttività di questo tipo di edificio su questa isola. Scala produzione e ingredienti, ma non il carburante.',
    },
    headroom: {
      title: 'Margine',
      text: 'Quanti abitanti in più del tuo livello più alto possono essere sostenuti dalle eccedenze e cosa ti ferma per primo.',
    },
    bottlenecks: {
      title: 'Copertura e colli di bottiglia',
      text: 'I beni che limitano tutte le isole insieme. «X di Y necessari» confronta produzione (più acquisti) per i residenti con il fabbisogno; le catene a secco indicano l’ingrediente mancante.',
    },
    transferNeeds: {
      title: 'Bisogni di trasferimento',
      text: 'Beni mancanti su un’isola e in eccesso su un’altra, o mancanti in totale. L’eccesso può essere spedito; «mancano in totale» richiede un altro edificio.',
    },
    growthTargets: {
      title: 'Obiettivi di crescita',
      text: '«Segui isole» parte dallo stato attuale; «Per case», «Per popolazione» o «Per limite unità» imposta un traguardo e costruisce le tappe.',
    },
  },
  pl: {
    islandTrade: {
      title: 'Handel',
      text: 'Zielone + to eksport z tej wyspy; niebieskie − to import. Po kropce: ile zostaje nadwyżki lub nadal brakuje po podziale handlu.',
    },
    localCoverage: {
      title: 'Lokalne pokrycie',
      text: 'Towary produkowane lub potrzebne na tej wyspie, pogrupowane wg statusu. „Brakuje” oznacza niedobór po imporcie. Filtry zapisywane są na wyspę w przeglądarce.',
    },
    buildNext: {
      title: 'Zbuduj dalej',
      text: 'Skróty dla towarów brakujących tutaj i łącznie. Łańcuchy z surowcami sugerowane są na wyspach, które już je mają; przy nadwyżce gdzie indziej potrzebna jest trasa handlowa.',
    },
    includeLocked: {
      title: 'Zablokowane lub niezweryfikowane',
      text: 'Lista ukrywa budynki jeszcze nieodblokowane przez populację. Włącz tę opcję, aby zobaczyć wszystkie, w tym badania, plany i wydarzenia.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Produktywność tego typu budynku na wyspie. Skaluje produkcję i zużycie surowców, ale nie paliwa.',
    },
    headroom: {
      title: 'Zapas',
      text: 'Ilu dodatkowych mieszkańców najwyższego poziomu utrzymają obecne nadwyżki i co zatrzyma wzrost jako pierwsze.',
    },
    bottlenecks: {
      title: 'Pokrycie i wąskie gardła',
      text: 'Towary ograniczające wszystkie wyspy łącznie. „X z Y potrzebnych” porównuje produkcję (i zakupy) dla mieszkańców z popytem; zagłodzone łańcuchy wskazują brakujący surowiec.',
    },
    transferNeeds: {
      title: 'Potrzeby transportowe',
      text: 'Towary brakujące na jednej wyspie przy nadwyżce na innej lub brakujące łącznie. Nadwyżkę można przewieźć; „brakuje łącznie” wymaga kolejnego budynku.',
    },
    growthTargets: {
      title: 'Cele rozwoju',
      text: '„Śledź wyspy” planuje od obecnego stanu; „Według domów”, „Według populacji” lub „Według limitu jednostek” wyznacza cel i etapy.',
    },
  },
  cs: {
    islandTrade: {
      title: 'Obchod',
      text: 'Zelené + ostrov vyváží; modré − přijímá. Za tečkou: co zbývá přebývajícího nebo stále chybí po rozdělení obchodu.',
    },
    localCoverage: {
      title: 'Místní pokrytí',
      text: 'Zboží vyráběné nebo potřebné na tomto ostrově podle stavu. „Chybí“ znamená nepokryto ani po dovozu. Filtry se ukládají pro každý ostrov v prohlížeči.',
    },
    buildNext: {
      title: 'Postavit dále',
      text: 'Zkratky pro zboží chybějící zde i celkem. Řetězce se vstupy se navrhují na ostrovech, kde už běží; zboží s přebytkem jinde potřebuje obchodní trasu.',
    },
    includeLocked: {
      title: 'Zamčené nebo neověřené',
      text: 'Seznam skrývá budovy, které populace ještě neodemkla. Zapněte pro zobrazení všech, včetně výzkumu, plánů a událostí.',
    },
    prodPercent: {
      title: 'Prod. %',
      text: 'Produktivita tohoto typu budovy na ostrově. Škáluje výrobu i spotřebu vstupů, ale nikoli palivo.',
    },
    headroom: {
      title: 'Rezerva',
      text: 'Kolik dalších obyvatel nejvyšší úrovně zvládnou uživit současné přebytky a co vás zastaví jako první.',
    },
    bottlenecks: {
      title: 'Pokrytí a úzká hrdla',
      text: 'Zboží omezující všechny ostrovy dohromady. „X z Y potřeba“ porovnává výrobu (plus nákup) pro obyvatele s potřebou; podvyživené řetězce ukazují chybějící vstup.',
    },
    transferNeeds: {
      title: 'Potřeby převozu',
      text: 'Zboží chybějící na jednom ostrově, zatímco jinde přebývá, nebo chybí celkem. Přebytek lze převézt; „chybí celkem“ vyžaduje další budovu.',
    },
    growthTargets: {
      title: 'Cíle růstu',
      text: '„Sledovat ostrovy“ vychází ze současného stavu; „Podle domů“, „Podle populace“ nebo „Podle limitu jednotek“ nastaví cíl a vytvoří milníky.',
    },
  },
  ru: {
    islandTrade: {
      title: 'Торговля',
      text: 'Зелёный + — вывоз с этого острова; синий − — ввоз. После точки: сколько остаётся в избытке или всё ещё не хватает после распределения.',
    },
    localCoverage: {
      title: 'Локальное обеспечение',
      text: 'Товары, которые остров производит или потребляет, по статусу. «Не хватает» — дефицит даже после импорта. Фильтры сохраняются для каждого острова в браузере.',
    },
    buildNext: {
      title: 'Построить далее',
      text: 'Быстрые кнопки для товаров, которых не хватает здесь и всего. Цепочки с ресурсами предлагаются там, где они уже работают; при избытке на другом острове нужен маршрут.',
    },
    includeLocked: {
      title: 'Закрытые или непроверенные',
      text: 'Список скрывает здания, ещё не открытые населением. Включите, чтобы видеть все, включая исследования, чертежи и события.',
    },
    prodPercent: {
      title: 'Прод. %',
      text: 'Производительность этого типа зданий на острове. Масштабирует выработку и расход ресурсов, но не топливо.',
    },
    headroom: {
      title: 'Запас',
      text: 'Сколько ещё жителей вашего высшего уровня смогут прокормить текущие избытки и что ограничит рост первым.',
    },
    bottlenecks: {
      title: 'Обеспечение и дефицит',
      text: 'Товары, ограничивающие все острова вместе. «X из Y требуется» сравнивает выпуск (и закупку) для жителей с их спросом; голодающие цепочки указывают на дефицитный ресурс.',
    },
    transferNeeds: {
      title: 'Потребности в перевозках',
      text: 'Товары, которых не хватает на одном острове при избытке на другом, либо не хватает всего. Избыток можно перевезти; «не хватает всего» требует ещё одного здания.',
    },
    growthTargets: {
      title: 'Цели роста',
      text: '«По островам» планирует от текущего состояния; «По домам», «По населению» или «По лимиту юнитов» задаёт цель и строит этапы.',
    },
  },
};

export function localizedHelpTopic(topic: HelpTopicId, language: GameLanguage): { title: string; text: string; guide: string } {
  const base = HELP_TOPICS[topic];
  if (language === 'en') return base;
  const copy = HELP_TOPICS_LOCALIZED[language][topic];
  return { title: copy.title, text: copy.text, guide: base.guide };
}

export function moreInGuideLabel(language: GameLanguage): string {
  return MORE_IN_GUIDE[language];
}
