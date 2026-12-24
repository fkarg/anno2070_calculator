import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Poradnik kalkulatora',
    subtitle: 'Jak działa kalkulator Anno 2070 Głębiny i jak go czytać',
    backToCalculator: 'Powrót do kalkulatora',
    shotBadge: 'Zrzut ekranu',
    shotEnglishHint: 'Zrzut ekranu po angielsku',
    shotClickFullSize: 'Kliknij, aby powiększyć.',
    calloutTry: 'Wypróbuj',
    calloutTip: 'Wskazówka',
    calloutNote: 'Warto wiedzieć',
    liveBadge: 'Przykład na żywo',
    liveReset: 'Resetuj przykład',
    liveNote: 'Zmiany tutaj zostają w tym przykładzie i nie wpływają na Twój kalkulator.',
    glossaryWordCol: 'Angielski',
    glossaryMeaningCol: 'Znaczenie',
    glossaryAliasesCol: 'Inne nazwy',
    glossaryAllLanguages: 'Pojęcia ze słownika we wszystkich językach',
  },
  tabs: {
    start: { title: 'Pierwsze kroki', intro: 'Wpisz wyspy raz; potem każdy widok aktualizuje się automatycznie.' },
    problems: { title: 'Czego brakuje?', intro: 'Pytania o stan wysp i gdzie znaleźć odpowiedź.' },
    fixing: { title: 'Usuwanie braków', intro: 'Buduj, przewoź, koryguj lub ignoruj wybrane potrzeby.' },
    growing: { title: 'Rozwój i planowanie', intro: 'Cele, awanse i nowe wyspy bez ruszania obecnego stanu.' },
    saving: { title: 'Zapis i udostępnianie', intro: 'Gdzie przechowywane są dane i jak importować zapisy.' },
    glossary: { title: 'Słownik', intro: 'Jedno słowo na jedno pojęcie w kalkulatorze.' },
  },
  sections: {
    'first-island': {
      title: 'Konfiguruję swoje wyspy',
      body: <>
        <p>Najszybciej przeciągnąć plik zapisu Anno 2070 (<code>.sww</code>) na stronę (lub użyć <strong>Gry → Importuj zapis .sww…</strong>; zob. <a href="#import-savegame">Import zapisów Anno 2070</a>). Możesz też dodać wyspy ręcznie:</p>
        <ol>
          <li><strong>Dodaj wyspę</strong>, a ikona koła zębatego otwiera <strong>Konfiguruj</strong>: nazwę, typ wyspy, żyzności i złoża.</li>
          <li>Wpisz liczbę domów dla każdej frakcji na karcie.</li>
          <li><strong>Dodaj typ budynku…</strong> oraz przyciski −/+ zapisują posiadane budynki.</li>
        </ol>
        <p>Wszystko inne aktualizuje się od razu i zapisuje wyłącznie w tej przeglądarce (zob. <a href="#saving-and-games">Zapis i gry</a>).</p>
        <Shot name="islands">Dwie karty wysp: nagłówek z handlem, domami, budynkami i lokalnym pokryciem.</Shot>
      </>,
    },
    configure: {
      title: 'Opis wyspy',
      body: <>
        <Options items={[
          ['Zasiedlona', 'wyłączona zamienia wyspę w plan roboczy: nie wlicza się do sum.'],
          ['Wyspa podwodna', 'ogranicza budynki, żyzności i złoża do podwodnych.'],
          ['Żyzności', 'domyślnie wyłączone: zaznacz obecne. Wolne miejsce oznacza nasiona; pasujące budynki pokazują „zajmuje wolne miejsce na żyzność”.'],
          ['Złoża i miejsca budowy', 'domyślnie włączone: odznacz brakujące.'],
          ['Na frakcję', <>domy, najwyższy poziom, nadpisania populacji i <strong>Zasięg recyklingu</strong> (−15% towarów z recyklingu).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'Populacja nie zgadza się z grą',
      body: <>
        <p>Mieszkańcy są szacowani przy pełnym zasiedleniu domów.</p>
        <Options items={[
          ['Liczby na karcie', 'najedź lub zaznacz poziom i wpisz prawdziwą wartość; pojawi się „ręcznie”, a ↺ przywróci tryb automatyczny.'],
          ['Domy i mieszkańcy', 'górne podsumowanie ustawia +12% powierzchni mieszkalnej i bonus Senatu dla wszystkich wysp.'],
        ]} />
        <Shot name="residences">Podsumowanie domów z obecną populacją i zapasem dla każdego poziomu.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'Zbudowałem budynek w grze',
      body: <>
        <Options items={[
          ['−/+ lub wpisanie liczby', 'na liście budynków tej wyspy.'],
          ['Przyciski +1', 'w Zbuduj dalej, szczegółach łańcucha, wąskich gardłach i kamieniach milowych.'],
        ]} />
        <Callout kind="tip">Budynek z liczbą 0 znika z listy; dodaj go ponownie przez Dodaj typ budynku…</Callout>
      </>,
    },
    'whats-short': {
      title: 'Jakich towarów mi brakuje?',
      body: <>
        <Options items={[
          ['Pokrycie i wąskie gardła', <>widok ogólny u góry: towary ograniczające populację, najgorsze najpierw, jako <Term kind="short">N brakuje</Term> lub <Term kind="spare">N nadwyżka</Term>.</>],
          ['Lokalne pokrycie', <>dla wyspy: grupa <Term kind="short">Brakuje</Term> pokazuje niedobory po imporcie.</>],
          ['Nagłówek wyspy', <>import z „· N <Term kind="short">brakuje</Term>” oznacza, że handel nie wystarcza.</>],
          ['Zakładka Produkcja', <>„łącznie N <Term kind="short">brakuje</Term>” porównuje wymagane i posiadane zakłady na wszystkich wyspach.</>],
        ]} />
        <Shot name="coverage">Pokrycie i wąskie gardła: pasek zapasu i cztery najpilniejsze braki.</Shot>
      </>,
    },
    'local-coverage': {
      title: 'Co ta wyspa produkuje, potrzebuje i importuje?',
      body: <>
        <p>Tabela <strong>Lokalne pokrycie</strong> grupuje każdy towar:</p>
        <Options items={[
          [<Term kind="short">Brakuje</Term>, <>nadal niepokryte po imporcie; poniżej nazwy widać „produkowane · importowane · <Term kind="needed">potrzebne</Term> · Kupuj”.</>],
          [<Term kind="import">Importowane</Term>, 'pokryte przez inne wyspy.'],
          [<Term kind="bought">Kupowane</Term>, <>dostarczane przez handlarzy po imporcie. Kliknij <strong>Kupuj</strong>, aby włączyć, i <strong>Kupowane</strong>, aby wyłączyć.</>],
          [<Term kind="spare">Nadwyżka</Term>, 'produkcja przekracza lokalny popyt; często eksportowana.'],
          [<Term kind="covered">Pokryte</Term>, 'produkcja i popyt równoważą się.'],
          [<Term kind="stockpile">Zapas magazynowy</Term>, 'materiały budowlane: liczy się wyłącznie produkcja.'],
        ]} />
        <LiveExample seed={tradeExample}>Northbay zużywa więcej herbaty, niż uprawia, i sprowadza ryby z Fishhook.</LiveExample>
        <Callout kind="try">Kliknij + przy Plantacji herbaty na Northbay: herbata przejdzie z „Brakuje” do „Nadwyżka”. Kliknij − przy Hodowli ryb na Fishhook, aby zobaczyć brak ryb.</Callout>
      </>,
    },
    'island-trade': {
      title: 'Co ta wyspa wysyła lub odbiera?',
      body: <>
        <p>Pod nazwą wyspy: <Term kind="export">zielone +</Term> to eksport, <Term kind="import">niebieskie −</Term> to import. Po kropce widać pozostałą <Term kind="spare">nadwyżkę</Term> lub <Term kind="short">brak</Term>.</p>
        <p>Gdy towaru brakuje na kilku wyspach, nadwyżka dzielona jest proporcjonalnie. Czas rejsu i ładowność statków nie są symulowane.</p>
      </>,
    },
    'transfer-needs': {
      title: 'Które towary wymagają trasy handlowej?',
      body: <>
        <p>W zakładce Produkcja sekcja <strong>Potrzeby transportowe</strong> pokazuje towary z brakiem na jednej wyspie i nadwyżką na innej.</p>
        <Callout kind="note">„N brakuje łącznie” oznacza, że handel nie wystarczy — potrzebny jest kolejny budynek.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'Zbudowałem fabrykę — dlaczego nadal brakuje towaru?',
      body: <>
        <p>Fabryka wytwarza tylko tyle, ile pozwalają jej surowce. Gdy brakuje surowca, łańcuch jest <strong>zagłodzony</strong>.</p>
        <LiveExample seed={starvedExample} coverage>Greenfield ma dwie fabryki zdrowej żywności, ale tylko jedną farmę ryżu i brak farmy warzyw.</LiveExample>
        <Callout kind="try">Użyj przycisku +1 na karcie zdrowej żywności: zasugeruje brakującą farmę zamiast kolejnej fabryki.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Czytanie karty wąskiego gardła',
      body: <>
        <p>Tytuł podaje „Towar · N <Term kind="short">brakuje</Term>” lub „Towar · N <Term kind="spare">nadwyżka</Term>”, a wiersz poniżej „X z Y <Term kind="needed">potrzebnych</Term> (Z% <Term kind="covered">pokryte</Term>)”. Powyżej 100% oznacza nadwyżkę.</p>
        <p>„Dlaczego potrzebne?” pokazuje każdą frakcję i łańcuch. <strong>Łańcuchy jeszcze niezbudowane</strong> grupuje towary bez żadnego producenta.</p>
      </>,
    },
    headroom: {
      title: 'Ilu dodatkowych mieszkańców mogę utrzymać?',
      body: <>
        <p>Pasek <strong>Zapas</strong> pokazuje dla najwyższego poziomu każdej frakcji, ilu mieszkańców dodatkowo utrzymają nadwyżki i co zatrzyma wzrost jako pierwsze.</p>
        <Callout kind="note">Zapas zakłada pełną moc posiadanych zakładów, podczas gdy pozostałe łańcuchy pobierają tylko potrzebną ilość.</Callout>
      </>,
    },
    'chain-details': {
      title: 'Czego potrzebuje ten budynek i kto go używa?',
      body: <>
        <p>„Łańcuch” w wierszu budynku otwiera lokalny bilans towaru, <strong>surowce</strong> z przyciskami +1 oraz zakłady <strong>zużywające ten produkt</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: 'Dlaczego nadmiarowy młyn nie zużywa pełni surowców?',
      body: <>
        <p>Producent pobiera surowce tylko proporcjonalnie do faktycznie wykorzystanej części swojej produkcji. Materiały budowlane i paliwo pobierają zawsze 100%.</p>
      </>,
    },
    'build-next': {
      title: 'Gdzie zbudować kolejny budynek?',
      body: <>
        <Options items={[
          ['Zbuduj dalej', <>na karcie wyspy: do czterech przycisków +1, największy <Term kind="short">brak</Term> najpierw.</>],
          ['Karty wąskich gardeł', 'przycisk +1 dla każdej wyspy już produkującej towar; pozostałe pod „Inne wyspy”.'],
          ['Szczegóły łańcucha', 'przyciski +1 dla każdego surowca na tej wyspie.'],
          ['Kamienie milowe', 'ten sam mechanizm dla planowanych etapów.'],
        ]} />
      </>,
    },
    'trade-or-build': {
      title: 'Budować czy przewozić?',
      body: <>
        <p>Jeśli inna wyspa ma <Term kind="spare">nadwyżkę</Term>, wystarczy trasa handlowa, a towar pojawi się jako <Term kind="import">Importowane</Term>. Tylko <Term kind="short">braki</Term> łączne wymagają nowego budynku.</p>
      </>,
    },
    'add-buildings': {
      title: 'Nie ma szukanego budynku na liście',
      body: <>
        <Options items={[
          ['Jeszcze zablokowany', <>lista wynika z progów populacji. <strong>Pokaż zablokowane / niezweryfikowane</strong> wyświetla wszystko.</>],
          ['Żyzność lub złoże', 'zaznacz w Konfiguruj lub użyj wolnego miejsca na żyzność.'],
          ['Typ wyspy', 'budynki podwodne widać tylko na wyspach podwodnych.'],
          ['Już zbudowany', 'użyj −/+ w istniejącym wierszu.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'Budynki nie pracują na 100%',
      body: <>
        <Options items={[
          ['Prod. % na wyspie', 'skaluje produkcję i surowce (bez paliwa).'],
          ['Zakładka Produkcja', 'pokazuje średnią Prod. % posiadanych budynków (tylko do odczytu).'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'Nie chcę teraz zaspokajać danej potrzeby',
      body: <>
        <p><strong>Ignoruj</strong> przy „Frakcja · Poziom · Towar” wyłącza ten popyt w całym kalkulatorze. Przywrócisz go w zakładce Rozwój.</p>
      </>,
    },
    'target-modes': {
      title: 'Chcę więcej mieszkańców',
      body: <>
        <Options items={[
          ['Według populacji', 'minimalna liczba mieszkańców na wybranym poziomie; dobiera najmniejszą liczbę domów z progami awansu.'],
          ['Według limitu jednostek', 'docelowy limit wojskowy; wylicza domy potrzebne ponad bazowe 10 i inne frakcje.'],
          ['Według domów', 'stała liczba domów i najwyższy poziom.'],
          ['Śledź wyspy', 'odzwierciedla stan obecny lub awansuje wszystkie domy do maksimum.'],
        ]} />
      </>,
    },
    milestones: {
      title: 'Czego wymaga następny krok?',
      body: <>
        <p>Rozwój dzieli drogę do celu na etapy z wartościami Wymagane, Produkcja, <Term kind="short">Brakuje</Term> i przyciskami +1.</p>
        <Shot name="growth">Kamienie milowe rozwoju: każdy brak podpowiada wyspy już produkujące towar.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Przygotowanie awansu',
      body: <>
        <p>Awans wymaga minimalnej liczby mieszkańców niższego poziomu: Eco/Tycoon 144 Robotników, 750 Pracowników, 1200 Inżynierów; Tech 150 Laborantów, 1200 Badaczy. Kliknij <strong>▲ Kolejny poziom</strong> na karcie wyspy po awansie w grze.</p>
      </>,
    },
    'new-island': {
      title: 'Planowanie nowej wyspy',
      body: <>
        <p>Dodaj wyspę i wyłącz <strong>Zasiedlona</strong>, aby zaplanować zabudowę bez wpływu na sumy i handel.</p>
      </>,
    },
    'production-overview': {
      title: 'Ile wymaga pełne zaopatrzenie?',
      body: <>
        <p>Zakładka <strong>Produkcja</strong> pokazuje wszystkie łańcuchy przy pełnym zaopatrzeniu oraz bilans „łącznie N <Term kind="short">brakuje</Term> / <Term kind="spare">nadwyżka</Term>”.</p>
        <Callout kind="note">Zakładka Produkcja jest raportem tylko do odczytu wyliczanym z Twoich wysp.</Callout>
        <Shot name="production">Zakładka Produkcja: łańcuchy na frakcję z wymaganymi, posiadanymi i bilansem.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Import zapisów Anno 2070 (.sww)',
      body: <>
        <p>Przeciągnij plik <code>.sww</code> na stronę lub wybierz <strong>Gry → Importuj zapis .sww…</strong> Plik jest przetwarzany lokalnie w przeglądarce.</p>
        <Options items={[
          ['Co jest importowane', 'Zasiedlone wyspy (lądowe i podwodne), nazwy, żyzności, złoża, domy, dokładna populacja, budynki (w tym ARRC 2.11), przedmioty Arki/wysp, efekty ekobilansu i zużyty limit jednostek. Prod. % startuje od 100% i zachowuje ręczne poprawki.'],
          ['Ponowny import i cofanie', 'Zapisy z tej samej sesji aktualizują grę z zachowaniem celów rozwoju, ignorowanych potrzeb, kupowanych towarów i niezasiedlonych wysp. Przycisk Cofnij synchronizację cofa import.'],
          ['Obserwowanie folderu (Chrome / Edge / Brave)', 'Wskaż raz folder savegames, aby automatycznie odświeżać stan po szybkim (F5) lub autozapisie.'],
        ]} />
        <p><strong>Gdzie znaleźć zapisy <code>.sww</code>:</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;twoje-id&gt;\savegames\</code></>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;twoje-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;twoje-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Zapisywanie, gry i kopie',
      body: <>
        <Options items={[
          ['Autozapis', 'każda zmiana zapisuje się w tej przeglądarce.'],
          ['ARRC', 'Włączany osobno dla każdej gry w menu Gry.'],
          ['Gry', 'Nowa gra, Zapisz jako…, Wczytaj, Pobierz / Otwórz (.json) lub Eksport / Import tekstu.'],
        ]} />
        <Callout kind="note">Gry przechowywane są wyłącznie lokalnie w tej przeglądarce. Eksportuj je jako kopię zapasową.</Callout>
      </>,
    },
    words: {
      title: 'Słowa używane w kalkulatorze',
      body: <>
        <p>Zmień język w nagłówku, aby porównać przetłumaczone etykiety i przykłady na żywo.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Opcjonalny mod Anno 2170 do Głębin. Włączany osobno dla gry w menu Gry.' },
    needed: { meaning: 'Zapotrzebowanie wyspy przy pełnym zaopatrzeniu: potrzeby mieszkańców plus surowce zakładów.' },
    made: { meaning: 'Produkcja posiadanych budynków przy ich Prod. %.' },
    short: { meaning: 'Niedobór pozostający po imporcie.' },
    spare: { meaning: 'Nadwyżka po zaspokojeniu wszystkich potrzeb.' },
    import: { meaning: 'Towar otrzymywany z wysp z nadwyżką.' },
    export: { meaning: 'Nadwyżka wysyłana na wyspy z brakami.' },
    bought: { meaning: 'Towar dostarczany przez handlarzy po włączeniu Kupuj: pokrywa brak po własnej produkcji i imporcie.' },
    stockpile: { meaning: 'Materiały budowlane bez ciągłego zużycia (moduły, narzędzia, szkło, beton, stal, węgiel aktywny, broń).' },
    covered: { meaning: 'Procent zaspokojenia popytu (na kartach wysp wraz z importem i zakupami).' },
    overall: { meaning: 'Wszystkie zasiedlone wyspy łącznie, w odróżnieniu od jednej wyspy.' },
    headroom: { meaning: 'Ilu dodatkowych mieszkańców utrzymają obecne budynki, zanim skończy się towar lub odblokuje nowa potrzeba.' },
    starved: { meaning: 'Łańcuch, którego zakłady mogłyby produkować więcej, ale brakuje im surowca.' },
    'Prod %': { meaning: 'Nominalna produktywność budynku na wyspie (domyślnie 100%, zmieniana przedmiotami lub ekobilansem), a nie historyczne wykorzystanie.' },
  },
};

export default locale;
