// master.js
//
// Codice del "master".
// Questo file contiene il codice che si occupa delle meccaniche di gioco,
// a prescindere dalle questioni di visualizzazione e interazione.
// Questo codice viene eseguito sul solo client designato come "master".
//
// Regola di casa: ogni nome globale di questo file comincia con m_
// Gli articoli citati (R1, R2...) sono quelli del documento "Passi 1 e 2".
// I messaggi sono quelli di docs/protocollo.md.

"use strict" // serve ad aumentare la paranoia sintattica di javascript



//----------------------------------------------------------------------------------
// COSTANTI

// valori che dipendono dal numero di giocatori N (passo 1.1)
var m_TABELLA = {
    3: { P: 2, T: 3, V: 8 },
    4: { P: 3, T: 4, V: 10 },
    5: { P: 4, T: 5, V: 12 },
    6: { P: 5, T: 6, V: 14 }
};

// durate in secondi
var m_DURATE = {
    ruolo: 8,
    sceltaPrigioniero: 30,
    sceltaTorre: 45,     // Guardiano e Spie
    ordine: 10,
    oraAria_chat: 60,
    oraAria_voto: 20
};

var m_COLORI = ["rosso", "blu", "arancione", "giallo", "rosa"];
var m_AZIONI = ["obbedire", "passare", "ricostruire"];
var m_ORDINI = ["sorveglianza", "ispezione", "silenzio"];
var m_GLIFI = ["g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7"];
var m_ETICHETTE = ["sospetto", "leale", "informatore"];
var m_ROUND_TOTALI = 8;

// SOLO PER LE PROVE: "guardiano" o "leale" decide il ruolo del giocatore 0.
// null = sorteggio normale.
var m_ruolo_forzato = null;



//----------------------------------------------------------------------------------
// VARIABILI
// Le seguenti variabili costiuiscono il "modello " del gioco (passo 1.3)

var m_partita_pronta = false;

// Partita
var m_fase;              // "ruolo", "scelta", "risoluzione", "ordine", "aggiornamento",
                         // "oraAria_chat", "oraAria_voto", "oraAria_esito", "fine"
var m_round;             // 1-8
var m_scadenzaTimer;     // orario (ms) in cui finisce la fase, o null
var m_seed;              // seme casuale della partita
var m_casuale;           // generatore costruito dal seme
var m_config;            // { N, P, T, V }
var m_tessereScoperte;   // 0 - T
var m_anello;            // numeri dei prigionieri attivi, in ordine circolare
var m_vincitore;         // null, "leali" o "guardiano"

// Giocatori: m_giocatori[numero] = {id, nome, ruolo, colore, inventario, marchi,
//            lasciapassareRound, convertitoAlRound, smascheratoAlRound, votatoDa}
var m_giocatori = [];

// Guardiano
var m_vigilanza;
var m_ordiniDisponibili;
var m_ordineAttivo;      // null oppure {tipo, cella, valeNelRound}
var m_note;              // id -> {testo, etichetta}
var m_traduzioniGlifi;   // glifo -> testo

// Cifrario della Spia: lista di {glifo, tipo, valore}
var m_legendaGlifi;

// Round corrente (si azzerano a ogni round)
var m_scelte;            // id -> {azione, destinatario, frammenti, bigliettino}
var m_confermati;        // id -> true (chi ha già confermato nella fase in corso)
var m_osservate;         // lista di celle scelte dal Guardiano
var m_bersagliSpia;      // idSpia -> cella
var m_messaggiSpia;      // idSpia -> [glifoCella, glifoAzione]
var m_scoperti;          // lista di id
var m_ordineEmanato;     // null oppure {tipo, cella, valeNelRound}

// Linea aperta (si azzerano a ogni Linea aperta)
var m_silenzio;
var m_chat;              // lista di {da, testo, ora}
var m_voti;              // id -> id oppure null (= nessuno)
var m_accusato;          // id o null

// Storico, una voce per round. Forma di ogni voce (la usa anche la Rivelazione):
// {
//   round: 1,
//   scelte: { id: {azione, destinatario, frammenti: [{colore, contaminato}], bigliettino} },
//   osservate: [id], rapporti: [{cella, azione, destinatario, frammenti (SOLO colori), bigliettino, inventario}],
//   sorveglianza: id|null, ispezione: [{cella, quanti}]|null,
//   log: [id], falsoPositivo: id|null,        // falsoPositivo: MAI al Guardiano
//   memoria: {prima, dopo}, scoperti: [id], conversioni: [id],
//   ordine: {tipo, cella}|null, spie: { idSpia: cella }, messaggiSpia: { idSpia: [g, g] },
//   oraAria: null | {silenzio, chat: [{da, testo}], voti: [{da, contro}], accusato, esito}
// }
var m_storico = [];



//----------------------------------------------------------------------------------
// GESTORI DEGLI EVENTI
// Dicono a Batur cosa deve fare il master quando accadono determinati eventi

batur.onClientsReady(function () {
    // Codice che viene eseguito quando tutti i client sono pronti.
    // Deve inizializzare il modello del gioco.
    m_prepara_partita();
});

batur.onInitView(function () {
    // Codice che viene eseguito per inizializzare la vista di un giocatore,
    // all'inizio del gioco oppure al ripristino di una connessione perduta.
    // Qui dentro usare il metodo batur.sendInit, e *non* batur.sendChangeTo.
    if (!m_partita_pronta) return;
    var g = m_giocatori[batur.initPlayer];
    if (!g) return;

    // --- per tutti (R10) ---
    batur.sendInit("inizia_vista", {
        numero: g.id,
        ruolo: g.ruolo,
        colore: g.colore,
        prigionieri: m_elenco_prigionieri(),
        tessereTotali: m_config.T,
        roundTotali: m_ROUND_TOTALI,
        vigilanzaIniziale: g.ruolo === "guardiano" ? m_config.V : null
    });
    batur.sendInit("aggiorna_anello", m_anello.slice(), m_spie_smascherate());
    batur.sendInit("aggiorna_memoria", m_tessereScoperte, m_config.T);

    var voceOra = m_voce(m_round);
    var voceUltima = m_voce(m_round - 1);

    // --- solo per il proprio ruolo ---
    if (m_e_attivo(g)) {
        batur.sendInit("aggiorna_inventario", m_solo_colori(g.inventario));
        batur.sendInit("aggiorna_marchi", g.marchi);
        batur.sendInit("aggiorna_lasciapassare", g.lasciapassareRound === m_round);
        if (g.ruolo === "informatore") {
            var voceVista = voceOra || voceUltima;
            if (voceVista) batur.sendInit("celle_osservate", voceVista.round, voceVista.osservate.slice());
        }
    }
    else if (g.ruolo === "guardiano") {
        batur.sendInit("aggiorna_vigilanza", m_vigilanza);
        batur.sendInit("aggiorna_prigionieri", m_stato_prigionieri());
        batur.sendInit("aggiorna_ordini", m_ordiniDisponibili.slice());
        Object.keys(m_note).forEach(function (id) {
            batur.sendInit("aggiorna_nota", Number(id), m_note[id].testo, m_note[id].etichetta);
        });
        Object.keys(m_traduzioniGlifi).forEach(function (glifo) {
            batur.sendInit("aggiorna_traduzione", glifo, m_traduzioniGlifi[glifo]);
        });
        batur.sendInit("aggiorna_archivio", m_archivio_per_guardiano());
        if (voceUltima) {
            batur.sendInit("log_sensori", voceUltima.round, voceUltima.log.slice());
            Object.keys(voceUltima.messaggiSpia).forEach(function (spia) {
                var msg = voceUltima.messaggiSpia[spia];
                batur.sendInit("messaggio_spia", voceUltima.round, Number(spia), msg[0], msg[1]);
            });
        }
        if (voceOra) {
            voceOra.rapporti.forEach(function (r) { batur.sendInit("rapporto_sguardo", voceOra.round, r); });
            if (voceOra.ispezione) batur.sendInit("rapporto_ispezione", voceOra.round, voceOra.ispezione);
        }
    }
    else if (g.ruolo === "spia") {
        batur.sendInit("diventa_spia", m_legendaGlifi.slice(), g.votatoDa.slice());
        if (voceOra && voceOra.spie[g.id] !== undefined) {
            var bersaglio = voceOra.spie[g.id];
            batur.sendInit("esito_spionaggio", voceOra.round, bersaglio, voceOra.scelte[bersaglio].azione);
        }
    }

    // --- ordine in vigore, visibile a tutti ---
    var ordine = m_ordineEmanato || m_ordineAttivo;
    if (ordine) batur.sendInit("annuncia_ordine", ordine.tipo, ordine.cella);

    // --- Linea aperta o fine partita ---
    if (m_fase.indexOf("oraAria") === 0) {
        batur.sendInit("apri_ora_aria", m_round, m_silenzio, m_anello.slice());
        if (g.ruolo !== "spia") {
            m_chat.forEach(function (m) { batur.sendInit("messaggio_chat", m.da, m.testo); });
        }
        var voce = m_voce(m_round);
        if (m_fase === "oraAria_esito" && voce && voce.oraAria) {
            batur.sendInit("risultato_voto", voce.oraAria.voti, voce.oraAria.accusato, voce.oraAria.esito);
        }
    }
    if (m_fase === "fine") {
        batur.sendInit("rivelazione", m_vincitore, m_storico, m_statistiche());
    }

    // --- per ultimo la fase (protocollo, sezione D) ---
    batur.sendInit("cambia_fase", m_fase, m_round, m_secondi_per(g));
    // se aveva già confermato, la sua schermata torna bloccata
    if (m_confermati[g.id]) batur.sendInit("scelta_ricevuta");
});



//----------------------------------------------------------------------------------
// MESSAGGI DI CONTROLLO dai client
// Il master NON si fida: ricontrolla sempre ruolo, fase, tipo e validità
// degli argomenti, e rifiuta la seconda conferma.

batur.onControlReceived("conferma_azione", function (azione, destinatario, colori, bigliettino) {
    var g = m_mittente();
    if (!g) return;
    if (!m_e_attivo(g)) return m_rifiuta("Solo i prigionieri scelgono un'azione.");
    if (m_fase !== "scelta") return m_rifiuta("Non è il momento di scegliere.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già confermato.");
    if (m_AZIONI.indexOf(azione) === -1) return m_rifiuta("Azione sconosciuta.");
    if (!Array.isArray(colori) || colori.length > 50 ||
        !colori.every(function (c) { return m_COLORI.indexOf(c) !== -1; })) {
        return m_rifiuta("Frammenti non validi.");
    }
    if (typeof bigliettino !== "string" || bigliettino.length > 100) return m_rifiuta("Bigliettino non valido.");

    // i frammenti indicati devono esserci davvero (colori uguali: si usa il più vecchio)
    var frammenti = m_prendi_frammenti(g.inventario, colori);
    if (!frammenti) return m_rifiuta("Non hai quei frammenti.");

    if (azione === "obbedire") {
        if (destinatario !== null || colori.length || bigliettino !== "") return m_rifiuta("Obbedire non ha parametri.");
    }
    else if (azione === "passare") {
        if (m_vicini(g.id).indexOf(destinatario) === -1) return m_rifiuta("Puoi passare solo a un vicino.");
        if (colori.length < 1) return m_rifiuta("Scegli almeno un frammento.");
        if (conta_parole(bigliettino) > 5) return m_rifiuta("Il bigliettino ha più di 5 parole.");
    }
    else {
        if (destinatario !== null || bigliettino !== "") return m_rifiuta("Ricostruire non ha destinatario né bigliettino.");
        if (colori.length !== 3) return m_rifiuta("Servono esattamente 3 frammenti.");
        if (colori[0] === colori[1] && colori[1] === colori[2]) return m_rifiuta("Servono almeno 2 colori diversi.");
    }

    m_scelte[g.id] = {
        azione: azione,
        destinatario: destinatario,
        frammenti: frammenti,
        bigliettino: bigliettino.trim()
    };
    m_accetta(g);
});

batur.onControlReceived("conferma_osservazioni", function (celle) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "guardiano") return m_rifiuta("Solo il Guardiano osserva.");
    if (m_fase !== "scelta") return m_rifiuta("Non è il momento di osservare.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già confermato.");
    if (!Array.isArray(celle) || celle.length > 2) return m_rifiuta("Al massimo 2 celle.");
    if (celle.length > m_vigilanza) return m_rifiuta("Vigilanza insufficiente.");
    var valide = celle.every(function (c, i) { return m_anello.indexOf(c) !== -1 && celle.indexOf(c) === i; });
    if (!valide) return m_rifiuta("Cella non valida.");
    if (m_ordineAttivo && m_ordineAttivo.tipo === "sorveglianza" && m_ordineAttivo.valeNelRound === m_round &&
        celle.indexOf(m_ordineAttivo.cella) !== -1) {
        return m_rifiuta("Quella cella è già osservata gratis.");
    }
    m_osservate = celle.slice();
    m_accetta(g);
});

batur.onControlReceived("conferma_bersaglio", function (cella) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "spia") return m_rifiuta("Solo la Spia sceglie un bersaglio.");
    if (m_fase !== "scelta") return m_rifiuta("Non è il momento di spiare.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già confermato.");
    if (cella !== null && m_anello.indexOf(cella) === -1) return m_rifiuta("Cella non valida.");
    if (cella !== null) m_bersagliSpia[g.id] = cella;
    m_accetta(g);
});

batur.onControlReceived("emana_ordine", function (ordine, cella) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "guardiano") return m_rifiuta("Solo il Guardiano emana Ordini.");
    if (m_fase !== "ordine") return m_rifiuta("Gli Ordini si emanano solo nella Fase 3.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già confermato.");
    if (ordine === null) {
        if (cella !== null) return m_rifiuta("Nessun Ordine non ha una cella.");
    }
    else {
        if (m_ordiniDisponibili.indexOf(ordine) === -1) return m_rifiuta("Ordine non disponibile.");
        if (ordine === "silenzio" && m_round !== 3 && m_round !== 6) return m_rifiuta("Il Silenzio vale solo nei round 3 e 6.");
        if (ordine === "sorveglianza") {
            if (m_anello.indexOf(cella) === -1) return m_rifiuta("Scegli la cella da sorvegliare.");
        }
        else if (cella !== null) {
            return m_rifiuta("Questo Ordine non ha una cella.");
        }
        m_ordineEmanato = {
            tipo: ordine,
            cella: cella,
            valeNelRound: ordine === "silenzio" ? m_round : m_round + 1
        };
        m_ordiniDisponibili.splice(m_ordiniDisponibili.indexOf(ordine), 1);
        batur.sendChangeTo(g.id, "aggiorna_ordini", m_ordiniDisponibili.slice());
    }
    m_accetta(g);
});

batur.onControlReceived("invia_messaggio_spia", function (glifoCella, glifoAzione) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "spia") return m_rifiuta("Solo la Spia manda messaggi cifrati.");
    if (m_fase !== "ordine") return m_rifiuta("Il messaggio si manda nella Fase 3.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già confermato.");
    if (glifoCella !== null || glifoAzione !== null) {
        if (!m_glifo_del_tipo(glifoCella, "cella") || !m_glifo_del_tipo(glifoAzione, "azione")) {
            return m_rifiuta("Servono un glifo-cella e un glifo-azione.");
        }
        m_messaggiSpia[g.id] = [glifoCella, glifoAzione];
    }
    m_accetta(g);
});

batur.onControlReceived("scrivi_nota", function (giocatore, testo, etichetta) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "guardiano") return m_rifiuta("Solo il Guardiano scrive note.");
    if (!Number.isInteger(giocatore) || !m_giocatori[giocatore] || giocatore === g.id) return m_rifiuta("Giocatore non valido.");
    if (typeof testo !== "string" || testo.length > 40) return m_rifiuta("La nota ha al massimo 40 caratteri.");
    if (etichetta !== null && m_ETICHETTE.indexOf(etichetta) === -1) return m_rifiuta("Etichetta non valida.");
    m_note[giocatore] = { testo: testo, etichetta: etichetta };
    batur.sendChangeTo(g.id, "aggiorna_nota", giocatore, testo, etichetta);
});

batur.onControlReceived("scrivi_traduzione", function (glifo, testo) {
    var g = m_mittente();
    if (!g) return;
    if (g.ruolo !== "guardiano") return m_rifiuta("Solo il Guardiano traduce i glifi.");
    if (m_GLIFI.indexOf(glifo) === -1) return m_rifiuta("Glifo non valido.");
    if (typeof testo !== "string" || testo.length > 40) return m_rifiuta("La traduzione ha al massimo 40 caratteri.");
    m_traduzioniGlifi[glifo] = testo;
    batur.sendChangeTo(g.id, "aggiorna_traduzione", glifo, testo);
});

batur.onControlReceived("invia_chat", function (testo) {
    var g = m_mittente();
    if (!g) return;
    if (!m_e_attivo(g)) return m_rifiuta("Solo i prigionieri parlano durante la Linea aperta.");
    if (m_fase !== "oraAria_chat" || m_silenzio) return m_rifiuta("La chat è chiusa.");
    if (typeof testo !== "string" || testo.trim() === "" || testo.length > 200) {
        return m_rifiuta("Il messaggio deve avere da 1 a 200 caratteri.");
    }
    testo = testo.trim();
    m_chat.push({ da: g.id, testo: testo, ora: Date.now() });
    // partecipanti e Guardiano, mai le Spie
    m_invia_a(m_anello.concat(m_numero_guardiano()), "messaggio_chat", g.id, testo);
});

batur.onControlReceived("conferma_voto", function (contro) {
    var g = m_mittente();
    if (!g) return;
    if (!m_e_attivo(g)) return m_rifiuta("Solo i prigionieri votano.");
    if (m_fase !== "oraAria_voto") return m_rifiuta("Non è il momento di votare.");
    if (m_confermati[g.id]) return m_rifiuta("Hai già votato.");
    if (contro !== null && (contro === g.id || m_anello.indexOf(contro) === -1)) return m_rifiuta("Voto non valido.");
    m_voti[g.id] = contro;
    m_accetta(g);
});



//----------------------------------------------------------------------------------
// FUNZIONI
// Altre funzioni che vengono usate dal master per gestire il modello del gioco

// R2 - Preparazione della partita
function m_prepara_partita() {
    var N = batur.playerNames.length;
    m_partita_pronta = false;
    if (!m_TABELLA[N]) {
        console.error("Panopticon: servono da 3 a 6 giocatori, ce ne sono " + N + ". La partita non parte.");
        return;
    }

    m_seed = Math.floor(Math.random() * 1000000000);
    m_casuale = crea_casuale(m_seed);
    m_config = { N: N, P: m_TABELLA[N].P, T: m_TABELLA[N].T, V: m_TABELLA[N].V };

    // R2.1 - Guardiano a caso, gli altri sono Leali
    var guardiano = Math.floor(m_casuale() * N);
    if (m_ruolo_forzato === "guardiano") guardiano = 0;
    if (m_ruolo_forzato === "leale" && guardiano === 0) guardiano = 1 + Math.floor(m_casuale() * (N - 1));

    // R2.2 - colori diversi, anello in ordine casuale
    var colori = mescola(m_COLORI, m_casuale);
    m_giocatori = [];
    var prigionieri = [];
    for (var i = 0; i < N; i++) {
        var eGuardiano = (i === guardiano);
        var colore = eGuardiano ? null : colori[prigionieri.length];
        if (!eGuardiano) prigionieri.push(i);
        m_giocatori.push({
            id: i,
            nome: batur.playerNames[i],
            ruolo: eGuardiano ? "guardiano" : "leale",
            colore: colore,
            // R2.3 - 2 frammenti del proprio colore, puliti
            inventario: eGuardiano ? [] : [
                { colore: colore, contaminato: false },
                { colore: colore, contaminato: false }
            ],
            marchi: 0,
            lasciapassareRound: null,
            convertitoAlRound: null,
            smascheratoAlRound: null,
            votatoDa: []
        });
    }
    m_anello = mescola(prigionieri, m_casuale);

    // R2.4 e R2.5
    m_tessereScoperte = 0;
    m_vigilanza = m_config.V;
    m_ordiniDisponibili = m_ORDINI.slice();
    m_ordineAttivo = null;
    m_note = {};
    m_traduzioniGlifi = {};

    // R2.6 - legenda dei glifi: P celle + 3 azioni, permutati
    var glifi = mescola(m_GLIFI, m_casuale);
    var significati = prigionieri.map(function (id) { return { tipo: "cella", valore: id }; })
        .concat(m_AZIONI.map(function (a) { return { tipo: "azione", valore: a }; }));
    m_legendaGlifi = significati.map(function (s, k) {
        return { glifo: glifi[k], tipo: s.tipo, valore: s.valore };
    });

    // R2.7
    m_round = 1;
    m_fase = "scelta";
    m_scadenzaTimer = null;
    m_vincitore = null;
    m_storico = [];
    m_silenzio = false;
    m_chat = [];
    m_voti = {};
    m_accusato = null;
    m_azzera_round();

    m_partita_pronta = true;
    debug_log("Panopticon: partita pronta, " + N + " giocatori, seme " + m_seed);
    // R2.8: ruolo, colore e vicini arrivano a ciascuno tramite onInitView
}

// svuota le scelte del round (passo 1.3, "Round corrente")
function m_azzera_round() {
    m_scelte = {};
    m_confermati = {};
    m_osservate = [];
    m_bersagliSpia = {};
    m_messaggiSpia = {};
    m_scoperti = [];
    m_ordineEmanato = null;
}

// manda lo stesso messaggio a più giocatori, uno alla volta
// (sendChangeTo di batur-2.0.3 va in errore con le liste)
function m_invia_a(lista, tipo) {
    var argomenti = Array.prototype.slice.call(arguments, 2);
    lista.forEach(function (numero) {
        batur.sendChangeTo.apply(batur, [numero, tipo].concat(argomenti));
    });
}

// chi ha mandato il messaggio di controllo che si sta gestendo
function m_mittente() {
    if (!m_partita_pronta) return null;
    return m_giocatori[batur.controlPlayer] || null;
}

function m_rifiuta(motivo) {
    batur.sendChangeTo(batur.controlPlayer, "scelta_rifiutata", motivo);
}

function m_accetta(g) {
    m_confermati[g.id] = true;
    batur.sendChangeTo(g.id, "scelta_ricevuta");
}

// R1.2 - prigioniero attivo
function m_e_attivo(g) {
    return g.ruolo === "leale" || g.ruolo === "informatore";
}

// R1.3 - vicini nell'anello
function m_vicini(id) {
    var i = m_anello.indexOf(id);
    var n = m_anello.length;
    if (i === -1 || n < 2) return [];
    var prima = m_anello[(i + n - 1) % n];
    var dopo = m_anello[(i + 1) % n];
    return prima === dopo ? [prima] : [prima, dopo];
}

// sceglie dall'inventario i frammenti dei colori chiesti (il più vecchio per primo);
// restituisce null se non bastano. Non modifica l'inventario.
function m_prendi_frammenti(inventario, colori) {
    var rimasti = inventario.slice();
    var presi = [];
    for (var i = 0; i < colori.length; i++) {
        var k = rimasti.findIndex(function (f) { return f.colore === colori[i]; });
        if (k === -1) return null;
        presi.push(rimasti.splice(k, 1)[0]);
    }
    return presi;
}

// IMPORTANTE: ai client vanno solo i colori, mai il campo "contaminato"
function m_solo_colori(inventario) {
    return inventario.map(function (f) { return f.colore; });
}

function m_numero_guardiano() {
    return m_giocatori.findIndex(function (g) { return g.ruolo === "guardiano"; });
}

// elenco pubblico dei prigionieri, nell'ordine iniziale dell'anello, senza ruoli
function m_elenco_prigionieri() {
    var tutti = m_giocatori.filter(function (g) { return g.ruolo !== "guardiano"; });
    var ordinati = m_anello.slice();
    tutti.forEach(function (g) { if (ordinati.indexOf(g.id) === -1) ordinati.push(g.id); });
    return ordinati.map(function (id) {
        return { numero: id, nome: m_giocatori[id].nome, colore: m_giocatori[id].colore };
    });
}

function m_spie_smascherate() {
    return m_giocatori.filter(function (g) { return g.ruolo === "spia"; })
        .map(function (g) { return g.id; });
}

// solo per il Guardiano
function m_stato_prigionieri() {
    return m_giocatori.filter(function (g) { return g.ruolo !== "guardiano"; })
        .map(function (g) { return { numero: g.id, marchi: g.marchi, ruolo: g.ruolo }; });
}

function m_voce(round) {
    return m_storico.find(function (v) { return v.round === round; }) || null;
}

// lo storico senza ciò che il Guardiano non può sapere: falso positivo,
// "contaminato", scelte non osservate, bersagli delle spie
function m_archivio_per_guardiano() {
    return m_storico.map(function (v) {
        return {
            round: v.round,
            rapporti: v.rapporti,
            log: v.log.slice(),
            ordine: v.ordine,
            messaggiSpia: v.messaggiSpia,
            oraAria: v.oraAria
        };
    });
}

// secondi da mostrare a un giocatore nella fase in corso
function m_secondi_per(g) {
    if (m_scadenzaTimer !== null) return Math.max(0, Math.ceil((m_scadenzaTimer - Date.now()) / 1000));
    if (m_fase === "scelta") return m_e_attivo(g) ? m_DURATE.sceltaPrigioniero : m_DURATE.sceltaTorre;
    return m_DURATE[m_fase] === undefined ? null : m_DURATE[m_fase];
}

function m_glifo_del_tipo(glifo, tipo) {
    return m_legendaGlifi.some(function (v) { return v.glifo === glifo && v.tipo === tipo; });
}


//----------------------------------------------------------------------------------
// DA FARE nel passo 7A: lo svolgimento della partita

// DA FARE nel passo 7A - R5 (Fase 2): Sguardo, Ispezione, Spia, Scoperti, Log,
// Passaggi, Ricostruzioni, Obbedienze, Lasciapassare, Stanza 101, fine partita.
function m_risolvi_round() {
}

// DA FARE nel passo 7A - R3, R4, R6, R7, R8: passare da una fase all'altra.
function m_avvia_fase(fase) {
}

// DA FARE nel passo 7A - R4.4, R4.7, R6.3: cosa succede quando scade il tempo.
function m_scatto_timer() {
}

// DA FARE nel passo 7A - R8.3 ... R8.8: conteggio dei voti e conseguenze.
function m_chiudi_voto() {
}

// DA FARE nel passo 7A - R9: vincitore, rivelazione, punteggi e gameOver.
function m_fine_partita() {
}

// DA FARE nel passo 7A - R9: statistiche della Rivelazione.
// La forma è descritta in client.js, sopra c_disegna_rivelazione.
function m_statistiche() {
    return null;
}
