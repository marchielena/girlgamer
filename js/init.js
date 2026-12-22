// init.js
// Questo file contiene il codice che inizializza Batur.
// Deve essere caricato prima di master e client.

// crea l'oggetto batur
var batur = new BaturClient();

// livello di debugging: 31 = test, errori, avvisi, connessione e messaggi
// (senza i dettagli di temporizzazione, che riempiono la console).
batur.debugLevel(31);

// regola la temporizzazione del gioco.
// Panopticon non è un gioco d'azione: un "tick" tra 100 e 200 ms basta.
batur.tickDurationMin(100);
batur.tickDurationMax(200);
batur.skipEmptyChanges();

// MODALITÀ DI PROVA: client e master girano nella stessa pagina, senza server.
// PASSO 9 (pubblicazione): cancellare o commentare la riga qui sotto
// e togliere anche js/prova.js da index.html.
batur.testMode2();
