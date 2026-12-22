// init.js
// Questo file contiene il codice che inizializza Batur.
// Deve essere caricato prima di master e client.

// crea l'oggetto batur
var batur = new BaturClient();

// aumenta il livello di debugging (utile in fase di sviluppo)
batur.debugLevel(255);

// regola la temporizzazione del gioco.
// a seconda del tipo di gioco, personalizzare le tre variabili seguenti.
// vedere la documentazione di batur.js e la FAQ per spiegazioni.
batur.tickDurationMin(100);
batur.tickDurationMax(200);
batur.skipEmptyChanges();

