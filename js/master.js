// master.js
//
// Codice del "master".
// Questo file contiene il codice che si occupa delle meccaniche di gioco,
// a prescindere dalle questioni di visualizzazione e interazione.
// Questo codice viene eseguito sul solo client designato come "master".

"use strict" // serve ad aumentare la paranoia sintattica di javascript



//----------------------------------------------------------------------------------
// VARIABILI
// Le seguenti variabili costiuiscono il "modello " del gioco


// ... inserirle qui le istruzioni "var" ...



//----------------------------------------------------------------------------------
// GESTORI DEGLI EVENTI
// Dicono a Batur cosa deve fare il master quando accadono determinati eventi

batur.onClientsReady(function () {
    // Codice che viene eseguito quando tutti i client sono pronti.
    // Deve inizializzare il modello del gioco.

    // ... inserire qui ...
});

batur.onInitView(function () {
    // Codice che viene eseguito per inizializzare la vista di un giocatore,
    // all'inizio del gioco oppure al ripristino di una connessione perduta.
    // Qui dentro usare il metodo batur.sendInit, e *non* batur.sendChangeTo.

    // ... inserire qui ...
});


// Gestori del messaggi di controllo ricevuti dai client.
// Scrivere un'istruzione onControlReceived per ciascun tipo di messaggio
// previsto dal gioco. Il numero di argomenti dipende dal messaggio.

// Esempio di un gestore che riceve il messaggio di controllo "clicca_paperino" con 2 argomenti:
batur.onControlReceived("clicca_paperino", function(argomento1, argomento2) {
    // ... inserire qui il codice che gestisce questo tipo di messaggio ...
});


//----------------------------------------------------------------------------------
// FUNZIONI
// Altre funzioni che vengono usate dal master per gestire il modello del gioco

// ... inserirle qui ...
