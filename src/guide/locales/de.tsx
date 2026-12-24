import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Anleitung zum Rechner',
    subtitle: 'Wie der Anno 2070 Tiefsee-Rechner funktioniert und wie man ihn liest',
    backToCalculator: 'Zurück zum Rechner',
    shotBadge: 'Screenshot',
    shotEnglishHint: 'Screenshot auf Englisch',
    shotClickFullSize: 'Klicken für volle Größe.',
    calloutTry: 'Ausprobieren',
    calloutTip: 'Tipp',
    calloutNote: 'Gut zu wissen',
    liveBadge: 'Live-Beispiel',
    liveReset: 'Beispiel zurücksetzen',
    liveNote: 'Änderungen hier bleiben in diesem Beispiel und verändern deinen Rechner nicht.',
    glossaryWordCol: 'Englisch',
    glossaryMeaningCol: 'Bedeutung',
    glossaryAliasesCol: 'Auch bekannt als',
    glossaryAllLanguages: 'Glossarbegriffe in allen UI-Sprachen',
  },
  tabs: {
    start: { title: 'Erste Schritte', intro: 'Erfasse deine Inseln einmal; danach passt sich jede Ansicht automatisch an.' },
    problems: { title: 'Was fehlt?', intro: 'Fragen zum Zustand deiner Inseln und wo du die Antwort findest.' },
    fixing: { title: 'Engpässe beheben', intro: 'Bauen, verschiffen, anpassen oder ein Bedürfnis ignorieren.' },
    growing: { title: 'Wachstum & Planung', intro: 'Ziele, Aufstiege und neue Inseln planen, ohne deinen Ist-Stand zu verändern.' },
    saving: { title: 'Speichern & Teilen', intro: 'Wo deine Daten liegen und wie du Spielstände importierst.' },
    glossary: { title: 'Glossar', intro: 'Ein fester Begriff pro Konzept im Rechner.' },
  },
  sections: {
    'first-island': {
      title: 'Ich richte meine Inseln ein',
      body: <>
        <p>Am schnellsten ziehst du einen Anno 2070-Spielstand (<code>.sww</code>) per Drag &amp; Drop auf die Seite (oder nutzt <strong>Spiele → .sww-Spielstand importieren…</strong>; siehe <a href="#import-savegame">Anno 2070-Spielstände importieren</a>). Du kannst Inseln auch manuell anlegen:</p>
        <ol>
          <li><strong>Insel hinzufügen</strong>, dann öffnet das Zahnrad <strong>Konfigurieren</strong>: Name, Land oder Unterwasser, Fruchtbarkeiten und Vorkommen.</li>
          <li>Trage die Anzahl Häuser je Fraktion auf der Karte ein.</li>
          <li><strong>Gebäudetyp hinzufügen…</strong> und die −/+ Schaltflächen erfassen deine vorhandenen Gebäude.</li>
        </ol>
        <p>Alles andere – von Versorgung über Handel bis zu Bauvorschlägen – aktualisiert sich sofort. Alle Daten bleiben lokal in diesem Browser (siehe <a href="#saving-and-games">Speichern &amp; Spiele</a>).</p>
        <Shot name="islands">Zwei Inselkarten: Kopfzeile mit Handel, Wohnhäusern, vorhandenen Gebäuden und lokaler Versorgung.</Shot>
      </>,
    },
    configure: {
      title: 'Eine Insel beschreiben',
      body: <>
        <Options items={[
          ['Besiedelt', 'aus macht die Insel zum Planungs-Platzhalter: sie zählt zu keinen Summen.'],
          ['Unterwasserinsel', 'begrenzt Gebäude, Fruchtbarkeiten und Vorkommen auf Unterwasser-Varianten.'],
          ['Fruchtbarkeiten', 'starten aus: klicke an, was die Insel hat. Der freie Fruchtbarkeitsplatz steht für ein Saatgut-Item; passende Gebäude zeigen „belegt freien Fruchtbarkeitsplatz“.'],
          ['Vorkommen & Bauplätze', 'starten an: schalte aus, was auf der Insel fehlt.'],
          ['Je Fraktion', <>Häuser, höchste Stufe, manuelle Einwohner-Überschreibungen und <strong>Recycling-Abdeckung</strong> (−15% Verbrauch recycelbarer Waren ab der zweiten Stufe).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'Meine Bevölkerung stimmt nicht mit dem Spiel überein',
      body: <>
        <p>Einwohner werden aus der Häuserzahl bei voller Belegung geschätzt. Echte Inseln sind oft nicht voll besetzt.</p>
        <Options items={[
          ['Zahlen auf der Karte', 'über eine Stufenzahl fahren oder fokussieren und den echten Wert eintippen; sie zeigt „manuell“, und ↺ stellt automatisch wieder her.'],
          ['Wohnhäuser & Einwohner', 'die Übersicht oben setzt +12% Wohnraum und den Senatsbonus einmal je Fraktion für alle Inseln.'],
        ]} />
        <Shot name="residences">Die Wohnhaus-Übersicht mit aktuellen Einwohnern und Spielraum je Stufe.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'Ich habe im Spiel etwas gebaut',
      body: <>
        <Options items={[
          ['−/+ oder Zahl tippen', 'in der Gebäudeliste der jeweiligen Insel.'],
          ['+1-Buttons', 'bei Als Nächstes bauen, Kettendetails, Engpasskarten und Wachstumslücken: jeder fügt ein Gebäude auf der genannten Insel hinzu.'],
        ]} />
        <Callout kind="tip">Ein Gebäude mit 0 verschwindet aus der Liste; füge es bei Bedarf über Gebäudetyp hinzufügen… wieder hinzu.</Callout>
      </>,
    },
    'whats-short': {
      title: 'Welche Waren fehlen mir?',
      body: <>
        <Options items={[
          ['Versorgung & Engpässe', <>die Gesamtansicht oben: welche Waren deine Bevölkerung begrenzen, schlimmste zuerst, jeweils <Term kind="short">N fehlen</Term> oder <Term kind="spare">N übrig</Term>.</>],
          ['Lokale Versorgung', <>je Insel: die Gruppe <Term kind="short">Fehlen</Term> zeigt, was nach Importen noch ungedeckt ist.</>],
          ['Inselkopf', <>Importe mit „· N <Term kind="short">fehlen</Term>“ zeigen, dass Handel den Bedarf nicht deckt.</>],
          ['Produktion-Tab', <>„gesamt N <Term kind="short">fehlen</Term>“ vergleicht benötigte und erzeugte Gebäude über alle Inseln.</>],
        ]} />
        <Shot name="coverage">Versorgung &amp; Engpässe: Spielraum-Zeile und die vier kritischsten Waren.</Shot>
      </>,
    },
    'local-coverage': {
      title: 'Was erzeugt, benötigt und importiert diese Insel?',
      body: <>
        <p>Die Tabelle <strong>Lokale Versorgung</strong> gruppiert jede Ware, die die Insel erzeugt oder benötigt:</p>
        <Options items={[
          [<Term kind="short">Fehlen</Term>, <>nach Importen weiterhin ungedeckt; rechts steht wie viel, darunter „erzeugt · importiert · <Term kind="needed">benötigt</Term> · Kaufen“.</>],
          [<Term kind="import">Importiert</Term>, 'durch andere Inseln gedeckt.'],
          [<Term kind="bought">Gekauft</Term>, <>von Händlern nach Importen gedeckt. Klicke <strong>Kaufen</strong> zum Aktivieren und <strong>Gekauft</strong> zum Beenden. Spielraum und Wachstum behandeln eine Ware nur als unbegrenzt, wenn jede verbrauchende Insel sie kauft.</>],
          [<Term kind="spare">Übrig</Term>, 'hier wird mehr erzeugt als benötigt; oft exportiert.'],
          [<Term kind="covered">Gedeckt</Term>, 'erzeugt und benötigt gleichen sich aus.'],
          [<Term kind="stockpile">Vorrat</Term>, 'Baumaterialien: nur die erzeugte Menge zählt.'],
        ]} />
        <p>Die Filter-Chips über der Tabelle blenden Gruppen ein oder aus und werden je Insel im Browser gespeichert.</p>
        <LiveExample seed={tradeExample}>Northbay trinkt mehr Tee als es anbaut und erhält Fisch von Fishhook.</LiveExample>
        <Callout kind="try">Klicke + bei Teeplantage auf Northbay: Tee wechselt von Fehlen zu Übrig. Klicke − bei der Fischerei auf Fishhook und beobachte, wie Fisch auf Northbay fehlt.</Callout>
      </>,
    },
    'island-trade': {
      title: 'Was verschifft oder empfängt diese Insel?',
      body: <>
        <p>Die Zeile unter dem Inselnamen listet den Handel: <Term kind="export">Grün +</Term> wird exportiert, <Term kind="import">Blau −</Term> importiert. Nach dem Punkt zeigt ein Export, was <Term kind="spare">übrig</Term> bleibt, und ein Import, was noch <Term kind="short">fehlt</Term>.</p>
        <p>Fehlt mehreren Inseln dieselbe Ware, wird der Überschuss proportional zum Bedarf verteilt. Fahrzeiten und Schiffskapazität werden nicht simuliert.</p>
      </>,
    },
    'transfer-needs': {
      title: 'Welche Waren brauchen eine Handelsroute?',
      body: <>
        <p>Unter Produktion zeigt <strong>Handelsbedarf</strong> jede Ware, die auf einer Insel fehlt und auf einer anderen übrig ist: „übrig Insel A (+x) → fehlen Insel B (−y)“.</p>
        <Callout kind="note">„N fehlen gesamt“ bedeutet, Handel reicht nicht aus: keine Insel hat genug übrig, du brauchst ein weiteres Gebäude.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'Ich habe die Fabrik gebaut – warum fehlt die Ware trotzdem?',
      body: <>
        <p>Eine Fabrik erzeugt nur so viel, wie ihre Zutaten erlauben. Fehlt eine Zutat, ist die Kette <strong>unterversorgt</strong>.</p>
        <Options items={[
          ['Engpasskarte', '„vorhandene Gebäude könnten N erzeugen, aber es fehlen Zutaten: Zutat liefert A von B benötigt“. Die +1-Buttons bauen direkt die fehlende Vorstufe.'],
          ['Kettendetails', '„Kette“ in einer Gebäudezeile zeigt jede Zutat mit lokaler Erzeugung und Bedarf.'],
        ]} />
        <LiveExample seed={starvedExample} coverage>Greenfield hat zwei Reformkostfabriken, aber nur eine Reisfarm und keine Gemüsefarm.</LiveExample>
        <Callout kind="try">Nutze den +1-Button auf der Reformkost-Karte: er schlägt die fehlende Farm vor, nicht noch eine Fabrik.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Eine Engpasskarte lesen',
      body: <>
        <p>Der Titel lautet „Ware · N <Term kind="short">fehlen</Term>“ oder „Ware · N <Term kind="spare">übrig</Term>“. Darunter steht „X von Y <Term kind="needed">benötigt</Term> (Z% <Term kind="covered">gedeckt</Term>)“: X ist die Produktion (plus Zukauf) für Bewohner nach Abzug von Fabrikeingängen, Y der Bewohnerbedarf. Über 100% bedeutet Überschuss.</p>
        <p>Die Ergebniszeile nennt den Effekt einer Deckung; „Warum benötigt?“ listet Fraktion und Kette. <strong>Noch nicht gebaute Ketten</strong> fasst fehlende Waren ohne Erzeuger zusammen.</p>
      </>,
    },
    headroom: {
      title: 'Wie viele weitere Einwohner kann ich versorgen?',
      body: <>
        <p>Die Zeile <strong>Spielraum</strong> zeigt für die höchste belegte Stufe jeder Fraktion, wie viele zusätzliche Einwohner dein Überschuss versorgen könnte und was zuerst stoppt: „dann reicht X nicht mehr“, „dann wird X freigeschaltet“ oder „kein Spielraum — X hat nichts übrig“.</p>
        <Callout kind="note">Spielraum geht davon aus, dass vorhandene Gebäude voll laufen, während andere Ketten nur ihren Bedarf abrufen; geteilte Vorstufen können daher leicht optimistisch ausfallen.</Callout>
      </>,
    },
    'chain-details': {
      title: 'Was braucht dieses Gebäude und wer nutzt es?',
      body: <>
        <p>„Kette“ in einer Gebäudezeile zeigt das erzeugte Gut (erzeugt · hier benötigt, sowie gesamt benötigt), alle <strong>Zutaten</strong> mit +1-Buttons und alle Betriebe, die <strong>dieses Gut verwenden</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: 'Warum zieht eine überbaute Mühle nicht ihre vollen Zutaten?',
      body: <>
        <p>Überall im Rechner ziehen Erzeuger nur Zutaten für den Anteil ihrer Produktion, der tatsächlich benötigt wird. Zwei Mühlen für Nudeln mit Bedarf 1,5 Mehl ziehen 4,5 Weizen statt 6. Baumaterialien und Brennstoff ziehen immer zu 100%.</p>
        <p>Bei der Berechnung der maximalen Kapazität einer Engpasskarte laufen deren eigene Gebäude voll, während andere Ketten nur ihren Bedarf ziehen – so zeigen unterversorgte Karten die echte Lücke.</p>
      </>,
    },
    'build-next': {
      title: 'Wo soll ich als Nächstes bauen?',
      body: <>
        <Options items={[
          ['Als Nächstes bauen', <>auf jeder Inselkarte: bis zu vier +1-Buttons, größtes <Term kind="short">Fehlen</Term> zuerst.</>],
          ['Engpasskarten', 'ein +1-Button je Insel, die die Ware bereits produziert (mit Anzahl vor Ort); weitere Inseln stehen unter „Andere Inseln“.'],
          ['Kettendetails', '+1-Buttons für jede Zutat eines Gebäudes auf dieser Insel.'],
          ['Wachstumslücken', 'dasselbe für geplante Meilensteine.'],
        ]} />
        <p>Vorschläge folgen bestehenden Ketten und berücksichtigen Inseltyp, Fruchtbarkeiten, Vorkommen und Bevölkerungs-Freischaltungen.</p>
      </>,
    },
    'trade-or-build': {
      title: 'Bauen oder verschiffen?',
      body: <>
        <p>Hat eine andere Insel <Term kind="spare">übrig</Term>, löst eine Handelsroute die Lücke: die Insel zeigt die Ware als <Term kind="import">Importiert</Term>. Nur Waren, die gesamt <Term kind="short">fehlen</Term>, brauchen ein weiteres Gebäude.</p>
      </>,
    },
    'add-buildings': {
      title: 'Das gesuchte Gebäude ist nicht in der Liste',
      body: <>
        <Options items={[
          ['Noch nicht freigeschaltet', <>die Liste folgt den Spiel-Schwellen deiner Gesamtbevölkerung. <strong>Gesperrte / ungeprüfte anzeigen</strong> blendet alles ein (inkl. Forschung, Bauplänen und Events).</>],
          ['Fruchtbarkeit oder Vorkommen', 'in Konfigurieren aktivieren oder den freien Fruchtbarkeitsplatz für Saatgut nutzen.'],
          ['Falscher Inseltyp', 'Unterwassergebäude erscheinen nur auf Unterwasserinseln und umgekehrt.'],
          ['Bereits vorhanden', 'steht bereits in der Tabelle – dort −/+ nutzen.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'Meine Gebäude laufen nicht auf 100%',
      body: <>
        <Options items={[
          ['Insel-Prod. %', 'je Gebäudetyp und Insel: skaliert Erzeugung und Zutatenverbrauch. Brennstoff bleibt immer bei 100%.'],
          ['Produktion-Tab', 'zeigt den gewichteten Durchschnitt deiner gebauten Betriebe (schreibgeschützt).'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'Ich möchte ein Bedürfnis vorerst nicht versorgen',
      body: <>
        <p><strong>Ignorieren</strong> neben „Fraktion · Stufe · Ware“ blendet diesen Bedarf überall aus: Inselkarten, Versorgung, Produktion und Wachstum. Wiederherstellen kannst du ihn im Tab Wachstum.</p>
      </>,
    },
    'target-modes': {
      title: 'Ich möchte mehr Einwohner',
      body: <>
        <Options items={[
          ['Nach Einwohnern', 'eine Mindestanzahl Einwohner einer Stufe; der Rechner ermittelt die geringste Häuserzahl inkl. Aufstiegsschwellen.'],
          ['Nach Einheitenlimit', 'ein gewünschtes Militär-Einheitenlimit; ermittelt die nötigen Häuser dieser Fraktion zusätzlich zu Basis 10 und anderen Fraktionen.'],
          ['Nach Häusern', 'eine feste Häuserzahl und höchste Stufe.'],
          ['Inseln folgen', 'spiegelt den Ist-Stand oder lässt alle vorhandenen Häuser maximal aufsteigen.'],
        ]} />
        <p>Ziele verändern niemals Inseln, Versorgung oder Produktion (diese nutzen immer deine echten Zahlen); sie steuern Wachstum und „Ziel ±N“ unter Produktion.</p>
      </>,
    },
    milestones: {
      title: 'Was braucht der nächste Schritt?',
      body: <>
        <p>Wachstum zerlegt den Weg zum Ziel in Meilensteine: aktuelle Stufe decken, ausbauen, aufsteigen und neue Bedürfnis-Freischaltungen. Jeder Schritt zeigt Benötigt, Erzeugt und <Term kind="short">Fehlen</Term> samt +1-Buttons.</p>
        <p>Die Meilenstein-Tabs unter Versorgung &amp; Engpässe zeigen den nächsten offenen Schritt jeder Fraktion direkt neben Aktuell.</p>
        <Shot name="growth">Wachstumsmeilensteine: jede Lücke bietet Inseln an, die das Gut bereits herstellen.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Einen Aufstieg vorbereiten',
      body: <>
        <p>Aufstiege benötigen Mindestzahlen in der Vorstufe: Eco/Tycoon 144 Arbeiter, 750 Angestellte, 1200 Ingenieure; Tech 150 Laboranten, 1200 Forscher. Ist die Schwelle nicht erreicht, stoppt die Planung dort.</p>
        <p>Wenn du im Spiel aufsteigst, klicke <strong>▲ Nächste Stufe</strong> in der Wohnhauszeile der Insel; ▼ macht es rückgängig.</p>
      </>,
    },
    'new-island': {
      title: 'Eine neue Insel planen',
      body: <>
        <p>Füge eine Insel hinzu und deaktiviere <strong>Besiedelt</strong>: sie dient als Planungs-Platzhalter ohne Einfluss auf Summen, Handel oder Versorgung. Aktiviere Besiedelt, sobald du sie im Spiel gründest.</p>
      </>,
    },
    'production-overview': {
      title: 'Was kostet volle Versorgung insgesamt?',
      body: <>
        <p>Der Tab <strong>Produktion</strong> zeigt jede Kette bei voller Versorgung je Fraktion: benötigte Gebäude, Prod. %, Betriebskosten, vorhandenen Bestand und „gesamt N <Term kind="short">fehlen</Term> / <Term kind="spare">übrig</Term>“.</p>
        <Callout kind="note">Der Tab Produktion ist ein schreibgeschützter Bericht aus deinen Inseln. Ändere Einwohner, Gebäude und Prod. % unter Inseln.</Callout>
        <Shot name="production">Der Tab Produktion: Ketten je Fraktion mit Bedarf, Bestand und Gesamtbilanz.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Anno 2070-Spielstände (.sww) importieren',
      body: <>
        <p>Ziehe eine <code>.sww</code>-Datei auf die Seite oder wähle <strong>Spiele → .sww-Spielstand importieren…</strong>. Die Datei wird lokal im Browser gelesen und niemals hochgeladen.</p>
        <Options items={[
          ['Was importiert wird', 'Besiedelte Land- und Unterwasserinseln, Namen, Fruchtbarkeiten, Vorkommen, Häuser, exakte Einwohnerzahlen, Gebäude (inkl. ARRC 2.11), Arche-/Insel-Items, Ökobilanz-Effekte und genutztes Einheitenlimit. Prod. % startet bei 100% (ignoriert niedrige Auslastung bei vollen Lagern) und behält manuelle Anpassungen beim Re-Import.'],
          ['Re-Import & eigene Änderungen', 'Spielstände derselben Partie aktualisieren das Spiel direkt. Ist-Werte kommen aus dem Spielstand, während Wachstumsziele, ignorierte Bedürfnisse, gekaufte Waren und unbesiedelte Plan-Inseln erhalten bleiben. Über Sync rückgängig kannst du den Import widerrufen.'],
          ['Spielstände-Ordner überwachen (Chrome / Edge / Brave)', 'Klicke einmal Spiele → Spielstände-Ordner überwachen…, um bei jedem Quicksave (F5) oder Autosave automatisch zu aktualisieren. Firefox und Safari nutzen Drag & Drop oder den Datei-Import.'],
        ]} />
        <p><strong>Wo liegen die <code>.sww</code>-Spielstände?</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;deine-id&gt;\savegames\</code> (ältere Installationen teils auch unter <code>%AppData%\Roaming\Ubisoft\ANNO 2070\Accounts\&lt;deine-id&gt;\savegames\</code> – dort blockiert Chromium die Ordnerüberwachung; nutze dann Drag &amp; Drop).</>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;deine-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;deine-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Speichern, Spiele und Backups',
      body: <>
        <Options items={[
          ['Autostore', 'jede Änderung wird sofort in diesem Browser gespeichert.'],
          ['ARRC', 'Neue Spiele starten ohne ARRC. Aktiviere ARRC unter Spiele je Partie. Zum Deaktivieren müssen ARRC-Gebäude, Modifikatoren und Unterwasser-Tech-Häuser entfernt werden.'],
          ['Spiele', 'Neues Spiel, Speichern unter…, Laden sowie Datei herunterladen / öffnen (.json) oder Text-Export für Backups und andere Browser.'],
          ['Ansichtsoptionen', 'wie lokale Versorgungsfilter bleiben lokal im Browser und sind kein Teil der Spielstände.'],
        ]} />
        <Callout kind="note">Alle Spiele bleiben ausschließlich im Speicher dieses Browsers auf diesem Gerät. Exportiere wichtige Spiele regelmäßig als Backup.</Callout>
        <Callout kind="tip">Falls das Speichern fehlschlägt, warnt dich ein Hinweis oben auf der Seite.</Callout>
      </>,
    },
    words: {
      title: 'Begriffe im Rechner',
      body: <>
        <p>Ältere Texte, das Spiel selbst oder andere Tools nutzen teils abweichende Begriffe. Oben kannst du die Sprache wechseln, um Glossarbegriffe und Live-Beispiele direkt zu vergleichen.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Optionale Anno-2170-Mod für Tiefsee. Wird je Spiel unter Spiele aktiviert.' },
    needed: { meaning: 'Was eine Insel bei voller Versorgung verbraucht: Bewohnerbedürfnisse plus Zutaten ihrer Betriebe.' },
    made: { meaning: 'Was deine vorhandenen Gebäude bei ihrer Prod. % erzeugen.' },
    short: { meaning: 'Was nach Importen weiterhin ungedeckt bleibt.' },
    spare: { meaning: 'Was nach Deckung aller Bedürfnisse übrig bleibt.' },
    import: { meaning: 'Was eine Insel von Inseln mit Überschuss erhält.' },
    export: { meaning: 'Überschuss, den eine Insel an unterversorgte Inseln verschifft.' },
    bought: { meaning: 'Was Händler liefern, wenn Kaufen aktiv ist: deckt die Restlücke nach Eigenproduktion und Importen. Nie übrig, nie exportiert.' },
    stockpile: { meaning: 'Baumaterialien ohne laufenden Verbrauch (Module, Werkzeug, Glas, Beton, Stahl, Karbon, Waffen). Holz ist Vorrat, bis eine ARRC-Kohlefabrik es braucht.' },
    covered: { meaning: 'Anteil des gedeckten Bedarfs in Prozent. Auf Inselkarten zählen Importe und Gekauftes mit.' },
    overall: { meaning: 'Alle besiedelten Inseln zusammen im Gegensatz zu einer einzelnen Insel.' },
    headroom: { meaning: 'Wie viele zusätzliche Einwohner deine aktuellen Gebäude versorgen können, bevor eine Ware ausgeht oder ein neues Bedürfnis freigeschaltet wird.' },
    starved: { meaning: 'Eine Kette, deren Betriebe mehr erzeugen könnten, denen aber mindestens eine Zutat fehlt.' },
    'Prod %': { meaning: 'Nennproduktivität eines Gebäudetyps auf einer Insel (Standard 100%, erhöht durch Arche-/Insel-Items oder Ökobilanz): skaliert Erzeugung und Zutaten, damit Spielraum echte Kapazitätsgrenzen zeigt – nicht die historische Auslastung % bei vollen Lagern.' },
  },
};

export default locale;
