// client.js
//
// Componente "Client" del gioco.
// Questo file contiene il codice che si occupa della visualizzazione del gioco (Vista)
// e dell'interazione con il giocatore (Controller).
//
// Regola di casa: ogni nome globale di questo file comincia con c_
// Il client NON legge mai le variabili del master: sa solo ciò che riceve
// con i messaggi elencati in docs/protocollo.md.
//
// Sicurezza: i testi scritti dagli utenti (nomi, chat, bigliettini, note,
// traduzioni) si inseriscono sempre con .text() o .val(), mai come HTML.

"use strict" // serve ad aumentare la paranoia sintattica di javascript



//----------------------------------------------------------------------------------
// IMPOSTAZIONI INIZIALI

// S2-I: false = l'Informatore vede sempre la sua variante (documento passo 2);
// true = la vede solo mentre tiene premuto un pulsante (wireframe 50 e 51).
var c_MODALITA_RISERVATA = false;

var c_NOMI_AZIONI = { obbedire: "Obbedire", passare: "Passare", ricostruire: "Ricostruire" };
var c_NOMI_ORDINI = { sorveglianza: "Sorveglianza speciale", ispezione: "Ispezione generale", silenzio: "Silenzio" };
var c_NOMI_RUOLI = { guardiano: "Guardiano", leale: "Leale", informatore: "Informatore", spia: "Spia" };
var c_NOMI_ETICHETTE = { sospetto: "Sospetto", leale: "Leale?", informatore: "Informatore" };
var c_NOMI_FASI = {
    ruolo: "Assegnazione dei ruoli", scelta: "Fase 1, Scelta", risoluzione: "Fase 2, Risoluzione",
    ordine: "Fase 3, Ordine", aggiornamento: "Fase 4, Aggiornamento", oraAria_chat: "Ora d'aria",
    oraAria_voto: "Ora d'aria", oraAria_esito: "Ora d'aria", fine: "Rivelazione"
};
var c_COLORI = ["rosso", "blu", "verde", "giallo", "viola"];
var c_NUMERO_SCHEDA = { rosso: 1, blu: 2, verde: 3, giallo: 4, viola: 5 };

// posizione dei 5 monitor veri nell'immagine della Torre, in pixel dell'area di gioco
var c_MONITOR = [
    [152, 232, 322, 208], [507, 232, 298, 208], [840, 232, 309, 208],
    [319, 492, 338, 210], [699, 492, 338, 210]
];

// disegni dei glifi (SVG in un quadrato 40x40)
var c_GLIFI = {
    g0: '<path d="M20 5 34 20 20 35 6 20Z"/>',
    g1: '<circle cx="20" cy="20" r="14"/>',
    g2: '<path d="M8 8 32 32M32 8 8 32"/>',
    g3: '<path d="M20 6 35 33H5Z"/>',
    g4: '<path d="M8 8H32V32H8Z"/>',
    g5: '<path d="M20 3 24 16 37 20 24 24 20 37 16 24 3 20 16 16Z"/>',
    g6: '<path d="M5 14q7.5-8 15 0t15 0M5 27q7.5-8 15 0t15 0"/>',
    g7: '<path d="M7 7H33L7 33H33Z"/>'
};

var c_s;                  // lo "stato" del client: tutto ciò che ha ricevuto
var c_intervallo = null;  // conto alla rovescia
var c_coda_eventi = [];   // eventi O1 in attesa
var c_evento = null;      // evento O1 sullo schermo
var c_timeout_evento = null;
var c_timeout_banner = null;
var c_timeout_replay = null;
var c_timeout_titolo = null;

// stato vuoto, a ogni nuova partita o riconnessione
function c_stato_iniziale() {
    return {
        numero: null, ruolo: null, colore: null, prigionieri: [], tessereTotali: 0,
        roundTotali: 8, vigilanzaIniziale: 0, fase: null, round: 1,
        anello: [], spie: [], memoria: 0, memoriaPrima: 0, ordine: null,
        // prigioniero
        inventario: [], marchi: 0, lasciapassare: false, bigliettini: [], nonLetti: 0,
        azione: null, destinatario: null, selezione: {}, esitoTesto: "", occhi: null,
        // Guardiano
        vigilanza: 0, stato: {}, log: null, rapporti: null, ispezione: null, messaggi: [],
        ordiniDisponibili: [], note: {}, traduzioni: {}, archivio: [], roundAperto: null,
        celle: [], osservate: [], sceltaOrdine: null, cellaOrdine: null, visti: [],
        etichettaScelta: "", notaDi: null,
        // Spia
        legenda: [], votatoDa: [], bersaglio: null, spiato: null, esitoSpia: null,
        composto: { cella: null, azione: null },
        // Ora d'aria
        silenzio: false, partecipanti: [], chat: [], voto: undefined, risultato: null,
        // conferme
        inviato: false, confermato: false,
        // Rivelazione
        rivelazione: null, tappe: [], tappa: 0, inPlay: false
    };
}
c_s = c_stato_iniziale();



//----------------------------------------------------------------------------------
// GESTIONE DEGLI EVENTI DELL'INTERFACCIA UTENTE (CONTROLLER)

// --- Prigioniero ---
$("#azioni").on("click", "button", function () {
    if (!c_puo_scegliere()) return;
    c_s.azione = $(this).data("azione");
    c_s.selezione = {};
    c_s.destinatario = null;
    $("#biglietto").val("");
    c_disegna_cella();
});

$("#anello").on("click", "button.cellina", function () {
    if (!c_puo_scegliere() || c_s.azione !== "passare") return;
    c_s.destinatario = Number($(this).data("numero"));
    c_disegna_cella();
    $('#anello button[data-numero="' + c_s.destinatario + '"]').focus();
});

// un click su un colore aggiunge un frammento, "togli uno" lo leva
$("#inventario").on("click", "button", function () {
    if (!c_puo_scegliere()) return;
    var colore = $(this).data("colore");
    var togli = $(this).hasClass("togli");
    c_cambia_selezione(colore, togli ? -1 : 1);
    $("#inventario button" + (togli ? ".togli" : ".aggiungi") + '[data-colore="' + colore + '"]:enabled').focus();
});

$("#dettagli").on("click", ".spazi button", function () {
    if (c_puo_scegliere()) c_cambia_selezione($(this).data("colore"), -1);
});

$("#biglietto").on("input", function () { c_disegna_conferma_prigioniero(); });

$("#conferma-prigioniero").on("click", function () {
    if (!c_azione_valida()) return;
    var a = c_s.azione;
    c_invia_conferma("conferma_azione",
        a,
        a === "passare" ? c_s.destinatario : null,
        a === "obbedire" ? [] : c_lista_selezione(),
        a === "passare" ? $("#biglietto").val().trim() : "");
});

$("#bigliettini").on("click", function () {
    c_s.nonLetti = 0;
    c_disegna_bigliettini();
    $("#foglio-bigliettini").prop("hidden", false).find(".chiudi").focus();
});

$(".finestra .chiudi").on("click", function () { $(this).closest(".finestra").prop("hidden", true); });

$("#riservata")
    .on("pointerdown", function () { c_riservata(true); })
    .on("pointerup pointerleave pointercancel blur", function () { c_riservata(false); })
    .on("keydown", function (e) { if (e.key === " " || e.key === "Enter") c_riservata(true); })
    .on("keyup", function () { c_riservata(false); });

// --- Guardiano ---
$("#monitor").on("click", ".seleziona", function () {
    var numero = Number($(this).data("numero"));
    if (c_s.fase === "scelta" && !c_bloccato()) {
        var i = c_s.celle.indexOf(numero);
        if (i !== -1) c_s.celle.splice(i, 1);
        else if (c_s.celle.length < Math.min(2, c_s.vigilanza)) c_s.celle.push(numero);
    }
    else if (c_s.fase === "ordine" && !c_bloccato() && c_s.sceltaOrdine === "sorveglianza") {
        c_s.cellaOrdine = numero;
    }
    c_disegna_torre();
    $('#monitor .seleziona[data-numero="' + numero + '"]').focus();
});

$("#monitor").on("click", ".matita", function () { c_apri_nota(Number($(this).data("numero"))); });

$("#editor-nota").on("click", ".etichette button", function () {
    c_s.etichettaScelta = $(this).attr("data-etichetta");
    c_disegna_etichette();
}).on("submit", function (e) {
    e.preventDefault();
    batur.sendControl("scrivi_nota", c_s.notaDi, $("#nota-testo").val(), c_s.etichettaScelta || null);
    $(this).prop("hidden", true);
});

$("#schede").on("click", "button", function () {
    c_apri_scheda($(this).data("scheda"));
});

$("#contenuto-schede").on("click", ".round-archivio", function () {
    var r = Number($(this).data("round"));
    c_s.roundAperto = c_s.roundAperto === r ? null : r;
    c_disegna_archivio();
    $('.round-archivio[data-round="' + r + '"]').focus();
}).on("change", "input.traduzione", function () {
    batur.sendControl("scrivi_traduzione", $(this).data("glifo"), $(this).val());
});

$("#ordini").on("click", "button", function () {
    if (c_s.fase !== "ordine" || c_bloccato()) return;
    var ordine = $(this).data("ordine");
    c_s.sceltaOrdine = c_s.sceltaOrdine === ordine ? null : ordine;
    c_s.cellaOrdine = null;
    c_disegna_torre();
});

$("#conferma-guardiano").on("click", function () {
    if (c_s.fase === "scelta") {
        c_invia_conferma("conferma_osservazioni", c_s.celle.slice());
    }
    else if (c_s.fase === "ordine") {
        c_invia_conferma("emana_ordine", c_s.sceltaOrdine,
            c_s.sceltaOrdine === "sorveglianza" ? c_s.cellaOrdine : null);
    }
});

// --- Spia ---
$("#celle-spia").on("click", "button", function () {
    if (c_s.fase !== "scelta" || c_bloccato()) return;
    var numero = Number($(this).data("numero"));
    c_s.bersaglio = c_s.bersaglio === numero ? null : numero;
    c_disegna_spia();
    $('#celle-spia button[data-numero="' + numero + '"]').focus();
});

$("#compositore").on("click", ".tastiera button", function () {
    if (c_s.fase !== "ordine" || c_bloccato()) return;
    c_s.composto[$(this).data("tipo")] = $(this).data("glifo");
    c_disegna_spia();
}).on("click", ".slot", function () {
    if (c_s.fase !== "ordine" || c_bloccato()) return;
    c_s.composto[$(this).data("slot")] = null;
    c_disegna_spia();
});

$("#conferma-bersaglio").on("click", function () { c_invia_conferma("conferma_bersaglio", c_s.bersaglio); });
$("#invia-spia").on("click", function () { c_invia_conferma("invia_messaggio_spia", c_s.composto.cella, c_s.composto.azione); });
$("#salta-spia").on("click", function () { c_invia_conferma("invia_messaggio_spia", null, null); });

// --- Ora d'aria ---
$("#o2-chat form").on("submit", function (e) {
    e.preventDefault(); // anche il tasto Invio passa di qui
    var testo = $("#chat-testo").val().trim();
    if (testo === "") return;
    batur.sendControl("invia_chat", testo);
    $("#chat-testo").val("").focus();
});

$("#o2-voto").on("click", ".schede-voto button", function () {
    if (c_bloccato()) return;
    var v = $(this).attr("data-voto");
    c_s.voto = v === "" ? null : Number(v);
    c_disegna_oraaria();
    $('.schede-voto button[data-voto="' + v + '"]').focus();
});

$("#conferma-voto").on("click", function () {
    if (c_s.voto !== undefined) c_invia_conferma("conferma_voto", c_s.voto);
});

// --- Rivelazione (non manda messaggi) ---
$("#linea-tempo").on("click", "button", function () {
    c_ferma_replay();
    c_vai_a(Number($(this).data("tappa")));
});
$("#indietro").on("click", function () { c_ferma_replay(); c_vai_a(c_s.tappa - 1); });
$("#avanti").on("click", function () { c_ferma_replay(); c_vai_a(c_s.tappa + 1); });
$("#play").on("click", function () {
    if (c_s.inPlay) return c_ferma_replay();
    if (c_s.tappa >= c_s.tappe.length - 1) c_vai_a(0);
    c_s.inPlay = true;
    $("#play").text("Pausa");
    c_passo_replay();
});
$("#rivedi").on("click", function () { $("#finale").prop("hidden", true); c_vai_a(0); $("#play").focus(); });
$("#s5").on("click", ".esci", function () {
    c_ferma_replay();
    batur.closeClient();
});

// l'area di gioco segue la finestra
$(window).on("resize", c_scala);
c_scala();



//----------------------------------------------------------------------------------
// GESTORI DEI MESSAGGI DI CAMBIAMENTO DELLA VISTA ricevuti dal master.

// ---------- per tutti ----------

batur.onChangeReceived("inizia_vista", function (dati) {
    c_azzera_vista();
    c_s.numero = dati.numero;
    c_s.ruolo = dati.ruolo;
    c_s.colore = dati.colore;
    c_s.prigionieri = dati.prigionieri;
    c_s.tessereTotali = dati.tessereTotali;
    c_s.roundTotali = dati.roundTotali;
    c_s.vigilanzaIniziale = dati.vigilanzaIniziale;
    c_s.anello = dati.prigionieri.map(function (p) { return p.numero; });
    c_disegna_tutto();
});

batur.onChangeReceived("cambia_fase", function (fase, round, secondi) {
    var eraOraAria = c_s.fase !== null && c_s.fase.indexOf("oraAria") === 0;
    c_s.fase = fase;
    c_s.round = round;

    // a ogni nuova fase le selezioni si azzerano
    c_s.inviato = false;
    c_s.confermato = false;
    c_s.azione = null;
    c_s.destinatario = null;
    c_s.selezione = {};
    c_s.celle = [];
    c_s.sceltaOrdine = null;
    c_s.cellaOrdine = null;
    c_s.composto = { cella: null, azione: null };
    $("#biglietto").val("");
    $(".errore").prop("hidden", true);

    if (fase === "scelta") {
        // nuovo round
        c_s.memoriaPrima = c_s.memoria;
        c_s.esitoTesto = "";
        c_s.osservate = [];
        c_s.visti = [];
        c_s.rapporti = c_s.rapporti && c_s.rapporti.round === round ? c_s.rapporti : null;
        c_s.ispezione = c_s.ispezione && c_s.ispezione.round === round ? c_s.ispezione : null;
        c_s.bersaglio = null;
        c_s.spiato = null;
        c_s.esitoSpia = c_s.esitoSpia && c_s.esitoSpia.round === round ? c_s.esitoSpia : null;
        $("#editor-nota").prop("hidden", true);
    }
    if (eraOraAria && fase.indexOf("oraAria") !== 0) {
        c_s.risultato = null;
        c_s.chat = [];
    }
    if (fase === "oraAria_voto") c_s.voto = undefined;

    c_imposta_timer(secondi);
    if (fase === "ruolo") c_avvia_attesa_ruolo(secondi);
    c_disegna_tutto();
});

batur.onChangeReceived("aggiorna_timer", function (secondi) {
    c_imposta_timer(secondi);
});

batur.onChangeReceived("aggiorna_anello", function (anello, spie) {
    c_s.anello = anello;
    c_s.spie = spie;
    c_disegna_tutto();
});

batur.onChangeReceived("aggiorna_memoria", function (scoperte, totali) {
    c_s.memoria = scoperte;
    if (c_s.fase === null) c_s.memoriaPrima = scoperte; // valore di partenza
    c_s.tessereTotali = totali;
    c_disegna_memoria();
    if (c_evento && c_evento.ridisegna) c_evento.ridisegna();
});

batur.onChangeReceived("annuncia_ordine", function (ordine, cella) {
    c_s.ordine = { tipo: ordine, cella: cella };
    var testo = c_NOMI_ORDINI[ordine] + (cella !== null ? " sulla cella " + c_nome_colore(cella) : "");
    $(".banner-piccolo").text("Ordine: " + testo).prop("hidden", false);
    $("#banner-ordine").text((c_s.ruolo === "guardiano" ? "Hai emanato: " : "Ordine del Partito: ") + testo)
        .prop("hidden", false);
    clearTimeout(c_timeout_banner);
    c_timeout_banner = setTimeout(function () { $("#banner-ordine").prop("hidden", true); }, 4000);
});

batur.onChangeReceived("risultato_voto", function (voti, accusato, esito) {
    c_s.risultato = { voti: voti, accusato: accusato, esito: esito };
    c_disegna_oraaria();
});

batur.onChangeReceived("smascheramento", function (giocatore) {
    // se sono io, l'evento lo mostra "diventa_spia"
    if (giocatore === c_s.numero) return;
    c_accoda_evento({
        durata: 4000, intero: true,
        disegna: function (el) {
            var p = c_prigioniero(giocatore);
            el.append($("<h2>").append(c_pallino(p.colore), $("<span>").text(p.nome + " lavorava per il Partito.")),
                $("<p>").text(c_maiuscola(p.colore) + " ora è la Spia."));
        }
    });
});

batur.onChangeReceived("rivelazione", function (vincitore, storico, statistiche) {
    c_s.rivelazione = { vincitore: vincitore, storico: storico, statistiche: statistiche };
    c_s.fase = "fine";
    c_chiudi_eventi();
    c_imposta_timer(null);
    c_disegna_tutto();
    c_disegna_rivelazione();
});

// ---------- risposta a una conferma ----------

batur.onChangeReceived("scelta_ricevuta", function () {
    c_s.inviato = false;
    c_s.confermato = true;
    if (c_s.fase === "scelta" && c_s.ruolo === "guardiano") c_s.osservate = c_s.celle.slice();
    if (c_s.fase === "scelta" && c_s.ruolo === "spia") c_s.spiato = c_s.bersaglio;
    $(".errore").prop("hidden", true);
    c_disegna_tutto();
});

batur.onChangeReceived("scelta_rifiutata", function (motivo) {
    c_s.inviato = false;
    c_s.confermato = false;
    c_disegna_tutto();
    // il motivo compare nella schermata visibile
    var dove = $("#o2").prop("hidden") ? $(".schermata.attiva") : $("#o2");
    dove.find(".errore").text(motivo).prop("hidden", false);
});

// ---------- per i prigionieri ----------

batur.onChangeReceived("aggiorna_inventario", function (colori) {
    c_s.inventario = colori;
    c_s.selezione = {};
    c_disegna_cella();
});

batur.onChangeReceived("aggiorna_marchi", function (numero) {
    c_s.marchi = numero;
    c_disegna_cella();
});

batur.onChangeReceived("aggiorna_lasciapassare", function (vero) {
    c_s.lasciapassare = vero;
    c_disegna_cella();
});

batur.onChangeReceived("ricevi_bigliettino", function (round, mittente, testo) {
    c_s.bigliettini.push({ round: round, mittente: mittente, testo: testo });
    c_s.nonLetti++;
    c_disegna_bigliettini();
});

batur.onChangeReceived("esito_azione", function (azione, destinatario, quanti) {
    if (azione === "obbedire") c_s.esitoTesto = "+1 frammento " + c_s.colore;
    else if (azione === "passare") {
        c_s.esitoTesto = "Passaggio riuscito: " + quanti + (quanti === 1 ? " frammento a " : " frammenti a ") +
            c_nome_colore(destinatario);
    }
    else c_s.esitoTesto = "Ricostruzione eseguita";

    var passi = {
        obbedire: ["La routine imposta, sotto lo sguardo del manifesto", "Il gesto si ripete, identico", "Un frammento cade nella mano"],
        passare: ["I frammenti scelti scivolano nella fessura del muro", "Passano nella cella del vicino", "La fessura si richiude"],
        ricostruire: ["3 frammenti sul tavolo", "Si fondono in un ricordo", ""]
    }[azione];
    var colore = azione === "passare" ? c_prigioniero(destinatario).colore : c_s.colore;
    var evento = { durata: 4000, tipo: "azione" };
    var riquadro = null;
    evento.disegna = function (el) {
        riquadro = $("<div class='riquadro-o1'>").appendTo(el);
        evento.ridisegna();
    };
    evento.ridisegna = function () {
        if (!riquadro) return;
        var testo = c_s.esitoTesto;
        var terzo = passi[2];
        if (azione === "ricostruire") {
            testo = "Memoria " + c_s.memoria + " di " + c_s.tessereTotali;
            terzo = c_s.memoria < c_s.memoriaPrima ? "La tessera invece si spegne"
                : c_s.memoria > c_s.memoriaPrima ? "Una tessera della Memoria si accende" : "La Memoria non cambia";
        }
        var lista = $("<div class='passi'>");
        [passi[0], passi[1], terzo].forEach(function (t, i) {
            lista.append($("<div>").append($("<b>").text(i + 1), $("<span>").text(t)));
        });
        riquadro.empty().append($("<p class='etichetta'>").text("Animazione di " + c_NOMI_AZIONI[azione]),
            lista, $("<h2>").append(c_pallino(colore), $("<span>").text(testo)));
    };
    c_accoda_evento(evento);
    c_disegna_cella();
});

batur.onChangeReceived("sei_stato_visto", function (azione) {
    c_s.esitoTesto = "Sei stato visto.";
    // l'animazione dell'azione si interrompe
    c_coda_eventi = c_coda_eventi.filter(function (e) { return e.tipo !== "azione"; });
    if (c_evento && c_evento.tipo === "azione") c_evento_successivo();
    c_accoda_evento({
        durata: 3000, intero: true,
        disegna: function (el) {
            el.append($("<h2>").text("Sei stato visto."),
                $("<p>").text("Hai perso tutti i frammenti. +1 Marchio"),
                $("<p>").text("Azione interrotta: " + c_NOMI_AZIONI[azione]));
        }
    });
    c_disegna_cella();
});

batur.onChangeReceived("diventa_informatore", function () {
    c_s.ruolo = "informatore";
    c_accoda_evento({
        durata: 5000, intero: true,
        disegna: function (el) {
            el.append($("<h2>").text("Stanza 101"), $("<p>").text("Ora lavori per il Partito. Nessuno lo sa."));
        }
    });
    c_disegna_tutto();
});

batur.onChangeReceived("celle_osservate", function (round, celle) {
    c_s.occhi = { round: round, celle: celle };
    c_disegna_cella();
});

// ---------- per il Guardiano ----------

batur.onChangeReceived("aggiorna_vigilanza", function (punti) {
    c_s.vigilanza = punti;
    c_disegna_torre();
});

batur.onChangeReceived("aggiorna_prigionieri", function (lista) {
    lista.forEach(function (p) {
        var prima = c_s.stato[p.numero];
        c_s.stato[p.numero] = p;
        if (!prima) return; // prima volta: nessun evento
        var inOraAria = c_s.fase !== null && c_s.fase.indexOf("oraAria") === 0;
        if (p.marchi > prima.marchi && !inOraAria) c_s.visti.push(p.numero);
        if (prima.ruolo === "leale" && p.ruolo === "informatore") {
            c_accoda_evento({
                durata: 4000,
                disegna: function (el) {
                    var chi = c_prigioniero(p.numero);
                    $("<div class='riquadro-o1'>").append($("<p class='etichetta'>").text("Nuovo Informatore"),
                        $("<h2>").append(c_pallino(chi.colore), $("<span>").text(chi.nome + " ora è dalla tua parte")),
                        $("<p>").text(c_maiuscola(chi.colore) + " · Stanza 101, round " + c_s.round +
                            ". Da ora produce frammenti falsi.")).appendTo(el);
                }
            });
        }
    });
    c_disegna_torre();
});

batur.onChangeReceived("log_sensori", function (round, celle) {
    c_s.log = { round: round, celle: celle };
    c_disegna_torre();
});

batur.onChangeReceived("rapporto_sguardo", function (round, rapporto) {
    if (!c_s.rapporti || c_s.rapporti.round !== round) c_s.rapporti = { round: round, lista: [] };
    c_s.rapporti.lista.push(rapporto);
    c_disegna_torre();
});

batur.onChangeReceived("rapporto_ispezione", function (round, lista) {
    c_s.ispezione = { round: round, lista: lista };
    c_disegna_torre();
});

batur.onChangeReceived("messaggio_spia", function (round, spia, glifoCella, glifoAzione) {
    c_s.messaggi.push({ round: round, spia: spia, glifi: [glifoCella, glifoAzione] });
    c_disegna_torre();
});

batur.onChangeReceived("aggiorna_ordini", function (lista) {
    c_s.ordiniDisponibili = lista;
    c_disegna_torre();
});

batur.onChangeReceived("aggiorna_nota", function (giocatore, testo, etichetta) {
    c_s.note[giocatore] = { testo: testo, etichetta: etichetta };
    c_disegna_torre();
});

batur.onChangeReceived("aggiorna_traduzione", function (glifo, testo) {
    c_s.traduzioni[glifo] = testo;
    c_disegna_cifrario();
});

// Ogni voce dell'archivio del Guardiano è:
// {round, rapporti: [...], log: [numeri], ordine: {tipo, cella}|null,
//  messaggiSpia: {idSpia: [g, g]}, oraAria: null | {voti, accusato, esito}}
batur.onChangeReceived("aggiorna_archivio", function (voci) {
    c_s.archivio = voci;
    c_disegna_archivio();
});

// ---------- per la Spia ----------

batur.onChangeReceived("diventa_spia", function (legenda, votatoDa) {
    var appenaSmascherato = c_s.ruolo !== "spia";
    c_s.ruolo = "spia";
    c_s.legenda = legenda;
    c_s.votatoDa = votatoDa;
    if (appenaSmascherato) {
        c_accoda_evento({
            durata: 4000, intero: true,
            disegna: function (el) {
                el.append($("<h2>").append(c_pallino(c_s.colore), $("<span>").text("Sei stato smascherato.")),
                    $("<p>").text("Ora sei la Spia."),
                    $("<p>").text("Hanno votato contro di te: " +
                        votatoDa.map(function (n) { return c_prigioniero(n).nome; }).join(", ")));
            }
        });
    }
    c_disegna_tutto();
});

batur.onChangeReceived("esito_spionaggio", function (round, cella, azione) {
    c_s.esitoSpia = { round: round, cella: cella, azione: azione };
    c_s.spiato = cella;
    c_disegna_spia();
});

// ---------- Ora d'aria ----------

batur.onChangeReceived("apri_ora_aria", function (round, silenzio, partecipanti) {
    c_s.round = round;
    c_s.silenzio = silenzio;
    c_s.partecipanti = partecipanti;
    c_s.chat = [];
    c_s.voto = undefined;
    c_s.risultato = null;
    $("#o2-chat ul").empty();
    $("#chat-testo").val("");
    c_disegna_oraaria();
});

batur.onChangeReceived("messaggio_chat", function (autore, testo) {
    c_s.chat.push({ autore: autore, testo: testo });
    var p = c_prigioniero(autore);
    var lista = $("#o2-chat ul");
    lista.append($("<li>").append(
        $("<b class='autore'>").append(c_pallino(p.colore),
            $("<span>").text(p.nome + " (" + c_maiuscola(p.colore) + ")")),
        $("<span class='msg'>").text(testo)));
    lista.scrollTop(lista[0].scrollHeight);
});



//----------------------------------------------------------------------------------
// FUNZIONI: utilità

// rimpicciolisce l'area 1900x1000 per farla stare intera e centrata
function c_scala() {
    var s = Math.min(1, window.innerWidth / 1900, window.innerHeight / 1000);
    var x = Math.max(0, (window.innerWidth - 1900 * s) / 2);
    var y = Math.max(0, (window.innerHeight - 1000 * s) / 2);
    $("#gioco").css("transform", "translate(" + x + "px," + y + "px) scale(" + s + ")");
}

// riporta tutto a zero (nuova partita o riconnessione)
function c_azzera_vista() {
    c_chiudi_eventi();
    c_ferma_replay();
    clearTimeout(c_timeout_banner);
    clearTimeout(c_timeout_titolo);
    c_imposta_timer(null);
    c_s = c_stato_iniziale();
    $("#banner-ordine, .banner-piccolo, .errore, .finestra, #o2, #finale, #titolone").prop("hidden", true);
    $("#o2-chat ul, #replay, #linea-tempo").empty();
    $("#biglietto, #chat-testo").val("");
    $("#barra-attesa div").stop(true).css("width", 0);
    $("#testo-attesa").text("");
    c_luce_calda(false);
    c_apri_scheda("round");
}

function c_maiuscola(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ""; }

function c_prigioniero(numero) {
    return c_s.prigionieri.find(function (p) { return p.numero === numero; }) ||
        { numero: numero, nome: "Giocatore " + numero, colore: "" };
}

function c_nome_colore(numero) { return c_maiuscola(c_prigioniero(numero).colore); }

function c_pallino(colore) {
    return $("<i class='pallino' aria-hidden='true'>").addClass(c_COLORI.indexOf(colore) !== -1 ? "c-" + colore : "");
}

// pallino + "Rosso · Marta"
function c_nome_completo(numero) {
    var p = c_prigioniero(numero);
    return $("<span class='nome'>").append(c_pallino(p.colore),
        $("<span>").text(c_maiuscola(p.colore) + " · " + p.nome));
}

function c_glifo(codice) {
    return "<svg viewBox='0 0 40 40' aria-hidden='true'>" + (c_GLIFI[codice] || "") + "</svg>";
}

function c_riquadro_glifo(codice) {
    return $("<span class='glifo' role='img'>").attr("aria-label", "glifo " + codice).html(c_glifo(codice));
}

function c_bloccato() { return c_s.inviato || c_s.confermato; }

function c_invia_conferma() {
    c_s.inviato = true;
    $(".errore").prop("hidden", true);
    c_disegna_tutto();
    batur.sendControl.apply(batur, arguments);
}


//----------------------------------------------------------------------------------
// FUNZIONI: schermate, timer, eventi

// sceglie la schermata giusta e la ridisegna
function c_disegna_tutto() {
    var id = "s0";
    if (c_s.fase === "ruolo") id = "s1";
    else if (c_s.fase === "fine") id = "s5";
    else if (c_s.fase !== null) id = c_s.ruolo === "guardiano" ? "s3" : c_s.ruolo === "spia" ? "s4" : "s2";
    $(".schermata").removeClass("attiva");
    $("#" + id).addClass("attiva");

    if (c_s.fase !== null) {
        $(".testo-round").text("Round " + c_s.round + " di " + c_s.roundTotali + " — " + c_NOMI_FASI[c_s.fase]);
    }
    if (id === "s1") c_disegna_ruolo();
    if (id === "s2") c_disegna_cella();
    if (id === "s3") c_disegna_torre();
    if (id === "s4") c_disegna_spia();
    c_disegna_oraaria();
}

// conto alla rovescia: parte dai secondi ricevuti, il master lo corregge
function c_imposta_timer(secondi) {
    clearInterval(c_intervallo);
    var fine = secondi === null ? null : Date.now() + secondi * 1000;
    function mostra() {
        var t = fine === null ? null : Math.max(0, Math.ceil((fine - Date.now()) / 1000));
        $(".timer .tempo").text(t === null ? "--" : Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2));
        $(".timer").toggleClass("urgente", t !== null && t < 10 && t > 0).toggleClass("fermo", t === null || t === 0);
    }
    mostra();
    if (fine !== null) c_intervallo = setInterval(mostra, 250);
}

// O1: gli eventi si mostrano uno alla volta e si chiudono da soli
function c_accoda_evento(evento) {
    c_coda_eventi.push(evento);
    if (!c_evento) c_evento_successivo();
}

function c_evento_successivo() {
    clearTimeout(c_timeout_evento);
    c_evento = c_coda_eventi.shift() || null;
    var el = $("#o1").empty();
    el.prop("hidden", !c_evento);
    if (!c_evento) return;
    el.toggleClass("intero", !!c_evento.intero);
    c_evento.disegna(el);
    c_timeout_evento = setTimeout(c_evento_successivo, c_evento.durata);
}

function c_chiudi_eventi() {
    c_coda_eventi = [];
    c_evento_successivo();
}


//----------------------------------------------------------------------------------
// FUNZIONI: S1 ruolo

function c_avvia_attesa_ruolo(secondi) {
    var s = secondi === null ? 8 : secondi;
    $("#barra-attesa div").stop(true).css("width", 0).animate({ width: "100%" }, s * 1000, "linear");
    $("#testo-attesa").text("La partita inizia tra " + s + " s");
    $("#carta").removeClass("gira");
    void $("#carta")[0].offsetWidth; // fa ripartire l'animazione
    $("#carta").addClass("gira");
}

function c_disegna_ruolo() {
    var torre = c_s.ruolo === "guardiano";
    var foto = torre ? "img/scheda-guardiano.jpg" : "img/scheda-" + (c_NUMERO_SCHEDA[c_s.colore] || 1) + ".jpg";
    $("#carta-foto").attr({ src: foto, alt: torre ? "Tessera di servizio del Guardiano" : "Scheda segnaletica del prigioniero" });
    $("#carta-ruolo").text(torre ? "Guardiano" : "Prigioniero");
    var chi = $("#carta-chi").empty();
    if (!torre) chi.append(c_nome_completo(c_s.numero));
    $("#carta-obiettivo").text(torre
        ? "Impedisci che il ricordo venga ricostruito. Hai " + c_s.vigilanzaIniziale + " punti di Vigilanza."
        : "Ricostruisci il ricordo insieme agli altri. Non farti vedere.");
    var box = $("#carta-anello").empty();
    var vicini = c_vicini();
    c_posizioni_anello(c_s.anello, torre ? null : c_s.numero).forEach(function (pos) {
        var p = c_prigioniero(pos.numero);
        var nome = pos.numero === c_s.numero ? "Tu" : p.nome;
        var sotto = c_maiuscola(p.colore) + (vicini.indexOf(pos.numero) !== -1 ? " · vicino" : "");
        $("<div class='cellina'>").css({ left: (50 + pos.x * 33) + "%", top: (50 + pos.y * 37) + "%" })
            .toggleClass("io", pos.numero === c_s.numero)
            .toggleClass("vicino", vicini.indexOf(pos.numero) !== -1)
            .append(c_pallino(p.colore), c_due_righe(nome, sotto)).appendTo(box);
    });
}

// nome sopra, colore sotto (i nomi lunghi vengono troncati con i puntini)
function c_due_righe(nome, sotto) {
    return $("<span class='testi'>").attr("title", nome).append($("<span>").text(nome), $("<span>").text(sotto));
}

// posizioni su un cerchio (x e y tra -1 e 1), con "io" in basso
function c_posizioni_anello(anello, io) {
    var inizio = Math.max(0, anello.indexOf(io));
    return anello.map(function (numero, i) {
        var angolo = Math.PI / 2 + 2 * Math.PI * (i - inizio) / anello.length;
        return { numero: numero, x: Math.cos(angolo), y: Math.sin(angolo) };
    });
}


//----------------------------------------------------------------------------------
// FUNZIONI: S2 cella

function c_vicini() {
    var a = c_s.anello, i = a.indexOf(c_s.numero), n = a.length;
    if (i === -1 || n < 2) return [];
    var prima = a[(i + n - 1) % n], dopo = a[(i + 1) % n];
    return prima === dopo ? [prima] : [prima, dopo];
}

function c_puo_scegliere() { return c_s.fase === "scelta" && !c_bloccato(); }

function c_conta(colore) {
    return c_s.inventario.filter(function (c) { return c === colore; }).length;
}

// la selezione come lista di colori, per esempio ["rosso","rosso","blu"]
function c_lista_selezione() {
    var lista = [];
    c_COLORI.forEach(function (c) {
        for (var i = 0; i < (c_s.selezione[c] || 0); i++) lista.push(c);
    });
    return lista;
}

function c_cambia_selezione(colore, quanto) {
    if (c_s.azione !== "passare" && c_s.azione !== "ricostruire") return;
    var nuovo = (c_s.selezione[colore] || 0) + quanto;
    if (nuovo < 0 || nuovo > c_conta(colore)) return;
    if (quanto > 0 && c_s.azione === "ricostruire" && c_lista_selezione().length >= 3) return;
    c_s.selezione[colore] = nuovo;
    c_disegna_cella();
}

function c_si_puo_ricostruire() {
    var colori = c_COLORI.filter(function (c) { return c_conta(c) > 0; });
    return c_s.inventario.length >= 3 && colori.length >= 2;
}

function c_azione_valida() {
    if (!c_puo_scegliere()) return false;
    var lista = c_lista_selezione();
    if (c_s.azione === "obbedire") return true;
    if (c_s.azione === "passare") {
        return c_vicini().indexOf(c_s.destinatario) !== -1 && lista.length >= 1 &&
            conta_parole($("#biglietto").val()) <= 5;
    }
    if (c_s.azione === "ricostruire") {
        return lista.length === 3 && !(lista[0] === lista[1] && lista[1] === lista[2]);
    }
    return false;
}

function c_disegna_conferma_prigioniero() {
    var parole = conta_parole($("#biglietto").val());
    $("#conta-parole").text(parole + "/5 parole").toggleClass("troppe", parole > 5);
    $("#conferma-prigioniero").prop("disabled", !c_azione_valida())
        .text(c_s.confermato ? "Scelta inviata" : c_s.inviato ? "Invio…" : "Conferma");
}

function c_disegna_memoria() {
    var box = $("#memoria .tessere").empty();
    for (var i = 0; i < c_s.tessereTotali; i++) {
        var t = $("<span>").appendTo(box);
        if (i < c_s.memoria) t.addClass("scoperta").append($("<b>").text(i + 1));
    }
    $("#memoria .conto").text(c_s.memoria + " di " + c_s.tessereTotali);
}

function c_disegna_bigliettini() {
    var n = c_s.bigliettini.length;
    var b = $("#bigliettini").prop("hidden", n === 0).empty();
    b.append($("<span class='etichetta'>").text("Sotto la porta").css("color", "#2c4a3a"),
        $("<b>").text(n === 1 ? "1 messaggio" : n + " messaggi"),
        $("<span>").text(c_s.nonLetti ? c_s.nonLetti + " da leggere · apri" : "Click per rileggere"));
    var lista = $("#foglio-bigliettini ul").empty();
    c_s.bigliettini.slice().reverse().forEach(function (m) {
        var p = c_prigioniero(m.mittente);
        lista.append($("<li>").append(
            $("<div class='etichetta'>").text("Round " + m.round + " · da " + p.nome + " (" + c_maiuscola(p.colore) + ")"),
            $("<div>").text(m.testo || "(nessuna parola)")));
    });
}

function c_riservata(premuto) {
    if (!c_MODALITA_RISERVATA || c_s.ruolo !== "informatore") return;
    $("#riservata").text(premuto ? "Premuto" : "Tieni premuto");
    c_luce_calda(premuto);
    $("#anello .occhio").prop("hidden", !premuto);
}

// S2-I: immagine "in ordine", luce calda e occhio del manifesto girato
function c_luce_calda(si) {
    var file = si ? "img/cella-ordinata.jpg" : "img/cella.jpg";
    $("#s2").toggleClass("caldo", si);
    if ($("#img-cella").attr("src") !== file) $("#img-cella").attr("src", file);
}

function c_disegna_cella() {
    var informatore = c_s.ruolo === "informatore";
    var bloccato = c_bloccato();
    var scelta = c_s.fase === "scelta";
    var attivo = c_puo_scegliere();

    if (!c_MODALITA_RISERVATA || !informatore) c_luce_calda(informatore);
    $("#riservata").prop("hidden", !(informatore && c_MODALITA_RISERVATA));
    $("#s2").toggleClass("bloccato", c_s.confermato);
    $("#blocco").prop("hidden", !(c_s.confermato && scelta));
    $("#attesa-torre").prop("hidden", c_s.fase !== "ordine");

    // mini-anello
    var box = $("#anello .celle").empty();
    var vicini = c_vicini();
    $("<div>").text("Torre").addClass("cellina").css({ left: "50%", top: "120px", width: "74px" }).appendTo(box);
    c_posizioni_anello(c_s.anello, c_s.numero).forEach(function (pos) {
        var p = c_prigioniero(pos.numero);
        var vicino = vicini.indexOf(pos.numero) !== -1;
        var el = $(vicino ? "<button type='button'>" : "<div>").addClass("cellina")
            .css({ left: (50 + pos.x * 31) + "%", top: (120 + pos.y * 72) + "px" })
            .attr("data-numero", pos.numero);
        var nome = p.nome, sotto = c_maiuscola(p.colore);
        if (pos.numero === c_s.numero) {
            el.addClass("io");
            nome = "Tu";
        }
        else {
            if (vicino) {
                sotto += c_s.destinatario === pos.numero ? " · scelto" : " · vicino";
                el.addClass("vicino").prop("disabled", !(attivo && c_s.azione === "passare"))
                    .attr({ "aria-pressed": c_s.destinatario === pos.numero, title: c_s.destinatario === pos.numero ? "Destinatario" : "Vicino" });
            }
        }
        el.append(c_pallino(p.colore), c_due_righe(nome, sotto));
        if (informatore && c_s.occhi && c_s.occhi.celle.indexOf(pos.numero) !== -1) {
            $("<span class='occhio' role='img'>").attr({ "aria-label": "osservata nel round " + c_s.occhi.round, title: "Osservata nel round " + c_s.occhi.round })
                .text("◉").prop("hidden", c_MODALITA_RISERVATA).appendTo(el);
        }
        box.append(el);
    });

    // inventario, raggruppato per colore
    var inv = $("#inventario .lista").empty();
    var usaFrammenti = attivo && (c_s.azione === "passare" || c_s.azione === "ricostruire");
    c_COLORI.forEach(function (colore) {
        var quanti = c_conta(colore);
        if (!quanti) return;
        var sel = c_s.selezione[colore] || 0;
        var gruppo = $("<div class='gruppo'>").appendTo(inv);
        $("<button type='button' class='btn aggiungi'>").attr({ "data-colore": colore, "aria-pressed": sel > 0 })
            .prop("disabled", !usaFrammenti)
            .append($("<i class='quadrato'>").addClass("c-" + colore), $("<span>").text(c_maiuscola(colore) + " ×" + quanti),
                sel ? $("<small>").text("scelti: " + sel) : "")
            .appendTo(gruppo);
        if (sel && usaFrammenti) {
            $("<button type='button' class='btn togli'>").attr({ "data-colore": colore, "aria-label": "Togli un frammento " + colore })
                .text("− togli uno").appendTo(gruppo);
        }
    });
    if (!c_s.inventario.length) inv.append($("<p>").text("Nessun frammento."));

    // marchi e lasciapassare
    var marchi = $("#marchi").empty().append($("<span class='etichetta'>").text("Marchi"));
    for (var i = 0; i < 2; i++) marchi.append($("<i>").toggleClass("pieno", i < c_s.marchi));
    marchi.append($("<span>").text(c_s.marchi + " di 2"));
    $("#lasciapassare").prop("hidden", !c_s.lasciapassare);

    // azioni
    $("#azioni button").each(function () {
        var a = $(this).data("azione");
        var spento = !attivo || (a === "passare" && !c_s.inventario.length) || (a === "ricostruire" && !c_si_puo_ricostruire());
        $(this).prop("disabled", spento).attr("aria-pressed", c_s.azione === a);
    });

    // dettagli
    $("#dettagli-passare").prop("hidden", !(scelta && c_s.azione === "passare"));
    $("#dettagli-ricostruire").prop("hidden", !(scelta && c_s.azione === "ricostruire"));
    var vuoto = "Scegli un'azione per vedere i dettagli";
    if (!scelta) vuoto = c_s.esitoTesto || "In attesa del prossimo round";
    else if (c_s.azione === "obbedire") vuoto = "Obbedire: ricevi 1 frammento del tuo colore.";
    $("#dettagli-vuoto").text(vuoto).prop("hidden", scelta && (c_s.azione === "passare" || c_s.azione === "ricostruire"));
    $("#biglietto").prop("disabled", !attivo);

    var lista = c_lista_selezione();
    $("#scelta-destinatario").text("Destinatario: " + (c_s.destinatario === null
        ? "clicca un vicino nel mini-anello" : c_nome_colore(c_s.destinatario) + " · " + c_prigioniero(c_s.destinatario).nome));
    var riepilogo = c_COLORI.filter(function (c) { return c_s.selezione[c]; })
        .map(function (c) { return c_maiuscola(c) + " ×" + c_s.selezione[c]; }).join(", ");
    $("#scelta-frammenti").text("Frammenti: " + (riepilogo || "clicca nell'inventario"));

    var spazi = $("#dettagli-ricostruire .spazi").empty();
    for (var k = 0; k < 3; k++) {
        if (lista[k]) {
            $("<button type='button' class='btn'>").attr({ "data-colore": lista[k], "aria-label": "Togli " + lista[k] })
                .prop("disabled", !attivo)
                .append($("<i class='quadrato'>").addClass("c-" + lista[k]), $("<span>").text(c_maiuscola(lista[k])))
                .appendTo(spazi);
        }
        else spazi.append($("<span class='vuoto'>").text("+"));
    }
    var pronta = lista.length === 3 && !(lista[0] === lista[1] && lista[1] === lista[2]);
    $("#dettagli-ricostruire .avviso").text(pronta ? "Pronto per ricostruire." : "⚠ Servono 3 frammenti di almeno 2 colori");

    c_disegna_memoria();
    c_disegna_bigliettini();
    c_disegna_conferma_prigioniero();
    if (bloccato) $("#foglio-bigliettini").prop("hidden", true);
}


//----------------------------------------------------------------------------------
// FUNZIONI: S3 torre

function c_apri_scheda(nome) {
    $("#schede button").each(function () { $(this).attr("aria-pressed", $(this).data("scheda") === nome); });
    $("[data-contenuto]").each(function () { $(this).prop("hidden", $(this).attr("data-contenuto") !== nome); });
}

// cella gratis per la Sorveglianza speciale emanata nel round precedente
function c_cella_sorvegliata() {
    return c_s.ordine && c_s.ordine.tipo === "sorveglianza" ? c_s.ordine.cella : null;
}

function c_disegna_torre() {
    if (c_s.ruolo !== "guardiano") return;
    var scelta = c_s.fase === "scelta", ordine = c_s.fase === "ordine", bloccato = c_bloccato();

    // vigilanza: un punto per unità, quelli che si stanno spendendo lampeggiano
    var inUso = scelta ? c_s.celle.length : 0;
    var punti = $("#vigilanza .punti").empty();
    for (var i = 0; i < c_s.vigilanzaIniziale; i++) {
        punti.append($("<i>").toggleClass("pieno", i < c_s.vigilanza)
            .toggleClass("in-uso", i < c_s.vigilanza && i >= c_s.vigilanza - inUso));
    }
    $("#vigilanza .conto").text(c_s.vigilanza + " di " + c_s.vigilanzaIniziale +
        (inUso ? " (−" + inUso + " in uso)" : "") + " · max 2 per round");

    // i 5 monitor: uno per prigioniero
    var box = $("#monitor").empty();
    c_MONITOR.forEach(function (m, k) {
        var p = c_s.prigionieri[k];
        var el = $("<div class='monitor'>").css({ left: m[0], top: m[1], width: m[2], height: m[3] }).appendTo(box);
        var info = $("<div class='info'>");
        if (!p) {
            el.addClass("vuoto").append(info.append($("<span>").text("Cella vuota")));
            return;
        }
        var stato = c_s.stato[p.numero] || { marchi: 0, ruolo: "leale" };
        var nota = c_s.note[p.numero];
        var spia = c_s.spie.indexOf(p.numero) !== -1;
        var gratis = c_cella_sorvegliata() === p.numero && !ordine;
        var scelto = (scelta && c_s.celle.indexOf(p.numero) !== -1) || (ordine && c_s.cellaOrdine === p.numero);
        var selezionabile = !spia && !bloccato &&
            ((scelta && !gratis && (scelto || c_s.celle.length < Math.min(2, c_s.vigilanza))) ||
             (ordine && c_s.sceltaOrdine === "sorveglianza"));
        el.toggleClass("spia", spia).toggleClass("scelta", scelto);
        $("<button type='button' class='seleziona'>").attr({
            "data-numero": p.numero, "aria-pressed": scelto,
            "aria-label": "Cella " + p.colore + " di " + p.nome
        }).prop("disabled", !selezionabile).appendTo(el);

        info.append(c_nome_completo(p.numero));
        if (spia) info.append($("<span>").text("Spia: fuori dall'anello."), $("<span>").text("Manda messaggi cifrati."));
        else info.append($("<span>").text("Marchi " + stato.marchi + " di 2"));
        if (stato.ruolo === "informatore") info.append($("<span class='tag forte'>").text("INFORMATORE · solo tu lo vedi"));
        if (nota && nota.etichetta) info.append($("<span class='tag'>").text("Etichetta: " + c_NOMI_ETICHETTE[nota.etichetta]));
        if (nota && nota.testo) info.append($("<span class='tag'>").text("✎ " + nota.testo));
        var osservata = c_s.osservate.indexOf(p.numero) !== -1;
        if (gratis) info.append($("<span class='tag forte'>").text("SORVEGLIATA gratis"));
        else if (ordine && scelto) info.append($("<span class='tag forte'>").text("Bersaglio dell'Ordine"));
        else if (osservata) info.append($("<span class='tag forte'>").text("OSSERVATA"));
        else if (scelto) info.append($("<span class='tag forte'>").text("DA OSSERVARE"));
        el.append(info);

        if (!spia && c_s.log && c_s.log.round >= c_s.round - 1 && c_s.log.celle.indexOf(p.numero) !== -1) {
            el.append($("<span class='tag allarme'>").text("⚠ allarme"));
        }
        if (c_s.visti.indexOf(p.numero) !== -1) el.append($("<span class='timbro-visto'>").text("SCOPERTO"));
        $("<button type='button' class='btn matita'>").attr({ "data-numero": p.numero, "aria-label": "Nota su " + p.nome })
            .text("✎").appendTo(el);
    });

    c_disegna_round();
    c_disegna_archivio();
    c_disegna_cifrario();

    // ordini
    $("#ordini button").each(function () {
        var o = $(this).data("ordine");
        var usato = c_s.ordiniDisponibili.indexOf(o) === -1;
        var roundSbagliato = o === "silenzio" && c_s.round !== 3 && c_s.round !== 6;
        var testo = "Attiva solo in Fase 3";
        if (usato) testo = "Già usata";
        else if (roundSbagliato) testo = "Solo nei round 3 e 6";
        else if (c_s.sceltaOrdine === o) {
            testo = o !== "sorveglianza" ? "Scelta" : c_s.cellaOrdine === null
                ? "Ora clicca la cella" : "Bersaglio: " + c_nome_colore(c_s.cellaOrdine);
        }
        else if (ordine) testo = "Disponibile";
        $(this).prop("disabled", !ordine || bloccato || usato || roundSbagliato)
            .attr("aria-pressed", c_s.sceltaOrdine === o).find("small").text(testo);
    });

    // conferma
    var b = $("#conferma-guardiano");
    if (bloccato) b.text(c_s.confermato ? "Scelta inviata" : "Invio…").prop("disabled", true);
    else if (scelta) b.text("Conferma osservazioni" + (c_s.celle.length ? "" : " (nessuna)")).prop("disabled", false);
    else if (ordine) {
        b.text(c_s.sceltaOrdine ? "Conferma Ordine" : "Conferma: nessun Ordine")
            .prop("disabled", c_s.sceltaOrdine === "sorveglianza" && c_s.cellaOrdine === null);
    }
    else b.text("In attesa della prossima fase").prop("disabled", true);
}

function c_riga_rapporto(r) {
    var azione = c_NOMI_AZIONI[r.azione] + (r.destinatario !== null ? " → " + c_nome_colore(r.destinatario) : "");
    var inventario = Object.keys(r.inventario).filter(function (c) { return r.inventario[c]; })
        .map(function (c) { return c + " ×" + r.inventario[c]; }).join(", ");
    var frammenti = (r.frammenti || []).map(function (f) { return typeof f === "string" ? f : f.colore; }).join(", ");
    var el = $("<div class='rapporto'>").append($("<div>").append(c_nome_completo(r.cella)),
        $("<div>").text("Azione: " + azione));
    if (frammenti) el.append($("<div>").text("Frammenti usati: " + frammenti));
    el.append($("<div>").text("Inventario: " + (inventario || "vuoto")));
    if (r.azione === "passare") el.append($("<div>").text("Bigliettino: " + (r.bigliettino ? "“" + r.bigliettino + "”" : "nessuno")));
    return el;
}

function c_disegna_round() {
    var box = $("[data-contenuto=round]").empty();
    if (c_s.rapporti) {
        box.append($("<h3>").text("Rapporti delle celle osservate, round " + c_s.rapporti.round));
        c_s.rapporti.lista.forEach(function (r) {
            box.append(c_riga_rapporto(r).toggleClass("visto", c_s.visti.indexOf(r.cella) !== -1));
        });
    }
    if (c_s.ispezione) {
        box.append($("<h3>").text("Ispezione generale, round " + c_s.ispezione.round));
        c_s.ispezione.lista.forEach(function (v) {
            box.append($("<div>").append(c_nome_completo(v.cella), $("<span>").text(": " + v.quanti + " frammenti")));
        });
    }
    if (c_s.rapporti) return;

    var log = $("<div class='blocco-testo'>").appendTo(box);
    if (c_s.log) {
        log.append($("<h3>").text("Log dei sensori, round " + c_s.log.round));
        c_s.log.celle.forEach(function (n) { log.append($("<div>").append(c_nome_completo(n))); });
        log.append($("<p class='avviso'>").text(c_s.log.celle.length ? "Uno degli allarmi può essere falso." : "Nessun allarme."));
    }
    else log.append($("<h3>").text("Log dei sensori"), $("<p>").text("Arriva dal secondo round."));

    var messaggi = c_s.messaggi.filter(function (m) { return m.round >= c_s.round - 1; });
    messaggi.forEach(function (m) {
        box.append($("<h3>").text("Messaggio della Spia, round " + m.round),
            $("<div class='voce-glifo'>").append(c_riquadro_glifo(m.glifi[0]), c_riquadro_glifo(m.glifi[1]), c_nome_completo(m.spia)),
            $("<p class='avviso'>").text("Primo glifo: una cella. Secondo: un'azione."));
    });
}

function c_disegna_archivio() {
    var box = $("[data-contenuto=archivio]").empty().append($("<h3>").text("Archivio"));
    if (!c_s.archivio.length) box.append($("<p class='blocco-testo'>").text("Ancora nessun round concluso."));
    c_s.archivio.forEach(function (v) {
        var aperto = c_s.roundAperto === v.round;
        $("<button type='button' class='btn round-archivio'>").attr({ "data-round": v.round, "aria-expanded": aperto })
            .text((aperto ? "▾ " : "▸ ") + "Round " + v.round).appendTo(box);
        if (!aperto) return;
        var d = $("<div class='dettaglio-archivio'>").appendTo(box);
        d.append($("<div>").text("Osservate: " + (v.rapporti.map(function (r) {
            return c_nome_colore(r.cella) + " (" + c_NOMI_AZIONI[r.azione] + ")";
        }).join(", ") || "nessuna")));
        d.append($("<div>").text("Log: " + (v.log.map(c_nome_colore).join(", ") || "nessun allarme")));
        d.append($("<div>").text("Ordine: " + (v.ordine ? c_NOMI_ORDINI[v.ordine.tipo] : "nessuno") +
            " · Spia: " + (Object.keys(v.messaggiSpia).length ? "messaggio ricevuto" : "nessun messaggio")));
        if (v.oraAria) {
            d.append($("<div>").text("Ora d'aria: " + (v.oraAria.accusato === null
                ? "nessun accusato" : "accusato " + c_prigioniero(v.oraAria.accusato).nome)));
        }
    });
    box.append($("<h3>").text("Note sui prigionieri"));
    c_s.prigionieri.forEach(function (p) {
        var nota = c_s.note[p.numero];
        if (!nota || (!nota.testo && !nota.etichetta)) return;
        box.append($("<div>").append(c_nome_completo(p.numero), $("<span>").text(" " + nota.testo + " "),
            nota.etichetta ? $("<span class='tag'>").text(c_NOMI_ETICHETTE[nota.etichetta]) : ""));
    });
}

function c_disegna_cifrario() {
    var box = $("[data-contenuto=cifrario]");
    // l'elenco dei glifi ricevuti, ognuno col round in cui è comparso la prima volta
    var visti = {};
    c_s.messaggi.forEach(function (m) {
        m.glifi.forEach(function (g) { if (!visti[g]) visti[g] = m.round; });
    });
    var glifi = Object.keys(visti);
    var chiave = glifi.join(",");
    // si ricostruisce solo se compaiono glifi nuovi, per non interrompere chi scrive
    if (box.data("chiave") !== chiave || !box.children().length) {
        box.data("chiave", chiave).empty().append($("<h3>").text("Cifrario: glifi ricevuti"));
        if (!glifi.length) box.append($("<p>").text("Nessun messaggio della Spia."));
        glifi.forEach(function (g) {
            box.append($("<div class='voce-glifo'>").append(c_riquadro_glifo(g),
                $("<span class='quando'>").text("round " + visti[g]),
                $("<input type='text' class='traduzione' maxlength='40'>")
                    .attr({ "data-glifo": g, placeholder: "Scrivi la traduzione", "aria-label": "Traduzione del glifo " + g })));
        });
    }
    box.find("input.traduzione").each(function () {
        if (this !== document.activeElement) $(this).val(c_s.traduzioni[$(this).data("glifo")] || "");
    });
}

function c_apri_nota(numero) {
    var nota = c_s.note[numero] || { testo: "", etichetta: null };
    var p = c_prigioniero(numero);
    c_s.notaDi = numero;
    c_s.etichettaScelta = nota.etichetta || "";
    $("#editor-nota h2").text("Nota su " + p.nome + " (" + c_maiuscola(p.colore) + ")");
    $("#nota-testo").val(nota.testo);
    $("#editor-nota").prop("hidden", false);
    c_disegna_etichette();
    $("#nota-testo").focus();
}

function c_disegna_etichette() {
    $("#editor-nota .etichette button").each(function () {
        $(this).attr("aria-pressed", $(this).attr("data-etichetta") === c_s.etichettaScelta);
    });
}


//----------------------------------------------------------------------------------
// FUNZIONI: S4 spia

function c_disegna_spia() {
    if (c_s.ruolo !== "spia") return;
    var scelta = c_s.fase === "scelta", ordine = c_s.fase === "ordine", bloccato = c_bloccato();
    $("#spia-chi").empty().append(c_pallino(c_s.colore), $("<span>").text("Spia · " + c_maiuscola(c_s.colore) + " — fuori dall'anello"));
    $("#spia-tu").empty().append(c_pallino(c_s.colore), $("<span>").text("Tu · " + c_maiuscola(c_s.colore)));

    var box = $("#celle-spia").empty();
    c_posizioni_anello(c_s.anello, null).forEach(function (pos) {
        var el = $("<button type='button' class='btn cella-spia'>")
            .css({ left: 650 + pos.x * 420, top: 540 + pos.y * 320 })
            .attr({ "data-numero": pos.numero, "aria-pressed": (scelta && c_s.bersaglio === pos.numero) || c_s.spiato === pos.numero })
            .prop("disabled", !scelta || bloccato)
            .append(c_nome_completo(pos.numero));
        if (c_s.votatoDa.indexOf(pos.numero) !== -1) el.append($("<span class='tag'>").text("ha votato contro di te"));
        if (c_s.spiato === pos.numero) el.append($("<span class='tag forte'>").text("SPIATA"));
        else if (scelta && c_s.bersaglio === pos.numero) el.append($("<span class='tag forte'>").text("BERSAGLIO"));
        box.append(el);
    });

    // legenda
    var colonne = $("#legenda .colonne").empty();
    ["cella", "azione"].forEach(function (tipo) {
        var ul = $("<ul>");
        c_s.legenda.filter(function (v) { return v.tipo === tipo; }).forEach(function (v) {
            ul.append($("<li>").append(c_riquadro_glifo(v.glifo), $("<span>").text("= " +
                (tipo === "cella" ? c_nome_colore(v.valore) : c_NOMI_AZIONI[v.valore]))));
        });
        colonne.append($("<div>").append($("<b>").text(tipo === "cella" ? "Glifi-cella" : "Glifi-azione"), ul));
    });

    var esito = "Scegli una cella da spiare";
    if (c_s.esitoSpia) {
        esito = "Hai visto " + c_nome_colore(c_s.esitoSpia.cella) + " · " + c_prigioniero(c_s.esitoSpia.cella).nome +
            ": " + c_NOMI_AZIONI[c_s.esitoSpia.azione];
    }
    else if (c_s.spiato !== null) esito = "Bersaglio: " + c_nome_colore(c_s.spiato) + ". L'esito arriva nella Fase 2.";
    else if (!scelta) esito = "In questo round non hai spiato nessuno.";
    $("#esito-spia .testo").text(esito);

    // compositore
    $("#compositore .quando").text(ordine ? "— prima la cella, poi l'azione" : "— attivo in Fase 3");
    $("#compositore .slot").each(function () {
        var g = c_s.composto[$(this).data("slot")];
        $(this).html(g ? c_glifo(g) : "").toggleClass("pieno", !!g).prop("disabled", !ordine || bloccato || !g);
    });
    var tastiera = $("#compositore .tastiera").empty();
    c_s.legenda.forEach(function (v) {
        // prima si riempie la cella, poi l'azione
        var spento = !ordine || bloccato || (v.tipo === "azione" && !c_s.composto.cella);
        $("<button type='button' class='btn'>").html(c_glifo(v.glifo))
            .attr({ "data-glifo": v.glifo, "data-tipo": v.tipo,
                "aria-label": "glifo " + (v.tipo === "cella" ? "cella " + c_nome_colore(v.valore) : "azione " + v.valore) })
            .prop("disabled", spento).appendTo(tastiera);
    });
    var completo = c_s.composto.cella && c_s.composto.azione;
    $("#compositore .anteprima").text(completo ? "Il Guardiano vedrà solo i due glifi, senza traduzione." : "");

    $("#conferma-bersaglio").prop("hidden", ordine).prop("disabled", !scelta || bloccato)
        .text(c_s.confermato ? "Scelta inviata" : c_s.inviato ? "Invio…"
            : !scelta ? "In attesa della Fase 3"
            : c_s.bersaglio === null ? "Non spiare nessuno" : "Conferma bersaglio");
    $("#invia-spia").prop("hidden", !ordine).prop("disabled", bloccato || !completo)
        .text(c_s.confermato ? "Scelta inviata" : "Invia");
    $("#salta-spia").prop("hidden", !ordine).prop("disabled", bloccato);
}


//----------------------------------------------------------------------------------
// FUNZIONI: O2 Ora d'aria

function c_disegna_oraaria() {
    var aperta = c_s.fase !== null && c_s.fase.indexOf("oraAria") === 0;
    $("#o2").prop("hidden", !aperta);
    if (!aperta) return;

    var spia = c_s.ruolo === "spia", torre = c_s.ruolo === "guardiano";
    var risultato = c_s.risultato !== null;
    var voto = !risultato && c_s.fase === "oraAria_voto";
    var chat = !risultato && c_s.fase === "oraAria_chat";

    // cosa mostrare: attesa (Spia o Silenzio), chat, voto o risultato
    var attesa = null;
    if (!risultato && spia) attesa = ["Ora d'aria in corso", "La Spia non partecipa: niente chat e niente voto. Vedrai il risultato."];
    else if (chat && c_s.silenzio) attesa = ["Il Partito non concede parola.", "Ordine Silenzio: la chat salta, si passa subito al voto."];
    else if (voto && torre) voto = false, chat = true;

    $("#o2 .ascolta").prop("hidden", spia);
    $("#o2 .momento").text(risultato ? "Risultato" : voto ? (c_s.silenzio ? "Voto · il Partito non concede parola" : "Voto")
        : c_s.silenzio ? "Ordine Silenzio" : "Chat");
    $("#o2-attesa").prop("hidden", !attesa);
    if (attesa) {
        $("#o2-attesa .grande").text(attesa[0]);
        $("#o2-attesa .piccolo").text(attesa[1]);
    }
    $("#o2-chat").prop("hidden", !chat || !!attesa);
    $("#o2-voto").prop("hidden", !voto || !!attesa);
    $("#o2-risultato").prop("hidden", !risultato);
    $("#o2-chat form").prop("hidden", torre);
    $("#o2-chat .sola-lettura").prop("hidden", !torre);

    if (voto && !attesa) c_disegna_voto();
    if (risultato) c_disegna_risultato();
}

function c_disegna_voto() {
    var io = c_prigioniero(c_s.numero);
    $("#o2-voto .domanda").text("Chi lavora per il Partito? Vota un altro prigioniero o “Nessuno”. Tu sei " +
        io.nome + " (" + c_maiuscola(io.colore) + ").");
    var box = $("#o2-voto .schede-voto").empty();
    c_s.partecipanti.filter(function (n) { return n !== c_s.numero; }).concat([null]).forEach(function (n) {
        var scelto = c_s.voto === n;
        var p = n === null ? null : c_prigioniero(n);
        $("<button type='button' class='btn'>").attr({ "data-voto": n === null ? "" : n, "aria-pressed": scelto })
            .prop("disabled", c_bloccato())
            .append(p ? c_pallino(p.colore) : "",
                $("<span>").text(p ? p.nome + " (" + c_maiuscola(p.colore) + ")" : "Nessuno"),
                $("<small>").text(scelto ? "Il tuo voto" : p ? "" : "Non accusi nessuno"))
            .appendTo(box);
    });
    $("#conferma-voto").prop("disabled", c_s.voto === undefined || c_bloccato())
        .text(c_s.confermato ? "Voto inviato" : "Conferma voto");
}

function c_elenco_voti(ul, voti) {
    ul.empty();
    voti.forEach(function (v) {
        var da = c_prigioniero(v.da);
        var contro = v.contro === null ? null : c_prigioniero(v.contro);
        ul.append($("<li>").append(
            $("<span>").append(c_pallino(da.colore), $("<span>").text(da.nome + " (" + c_maiuscola(da.colore) + ")")),
            $("<span class='freccia'>").text("⟶"),
            $("<span>").append(c_pallino(contro ? contro.colore : ""),
                $("<b>").text(contro ? contro.nome + " (" + c_maiuscola(contro.colore) + ")" : "nessuno"))));
    });
}

function c_testo_verdetto(accusato, esito) {
    if (esito === "nessuno") return "Nessuno è stato accusato.";
    var nome = c_prigioniero(accusato).nome;
    if (esito === "innocente") return nome + " era leale. A " + nome + " non succede nulla.";
    return nome + " lavorava per il Partito. Diventa la Spia.";
}

function c_disegna_risultato() {
    var r = c_s.risultato;
    c_elenco_voti($("#o2-risultato ul"), r.voti);
    $("#o2-risultato .verdetto").text(c_testo_verdetto(r.accusato, r.esito));
    var mio = r.voti.find(function (v) { return v.da === c_s.numero; });
    var nota = "";
    if (c_s.ruolo === "guardiano" && r.esito === "informatore") nota = "Lo sapevi già: era dalla tua parte.";
    else if (c_s.ruolo === "leale" && mio && r.accusato !== null && mio.contro === r.accusato) {
        nota = r.esito === "informatore" ? "Solo per te: hai votato bene, Lasciapassare per il prossimo round."
            : "Solo per te: hai votato un innocente, +1 Marchio.";
    }
    $("#o2-risultato .per-te").text(nota).prop("hidden", !nota);
}


//----------------------------------------------------------------------------------
// FUNZIONI: S5 rivelazione
//
// Forma dei dati ricevuti con "rivelazione" (coerente con il passo 1.3):
//
// storico = [ {
//     round: 1,
//     scelte: { numero: {azione, destinatario, frammenti: [{colore, contaminato}], bigliettino} },
//     osservate: [numeri], sorveglianza: numero|null,
//     log: [numeri], falsoPositivo: numero|null,
//     memoria: {prima, dopo}, scoperti: [numeri], conversioni: [numeri],
//     ordine: {tipo, cella}|null, spie: { numeroSpia: cella },
//     oraAria: null | {silenzio, chat: [{da, testo}], voti: [{da, contro}], accusato, esito}
// } ]
//
// statistiche = {
//     giocatori: { numero: {nome, ruolo, convertitoAlRound, smascheratoAlRound} },  // tutti, Guardiano compreso
//     memoria, tessereTotali,
//     obbedienzeSenzaSguardo: { numero: quante },
//     roundTorreVuota, votiControInnocenti, contaminatiUsati,
//     noteGiuste, noteTotali, glifiTradotti, glifiTotali
// }

function c_disegna_rivelazione() {
    var r = c_s.rivelazione;
    if (!r.statistiche) return;
    var st = r.statistiche;
    var leali = r.vincitore === "leali";
    var vincitori = Object.keys(st.giocatori).filter(function (n) {
        var g = st.giocatori[n];
        return (g.ruolo === "leale") === leali;
    }).map(function (n) { return st.giocatori[n].ruolo === "guardiano" ? "Guardiano" : st.giocatori[n].nome; }).join(", ");
    var titolo = leali ? "Il ricordo è salvo." : "Vince il Partito.";
    var chi = (leali ? "Vincono i prigionieri leali: " : "") + vincitori;
    var mem = "Memoria: " + st.memoria + " di " + st.tessereTotali;

    $("#esito h1, #titolone h1").text(titolo);
    $("#esito .vincitori, #titolone .chi").text(chi);
    $("#esito .memoria-finale, #titolone .mem").text(mem);
    $("#titolone .foto").prop("hidden", !leali);
    $("#titolone").prop("hidden", false);
    clearTimeout(c_timeout_titolo);
    c_timeout_titolo = setTimeout(function () { $("#titolone").prop("hidden", true); }, 3000);

    // linea del tempo: i round e le Ore d'aria
    c_s.tappe = [];
    r.storico.forEach(function (v) {
        c_s.tappe.push({ tipo: "round", voce: v });
        if (v.oraAria) c_s.tappe.push({ tipo: "oraAria", voce: v });
    });
    var linea = $("#linea-tempo").empty();
    c_s.tappe.forEach(function (t, i) {
        var v = t.voce, nota = "";
        if (t.tipo === "oraAria") {
            nota = v.oraAria.accusato === null ? "nessuno" : st.giocatori[v.oraAria.accusato].nome + " accusato";
        }
        else if (v.conversioni.length) nota = v.conversioni.map(function (n) { return st.giocatori[n].nome; }).join(", ") + " 101";
        else if (i === c_s.tappe.length - 1) nota = "fine";
        $("<button type='button' class='btn'>").attr("data-tappa", i)
            .append($("<span>").text(t.tipo === "round" ? "R" + v.round : "OA " + v.round), $("<small>").text(nota))
            .appendTo(linea);
    });

    // statistiche
    var obbedienze = Object.keys(st.obbedienzeSenzaSguardo).map(function (n) {
        return st.giocatori[n].nome + " " + st.obbedienzeSenzaSguardo[n];
    }).join(" · ");
    var dl = $("#statistiche dl").empty();
    [["Obbedienze senza sguardo", obbedienze],
     ["Round con la Torre vuota", st.roundTorreVuota + " su " + r.storico.length],
     ["Voti contro innocenti", st.votiControInnocenti],
     ["Frammenti contaminati usati", st.contaminatiUsati],
     ["Note del Guardiano giuste", st.noteGiuste + " su " + st.noteTotali],
     ["Cifrario tradotto", st.glifiTradotti + " glifi su " + st.glifiTotali]
    ].forEach(function (v) {
        dl.append($("<div>").append($("<dt>").text(v[0]), $("<dd>").text(v[1])));
    });
    c_vai_a(0);
}

function c_vai_a(i) {
    if (!c_s.tappe.length) return;
    c_s.tappa = Math.max(0, Math.min(c_s.tappe.length - 1, i));
    var t = c_s.tappe[c_s.tappa], v = t.voce, st = c_s.rivelazione.statistiche;
    $("#linea-tempo button").each(function (k) { $(this).attr("aria-pressed", k === c_s.tappa); });
    $("#controlli .dove").text(t.tipo === "round" ? "Round " + v.round + " di " + c_s.roundTotali
        : "Ora d'aria dopo il round " + v.round);
    var box = $("#replay").empty();

    if (t.tipo === "oraAria") {
        var ul = $("<ul class='voti'>").appendTo(box);
        c_elenco_voti(ul, v.oraAria.voti);
        $("<p class='verdetto'>").text(c_testo_verdetto(v.oraAria.accusato, v.oraAria.esito)).appendTo(box);
        return;
    }

    // la scena: anello con i ruoli veri, sguardo della Torre, azioni reali
    var linee = "";
    var celle = $("<div>");
    c_posizioni_anello(c_s.prigionieri.map(function (p) { return p.numero; }), null).forEach(function (pos) {
        var n = pos.numero, g = st.giocatori[n], s = v.scelte[n];
        var x = 650 + pos.x * 470, y = 340 + pos.y * 235;
        var spia = g.smascheratoAlRound !== null && v.round > g.smascheratoAlRound;
        var informatore = g.convertitoAlRound !== null && v.round > g.convertitoAlRound;
        var vista = v.osservate.indexOf(n) !== -1 || v.sorveglianza === n;
        if (vista) linee += "<line x1='650' y1='340' x2='" + x + "' y2='" + y + "'/>";
        var el = $("<div class='cella-replay'>").css({ left: x, top: y })
            .toggleClass("osservata", vista).toggleClass("spia", spia)
            .append($("<div>").append(c_nome_completo(n)),
                $("<div>").text(spia ? "Spia" : informatore ? "Informatore" : "Leale"));
        if (spia) {
            var bersaglio = v.spie[n];
            el.append($("<div>").text(bersaglio === undefined ? "Non ha spiato" : "Ha spiato " + c_nome_colore(bersaglio)));
        }
        else if (s) {
            el.append($("<div>").text("Azione: " + c_NOMI_AZIONI[s.azione] +
                (s.destinatario !== null ? " → " + c_nome_colore(s.destinatario) : "")));
        }
        var tag = function (testo, classe) { el.append($("<span class='tag'>").addClass(classe || "").text(testo)); };
        if (v.sorveglianza === n) tag("SORVEGLIANZA SPECIALE", "forte");
        if (v.osservate.indexOf(n) !== -1) tag("OSSERVATA", "forte");
        if (v.scoperti.indexOf(n) !== -1) tag("SCOPERTO", "forte");
        if (v.log.indexOf(n) !== -1) tag(v.falsoPositivo === n ? "allarme FALSO" : "allarme", "allarme");
        if (v.conversioni.indexOf(n) !== -1) tag("Stanza 101", "forte");
        if (s && s.frammenti.some(function (f) { return f.contaminato; })) tag("frammenti falsi", "allarme");
        celle.append(el);
    });
    box.append("<svg width='1300' height='680' aria-hidden='true'>" + linee + "</svg>",
        $("<div class='torre'>").text("Torre"), celle);
    var mem = $("<div class='memoria-replay scheda'>").append($("<p class='etichetta'>").text("Memoria a fine round"));
    var tessere = $("<div class='tessere'>").appendTo(mem);
    for (var k = 0; k < st.tessereTotali; k++) tessere.append($("<span>").toggleClass("scoperta", k < v.memoria.dopo));
    mem.append($("<p>").text(v.memoria.dopo + " di " + st.tessereTotali));
    box.append(mem);
}

function c_passo_replay() {
    clearTimeout(c_timeout_replay);
    c_timeout_replay = setTimeout(function () {
        if (c_s.tappa >= c_s.tappe.length - 1) {
            c_ferma_replay();
            $("#finale").prop("hidden", false);
            $("#rivedi").focus();
            return;
        }
        c_vai_a(c_s.tappa + 1);
        c_passo_replay();
    }, 2500);
}

function c_ferma_replay() {
    clearTimeout(c_timeout_replay);
    if (c_s) c_s.inPlay = false;
    $("#play").text("Play");
}
