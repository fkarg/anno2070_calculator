import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Průvodce kalkulačkou',
    subtitle: 'Jak funguje kalkulačka Anno 2070 Hlubina a jak ji číst',
    backToCalculator: 'Zpět do kalkulačky',
    shotBadge: 'Snímek',
    shotEnglishHint: 'Snímek v angličtině',
    shotClickFullSize: 'Klikněte pro plnou velikost.',
    calloutTry: 'Vyzkoušejte',
    calloutTip: 'Tip',
    calloutNote: 'Dobré vědět',
    liveBadge: 'Živý příklad',
    liveReset: 'Resetovat příklad',
    liveNote: 'Změny zde zůstávají jen v tomto příkladu a neovlivní vaši kalkulačku.',
    glossaryWordCol: 'Anglicky',
    glossaryMeaningCol: 'Význam',
    glossaryAliasesCol: 'Také známo jako',
    glossaryAllLanguages: 'Pojmy slovníku ve všech jazycích rozhraní',
  },
  tabs: {
    start: { title: 'Začínáme', intro: 'Zadejte své ostrovy jednou; poté se každý pohled sám přepočítává.' },
    problems: { title: 'Co chybí?', intro: 'Otázky ke stavu vašich ostrovů a kde najít odpověď.' },
    fixing: { title: 'Řešení nedostatků', intro: 'Stavět, převážet, upravit nebo ignorovat potřebu.' },
    growing: { title: 'Růst a plánování', intro: 'Cíle, postupy a nové ostrovy bez zásahu do aktuálního stavu.' },
    saving: { title: 'Ukládání a sdílení', intro: 'Kde jsou uložena data a jak importovat uložené hry.' },
    glossary: { title: 'Slovník', intro: 'Jedno slovo pro každý pojem v kalkulačce.' },
  },
  sections: {
    'first-island': {
      title: 'Nastavuji své ostrovy',
      body: <>
        <p>Nejrychlejší je přetáhnout uloženou hru Anno 2070 (<code>.sww</code>) na stránku (nebo použít <strong>Hry → Importovat uložení .sww…</strong>; viz <a href="#import-savegame">Import uložených her</a>). Ostrovy lze zadat i ručně:</p>
        <ol>
          <li><strong>Přidat ostrov</strong> a ozubené kolečko otevře <strong>Nastavit</strong>: název, typ ostrova, úrodnosti a ložiska.</li>
          <li>Zadejte počet domů jednotlivých frakcí na kartě.</li>
          <li><strong>Přidat typ budovy…</strong> a tlačítka −/+ zaznamenají vaše budovy.</li>
        </ol>
        <p>Vše ostatní se okamžitě přepočítá a ukládá jen lokálně v tomto prohlížeči (viz <a href="#saving-and-games">Ukládání a hry</a>).</p>
        <Shot name="islands">Dvě karty ostrovů: hlavička s obchodem, domy, budovami a místním pokrytím.</Shot>
      </>,
    },
    configure: {
      title: 'Popis ostrova',
      body: <>
        <Options items={[
          ['Osídlený', 'vypnuto udělá z ostrova plánovací náčrt, který se nepočítá do součtů.'],
          ['Podvodní ostrov', 'omezí budovy, úrodnosti a ložiska na podvodní.'],
          ['Úrodnosti', 'začínají vypnuté: naklikejte přítomné. Volný slot znamená semena; odpovídající budovy zobrazí „obsadí volný slot úrodnosti“.'],
          ['Ložiska a stavební místa', 'začínají zapnutá: vypněte, co chybí.'],
          ['Podle frakce', <>domy, nejvyšší úroveň, ruční úpravy populace a <strong>Pokrytí recyklací</strong> (−15% recyklovatelného zboží).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'Populace nesedí se hrou',
      body: <>
        <p>Obyvatelé se odhadují při plném obsazení domů.</p>
        <Options items={[
          ['Čísla na kartě', 'najeďte nebo klikněte na úroveň a zadejte skutečné číslo; zobrazí se „ručně“ a ↺ vrátí automatický výpočet.'],
          ['Domy a obyvatelé', 'horní přehled nastavuje +12% obytného prostoru a bonus Senátu pro všechny ostrovy.'],
        ]} />
        <Shot name="residences">Přehled domů se skutečnými obyvateli a rezervou po úrovních.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'Postavil jsem budovu ve hře',
      body: <>
        <Options items={[
          ['−/+ nebo přepsání čísla', 'v seznamu budov daného ostrova.'],
          ['Tlačítka +1', 'v Postavit dále, detailech řetězce, kartách úzkých hrdel a milnících růstu.'],
        ]} />
        <Callout kind="tip">Budova na 0 ze seznamu zmizí; přidejte ji znovu přes Přidat typ budovy….</Callout>
      </>,
    },
    'whats-short': {
      title: 'Kterého zboží mám nedostatek?',
      body: <>
        <Options items={[
          ['Pokrytí a úzká hrdla', <>celkový přehled nahoře: zboží omezující populaci od nejhoršího jako <Term kind="short">N chybí</Term> nebo <Term kind="spare">N přebývá</Term>.</>],
          ['Místní pokrytí', <>pro ostrov: skupina <Term kind="short">Chybí</Term> ukazuje nepokrytý zbytek po dovozu.</>],
          ['Hlavička ostrova', <>dovozy s „· N <Term kind="short">chybí</Term>“ znamenají, že obchod nestačí.</>],
          ['Karta Výroba', <>„celkem N <Term kind="short">chybí</Term>“ porovnává potřebné a vyrobené budovy napříč ostrovy.</>],
        ]} />
        <Shot name="coverage">Pokrytí a úzká hrdla: řádek rezervy a čtyři nejhorší nedostatky.</Shot>
      </>,
    },
    'local-coverage': {
      title: 'Co tento ostrov vyrábí, potřebuje a dováží?',
      body: <>
        <p>Tabulka <strong>Místní pokrytí</strong> seskupuje každé zboží:</p>
        <Options items={[
          [<Term kind="short">Chybí</Term>, <>nepokryto ani po dovozu; pod názvem je „vyrobeno · dováženo · <Term kind="needed">potřeba</Term> · Kupovat“.</>],
          [<Term kind="import">Dováženo</Term>, 'pokryto z jiných ostrovů.'],
          [<Term kind="bought">Kupováno</Term>, <>dodáváno obchodníky po dovozu. Klikněte <strong>Kupovat</strong> pro zapnutí a <strong>Kupováno</strong> pro vypnutí.</>],
          [<Term kind="spare">Přebývá</Term>, 'vyrábí se více, než je zde potřeba; často se vyváží.'],
          [<Term kind="covered">Pokryto</Term>, 'výroba a potřeba se rovnají.'],
          [<Term kind="stockpile">Zásoba</Term>, 'stavební materiály: počítá se jen vyrobené množství.'],
        ]} />
        <LiveExample seed={tradeExample}>Northbay spotřebuje více čaje, než vypěstuje, a dováží ryby z Fishhook.</LiveExample>
        <Callout kind="try">Klikněte + u Čajové plantáže na Northbay: čaj přejde z Chybí do Přebývá. Klikněte − u Rybárny na Fishhook a sledujte, jak ryby začnou chybět.</Callout>
      </>,
    },
    'island-trade': {
      title: 'Co tento ostrov vyváží nebo přijímá?',
      body: <>
        <p>Pod názvem ostrova: <Term kind="export">zelené +</Term> je vývoz, <Term kind="import">modré −</Term> je dovoz. Za tečkou je zbývající <Term kind="spare">přebytek</Term> nebo <Term kind="short">nedostatek</Term>.</p>
        <p>Když stejné zboží chybí na více ostrovech, přebytek se dělí poměrně. Doba plavby a kapacita lodí se nesimulují.</p>
      </>,
    },
    'transfer-needs': {
      title: 'Které zboží potřebuje obchodní trasu?',
      body: <>
        <p>Na kartě Výroba zobrazuje <strong>Potřeby převozu</strong> zboží, které na jednom ostrově chybí a na jiném přebývá.</p>
        <Callout kind="note">„N chybí celkem“ znamená, že obchod nestačí — potřebujete další budovu.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'Postavil jsem továrnu — proč zboží stále chybí?',
      body: <>
        <p>Továrna vyrobí jen tolik, kolik dovolí její vstupy. Když vstup chybí, řetězec je <strong>podvyživený</strong>.</p>
        <LiveExample seed={starvedExample} coverage>Greenfield má dvě továrny na zdravou výživu, ale jen jednu rýžovou farmu a žádnou zeleninovou.</LiveExample>
        <Callout kind="try">Použijte tlačítko +1 na kartě zdravé výživy: nabídne chybějící farmu, ne další továrnu.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Jak číst kartu úzkého hrdla',
      body: <>
        <p>Nadpis uvádí „Zboží · N <Term kind="short">chybí</Term>“ nebo „Zboží · N <Term kind="spare">přebývá</Term>“ a řádek níže „X z Y <Term kind="needed">potřeba</Term> (Z% <Term kind="covered">pokryto</Term>)“. Nad 100% znamená přebytek.</p>
        <p>„Proč je potřeba?“ vypisuje frakce a řetězce. <strong>Dosud nepostavené řetězce</strong> shrnuje zboží bez jediného výrobce.</p>
      </>,
    },
    headroom: {
      title: 'Kolik dalších obyvatel zvládnu uživit?',
      body: <>
        <p>Řádek <strong>Rezerva</strong> ukazuje pro nejvyšší osídlenou úroveň každé frakce, kolik obyvatel navíc uživí vaše přebytky a co vás zastaví jako první.</p>
        <Callout kind="note">Rezerva předpokládá plný výkon vlastněných budov, zatímco ostatní řetězce odebírají jen svou potřebu.</Callout>
      </>,
    },
    'chain-details': {
      title: 'Co tato budova potřebuje a kdo ji využívá?',
      body: <>
        <p>„Řetězec“ u řádku budovy rozbalí místní bilanci, <strong>vstupy</strong> s tlačítky +1 a budovy, které <strong>využívají tento výstup</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: 'Proč předimenzovaný mlýn nespotřebuje všechny vstupy?',
      body: <>
        <p>Výrobce odebírá vstupy jen podle podílu výroby, který se skutečně spotřebuje. Stavební materiály a palivo odebírají vždy 100%.</p>
      </>,
    },
    'build-next': {
      title: 'Kde mám postavit další budovu?',
      body: <>
        <Options items={[
          ['Postavit dále', <>na kartě ostrova: až čtyři tlačítka +1, největší <Term kind="short">nedostatek</Term> první.</>],
          ['Karty úzkých hrdel', 'tlačítko +1 pro každý ostrov, který zboží už vyrábí; ostatní pod „Ostatní ostrovy“.'],
          ['Detaily řetězce', 'tlačítka +1 pro každý vstup na tomto ostrově.'],
          ['Milníky růstu', 'totéž pro plánované kroky.'],
        ]} />
      </>,
    },
    'trade-or-build': {
      title: 'Stavět nebo převážet?',
      body: <>
        <p>Má-li jiný ostrov <Term kind="spare">přebytek</Term>, stačí obchodní trasa a zboží se zobrazí jako <Term kind="import">Dováženo</Term>. Jen celkový <Term kind="short">nedostatek</Term> vyžaduje další budovu.</p>
      </>,
    },
    'add-buildings': {
      title: 'Hledaná budova není v seznamu',
      body: <>
        <Options items={[
          ['Ještě neodemčeno', <>seznam se řídí celkovou populací. <strong>Zahrnout zamčené / neověřené</strong> zobrazí vše.</>],
          ['Úrodnost nebo ložisko', 'zapněte v Nastavit nebo využijte volný slot úrodnosti.'],
          ['Typ ostrova', 'podvodní budovy se ukazují jen na podvodních ostrovech.'],
          ['Už ji vlastníte', 'použijte −/+ přímo u jejího řádku.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'Budovy neběží na 100%',
      body: <>
        <Options items={[
          ['Prod. % na ostrově', 'škáluje výrobu i vstupy (kromě paliva).'],
          ['Karta Výroba', 'zobrazuje průměrnou Prod. % vlastněných budov (jen pro čtení).'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'Nechci teď nějakou potřebu zásobovat',
      body: <>
        <p><strong>Ignorovat</strong> u „Frakce · Úroveň · Zboží“ tuto potřebu všude vynechá. Obnovíte ji na kartě Růst.</p>
      </>,
    },
    'target-modes': {
      title: 'Chci více obyvatel',
      body: <>
        <Options items={[
          ['Podle populace', 'minimální počet obyvatel dané úrovně; spočítá nejmenší počet domů včetně prahů postupu.'],
          ['Podle limitu jednotek', 'cílový vojenský limit; spočítá domy potřebné nad základ 10 a ostatní frakce.'],
          ['Podle domů', 'pevný počet domů a nejvyšší úroveň.'],
          ['Sledovat ostrovy', 'kopíruje současný stav nebo povýší všechny domy na maximum.'],
        ]} />
      </>,
    },
    milestones: {
      title: 'Co bude vyžadovat další krok?',
      body: <>
        <p>Růst rozdělí cestu k cíli na milníky s údaji Potřeba, Vyrobeno, <Term kind="short">Chybí</Term> a tlačítky +1.</p>
        <Shot name="growth">Milníky růstu: každá mezera nabízí ostrovy, které už zboží vyrábějí.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Příprava postupu',
      body: <>
        <p>Postup vyžaduje minimální počet obyvatel nižší úrovně: Eco/Tycoon 144 Dělníků, 750 Zaměstnanců, 1200 Inženýrů; Tech 150 Laborantů, 1200 Výzkumníků. Při postupu ve hře klikněte <strong>▲ Další úroveň</strong> na kartě ostrova.</p>
      </>,
    },
    'new-island': {
      title: 'Plánování nového ostrova',
      body: <>
        <p>Přidejte ostrov a vypněte <strong>Osídlený</strong>, abyste jej naplánovali bez vlivu na součty a obchod.</p>
      </>,
    },
    'production-overview': {
      title: 'Kolik vyžaduje plné zásobování?',
      body: <>
        <p>Karta <strong>Výroba</strong> zobrazuje všechny řetězce při plném zásobování a bilanci „celkem N <Term kind="short">chybí</Term> / <Term kind="spare">přebývá</Term>“.</p>
        <Callout kind="note">Karta Výroba je přehled jen pro čtení vypočítaný z vašich ostrovů.</Callout>
        <Shot name="production">Karta Výroba: řetězce podle frakce s potřebou, vlastněnými budovami a bilancí.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Import uložených her Anno 2070 (.sww)',
      body: <>
        <p>Přetáhněte soubor <code>.sww</code> na stránku nebo zvolte <strong>Hry → Importovat uložení .sww…</strong>. Soubor se čte lokálně v prohlížeči.</p>
        <Options items={[
          ['Co se importuje', 'Osídlené ostrovy (pevninské i podvodní), názvy, úrodnosti, ložiska, domy, přesný počet obyvatel, budovy (vč. ARRC 2.11), předměty Archy/ostrova, vliv ekobilance a využitý limit jednotek. Prod. % začíná na 100% a uchovává ruční úpravy.'],
          ['Opakovaný import a vrácení', 'Uložení ze stejné hry aktualizují rozehranou hru a zachovají cíle růstu, ignorované potřeby, kupované zboží a neosídlené ostrovy. Vrátit synchronizaci import zruší.'],
          ['Sledování složky (Chrome / Edge / Brave)', 'Vyberte jednou složku savegames pro automatický import při rychlém uložení (F5) nebo autouložení.'],
        ]} />
        <p><strong>Kde najít soubory <code>.sww</code>:</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;vaše-id&gt;\savegames\</code></>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;vaše-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;vaše-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Ukládání, hry a zálohy',
      body: <>
        <Options items={[
          ['Autouložení', 'každá změna se ukládá v tomto prohlížeči.'],
          ['ARRC', 'Zapíná se zvlášť pro každou hru v menu Hry.'],
          ['Hry', 'Nová hra, Uložit jako…, Načíst, Stáhnout / Otevřít (.json) nebo textový Export / Import.'],
        ]} />
        <Callout kind="note">Hry zůstávají pouze v úložišti tohoto prohlížeče. Pro zálohu použijte Export.</Callout>
      </>,
    },
    words: {
      title: 'Slova používaná v kalkulačce',
      body: <>
        <p>Přepněte jazyk v hlavičce pro porovnání přeložených pojmů a živých příkladů.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Volitelný mod Anno 2170 pro Hlubinu. Zapíná se pro každou hru v menu Hry.' },
    needed: { meaning: 'Spotřeba ostrova při plném zásobování: potřeby obyvatel plus vstupy budov.' },
    made: { meaning: 'Výroba vašich vlastněných budov při jejich Prod. %.' },
    short: { meaning: 'Co zůstává nepokryto ani po dovozu.' },
    spare: { meaning: 'Co zbývá po pokrytí všech potřeb.' },
    import: { meaning: 'Zboží přijímané z ostrovů s přebytkem.' },
    export: { meaning: 'Přebytek posílaný na ostrovy s nedostatkem.' },
    bought: { meaning: 'Zboží dodávané obchodníky po zapnutí Kupovat: kryje zbytek po vlastní výrobě a dovozu.' },
    stockpile: { meaning: 'Stavební materiály bez průběžné spotřeby (moduly, nástroje, sklo, beton, ocel, uhlík, zbraně).' },
    covered: { meaning: 'Podíl pokryté potřeby v procentech (na kartách ostrovů včetně dovozu a nákupu).' },
    overall: { meaning: 'Všechny osídlené ostrovy dohromady na rozdíl od jednoho ostrova.' },
    headroom: { meaning: 'Kolik dalších obyvatel uživí současné budovy, než zboží dojde nebo se odemkne nová potřeba.' },
    starved: { meaning: 'Řetězec, jehož budovy by mohly vyrábět víc, ale chybí jim některý vstup.' },
    'Prod %': { meaning: 'Nominální produktivita typu budovy na ostrově (výchozí 100%, upravená předměty nebo ekobilancí), nikoli historické vytížení.' },
  },
};

export default locale;
