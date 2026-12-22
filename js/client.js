// client.js
//
// Componente "Client" del gioco.
// Questo file contiene il codice che si occupa della visualizzazione del gioco (Vista)
// e dell'interazione con il giocatore (Controller).

"use strict" // serve ad aumentare la paranoia sintattica di javascript



//----------------------------------------------------------------------------------
// IMPOSTAZIONI INIZIALI

// ... se il client necessita di variabili sue, dichiararle qui ...



//----------------------------------------------------------------------------------
// GESTIONE DEGLI EVENTI DELL'INTERFACCIA UTENTE (CONTROLLER)
// Dichiarare qui i gestori degli eventi dell'interfaccia utente.
// Lavorando con jQuery saranno le istruzioni "on".

// Esempio di gestore di click su un div:
$("div.ilmioelemento").on("click", function() {
    // ... cosa deve succedere quando viene cliccato questo elemento ...
});



//----------------------------------------------------------------------------------
// GESTORI DEI MESSAGGI DI CAMBIAMENTO DELLA VISTA ricevuti dal master.
// Scrivere un'istruzione onChangeReceived per ciascun tipo di messaggio
// previsto dal gioco. Il numero di argomenti dipende dal messaggio.

// Esempio di un gestore che riceve il messaggio di cambiamento "disegna_topolino" con 1 argomento:
batur.onChangeReceived("disegna_topolino", function(argomento1) {
    // ... inserire qui il codice che gestisce questo tipo di messaggio ...
});





//----------------------------------------------------------------------------------
// FUNZIONI
// Eventuali altre funzioni utilizzate dal client

// ... inserirle qui ...
