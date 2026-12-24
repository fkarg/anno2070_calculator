import { Callout, Options, Shot, Term } from '../blocks';
import { GLOSSARY } from '../content';
import { starvedExample, tradeExample } from '../demo-empire';
import { GlossaryTable } from '../GlossaryTable';
import type { GuideLocale } from '../guide-locale-types';
import { LiveExample } from '../LiveExample';

const locale: GuideLocale = {
  chrome: {
    title: 'Guía de la calculadora',
    subtitle: 'Cómo funciona la calculadora de Anno 2070 Aguas Profundas y cómo leerla',
    backToCalculator: 'Volver a la calculadora',
    shotBadge: 'Captura',
    shotEnglishHint: 'Captura en inglés',
    shotClickFullSize: 'Clic para abrir a tamaño completo.',
    calloutTry: 'Pruébalo',
    calloutTip: 'Consejo',
    calloutNote: 'Conviene saber',
    liveBadge: 'Ejemplo interactivo',
    liveReset: 'Restablecer',
    liveNote: 'Los cambios aquí se quedan en este ejemplo y nunca modifican tu calculadora.',
    glossaryWordCol: 'Inglés',
    glossaryMeaningCol: 'Significado',
    glossaryAliasesCol: 'También llamado',
    glossaryAllLanguages: 'Términos del glosario en todos los idiomas',
  },
  tabs: {
    start: { title: 'Primeros pasos', intro: 'Registra tus islas una vez; después todas las vistas siguen tus cambios.' },
    problems: { title: '¿Qué falta?', intro: 'Preguntas sobre el estado de tus islas y dónde ver la respuesta.' },
    fixing: { title: 'Corregir carencias', intro: 'Construir, enviar, ajustar o ignorar una necesidad.' },
    growing: { title: 'Crecimiento y planificación', intro: 'Objetivos, ascensos y nuevas islas sin alterar tus datos actuales.' },
    saving: { title: 'Guardar y compartir', intro: 'Dónde viven tus datos y cómo importar partidas.' },
    glossary: { title: 'Glosario', intro: 'Una sola palabra por concepto en la calculadora.' },
  },
  sections: {
    'first-island': {
      title: 'Estoy configurando mis islas',
      body: <>
        <p>Lo más rápido es arrastrar un guardado <code>.sww</code> de Anno 2070 sobre la página (o usar <strong>Partidas → Importar guardado .sww…</strong>; ver <a href="#import-savegame">Importar guardados</a>). También puedes registrar islas a mano:</p>
        <ol>
          <li><strong>Añadir isla</strong> y el icono de engranaje abre <strong>Configurar</strong>: nombre, tierra o submarina, fertilidades y yacimientos.</li>
          <li>Escribe las casas de cada facción en la tarjeta.</li>
          <li><strong>Añadir tipo de edificio…</strong> y los botones −/+ registran tus edificios.</li>
        </ol>
        <p>Todo lo demás se actualiza al instante y se guarda solo en este navegador (ver <a href="#saving-and-games">Guardar y partidas</a>).</p>
        <Shot name="islands">Dos tarjetas de isla: encabezado con comercio, residencias, edificios y cobertura local.</Shot>
      </>,
    },
    configure: {
      title: 'Describir una isla',
      body: <>
        <Options items={[
          ['Colonizada', 'desactivada la convierte en borrador de planificación: no cuenta en los totales.'],
          ['Isla submarina', 'limita edificios, fertilidades y yacimientos a los submarinos.'],
          ['Fertilidades', 'empiezan desactivadas: marca las que tiene la isla. La ranura libre representa una semilla; los edificios compatibles muestran «usa la ranura libre».'],
          ['Yacimientos y emplazamientos', 'empiezan activos: desmarca lo que falte.'],
          ['Por facción', <>casas, nivel máximo, ajustes por nivel y <strong>Cobertura de reciclaje</strong> (−15% en bienes reciclables).</>],
        ]} />
      </>,
    },
    residences: {
      title: 'Mi población no coincide con el juego',
      body: <>
        <p>Los habitantes se estiman a ocupación completa según el número de casas.</p>
        <Options items={[
          ['Números en la tarjeta', 'pasa el ratón o enfoca un nivel y escribe el valor real; aparecerá «manual» y ↺ devuelve el cálculo automático.'],
          ['Residencias y habitantes', 'el resumen superior fija +12% espacio habitable y el bono del Senado para todas las islas.'],
        ]} />
        <Shot name="residences">Resumen de residencias con habitantes actuales y margen por nivel.</Shot>
      </>,
    },
    'record-buildings': {
      title: 'Construí algo en el juego',
      body: <>
        <Options items={[
          ['−/+ o escribir cantidad', 'en la lista de edificios de esa isla.'],
          ['Botones +1', 'en Construir siguiente, detalles de cadena, cuellos de botella e hitos de crecimiento.'],
        ]} />
        <Callout kind="tip">Un edificio en 0 desaparece de la lista; vuelve a añadirlo desde Añadir tipo de edificio….</Callout>
      </>,
    },
    'whats-short': {
      title: '¿De qué bienes me faltan?',
      body: <>
        <Options items={[
          ['Cobertura y cuellos de botella', <>vista global arriba: lo que limita a tu población, de peor a mejor, como <Term kind="short">N faltan</Term> o <Term kind="spare">N sobran</Term>.</>],
          ['Cobertura local', <>por isla: el grupo <Term kind="short">Faltan</Term> muestra lo descubierto tras importaciones.</>],
          ['Encabezado de isla', <>las importaciones con «· N <Term kind="short">faltan</Term>» avisan de que el comercio no basta.</>],
          ['Pestaña Producción', <>«total N <Term kind="short">faltan</Term>» compara edificios necesarios y producidos en todas las islas.</>],
        ]} />
        <Shot name="coverage">Cobertura y cuellos de botella: línea de margen y los cuatro bienes más críticos.</Shot>
      </>,
    },
    'local-coverage': {
      title: '¿Qué produce, necesita e importa esta isla?',
      body: <>
        <p>La tabla <strong>Cobertura local</strong> agrupa cada bien:</p>
        <Options items={[
          [<Term kind="short">Faltan</Term>, <>sin cubrir tras importaciones; bajo el nombre indica «producido · importado · <Term kind="needed">necesario</Term> · Comprar».</>],
          [<Term kind="import">Importado</Term>, 'cubierto por otras islas.'],
          [<Term kind="bought">Comprado</Term>, <>suministrado por comerciantes tras importaciones. Pulsa <strong>Comprar</strong> para activar y <strong>Comprado</strong> para desactivar.</>],
          [<Term kind="spare">Sobran</Term>, 'se produce más de lo necesario aquí; suele exportarse.'],
          [<Term kind="covered">Cubierto</Term>, 'producción y necesidad coinciden.'],
          [<Term kind="stockpile">Reserva</Term>, 'materiales de construcción: solo cuenta lo producido.'],
        ]} />
        <LiveExample seed={tradeExample}>Northbay bebe más té del que cultiva y recibe pescado de Fishhook.</LiveExample>
        <Callout kind="try">Pulsa + en Plantación de té en Northbay: el té pasa de Faltan a Sobran. Pulsa − en la Piscifactoría de Fishhook y observa cómo el pescado pasa a faltar.</Callout>
      </>,
    },
    'island-trade': {
      title: '¿Qué envía o recibe esta isla?',
      body: <>
        <p>Bajo el nombre de la isla: <Term kind="export">verde +</Term> se exporta y <Term kind="import">azul −</Term> se importa. Tras el punto aparece lo que <Term kind="spare">sobra</Term> o aún <Term kind="short">falta</Term>.</p>
        <p>Cuando varias islas necesitan el mismo bien, el sobrante se reparte proporcionalmente. No se simulan tiempos de viaje ni capacidad de barcos.</p>
      </>,
    },
    'transfer-needs': {
      title: '¿Qué bienes necesitan una ruta comercial?',
      body: <>
        <p>En Producción, <strong>Necesidades de transferencia</strong> lista los bienes que faltan en una isla y sobran en otra.</p>
        <Callout kind="note">«N faltan en total» indica que el comercio no basta: necesitas otro edificio.</Callout>
      </>,
    },
    'starved-chains': {
      title: 'Construí la fábrica — ¿por qué sigue faltando?',
      body: <>
        <p>Una fábrica solo produce lo que permiten sus insumos. Cuando falta un insumo, la cadena está <strong>desabastecida</strong>.</p>
        <LiveExample seed={starvedExample} coverage>Greenfield tiene dos fábricas de comida saludable pero solo un arrozal y ninguna granja de verduras.</LiveExample>
        <Callout kind="try">Usa el botón +1 en la tarjeta de comida saludable: ofrece la granja que falta, no otra fábrica.</Callout>
      </>,
    },
    'bottleneck-cards': {
      title: 'Leer una tarjeta de cuello de botella',
      body: <>
        <p>El título muestra «Bien · N <Term kind="short">faltan</Term>» o «Bien · N <Term kind="spare">sobran</Term>», seguido de «X de Y <Term kind="needed">necesarios</Term> (Z% <Term kind="covered">cubierto</Term>)». Más de 100% significa sobrante.</p>
        <p>«¿Por qué se necesita?» detalla cada facción y cadena. <strong>Cadenas sin construir aún</strong> agrupa bienes sin ningún productor.</p>
      </>,
    },
    headroom: {
      title: '¿Cuántos residentes más puedo mantener?',
      body: <>
        <p>La línea <strong>Margen</strong> muestra cuántos habitantes adicionales de tu nivel superior pueden sostener tus sobrantes y qué bien limita primero.</p>
        <Callout kind="note">El margen supone que tus edificios trabajan al máximo mientras otras cadenas solo toman lo que necesitan.</Callout>
      </>,
    },
    'chain-details': {
      title: '¿Qué necesita este edificio y quién lo usa?',
      body: <>
        <p>«Cadena» en una fila despliega el balance local del bien, sus <strong>insumos</strong> con botones +1 y los edificios que <strong>usan esta producción</strong>.</p>
      </>,
    },
    'input-demand-scaling': {
      title: '¿Por qué un molino sobredimensionado no consume todos sus insumos?',
      body: <>
        <p>Cada productor solo consume insumos en proporción a la parte de su producción realmente demandada. Los materiales de construcción y el combustible siempre consumen al 100%.</p>
      </>,
    },
    'build-next': {
      title: '¿Dónde debo construir el siguiente?',
      body: <>
        <Options items={[
          ['Construir siguiente', <>en cada isla: hasta cuatro botones +1, mayor <Term kind="short">falta</Term> primero.</>],
          ['Tarjetas de cuello', 'un +1 por isla que ya produce el bien; el resto aparece bajo «Otras islas».'],
          ['Detalles de cadena', 'botones +1 para cada insumo en esta isla.'],
          ['Hitos de crecimiento', 'lo mismo para pasos planificados.'],
        ]} />
      </>,
    },
    'trade-or-build': {
      title: '¿Construir o enviar?',
      body: <>
        <p>Si otra isla tiene <Term kind="spare">sobrante</Term>, una ruta comercial resuelve la carencia y aparece como <Term kind="import">Importado</Term>. Solo lo que <Term kind="short">falta</Term> en total requiere otro edificio.</p>
      </>,
    },
    'add-buildings': {
      title: 'El edificio que busco no está en la lista',
      body: <>
        <Options items={[
          ['Aún bloqueado', <>la lista sigue los umbrales globales de población. <strong>Incluir bloqueados o sin verificar</strong> muestra todo.</>],
          ['Fertilidad o yacimiento', 'actívalo en Configurar o usa la ranura libre.'],
          ['Tipo de isla', 'los edificios submarinos solo salen en islas submarinas.'],
          ['Ya lo tienes', 'usa −/+ directamente en su fila.'],
        ]} />
      </>,
    },
    'prod-percent': {
      title: 'Mis edificios no rinden al 100%',
      body: <>
        <Options items={[
          ['Prod. % por isla', 'escala producción e insumos (salvo combustible).'],
          ['Pestaña Producción', 'muestra el promedio Prod. % de tus edificios, solo lectura.'],
        ]} />
      </>,
    },
    'ignore-demand': {
      title: 'No quiero cubrir una necesidad ahora',
      body: <>
        <p><strong>Ignorar</strong> junto a «Facción · Nivel · Bien» excluye esa demanda en toda la app. Puedes restaurarla en Crecimiento.</p>
      </>,
    },
    'target-modes': {
      title: 'Quiero más habitantes',
      body: <>
        <Options items={[
          ['Por población', 'mínimo de habitantes en un nivel; calcula el menor número de casas incluyendo umbrales de ascenso.'],
          ['Por límite de unidades', 'objetivo de límite militar; calcula las casas necesarias sobre la base 10 y las demás facciones.'],
          ['Por casas', 'cantidad fija de casas y nivel máximo.'],
          ['Seguir islas', 'refleja lo actual o asciende todas las casas actuales al máximo.'],
        ]} />
      </>,
    },
    milestones: {
      title: '¿Qué necesitará el próximo paso?',
      body: <>
        <p>Crecimiento divide el camino a tu objetivo en hitos con Requerido, Producido, <Term kind="short">Faltan</Term> y botones +1.</p>
        <Shot name="growth">Hitos de crecimiento: cada carencia ofrece las islas que ya fabrican ese bien.</Shot>
      </>,
    },
    'ascension-gates': {
      title: 'Preparar un ascenso',
      body: <>
        <p>Ascender exige población mínima en el nivel previo: Eco/Tycoon 144 Obreros, 750 Empleados, 1200 Ingenieros; Tech 150 Auxiliares, 1200 Investigadores. Pulsa <strong>▲ Siguiente nivel</strong> en la isla al ascender en el juego.</p>
      </>,
    },
    'new-island': {
      title: 'Planificar una nueva isla',
      body: <>
        <p>Añade una isla y desactiva <strong>Colonizada</strong> para planificarla sin afectar totales ni comercio.</p>
      </>,
    },
    'production-overview': {
      title: '¿Cuánto exige el suministro completo?',
      body: <>
        <p>La pestaña <strong>Producción</strong> muestra todas las cadenas a suministro completo: edificios necesarios, Prod. %, costes y balance «total N <Term kind="short">faltan</Term> / <Term kind="spare">sobran</Term>».</p>
        <Callout kind="note">Producción es un informe de solo lectura calculado desde tus islas.</Callout>
        <Shot name="production">Pestaña Producción: cadenas por facción con necesarios, propios y balance total.</Shot>
      </>,
    },
    'import-savegame': {
      title: 'Importar guardados de Anno 2070 (.sww)',
      body: <>
        <p>Arrastra un archivo <code>.sww</code> a la página o abre <strong>Partidas → Importar guardado .sww…</strong>. Se lee localmente en tu navegador.</p>
        <Options items={[
          ['Qué se importa', 'Islas colonizadas (tierra y submarinas), nombres, fertilidades, yacimientos, casas, habitantes exactos, edificios (incl. ARRC 2.11), objetos de Arca/isla, efectos de ecobalance y puntos militares usados. Prod. % parte del 100% y conserva ajustes manuales.'],
          ['Reimportación y deshacer', 'Los guardados de la misma sesión actualizan la partida conservando objetivos, demandas ignoradas, bienes comprados e islas no colonizadas. Pulsa Deshacer sincronización para revertir.'],
          ['Vigilar carpeta (Chrome / Edge / Brave)', 'Elige una vez tu carpeta savegames para sincronizar automáticamente en guardado rápido (F5) o autoguardado.'],
        ]} />
        <p><strong>Dónde encontrar los archivos <code>.sww</code>:</strong></p>
        <Options items={[
          ['Windows (Ubisoft Connect / Steam)', <><code>Documents\ANNO 2070\Accounts\&lt;tu-id&gt;\savegames\</code></>],
          ['Linux (Steam Proton)', <><code>~/.local/share/Steam/steamapps/compatdata/48240/pfx/drive_c/users/steamuser/Documents/ANNO 2070/Accounts/&lt;tu-id&gt;/savegames/</code></>],
          ['Linux (Wine / Lutris)', <><code>&lt;wineprefix&gt;/drive_c/users/&lt;user&gt;/Documents/ANNO 2070/Accounts/&lt;tu-id&gt;/savegames/</code></>],
        ]} />
      </>,
    },
    'saving-and-games': {
      title: 'Guardar, partidas y copias',
      body: <>
        <Options items={[
          ['Autoguardado', 'cada cambio se guarda en este navegador.'],
          ['ARRC', 'Activación independiente por partida en Partidas.'],
          ['Partidas', 'Nueva partida, Guardar como…, Cargar, Descargar / Abrir (.json) o Exportar / Importar texto.'],
        ]} />
        <Callout kind="note">Tus partidas permanecen solo en el almacenamiento de este navegador. Exporta una copia para respaldo.</Callout>
      </>,
    },
    words: {
      title: 'Palabras usadas en la calculadora',
      body: <>
        <p>Cambia el idioma en la cabecera para comparar las etiquetas traducidas y los ejemplos interactivos.</p>
        <GlossaryTable entries={GLOSSARY} />
      </>,
    },
  },
  glossary: {
    ARRC: { meaning: 'Mod opcional Anno 2170 para Aguas Profundas. Se activa por partida en Partidas.' },
    needed: { meaning: 'Lo que usa una isla a suministro completo: necesidades de habitantes más insumos de edificios.' },
    made: { meaning: 'Lo que producen tus edificios propios según su Prod. %.' },
    short: { meaning: 'Lo que sigue sin cubrir tras importaciones.' },
    spare: { meaning: 'Lo que sobra una vez cubierto todo.' },
    import: { meaning: 'Lo que una isla recibe de islas con sobrante.' },
    export: { meaning: 'Sobrante que una isla envía a islas con carencia.' },
    bought: { meaning: 'Lo que entregan los comerciantes al activar Comprar: cubre lo que aún falta tras producción e importaciones.' },
    stockpile: { meaning: 'Materiales de construcción sin consumo continuo (módulos, herramientas, vidrio, hormigón, acero, carbono, armas).' },
    covered: { meaning: 'Porcentaje de la necesidad cubierta (incluye importaciones y compras en tarjetas de isla).' },
    overall: { meaning: 'Todas tus islas colonizadas juntas, frente a una sola isla.' },
    headroom: { meaning: 'Cuántos habitantes más soportan tus edificios actuales antes de agotarse un bien o desbloquearse una necesidad.' },
    starved: { meaning: 'Cadena cuyos edificios podrían producir más, pero les falta un insumo.' },
    'Prod %': { meaning: 'Productividad nominal de un edificio en una isla (100% por defecto, ajustada por objetos o ecobalance), no la utilización histórica.' },
  },
};

export default locale;
