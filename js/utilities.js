// utilities.js
//
// in questo file inserire funzioni di utilità generale che
// non sono particolarmente legate al gioco.


//////////////////////////////////////////////////////////////
// NUMERI CASUALI CON "SEME"
// Con lo stesso seme si ottiene sempre la stessa sequenza: così una partita
// (ordine dell'anello, glifi, falsi positivi) si può rifare identica.

// restituisce una funzione che, a ogni chiamata, dà un numero tra 0 e 1
function crea_casuale(seme) {
    var stato = seme >>> 0;
    return function () {
        stato = (stato + 0x6D2B79F5) >>> 0;
        var t = stato;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// restituisce una copia mescolata della lista (algoritmo di Fisher-Yates)
function mescola(lista, casuale) {
    var copia = lista.slice();
    for (var i = copia.length - 1; i > 0; i--) {
        var j = Math.floor(casuale() * (i + 1));
        var temp = copia[i];
        copia[i] = copia[j];
        copia[j] = temp;
    }
    return copia;
}

// quante parole ci sono in un testo
function conta_parole(testo) {
    var pulito = String(testo).trim();
    return pulito === "" ? 0 : pulito.split(/\s+/).length;
}


/////////////////////////////////////////////////////////////
// DEBUGGING

// se si devono stampare messaggi diagnostici, usare questa funzione
// debug_log() anziché console.log(). In questo modo è possibile
// "spegnerli" tutti insieme a lavoro finito, impostando debug = false.
debug = true;

function debug_log(message) {
    if (debug) {
        console.log(message);
    }
}
