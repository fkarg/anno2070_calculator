import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Guide du calculateur',
    subtitle: 'Comment fonctionne le calculateur Anno 2070 Eau Profonde et comment le lire',
    backToCalculator: 'Retour au calculateur',
    shotBadge: 'Capture',
    shotEnglishHint: 'Capture en anglais',
    shotClickFullSize: 'Cliquer pour agrandir.',
    calloutTry: 'Essayer',
    calloutTip: 'Astuce',
    calloutNote: 'Bon à savoir',
    liveBadge: 'Exemple interactif',
    liveReset: 'Réinitialiser',
    liveNote: 'Les changements ici restent dans cet exemple et ne modifient pas votre calculateur.',
    glossaryWordCol: 'Anglais',
    glossaryMeaningCol: 'Sens',
    glossaryAliasesCol: 'Aussi appelé',
    glossaryAllLanguages: 'Termes du glossaire dans toutes les langues',
  },
  tabs: {
    start: { title: 'Démarrage', intro: 'Enregistrez vos îles une fois ; chaque vue suit ensuite vos changements.' },
    problems: { title: 'Qu’est-ce qui manque ?', intro: 'Questions sur l’état de vos îles et où trouver la réponse.' },
    fixing: { title: 'Corriger les manques', intro: 'Construire, transporter, ajuster ou ignorer un besoin.' },
    growing: { title: 'Croissance & planification', intro: 'Objectifs, ascensions et nouvelles îles sans toucher à l’existant.' },
    saving: { title: 'Sauvegarde & partage', intro: 'Où sont stockées vos données et comment importer une sauvegarde.' },
    glossary: { title: 'Glossaire', intro: 'Un seul mot par concept dans le calculateur.' },
  },
  sections: {
    'first-island': {
      title: 'Je configure mes îles',
      body: <>
        <p>Le plus rapide est de glisser-déposer une sauvegarde Anno 2070 (<code>.sww</code>) sur la page (ou via <strong>Parties → Importer une sauvegarde .sww…</strong> ; voir <a href="#import-savegame">Importer des sauvegardes Anno 2070</a>). Vous pouvez aussi saisir vos îles manuellement :</p>
        <ol>
          <li><strong>Ajouter une île</strong>, puis l’engrenage ouvre <strong>Configurer</strong> : nom, terre ou sous-marine, fertilités et gisements.</li>
          <li>Saisissez le nombre de maisons par faction sur la carte.</li>
          <li><strong>Ajouter un bâtiment…</strong> et les boutons −/+ enregistrent vos bâtiments possédés.</li>
        </ol>
        <p>Tout le reste (couverture, commerce, suggestions) se met à jour en direct. Tout est stocké uniquement dans ce navigateur (voir <a href="#saving-and-games">Sauvegarde &amp; parties</a>).</p>
        <Shot name="islands">Deux cartes d’îles : en-tête avec échanges, résidences, bâtiments et couverture locale.</Shot>
      </>,
    },
    configure: {
      title: 'Décrire une île',
      body: <>
        <Options items={[
          ['Colonisée', 'désactivée en fait une île de planification qui ne compte dans aucun total.'],
          ['Île sous-marine', 'limite bâtiments, fertilités et gisements aux variantes sous-marines.'],
          ['Fertilités', 'désactivées par défaut : cliquez celles présentes. L’emplacement libre représente une semence ; les bâtiments concernés indiquent « utilise l’emplacement libre ».'],
          ['Gisements & emplacements', 'activés par défaut : décochez ce qui manque.'],
          ['Par faction', <>maisons, niveau maximal, remplacements par niveau et <strong>Couverture recyclage</strong> (−15% de biens recyclables au-delà du premier niveau).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'Ma population ne correspond pas au jeu',
      body: <>
        <p>Les habitants sont estimés à pleine occupation d’après le nombre de maisons. Les îles réelles ne sont pas toujours pleines.</p>
        <Options items={[
          ['Chiffres sur la carte', 'survolez ou sélectionnez un niveau et tapez la valeur réelle ; « manuel » apparaît et ↺ revient en automatique.'],
          ['Résidences & habitants', 'la vue en haut définit +12% espace habitable et le bonus du Sénat une fois par faction pour toutes les îles.'],
        ]} />
        <Shot name="residences">Vue d’ensemble des résidences avec habitants actuels et marge par niveau.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'J’ai construit quelque chose en jeu',
      body: <>
        <Options items={[
          ['−/+ ou saisie directe', 'dans la liste des bâtiments possédés de cette île.'],
          ['Boutons +1', 'dans Construire ensuite, détails de chaîne, goulots et jalons : chacun ajoute un bâtiment sur l’île nommée.'],
        ]} />
        <Callout kind="tip">Un bâtiment à 0 disparaît de la liste ; rajoutez-le via Ajouter un bâtiment….</Callout>
      </>,
    },
    'whats-short': {
      title: 'De quels biens suis-je à court ?',
      body: <>
        <Options items={[
          ['Couverture & goulots', <>la vue globale en haut : les biens limitant votre population, du pire au meilleur, en <Term kind="short">N manquants</Term> ou <Term kind="spare">N excédent</Term>.</>],
          ['Couverture locale', <>par île : le groupe <Term kind="short">Manquants</Term> liste ce qui reste découvert après importations.</>],
          ['En-tête d’île', <>les imports avec « · N <Term kind="short">manquants</Term> » signalent que le commerce ne suffit pas.</>],
          ['Onglet Production', <>« au total N <Term kind="short">manquants</Term> » compare bâtiments requis et produits sur toutes les îles.</>],
        ]} />
        <Shot name="coverage">Couverture &amp; goulots : ligne de marge et quatre biens les plus critiques.</Shot>
      </>,
    },
    'local-coverage': {
      title: 'Que produit, consomme et importe cette île ?',
      body: <>
        <p>Le tableau <strong>Couverture locale</strong> regroupe chaque bien produit ou requis :</p>
        <Options items={[
          [<Term kind="short">Manquants</Term>, <>encore non couvert après importations ; la ligne indique « produit · importé · <Term kind="needed">requis</Term> · Acheter ».</>],
          [<Term kind="import">Importé</Term>, 'couvert grâce aux autres îles.'],
          [<Term kind="bought">Acheté</Term>, <>livré par les marchands après importations. Cliquez <strong>Acheter</strong> pour activer et <strong>Acheté</strong> pour arrêter.</>],
          [<Term kind="spare">Excédent</Term>, 'production supérieure au besoin local ; souvent exporté.'],
          [<Term kind="covered">Couvert</Term>, 'production et besoin s’équilibrent.'],
          [<Term kind="stockpile">Stock</Term>, 'matériaux de construction : seule la quantité produite compte.'],
        ]} />
        <LiveExample seed={tradeExample}>Northbay boit plus de thé qu’elle n’en cultive et reçoit du poisson de Fishhook.</LiveExample>
        <Callout kind="try">Cliquez + sur Plantation de thé à Northbay : le thé passe de Manquants à Excédent. Cliquez − sur la Pêcherie de Fishhook pour voir l’import de poisson devenir manquant.</Callout>
      </>,
    },
    'island-trade': {
      title: 'Que livre ou reçoit cette île ?',
      body: <>
        <p>Sous le nom de l’île : <Term kind="export">vert +</Term> est exporté, <Term kind="import">bleu −</Term> est importé. Après le point : ce qui reste en <Term kind="spare">excédent</Term> ou encore <Term kind="short">manquant</Term>.</p>
        <p>Si plusieurs îles manquent du même bien, l’excédent est réparti proportionnellement. Temps de trajet et capacité des navires ne sont pas simulés.</p>
      </>,
    },
    'transfer-needs': {
      title: 'Quels biens ont besoin d’une route commerciale ?',
      body: <>
        <p>Dans l’onglet Production, <strong>Besoins de transfert</strong> liste chaque bien manquant sur une île et en excédent sur une autre.</p>
        <Callout kind="note">« N manquent au total » signifie qu’une route ne suffit pas : il faut un bâtiment supplémentaire.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'J’ai construit l’usine — pourquoi manque-t-il encore du bien ?',
      body: <>
        <p>Une usine ne produit qu’à hauteur de ses intrants. Quand un intrant manque, la chaîne est <strong>en pénurie</strong>.</p>
        <LiveExample seed={starvedExample} coverage>Greenfield possède deux usines d’aliments diététiques, mais une seule rizière et aucune ferme maraîchère.</LiveExample>
        <Callout kind="try">Utilisez le bouton +1 de la carte Aliments diététiques : il propose la ferme manquante, pas une autre usine.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Lire une carte de goulot',
      body: <>
        <p>Le titre indique « Bien · N <Term kind="short">manquants</Term> » ou « Bien · N <Term kind="spare">excédent</Term> », suivi de « X sur Y <Term kind="needed">requis</Term> (Z% <Term kind="covered">couvert</Term>) ». Au-dessus de 100% signifie un excédent.</p>
        <p>La ligne de résultat explique l’effet d’une couverture ; « Pourquoi nécessaire ? » détaille chaque faction et chaîne. <strong>Chaînes pas encore construites</strong> regroupe les biens sans aucun producteur.</p>
      </>,
    },
    headroom: {
      title: 'Combien d’habitants supplémentaires puis-je nourrir ?',
      body: <>
        <p>La ligne <strong>Marge</strong> indique, pour le niveau le plus élevé occupé de chaque faction, combien d’habitants supplémentaires vos excédents peuvent soutenir et quel bien bloque en premier.</p>
        <Callout kind="note">La marge suppose que vos bâtiments tournent à plein régime pendant que les autres chaînes ne prélèvent que le strict nécessaire.</Callout>
      </>,
    },
    'chain-details': {
      title: 'De quoi ce bâtiment a-t-il besoin et qui l’utilise ?',
      body: <>
        <p>« Chaîne » sur une ligne ouvre le détail local du bien, ses <strong>intrants</strong> avec boutons +1 et les bâtiments qui <strong>utilisent cette ressource</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: 'Pourquoi un moulin surdimensionné ne consomme-t-il pas tous ses intrants ?',
      body: <>
        <p>Partout dans le calculateur, un producteur ne consomme des intrants qu’à proportion de sa production réellement utilisée. Les stocks de construction et le carburant consomment toujours à 100%.</p>
      </>,
    },
    'build-next': {
      title: 'Où construire le prochain bâtiment ?',
      body: <>
        <Options items={[
          ['Construire ensuite', <>sur chaque carte d’île : jusqu’à quatre boutons +1, plus gros <Term kind="short">manque</Term> d’abord.</>],
          ['Cartes de goulot', 'un bouton +1 par île qui produit déjà le bien ; les autres attendent sous « Autres îles ».'],
          ['Détails de chaîne', 'boutons +1 pour chaque intrant sur cette île.'],
          ['Jalons de croissance', 'même principe pour les étapes planifiées.'],
        ]} />
      </>,
    },
    'trade-or-build': {
      title: 'Construire ou transporter ?',
      body: <>
        <p>Si une autre île dispose d’un <Term kind="spare">excédent</Term>, une route commerciale suffit et le bien apparaît comme <Term kind="import">Importé</Term>. Seuls les biens <Term kind="short">manquants</Term> au total demandent un nouveau bâtiment.</p>
      </>,
    },
    'add-buildings': {
      title: 'Le bâtiment cherché n’est pas dans la liste',
      body: <>
        <Options items={[
          ['Pas encore débloqué', <>la liste suit les seuils de population globaux. <strong>Inclure verrouillés / non vérifiés</strong> affiche tout (recherche, plans, événements).</>],
          ['Fertilité ou gisement', 'cochez-le dans Configurer ou utilisez l’emplacement libre.'],
          ['Mauvais type d’île', 'les bâtiments sous-marins n’apparaissent que sur les îles sous-marines.'],
          ['Déjà possédé', 'utilisez directement −/+ sur sa ligne.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'Mes bâtiments ne tournent pas à 100%',
      body: <>
        <Options items={[
          ['Prod. % par île', 'adapte la production et les intrants consommés (hors carburant).'],
          ['Onglet Production', 'affiche la moyenne Prod. % de vos bâtiments possédés, en lecture seule.'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'Je ne veux pas couvrir un besoin pour l’instant',
      body: <>
        <p><strong>Ignorer</strong> à côté de « Faction · Niveau · Bien » retire ce besoin partout. Vous pouvez le rétablir dans l’onglet Croissance.</p>
      </>,
    },
    'target-modes': {
      title: 'Je veux plus d’habitants',
      body: <>
        <Options items={[
          ['Par population', 'un minimum d’habitants à un niveau ; trouve le nombre minimal de maisons, seuils d’ascension inclus.'],
          ['Par limite d’unités', 'une limite militaire cible ; calcule les maisons nécessaires en plus de la base 10 et des autres factions.'],
          ['Par maisons', 'un nombre de maisons et un niveau maximal.'],
          ['Suivre les îles', 'reflète l’existant ou monte toutes les maisons au niveau maximal.'],
        ]} />
      </>,
    },
    milestones: {
      title: 'De quoi aura besoin la prochaine étape ?',
      body: <>
        <p>Croissance découpe la route vers votre objectif en jalons avec Requis, Produit, <Term kind="short">Manquants</Term> et boutons +1.</p>
        <Shot name="growth">Jalons de croissance : chaque manque propose les îles produisant déjà le bien.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Préparer une ascension',
      body: <>
        <p>L’ascension exige un minimum d’habitants au niveau inférieur : Eco/Tycoon 144 Ouvriers, 750 Employés, 1200 Ingénieurs ; Tech 150 Laborantins, 1200 Chercheurs. Utilisez <strong>▲ Niveau suivant</strong> sur la ligne d’île quand vous évoluez en jeu.</p>
      </>,
    },
    'new-island': {
      title: 'Planifier une nouvelle île',
      body: <>
        <p>Ajoutez une île et décochez <strong>Colonisée</strong> pour la préparer sans affecter vos totaux ni vos échanges.</p>
      </>,
    },
    'production-overview': {
      title: 'Combien coûte l’approvisionnement complet ?',
      body: <>
        <p>L’onglet <strong>Production</strong> affiche toutes les chaînes à plein approvisionnement : bâtiments requis, Prod. %, coûts et bilan « au total N <Term kind="short">manquants</Term> / <Term kind="spare">excédent</Term> ».</p>
        <Callout kind="note">L’onglet Production est un rapport en lecture seule calculé depuis vos îles.</Callout>
        <Shot name="production">Onglet Production : chaînes par faction avec requis, possédés et bilan global.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Importer des sauvegardes Anno 2070 (.sww)',
      body: <>
        <p>Glissez-déposez un fichier <code>.sww</code> sur la page ou utilisez <strong>Parties → Importer une sauvegarde .sww…</strong>. La lecture est 100% locale dans votre navigateur.</p>
        <Options items={[
          ['Contenu importé', 'Îles colonisées (terre et sous-marines), noms, fertilités, gisements, maisons, habitants exacts, bâtiments (dont ARRC 2.11), objets d’Arche/île, effets d’écobalance et points d’unités utilisés. Prod. % démarre à 100% et conserve vos réglages manuels au ré-import.'],
          ['Ré-import & annulation', 'Les sauvegardes d’une même partie mettent à jour la partie existante tout en gardant vos objectifs de Croissance, besoins ignorés, biens achetés et îles non colonisées. Utilisez Annuler la synchro pour revenir en arrière.'],
          ['Surveiller le dossier (Chrome / Edge / Brave)', 'Sélectionnez une fois votre dossier savegames pour réimporter automatiquement à chaque sauvegarde rapide (F5) ou auto.'],
        ]} />
        <p><strong>Emplacement des sauvegardes <code>.sww</code> :</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;votre-id&gt;\savegames\</code></>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;votre-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;votre-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Sauvegarde, parties et copies',
      body: <>
        <Options items={[
          ['Sauvegarde auto', 'chaque modification est enregistrée dans ce navigateur.'],
          ['ARRC', 'Activé séparément par partie dans Parties.'],
          ['Parties', 'Nouvelle partie, Enregistrer sous…, Charger, Télécharger / Ouvrir (.json) ou Export / Import texte.'],
        ]} />
        <Callout kind="note">Vos parties restent uniquement dans le stockage local de ce navigateur. Exportez-les pour les sauvegarder.</Callout>
      </>,
    },
    words: {
      title: 'Mots utilisés dans le calculateur',
      body: <>
        <p>Changez la langue dans l’en-tête pour comparer les libellés traduits et les exemples interactifs.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Mod optionnel Anno 2170 pour Eau Profonde. Activé séparément par partie dans Parties.' },
    needed: { meaning: 'Ce qu’une île consomme à plein approvisionnement : besoins des habitants plus intrants des bâtiments.' },
    made: { meaning: 'Ce que produisent vos bâtiments possédés à leur Prod. %.' },
    short: { meaning: 'Ce qui reste non couvert après importations.' },
    spare: { meaning: 'Ce qui reste disponible une fois tout approvisionné.' },
    import: { meaning: 'Ce qu’une île reçoit des îles en excédent.' },
    export: { meaning: 'Excédent qu’une île expédie vers les îles en manque.' },
    bought: { meaning: 'Ce que les marchands livrent lorsque Acheter est actif : couvre le manque restant après production et importations.' },
    stockpile: { meaning: 'Matériaux de construction sans consommation continue (modules, outils, verre, béton, acier, carbone, armes).' },
    covered: { meaning: 'Part du besoin satisfaite, en pourcentage (importations et achats inclus sur les cartes d’îles).' },
    overall: { meaning: 'Toutes vos îles colonisées réunies, par opposition à une seule île.' },
    headroom: { meaning: 'Nombre d’habitants supplémentaires que vos bâtiments actuels peuvent soutenir avant qu’un bien manque ou se débloque.' },
    starved: { meaning: 'Chaîne dont les usines pourraient produire davantage, mais dont un intrant manque.' },
    'Prod %': { meaning: 'Productivité nominale d’un type de bâtiment sur une île (100% par défaut, modifiée par objets ou écobalance), et non le taux d’utilisation historique.' },
  },
};

export default locale;
