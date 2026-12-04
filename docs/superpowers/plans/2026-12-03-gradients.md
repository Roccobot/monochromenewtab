# Piano sfumature

**Obiettivo:** sfondi uniformi o sfumati, due modalità e angolo configurabile su tutti i browser.
**Specifica:** `docs/superpowers/specs/2026-12-03-gradients-design.md`.
**Esecuzione:** diretta, con test prima delle modifiche e revisione indipendente finale.

## Passaggi

- [x] Prove su migrazione da colori stringa, angoli validi e corrotti, fallback, primo disegno.
- [x] Nucleo in `colors.js`: normalizzazione, configurazioni predefinite, generazione dello sfondo.
- [x] Opzioni condivise: tipo, due colori, angolo e anteprima, mantenendo la selezione da schermo.
- [x] Aggiornare descrizione, versione e documentazione; generare entrambi i pacchetti.
- [x] Test JavaScript/Python, validazione Mozilla, verifica grafica e revisione indipendente.
- [x] Preparare ZIP per collaudo e aggiornamento GitHub; lo store resta a Rocco.

## Punti da controllare

I vecchi colori non diventano sfumature; scegliere tinta unita non cancella il secondo colore;
i campi nascosti non bloccano i valori della tinta unita; gli angoli e i colori invalidi non
entrano nel CSS; reset corretto per browser; nessun permesso nuovo e SVG originale invariato.

## Esiti e decisioni

- Test JavaScript: 16 superati. Test Python: 4 superati. Le prove delle sfumature sono state
  viste fallire prima dell'implementazione; verificato anche il rifiuto di un caricamento tardivo
  togliendo temporaneamente la protezione e osservando il fallimento.
- Revisione indipendente: corretta la sincronizzazione tra pagine delle opzioni, con prova
  su modifica esterna e caricamento iniziale tardivo. Corretto anche il salvataggio dell'angolo:
  digitare 360 non salva le cifre intermedie; anteprima su input, conferma a fine modifica.
- Test DOM reali in Chrome, con adattatori di prova per entrambe le API: salvataggio, ripristino
  dei controlli, passaggio tinta/sfumatura, riapertura, assenza di overflow a 375px e sfondi
  chiaro/scuro superati. Non è un collaudo dell'estensione caricata in Firefox o Vivaldi.
- Il primo avvio headless di Chrome è terminato con SIGABRT; l'avvio con esecuzione autorizzata
  fuori dalla sandbox è passato. Rocco ha segnalato gli avvisi macOS; nessun permesso di modifica
  delle app è stato concesso. La successiva prova grafica autorizzata da Rocco è passata.
- Ricerca sui temi: Firefox 161.0.1 installato ha il manifest predefinito con `theme: {}`;
  i token Nova interni usano 96 gradi, alpha 50%, stop 39.84% e 101.72%.
  Si mantengono i campioni indicati da Rocco come riferimenti modificabili, non valori universali.
- Il collaudo visivo nei browser personali e la pubblicazione sugli store restano a Rocco.
- Riscontri del 4 dicembre: distanziata la freccia delle dropdown con un inserto CSS a 12px;
  pulsanti a icona contagocce, con SVG originale, nome accessibile e suggerimento. Test DOM
  e verifica dell'anteprima completati, senza overflow a 375px.
- Lampeggio segnalato nella nuova scheda vuota. Diagnosi in corso: richiesti browser interessato
  e colore del lampo per distinguere il riempimento iniziale del browser dal disegno della pagina.
  Non viene dichiarato risolto; il collaudo del comportamento rimane aperto.
- Riscontro successivo: il lampeggio riguarda Vivaldi e Chrome. Firefox non è stato caricato
  dall'utente, bloccato dall'accesso ad AMO; chiarito che il caricamento temporaneo non richiede
  account. AMO presenta un nuovo QR code di configurazione pur con OTP già impostato secondo
  l'utente: chiesta verifica di email e stato 2FA nelle impostazioni Mozilla, senza modificarle.
- Versione `1.21`: altezze comuni con `box-sizing: border-box` e misura di 32px verificata su
  input, select e pulsanti nel browser. ZIP rigenerati e validatore Mozilla senza errori o avvisi.
- Nel profilo Vivaldi risulta già installata la `1.20`; il suo script applica la copia sincrona
  prima della lettura dello storage. Le prove sintetiche del primo frame sono inconcludenti:
  pagina vuota senza eventi PaintTiming e screenshot durante script sospeso non completato.
  Nessuna modifica all'ordine di caricamento viene applicata senza una verifica utile.
- Mancano il colore del lampo e l'esito della verifica dello stato 2FA Mozilla.
- Colore del lampo confermato da Rocco: bianco. Versione `1.22` di collaudo: metadato
  `color-scheme` anticipato rispetto allo script sincrono, proprietà CSS dichiarata anche su html.
  Motivo: il browser deve conoscere la compatibilità scura prima di attendere lo script.
  Riferimento: MDN, CSS color-scheme, sezione Declaring color scheme preferences.
  Test del codice e dei pacchetti verdi; effetto sul lampo ancora da confermare sui browser
  personali. Non viene dichiarata eliminata la fase prima del caricamento dell'estensione.
- Rocco ha avviato l'invio della `1.22` su AMO: validazione senza errori o avvisi dalla sua
  schermata. Codice, README e privacy vengono allineati su GitHub a quella versione.
- Verifica Android: `chrome_url_overrides.newtab` non supportato secondo i dati MDN.
  Selezionare solo Firefox desktop nella scheda AMO. L'icona è già nel pacchetto;
  screenshot reali consigliati a 1280x800, da preparare dopo il collaudo Firefox desktop.
