import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Guida al calcolatore',
    subtitle: 'Come funziona il calcolatore Anno 2070 Abissi e come leggerlo',
    backToCalculator: 'Torna al calcolatore',
    shotBadge: 'Schermata',
    shotEnglishHint: 'Schermata in inglese',
    shotClickFullSize: 'Clicca per aprire a dimensione piena.',
    calloutTry: 'Prova',
    calloutTip: 'Suggerimento',
    calloutNote: 'Buono a sapersi',
    liveBadge: 'Esempio interattivo',
    liveReset: 'Ripristina',
    liveNote: 'Le modifiche qui restano in questo esempio e non toccano il tuo calcolatore.',
    glossaryWordCol: 'Inglese',
    glossaryMeaningCol: 'Significato',
    glossaryAliasesCol: 'Detto anche',
    glossaryAllLanguages: 'Termini del glossario in tutte le lingue',
  },
  tabs: {
    start: { title: 'Per iniziare', intro: 'Registra le isole una volta; poi ogni vista si aggiorna da sola.' },
    problems: { title: 'Cosa manca?', intro: 'Domande sullo stato delle isole e dove trovare la risposta.' },
    fixing: { title: 'Risolvere le carenze', intro: 'Costruire, spedire, regolare o ignorare un bisogno.' },
    growing: { title: 'Crescita e pianificazione', intro: 'Obiettivi, ascese e nuove isole senza toccare lo stato attuale.' },
    saving: { title: 'Salvataggio e condivisione', intro: 'Dove vivono i dati e come importare salvataggi.' },
    glossary: { title: 'Glossario', intro: 'Una sola parola per concetto nel calcolatore.' },
  },
  sections: {
    'first-island': {
      title: 'Sto impostando le mie isole',
      body: <>
        <p>Il modo più rapido è trascinare un salvataggio Anno 2070 (<code>.sww</code>) sulla pagina (oppure <strong>Partite → Importa salvataggio .sww…</strong>; vedi <a href="#import-savegame">Importare salvataggi</a>). Puoi anche inserire le isole manualmente:</p>
        <ol>
          <li><strong>Aggiungi isola</strong>, poi l’ingranaggio apre <strong>Configura</strong>: nome, terra o sottomarina, fertilità e giacimenti.</li>
          <li>Inserisci il numero di case per fazione sulla scheda.</li>
          <li><strong>Aggiungi tipo di edificio…</strong> e i pulsanti −/+ registrano gli edifici posseduti.</li>
        </ol>
        <p>Tutto il resto si aggiorna subito e resta salvato solo in questo browser (vedi <a href="#saving-and-games">Salvataggio e partite</a>).</p>
        <Shot name="islands">Due schede isola: intestazione con scambi, residenze, edifici e copertura locale.</Shot>
      </>,
    },
    configure: {
      title: 'Descrivere un’isola',
      body: <>
        <Options items={[
          ['Colonizzata', 'disattiva la trasforma in segnaposto per pianificare: non conta nei totali.'],
          ['Isola sottomarina', 'limita edifici, fertilità e giacimenti a quelli sottomarini.'],
          ['Fertilità', 'partono spente: clicca quelle presenti. Lo slot libero indica un seme; gli edifici compatibili mostrano «usa lo slot libero».'],
          ['Giacimenti e siti', 'partono attivi: spegni ciò che manca.'],
          ['Per fazione', <>case, livello massimo, sovrascritture per livello e <strong>Copertura riciclaggio</strong> (−15% beni riciclabili).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'La popolazione non corrisponde al gioco',
      body: <>
        <p>Gli abitanti sono stimati a piena occupazione in base alle case.</p>
        <Options items={[
          ['Numeri sulla scheda', 'passa sopra o seleziona un livello e digita il valore reale; compare «manuale» e ↺ torna in automatico.'],
          ['Residenze e abitanti', 'il riepilogo in alto imposta +12% spazio abitativo e bonus Senato per tutte le isole.'],
        ]} />
        <Shot name="residences">Riepilogo residenze con abitanti attuali e margine per livello.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'Ho costruito qualcosa in gioco',
      body: <>
        <Options items={[
          ['−/+ o digitazione diretta', 'nell’elenco edifici dell’isola.'],
          ['Pulsanti +1', 'in Costruisci poi, dettagli catena, colli di bottiglia e tappe di crescita.'],
        ]} />
        <Callout kind="tip">Un edificio a 0 sparisce dalla lista; aggiungilo di nuovo da Aggiungi tipo di edificio….</Callout>
      </>,
    },
    'whats-short': {
      title: 'Quali beni mi mancano?',
      body: <>
        <Options items={[
          ['Copertura e colli di bottiglia', <>vista globale in alto: i beni che limitano la popolazione, dal peggiore, come <Term kind="short">N mancanti</Term> o <Term kind="spare">N in eccesso</Term>.</>],
          ['Copertura locale', <>per isola: il gruppo <Term kind="short">Mancanti</Term> mostra ciò che resta scoperto dopo le importazioni.</>],
          ['Intestazione isola', <>le importazioni con «· N <Term kind="short">mancanti</Term>» indicano che il commercio non basta.</>],
          ['Scheda Produzione', <>«totale N <Term kind="short">mancanti</Term>» confronta edifici necessari e prodotti su tutte le isole.</>],
        ]} />
        <Shot name="coverage">Copertura e colli di bottiglia: riga margine e i quattro beni più critici.</Shot>
      </>,
    },
    'local-coverage': {
      title: 'Cosa produce, richiede e importa questa isola?',
      body: <>
        <p>La tabella <strong>Copertura locale</strong> raggruppa ogni bene:</p>
        <Options items={[
          [<Term kind="short">Mancanti</Term>, <>ancora scoperto dopo le importazioni; sotto il nome mostra «prodotto · importato · <Term kind="needed">necessari</Term> · Acquista».</>],
          [<Term kind="import">Importato</Term>, 'coperto da altre isole.'],
          [<Term kind="bought">Acquistato</Term>, <>consegnato dai mercanti dopo le importazioni. Premi <strong>Acquista</strong> per attivare e <strong>Acquistato</strong> per fermare.</>],
          [<Term kind="spare">In eccesso</Term>, 'si produce più del fabbisogno locale; spesso esportato.'],
          [<Term kind="covered">Coperto</Term>, 'produzione e fabbisogno coincidono.'],
          [<Term kind="stockpile">Scorta</Term>, 'materiali da costruzione: conta solo quanto prodotto.'],
        ]} />
        <LiveExample seed={tradeExample}>Northbay beve più tè di quanto ne coltivi e riceve pesce da Fishhook.</LiveExample>
        <Callout kind="try">Premi + su Piantagione di tè a Northbay: il tè passa da Mancanti a In eccesso. Premi − sull’Area di pesca di Fishhook per vedere mancare il pesce.</Callout>
      </>,
    },
    'island-trade': {
      title: 'Cosa spedisce o riceve questa isola?',
      body: <>
        <p>Sotto il nome dell’isola: <Term kind="export">verde +</Term> è esportato, <Term kind="import">blu −</Term> è importato. Dopo il punto: quanto resta <Term kind="spare">in eccesso</Term> o ancora <Term kind="short">mancante</Term>.</p>
        <p>Se più isole necessitano dello stesso bene, l’eccesso è diviso in proporzione. Tempi di viaggio e stive non sono simulati.</p>
      </>,
    },
    'transfer-needs': {
      title: 'Quali beni richiedono una rotta commerciale?',
      body: <>
        <p>In Produzione, <strong>Bisogni di trasferimento</strong> elenca i beni mancanti su un’isola e in eccesso su un’altra.</p>
        <Callout kind="note">«N mancano in totale» significa che il commercio non basta: serve un altro edificio.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'Ho costruito la fabbrica — perché manca ancora il bene?',
      body: <>
        <p>Una fabbrica produce solo quanto consentono i suoi ingredienti. Se manca un ingrediente, la catena è <strong>a secco</strong>.</p>
        <LiveExample seed={starvedExample} coverage>Greenfield ha due fabbriche di cibi sani ma una sola risaia e nessuna fattoria di ortaggi.</LiveExample>
        <Callout kind="try">Usa il pulsante +1 sulla scheda cibi sani: propone la fattoria mancante, non un’altra fabbrica.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Leggere una scheda collo di bottiglia',
      body: <>
        <p>Il titolo mostra «Bene · N <Term kind="short">mancanti</Term>» o «Bene · N <Term kind="spare">in eccesso</Term>», seguito da «X di Y <Term kind="needed">necessari</Term> (Z% <Term kind="covered">coperto</Term>)». Oltre 100% indica eccedenza.</p>
        <p>«Perché serve?» elenca ogni fazione e catena. <strong>Catene non ancora costruite</strong> raccoglie i beni senza alcun produttore.</p>
      </>,
    },
    headroom: {
      title: 'Quanti residenti in più posso sostenere?',
      body: <>
        <p>La riga <strong>Margine</strong> mostra quanti abitanti aggiuntivi del livello più alto possono essere nutriti dalle eccedenze e cosa ti ferma per primo.</p>
        <Callout kind="note">Il margine presume che gli edifici lavorino al massimo mentre le altre catene prelevano solo il necessario.</Callout>
      </>,
    },
    'chain-details': {
      title: 'Di cosa ha bisogno questo edificio e chi lo usa?',
      body: <>
        <p>«Catena» apre il dettaglio locale del bene, i suoi <strong>ingredienti</strong> con pulsanti +1 e gli edifici che <strong>usano questo bene</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: 'Perché un mulino sovradimensionato non consuma tutti gli ingredienti?',
      body: <>
        <p>Ogni produttore consuma ingredienti solo per la quota effettivamente richiesta. Materiali da costruzione e carburante consumano sempre al 100%.</p>
      </>,
    },
    'build-next': {
      title: 'Dove costruire il prossimo edificio?',
      body: <>
        <Options items={[
          ['Costruisci poi', <>su ogni isola: fino a quattro pulsanti +1, carenza maggiore prima.</>],
          ['Schede collo', 'un +1 per isola che produce già il bene; le altre sotto «Altre isole».'],
          ['Dettagli catena', 'pulsanti +1 per ogni ingrediente su questa isola.'],
          ['Tappe di crescita', 'lo stesso per i passi pianificati.'],
        ]} />
      </>,
    },
    'trade-or-build': {
      title: 'Costruire o spedire?',
      body: <>
        <p>Se un’altra isola ha <Term kind="spare">eccesso</Term>, una rotta commerciale risolve la carenza e il bene appare come <Term kind="import">Importato</Term>. Solo ciò che <Term kind="short">manca</Term> in totale richiede un altro edificio.</p>
      </>,
    },
    'add-buildings': {
      title: 'L’edificio che cerco non è in elenco',
      body: <>
        <Options items={[
          ['Non ancora sbloccato', <>l’elenco segue le soglie globali di popolazione. <strong>Includi bloccati o non verificati</strong> mostra tutto.</>],
          ['Fertilità o giacimento', 'attivalo in Configura o usa lo slot libero.'],
          ['Tipo di isola', 'gli edifici sottomarini appaiono solo su isole sottomarine.'],
          ['Già posseduto', 'usa −/+ sulla sua riga.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'I miei edifici non girano al 100%',
      body: <>
        <Options items={[
          ['Prod. % per isola', 'scala produzione e ingredienti (non il carburante).'],
          ['Scheda Produzione', 'mostra la media Prod. % degli edifici posseduti, in sola lettura.'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'Non voglio coprire un bisogno ora',
      body: <>
        <p><strong>Ignora</strong> accanto a «Fazione · Livello · Bene» esclude quel bisogno ovunque. Ripristinalo in Crescita.</p>
      </>,
    },
    'target-modes': {
      title: 'Voglio più abitanti',
      body: <>
        <Options items={[
          ['Per popolazione', 'minimo abitanti a un livello; trova il minor numero di case incluse le soglie di ascesa.'],
          ['Per limite unità', 'obiettivo militare; calcola le case necessarie oltre la base 10 e le altre fazioni.'],
          ['Per case', 'numero di case e livello massimo.'],
          ['Segui isole', 'rispecchia lo stato attuale o porta tutte le case al massimo livello.'],
        ]} />
      </>,
    },
    milestones: {
      title: 'Cosa servirà al prossimo passo?',
      body: <>
        <p>Crescita suddivide il percorso in tappe con Richiesti, Prodotti, <Term kind="short">Mancanti</Term> e pulsanti +1.</p>
        <Shot name="growth">Tappe di crescita: ogni carenza propone le isole che già producono il bene.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Preparare un’ascesa',
      body: <>
        <p>L’ascesa richiede abitanti minimi nel livello precedente: Eco/Tycoon 144 Operai, 750 Impiegati, 1200 Ingegneri; Tech 150 Assistenti, 1200 Ricercatori. Premi <strong>▲ Livello successivo</strong> sull’isola quando evolvi in gioco.</p>
      </>,
    },
    'new-island': {
      title: 'Pianificare una nuova isola',
      body: <>
        <p>Aggiungi un’isola e deseleziona <strong>Colonizzata</strong> per prepararla senza alterare totali o commercio.</p>
      </>,
    },
    'production-overview': {
      title: 'Quanto richiede il rifornimento completo?',
      body: <>
        <p>La scheda <strong>Produzione</strong> mostra ogni catena a rifornimento completo: edifici necessari, Prod. %, costi e bilancio «totale N <Term kind="short">mancanti</Term> / <Term kind="spare">in eccesso</Term>».</p>
        <Callout kind="note">Produzione è un riepilogo in sola lettura calcolato dalle tue isole.</Callout>
        <Shot name="production">Scheda Produzione: catene per fazione con richiesti, posseduti e bilancio totale.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Importare salvataggi Anno 2070 (.sww)',
      body: <>
        <p>Trascina un file <code>.sww</code> sulla pagina o usa <strong>Partite → Importa salvataggio .sww…</strong>. Il file è letto localmente nel browser.</p>
        <Options items={[
          ['Cosa viene importato', 'Isole colonizzate (terra e sottomarine), nomi, fertilità, giacimenti, case, abitanti esatti, edifici (incl. ARRC 2.11), oggetti Arca/isola, effetti ecobilancio e punti unità usati. Prod. % parte dal 100% e conserva modifiche manuali.'],
          ['Reimportazione e annulla', 'I salvataggi della stessa partita aggiornano i dati mantenendo obiettivi, bisogni ignorati, beni acquistati e isole non colonizzate. Premi Annulla sincronizzazione per tornare indietro.'],
          ['Monitora cartella (Chrome / Edge / Brave)', 'Seleziona una volta la cartella savegames per aggiornare automaticamente a ogni salvataggio rapido (F5) o automatico.'],
        ]} />
        <p><strong>Dove trovare i salvataggi <code>.sww</code>:</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;tuo-id&gt;\savegames\</code></>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;tuo-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;tuo-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Salvataggio, partite e backup',
      body: <>
        <Options items={[
          ['Salvataggio auto', 'ogni modifica viene salvata in questo browser.'],
          ['ARRC', 'Attivabile per singola partita in Partite.'],
          ['Partite', 'Nuova partita, Salva con nome…, Carica, Scarica / Apri (.json) o Esporta / Importa testo.'],
        ]} />
        <Callout kind="note">Le partite restano solo nella memoria di questo browser. Esportale per creare backup.</Callout>
      </>,
    },
    words: {
      title: 'Parole usate nel calcolatore',
      body: <>
        <p>Cambia la lingua nell’intestazione per confrontare etichette localizzate ed esempi interattivi.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Mod opzionale Anno 2170 per Abissi. Attivabile per ogni partita in Partite.' },
    needed: { meaning: 'Ciò che un’isola consuma a pieno rifornimento: bisogni degli abitanti più ingredienti degli edifici.' },
    made: { meaning: 'Ciò che producono i tuoi edifici posseduti alla loro Prod. %.' },
    short: { meaning: 'Ciò che resta scoperto dopo le importazioni.' },
    spare: { meaning: 'Ciò che avanza dopo aver coperto tutto.' },
    import: { meaning: 'Ciò che un’isola riceve da isole con eccedenza.' },
    export: { meaning: 'Eccedenza spedita verso isole con carenze.' },
    bought: { meaning: 'Ciò che i mercanti consegnano quando Acquista è attivo: copre il residuo dopo produzione e importazioni.' },
    stockpile: { meaning: 'Materiali da costruzione senza consumo continuo (moduli, attrezzi, vetro, cemento, acciaio, carbonio, armi).' },
    covered: { meaning: 'Quota del fabbisogno coperta, in percentuale (importazioni e acquisti inclusi sulle schede isola).' },
    overall: { meaning: 'Tutte le isole colonizzate insieme, rispetto a una singola isola.' },
    headroom: { meaning: 'Quanti abitanti in più possono essere sostenuti prima che un bene finisca o si sblocchi un nuovo bisogno.' },
    starved: { meaning: 'Catena i cui edifici potrebbero produrre di più, ma manca un ingrediente.' },
    'Prod %': { meaning: 'Produttività nominale di un edificio su un’isola (100% di base, modificata da oggetti o ecobilancio), non l’utilizzo storico.' },
  },
};

export default locale;
