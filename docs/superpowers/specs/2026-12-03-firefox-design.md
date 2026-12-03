# Versione Firefox

## Perimetro approvato

Rocco ha approvato la versione Firefox il 3 dicembre 2026: stessi colori e favicon,
codice condiviso, pacchetto dedicato, istruzioni pertinenti al browser, nessuna raccolta dati.
Il collaudo nel browser precede la pubblicazione, che resta a Rocco.

## Approccio

Un solo sorgente in `extension/`, con manifest Firefox derivato durante il confezionamento.
Una copia separata del codice raddoppierebbe la manutenzione; un manifest unico includerebbe
campi specifici di entrambi i browser. La derivazione tiene separati solo i metadati necessari.

## Vincoli e decisioni di implementazione

- Versione condivisa `1.10`, fonte unica `version_name`.
- Firefox desktop 142 o successivo, identificativo `@monochromenewtab.roccobot`.
- Manifest V3, `background.scripts`, solo permesso `storage`, dati richiesti `none`.
- Nessuna modifica allo SVG originale, ai colori predefiniti o al disegno della nuova scheda.
- API `browser` quando disponibile, altrimenti `chrome`; nessuna dipendenza nel prodotto.
- Opzioni con istruzioni pertinenti al pacchetto; selettore colore e campo esadecimale sempre.
- ZIP distinto per Firefox; il comando esistente continua a produrre il pacchetto Chromium.
- Firma e caricamento su AMO fuori da questo lavoro.

## Verifiche

Test dello ZIP e del manifest, test del codice JavaScript reale per entrambi i namespace,
validazione Mozilla con `web-ext lint`. Il collaudo grafico Firefox resta a Rocco:
Firefox non risulta installato su questo Mac.

La minima `142.0` evita l'avviso del validatore Mozilla sul consenso dati nelle versioni
precedenti. Il pacchetto resta per desktop: non dichiara supporto Android.
