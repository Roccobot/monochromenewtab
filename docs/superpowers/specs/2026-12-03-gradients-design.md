# Sfumature configurabili

## Richiesta e perimetro

Il 3 dicembre 2026 Rocco chiede sfumature in Firefox, poi estende la richiesta a Chrome
e Vivaldi e aggiunge la scelta dell'angolo. Per ogni modalità: tinta unita oppure sfumatura,
due colori esadecimali e angolo CSS da 0 a 359 gradi, anteprima nelle opzioni.
Le impostazioni già salvate restano valide e non cambiano aspetto.

## Approccio

Un solo modello e una sola UI per tutti i browser. I valori stringa precedenti si leggono
come tinte unite; i nuovi valori sono oggetti con tipo, colore iniziale, finale e angolo.
Nessuna migrazione distruttiva, nessuna dipendenza o permesso nuovo. Una sfumatura fissa solo
per Firefox è superata dalla richiesta esplicita di Rocco.

## Valori e descrizione

- Versione `1.20`, stessa fonte unica nel manifest.
- Colori Chromium predefiniti invariati: chiaro `#f6f6f6`, scuro `#0f0f0f`.
- Firefox: riferimenti campionati da Rocco, chiaro `#eae3f7` / `#f3e2de`, scuro
  `#2f2742` / `#432021`, inizialmente a 96 gradi, come l'angolo del CSS Nova installato.
  Sono valori campionati e non una copia esatta del CSS interno: Nova usa trasparenze e stop
  differenti. Gli utenti possono modificarli tutti. Le impostazioni salvate hanno priorità.
- Angoli CSS: 0 verso l'alto, 90 verso destra, 180 verso il basso, 270 verso sinistra.
- Descrizione comune: 'A blank new tab with your choice of solid colors or gradients for light and dark mode.'
- Anteprima per ciascuna modalità; niente sfumatura o contenuti aggiuntivi nella favicon.

## Verifiche e limiti

Test del codice reale per migrazione da stringhe, valori corrotti, angoli, cache sincrona,
salvataggio e reset. Test dei pacchetti Firefox e Chromium, validatore Mozilla e collaudo UI.
La sfumatura su una pagina intera non garantisce continuità perfetta con la barra del browser:
dimensioni, trasparenze e geometria sono diverse. L'adattamento automatico ai temi non fa parte
della modifica: Firefox espone parte dei dati dei temi, non il CSS interno completo di Nova;
Chromium non espone un'API pubblica equivalente.
