// utilities.js
//
// in questo file inserire funzioni di utilità generale che
// non sono particolarmente legate al gioco.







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
