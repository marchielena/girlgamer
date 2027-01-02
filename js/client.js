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
    ruolo: "Assegnazione dei ruoli", comunicato: "Comunicato", scelta: "Fase 1, Scelta", risoluzione: "Fase 2, Risoluzione",
    ordine: "Fase 3, Ordine", aggiornamento: "Fase 4, Aggiornamento", oraAria_chat: "Linea aperta",
    oraAria_voto: "Linea aperta", oraAria_esito: "Linea aperta", fine: "Rivelazione"
};
var c_COLORI = ["rosso", "blu", "arancione", "giallo", "rosa"];
var c_NUMERO_SCHEDA = { rosso: 1, blu: 2, arancione: 3, giallo: 4, rosa: 5 };

// le scene animate a fine scelta durano tutte uguali (millisecondi)
var c_DURATA_SCENA = 5000;

// pannelli mostrati dentro il monitor grande (classe "crt")
var c_TIPI_CRT = ["detenuto", "round", "chat", "log", "ordini"];

// icone a pixel dei gruppi dell'elenco e della barra del monitor (quadrato 16x16)
var c_ICONE = {
    cassetto: "M1 2h14v12H1z M3 4v3h10V4z M3 9v3h10V9z M6 5h4v1H6z M6 10h4v1H6z",
    cartella: "M1 3h6v2h8v9H1z M3 7v5h10V7z",
    foglio: "M2 1h12v14H2z M4 4v2h8V4z M4 7v2h8V7z M4 10v2h5v-2z",
    onda: "M1 7h2v2H1z M4 4h2v8H4z M7 1h2v14H7z M10 4h2v8h-2z M13 7h2v2h-2z",
    sirena: "M5 5h6v1h1v5H4V6h1z M2 12h12v3H2z M7 0h2v3H7z M1 3h2v2H1z M13 3h2v2h-2z M0 8h2v2H0z M14 8h2v2h-2z"
};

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
var c_timeout_quaderno = null;
var c_intervallo_comunicato = null; // il comunicato che si scrive da solo
var c_intervallo_terminale = null;  // l'occhio del comunicato
var c_ritorno_cella = null;   // oggetto della cella che ha aperto il pannello
var c_puntatore = null;       // ultima posizione del mouse o del tocco
var c_occhio = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, prima: 0 };

// stato vuoto, a ogni nuova partita o riconnessione
function c_stato_iniziale() {
    return {
        numero: null, ruolo: null, colore: null, prigionieri: [], tessereTotali: 0,
        roundTotali: 8, vigilanzaIniziale: 0, fase: null, round: 1,
        anello: [], ordineCelle: [], spie: [], memoria: 0, memoriaPrima: 0, ordine: null,
        // prigioniero
        inventario: [], marchi: 0, lasciapassare: false, bigliettini: [], nonLetti: 0,
        // la pila dei foglietti: indice di quello in cima
        bigliettinoCentro: null,
        azione: null, destinatario: null, selezione: {}, esitoTesto: "", occhi: null,
        ordineAvviso: null, avvisoChiuso: "", // finestra degli avvisi: ordine appena arrivato, avviso già chiuso
        // floppy usati in questo round, per le scene {colori, biglietto, destinatario, prima}
        usati: null,
        // pannello della cella aperto, bigliettini da evidenziare, O2 chiusa dal prigioniero
        pannelloCella: null, daLeggere: 0, o2Chiuso: false, o2Momento: null,
        // Guardiano
        vigilanza: 0, stato: {}, log: null, rapporti: null, ispezione: null, messaggi: [],
        ordiniDisponibili: [], note: {}, traduzioni: {}, archivio: [], diario: {},
        celle: [], osservate: [], sceltaOrdine: null, cellaOrdine: null, visti: [],
        // pannello ingrandito {tipo, valore}, testi non salvati, avvisi
        pannello: null, bozze: {}, nuovoSpia: false, chatAutoRound: null,
        // Spia
        legenda: [], votatoDa: [], bersaglio: null, spiato: null, esitoSpia: null,
        composto: { cella: null, azione: null },
        // Linea aperta
        silenzio: false, partecipanti: [], chat: [], voto: undefined, risultato: null,
        // conferme
        inviato: false, confermato: false,
        // Rivelazione
        rivelazione: null, tappe: [], tappa: 0, inPlay: false,
        // riassunto del round concluso (messaggio "comunicato")
        comunicato: null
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

$("#vicini").on("click", "button", function () {
    if (!c_puo_scegliere() || c_s.azione !== "passare") return;
    c_s.destinatario = Number($(this).data("numero"));
    c_disegna_cella();
    $('#vicini button[data-numero="' + c_s.destinatario + '"]').focus();
});

// un click sul floppy o su + aggiunge un frammento, − lo leva
$("#inventario").on("click", "button", function () {
    if (!c_puo_scegliere()) return;
    var colore = $(this).data("colore");
    var fuoco = $(this).attr("data-fuoco");
    c_cambia_selezione(colore, $(this).hasClass("togli") ? -1 : 1);
    // se il pulsante è arrivato al limite, il focus passa a un vicino dello stesso colore
    var el = $('#inventario [data-fuoco="' + fuoco + '"]:enabled');
    if (!el.length) el = $('#inventario button[data-colore="' + colore + '"]:enabled').first();
    el.focus();
});

$("#dettagli-ricostruire").on("click", ".spazi button", function () {
    if (!c_puo_scegliere()) return;
    var colore = $(this).data("colore");
    c_cambia_selezione(colore, -1);
    if (!$("#finestra-cella")[0].contains(document.activeElement)) {
        $('#inventario [data-fuoco="agg-' + colore + '"]').focus();
    }
});

$("#biglietto").on("input", function () { c_disegna_conferma_prigioniero(); });

$("#conferma-prigioniero").on("click", function () {
    if (!c_azione_valida()) return;
    var a = c_s.azione;
    // il master dirà solo quanti frammenti: i colori li ricordiamo qui
    c_s.usati = a === "obbedire" ? null : {
        colori: c_lista_selezione(), destinatario: c_s.destinatario,
        biglietto: a === "passare" && $("#biglietto").val().trim() !== "",
        prima: c_s.inventario.length // quanti ne aveva: serve alla pila sulla mensola
    };
    c_invia_conferma("conferma_azione",
        a,
        a === "passare" ? c_s.destinatario : null,
        a === "obbedire" ? [] : c_lista_selezione(),
        a === "passare" ? $("#biglietto").val().trim() : "");
});

// oggetti della cella che aprono un pannello
$("#quaderno-azione").on("click", function () { if (c_s.fase === "scelta") c_apri_cella("quaderno"); });
$("#bigliettini").on("click", function () {
    c_s.daLeggere = c_s.nonLetti;
    c_s.nonLetti = 0;
    c_apri_cella("bigliettini");
});
// la mappa nell'angolo si ingrandisce; si chiude con la X, con Esc o con un click fuori
$("#mappa").on("click", function (e) { e.stopPropagation(); c_apri_mappa(); });
$("#chiudi-mappa").on("click", function () { c_chiudi_mappa(true); });
$(document).on("click", function (e) {
    if (!$(e.target).closest("#finestra-mappa").length) c_chiudi_mappa(false);
});
$(document).on("keydown", function (e) {
    if (e.key === "Escape" && $("#o2").prop("hidden")) c_chiudi_mappa(true);
});

// si chiude con la X, con un click fuori o con Esc
$("#velo-cella").on("click", function (e) { if (e.target === this) c_chiudi_cella(); });
$("#finestra-cella").on("click", ".chiudi-pannello", function () { c_chiudi_cella(); });
// i bigliettini coprono tutto il velo: chiude un click sul pavimento, fuori dai foglietti
$("#finestra-cella").on("click", function (e) {
    if (e.target === this && c_s.pannelloCella === "bigliettini") c_chiudi_cella();
});
$("#avviso-partito button").on("click", function () {
    c_s.avvisoChiuso = $("#avviso-partito").data("firma");
    c_s.ordineAvviso = null;
    c_disegna_avviso();
});
// la pila: le frecce (anche da tastiera) portano in cima il foglietto precedente o il successivo
$("#bg-indietro").on("click", function () { c_sfoglia_bigliettini(-1); });
$("#bg-avanti").on("click", function () { c_sfoglia_bigliettini(1); });
$(document).on("keydown", function (e) {
    if (c_s.pannelloCella !== "bigliettini" || !$("#o2").prop("hidden")) return;
    if (e.key === "ArrowLeft") c_sfoglia_bigliettini(-1);
    if (e.key === "ArrowRight") c_sfoglia_bigliettini(1);
});

// il terminale riapre la Linea aperta, la X di O2 la chiude
$("#terminale").on("click", function () { if ($(this).hasClass("acceso")) c_riapri_o2(); });
$("#o2 .chiudi-o2").on("click", c_chiudi_o2);

// Esc e Tab del prigioniero: prima la Linea aperta, poi il pannello della cella
$(document).on("keydown", function (e) {
    if (c_s.fase === null || !c_e_prigioniero()) return;
    var o2 = !$("#o2").prop("hidden");
    if (!o2 && !c_s.pannelloCella) return;
    if (e.key === "Escape") {
        if (o2) c_chiudi_o2();
        else c_chiudi_cella();
    }
    else if (e.key === "Tab") c_tieni_tab(o2 ? $("#o2 .riquadro-o2") : $("#finestra-cella"), e);
});

// l'iride del manifesto segue il mouse (o l'ultimo tocco)
$(window).on("pointermove pointerdown", function (e) {
    c_puntatore = { x: e.clientX, y: e.clientY };
    c_muovi_occhio();
});

$("#riservata")
    .on("pointerdown", function () { c_riservata(true); })
    .on("pointerup pointerleave pointercancel blur", function () { c_riservata(false); })
    .on("keydown", function (e) { if (e.key === " " || e.key === "Enter") c_riservata(true); })
    .on("keyup", function () { c_riservata(false); });

// --- Guardiano ---
$("#monitor").on("click", ".seleziona", function () {
    c_apri_zoom(Number($(this).attr("data-numero")));
});
// si chiude con la X o con un click fuori (il secondo click di un doppio click non conta)
$("#zoom-cella").on("click", function (e) {
    if (c_zoom.numero === null || (e.originalEvent && e.originalEvent.detail > 1)) return;
    if (e.target === this || $(e.target).is(".zoom-buio")) c_chiudi_zoom();
});
$("#zoom-finestra .zoom-chiudi").on("click", function () { c_chiudi_zoom(); });
// il pulsante dentro la cella: osserva (fase 1) o sorveglia (fase 3)
$("#zoom-finestra .zoom-osserva").on("click", function () {
    var numero = c_zoom.numero;
    // durante lo zoom non si sceglie: un doppio click non deve finire sul pulsante
    if (numero === null || c_bloccato() || $(this).attr("aria-disabled") === "true" ||
        Date.now() - c_zoom.quando < c_DURATA_ZOOM) return;
    if (c_s.fase === "scelta") {
        var i = c_s.celle.indexOf(numero);
        if (i !== -1) c_s.celle.splice(i, 1);
        else if (c_s.celle.length < c_max_celle()) c_s.celle.push(numero);
    }
    else if (c_s.fase === "ordine" && c_s.sceltaOrdine === "sorveglianza") {
        c_s.cellaOrdine = c_s.cellaOrdine === numero ? null : numero;
    }
    c_disegna_torre();
});

$("#archivio-colonna").on("click", "button", function () {
    var i = Number($(this).attr("data-riga"));
    var ritorno = '#archivio-colonna [data-riga="' + i + '"]';
    if (i < 5) c_apri_pannello("detenuto", c_s.prigionieri[i].numero, ritorno);
    else c_apri_pannello("round", i - 4, ritorno);
});

$("#schermo-chat").on("click", function () { c_apri_pannello("chat", null, "#schermo-chat"); });
$("#schermo-log").on("click", function () { c_apri_pannello("log", null, "#schermo-log"); });
$("#schermo-ordini").on("click", function () { c_apri_pannello("ordini", null, "#schermo-ordini"); });
$("#quaderno").on("click", function () { c_apri_pannello("cifrario", null, "#quaderno"); });

// si chiude con la X, con un click fuori o con Esc
$("#velo-torre").on("click", function (e) { if (e.target === this) c_chiudi_pannello(); });
$("#finestra-torre").on("click", ".chiudi-pannello", c_chiudi_pannello);
$(document).on("keydown", function (e) {
    if (c_s.fase === null || c_s.ruolo !== "guardiano") return;
    if (e.key === "Escape") {
        if (c_zoom.numero !== null) c_chiudi_zoom();
        else if (c_s.pannello) c_chiudi_pannello();
        else if (c_s.sceltaOrdine === "sorveglianza" && !c_bloccato()) $("#istruzione button").click();
    }
    // Tab resta dentro il pannello aperto
    else if (e.key === "Tab" && c_zoom.numero !== null) c_tieni_tab($("#zoom-finestra"), e);
    else if (e.key === "Tab" && c_s.pannello) c_tieni_tab($("#finestra-torre"), e);
});

$("#finestra-torre").on("click", ".linguetta", function () {
    c_salva_traduzioni();
    c_s.pannello = { tipo: $(this).attr("data-tipo"), valore: Number($(this).attr("data-valore")) };
    $("#finestra-torre .corpo").scrollTop(0);
    c_disegna_pannello();
}).on("input", "#nota-testo", function () {
    c_bozza_nota($(this).closest("form")).testo = $(this).val();
    $(".stato-nota").text("Non ancora salvata");
    $("#finestra-torre .stato-info").text("nota: non ancora salvata");
}).on("click", ".etichette button", function () {
    c_bozza_nota($(this).closest("form")).etichetta = $(this).attr("data-etichetta");
    c_disegna_pannello();
}).on("submit", ".form-nota", function (e) {
    e.preventDefault();
    var numero = Number($(this).attr("data-numero"));
    var bozza = c_bozza_nota($(this));
    delete c_s.bozze["nota" + numero];
    batur.sendControl("scrivi_nota", numero, bozza.testo, bozza.etichetta || null);
    $(".stato-nota").text("Inviata");
    $("#finestra-torre .stato-info").text("nota: inviata");
}).on("input", "input.traduzione", function () {
    c_s.bozze["trad" + $(this).attr("data-glifo")] = $(this).val();
}).on("focusout", "input.traduzione", function () {
    if (!c_sto_ridisegnando) c_salva_traduzioni();
}).on("keydown", "input.traduzione", function (e) {
    if (e.key === "Enter") c_salva_traduzioni();
}).on("click", ".area-ordine", function () {
    if ($(this).attr("aria-disabled") === "true") return;
    var ordine = $(this).attr("data-ordine");
    c_s.sceltaOrdine = c_s.sceltaOrdine === ordine ? null : ordine;
    c_s.cellaOrdine = null;
    c_disegna_torre(); // la finestra resta aperta: la chiude il Guardiano
}).on("click", ".nessun-ordine", function () {
    c_s.sceltaOrdine = null;
    c_s.cellaOrdine = null;
    c_disegna_torre(); // la finestra resta aperta: la chiude il Guardiano
});

// annulla la Sorveglianza speciale non ancora emanata
$("#istruzione button").on("click", function () {
    c_s.sceltaOrdine = null;
    c_s.cellaOrdine = null;
    c_disegna_torre();
    $("#schermo-ordini").focus();
});

// la bozza di nota di un prigioniero (parte dalla nota salvata)
function c_bozza_nota(form) {
    var numero = Number(form.attr("data-numero"));
    if (!c_s.bozze["nota" + numero]) {
        var nota = c_s.note[numero] || { testo: "", etichetta: null };
        c_s.bozze["nota" + numero] = { testo: nota.testo, etichetta: nota.etichetta || "" };
    }
    return c_s.bozze["nota" + numero];
}

$("#conferma-guardiano").on("click", function () {
    if ($(this).attr("aria-disabled") === "true") return;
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

// --- Linea aperta ---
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
    // sempre in ordine di numero: così ogni cella resta sullo stesso monitor
    // anche se il Guardiano rientra dopo una caduta di rete
    c_s.prigionieri = dati.prigionieri.slice().sort(function (a, b) { return a.numero - b.numero; });
    c_s.tessereTotali = dati.tessereTotali;
    c_s.roundTotali = dati.roundTotali;
    c_s.vigilanzaIniziale = dati.vigilanzaIniziale;
    c_s.anello = dati.prigionieri.map(function (p) { return p.numero; });
    c_s.ordineCelle = c_s.anello.slice(); // l'ordine iniziale: è quello delle celle sulla mappa
    c_disegna_tutto();
});

batur.onChangeReceived("cambia_fase", function (fase, round, secondi) {
    // fine partita mentre si sta ancora coprendo l'occhio: S5 aspetta
    if (fase === "fine" && (c_timeout_fine || c_memoria_appena_completata())) {
        c_attendi_fine();
        return;
    }
    c_annulla_attesa_fine();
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
    // ordine ricevuto prima di conoscere il round (rientro): vale in questo round
    if (c_s.ordine && c_s.ordine.round === null) c_s.ordine.round = round - 1;

    if (fase === "scelta") {
        // nuovo round
        c_s.memoriaPrima = c_s.memoria;
        c_s.esitoTesto = "";
        c_s.usati = null;
        c_s.osservate = [];
        c_s.visti = [];
        c_s.rapporti = c_s.rapporti && c_s.rapporti.round === round ? c_s.rapporti : null;
        c_s.ispezione = c_s.ispezione && c_s.ispezione.round === round ? c_s.ispezione : null;
        c_s.bersaglio = null;
        c_s.spiato = null;
        c_s.esitoSpia = c_s.esitoSpia && c_s.esitoSpia.round === round ? c_s.esitoSpia : null;
    }
    if (eraOraAria && fase.indexOf("oraAria") !== 0) {
        c_s.risultato = null;
        c_s.chat = [];
    }
    if (fase === "oraAria_voto") c_s.voto = undefined;

    // il comunicato copre tutto: si chiude ciò che era aperto
    if (fase === "comunicato") {
        c_chiudi_eventi();
        clearTimeout(c_timeout_banner);
        c_s.ordineAvviso = null;
        $("#banner-ordine, .banner-piccolo").prop("hidden", true);
        if (document.activeElement) document.activeElement.blur();
    }
    else c_s.comunicato = null; // vale solo per il comunicato che segue il messaggio

    c_imposta_timer(secondi);
    if (fase === "ruolo") c_avvia_attesa_ruolo(secondi);
    // il quaderno serve solo durante la scelta
    if (c_s.pannelloCella === "quaderno" && fase !== "scelta") c_chiudi_cella();
    c_disegna_tutto();

    // Guardiano: certi pannelli si chiudono o si aprono con la fase
    if (c_s.ruolo !== "guardiano") return;
    var tipo = c_s.pannello && c_s.pannello.tipo;
    if ((tipo === "ordini" && fase !== "ordine") || (tipo === "chat" && eraOraAria && fase.indexOf("oraAria") !== 0)) {
        c_chiudi_pannello();
    }
    if (fase === "ordine") c_apri_pannello("ordini", null, "#schermo-ordini");
    if (fase === "oraAria_chat" && !c_s.silenzio && c_s.chatAutoRound !== round) {
        c_s.chatAutoRound = round;
        c_apri_pannello("chat", null, null); // si apre da sola: alla chiusura non deve comparire il log
    }
});

// Riassunto del round appena concluso, già filtrato per chi lo riceve. Arriva subito prima
// di cambia_fase("comunicato", round che sta per cominciare, 14). Tutti i campi sono facoltativi.
// Prigioniero (Leale e Informatore, stessa forma):
//   {azione: "obbedire"|"passare"|"ricostruire"|null, destinatario: numero|null, frammenti: quanti passati,
//    visto: vero/falso, marchi: numero, bigliettini: quanti ricevuti, ricevuti: frammenti ricevuti,
//    memoria: {prima, dopo, totale}, linea: {accusato: numero|null, esito}|null, ordine: {tipo, cella}|null}
// Guardiano: {osservate: [numeri], sensori: [numeri], vigilanza: {prima, dopo}, memoria,
//    messaggi: quanti dalle Spie, linea, ordine}
// Spia: {spiata: {cella, azione}|null, memoria, linea, ordine}
// "ordine" è quello in vigore nel round che comincia.
batur.onChangeReceived("comunicato", function (dati) {
    c_s.comunicato = dati;
    if (c_s.fase === "comunicato") c_disegna_comunicato();
});

batur.onChangeReceived("aggiorna_timer", function (secondi) {
    c_imposta_timer(secondi);
});

batur.onChangeReceived("aggiorna_anello", function (anello, spie) {
    c_s.anello = anello;
    c_s.spie = spie;
    c_ricorda_celle();
    c_disegna_tutto();
});

// Chi rientra dopo aver ricaricato la pagina riceve le Spie in fondo all'elenco:
// per non spostare le celle si tiene da parte (nella scheda del browser) l'ordine iniziale.
function c_ricorda_celle() {
    var chi = JSON.stringify(c_s.prigionieri);
    try {
        var prima = JSON.parse(sessionStorage.getItem("panopticon-celle"));
        if (c_s.spie.length && prima && prima.chi === chi && prima.ordine.filter(function (n) {
            return c_s.anello.indexOf(n) !== -1;
        }).join() === c_s.anello.join()) {
            c_s.ordineCelle = prima.ordine;
        }
        else sessionStorage.setItem("panopticon-celle", JSON.stringify({ chi: chi, ordine: c_s.ordineCelle }));
    }
    catch (e) { /* memoria del browser non disponibile: si usa l'ordine ricevuto */ }
}

batur.onChangeReceived("aggiorna_memoria", function (scoperte, totali) {
    c_s.memoria = scoperte;
    if (c_s.fase === null) c_s.memoriaPrima = scoperte; // valore di partenza
    c_s.tessereTotali = totali;
    // si anima solo un cambio durante la partita, con la cella sullo schermo
    if (c_s.fase !== null && $("#s2").hasClass("attiva")) c_poster.anima = true;
    c_disegna_memoria();
    if (c_evento && c_evento.ridisegna) c_evento.ridisegna();
});

batur.onChangeReceived("annuncia_ordine", function (ordine, cella) {
    c_s.ordine = { tipo: ordine, cella: cella, round: c_s.fase === null ? null : c_s.round };
    if (c_s.fase !== null) c_diario(c_s.round).ordine = c_s.ordine;
    c_disegna_torre();
    var testo = c_NOMI_ORDINI[ordine] + (cella !== null ? " sulla cella " + c_nome_colore(cella) : "");
    if (c_s.fase === "comunicato") return; // l'ordine è già scritto nel comunicato
    $(".banner-piccolo").text("Ordine: " + testo).prop("hidden", false);
    // nella stanza di ognuno l'Ordine arriva come avviso, e resta un po' di più
    if ($("#s2, #s3, #s4").hasClass("attiva") && $("#o2").prop("hidden")) {
        c_s.ordineAvviso = testo + ".";
        c_disegna_avviso();
        clearTimeout(c_timeout_banner);
        c_timeout_banner = setTimeout(function () { c_s.ordineAvviso = null; c_disegna_avviso(); }, 10000);
        return;
    }
    $("#banner-ordine").text((c_s.ruolo === "guardiano" ? "Hai emanato: " : "Ordine del Partito: ") + testo)
        .prop("hidden", false);
    clearTimeout(c_timeout_banner);
    c_timeout_banner = setTimeout(function () { $("#banner-ordine").prop("hidden", true); }, 4000);
});

batur.onChangeReceived("risultato_voto", function (voti, accusato, esito) {
    c_s.risultato = { voti: voti, accusato: accusato, esito: esito };
    c_diario(c_s.round).voto = c_s.risultato;
    if (c_s.ruolo === "guardiano") {
        c_chiudi_zoom(true);
        c_chiudi_pannello();
        c_disegna_torre();
    }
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
                $("<p>").text("Ora è la Spia."));
        }
    });
});

batur.onChangeReceived("rivelazione", function (vincitore, storico, statistiche) {
    c_s.rivelazione = { vincitore: vincitore, storico: storico, statistiche: statistiche };
    // Memoria appena completata: prima si vede l'ultimo pezzo coprire l'occhio
    if (c_timeout_fine || c_memoria_appena_completata()) c_attendi_fine();
    else c_mostra_fine();
});

// ---------- risposta a una conferma ----------

batur.onChangeReceived("scelta_ricevuta", function () {
    c_s.inviato = false;
    c_s.confermato = true;
    if (c_s.pannello && c_s.pannello.tipo === "ordini") c_chiudi_pannello();
    if (c_s.fase === "scelta" && c_s.ruolo === "guardiano") c_s.osservate = c_s.celle.slice();
    if (c_s.fase === "scelta" && c_s.ruolo === "spia") c_s.spiato = c_s.bersaglio;
    $(".errore").prop("hidden", true);
    c_disegna_tutto();
    // il quaderno mostra "Scelta inviata" e poi si chiude da solo
    if (c_s.pannelloCella === "quaderno") {
        clearTimeout(c_timeout_quaderno);
        c_timeout_quaderno = setTimeout(c_chiudi_cella, 1200);
    }
});

batur.onChangeReceived("scelta_rifiutata", function (motivo) {
    c_s.inviato = false;
    c_s.confermato = false;
    c_s.o2Chiuso = false; // un voto rifiutato deve vedersi
    c_disegna_tutto();
    // il rifiuto di un'azione si legge dentro il quaderno
    if (c_e_prigioniero() && $("#o2").prop("hidden") && $("#s2").hasClass("attiva")) c_apri_cella("quaderno");
    // il motivo compare nella schermata visibile
    var dove = $("#o2").prop("hidden") ? $(".schermata.attiva") : $("#o2");
    dove.find(".errore").text(motivo).prop("hidden", false);
});

// ---------- per i prigionieri ----------

batur.onChangeReceived("aggiorna_inventario", function (colori) {
    c_s.inventario = colori;
    c_COLORI.forEach(function (x) {
        if (c_s.selezione[x]) c_s.selezione[x] = Math.min(c_s.selezione[x], c_conta(x));
    });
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
    // se il foglio è già aperto, il nuovo messaggio è subito letto e va in cima
    if (c_s.pannelloCella === "bigliettini") {
        c_s.daLeggere++;
        c_s.nonLetti = 0;
        c_s.bigliettinoCentro = c_s.bigliettini.length - 1;
    }
    else c_s.bigliettinoCentro = null;
    c_disegna_bigliettini();
});

batur.onChangeReceived("esito_azione", function (azione, destinatario, quanti) {
    if (azione === "obbedire") c_s.esitoTesto = "+1 frammento " + c_s.colore;
    else if (azione === "passare") {
        c_s.esitoTesto = "Passaggio riuscito: " + quanti + (quanti === 1 ? " frammento a " : " frammenti a ") +
            c_nome_colore(destinatario);
    }
    else c_s.esitoTesto = "Ricostruzione eseguita";

    c_accoda_evento(azione === "passare" ? c_scena_passare(destinatario, quanti)
        : azione === "obbedire" ? c_scena_obbedire() : c_scena_ricostruire());
    c_disegna_cella();
});

batur.onChangeReceived("sei_stato_visto", function (azione) {
    c_s.esitoTesto = "Sei stato visto.";
    // la scena dell'azione, se è già partita, viene sostituita
    c_coda_eventi = c_coda_eventi.filter(function (e) { return e.tipo !== "azione"; });
    if (c_evento && c_evento.tipo === "azione") c_evento_successivo();
    c_accoda_evento(c_scena_visto(azione));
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
                        $("<p>").text("Stanza 101, round " + c_s.round +
                            ". Da ora produce frammenti falsi.")).appendTo(el);
                }
            });
        }
    });
    c_disegna_torre();
});

batur.onChangeReceived("log_sensori", function (round, celle) {
    c_s.log = { round: round, celle: celle };
    c_diario(round).log = celle;
    c_disegna_torre();
});

batur.onChangeReceived("rapporto_sguardo", function (round, rapporto) {
    if (!c_s.rapporti || c_s.rapporti.round !== round) c_s.rapporti = { round: round, lista: [] };
    c_s.rapporti.lista.push(rapporto);
    c_diario(round).rapporti = c_s.rapporti.lista;
    c_disegna_torre();
});

batur.onChangeReceived("rapporto_ispezione", function (round, lista) {
    c_s.ispezione = { round: round, lista: lista };
    c_diario(round).ispezione = lista;
    c_disegna_torre();
});

batur.onChangeReceived("messaggio_spia", function (round, spia, glifoCella, glifoAzione) {
    c_s.messaggi.push({ round: round, spia: spia, glifi: [glifoCella, glifoAzione] });
    if (!c_s.pannello || c_s.pannello.tipo !== "cifrario") c_s.nuovoSpia = true;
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
    c_disegna_torre();
});

// Ogni voce dell'archivio del Guardiano è:
// {round, rapporti: [...], log: [numeri], ordine: {tipo, cella}|null,
//  messaggiSpia: {idSpia: [g, g]}, oraAria: null | {voti, accusato, esito}}
batur.onChangeReceived("aggiorna_archivio", function (voci) {
    c_s.archivio = voci;
    c_disegna_torre();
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

// ---------- Linea aperta ----------

batur.onChangeReceived("apri_ora_aria", function (round, silenzio, partecipanti) {
    c_s.round = round;
    c_s.silenzio = silenzio;
    c_s.partecipanti = partecipanti;
    c_s.chat = [];
    c_s.voto = undefined;
    c_s.risultato = null;
    $("#o2-chat ul").empty();
    $("#chat-testo").val("");
    c_diario(round).chat = [];
    c_s.o2Momento = null; // nuova Linea aperta: O2 si apre da sola
    c_disegna_torre();
    c_disegna_oraaria();
});

batur.onChangeReceived("messaggio_chat", function (autore, testo) {
    c_s.chat.push({ autore: autore, testo: testo });
    var p = c_prigioniero(autore);
    var lista = $("#o2-chat ul");
    lista.append($("<li>").append(
        $("<b class='autore'>").append(c_pallino(p.colore),
            $("<span>").text(p.nome)),
        $("<span class='msg'>").text(testo)));
    lista.scrollTop(lista[0].scrollHeight);
    // la spia di chi parla lampeggia una volta
    var spia = $("#o2 .o2-spie li[data-n='" + autore + "'] i").removeClass("parla");
    if (spia.length) { void spia[0].offsetWidth; spia.addClass("parla"); }
    c_diario(c_s.round).chat.push({ autore: autore, testo: testo });
    c_disegna_torre();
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
    c_ritorno_fuoco = null;
    c_s.bozze = {};
    c_chiudi_zoom(true);
    c_chiudi_pannello();
    c_ritorno_cella = null;
    c_chiudi_cella();
    c_chiudi_mappa(false);
    c_annulla_attesa_fine();
    c_chiudi_eventi();
    c_ferma_comunicato();
    c_azzera_memoria();
    c_ferma_replay();
    clearTimeout(c_timeout_banner);
    clearTimeout(c_timeout_titolo);
    c_imposta_timer(null);
    c_s = c_stato_iniziale();
    $("#avviso-partito").prop("hidden", true).removeData("firma");
    $("#banner-ordine, .banner-piccolo, .errore, #o2, #finale, #titolone").prop("hidden", true);
    $("#o2-chat ul, #replay, #linea-tempo").empty();
    $("#biglietto, #chat-testo").val("");
    $("#barra-attesa div").stop(true).css("width", 0);
    $("#testo-attesa").text("");
    c_luce_calda(false);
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

// pallino + "Marta": il colore lo dice il pallino
function c_nome_pallino(numero) {
    var p = c_prigioniero(numero);
    return $("<span class='nome'>").append(c_pallino(p.colore), $("<span>").text(p.nome));
}

function c_glifo(codice) {
    return "<svg viewBox='0 0 40 40' aria-hidden='true'>" + (c_GLIFI[codice] || "") + "</svg>";
}

function c_riquadro_glifo(codice) {
    return $("<span class='glifo' role='img'>").attr("aria-label", "glifo " + codice).html(c_glifo(codice));
}

function c_bloccato() { return c_s.inviato || c_s.confermato; }

function c_e_prigioniero() { return c_s.ruolo === "leale" || c_s.ruolo === "informatore"; }

// il tasto Tab resta dentro il riquadro aperto
function c_tieni_tab(riquadro, e) {
    var f = riquadro.find("button, input, [tabindex='0']").filter(":enabled:visible");
    var i = f.index(document.activeElement);
    if (e.shiftKey && i <= 0) { f.last().focus(); e.preventDefault(); }
    else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { f.first().focus(); e.preventDefault(); }
}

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
    else if (c_s.fase === "comunicato") id = "comunicato";
    else if (c_s.fase !== null) id = c_s.ruolo === "guardiano" ? "s3" : c_s.ruolo === "spia" ? "s4" : "s2";
    if (id !== "s3") {
        c_chiudi_zoom(true);
        c_chiudi_pannello();
    }
    if (id !== "s2") {
        c_chiudi_cella();
        c_chiudi_mappa(false);
    }
    $(".schermata").removeClass("attiva");
    $("#" + id).addClass("attiva");

    if (c_s.fase !== null) {
        $(".testo-round").text("Round " + c_s.round + " di " + c_s.roundTotali + " — " + c_NOMI_FASI[c_s.fase]);
    }
    if (id === "comunicato") c_disegna_comunicato();
    else c_chiudi_comunicato();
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
    if (c_evento && c_evento.chiudi) c_evento.chiudi(); // ferma i suoi timer
    c_evento = c_coda_eventi.shift() || null;
    var el = $("#o1").empty();
    el.prop("hidden", !c_evento);
    if (!c_evento) {
        c_anima_memoria(); // S2 è di nuovo scoperta
        return;
    }
    el.toggleClass("intero", !!c_evento.intero);
    c_evento.disegna(el);
    c_timeout_evento = setTimeout(c_evento_successivo, c_evento.durata);
}

function c_chiudi_eventi() {
    c_coda_eventi = [];
    c_evento_successivo();
}


//----------------------------------------------------------------------------------
// FUNZIONI: il comunicato del round concluso (schermata "comunicato")
// Il Prigioniero riceve un avviso del Partito, Guardiano e Spia una nota di servizio. Il terminale è lo stesso.
// Leale e Informatore leggono lo stesso avviso, tranne la voce Condotta: il Partito ringrazia l'Informatore.

function c_ferma_comunicato() {
    clearInterval(c_intervallo_comunicato);
    c_intervallo_comunicato = null;
    clearInterval(c_intervallo_terminale);
    $("#com-uscita, #comunicato .com-disturbo").remove();
    $("#comunicato .com-schermo")[0].getAnimations().forEach(function (a) { a.cancel(); });
    $("#comunicato").removeData("chiave");
    $("#comunicato .com-righe, #comunicato .com-nomi, #comunicato .com-radar, #comunicato .com-legenda, #comunicato .com-occhio, #com-voce").empty();
}

// comincia un'altra fase: la trasmissione salta e sotto si rivede la stanza.
// Si anima una copia, che non ferma il gioco e non prende i click
function c_chiudi_comunicato() {
    if (!$("#comunicato").data("chiave")) return;
    var uscita = null;
    if (!c_senza_movimento()) {
        uscita = $("<div id='com-uscita' aria-hidden='true'>")
            .html($("#comunicato .com-schermo")[0].outerHTML);
    }
    c_ferma_comunicato();
    if (!uscita) return;
    uscita.appendTo("#gioco");
    c_interferenza(uscita, "esce", .6).onfinish = function () { uscita.remove(); };
}

// il segnale disturbato, appena accennato: poche strisce che mancano, piccole scosse, colori un po' sdoppiati, neve leggera.
// modo: "entra" (il segnale si aggancia) o "esce" (si perde)
function c_interferenza(box, modo, durata) {
    var PASSI = Math.round(durata * 14), STRISCE = 12, caso = c_generatore(modo === "esce" ? 7 : 19);
    var schermo = box.children(".com-schermo"), disturbo = $("<div class='com-disturbo'>").appendTo(box);
    // quanto segnale c'è a ogni passo, da 0 a 1
    function segnale(k) {
        var q = k / (PASSI - 1);
        return modo === "entra" ? q : 1 - q;
    }
    // ritaglia alcune strisce orizzontali, ognuna con probabilità "quante"
    function strisce(quante) {
        var punti = [], y = 0;
        for (var i = 0; i < STRISCE; i++) {
            var fine = i === STRISCE - 1 ? 100 : Math.min(100, y + 3 + caso() * 11);
            if (caso() < quante) punti.push("0 " + y + "%", "100% " + y + "%", "100% " + fine + "%", "0 " + fine + "%");
            y = fine;
        }
        return punti.length ? "polygon(" + punti.join(",") + ")" : "inset(50%)";
    }
    function fotogrammi(fai) {
        var lista = [];
        for (var k = 0; k < PASSI; k++) {
            var f = fai(segnale(k), k);
            f.offset = k / PASSI;
            f.easing = "step-end";
            lista.push(f);
        }
        return lista;
    }
    function scossa(forza) { return "translate(" + Math.round((caso() - .5) * forza) + "px," + Math.round((caso() - .5) * forza * .12) + "px)"; }

    var principale = c_anima(schermo, fotogrammi(function (q) {
        return { clipPath: strisce(.3 + q), transform: scossa(24 * (1 - q)) };
    }).concat(modo === "esce" ? { clipPath: "inset(50%)", transform: "none", offset: 1 } : { clipPath: "inset(0)", transform: "none", offset: 1 }),
    0, durata, "linear", modo === "esce" ? "both" : "backwards");

    // due copie, una rossa e una azzurra, spostate a strisce
    ["rossa", "azzurra"].forEach(function (colore, i) {
        var copia = schermo.clone().addClass("com-copia " + colore).appendTo(disturbo);
        c_anima(copia, fotogrammi(function (q) {
            return { clipPath: strisce(.4 - q * .25),
                transform: "translate(" + Math.round((i ? 1 : -1) * (4 + caso() * 12)) + "px,0)" };
        }).concat({ clipPath: "inset(50%)", transform: "none", offset: 1 }), 0, durata, "linear");
    });
    var neve = $("<div class='com-neve'>").css("background-image", "url(" + c_trama_neve() + ")").appendTo(disturbo);
    c_anima(neve, fotogrammi(function (q) {
        return { opacity: .12 * (1 - q) + .02, backgroundPosition: Math.round(caso() * 900) + "px " + Math.round(caso() * 500) + "px" };
    }).concat({ opacity: 0, offset: 1 }), 0, durata, "linear").onfinish = function () { disturbo.remove(); };
    return principale;
}

// la neve del televisore: un quadratino di puntini grigi, disegnato una volta sola
var c_neve = null;
function c_trama_neve() {
    if (c_neve) return c_neve;
    var tela = $("<canvas width='240' height='130'>")[0], penna = tela.getContext("2d");
    var dati = penna.createImageData(240, 130), caso = c_generatore(5);
    for (var i = 0; i < dati.data.length; i += 4) {
        var v = caso() * 255;
        dati.data[i] = v * .8; dati.data[i + 1] = v; dati.data[i + 2] = v * .88; dati.data[i + 3] = 255;
    }
    penna.putImageData(dati, 0, 0);
    c_neve = tela.toDataURL();
    return c_neve;
}

// si può chiamare a ogni ridisegno: riparte solo se il contenuto è cambiato
function c_disegna_comunicato() {
    var d = c_s.comunicato || {};
    var partito = c_s.ruolo !== "guardiano" && c_s.ruolo !== "spia";
    var spia = c_s.ruolo === "spia", round = c_s.round - 1;
    var titolo = partito ? "COMUNICATO DEL PARTITO" : spia ? "NOTA DI SERVIZIO" : "RAPPORTO DI TURNO";
    var righe = partito ? c_righe_partito(d) : (spia ? c_righe_spia(d) : c_righe_guardiano(d)).map(c_riga_servizio);
    var chiave = JSON.stringify([partito, spia, round, righe]);
    if ($("#comunicato").data("chiave") === chiave) return;
    c_ferma_comunicato();
    $("#comunicato").data("chiave", chiave);
    $("#comunicato").find(".com-schermo, .com-stanza").toggleClass("servizio", !partito);
    $("#comunicato .com-titolo").text(titolo);
    var chi = partito ? c_prigioniero(c_s.numero).nome
        : spia ? "postazione della Spia" : "terminale del Guardiano";
    $("#comunicato .com-connessione").text(partito ? "> connessione forzata" : "> Ministero, canale riservato");
    $("#comunicato .com-identita").text((partito ? "> identità: " : "> accesso: ") + chi);
    $("#comunicato .com-lettura").text((partito ? "> lettura condotta, round " : "> lettura turno, round ") + round);
    if (partito) c_avvia_terminale();
    else c_disegna_radar(spia ? (d.spiata ? [d.spiata.cella] : []) : d.osservate || [], spia ? [] : d.sensori || []);
    c_scrivi_partito(righe);
    $("#com-voce").text(titolo + ". " + (partito ? "Destinatario: " : "") + chi + ". Round " + round + ". " + righe.map(function (x) {
        return (x.voce ? x.voce + ": " : "") + x.testo;
    }).join(" ") + (partito ? " Il Partito vede." : ""));
    if (!c_senza_movimento()) c_interferenza($("#comunicato"), "entra", .6);
}

// ---------- il terminale del Partito: l'occhio fatto di caratteri ----------

var c_occhi = null; // l'occhio già trasformato in caratteri, in ogni posizione

// fa disegnare qualcosa in piccolo (da -75 a 75, centro 0) e lo trasforma in caratteri:
// per ogni quadratino ne sceglie uno più o meno fitto
function c_in_caratteri(disegna) {
    var COLONNE = 104, RIGHE = 52, FITTI = " .:-=+*#%@";
    var tela = $("<canvas>").attr({ width: COLONNE * 4, height: RIGHE * 8 })[0], g = tela.getContext("2d");
    g.scale(tela.width / 150, tela.width / 150);
    g.translate(75, 75);
    disegna(g);
    var punti = g.getImageData(0, 0, tela.width, tela.height).data, testo = "";
    for (var r = 0; r < RIGHE; r++) {
        for (var c = 0; c < COLONNE; c++) {
            var luce = 0;
            for (var y = 0; y < 8; y++) for (var x = 0; x < 4; x++) {
                var o = ((r * 8 + y) * tela.width + c * 4 + x) * 4;
                luce += punti[o] * punti[o + 3] / 255;
            }
            testo += FITTI[Math.min(9, Math.floor(luce / (32 * 255) * 10))];
        }
        testo += "\n";
    }
    return testo;
}

// dx, dy: dove guarda; apertura: 1 aperto, 0 chiuso
function c_occhio_di_caratteri(iride, dx, dy, apertura) {
    return c_in_caratteri(function (g) {
        var sagoma = new Path2D("M-70,0 Q0," + -84 * apertura + " 70,0 Q0," + 84 * apertura + " -70,0 Z");
        g.fillStyle = "#8a8a8a";
        g.fill(sagoma);
        g.save();
        g.clip(sagoma);
        g.drawImage(iride, dx - 36, dy - 36, 72, 72);
        g.restore();
        g.lineWidth = 5;
        g.strokeStyle = "#fff";
        g.stroke(sagoma);
    });
}

// per Guardiano e Spia: le celle su un radar, con la torre al centro (raggio 300, centro 0).
// guardate: agganciate da un mirino; sensori: celle con un movimento (mai quale allarme è falso)
function c_disegna_radar(guardate, sensori) {
    var celle = c_s.prigionieri, fetta = 360 / Math.max(1, celle.length), GIRO = 8; // secondi di un giro
    var nomi = $("#comunicato .com-nomi").empty(), svg = "";
    // punto a un certo angolo (0 in alto, in senso orario) e distanza
    function punto(gradi, raggio) {
        var a = (gradi - 90) * Math.PI / 180;
        return [(Math.cos(a) * raggio).toFixed(1), (Math.sin(a) * raggio).toFixed(1)];
    }
    function linea(gradi, da, a, classe) {
        var p = punto(gradi, da), q = punto(gradi, a);
        return "<line class='" + classe + "' x1='" + p[0] + "' y1='" + p[1] + "' x2='" + q[0] + "' y2='" + q[1] + "'/>";
    }
    // ogni fetta ha il colore del suo prigioniero; quella guardata è più accesa.
    // Stanno in un disegno a parte: l'alone verde del radar sporcherebbe i colori
    var fette = "";
    celle.forEach(function (p, k) {
        var da = punto((k - .5) * fetta, 300), a = punto((k + .5) * fetta, 300);
        fette += "<path class='fetta" + (guardate.indexOf(p.numero) !== -1 ? " guardata" : "") + "' style='fill:var(--" + p.colore +
            ")' d='M0,0L" + da + "A300,300 0 " + (fetta > 180 ? 1 : 0) + " 1 " + a + "Z'/>";
    });
    [75, 150, 225].forEach(function (raggio) { svg += "<circle class='giro' r='" + raggio + "'/>"; });
    svg += "<circle class='bordo' r='300'/>";
    for (var g = 0; g < 360; g += 5) svg += linea(g, 300, g % 30 ? 308 : 318, "tacca");
    for (g = 0; g < 360; g += 30) {
        var t = punto(g, 337);
        svg += "<text x='" + t[0] + "' y='" + t[1] + "'>" + ("00" + g).slice(-3) + "</text>";
    }
    celle.forEach(function (p, k) {
        var centro = k * fetta, qui = punto(centro, 212);
        var guardata = guardate.indexOf(p.numero) !== -1, mossa = sensori.indexOf(p.numero) !== -1;
        if (celle.length > 1) svg += linea(centro - fetta / 2, 75, 300, "confine");
        svg += "<g class='segni' transform='translate(" + qui + ")'>" +
            (mossa ? "<circle class='eco' r='20'/><circle class='eco' r='32'/>" : "") +
            (guardata ? "<path class='mirino' d='M-38,-24V-38H-24M24,-38H38V-24M38,24V38H24M-24,38H-38V24'/>" : "") +
            // il punto si accende quando passa la scansione, poi si affievolisce
            "<path class='punto' style='animation-delay:" + (centro / 360 * GIRO - GIRO).toFixed(2) + "s' d='M0,-10L10,0L0,10L-10,0Z'/></g>";
        $("<span>").toggleClass("guardata", guardata).append($("<b>").text(p.nome))
            .css({ left: 470 + Number(qui[0]), top: 502 + Number(qui[1]) + 62 }).appendTo(nomi);
    });
    // la torre di guardia: tetto, cabina con la finestra accesa, ballatoio, gambe incrociate
    svg += "<circle class='base' r='75'/><g class='torre' transform='translate(0,-12)'><path class='piena' d='M-25,-28L0,-46L25,-28Z'/>" +
        "<path d='M-18,-28V-6H18V-28M-27,-6H27M-15,-6L-23,38M15,-6L23,38M-17,8L21,30M17,8L-21,30'/>" +
        "<path class='piena' d='M-11,-22H11V-13H-11Z'/></g><text class='nome-torre' y='47'>TORRE</text>";
    $("#comunicato .com-radar").html("<i class='scansione' style='animation-duration:" + GIRO + "s'></i>" +
        "<svg class='fette' viewBox='-350 -350 700 700'>" + fette + "</svg><svg viewBox='-350 -350 700 700'>" + svg + "</svg>");
    $("#comunicato .com-legenda").html("<span><svg viewBox='-12 -12 24 24'><path class='mirino' d='M-10,-4V-10H-4M4,-10H10V-4M10,4V10H4M-4,10H-10V4'/></svg>" +
        (c_s.ruolo === "spia" ? "cella spiata" : "cella osservata") + "</span>" +
        (c_s.ruolo === "spia" ? "" : "<span><svg viewBox='-12 -12 24 24'><circle class='eco' r='5'/><circle class='eco' r='10'/></svg>movimento</span>"));
}

(function () {
    var iride = new Image();
    iride.onload = function () {
        c_occhi = {
            centro: c_occhio_di_caratteri(iride, 0, 0, 1), alto: c_occhio_di_caratteri(iride, 17, -5, 1),
            basso: c_occhio_di_caratteri(iride, 17, 7, 1), meta: c_occhio_di_caratteri(iride, 8, 3, .45),
            chiuso: c_occhio_di_caratteri(iride, 0, 0, .03)
        };
        if (c_s.fase === "comunicato" && c_e_prigioniero()) $("#comunicato .com-occhio").text(c_occhi.centro);
    };
    iride.src = "img/iride.png";
})();

// un passo ogni 90 millisecondi: l'occhio si muove
function c_avvia_terminale() {
    var occhio = $("#comunicato .com-occhio").removeData("posa"), passo = 0;
    function guarda() {
        if (!c_occhi) return;
        var t = passo % 78; // circa 7 secondi
        var posa = t < 14 ? "centro" : t === 14 || t === 16 ? "meta" : t === 15 ? "chiuso" : t < 38 ? "alto" : t < 60 ? "basso"
            : t === 60 || t === 62 ? "meta" : t === 61 ? "chiuso" : "centro";
        if (occhio.data("posa") === posa) return; // si ridisegna solo quando lo sguardo cambia
        occhio.data("posa", posa).text(c_occhi[posa]);
    }
    guarda();
    if (c_senza_movimento()) return;
    c_intervallo_terminale = setInterval(function () { passo++; guarda(); }, 90);
}

// le righe compaiono lettera dopo lettera, appena il segnale si è agganciato; in 4,5 secondi è tutto scritto.
// La parte ancora da scrivere c'è già, invisibile: così le righe non si spostano
function c_scrivi_partito(righe) {
    // con poche voci c'è più spazio: caratteri più grandi
    $("#comunicato .com-terminale").toggleClass("poche", righe.length <= 5 || !righe.some(function (x) { return x.voce === "Linea aperta" || x.voce === "Ordine"; }));
    var pezzi = righe.map(function (x) {
        var testo = (x.segno ? x.segno + " " : "") + x.testo;
        var p = $("<p class='attesa'>").toggleClass("apertura", !x.voce)
            .append(x.voce ? $("<b>").text(x.voce) : null, $("<span class='com-testo'>")
                .append("<span></span>", $("<span class='com-resto'>").text(testo)))
            .appendTo("#comunicato .com-righe");
        return { p: p, scritto: p.find(".com-testo > span").first(), resto: p.find(".com-resto"), testo: testo };
    });
    var cursore = $("<i class='cursore' aria-hidden='true'>");
    var totale = pezzi.reduce(function (n, x) { return n + x.testo.length; }, 0);
    var passo = Math.min(30, 4500 / totale); // millisecondi per lettera
    var inizio = Date.now() + 900;
    function scrivi(lettere) {
        var restano = lettere;
        pezzi.forEach(function (x) {
            var n = Math.max(0, Math.min(x.testo.length, restano));
            var qui = restano >= 0 && (restano < x.testo.length || x === pezzi[pezzi.length - 1]);
            restano -= x.testo.length;
            x.p.toggleClass("attesa", n === 0);
            x.scritto.text(x.testo.slice(0, n));
            x.resto.text(x.testo.slice(n));
            if (qui) x.scritto.after(cursore);
        });
    }
    if (c_senza_movimento()) return scrivi(totale);
    scrivi(0);
    c_intervallo_comunicato = setInterval(function () {
        var lettere = Math.floor((Date.now() - inizio) / passo);
        scrivi(Math.min(totale, lettere));
        if (lettere >= totale) clearInterval(c_intervallo_comunicato);
    }, 30);
}

// L'atto letto dal Partito: prima l'azione scelta, poi che cosa ne è seguito
function c_righe_partito(d) {
    var righe = [];
    // segno: un piccolo disegno fatto di caratteri, che la voce non legge
    function riga(voce, testo, segno) { righe.push({ voce: voce, testo: testo, segno: segno }); }
    var passati = d.frammenti > 0 ? c_testo_frammenti(d.frammenti) : "frammenti";
    if (typeof d.destinatario === "number") passati += " a " + c_prigioniero(d.destinatario).nome;

    riga("", c_prigioniero(c_s.numero).nome + ", il Partito ti parla.");
    if (d.azione !== undefined) {
        riga("Azione scelta", d.azione === "obbedire" ? "Obbedire."
            : d.azione === "passare" ? "Passare " + passati + "."
            : d.azione === "ricostruire" ? "Ricostruire un ricordo proibito." : "Nessuna.");
    }
    if (c_s.ruolo === "informatore") riga("Condotta", c_testo_grazie(d));
    else if (d.visto === true) {
        riga("Condotta", d.azione === "obbedire" ? "Il Partito ti ha visto obbedire. È ciò che si aspetta da te."
            : d.azione === "passare" || d.azione === "ricostruire" ? "Il Partito ti ha visto. Il gesto è stato interrotto."
            : "Il Partito ti ha visto.");
    }
    else if (d.visto === false) riga("Condotta", "Nessuno ti ha visto, questa volta.");
    var arrivi = [];
    if (d.bigliettini > 0) arrivi.push(d.bigliettini + (d.bigliettini === 1 ? " bigliettino" : " bigliettini"));
    if (d.ricevuti > 0) arrivi.push(c_testo_frammenti(d.ricevuti));
    if (arrivi.length) riga("Arrivi in cella", arrivi.join(" e ") + ".");
    if (typeof d.marchi === "number") riga("Marchi", d.marchi > 0 ? d.marchi + " a tuo carico." : "Nessuno a tuo carico.",
        "[X]".repeat(d.marchi) + "[ ]".repeat(Math.max(0, 2 - d.marchi)));
    if (d.memoria) riga("Memoria proibita", c_testo_parti(d.memoria),
        c_barra(d.memoria.dopo, d.memoria.totale));
    if (d.linea) {
        var chi = typeof d.linea.accusato === "number" ? c_prigioniero(d.linea.accusato).nome : null;
        riga("Linea aperta", chi === null || d.linea.esito === "nessuno" ? "Nessuna accusa. Il Partito ha ascoltato."
            : "Avete accusato " + chi + ". " + (d.linea.esito === "informatore"
                ? "Era dalla parte del Partito, e ora lo serve alla luce del sole." : "Nessun legame col Partito è emerso."));
    }
    if (d.ordine) riga("Ordine", c_testo_ordine(d.ordine) + ". In vigore da questo momento.");
    return righe;
}

// all'Informatore niente è vietato: il Partito lo ringrazia, qualunque cosa abbia fatto.
// Se risulta visto in un gesto vietato, in quel round era ancora Leale: è appena stato convertito
function c_testo_grazie(d) {
    if (d.visto === true && (d.azione === "passare" || d.azione === "ricostruire")) {
        return "Il Partito ti ha visto e ha interrotto il gesto. Ora stai dalla sua parte: ti ringrazia.";
    }
    return "Il Partito ti ringrazia. " + (d.azione === "obbedire" ? "La tua obbedienza lavora per noi."
        : d.azione === "passare" ? "Ciò che passi agli altri lavora per noi."
        : d.azione === "ricostruire" ? "Sappiamo da che parte stai, anche quando ricostruisci."
        : "Conta sulla tua fedeltà.");
}

// la Memoria per i Prigionieri: che cosa è cambiato, mai per mano di chi (GDD, Fase 4: nessuno sa chi ha fatto cosa)
function c_testo_parti(m) {
    var diff = typeof m.prima === "number" ? m.dopo - m.prima : null, n = Math.abs(diff);
    var ora = m.dopo + (m.dopo === 1 ? " parte" : " parti") + " su " + m.totale + ".";
    if (diff === null) return ora;
    if (diff === 0) return "Nessun cambiamento: " + ora;
    return (n === 1 ? "È stata " + (diff > 0 ? "aggiunta" : "cancellata") + " una parte."
        : "Sono state " + (diff > 0 ? "aggiunte " : "cancellate ") + n + " parti.") + " Ora " + (m.dopo === 1 ? "è " : "sono ") + m.dopo + " su " + m.totale + ".";
}

// "3 pezzi su 6, uno in più"
function c_testo_memoria(m) {
    var diff = typeof m.prima === "number" ? m.dopo - m.prima : null;
    return m.dopo + (m.dopo === 1 ? " pezzo su " : " pezzi su ") + m.totale +
        (diff === null ? "" : diff === 0 ? ", invariata" : ", " + (Math.abs(diff) === 1 ? "uno" : Math.abs(diff)) +
            (diff > 0 ? " in più" : " in meno"));
}

function c_testo_ordine(o) {
    return c_NOMI_ORDINI[o.tipo] + (typeof o.cella === "number" ? " sulla cella " + c_nome_colore(o.cella) : "");
}

// riga del rapporto di servizio: un testo oppure una lista di celle; segno: un disegno fatto di caratteri
function c_voce_tabella(nome, testo, celle, segno) { return { nome: nome, testo: testo || "", celle: celle || [], segno: segno }; }

// la stessa riga, pronta per il terminale
function c_riga_servizio(r) {
    var testo = r.celle.map(function (n) { return c_prigioniero(n).nome; }).join(", ") || r.testo || (/^(Cell|Azione)/.test(r.nome) ? "nessuna" : "nessuno");
    return { voce: r.nome, testo: c_maiuscola(testo) + ".", segno: r.segno };
}

// una barra fatta di caratteri: [###...]
function c_barra(pieni, totale) { return "[" + "#".repeat(pieni) + ".".repeat(Math.max(0, totale - pieni)) + "]"; }

// le righe comuni a Guardiano e Spia
function c_voce_linea(linea) {
    if (!linea) return c_voce_tabella("Linea aperta", "non convocata");
    var chi = typeof linea.accusato === "number" ? c_prigioniero(linea.accusato).nome : null;
    return c_voce_tabella("Linea aperta", chi === null || linea.esito === "nessuno" ? "nessuna accusa"
        : "voto su " + chi + (linea.esito === "informatore" ? ": smascheramento" : ": nessun legame col Partito"));
}

function c_righe_guardiano(d) {
    var v = d.vigilanza, diff = v && typeof v.prima === "number" ? v.dopo - v.prima : 0;
    return [
        c_voce_tabella("Celle osservate", "", d.osservate),
        c_voce_tabella("Movimenti dai sensori", "", d.sensori),
        c_voce_tabella("Vigilanza", v ? v.dopo + (v.dopo === 1 ? " punto" : " punti") +
            (diff ? " (" + (diff > 0 ? "+" : "−") + Math.abs(diff) + ")" : "") : "", [],
            v && c_s.vigilanzaIniziale <= 16 ? c_barra(v.dopo, c_s.vigilanzaIniziale || v.dopo) : ""),
        c_voce_tabella("Memoria", d.memoria ? c_testo_memoria(d.memoria) : "", [], d.memoria && c_barra(d.memoria.dopo, d.memoria.totale)),
        c_voce_tabella("Messaggi spie", d.messaggi > 0 ? d.messaggi + ", da decifrare" : ""),
        c_voce_linea(d.linea),
        c_voce_tabella("Ordine emesso", d.ordine ? c_testo_ordine(d.ordine) : "")
    ];
}

function c_righe_spia(d) {
    var s = d.spiata;
    return [
        c_voce_tabella("Cella spiata", "", s && typeof s.cella === "number" ? [s.cella] : []),
        c_voce_tabella("Azione vista", s ? c_NOMI_AZIONI[s.azione] : ""),
        c_voce_tabella("Memoria", d.memoria ? c_testo_memoria(d.memoria) : "", [], d.memoria && c_barra(d.memoria.dopo, d.memoria.totale)),
        c_voce_linea(d.linea),
        c_voce_tabella("Ordine in vigore", d.ordine ? c_testo_ordine(d.ordine) : "")
    ];
}


//----------------------------------------------------------------------------------
// FUNZIONI: scene animate (dentro O1)
// Gli elementi vivono tutti dentro #o1: quando l'evento si chiude spariscono,
// e con loro le animazioni. Non servono altri timer. I tempi sono in secondi.

function c_anima(nodo, passi, inizio, durata, curva, fill) {
    return nodo[0].animate(passi,
        { delay: inizio * 1000, duration: durata * 1000, easing: curva || "linear", fill: fill || "both" });
}

// base comune: la cella inquadrata da una "cinepresa", bande da film e dissolvenze.
// monta(scena, camera) aggiunge il resto. "netta": si apre senza dissolvenza, e la cella sotto non si vede mai
function c_scena(nome, monta, netta) {
    return {
        durata: c_DURATA_SCENA, tipo: "azione", monta: monta,
        disegna: function (el) {
            var fine = this.durata / 1000;
            var scena = $("<div class='filmato'>").addClass(nome).toggleClass("caldo", c_s.ruolo === "informatore");
            var camera = $("<div class='camera' aria-hidden='true'>").append("<div class='stanza'>").appendTo(scena);
            c_prepara_pila(camera, c_frammenti_prima());
            camera.append($("<div>").append(c_copia_poster()));
            scena.append("<i class='banda su' aria-hidden='true'></i><i class='banda giu' aria-hidden='true'></i>")
                .appendTo(el);
            this.monta(scena, camera);
            if (!netta) c_anima(scena, [{ opacity: 0 }, { opacity: 1 }], 0, .3, "ease-out");
            c_anima(scena, [{ opacity: 1 }, { opacity: 0 }], fine - .3, .3, "ease-in", "forwards");
            if (c_senza_movimento()) return;
            c_anima(scena.find(".banda.su"), [{ transform: "translateY(-100%)" }, { transform: "none" }], 0, .6, "ease-out");
            c_anima(scena.find(".banda.giu"), [{ transform: "translateY(100%)" }, { transform: "none" }], 0, .6, "ease-out");
        }
    };
}

// ---------- La pila di floppy sulla mensola ----------
// Nello sfondo è dipinta una pila di 4: con 4 o più frammenti resta quella,
// con meno la copre un'immagine della mensola con 3, 2, 1 o nessun floppy

function c_immagine_pila(n) {
    return $("<i class='mensola-pila'>").css("background-position", -150 * (3 - n) + "px 0");
}

// quanti frammenti c'erano prima dell'azione di questo round
function c_frammenti_prima() {
    var p = c_s.usati;
    if (!p) return c_s.inventario.length;
    return p.prima || Math.max(c_s.inventario.length, p.colori.length);
}

function c_prepara_pila(camera, n) {
    var stanza = camera.children(".stanza").empty();
    camera.data("pila", n);
    if (n < 4) stanza.append(c_immagine_pila(n));
}

// un floppy in meno, al secondo "quando" (null = subito)
function c_cala_pila(camera, quando) {
    var n = Math.max(0, camera.data("pila") - 1);
    camera.data("pila", n);
    if (n > 3) return;
    var nodo = c_immagine_pila(n).appendTo(camera.children(".stanza"));
    if (quando !== null) c_anima(nodo, [{ opacity: 0 }, { opacity: 1 }], quando, .001);
}

// i tagli dei pezzi copiati hanno bisogno di un nome nuovo, se no valgono quelli di S2
var c_copie_taglio = 0;
function c_rinomina_tagli(nodo) {
    nodo.find("clipPath").each(function () {
        var vecchio = this.id, nuovo = "taglio-copia-" + (++c_copie_taglio);
        this.id = nuovo;
        nodo.find('[clip-path="url(#' + vecchio + ')"]').attr("clip-path", "url(#" + nuovo + ")");
    });
    return nodo;
}

// il poster com'è adesso, con i pezzi di Memoria. Sparisce con la scena.
// Il nome "manifesto" resta doppio per avere lo stesso stile: vale sempre il primo, quello di S2
function c_copia_poster() {
    var copia = c_rinomina_tagli($("#manifesto").clone());
    copia.find("#iride").removeAttr("id").addClass("iride-scena");
    copia.find("#mandorla").attr("id", "mandorla-scena");
    copia.find('[clip-path="url(#mandorla)"]').attr("clip-path", "url(#mandorla-scena)");
    c_mostra_pezzi(copia, c_poster.mostrati);
    return copia;
}

function c_mostra_pezzi(poster, quanti) {
    poster.find(".pezzo").removeClass("incolla cade").each(function (i) {
        this.style.animationDelay = "";
        this.style.display = i < quanti ? "" : "none";
    });
}

// la cinepresa guarda il punto (x, y) della stanza, ingrandito z volte
function c_inquadra(x, y, z) {
    return "translate(" + (950 - x * z) + "px," + (500 - y * z) + "px) scale(" + z + ")";
}

// la riga dell'esito, in stile terminale
function c_riga_scena(scena, contenuto, inizio) {
    var riga = $("<p class='riga-scena'>").append($("<span aria-hidden='true'>").text("> "), contenuto,
        "<i class='cursore' aria-hidden='true'></i>").appendTo(scena);
    c_anima(riga, c_senza_movimento() ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }],
        inizio, .5, "cubic-bezier(.2,.7,.2,1)");
}

// Passare: la grata dell'aria della cella. La parete è ripresa in primo piano (resa in 3D):
// due viti saltano e la grata si apre come uno sportello, dal condotto arriva la luce del colore
// del vicino, i floppy ci entrano uno dopo l'altro e la grata si richiude.
// La grata è fatta di 28 fotogrammi piccoli, aperti appena si carica il gioco
var c_FOTOGRAMMI_GRATA = 28;
var c_grata = [];
new Image().src = "img/parete.webp?v=3";
new Image().src = "img/parete-luce.webp?v=3";
Promise.all(Array.from({ length: c_FOTOGRAMMI_GRATA }, function (n, i) {
    var img = new Image();
    img.src = "img/grata/" + (i < 10 ? "0" : "") + i + ".webp?v=3";
    return img.decode().then(function () { return img; });
})).then(function (pronti) { c_grata = pronti; })
    .catch(function () {}); // senza i fotogrammi si vede il condotto già aperto

// la grata: chiusa, si apre tra 0,3 e 1 secondi, si richiude tra 3,5 e 4,2 (gli stessi fotogrammi al contrario)
function c_posa_grata(parete) {
    var tela = $("<canvas class='grata' width='1300' height='960'>").appendTo(parete)[0];
    if (!c_grata.length) return;
    var penna = tela.getContext("2d"), ultimo = c_FOTOGRAMMI_GRATA - 1, mostrato = -1;
    function mostra(i) {
        if (i === mostrato) return;
        mostrato = i;
        penna.clearRect(0, 0, 1300, 960);
        penna.drawImage(c_grata[i], 0, 0);
    }
    if (c_senza_movimento()) { mostra(ultimo); return; }
    mostra(0);
    // un'animazione vuota tiene il tempo della scena
    var tempo = c_anima($(tela), [{ opacity: 1 }, { opacity: 1 }], 0, c_DURATA_SCENA / 1000);
    (function avanti() {
        if (!tela.isConnected) return;
        var t = (tempo.currentTime || 0) / 1000;
        var aperta = Math.max(0, Math.min(1, (t - .3) / .7, (4.2 - t) / .7));
        mostra(Math.round(aperta * ultimo));
        requestAnimationFrame(avanti);
    })();
}

// il bigliettino: un foglietto ingiallito e piegato, scritto a mano
var c_FOGLIETTO = "<svg class='lettera' viewBox='0 0 100 76'>" +
    "<path fill='#c6c39a' d='M3 5 40 3 63 5 97 3 98 37 97 60 85 74 55 72 30 74 4 72 5 55 2 38Z'/>" +
    "<path fill='#a9a67f' d='M2 38 98 37 97 60 85 74 55 72 30 74 4 72 5 55Z'/>" +
    "<path fill='none' stroke='#e4e1bd' stroke-width='1.2' d='M3 39 97 38'/>" +
    "<path fill='#837f5c' d='M85 74 87 61 97 60Z'/>" +
    "<g fill='none' stroke='#2c3a31' stroke-width='1.7' stroke-linecap='round'>" +
    "<path d='M12 14q3-4 5 0t6-1q3-3 4 1m6-1q4-3 6 0t7-1m5 1q3-4 5 0t8-1'/>" +
    "<path d='M13 25q4-3 6 0t8 0m5-1q2-4 5 0t5 1q3-4 5-1t9 0'/>" +
    "<path d='M12 50q3-4 6 0t9-1m6 1q3-3 5 0t6-1m6 1q3-4 6-1t9 0'/>" +
    "<path d='M14 61q3-3 5 0t7-1q4-3 5 1m7 0q4-3 8 0'/></g>" +
    "<path fill='#6f5b30' opacity='.22' d='M64 14q13-6 18 5t-8 13q-13-1-10-18Z'/>" +
    "<path fill='none' stroke='#121a14' stroke-width='1.6' d='M3 5 40 3 63 5 97 3 98 37 97 60 85 74 55 72 30 74 4 72 5 55 2 38Z'/></svg>";

// un floppy o il bigliettino, da far entrare nel condotto
function c_oggetto_condotto(cosa) {
    var o = $("<div class='in-condotto'>");
    if (cosa !== "biglietto") return o.append(c_floppy(cosa));
    return o.addClass("foglietto").append(c_FOGLIETTO);
}

// dove sta un oggetto davanti alla parete: x e y sul piano della parete, z verso chi guarda,
// piega 90 = disteso (la prospettiva è la stessa del render, vedi .condotto nel CSS)
function c_nello_spazio(x, y, z, piega, giro) {
    return "translate3d(" + x + "px," + y + "px," + z + "px) rotateX(" + piega + "deg) rotate(" + giro + "deg)";
}

function c_scena_passare(destinatario, quanti) {
    var p = c_s.usati;
    // senza memoria (per esempio dopo una riconnessione): floppy del proprio colore
    if (!p || p.colori.length !== quanti) p = { colori: [], biglietto: false };
    var oggetti = [];
    for (var i = 0; i < Math.min(quanti, 14); i++) oggetti.push(p.colori[i] || c_s.colore);
    if (p.biglietto) oggetti.push("biglietto");
    // chi riceve si capisce dal colore della luce e dalla riga di testo: la grata è una sola
    var chi = c_prigioniero(destinatario);

    return c_scena("scena-passare", function (scena, camera) {
        var ferma = c_senza_movimento();
        var DURATA = c_DURATA_SCENA / 1000;
        var FONDO = 606; // il fondo del condotto

        // la cella resta coperta dalla parete: si vede solo in "Sei stato visto", dopo il taglio,
        // con sulla mensola già i soli floppy rimasti
        if (camera.data("pila") < quanti) c_prepara_pila(camera, quanti);
        for (var q = 0; q < quanti; q++) c_cala_pila(camera, null);
        camera.css("transform", c_inquadra(700, 390, 1.82));

        var parete = $("<div class='primo-piano parete' aria-hidden='true'>")
            .insertBefore(scena.find(".banda").first());
        $("<i class='parete-fondo'>").appendTo(parete);
        var luce = $("<i class='parete-luce'>").addClass("c-" + chi.colore).appendTo(parete);
        c_posa_grata(parete); // sotto i floppy, che passano davanti allo sportello
        var condotto = $("<div class='condotto'>").appendTo(parete);

        if (ferma) luce.css("opacity", 1);
        else {
            // si apre dal nero, già sulla parete
            c_anima($("<i class='parete-velo'>").appendTo(parete), [{ opacity: 1 }, { opacity: 0 }], 0, .3, "ease-out");
            c_anima(parete, [{ transform: "scale(1.07)", easing: "cubic-bezier(.2,.6,.3,1)" },
                { transform: "scale(1)", offset: .2 }, { transform: "scale(1.03)" }], 0, DURATA);
            // prima la luce filtra appena tra le lamelle, poi il condotto si illumina
            c_anima(luce, [{ opacity: 0 }, { opacity: .45, offset: .05 }, { opacity: .45, offset: .1 },
                { opacity: 1, offset: .21 }, { opacity: 1, offset: .7 }, { opacity: .45, offset: .81 },
                { opacity: 0, offset: .88 }, { opacity: 0 }], 0, DURATA);
        }

        // passano tra 1,1 e 3,5 secondi: più sono, più sono ravvicinati
        var intervallo = oggetti.length > 1 ? Math.min(.45, 1.1 / (oggetti.length - 1)) : 0;
        var durata = Math.min(2.2, 2.4 - intervallo * (oggetti.length - 1));
        var caso = c_generatore(quanti + 7);
        oggetti.forEach(function (cosa, i) {
            var o = c_oggetto_condotto(cosa).appendTo(condotto);
            if (ferma) { // in fila davanti alla parete, sotto il condotto
                var x = 950 + (i - (oggetti.length - 1) / 2) * Math.min(178, 1000 / oggetti.length);
                o.css({ opacity: 1, transform: c_nello_spazio(x, 716, 0, 10, i % 2 ? 4 : -4) });
                return;
            }
            // uno a sinistra, uno a destra, uno al centro: così non si coprono
            var lato = (oggetti.length > 1 ? [-70, 70, 0][i % 3] : 0) + (caso() - .5) * 16,
                storto = (caso() - .5) * 18;
            var buio = "brightness(1)";
            c_anima(o, [
                // sale dal basso, mostra l'etichetta, si inclina ed entra scivolando sul fondo
                { offset: 0, opacity: 0, filter: buio, transform: c_nello_spazio(950 + lato * 1.7, 800, 330, 6, storto * 2) },
                { offset: .03, opacity: 1 },
                { offset: .28, filter: buio, transform: c_nello_spazio(950 + lato * 1.3, 664, 225, 12, storto) },
                { offset: .5, filter: buio, transform: c_nello_spazio(950 + lato, 598, 110, 70, storto * .5) },
                { offset: .64, filter: buio, transform: c_nello_spazio(950 + lato * .75, FONDO, -20, 90, storto * .3) },
                { offset: .86, opacity: 1 },
                { offset: 1, opacity: 0, filter: "brightness(.2)", transform: c_nello_spazio(950 + lato * .4, FONDO, -420, 90, 0) }
            ], 1.1 + i * intervallo, durata);
        });

        var testo = $("<span>").append(quanti + (quanti === 1 ? " frammento a " : " frammenti a "),
            c_nome_pallino(destinatario));
        c_riga_scena(scena, testo, ferma ? .6 : 3.4);
    }, true);
}

// sguardo dell'iride nella copia del poster: da dove era a (x, y), in "durata" secondi
function c_guarda(camera, da, x, y, inizio, durata) {
    var iride = camera.find(".iride-scena");
    c_anima(iride, [{ transform: da || getComputedStyle(iride[0]).transform },
        { transform: "translate(" + x + "px," + y + "px)" }], inizio, durata, "cubic-bezier(.3,0,.2,1)", "forwards");
}

// Obbedire: due scene diverse. La cinepresa va su un oggetto della cella, poi un primo piano disegnato
function c_scena_obbedire() {
    return c_s.ruolo === "informatore" ? c_scena_convincersi() : c_scena_copiare();
}

// la cinepresa scende sul punto (x, y) della cella e il primo piano appare in dissolvenza.
// Gli ingrandimenti crescono in proporzione, così il movimento è regolare
function c_avvicina(scena, camera, x, y, primo) {
    primo.attr("aria-hidden", "true").insertBefore(scena.find(".banda").first());
    if (c_senza_movimento()) return;
    var z0 = 1.15, z1 = 4, passi = [];
    var sx = 950 + (x - 950) * z0, sy = 500 + (y - 500) * z0; // dove si vede il punto all'inizio
    for (var k = 0; k <= 30; k++) {
        var t = k / 30, u = t * t * (3 - 2 * t), z = z0 * Math.pow(z1 / z0, u);
        // lo sfondo non deve mai lasciare bordi vuoti
        var tx = Math.min(0, Math.max(1900 * (1 - z), sx + (950 - sx) * u - x * z));
        var ty = Math.min(0, Math.max(1000 * (1 - z), sy + (500 - sy) * u - y * z));
        passi.push({ transform: "translate(" + tx + "px," + ty + "px) scale(" + z + ")" });
    }
    c_anima(camera, passi, 0, .92);
    c_anima(primo, [{ opacity: 0 }, { opacity: 1 }], .68, .26, "ease-in-out");
    c_anima(primo, [{ transform: "scale(1.07)", easing: "cubic-bezier(.2,.6,.3,1)" },
        { transform: "scale(1)", offset: .15 }, { transform: "scale(1.022)" }], .68, c_DURATA_SCENA / 1000 - .68);
}

// ---------- Obbedire: il prigioniero copia la frase ----------

// corsivo a un solo tratto, per la frase "Il Partito vede.". La riga di base è y = 0, le minuscole sono alte 40.
// Le lettere legate partono in (0,-10) e finiscono in (larghezza,-10)
var c_LETTERE = {
    a: "C8,-28 20,-41 31,-36 C22,-43 6,-34 5,-17 C4,-2 14,2 21,-5 C27,-12 29,-28 32,-39 C29,-22 26,-4 32,-1 C36,1 41,-5 45,-10",
    r: "C5,-18 9,-29 11,-41 C14,-35 19,-36 27,-39 C25,-28 21,-13 23,-5 C25,2 32,-1 36,-10",
    t: "C9,-24 18,-46 22,-66 C19,-46 13,-20 15,-8 C17,3 27,1 34,-10",
    i: "C5,-18 10,-29 13,-40 C11,-28 7,-13 9,-5 C11,3 20,-1 26,-10",
    o: "C4,-28 12,-40 23,-39 C9,-40 4,-25 5,-14 C6,3 25,3 28,-14 C31,-29 27,-39 22,-39 C19,-32 28,-27 42,-30",
    v: "C4,-23 8,-40 13,-39 C19,-37 13,-18 15,-8 C18,4 29,-1 33,-15 C37,-25 35,-35 33,-39 C33,-30 38,-28 46,-30",
    e: "C10,-13 26,-21 27,-32 C28,-42 14,-43 9,-28 C4,-14 7,-1 18,-1 C26,-1 32,-6 36,-10",
    ev: "C10,-30 22,-28 26,-35 C24,-43 14,-41 9,-28 C4,-14 7,-1 18,-1 C26,-1 32,-6 36,-10", // la "e" dopo la "v"
    d: "C8,-28 20,-41 31,-36 C22,-43 6,-34 5,-17 C4,-2 14,2 21,-5 C30,-17 36,-54 40,-76 C37,-50 27,-10 32,-3 C36,2 42,-4 46,-10"
};
// i tratti nell'ordine in cui li fa la penna: [dove inizia, disegno]
var c_FRASE = [
    [0, "M6,-72 C15,-77 29,-75 40,-78"], [0, "M25,-74 C22,-52 18,-25 15,-3"], [0, "M2,-2 C12,-4 21,0 31,-3"],
    [48, "M0,-10 C14,-24 29,-58 25,-72 C21,-86 11,-70 10,-42 C9,-14 11,0 20,-1 C26,-2 30,-6 34,-10"],
    [116, "M19,-74 C17,-52 13,-23 10,0"], [116, "M3,-62 C13,-81 47,-83 46,-63 C45,-46 29,-39 14,-41"],
    [164, "M0,-10 " + c_LETTERE.a], [209, c_LETTERE.r], [245, c_LETTERE.t], [279, c_LETTERE.i], [305, c_LETTERE.t],
    [339, c_LETTERE.o], [245, "M7,-45 C16,-46 25,-47 34,-49"], [305, "M7,-45 C16,-46 25,-47 34,-49"], [279, "M16,-55 L18,-57"],
    [415, "M0,-10 " + c_LETTERE.v], [461, c_LETTERE.ev], [497, c_LETTERE.d], [543, c_LETTERE.e], [586, "M4,-3 L6,-2"]
];

// i tratti di una parola legata diventano un disegno solo
function c_tratti_frase(frase) {
    var tratti = [], legata = null;
    frase.forEach(function (t) {
        var x = t[0], d = t[1].replace(/(-?\d+),(-?\d+)/g, function (tutto, a, b) { return (+a + x) + "," + b; });
        if (d.charAt(0) === "C" && legata !== null) tratti[legata] += " " + d;
        else {
            tratti.push(d);
            if (d.charAt(0) === "M" && t[1].indexOf("M0,-10") === 0) legata = tratti.length - 1;
        }
    });
    return tratti;
}

// il quaderno delle scelte visto da vicino: la stessa pagina della scrivania (un'immagine sola).
// Restituisce il foglio su cui si scrive: le righe sono orizzontali
new Image().src = "img/quaderno/dossier-vicino.webp";
function c_disegna_quaderno(svg) {
    c_svg("image", { href: "img/quaderno/dossier-vicino.webp", width: 1900, height: 1000 }, svg);
    return c_svg("g", {}, svg);
}

// ---------- Il quaderno delle scelte: le immagini di scrivania e oggetti, caricate prima ----------
["dossier", "modulo-partito", "busta-dietro", "busta-davanti", "foto-strappata"].forEach(function (nome) {
    new Image().src = "img/quaderno/" + nome + ".webp" + (nome === "dossier" ? "?v=2" : "");
});

// la base comune delle due scene: la cinepresa scende sul quaderno e si vede la pagina da vicino
function c_apri_quaderno(scena, camera) {
    var primo = $("<div class='primo-piano'>");
    c_avvicina(scena, camera, 1541, 571, primo);
    var foglio = c_disegna_quaderno(c_svg("svg", { viewBox: "0 0 1900 1000" }, primo[0]));
    return { primo: primo, foglio: foglio };
}

// una riga della frase copiata: più si va giù, più è storta, stretta e calcata (riga da 0 a 7).
// Le lettere hanno la stessa misura nelle due scene: la frase più lunga deve fermarsi prima del floppy.
// Restituisce i tratti di penna
function c_riga_copiata(foglio, tratti, caso, riga) {
    var k = riga / 7;
    var g = c_svg("g", { fill: "none", stroke: "#1c2420", "stroke-width": 3.9 + 1.1 * k + caso() * .5,
        "stroke-linecap": "round", "stroke-linejoin": "round", opacity: .93,
        transform: "translate(" + (522 + (caso() - .5) * 26 + k * 8) + "," + (216 + riga * 82 + (caso() - .5) * 5) +
            ") rotate(" + ((caso() - .5) * .8 + k * .25) + ") scale(" + .81 * (1 - .09 * k) + "," +
            (.855 - .036 * k) + ") skewX(" +
            (-9 - 7 * k + (caso() - .5) * 3) + ")" }, foglio);
    return tratti.map(function (d) {
        var mosso = d.replace(/(-?\d+),(-?\d+)/g, function (tutto, a, b) {
            var quanto = .5 + 3.6 * k;
            return (+a + (caso() - .5) * quanto).toFixed(1) + "," + (+b + (caso() - .5) * quanto).toFixed(1);
        });
        return c_svg("path", { d: mosso, pathLength: 1 }, g);
    });
}

// i tratti si scrivono uno dopo l'altro. Restituisce quando ha finito e segna in "percorso" dove passa la penna
function c_scrivi(penne, quando, durata, percorso) {
    var lunghezze = penne.map(function (p) { return p.getTotalLength() + 14; }); // 14: la penna che si alza
    var totale = lunghezze.reduce(function (a, b) { return a + b; });
    penne.forEach(function (p, i) {
        var tempo = durata * lunghezze[i] / totale;
        p.style.strokeDasharray = "1 2";
        c_anima($(p), [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: .02 },
            { strokeDashoffset: 0, opacity: 1 }], quando, tempo * (1 - 10 / lunghezze[i]));
        percorso.push({ da: quando, a: quando + tempo * (1 - 10 / lunghezze[i]), tratto: p,
            lungo: lunghezze[i] - 14, matrice: p.getCTM() });
        quando += tempo;
    });
    return quando;
}

// scrive le ultime righe della pagina (le altre ci sono già): una durata per riga, con una pausa per andare a capo
function c_scrivi_righe(primo, righe, durate, pausa) {
    if (c_senza_movimento()) return;
    var quando = .98, percorso = [];
    righe.slice(-durate.length).forEach(function (penne, i) {
        quando = c_scrivi(penne, quando, durate[i], percorso) + pausa;
    });
    c_muovi_penna(primo, percorso);
}

// la penna vera, ripresa dall'alto come la boccetta: la punta segue i tratti, si alza tra uno e l'altro,
// entra dal basso a destra ed esce dalla stessa parte. L'ombra è a parte, così si allontana quando si alza
["penna", "penna-ombra"].forEach(function (nome) { new Image().src = "img/" + nome + ".webp"; });
function c_muovi_penna(primo, percorso) {
    function punto(t, f) { // il punto della pagina a cui è arrivato un tratto (f da 0 a 1)
        var p = t.tratto.getPointAtLength(t.lungo * f), m = t.matrice;
        return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f];
    }
    function tra(p, q, f, alza) { return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, alza]; }
    var ENTRA = .3, ESCE = .42;
    var inizio = percorso[0].da, fine = percorso[percorso.length - 1].a, i = 0;
    var primoPunto = punto(percorso[0], 0), ultimoPunto = punto(percorso[percorso.length - 1], 1);
    function dove(t) { // [x, y, quanto è alzata]
        if (t <= inizio) {
            var e = Math.min(1, (inizio - t) / ENTRA);
            return tra(primoPunto, [primoPunto[0] + 330, primoPunto[1] + 250], e * e, e);
        }
        if (t >= fine) {
            var u = Math.min(1, (t - fine) / ESCE);
            return tra(ultimoPunto, [ultimoPunto[0] + 620, ultimoPunto[1] + 420], u * u, Math.min(1, u * 2));
        }
        i = percorso.findIndex(function (p) { return t < p.a; });
        var ora = percorso[i];
        if (t >= ora.da) return punto(ora, (t - ora.da) / (ora.a - ora.da)).concat(0);
        var prima = percorso[i - 1], f = (t - prima.a) / (ora.da - prima.a);
        return tra(punto(prima, 1), punto(ora, 0), f * f * (3 - 2 * f),
            Math.sin(Math.PI * f) * Math.min(1, (ora.da - prima.a) / .1));
    }
    var da = inizio - ENTRA, durata = fine + ESCE - da, quanti = Math.ceil(durata * 100);
    var penna = [], ombra = [];
    for (var k = 0; k <= quanti; k++) {
        // la media di pochi istanti vicini: la mano è più morbida del segno
        var x = 0, y = 0, alza = 0;
        for (var v = -2; v <= 2; v++) {
            var p = dove(da + durata * k / quanti + v * .004);
            x += p[0] / 5; y += p[1] / 5; alza += p[2] / 5;
        }
        penna.push({ transform: "translate(" + (x - alza * 6).toFixed(1) + "px," + (y - alza * 26).toFixed(1) + "px)" });
        ombra.push({ transform: "translate(" + (x + alza * 14).toFixed(1) + "px," + (y + alza * 20).toFixed(1) + "px)",
            opacity: (1 - alza * .35).toFixed(2) });
    }
    [["penna-ombra", ombra], ["penna", penna]].forEach(function (n) {
        var nodo = $("<div>").addClass("penna").css("background-image", "url(img/" + n[0] + ".webp)").appendTo(primo);
        c_anima(nodo, n[1], da, durata);
        c_anima(nodo, [{ visibility: "visible" }, { visibility: "visible" }], da, durata, "linear", "none");
    });
}

// il floppy del proprio colore posato sulla pagina, senza rimbalzo
function c_posa_floppy(primo, colore, inizio) {
    var floppy = $("<div class='floppy-posato'>").append(c_floppy(colore)).appendTo(primo);
    var posato = { opacity: 1, transform: "rotate(8deg) scale(1)", filter: "drop-shadow(8px 10px 5px rgba(0,0,0,.5))" };
    if (c_senza_movimento()) floppy.css(posato);
    else c_anima(floppy, [
        { opacity: 0, transform: "translate(50px,-56px) rotate(15deg) scale(1.14)",
            filter: "drop-shadow(48px 64px 20px rgba(0,0,0,.18))" },
        { opacity: 1, offset: .3 }, posato], inizio, .65, "cubic-bezier(.25,.6,.3,1)");
    return floppy;
}

// la boccetta d'inchiostro sulla scrivania, ripresa dall'alto. In piedi è un'immagine sola; la caduta sono
// 40 fotogrammi piccoli, aperti appena si carica il gioco: farlo a scena iniziata la bloccherebbe
var c_FOTOGRAMMI_BOCCETTA = 40;
var c_caduta = [];
new Image().src = "img/boccetta-ferma.webp";
Promise.all(Array.from({ length: c_FOTOGRAMMI_BOCCETTA }, function (n, i) {
    var img = new Image();
    img.src = "img/boccetta/" + (i < 10 ? "0" : "") + i + ".webp";
    return img.decode().then(function () { return img; });
})).then(function (pronti) { c_caduta = pronti; })
    .catch(function () {}); // senza i fotogrammi la boccetta resta in piedi

function c_posa_boccetta(primo, cade) { // cade: il secondo in cui comincia a cadere; senza, resta ferma
    var boccetta = $("<div class='boccetta'>").appendTo(primo);
    if (cade === undefined || !c_caduta.length) return;
    var tela = $("<canvas width='720' height='570'>").appendTo(boccetta.addClass("cade"))[0];
    var penna = tela.getContext("2d"), ultimo = c_FOTOGRAMMI_BOCCETTA - 1, mostrato = -1;
    function mostra(i) {
        if (i === mostrato) return;
        mostrato = i;
        penna.clearRect(0, 0, 720, 570);
        penna.drawImage(c_caduta[i], 0, 0);
    }
    if (c_senza_movimento()) { mostra(ultimo); return; }
    mostra(0);
    // un'animazione vuota tiene il tempo della scena: 30 fotogrammi al secondo
    var tempo = c_anima(boccetta, [{ opacity: 1 }, { opacity: 1 }], cade, ultimo / 30);
    (function avanti() {
        if (!tela.isConnected) return;
        mostra(Math.max(0, Math.min(ultimo, Math.floor(((tempo.currentTime || 0) / 1000 - cade) * 30))));
        requestAnimationFrame(avanti);
    })();
}

// il prigioniero copia la frase finché la pagina è piena, poi ci posano sopra il frammento
function c_scena_copiare() {
    var colore = c_s.colore;
    return c_scena("scena-copiare", function (scena, camera) {
        var ferma = c_senza_movimento();
        var q = c_apri_quaderno(scena, camera);

        var caso = c_generatore(1984);
        var tratti = c_tratti_frase(c_FRASE);
        var righe = [0, 1, 2, 3, 4, 5, 6, 7].map(function (riga) {
            return c_riga_copiata(q.foglio, tratti, caso, riga);
        });

        c_posa_floppy(q.primo, colore, 3.28);
        c_posa_boccetta(q.primo); // resta ferma
        c_scrivi_righe(q.primo, righe, [.66, .53, .46, .44], .12); // ogni riga più in fretta di quella prima
        c_riga_scena(scena, $("<span>").append("+1 frammento ", c_pallino(colore), $("<span>").text(colore)),
            ferma ? .6 : 3.7);
    });
}

// ---------- Obbedire: l'informatore scrive la sua frase, e l'inchiostro sporca il floppy ----------

// "Io vedo per il Partito.", con le lettere della prima frase e la "p" in più
function c_frase_nuova() {
    function sposta(tratti, di) { return tratti.map(function (t) { return [t[0] + di, t[1]]; }); }
    var p = "C5,-18 10,-30 13,-40 C11,-22 7,4 4,28 C7,4 10,-20 14,-30 C20,-43 34,-41 33,-24 C32,-7 20,2 10,-4 C20,0 30,-3 36,-10";
    return [].concat(
        c_FRASE.slice(0, 3), [[48, "M0,-10 " + c_LETTERE.o]],
        [[120, "M0,-10 " + c_LETTERE.v], [166, c_LETTERE.ev], [202, c_LETTERE.d], [248, c_LETTERE.o]],
        [[320, "M0,-10 " + p], [356, c_LETTERE.e], [392, c_LETTERE.r]],
        [[458, "M0,-10 " + c_LETTERE.i], [484, c_FRASE[3][1].replace("M0,-10 ", "")], [458, "M16,-55 L18,-57"]],
        sposta(c_FRASE.slice(4, 15), 432), // "Partito"
        [[818, "M4,-3 L6,-2"]]);
}

// la stessa pagina del prigioniero, ma la frase è un'altra fin dalla prima riga
function c_scena_convincersi() {
    var colore = c_s.colore;
    return c_scena("scena-convincersi", function (scena, camera) {
        var ferma = c_senza_movimento();
        var q = c_apri_quaderno(scena, camera);

        var caso = c_generatore(1984);
        var tratti = c_tratti_frase(c_frase_nuova());
        var righe = [0, 1, 2, 3, 4, 5, 6, 7].map(function (riga) {
            return c_riga_copiata(q.foglio, tratti, caso, riga);
        });

        c_posa_floppy(q.primo, colore, 2.42);
        c_posa_boccetta(q.primo, 3.1);
        c_scrivi_righe(q.primo, righe, [.48, .38, .32, .29], .1);

        c_riga_scena(scena, $("<span>").append("+1 frammento contaminato ", c_pallino(colore), $("<span>").text(colore)),
            ferma ? .6 : 3.9);
    });
}

// ---------- Ricostruire ----------

// un pezzo di Memoria staccato dal poster: stessa sagoma e stessa immagine.
// Con transform "none" sta esattamente al suo posto
function c_pezzo_volante(indice, dove) {
    var originale = c_poster.pezzi[indice];
    var nodo = $("<div class='pezzo-volante'><svg id='manifesto' viewBox='0 0 1900 1000'></svg></div>");
    var g = $(originale).clone();
    nodo.find("svg").append(g);
    c_rinomina_tagli(nodo);
    g.removeClass("incolla cade").css({ display: "", animationDelay: "" });
    var punti = $(originale).find(".carta").attr("points").trim().split(" ").map(function (p) {
        return p.split(",").map(Number);
    });
    // il centro della carta: ci si ruota e si rimpicciolisce intorno
    var centro = [0, 1].map(function (k) {
        var v = punti.map(function (p) { return p[k]; });
        return (Math.min.apply(null, v) + Math.max.apply(null, v)) / 2;
    });
    nodo.css("transform-origin", centro[0] + "px " + centro[1] + "px").appendTo(dove);
    return { nodo: nodo, x: centro[0], y: centro[1] };
}

// il centro porta il pezzo in (x, y)
function c_posa_pezzo(pezzo, x, y, gradi, scala) {
    return "translate(" + (x - pezzo.x) + "px," + (y - pezzo.y) + "px) rotate(" + gradi + "deg) scale(" + scala + ")";
}

var c_FUSIONE = { x: 720, y: 385 }; // il punto della stanza dove i floppy diventano carta

// Ricostruire: tre floppy girano insieme, diventano un pezzo di carta che va sul poster.
// La Memoria si legge il più tardi possibile: quando la carta parte
// finta: chi è stato visto crede di avercela fatta. Il pezzo si incolla solo nella scena
function c_scena_ricostruire(finta) {
    var p = c_s.usati;
    var colori = p && p.colori.length === 3 ? p.colori : [c_s.colore, c_s.colore, c_s.colore];
    var totali = c_poster.totali;
    var prima = Math.min(c_s.memoriaPrima, totali);
    var posto = Math.min(prima, totali - 1); // dove andrebbe il pezzo nuovo
    var parti = {}, orologio = null, timer = null, mostrata = null, finale = [], aggiunti = [];

    var evento = c_scena("scena-ricostruire", function (scena, camera) {
        var ferma = c_senza_movimento();
        var poster = camera.find("#manifesto");
        c_mostra_pezzi(poster, prima);
        var volo = $("<div>").appendTo(camera);
        parti = { scena: scena, camera: camera, poster: poster, volo: volo, ferma: ferma };

        if (camera.data("pila") < 3) c_prepara_pila(camera, 3);
        colori.forEach(function (colore, i) {
            c_cala_pila(camera, ferma ? null : .4 + i * .12);
            var o = $("<div class='oggetto-volo'>").append(c_floppy(colore)).appendTo(volo);
            var angolo = -Math.PI / 2 + i * 2 * Math.PI / 3;
            if (ferma) {
                o.css({ opacity: 1, transform: c_posa(c_FUSIONE.x + (i - 1) * 62, c_FUSIONE.y, (i - 1) * 9, .65, .65) });
                return;
            }
            var parte = .4 + i * .12, giro = 1.15, unione = 2.25, passi = [];
            for (var k = 0; k <= 36; k++) {
                var t = parte + (unione - parte) * k / 36, x, y, a, scala;
                if (t < giro) { // si alza dalla mensola
                    var u = (t - parte) / (giro - parte), v = u * u * (3 - 2 * u), w = 1 - v;
                    x = w * w * 300 + 2 * v * w * 430 + v * v * (c_FUSIONE.x + 115 * Math.cos(angolo));
                    y = w * w * 470 + 2 * v * w * 200 + v * v * (c_FUSIONE.y + 115 * Math.sin(angolo));
                    a = -12 * w;
                    scala = 1 - .2 * v;
                }
                else { // gira e si stringe, sempre più veloce
                    var g = (t - giro) / (unione - giro), r = 115 * (1 - g * g * g);
                    x = c_FUSIONE.x + r * Math.cos(angolo + 7 * g * g);
                    y = c_FUSIONE.y + r * Math.sin(angolo + 7 * g * g);
                    a = 40 * g * g;
                    scala = .8 - .45 * g * g;
                }
                passi.push({ offset: k / 36, opacity: k ? 1 : 0, transform: c_posa(x, y, a, scala, scala) });
            }
            c_anima(o, passi, parte, unione - parte);
            c_anima(o, [{ opacity: 1 }, { opacity: 0 }], 2.15, .15, "linear", "forwards");
        });

        if (totali > 1) {
            var pezzo = c_pezzo_volante(posto, volo);
            parti.pezzo = pezzo;
            if (ferma) pezzo.nodo.css({ opacity: 0 });
            else {
                c_anima(pezzo.nodo, [
                    { opacity: 0, transform: c_posa_pezzo(pezzo, c_FUSIONE.x, c_FUSIONE.y, -40, .2) },
                    { opacity: 1, transform: c_posa_pezzo(pezzo, c_FUSIONE.x, c_FUSIONE.y, -10, 1.15), offset: .7 },
                    { opacity: 1, transform: c_posa_pezzo(pezzo, c_FUSIONE.x, c_FUSIONE.y, -14, 1.05) }],
                    2.1, .35, "ease-out");
            }
        }

        if (ferma) camera.css("transform", c_inquadra(940, 410, 1.5));
        else {
            c_anima(camera, [
                { transform: c_inquadra(655, 480, 1.45), easing: "cubic-bezier(.45,0,.2,1)" },
                { transform: c_inquadra(700, 415, 1.6), offset: .25, easing: "ease-in-out" },
                { transform: c_inquadra(730, 400, 1.75), offset: .48, easing: "cubic-bezier(.45,0,.2,1)" },
                { transform: c_inquadra(1100, 410, 1.7), offset: .66, easing: "ease-out" },
                { transform: c_inquadra(1115, 408, 1.76) }], 0, c_DURATA_SCENA / 1000);
        }
    });

    function anima(nodo, passi, inizio, durata, curva, fill) {
        var a = c_anima(nodo, passi, inizio, durata, curva, fill || "forwards");
        finale.push(a);
        return a;
    }

    // la seconda parte, secondo la Memoria di adesso
    function concludi() {
        if (!parti.scena[0].isConnected) return;
        var ferma = parti.ferma, poster = parti.poster, pezzo = parti.pezzo;
        var memoria = finta ? Math.min(prima + 1, totali) : c_s.memoria;
        var ora = Math.min(memoria, totali);
        mostrata = c_s.memoria;
        // se era già stata costruita (Memoria arrivata in ritardo) si rifà da capo
        finale.forEach(function (a) { a.cancel(); });
        aggiunti.forEach(function (n) { n.remove(); });
        finale = [];
        aggiunti = [];
        parti.scena.find(".riga-scena").remove();
        c_mostra_pezzi(poster, prima);

        // S2 è coperta: si porta subito allo stato nuovo, così dopo non si rivede il cambio
        if (!finta) {
            c_poster.anima = false;
            if (c_poster.totali === totali) c_muovi_pezzi(ora, false);
        }

        var copie = poster.find(".pezzo");
        function nuovo(indice) {
            var copia = c_pezzo_volante(indice, parti.volo);
            aggiunti.push(copia.nodo);
            return copia;
        }
        function accendi(da, a, inizio) { // pezzi in più: compaiono al loro posto
            for (var i = da; i < a; i++) {
                copie[i].style.display = "";
                anima($(copie[i]), [{ opacity: 0 }, { opacity: 1 }], inizio, .3, "ease-out", "both");
            }
        }

        if (ferma) {
            for (var i = ora; i < prima; i++) {
                anima($(copie[i]).css("display", ""), [{ opacity: 1 }, { opacity: 0 }], 1.4, .6, "linear", "both");
            }
            accendi(prima, ora, 1.4);
        }
        else if (pezzo) {
            var c = c_FUSIONE, partenza = c_posa_pezzo(pezzo, c.x, c.y, -14, 1.05);
            var mezzo = c_posa_pezzo(pezzo, (c.x + pezzo.x) / 2, Math.min(c.y, pezzo.y) - 90, 12, 1.2);
            var sale = ora > prima;
            var arrivo = sale ? "none" : c_posa_pezzo(pezzo, pezzo.x - 7, pezzo.y - 5, -6, 1.08);
            anima(pezzo.nodo, [{ opacity: 1, transform: partenza, easing: "ease-in" },
                { opacity: 1, transform: mezzo, offset: .5, easing: "ease-out" },
                { opacity: 1, transform: arrivo }], 2.45, .75);
            if (sale) { // si incolla, con un piccolo colpo
                anima(pezzo.nodo, [{ transform: "scale(1.09)" }, { transform: "scale(.97)" }, { transform: "none" }],
                    3.2, .28, "ease-out");
                accendi(prima + 1, ora, 3.25);
            }
            else if (ora === prima) { // non si attacca: si dissolve sulla superficie
                anima(pezzo.nodo, [{ opacity: 1, transform: arrivo },
                    { opacity: 0, transform: c_posa_pezzo(pezzo, pezzo.x, pezzo.y, 0, 1.02) }], 3.25, .7, "ease-in-out");
            }
            else { // si sbriciola e cade, e con lei i pezzi che si staccano
                anima(pezzo.nodo, [{ opacity: 0 }, { opacity: 0 }], 3.35, .01);
                [[-1, -55, 250], [0, 8, 320], [1, 60, 270]].forEach(function (s, k) {
                    var scheggia = nuovo(posto);
                    var angolo = k * 2 * Math.PI / 3, a = angolo + 2 * Math.PI / 3;
                    function punto(t) {
                        return (scheggia.x + 160 * Math.cos(t)) + "px " + (scheggia.y + 160 * Math.sin(t)) + "px";
                    }
                    // ogni scheggia è uno spicchio della stessa carta
                    scheggia.nodo.children().css("clip-path", "polygon(" + scheggia.x + "px " + scheggia.y + "px," +
                        punto(angolo) + "," + punto((angolo + a) / 2) + "," + punto(a) + ")");
                    scheggia.nodo.css("opacity", 0);
                    anima(scheggia.nodo, [{ opacity: 1, transform: arrivo },
                        { opacity: 1, transform: c_posa_pezzo(scheggia, scheggia.x + s[1] * .4, scheggia.y + 30, s[0] * 20, 1.05),
                            offset: .3 },
                        { opacity: 0, transform: c_posa_pezzo(scheggia, scheggia.x + s[1], scheggia.y + s[2], s[1], .7) }],
                        3.35, .85, "ease-in");
                });
                for (var j = ora; j < prima; j++) {
                    var staccato = nuovo(j);
                    copie[j].style.display = "";
                    anima($(copie[j]), [{ opacity: 0 }, { opacity: 0 }], 3.35, .01, "linear", "forwards");
                    staccato.nodo.css("opacity", 0);
                    anima(staccato.nodo, [{ opacity: 1, transform: "none" },
                        { opacity: 1, transform: "translateY(-6px) rotate(6deg)", offset: .2 },
                        { opacity: 0, transform: "translateY(300px) rotate(38deg)" }], 3.35, .95, "ease-in");
                }
            }
        }

        c_riga_scena(parti.scena, $("<span>").text("Memoria " + memoria + " di " + c_s.tessereTotali),
            ferma ? 1.4 : 2.95);
        // tutte le animazioni contano il tempo dall'inizio della scena
        var tempo = orologio ? orologio.currentTime : 0;
        finale.concat(parti.scena.find(".riga-scena")[0].getAnimations()).forEach(function (a) { a.currentTime = tempo; });
    }

    var disegna = evento.disegna;
    evento.disegna = function (el) {
        disegna.call(evento, el);
        evento.inizio = Date.now();
        orologio = c_anima(parti.scena, [{}, {}], 0, c_DURATA_SCENA / 1000);
        timer = setTimeout(concludi, parti.ferma ? 1400 : 2450);
    };
    evento.ridisegna = function () {
        if (mostrata !== null && mostrata !== c_s.memoria) concludi();
    };
    evento.chiudi = function () { clearTimeout(timer); };
    evento.concludi = concludi;
    evento.ricostruzione = true;
    return evento;
}

// ---------- Sei stato visto ----------

// parte la scena dell'azione tentata, poi si scopre che era un monitor del Guardiano.
// Tutti gli altri schermi restano spenti: il prigioniero non impara niente di più
function c_scena_visto(azione) {
    var p = c_s.usati;
    var base;
    if (azione === "passare") {
        var quanti = p && p.colori.length ? p.colori.length : Math.max(1, c_s.inventario.length);
        base = c_scena_passare(p && p.destinatario !== null ? p.destinatario : c_vicini()[0], quanti);
    }
    else base = c_scena_ricostruire(true);
    // Prima l'azione finisce come se fosse riuscita, con la sua riga. Poi il taglio: l'immagine si
    // ferma, la cinepresa arretra, guarda la mensola e la pila dei floppy cala fino a sparire
    var DURATA = 9.4, TAGLIO = 4.5, INDIETRO = 4.8, FERMO = 5.9;
    var SPOSTA = 6, SEQUESTRO = 6.95, OGNI = .32;
    var PRIMO_PIANO = c_inquadra(284, 440, 3.4);

    // il mio monitor, nello stesso ordine della torre
    var io = c_s.prigionieri.findIndex(function (g) { return g.numero === c_s.numero; });
    var m = c_MONITOR[io] || c_MONITOR[0];
    var scala = m[2] / 1900;       // dal fotogramma a tutto schermo al monitor
    var alto = m[3] / scala;       // il monitor è più alto del fotogramma: si vede un po' più di cella
    var chi = c_prigioniero(c_s.numero);

    var evento = c_scena("scena-visto", function (scena, camera) {
        var ferma = c_senza_movimento();
        base.monta(scena, camera);
        if (!ferma && base.concludi) base.concludi();
        // primo piano della parete e riga dell'azione: spariscono al taglio, era tutto falso
        var inganno = scena.find(".parete, .riga-scena");
        if (ferma) inganno.remove();
        else inganno.each(function () {
            c_anima($(this), [{ opacity: 0 }, { opacity: 0 }], TAGLIO, .001, "linear", "forwards");
        });

        var torre = $("<div class='stanza-torre' aria-hidden='true'>").prependTo(scena);
        var buio = $("<i class='torre-buio'>").appendTo(torre);
        var centro = { x: m[0] + m[2] / 2, y: m[1] + m[3] / 2 };
        buio.css("background", "radial-gradient(ellipse 620px 480px at " + centro.x + "px " + centro.y +
            "px, rgba(0,8,4,.45), rgba(0,3,2,.9))");
        // gli schermi degli altri e quelli ai lati sono spenti
        c_MONITOR.concat([[110, 164, 185, 515], [1641, 90, 183, 108], [1626, 264, 207, 126], [1626, 417, 207, 126]])
            .forEach(function (r) {
                if (r !== m) $("<i class='torre-spento'>").css({ left: r[0], top: r[1], width: r[2], height: r[3] })
                    .appendTo(torre);
            });
        $("<i class='torre-alone'>").css({ left: m[0], top: m[1], width: m[2], height: m[3] }).appendTo(torre);
        $("<i class='torre-riflesso'>").css({ left: centro.x - 330, top: 760 }).appendTo(torre);

        // il monitor: dentro c'è la stessa cella di prima, in scala e ritagliata
        var schermo = $("<div class='schermo-torre'>").css("height", alto).insertAfter(torre);
        var quadro = $("<div class='quadro' aria-hidden='true'>").appendTo(schermo).append(camera);
        camera.css("top", (alto - 1000) / 2);
        var fosforo = $("<i class='fosforo'></i><i class='righe'></i><i class='vetro-torre'></i>").appendTo(quadro);
        // i floppy rimasti sulla mensola dopo l'azione: se li ha usati tutti è già vuota
        var rimasti = Math.min(4, camera.data("pila"));
        camera.data("pila", rimasti);
        var nome = $("<p class='torre-nome' aria-hidden='true'>").append(c_pallino(chi.colore),
            $("<span>").text(chi.nome))
            .css({ fontSize: 17 / scala, left: 9 / scala, top: 9 / scala }).appendTo(schermo);

        // dove stanno stanza e monitor con la cinepresa a ingrandimento z, centrata sul mio monitor.
        // A z = 1900 / larghezza il monitor riempie lo schermo: è il fotogramma di prima
        var zPieno = 1 / scala, zFine = 940 / m[2];
        function inquadra(u) { // u da 0 (a tutto schermo) a 1 (nella stanza)
            var z = zPieno * Math.pow(zFine / zPieno, u);
            var x = 950 - centro.x * z, y = 500 - 75 * u - centro.y * z;
            return {
                stanza: "translate(" + x + "px," + y + "px) scale(" + z + ")",
                schermo: "translate(" + (x + m[0] * z) + "px," + (y + m[1] * z) + "px) scale(" + z * scala + ")"
            };
        }

        var oggetti = camera.find(".oggetto-volo, .pezzo-volante");
        if (ferma) {
            camera.css("transform", PRIMO_PIANO);
            for (var f = 0; f < rimasti; f++) c_cala_pila(camera, null);
            oggetti.remove();
            fosforo.css("opacity", 1);
            camera.css("filter", "contrast(1.22) brightness(1.12)");
            c_guarda(camera, null, 0, 0, 0, .001);
            torre.css("transform", inquadra(1).stanza);
            schermo.css("transform", inquadra(1).schermo);
            nome.css("opacity", 1);
        }
        else {
            // arretramento: tanti passi uguali per stanza e monitor, così restano incollati
            var passiStanza = [], passiSchermo = [];
            for (var k = 0; k <= 40; k++) {
                var t = k / 40, posa = inquadra(t * t * (3 - 2 * t));
                passiStanza.push({ transform: posa.stanza });
                passiSchermo.push({ transform: posa.schermo });
            }
            c_anima(torre, passiStanza, INDIETRO, FERMO - INDIETRO);
            c_anima(schermo, passiSchermo, INDIETRO, FERMO - INDIETRO);
            c_anima(nome, [{ opacity: 0 }, { opacity: 1 }], 5.4, .5);

            // dove si trova ogni cosa nell'istante t
            function fotografa(nodo, t) {
                var tutte = nodo.getAnimations();
                tutte.forEach(function (a) { a.pause(); a.currentTime = t * 1000; });
                var stile = getComputedStyle(nodo);
                var foto = { transform: stile.transform, opacity: stile.opacity };
                tutte.forEach(function (a) { a.currentTime = 0; a.play(); });
                return foto;
            }
            // al taglio tutto si ferma dov'è. Il pezzo di carta è già sul poster, i floppy sono già usciti
            function ferma_qui(nodo) {
                var qui = fotografa(nodo, TAGLIO);
                c_anima($(nodo), [qui, qui], TAGLIO, .001, "linear", "forwards");
                return qui.transform;
            }
            oggetti.each(function () { ferma_qui(this); });
            var ultima = ferma_qui(camera[0]);
            c_anima(camera, [{ transform: ultima }, { transform: PRIMO_PIANO }],
                SPOSTA, .8, "cubic-bezier(.5,0,.2,1)", "forwards");

            // taglio secco: ora è un'immagine di sorveglianza, e l'occhio guarda fuori
            c_anima(fosforo.eq(0), [{ opacity: 0 }, { opacity: 1 }], TAGLIO, .001);
            c_anima(fosforo.eq(1), [{ opacity: 0 }, { opacity: 1 }], TAGLIO, .001);
            c_anima(fosforo.eq(2), [{ opacity: 0 }, { opacity: 1 }], TAGLIO, .001);
            c_anima(camera, [{ filter: "none" }, { filter: "contrast(1.22) brightness(1.12)" }], TAGLIO, .001);
            c_guarda(camera, null, 0, 0, TAGLIO, .001);

            // la pila segnata cala di un floppy alla volta
            var marca = $("<i class='marca piccola'>").css({ left: 233, top: 448, width: 138, height: 70 }).appendTo(camera);
            for (var i = 0; i < rimasti; i++) {
                var quando = SEQUESTRO + i * OGNI;
                c_anima(marca, [{ opacity: 1 }, { opacity: 1 }], quando, .16, "linear", "none");
                c_cala_pila(camera, quando + .16);
            }
        }

        // l'unica scritta, in basso
        var perso = $("<span>").text("  frammenti persi: tutti // +1 Marchio");
        c_riga_scena(scena, $("<span>").append($("<b>").text("Sei stato visto."), perso), ferma ? .4 : 6.1);
        if (!ferma) c_anima(perso, [{ opacity: 0 }, { opacity: 1 }], SEQUESTRO + rimasti * OGNI, .2);
    }, azione === "passare"); // si apre come l'azione tentata
    // la riga resta più a lungo: la dissolvenza finale è più corta
    var disegna = evento.disegna;
    evento.disegna = function (el) {
        disegna.call(evento, el);
        var fine = DURATA;
        c_anima(el.find(".filmato"), [{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }],
            fine - .3, .3, "linear", "forwards");
    };
    evento.tipo = "visto";
    evento.durata = DURATA * 1000;
    return evento;
}

// posizione di un oggetto in volo: centro, rotazione, scala orizzontale e verticale
function c_posa(x, y, gradi, sx, sy) {
    return "translate(" + x + "px," + y + "px) rotate(" + gradi + "deg) scale(" + sx + "," + sy + ")";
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
    if (!torre) chi.append(c_nome_pallino(c_s.numero));
    $("#carta-obiettivo").text(torre
        ? "Impedisci che il ricordo venga ricostruito. Hai " + c_s.vigilanzaIniziale + " punti di Vigilanza."
        : "Ricostruisci il ricordo insieme agli altri. Non farti vedere.");
    var box = $("#carta-anello").empty();
    var vicini = c_vicini();
    c_posizioni_anello(c_s.anello, torre ? null : c_s.numero).forEach(function (pos) {
        var p = c_prigioniero(pos.numero);
        var nome = pos.numero === c_s.numero ? "Tu" : p.nome;
        var sotto = vicini.indexOf(pos.numero) !== -1 ? "vicino" : "";
        $("<div class='cellina'>").css({ left: (50 + pos.x * 33) + "%", top: (50 + pos.y * 37) + "%" })
            .toggleClass("io", pos.numero === c_s.numero)
            .toggleClass("vicino", vicini.indexOf(pos.numero) !== -1)
            .append(c_pallino(p.colore), c_due_righe(nome, sotto)).appendTo(box);
    });
}

// nome sopra, una parola sotto se serve (i nomi lunghi vengono troncati con i puntini)
function c_due_righe(nome, sotto) {
    return $("<span class='testi'>").attr("title", nome).append($("<span>").text(nome), sotto ? $("<span>").text(sotto) : "");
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
    $("#conta-parole").text(parole + "/5").toggleClass("troppe", parole > 5);
    $("#conferma-prigioniero").prop("disabled", !c_azione_valida()).toggleClass("inviata", c_s.confermato || c_s.inviato)
        .text(c_s.confermato ? "Scelta inviata" : c_s.inviato ? "Invio…" : "Conferma");
    // si riscrive solo se cambia, per non farlo rileggere a ogni tasto
    var testo = c_cosa_manca();
    if ($("#blocco").text() !== testo) $("#blocco").text(testo);
}

// il messaggio accanto a Conferma: gli stessi casi di c_azione_valida
function c_cosa_manca() {
    if (c_bloccato()) return "Scelta inviata: non si può più cambiare.";
    if (c_azione_valida()) return "Pronto.";
    if (!c_puo_scegliere()) return "";
    var lista = c_lista_selezione();
    if (c_s.azione === "passare") {
        if (c_vicini().indexOf(c_s.destinatario) === -1) return "Scegli a chi passare.";
        if (!lista.length) return "Scegli almeno un frammento.";
        return "Massimo 5 parole nel bigliettino.";
    }
    if (c_s.azione === "ricostruire") {
        return lista.length !== 3 ? "Servono 3 frammenti." : "Servono almeno 2 colori.";
    }
    return "";
}

// ---------- la Memoria: pezzi di carta incollati sul poster ----------

// il poster e l'occhio, in coordinate dell'area di gioco
var c_POSTER = [[1031, 266], [1226, 225], [1211, 594], [1031, 528]];
var c_CENTRO = { x: 1125, y: 400 };

// pezzi disegnati, quanti se ne vedono, e se c'è un cambio da animare
var c_poster = c_poster_vuoto();
var c_timeout_fine = null;     // S5 in attesa che si veda l'ultimo pezzo
var c_timeout_scopri = null;   // chiude gli eventi O1 durante quell'attesa

function c_poster_vuoto() {
    return { totali: 0, pezzi: [], mostrati: 0, anima: false, avvio: null, finoA: 0 };
}

function c_senza_movimento() { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }

// numeri "a caso" ma sempre uguali: il seme è fisso
function c_generatore(seme) {
    return function () {
        seme = (seme + 0x6D2B79F5) | 0;
        var t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// valore irregolare tra 0 e 1 che dipende dall'angolo
function c_rumore(seme, passi) {
    var caso = c_generatore(seme), valori = [];
    for (var i = 0; i < passi; i++) valori.push(caso());
    return function (angolo) {
        var x = ((angolo / (2 * Math.PI)) % 1 + 1) % 1 * passi;
        var i = Math.floor(x) % passi, f = x - Math.floor(x);
        return valori[i] * (1 - f) + valori[(i + 1) % passi] * f;
    };
}

// distanza dal centro dell'occhio al bordo del poster, in una direzione
function c_raggio_poster(angolo) {
    var dx = Math.cos(angolo), dy = Math.sin(angolo), r = Infinity;
    c_POSTER.forEach(function (a, i) {
        var b = c_POSTER[(i + 1) % c_POSTER.length];
        var ex = b[0] - a[0], ey = b[1] - a[1], det = ex * dy - ey * dx;
        if (!det) return;
        var ax = a[0] - c_CENTRO.x, ay = a[1] - c_CENTRO.y;
        var t = (ex * ay - ey * ax) / det, u = (dx * ay - dy * ax) / det;
        if (t > 0 && u >= 0 && u <= 1) r = Math.min(r, t);
    });
    return r;
}

// le sagome dei T pezzi: T-1 intorno all'occhio, l'ultimo sull'occhio.
// Ogni sagoma è una funzione di "rientro": 0 = la carta, di più = l'immagine
function c_sagome_pezzi(totali) {
    var ondaFuori = c_rumore(11, 75), ondaForo = c_rumore(23, 34), ondaOcchio = c_rumore(37, 41);
    // il foro: circa 164x112, inclinato come l'occhio
    function foro(a) {
        var b = a + 4 * Math.PI / 180;
        var r = 1 / Math.sqrt(Math.pow(Math.cos(b) / 82, 2) + Math.pow(Math.sin(b) / 56, 2));
        return r * (0.97 + 0.07 * ondaForo(a));
    }
    // bordo esterno: esce di poco dal poster, come carta incollata a mano
    function fuori(a) { return c_raggio_poster(a) + 3 + 4 * ondaFuori(a); }
    function punto(a, r, lista) {
        lista.push((c_CENTRO.x + r * Math.cos(a)).toFixed(1) + "," + (c_CENTRO.y + r * Math.sin(a)).toFixed(1));
    }

    // tagli tra i pezzi: aree simili, partendo da sinistra verso l'angolo in alto
    var PASSI = 720, inizio = Math.PI * 1.03, giro = 2 * Math.PI, somme = [0], i;
    for (i = 0; i < PASSI; i++) {
        var a = inizio + giro * (i + 0.5) / PASSI;
        somme.push(somme[i] + Math.pow(c_raggio_poster(a), 2) - Math.pow(foro(a), 2));
    }
    var settori = totali - 1, tagli = [];
    for (var k = 0, j = 0; k < settori; k++) {
        while (somme[j] < somme[PASSI] * k / settori) j++;
        tagli.push(inizio + giro * j / PASSI);
    }
    var caso = c_generatore(101);
    var strappi = tagli.map(function () {
        var s = [];
        for (var m = 0; m <= 8; m++) s.push((caso() - 0.5) * 9);
        return s;
    });
    var orli = [];
    for (i = 0; i < 97; i++) orli.push(2 + 1.8 * caso());

    var sagome = tagli.map(function (da, k) {
        var a = k + 1 < settori ? tagli[k + 1] : tagli[0] + giro;
        var s1 = strappi[k], s2 = strappi[(k + 1) % settori];
        return function (rientro) {
            var n = k * 13;
            function d() { return rientro ? orli[n++ % orli.length] : 0; }
            // i vicini si sovrappongono di qualche pixel
            function angoloTaglio(base, strappo, verso, r) { return base + (strappo + verso * 3.5) / r; }
            function capo(base, strappo, verso, raggio) {
                var ang = angoloTaglio(base, strappo, verso, raggio(base));
                return angoloTaglio(base, strappo, verso, raggio(ang));
            }
            var lista = [], m, ang, r;
            var f1 = capo(da, s1[8] + (rientro ? 3 : 0), -1, fuori), f2 = capo(a, s2[8] - (rientro ? 3 : 0), 1, fuori);
            var d1 = capo(da, s1[0] + (rientro ? 3 : 0), -1, foro), d2 = capo(a, s2[0] - (rientro ? 3 : 0), 1, foro);
            // bordo esterno, con gli angoli esatti del poster
            var angoli = [];
            for (ang = f1; ang < f2; ang += 0.09) angoli.push(ang);
            angoli.push(f2);
            c_POSTER.forEach(function (p) {
                var v = Math.atan2(p[1] - c_CENTRO.y, p[0] - c_CENTRO.x);
                while (v < f1) v += giro;
                if (v < f2) angoli.push(v);
            });
            angoli.sort(function (x, y) { return x - y; }).forEach(function (v) { punto(v, fuori(v) - d(), lista); });
            // taglio di fine, dall'esterno al foro
            for (m = 7; m >= 1; m--) {
                r = foro(a) + (c_raggio_poster(a) - foro(a)) * m / 8;
                punto(angoloTaglio(a, s2[m] - d(), 1, r), r, lista);
            }
            // bordo del foro, all'indietro
            for (ang = d2; ang > d1; ang -= 0.09) punto(ang, foro(ang) + d(), lista);
            punto(d1, foro(d1) + d(), lista);
            // taglio di inizio, dal foro all'esterno
            for (m = 1; m <= 7; m++) {
                r = foro(da) + (c_raggio_poster(da) - foro(da)) * m / 8;
                punto(angoloTaglio(da, s1[m] + d(), -1, r), r, lista);
            }
            return lista.join(" ");
        };
    });

    // l'ultimo pezzo: copre il foro e si sovrappone un poco agli altri
    sagome.push(function (rientro) {
        var lista = [];
        for (var n = 0; n < 72; n++) {
            var ang = giro * n / 72;
            punto(ang, foro(ang) + 5 + 4 * ondaOcchio(ang) - (rientro ? orli[n] : 0), lista);
        }
        return lista.join(" ");
    });
    return sagome;
}

function c_svg(tipo, attributi, dove) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", tipo);
    Object.keys(attributi).forEach(function (k) { el.setAttribute(k, attributi[k]); });
    dove.appendChild(el);
    return el;
}

// butta via i pezzi e i loro timer (nuova partita o numero di pezzi diverso)
function c_azzera_memoria() {
    clearTimeout(c_poster.avvio);
    c_poster.pezzi.forEach(function (p) { clearTimeout(p.timer); });
    c_poster = c_poster_vuoto();
    $("#pezzi").empty();
}

function c_costruisci_poster(totali) {
    c_azzera_memoria();
    c_poster.totali = totali;
    if (totali < 2) return;
    var radice = document.getElementById("pezzi");
    c_sagome_pezzi(totali).forEach(function (sagoma, i) {
        var g = c_svg("g", { "class": "pezzo" }, radice);
        var taglio = c_svg("clipPath", { id: "taglio-pezzo-" + i }, g);
        c_svg("polygon", { points: sagoma(1) }, taglio);
        c_svg("polygon", { "class": "carta", points: sagoma(0) }, g);
        // stessa immagine nella stessa posizione per tutti: insieme è una sola
        c_svg("image", { href: "img/panopticon.jpg", x: 1023, y: 217, width: 211, height: 385,
            preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#taglio-pezzo-" + i + ")" }, g);
        g.style.display = "none";
        c_poster.pezzi.push(g);
    });
}

function c_occhio_coperto() {
    var ultimo = c_poster.pezzi[c_poster.totali - 1];
    return !!ultimo && c_poster.mostrati === c_poster.totali && !ultimo.classList.contains("incolla");
}

// porta a "quanti" i pezzi visibili, con o senza movimento
function c_muovi_pezzi(quanti, anima) {
    var prima = c_poster.mostrati;
    c_poster.mostrati = quanti;
    c_poster.pezzi.forEach(function (g, i) {
        var serve = i < quanti;
        if (serve === (i < prima)) return; // non cambia: non si tocca
        clearTimeout(g.timer);
        g.classList.remove("incolla", "cade");
        g.style.animationDelay = "";
        if (!anima) {
            g.style.display = serve ? "" : "none";
            return;
        }
        var attesa = 150 * (serve ? i - prima : prima - 1 - i);
        g.style.display = "";
        g.getBoundingClientRect(); // fa ripartire l'animazione
        g.style.animationDelay = attesa + "ms";
        g.classList.add(serve ? "incolla" : "cade");
        g.timer = setTimeout(function () {
            g.classList.remove("incolla", "cade");
            g.style.animationDelay = "";
            if (!serve) g.style.display = "none";
            c_muovi_occhio();
        }, attesa + (serve ? 500 : 900));
    });
    c_muovi_occhio();
}

// fa il cambio rimasto in sospeso, se S2 non è coperta da un evento O1
function c_anima_memoria() {
    clearTimeout(c_poster.avvio);
    c_poster.avvio = null;
    if (!c_poster.anima || c_evento) return; // c_evento_successivo richiama
    c_poster.anima = false;
    var quanti = Math.min(c_s.memoria, c_poster.totali);
    var visibile = $("#s2").hasClass("attiva");
    // l'ultimo pezzo deve restare in vista un momento prima della rivelazione
    if (visibile && quanti === c_poster.totali) c_poster.finoA = Date.now() + 1200;
    c_muovi_pezzi(quanti, visibile && !c_senza_movimento());
}

// si può chiamare a ogni ridisegno: se nulla è cambiato non tocca i pezzi
function c_disegna_memoria() {
    var totali = c_s.tessereTotali, quanti = Math.min(c_s.memoria, totali);
    if (totali !== c_poster.totali) c_costruisci_poster(totali);
    var mancano = totali - quanti, log = $("#log-memoria");
    log.find(".quanti").text("[X]".repeat(quanti) + "[ ]".repeat(mancano) + " " + quanti + " di " + totali);
    log.find(".stato").text(!mancano ? "ricordo completo" : mancano === 1 ? "manca 1 pezzo" : "mancano " + mancano + " pezzi");
    var voce = quanti + (quanti === 1 ? " pezzo su " : " pezzi su ") + totali;
    $("#poster").prop("hidden", !totali).attr("aria-label", "Poster, Memoria: " + voce);
    $("#manifesto").attr("aria-label", "Il manifesto del Partito. Memoria: " + voce +
        (totali && quanti === totali ? ", l'occhio è coperto" : ""));
    if (quanti === c_poster.mostrati) c_poster.anima = false;
    else if (!c_poster.anima || !$("#s2").hasClass("attiva")) {
        c_poster.anima = false;
        c_muovi_pezzi(quanti, false);
    }
    // un attimo dopo: se nello stesso momento arriva un evento O1, si aspetta
    // chi ha ricostruito aspetta di più: la scena può arrivare un attimo dopo
    else if (!c_poster.avvio) {
        c_poster.avvio = setTimeout(c_anima_memoria,
            c_s.fase === "risoluzione" && c_s.usati && c_s.usati.destinatario === null ? 400 : 0);
    }
}

// ---------- S5 dopo l'ultimo pezzo ----------

function c_memoria_appena_completata() {
    return $("#s2").hasClass("attiva") && c_s.tessereTotali > 0 && c_s.memoria >= c_s.tessereTotali &&
        (c_poster.anima || Date.now() < c_poster.finoA || !!(c_evento && c_evento.ricostruzione));
}

function c_annulla_attesa_fine() {
    clearTimeout(c_timeout_fine);
    clearTimeout(c_timeout_scopri);
    c_timeout_fine = null;
}

function c_mostra_fine() {
    c_annulla_attesa_fine();
    c_s.fase = "fine";
    c_chiudi_eventi();
    c_imposta_timer(null);
    c_disegna_tutto();
    if (c_s.rivelazione) c_disegna_rivelazione();
}

// circa 2 secondi in tutto: gli eventi O1 si chiudono, si vede l'occhio coprirsi
function c_attendi_fine() {
    if (c_timeout_fine) return;
    c_imposta_timer(null);
    // chi sta guardando la propria ricostruzione la vede fino in fondo
    if (c_evento && c_evento.ricostruzione) {
        c_timeout_fine = setTimeout(c_mostra_fine, c_DURATA_SCENA - (Date.now() - c_evento.inizio));
        return;
    }
    c_timeout_scopri = setTimeout(c_chiudi_eventi, 700);
    c_timeout_fine = setTimeout(c_mostra_fine, 2000);
}

// il foglio davanti alla porta e la lista nel suo pannello
function c_disegna_bigliettini() {
    var n = c_s.bigliettini.length;
    var nuovi = c_s.nonLetti, log = $("#log-bigliettini");
    $("#bigliettini").prop("hidden", n === 0).toggleClass("richiamo", nuovi > 0)
        .attr("aria-label", "Bigliettini: " + n + ", da leggere: " + nuovi)
        .find(".comando").prop("hidden", !nuovi).find("b").text(nuovi + " da leggere");
    log.find(".quanti").text(n);
    log.find(".nuovi").text(nuovi || "nessuno");
    log.find(".apertura").text("clicca il foglio per " + (nuovi ? "leggere" : "rileggere"));
    c_disegna_pavimento();
}

// ---------- i foglietti sul pavimento ----------

// come sono appoggiati i foglietti sotto il primo (spostamento x, y, rotazione): si vedono solo i bordi
var c_POSE_BIGLIETTINI = [[-30, -16, -6], [34, -22, 4], [-22, 14, 3], [26, 4, -5], [-44, 2, 1], [12, -34, -1]];
var c_CIMA_BIGLIETTINO = [0, 0, -2];

// la pila vista dall'alto: in cima quello scelto, sotto i precedenti in ordine, fino a cinque
function c_disegna_pavimento() {
    if (c_s.pannelloCella !== "bigliettini") return;
    var n = c_s.bigliettini.length;
    if (c_s.bigliettinoCentro === null && n) c_s.bigliettinoCentro = n - 1;
    // se non è cambiato niente non si ridisegna
    var firma = JSON.stringify([n, c_s.bigliettinoCentro, c_s.daLeggere, c_s.prigionieri]);
    var corpo = $("#corpo-bigliettini");
    if (corpo.data("firma") === firma) return;
    corpo.data("firma", firma);

    var pila = $("#bg-pila").empty();
    $("#bg-nessuno").prop("hidden", n > 0);
    $("#bg-frecce").prop("hidden", n < 2);
    if (!n) return;
    for (var sotto = Math.min(n - 1, c_POSE_BIGLIETTINI.length - 1); sotto >= 0; sotto--) {
        var foglio = c_foglietto_pavimento((c_s.bigliettinoCentro - sotto + n) % n, sotto);
        pila.append(foglio);
        c_adatta_bigliettino(foglio);
    }
    $("#bg-conta").text((c_s.bigliettinoCentro + 1) + " di " + n);
}

function c_posa_bigliettino(posa) {
    return "translate(-50%, -50%) translate(" + posa[0] + "px, " + posa[1] + "px) rotate(" + posa[2] + "deg)";
}

// un foglietto della pila: "sotto" dice quanti ne ha sopra
function c_foglietto_pavimento(indice, sotto) {
    var m = c_s.bigliettini[indice];
    var p = c_prigioniero(m.mittente);
    var posa = sotto ? c_POSE_BIGLIETTINI[indice % c_POSE_BIGLIETTINI.length] : c_CIMA_BIGLIETTINO;
    var el = $("<div class='bg-foglio'>").addClass("carta-" + (indice % 3 + 1))
        .attr({ "data-indice": indice, "aria-hidden": sotto ? "true" : null })
        .css({ transform: c_posa_bigliettino(posa), zIndex: 10 - sotto });
    el.append($("<span class='bg-carta' aria-hidden='true'>"),
        $("<span class='bg-testo'>").text(m.testo || "(nessuna parola)").toggleClass("vuoto", !m.testo),
        $("<span class='bg-piede'>").append(c_pallino(p.colore),
            $("<span class='bg-nome'>").text("Da " + p.nome).attr("title", p.nome),
            $("<span class='bg-round'>").text("Round " + m.round)));
    if (!sotto && indice >= c_s.bigliettini.length - c_s.daLeggere) el.append($("<span class='bg-nuovo'>").text("nuovo"));
    return el;
}

// il messaggio sta sempre nel foglio: il corpo scende a gradini, senza spezzare le parole
// finché si può. Con una riga sola sta sulla riga di mezzo
function c_adatta_bigliettino(foglio) {
    var testo = foglio.find(".bg-testo"), el = testo[0];
    var misure = [[92, 100], [80, 100], [68, 100], [60, 50], [50, 50], [40, 50]];
    testo.css("overflow-wrap", "normal");
    for (var i = 0; i < misure.length; i++) {
        testo.css({ fontSize: misure[i][0], lineHeight: misure[i][1] + "px" });
        if (el.scrollWidth <= el.clientWidth && el.offsetHeight <= 300) break;
    }
    if (i === misure.length) testo.css("overflow-wrap", "");
    // la prima riga di scrittura si appoggia su una riga stampata (a 170, poi ogni 50)
    var scelta = misure[Math.min(i, misure.length - 1)], corpo = scelta[0], passo = scelta[1];
    var righe = Math.round(el.offsetHeight / passo);
    var prima = passo === 100 ? (righe === 1 ? 270 : 170) : 270 - 50 * Math.floor(righe / 2);
    testo.css("top", Math.round(prima - passo / 2 - corpo / 4));
}

// verso -1: quello in cima si sfila e finisce in fondo; verso 1: dal fondo torna in cima.
// Dopo il più vecchio si ricomincia dall'ultimo arrivato
function c_sfoglia_bigliettini(verso) {
    var n = c_s.bigliettini.length;
    if (n < 2) return;
    var prima = c_s.bigliettinoCentro, dopo = (prima + verso + n) % n;
    c_s.bigliettinoCentro = dopo;
    c_disegna_pavimento();
    if (!document.body.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var mosso = verso < 0 ? prima : dopo;
    var el = $('#bg-pila [data-indice="' + mosso + '"]');
    // con tante carte quella sfilata non è più tra le visibili: la si disegna solo per il movimento
    var passeggera = !el.length;
    if (passeggera) {
        el = c_foglietto_pavimento(mosso, c_POSE_BIGLIETTINI.length).appendTo("#bg-pila");
        c_adatta_bigliettino(el);
    }
    var cima = c_posa_bigliettino(c_CIMA_BIGLIETTINO), fuori = c_posa_bigliettino([-620, 10, -9]);
    var fondo = c_posa_bigliettino(c_POSE_BIGLIETTINI[mosso % c_POSE_BIGLIETTINI.length]);
    var passi = [{ transform: cima, zIndex: 20 }, { transform: fuori, zIndex: 20, offset: .5 },
        { transform: fuori, zIndex: 1, offset: .5 }, { transform: fondo, zIndex: 1 }];
    var moto = el[0].animate(passi, { duration: 420, easing: "ease-in-out", direction: verso < 0 ? "normal" : "reverse" });
    if (passeggera) moto.onfinish = function () { el.remove(); };
    // l'altro foglietto si raddrizza in cima, o torna storto sotto
    var altro = verso < 0 ? dopo : prima;
    var storto = c_posa_bigliettino(c_POSE_BIGLIETTINI[altro % c_POSE_BIGLIETTINI.length]);
    $('#bg-pila [data-indice="' + altro + '"]')[0].animate([{ transform: storto }, { transform: cima }],
        { duration: 420, easing: "ease-in-out", direction: verso < 0 ? "normal" : "reverse" });
}

// immagini e carattere pronti prima di aprire, per non far tremare la finestra
["pavimento", "foglio-1", "foglio-2", "foglio-3"].forEach(function (nome) {
    new Image().src = "img/bigliettini/" + nome + ".webp" + (nome === "pavimento" ? "?v=3" : "");
});
if (document.fonts) {
    document.fonts.load('92px "Reenie Beanie"').then(function () {
        $("#corpo-bigliettini").removeData("firma");
        c_disegna_pavimento();
    });
}

// i frammenti divisi per colore, solo da guardare
// il floppy di un frammento: un'immagine per colore, il nome è sempre scritto accanto
function c_floppy(colore) {
    return $("<img class='floppy' alt=''>").attr("src", "img/frammento-" + colore + ".webp");
}

function c_disegna_frammenti() {
    var n = c_s.inventario.length;
    var io = c_prigioniero(c_s.numero), log = $("#log-frammenti");
    // la pila sulla mensola ha tanti floppy quanti sono i frammenti (da 4 in su è quella dipinta).
    // Vuota resta l'impronta: il contorno segue sempre quello che si vede
    var sfondo = $("#cella-sfondo").empty();
    if (n < 4) sfondo.append(c_immagine_pila(n));
    var giu = 4.25 * (4 - Math.min(n, 4));
    $("#pila-frammenti").attr("aria-label", "Frammenti: " + (n || "nessuno")).toggleClass("vuota", !n)
        .find("polygon").attr("points", [[309, 455 + giu], [360, 470.5 + giu], [362, 473 + giu],
            [362, Math.max(489, 473 + giu)], [360, 491.5], [354.5, 494.8], [294.5, 511], [244, 495], [242.3, 493],
            [242.3, Math.max(489, 471.5 + giu)], [243.4, 471.5 + giu], [246, 469.3 + giu]].join(" "));
    log.find(".chi").text(io.nome);
    log.find(".quanti").text(n || "nessuno");
    log.find(".stato").text(c_si_puo_ricostruire() ? "possibile" : n < 3 ? "servono 3 frammenti" : "serve un altro colore");
    // una riga di floppy, uno per colore, con sotto la quantità
    var riga = log.find(".colori").empty().prop("hidden", !n);
    c_COLORI.forEach(function (colore) {
        var quanti = c_conta(colore);
        if (quanti) riga.append($("<span>").append(c_floppy(colore), $("<b>").text("×" + quanti), $("<small>").text(colore)));
    });
}

// S2-I: chi è stato osservato nell'ultimo round, scritto sul muro
function c_disegna_osservati() {
    var informatore = c_s.ruolo === "informatore";
    var nascosto = c_MODALITA_RISERVATA && !$("#s2").hasClass("caldo");
    var box = $("#osservati").prop("hidden", !informatore || nascosto).empty();
    if (!informatore) return;
    if (!c_s.occhi) {
        box.append($("<p class='etichetta'>").text("◉ Osservati"), $("<p>").text("Nessun dato"));
        return;
    }
    box.append($("<p class='etichetta'>").text("◉ Osservati, round " + c_s.occhi.round));
    c_s.occhi.celle.forEach(function (n) {
        box.append($("<p>").append(c_nome_pallino(n).attr("title", c_prigioniero(n).nome)));
    });
    if (!c_s.occhi.celle.length) box.append($("<p>").text("Nessuno"));
}

function c_riservata(premuto) {
    if (!c_MODALITA_RISERVATA || c_s.ruolo !== "informatore") return;
    $("#riservata").text(premuto ? "Premuto" : "Tieni premuto");
    c_luce_calda(premuto);
    c_disegna_osservati();
    $("#vicini .occhio").prop("hidden", !premuto);
}

// S2-I: luce più calda e occhio del manifesto girato altrove
function c_luce_calda(si) {
    $("#s2").toggleClass("caldo", si);
    c_muovi_occhio();
}

// ---------- l'occhio del manifesto ----------

// decide dove deve guardare l'iride (in px dell'area di gioco)
function c_muovi_occhio() {
    if (!$("#s2").hasClass("attiva")) return;
    var o = c_occhio;
    if (c_occhio_coperto()) { // l'ultimo pezzo è sull'occhio: l'iride si ferma
        cancelAnimationFrame(o.raf);
        o.raf = 0;
        o.prima = 0;
        return;
    }
    o.tx = 0;
    o.ty = 0;
    if ($("#s2").hasClass("caldo")) { // Informatore: non segue il mouse
        o.tx = -30;
        o.ty = -3;
    }
    else if (c_puntatore) {
        // dallo schermo all'area 1900x1000, tenendo conto della scala
        var r = $("#gioco")[0].getBoundingClientRect();
        var dx = (c_puntatore.x - r.left) * 1900 / r.width - 1125;
        var dy = (c_puntatore.y - r.top) * 1000 / r.height - 400;
        var d = Math.sqrt(dx * dx + dy * dy);
        var forza = d ? Math.min(1, d / 220) / d : 0;
        o.tx = dx * forza * 30;
        o.ty = dy * forza * 12;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { // subito, senza animazione
        o.x = o.tx;
        o.y = o.ty;
        c_disegna_iride();
    }
    else if (!o.raf) o.raf = requestAnimationFrame(c_passo_occhio);
}

// un passo dell'animazione; si ferma quando è arrivato o S2 non si vede
function c_passo_occhio(adesso) {
    var o = c_occhio;
    // stessa velocità su ogni schermo: conta il tempo passato, non i fotogrammi
    var ms = o.prima ? Math.max(1, adesso - o.prima) : 16;
    var quota = 1 - Math.exp(-ms / 100);
    o.prima = 0;
    o.raf = 0;
    if (!$("#s2").hasClass("attiva")) return;
    o.x += (o.tx - o.x) * quota;
    o.y += (o.ty - o.y) * quota;
    var arrivato = Math.abs(o.tx - o.x) < 0.1 && Math.abs(o.ty - o.y) < 0.1;
    if (arrivato) {
        o.x = o.tx;
        o.y = o.ty;
    }
    c_disegna_iride();
    if (!arrivato) {
        o.prima = adesso;
        o.raf = requestAnimationFrame(c_passo_occhio);
    }
}

function c_disegna_iride() {
    // la mandorla è inclinata di 4 gradi: la si compensa per seguire bene il puntatore
    var a = 4 * Math.PI / 180, x = c_occhio.x, y = c_occhio.y;
    $("#iride").attr("transform", "translate(" + (x * Math.cos(a) - y * Math.sin(a)).toFixed(2) + "," +
        (x * Math.sin(a) + y * Math.cos(a)).toFixed(2) + ")");
}

// ---------- i pannelli della cella (uno solo alla volta) ----------

var c_PANNELLI_CELLA = {
    quaderno: { titolo: "Il tuo quaderno", oggetto: "#quaderno-azione" },
    bigliettini: { titolo: "Bigliettini ricevuti", oggetto: "#bigliettini" }
};

function c_apri_cella(tipo) {
    if (!c_e_prigioniero() || !$("#o2").prop("hidden")) return;
    clearTimeout(c_timeout_quaderno);
    c_chiudi_mappa(false);
    c_s.pannelloCella = tipo;
    // i bigliettini si riaprono con l'ultimo in cima
    if (tipo === "bigliettini") {
        c_s.bigliettinoCentro = null;
        $("#corpo-bigliettini").removeData("firma");
    }
    c_ritorno_cella = c_PANNELLI_CELLA[tipo].oggetto;
    $("#s2 .errore").prop("hidden", true);
    $("#finestra-cella, #velo-cella").attr("class", "p-" + tipo);
    $("#titolo-cella").text(c_PANNELLI_CELLA[tipo].titolo);
    $(".corpo-cella").prop("hidden", true);
    $("#corpo-" + tipo).prop("hidden", false);
    $("#velo-cella").prop("hidden", false);
    c_disegna_cella();
    $("#finestra-cella").focus();
}

// azione, selezione e bigliettino restano: si cancellano solo a nuova fase
function c_chiudi_cella() {
    clearTimeout(c_timeout_quaderno);
    if (!c_s.pannelloCella) return;
    c_s.pannelloCella = null;
    c_s.daLeggere = 0;
    $("#velo-cella").prop("hidden", true);
    if (c_ritorno_cella) $(c_ritorno_cella).focus();
}

// ---------- la mappa delle celle ----------

function c_apri_mappa() {
    if (!c_e_prigioniero() || !$("#o2").prop("hidden")) return;
    c_disegna_mappa();
    $("#finestra-mappa").prop("hidden", false);
    $("#chiudi-mappa").focus();
}

// torna_fuoco: false quando si chiude da sola (altro pannello o altra schermata)
function c_chiudi_mappa(torna_fuoco) {
    if ($("#finestra-mappa").prop("hidden")) return;
    $("#finestra-mappa").prop("hidden", true);
    if (torna_fuoco) $("#mappa").focus();
}

function c_nome_mappa(numero) { return c_prigioniero(numero).nome; }

// il Panopticon visto dall'alto (immagini in img/mappa): contorni e centri delle 5 celle, in pixel.
// "g" è la mappa ingrandita, "p" quella nell'angolo. La cella 0 è in basso, poi in senso orario.
var c_MAPPA = {
    g: { l: 816, a: 540, celle: [
        { x: 408, y: 421, p: "225.2,415.1 238.3,422 251.9,428.4 266,434.1 280.6,439.3 295.5,443.9 310.9,447.9 326.6,451.3 342.5,454.1 358.7,456.3 375,457.9 391.5,458.8 408,459.1 424.5,458.8 441,457.9 457.3,456.3 473.5,454.1 489.4,451.3 505.1,447.9 520.5,443.9 535.4,439.3 550,434.1 564.1,428.4 577.7,422 590.8,415.1 503.7,312.8 493,317.3 481.8,321.2 470.2,324.5 458.2,327.3 445.9,329.5 433.4,331.1 420.7,332 408,332.3 395.3,332 382.6,331.1 370.1,329.5 357.8,327.3 345.8,324.5 334.2,321.2 323,317.3 312.3,312.8" },
        { x: 186, y: 302, p: "129.4,145.6 124.3,156 120,166.8 116.3,177.9 113.3,189.3 111,200.8 109.5,212.6 108.7,224.5 108.7,236.6 109.5,248.6 111,260.7 113.3,272.8 116.4,284.8 120.3,296.6 124.9,308.3 130.3,319.8 136.5,331 143.5,341.9 151.2,352.5 159.6,362.7 168.8,372.6 178.7,382 189.2,390.9 200.4,399.4 212.3,407.4 293.9,303.2 284.9,297.4 276.6,291.2 269,284.7 262.2,277.8 256.2,270.6 251,263.2 246.6,255.5 243.1,247.8 240.4,239.9 238.6,231.9 237.7,223.9 237.6,215.9 238.4,208 240,200.2 242.4,192.5 245.5,184.9" },
        { x: 283, y: 136, p: "401,16.5 387.4,16.9 373.8,17.7 360.3,19 346.9,20.6 333.6,22.6 320.4,25 307.4,27.8 294.6,31.1 282,34.7 269.6,38.6 257.5,43 245.7,47.7 234.1,52.8 222.9,58.3 212.1,64.1 201.7,70.3 191.6,76.8 182,83.8 172.9,91.2 164.3,99.1 156.2,107.4 148.6,116.3 141.7,125.5 135.3,135.2 253.5,171.4 258.8,164.5 264.7,157.8 271.3,151.5 278.5,145.5 286.3,139.9 294.6,134.6 303.4,129.7 312.7,125.3 322.3,121.3 332.4,117.7 342.7,114.6 353.3,111.9 364.1,109.8 375.1,108.1 386.3,106.9 397.5,106.2" },
        { x: 533, y: 136, p: "680.7,135.2 674.3,125.5 667.4,116.3 659.8,107.4 651.7,99.1 643.1,91.2 634,83.8 624.4,76.8 614.3,70.3 603.9,64.1 593.1,58.3 581.9,52.8 570.3,47.7 558.5,43 546.4,38.6 534,34.7 521.4,31.1 508.6,27.8 495.6,25 482.4,22.6 469.1,20.6 455.7,19 442.2,17.7 428.6,16.9 415,16.5 418.5,106.2 429.7,106.9 440.9,108.1 451.9,109.8 462.7,111.9 473.3,114.6 483.6,117.7 493.7,121.3 503.3,125.3 512.6,129.7 521.4,134.6 529.7,139.9 537.5,145.5 544.7,151.5 551.3,157.8 557.2,164.5 562.5,171.4" },
        { x: 630, y: 302, p: "603.7,407.4 615.6,399.4 626.8,390.9 637.3,382 647.2,372.6 656.4,362.7 664.8,352.5 672.5,341.9 679.5,331 685.7,319.8 691.1,308.3 695.7,296.6 699.6,284.8 702.7,272.8 705,260.7 706.5,248.6 707.3,236.6 707.3,224.5 706.5,212.6 705,200.8 702.7,189.3 699.7,177.9 696,166.8 691.7,156 686.6,145.6 570.5,184.9 573.6,192.5 576,200.2 577.6,208 578.4,215.9 578.3,223.9 577.4,231.9 575.6,239.9 572.9,247.8 569.4,255.5 565,263.2 559.8,270.6 553.8,277.8 547,284.7 539.4,291.2 531.1,297.4 522.1,303.2" }
    ] },
    p: { l: 385, a: 175, celle: [
        { x: 192, y: 131, p: "91.8,130 99,132.1 106.5,133.9 114.3,135.6 122.4,137.1 130.6,138.5 139.1,139.6 147.7,140.6 156.5,141.4 165.4,142 174.4,142.5 183.4,142.7 192.5,142.8 201.6,142.7 210.6,142.5 219.6,142 228.5,141.4 237.3,140.6 245.9,139.6 254.4,138.5 262.6,137.1 270.7,135.6 278.5,133.9 286,132.1 293.2,130 242,97.7 236.4,98.9 230.6,99.9 224.6,100.8 218.4,101.6 212.1,102.2 205.6,102.6 199.1,102.8 192.5,102.9 185.9,102.8 179.4,102.6 172.9,102.2 166.6,101.6 160.4,100.8 154.4,99.9 148.6,98.9 143,97.7" },
        { x: 71, y: 97, p: "37.2,44.7 34.4,48 32.1,51.5 30.1,55 28.5,58.6 27.3,62.4 26.5,66.1 26.2,70 26.3,73.9 26.7,77.7 27.7,81.6 29,85.5 30.8,89.3 33,93.1 35.7,96.9 38.7,100.5 42.2,104.1 46.1,107.5 50.5,110.8 55.2,114 60.3,117.1 65.9,120 71.7,122.7 78,125.3 84.6,127.7 132.8,95 128.1,93.4 123.8,91.7 119.8,89.9 116.2,88.1 113.1,86.1 110.3,84.1 108,82 106.1,79.9 104.6,77.8 103.6,75.6 103,73.4 102.9,71.2 103.2,69 103.9,66.9 105.1,64.8 106.7,62.7" },
        { x: 123, y: 49, p: "188.5,5.7 180.9,5.8 173.2,6.1 165.7,6.4 158.1,6.9 150.6,7.5 143.2,8.3 135.9,9.1 128.7,10 121.7,11.1 114.7,12.3 108,13.6 101.3,15 94.9,16.5 88.7,18.1 82.7,19.8 76.9,21.7 71.3,23.6 66,25.6 61,27.9 56.2,30.3 51.8,32.8 47.6,35.6 43.8,38.4 40.4,41.5 111,58.7 113.7,56.8 116.8,54.9 120.2,53.2 124,51.5 128.1,49.9 132.4,48.5 137,47.1 141.9,45.9 147,44.7 152.2,43.7 157.7,42.9 163.2,42.1 169,41.5 174.8,41 180.7,40.7 186.6,40.5" },
        { x: 262, y: 49, p: "344.6,41.5 341.2,38.4 337.4,35.6 333.2,32.8 328.8,30.3 324,27.9 319,25.6 313.7,23.6 308.1,21.7 302.3,19.8 296.3,18.1 290.1,16.5 283.7,15 277,13.6 270.3,12.3 263.3,11.1 256.3,10 249.1,9.1 241.8,8.3 234.4,7.5 226.9,6.9 219.3,6.4 211.8,6.1 204.1,5.8 196.5,5.7 198.4,40.5 204.3,40.7 210.2,41 216,41.5 221.8,42.1 227.3,42.9 232.8,43.7 238,44.7 243.1,45.9 248,47.1 252.6,48.5 256.9,49.9 261,51.5 264.8,53.2 268.2,54.9 271.3,56.8 274,58.7" },
        { x: 314, y: 97, p: "300.4,127.7 307,125.3 313.3,122.7 319.1,120 324.7,117.1 329.8,114 334.5,110.8 338.9,107.5 342.8,104.1 346.3,100.5 349.3,96.9 352,93.1 354.2,89.3 356,85.5 357.3,81.6 358.3,77.7 358.7,73.9 358.8,70 358.5,66.1 357.7,62.4 356.5,58.6 354.9,55 352.9,51.5 350.6,48 347.8,44.7 278.3,62.7 279.9,64.8 281.1,66.9 281.8,69 282.1,71.2 282,73.4 281.4,75.6 280.4,77.8 278.9,79.9 277,82 274.7,84.1 271.9,86.1 268.8,88.1 265.2,89.9 261.2,91.7 256.9,93.4 252.2,95" }
    ] }
};
// quali celle occupano i prigionieri, a seconda di quanti erano all'inizio: io sono la prima
var c_CELLE_USATE = { 1: [0], 2: [0, 1], 3: [0, 1, 4], 4: [0, 1, 2, 4], 5: [0, 1, 2, 3, 4] };

// un'immagine della mappa: "base" è l'edificio, "l0"-"l4" la luce di ogni cella
function c_file_mappa(vista, nome) { return "img/mappa/" + vista + "-" + nome + ".webp?v=4"; }

// si caricano subito, per non vederle comparire a pezzi
var c_immagini_mappa = [];
["g", "p"].forEach(function (vista) {
    ["base", "l0", "l1", "l2", "l3", "l4"].forEach(function (nome) {
        var img = new Image();
        img.src = c_file_mappa(vista, nome);
        c_immagini_mappa.push(img);
    });
});

// disegna il Panopticon nella mappa: le celle restano fisse per tutta la partita
function c_disegna_giro(box, vista, grande) {
    var geo = c_MAPPA[vista], vicini = c_vicini();
    var ordine = c_s.ordineCelle, n = ordine.length, io = Math.max(0, ordine.indexOf(c_s.numero));
    var usate = c_CELLE_USATE[n] || [];
    var celle = [0, 1, 2, 3, 4].map(function (posto) {
        var k = usate.indexOf(posto);
        if (k === -1) return { posto: posto, vuota: true }; // qui non c'è mai stato nessuno
        var numero = ordine[(io + k) % n];
        var vuota = c_s.anello.indexOf(numero) === -1; // è diventato una Spia
        return { posto: posto, p: c_prigioniero(numero), vuota: vuota, io: numero === c_s.numero,
            vicino: !vuota && vicini.indexOf(numero) !== -1 };
    });

    // si ridisegna solo se qualcosa è cambiato (niente sfarfallii)
    var firma = JSON.stringify(celle);
    if (box.data("firma") === firma) return;
    box.data("firma", firma).empty();

    $("<img class='edificio' alt=''>").attr("src", c_file_mappa(vista, "base")).appendTo(box);
    var abitate = celle.filter(function (cella) { return !cella.vuota; });
    // la lampada accesa nella cella, del colore del giocatore: la maschera dice dove arriva la luce
    abitate.forEach(function (cella) {
        var maschera = "url(" + c_file_mappa(vista, "l" + cella.posto) + ")";
        $("<i class='luce'>").addClass("c-" + cella.p.colore).toggleClass("io", cella.io).toggleClass("vicino", cella.vicino)
            .css({ "-webkit-mask-image": maschera, "mask-image": maschera }).appendTo(box);
    });
    // i contorni: prima i vicini e per ultima la mia, che sta sopra
    var svg = c_svg("svg", { viewBox: "0 0 " + geo.l + " " + geo.a, "aria-hidden": "true" }, box[0]);
    ["vicino", "io"].forEach(function (tipo) {
        abitate.forEach(function (cella) {
            if (!cella[tipo]) return;
            // sotto un tratto nero a china, sopra la linea accesa
            c_svg("polygon", { "class": "china", points: geo.celle[cella.posto].p }, svg);
            c_svg("polygon", { "class": tipo, points: geo.celle[cella.posto].p }, svg);
        });
    });

    celle.forEach(function (cella) {
        if (cella.vuota && !(grande && cella.p)) return;
        var centro = geo.celle[cella.posto];
        var el = $("<span class='targa'>").toggleClass("io", !!cella.io).toggleClass("vicino", !!cella.vicino)
            .toggleClass("vuota", cella.vuota).css({ left: centro.x, top: centro.y }).appendTo(box);
        if (cella.vuota) return el.text("vuota");
        $("<span class='nome'>").attr("title", cella.p.nome).append(c_pallino(cella.p.colore), document.createTextNode(cella.p.nome)).appendTo(el);
        if (grande && (cella.io || cella.vicino)) $("<span class='posto'>").text(cella.io ? "tu" : "vicino").appendTo(el);
    });
}

// ridisegna la mappa nell'angolo e quella ingrandita
function c_disegna_mappa() {
    c_disegna_giro($("#mappa .giro"), "p", false);
    c_disegna_giro($("#finestra-mappa .giro"), "g", true);

    // le Spie non hanno più una cella nell'anello
    $("#mappa-fuori").text("> Spie, fuori dall'anello: " + c_s.spie.map(c_nome_mappa).join(", ")).prop("hidden", !c_s.spie.length);
}

// perché un'azione è spenta (vuoto se è accesa)
function c_perche_spenta(azione) {
    if (azione === "passare" && !c_s.inventario.length) return "Spenta: non hai frammenti.";
    if (azione === "ricostruire" && !c_si_puo_ricostruire()) {
        return c_s.inventario.length < 3 ? "Spenta: servono almeno 3 frammenti."
            : "Spenta: servono almeno 2 colori diversi.";
    }
    return "";
}

var c_SPIEGA_AZIONI = {
    obbedire: "Ricevi 1 frammento del tuo colore.",
    passare: "Dai frammenti a un vicino, con un bigliettino.",
    ricostruire: "Unisci 3 frammenti per la Memoria."
};

// le spie dei marchi e i dati del log che compare passandoci sopra
function c_disegna_marchi() {
    var n = Math.min(c_s.marchi, 2), io = c_prigioniero(c_s.numero);
    $("#marchi i").prop("hidden", n === 0).toggleClass("due", n === 2);
    $("#marchi button").attr("aria-label", "Marchi: " + n + " di 2");
    var log = $("#log-marchi").toggleClass("colpa", n > 0);
    log.find(".chi").text(io.nome);
    log.find(".quanti").text(["[ ][ ]", "[X][ ]", "[X][X]"][n] + " " + n + " di 2");
    log.find(".stato").text(["nessuna colpa", "ultimo avviso", "Stanza 101"][n]);
    log.find(".pass").prop("hidden", !c_s.lasciapassare);
}

// Gli avvisi, uno alla volta. Prigioniero: l'Ordine appena emanato, l'attesa della Torre, l'esito dell'azione.
// Guardiano: solo la conferma dell'Ordine; Spia: solo l'Ordine. La finestra è la stessa, appesa nella stanza di chi guarda.
// Chiuso con il pulsante non torna, finché non ce n'è uno diverso
function c_disegna_avviso() {
    var a = null, esito = c_s.fase === "scelta" ? "" : c_s.esitoTesto;
    var guardiano = c_s.ruolo === "guardiano", spia = c_s.ruolo === "spia";
    if (guardiano) a = c_s.ordineAvviso && { oggetto: "Ordine trasmesso", da: "a tutte le celle", testo: c_s.ordineAvviso };
    else if (c_s.ordineAvviso) a = { oggetto: "Nuovo Ordine", da: "dalla Torre", testo: c_s.ordineAvviso };
    else if (spia) a = null;
    else if (c_s.fase === "ordine") a = { oggetto: "Avviso", da: "dalla Torre", testo: "La Torre sta decidendo. Resta in cella.", nota: esito };
    else if (esito) a = { oggetto: "Esito dell'azione", da: "dal Ministero", testo: esito };
    var box = $("#avviso-partito"), firma = a ? JSON.stringify([c_s.round, a]) : "";
    if (!a || firma === c_s.avvisoChiuso) return box.prop("hidden", true).removeData("firma");
    if (box.data("firma") === firma) return;
    box.prop("hidden", true).data("firma", firma);
    var stanza = $(guardiano ? "#s3" : spia ? "#s4" : "#cella");
    if (!box.parent().is(stanza)) box.appendTo(stanza);
    box.find(".oggetto-avviso").text(a.oggetto);
    box.find(".da").text(a.da);
    box.find(".testo-avviso").text(a.testo);
    box.find(".nota").text(a.nota || "").prop("hidden", !a.nota);
    box.find(".quando").text("Round " + c_s.round + ", " + (c_NOMI_FASI[c_s.fase] || "").replace(/^.*, /, "").toLowerCase());
    box[0].offsetWidth; // fa ripartire la comparsa
    box.prop("hidden", false);
}

function c_disegna_cella() {
    var informatore = c_s.ruolo === "informatore";
    var scelta = c_s.fase === "scelta";
    var attivo = c_puo_scegliere();
    // il pulsante con il focus viene ricreato: me lo ricordo
    var fuoco = $("#finestra-cella")[0].contains(document.activeElement) &&
        $(document.activeElement).attr("data-fuoco");

    if (!c_MODALITA_RISERVATA || !informatore) c_luce_calda(informatore);
    else c_muovi_occhio();
    $("#riservata").prop("hidden", !(informatore && c_MODALITA_RISERVATA));
    $("#s2").toggleClass("informatore", informatore);
    c_disegna_avviso();

    // il quaderno sulla scrivania
    var quaderno = !scelta ? "in attesa" : c_s.confermato ? "scelta inviata" : c_s.inviato ? "invio…" : "scegli l'azione";
    // da chiuso non si usa la proprietà disabled: il log deve aprirsi anche da tastiera
    var comando = $("#quaderno-azione").attr({ "aria-disabled": String(!scelta), "aria-label": "Quaderno: " + quaderno })
        .toggleClass("richiamo", attivo).find(".comando").prop("hidden", !scelta);
    comando.find("b").text(quaderno);
    comando.find(".cursore").prop("hidden", !attivo);
    $("#log-quaderno .stato").text(quaderno);
    $("#log-quaderno .apertura").text(!scelta ? "il quaderno si riapre alla prossima scelta"
        : attivo ? "clicca il quaderno per aprire le azioni possibili" : "clicca il quaderno per rivedere la tua scelta");

    // a chi passare: solo i vicini
    var box = $("#vicini").empty();
    c_vicini().forEach(function (numero) {
        var p = c_prigioniero(numero);
        var el = $("<button type='button' class='btn'>")
            .prop("disabled", !(attivo && c_s.azione === "passare"))
            .attr({ "data-numero": numero, "data-fuoco": "vicino" + numero,
                "aria-pressed": c_s.destinatario === numero, title: p.nome })
            .append(c_pallino(p.colore), c_due_righe(p.nome, "").removeAttr("title"));
        // l'Informatore vede se la cella è stata osservata
        if (informatore && c_s.occhi && c_s.occhi.celle.indexOf(numero) !== -1) {
            $("<span class='occhio' role='img'>").attr({ "aria-label": "osservata nel round " + c_s.occhi.round, title: "Osservata nel round " + c_s.occhi.round })
                .text("◉").prop("hidden", c_MODALITA_RISERVATA && !$("#s2").hasClass("caldo")).appendTo(el);
        }
        box.append(el);
    });

    // frammenti da scegliere, raggruppati per colore
    var inv = $("#inventario .lista").empty();
    var usaFrammenti = attivo && (c_s.azione === "passare" || c_s.azione === "ricostruire");
    var pieno = c_s.azione === "ricostruire" && c_lista_selezione().length >= 3;
    c_COLORI.forEach(function (colore) {
        var quanti = c_conta(colore);
        if (!quanti) return;
        var sel = c_s.selezione[colore] || 0;
        var gruppo = $("<div class='gruppo'>").appendTo(inv);
        $("<button type='button' class='btn aggiungi'>")
            .attr({ "data-colore": colore, "data-fuoco": "agg-" + colore, "aria-pressed": sel > 0 })
            .prop("disabled", !usaFrammenti)
            .append(c_floppy(colore), $("<span>").text(c_maiuscola(colore)))
            .appendTo(gruppo);
        $("<div class='contatore'>").append(
            $("<button type='button' class='btn togli'>")
                .attr({ "data-colore": colore, "data-fuoco": "togli-" + colore, "aria-label": "Togli un frammento " + colore })
                .prop("disabled", !usaFrammenti || !sel).text("−"),
            $("<span>").attr("aria-label", "scelti " + sel + " di " + quanti).text(sel + "/" + quanti),
            $("<button type='button' class='btn aggiungi'>")
                .attr({ "data-colore": colore, "data-fuoco": "piu-" + colore, "aria-label": "Aggiungi un frammento " + colore })
                .prop("disabled", !usaFrammenti || sel >= quanti || pieno).text("+")
        ).appendTo(gruppo);
    });
    if (!c_s.inventario.length) inv.append($("<p>").text("Nessun frammento."));

    // marchi (le spie accese nella scatola sul muro) e lasciapassare
    c_disegna_marchi();
    $("#lasciapassare").prop("hidden", !c_s.lasciapassare);
    var io = c_prigioniero(c_s.numero);
    $("#log-lasciapassare .chi").text(io.nome);
    $("#log-lasciapassare .durata").text("solo round " + c_s.round);

    // gli oggetti: ognuno con la sua spiegazione, o il perché è spento (sul cartellino)
    $("#azioni button").each(function () {
        var a = $(this).data("azione");
        var perche = c_perche_spenta(a);
        $(this).prop("disabled", !attivo || perche !== "").attr("aria-pressed", c_s.azione === a)
            .toggleClass("spenta", scelta && perche !== "");
        $(this).find(".spiega").text(c_SPIEGA_AZIONI[a]);
        $(this).find(".perche").text(scelta ? perche : "");
    });
    // dettagli: il pannello e ciò che si appoggia sull'oggetto scelto
    var passare = scelta && c_s.azione === "passare";
    var ricostruire = scelta && c_s.azione === "ricostruire";
    var obbedire = scelta && c_s.azione === "obbedire";
    var lista = c_lista_selezione();

    // nella busta: da scelta solo i floppy infilati (al massimo 5), altrimenti uno per colore posseduto
    var nellaBusta = passare ? lista.slice(0, 5) : c_COLORI.filter(c_conta);
    $("#azioni .spunta").empty().append(nellaBusta.map(function (c, i) {
        return c_floppy(c).attr("style", "--t:" + (i - (nellaBusta.length - 1) / 2))[0];
    }));

    $("#corpo-quaderno").attr("data-scelta", scelta && c_s.azione || "nessuna");
    var nomeScelta = $("#azioni [data-azione='" + (scelta && c_s.azione) + "'] b").text();
    $("#corpo-quaderno .titolo-scelte").text(nomeScelta ? "Azione scelta: " + nomeScelta : "Scegli l'azione");
    $("#dettagli").attr("data-contenuto", obbedire || passare || ricostruire ? c_s.azione
        : scelta && c_bloccato() ? "messaggio" : "nessuno");
    $("#dettagli .nome-azione").text(nomeScelta ? "> " + nomeScelta : "");
    $("#dettagli .quante").text(ricostruire ? lista.length + " di 3" : "");
    $("#dettagli-passare, #dettagli-biglietto").prop("hidden", !passare);
    $("#dettagli-ricostruire").prop("hidden", !ricostruire);
    $("#inventario").prop("hidden", !(passare || ricostruire));
    $("#dettagli-ricevi").empty().prop("hidden", !obbedire);
    if (obbedire) {
        $("#dettagli-ricevi").append(c_floppy(io.colore), $("<p>").text("Ricevi 1 frammento " + io.colore + "."));
    }
    // a scelta inviata il modulo è firmato
    var firma = obbedire && c_bloccato();
    $("#dettagli-vuoto").empty().prop("hidden", !firma);
    if (firma) $("#dettagli-vuoto").append($("<p class='v-firma'>").text(io.nome));
    $("#biglietto").prop("disabled", !attivo);

    var riepilogo = c_COLORI.filter(function (c) { return c_s.selezione[c]; })
        .map(function (c) { return c_maiuscola(c) + " ×" + c_s.selezione[c]; }).join(", ");
    $("#scelta-frammenti").text("Scelti: " + (riepilogo || "nessuno"));

    var spazi = $("#dettagli-ricostruire .spazi").empty();
    for (var k = 0; k < 3; k++) {
        if (lista[k]) {
            $("<button type='button'>")
                .attr({ "data-colore": lista[k], "data-fuoco": "spazio" + k, "aria-label": "Togli " + lista[k] })
                .prop("disabled", !attivo)
                .append(c_floppy(lista[k]))
                .appendTo(spazi);
        }
        else spazi.append($("<span class='vuoto' aria-hidden='true'>").text("+"));
    }

    c_disegna_memoria();
    c_disegna_bigliettini();
    c_disegna_frammenti();
    c_disegna_osservati();
    c_disegna_mappa();
    c_disegna_conferma_prigioniero();
    if (fuoco) $('#finestra-cella [data-fuoco="' + fuoco + '"]:enabled').focus();
}


//----------------------------------------------------------------------------------
// FUNZIONI: S3 stanza del Guardiano

// posizione dei 5 schermi nell'immagine della stanza (left, top, width, height)
var c_MONITOR = [
    [378, 160, 371, 243], [787, 160, 347, 241], [1175, 160, 361, 241],
    [571, 463, 392, 244], [1013, 463, 391, 244]
];
var c_ETICHETTE_BREVI = { sospetto: "Sosp.", leale: "Leale?", informatore: "Inform." };
var c_DESCRIZIONI_ORDINI = {
    sorveglianza: "La cella scelta è osservata gratis nel round successivo, e tutti lo sanno.",
    ispezione: "Nel round successivo vedi quanti frammenti ha ogni prigioniero, ma non le azioni.",
    silenzio: "Alla prossima Linea aperta niente chat: si vota subito."
};
var c_PERCHE_ORDINI = {
    sorveglianza: "Blocca un prigioniero sospetto senza spendere Vigilanza.",
    ispezione: "Capisci chi sta accumulando frammenti per ricostruire.",
    silenzio: "Rende più facile che i prigionieri accusino un innocente e si marchino da soli."
};

// disegni dentro il triangolo: occhio, lente, altoparlante muto
var c_ICONE_ORDINI = {
    sorveglianza: "<path d='M34 70q26-28 52 0-26 28-52 0Z'/><circle cx='60' cy='70' r='8'/>",
    ispezione: "<circle cx='65' cy='62' r='14'/><path d='M75 73 89 88M33 72h12M33 81h20M33 90h28'/>",
    silenzio: "<path d='M35 63h11l15-13v40L46 77H35Z'/><path d='M70 61 87 79M87 61 70 79'/>"
};

var c_ritorno_fuoco = null;   // selettore dell'oggetto che ha aperto il pannello
var c_sto_ridisegnando = false;

// i 5 monitor si creano una volta sola: così il focus non si perde
c_MONITOR.forEach(function (m, k) {
    var el = $("<div class='monitor'>").css({ left: m[0], top: m[1], width: m[2], height: m[3] });
    el.append($("<div class='mon-sfondo' aria-hidden='true'>"),
        $("<button type='button' class='seleziona'>"),
        $("<div class='mon-info' id='mon-info-" + k + "'>"));
    $("#monitor").append(el);
});
// le 13 righe della colonna dell'archivio
for (var c_i = 0; c_i < 13; c_i++) {
    $("<button type='button' class='riga-archivio'>").attr("data-riga", c_i)
        .css("top", c_i * 39.6).appendTo("#archivio-colonna");
}

// ---------- dati raccolti dai messaggi, divisi per round ----------

// il "diario" del client: ciò che il Guardiano ha saputo in un certo round
function c_diario(r) {
    if (!c_s.diario[r]) c_s.diario[r] = { rapporti: [], log: null, ispezione: null, ordine: null, chat: [], voto: null };
    return c_s.diario[r];
}

// il diario del round, completato con la voce di aggiorna_archivio (se c'è)
function c_voce_round(r) {
    var d = c_s.diario[r] || { rapporti: [], log: null, ispezione: null, ordine: null, chat: [], voto: null };
    var v = c_s.archivio.find(function (x) { return x.round === r; });
    var spie = c_s.messaggi.filter(function (m) { return m.round === r; });
    if (v) {
        Object.keys(v.messaggiSpia || {}).forEach(function (id) {
            if (!spie.some(function (m) { return m.spia === Number(id); })) {
                spie.push({ round: r, spia: Number(id), glifi: v.messaggiSpia[id] });
            }
        });
    }
    var ora = v && v.oraAria;
    return {
        round: r,
        rapporti: v && v.rapporti.length ? v.rapporti : d.rapporti,
        log: v ? v.log : d.log,
        ispezione: d.ispezione,
        ordine: (v && v.ordine) || d.ordine,
        spie: spie,
        chat: ora && ora.chat && ora.chat.length ? ora.chat.map(function (m) {
            return { autore: m.da, testo: m.testo };
        }) : d.chat,
        voto: ora ? ora : d.voto,
        giocato: !!v || r < c_s.round || d.rapporti.length > 0 || d.log !== null
    };
}

// cella gratis per la Sorveglianza speciale emanata nel round precedente
function c_cella_sorvegliata() {
    var o = c_s.ordine;
    return o && o.tipo === "sorveglianza" && o.round === c_s.round - 1 ? o.cella : null;
}

function c_max_celle() { return Math.min(2, c_s.vigilanza); }

// ---------- la stanza ----------

function c_disegna_torre() {
    if (c_s.ruolo !== "guardiano") return;
    c_disegna_vigilanza();
    c_disegna_monitor();
    c_disegna_zoom();
    c_disegna_colonna();
    c_disegna_schermo_chat();
    c_disegna_schermo_log();
    c_disegna_schermo_ordini();
    c_disegna_cifrario();
    c_disegna_conferma_guardiano();
    c_disegna_avviso();
    c_disegna_pannello();
}

// il libro sul tavolo: contorno che pulsa con un messaggio nuovo, e il suo log
function c_disegna_cifrario() {
    var n = c_s.messaggi.length, glifi = [];
    c_s.messaggi.forEach(function (m) {
        m.glifi.forEach(function (g) { if (glifi.indexOf(g) === -1) glifi.push(g); });
    });
    var tradotti = glifi.filter(function (g) {
        var bozza = c_s.bozze["trad" + g];
        return ((bozza !== undefined ? bozza : c_s.traduzioni[g]) || "").trim();
    }).length;
    $("#quaderno").toggleClass("richiamo", !!c_s.nuovoSpia)
        .attr("aria-label", "Cifrario" + (c_s.nuovoSpia ? ", nuovo messaggio" : ""))
        .find(".comando").prop("hidden", !c_s.nuovoSpia);
    var log = $("#log-cifrario");
    log.find(".ricevuti").text((n || "nessuno") + (c_s.nuovoSpia ? ", c'è un messaggio nuovo" : ""));
    log.find(".tradotti").text(glifi.length ? tradotti + " di " + glifi.length : "nessuno");
    log.find(".apertura").text(n ? "clicca il libro per leggere e tradurre" : "clicca il libro per aprirlo");
}

function c_disegna_vigilanza() {
    var inUso = c_s.fase === "scelta" ? c_s.celle.length : 0;
    var punti = $("#vigilanza .punti").empty();
    for (var i = 0; i < c_s.vigilanzaIniziale; i++) {
        punti.append($("<i>").toggleClass("pieno", i < c_s.vigilanza)
            .toggleClass("in-uso", i < c_s.vigilanza && i >= c_s.vigilanza - inUso));
    }
    $("#vigilanza .conto").text(c_s.vigilanza + " di " + c_s.vigilanzaIniziale + (inUso ? " (−" + inUso + ")" : ""));
}

// elenco di colori come "rosso ×2 · blu ×1", con un quadratino per colore
function c_conteggio_colori(etichetta, conteggio) {
    var el = $("<div class='mon-colori'>").append($("<b>").text(etichetta + " "));
    var vuoto = true;
    c_COLORI.forEach(function (c) {
        if (!conteggio[c]) return;
        vuoto = false;
        el.append($("<span>").append($("<i class='quadrato'>").addClass("c-" + c), document.createTextNode(c + " ×" + conteggio[c])), " ");
    });
    if (vuoto) el.append($("<span>").text("niente"));
    return el;
}

function c_conta_lista(frammenti) {
    var n = {};
    (frammenti || []).forEach(function (f) {
        var c = typeof f === "string" ? f : f.colore;
        n[c] = (n[c] || 0) + 1;
    });
    return n;
}

function c_testo_azione(r) {
    return c_NOMI_AZIONI[r.azione] +
        (r.destinatario !== null && r.destinatario !== undefined ? " → " + c_nome_colore(r.destinatario) : "");
}

function c_testo_frammenti(n) { return n + (n === 1 ? " frammento" : " frammenti"); }

// barra in alto: pallino, nome, stato breve e marchi
function c_barra_monitor(p, stato, marchi, attiva) {
    var barra = $("<p class='mon-barra'>").toggleClass("attiva", attiva).append(c_pallino(p.colore),
        $("<span class='mon-nome'>").attr("title", p.nome).text(p.nome));
    if (stato) barra.append($("<span class='mon-stato'>").text(stato));
    if (marchi === null) barra.append($("<span class='mon-marchi'>").text("SPIA"));
    else {
        var n = Math.min(marchi, 2);
        barra.append($("<span class='mon-marchi' aria-hidden='true'>").text(["[ ][ ]", "[X][ ]", "[X][X]"][n]),
            $("<span class='mon-nascosto'>").text("Marchi " + n + " di 2"));
    }
    return barra;
}

// icone dei monitor (disegni a tratto in un quadrato 24x24; la sirena è quella dell'archivio)
var c_ICONE_MONITOR = {
    busta: "<path d='M3 6h18v12H3z M3 7l9 7 9-7'/>",
    occhio: "<path d='M2 12q10-11 20 0-10 11-20 0Z'/><circle cx='12' cy='12' r='2.5'/>",
    floppy: "<path d='M4 4h13l3 3v13H4z M8 4v5h8V4 M7 20v-7h10v7'/>",
    foglietto: "<path d='M5 3h14v12l-6 6H5z M19 15h-6v6 M8.5 7.5h7 M8.5 11.5h5'/>"
};
var c_VERBI_AZIONI = { obbedire: "Obbedisce", passare: "Passa", ricostruire: "Ricostruisce" };

function c_svg_monitor(nome) {
    return "<svg viewBox='0 0 24 24' width='26' height='26' fill='none' stroke='currentColor' stroke-width='2' aria-hidden='true'>" +
        c_ICONE_MONITOR[nome] + "</svg>";
}

function c_icona_monitor(nome, testo) {
    return $("<span class='mon-icona' role='img'>").addClass(nome).attr("aria-label", testo)
        .html(nome === "sirena" ? c_icona("sirena") : c_svg_monitor(nome));
}

// colonna a destra della cella osservata: un floppy per colore posseduto, con la quantità
function c_colonna_frammenti(inventario) {
    var el = $("<div class='mon-colonna'>");
    c_COLORI.forEach(function (c) {
        var q = inventario[c];
        if (!q) return;
        el.append($("<p>").append(c_floppy(c), $("<b aria-hidden='true'>").text("×" + q),
            $("<span class='mon-nascosto'>").text(c_testo_frammenti(q) + " " + c)));
    });
    if (!el.children().length) {
        el.addClass("vuota").append($("<p>").html(c_svg_monitor("floppy")).append(
            $("<b aria-hidden='true'>").text("0"), $("<span class='mon-nascosto'>").text("nessun frammento")));
    }
    return el;
}

// "Passa → ● Gio": il colore lo dice il pallino
function c_destinatario(numero) {
    return $("<span class='mon-dest'>").append($("<span aria-hidden='true'>").text("→"),
        $("<span class='mon-nascosto'>").text(" a "), c_nome_pallino(numero));
}

function c_ha_destinatario(r) { return r.destinatario !== null && r.destinatario !== undefined; }

// una riga del log del monitor: "voce: valore" (il valore è testo o elementi).
// Se sul monitor quel dato ha un'icona, qui sta al posto del ">": così si impara che cosa vuol dire
function c_riga_log(voce, valore, icona) {
    var v = $("<b>");
    if (!valore || typeof valore === "string") v.text(valore || "");
    else v.addClass(valore[0].className === "mon-pezzo" ? "mon-fila" : "").append(valore);
    var segno = $("<span class='log-segno' aria-hidden='true'>").addClass(icona || "");
    if (icona) segno.html(icona === "sirena" ? c_icona("sirena") : c_svg_monitor(icona));
    else segno.text(">");
    return $("<p class='con-segno'>").append(segno, $("<span class='log-dato'>").append(document.createTextNode(valore ? voce + ": " : voce), valore ? v : ""));
}

function c_floppy_in_fila(conteggio) {
    return c_COLORI.filter(function (c) { return conteggio[c]; }).map(function (c) {
        return $("<span class='mon-pezzo'>").append(c_floppy(c), document.createTextNode("×" + conteggio[c]),
            $("<span class='mon-nascosto'>").text(" " + c))[0];
    });
}

// tutto ciò che si sa di una cella in questo momento: lo usano il monitor e lo zoom
function c_dati_cella(p) {
    var n = p.numero, scelta = c_s.fase === "scelta", ordine = c_s.fase === "ordine";
    var stato = c_s.stato[n] || { marchi: 0, ruolo: "leale" };
    var nota = c_s.note[n] || { testo: "", etichetta: null };
    var spia = c_s.spie.indexOf(n) !== -1;
    var gratis = !spia && c_cella_sorvegliata() === n;
    var scelto = (scelta && c_s.celle.indexOf(n) !== -1) || (ordine && c_s.cellaOrdine === n);
    var rapporto = !spia && c_s.rapporti && c_s.rapporti.round === c_s.round &&
        c_s.rapporti.lista.find(function (r) { return r.cella === n; });
    var voce = c_voce_round(c_s.round);
    var osservata = c_s.osservate.indexOf(n) !== -1;

    // un solo stato breve, il più importante
    var segno = "";
    if (c_s.visti.indexOf(n) !== -1) segno = "Scoperto";
    else if (gratis) segno = "Sorvegliata";
    else if (ordine && scelto) segno = "Bersaglio";
    else if (scelta && scelto) segno = c_bloccato() ? "Osservata" : "Da osservare";
    else if (!rapporto && osservata) segno = "Osservata";

    return {
        numero: n, spia: spia, gratis: gratis, scelto: scelto, rapporto: rapporto, osservata: osservata,
        segno: segno, marchi: spia ? null : stato.marchi,
        attiva: scelto || gratis || (!spia && (osservata || !!rapporto)),
        informatore: stato.ruolo === "informatore",
        allarme: !spia && !!c_s.log && c_s.log.round >= c_s.round - 1 && c_s.log.celle.indexOf(n) !== -1,
        ispezionata: !spia && voce.ispezione && voce.ispezione.find(function (v) { return v.cella === n; }),
        nota: nota.testo, etichetta: nota.etichetta ? c_NOMI_ETICHETTE[nota.etichetta] : ""
    };
}

function c_disegna_monitor() {
    var puntando = c_s.fase === "ordine" && !c_bloccato() && c_s.sceltaOrdine === "sorveglianza";
    $("#monitor .monitor").each(function (k) {
        var el = $(this), p = c_s.prigionieri[k];
        var info = el.find(".mon-info").empty();
        var sel = el.find(".seleziona");
        if (!p) {
            el.attr("class", "monitor spento").removeAttr("data-numero");
            sel.prop("disabled", true).attr("aria-label", "Cella vuota").removeAttr("data-numero aria-describedby");
            info.append($("<p class='mon-vuoto'>").text("Cella vuota"));
            return;
        }
        var d = c_dati_cella(p), spia = d.spia, rapporto = d.rapporto, informatore = d.informatore;

        el.attr({ "class": "monitor", "data-numero": d.numero })
            .toggleClass("spia", spia).toggleClass("scelta", d.scelto)
            .toggleClass("chiaro", !!rapporto)
            .toggleClass("sorvegliata", d.gratis).toggleClass("puntabile", puntando && !spia);
        // le celle occupate si aprono in ogni fase; la Spia no, non c'è più niente da vedere. Lo stato scelto lo dice la barra
        sel.attr({ "data-numero": d.numero, "aria-describedby": "mon-info-" + k, "aria-haspopup": spia ? null : "dialog",
            "aria-label": spia ? p.nome + " è la Spia, fuori dall'anello" : "Apri la cella di " + p.nome }).prop("disabled", spia);
        info.append(c_barra_monitor(p, d.segno, d.marchi, d.attiva));

        var corpo = $("<div class='mon-corpo'>").appendTo(info);
        var sinistra = $("<div class='mon-sinistra'>").appendTo(corpo);
        var icone = $("<div class='mon-icone'>").appendTo(sinistra);
        var nascosto = function (testo) { sinistra.append($("<span class='mon-nascosto'>").text(testo)); };
        if (spia) sinistra.append($("<p class='mon-vuoto'>").text("Fuori dall'anello"));

        if (rapporto && rapporto.bigliettino) {
            icone.append(c_icona_monitor("busta", "ha mandato un bigliettino: “" + rapporto.bigliettino + "”"));
        }
        if (informatore) icone.append(c_icona_monitor("occhio", "informatore, lo sai solo tu"));
        if (d.allarme) icone.append(c_icona_monitor("sirena", "allarme sensori"));
        if (d.ispezionata && !rapporto) {
            icone.append(c_icona_monitor("floppy", "ispezione: " + c_testo_frammenti(d.ispezionata.quanti))
                .append($("<b aria-hidden='true'>").text(d.ispezionata.quanti)));
        }

        if (rapporto) {
            var riquadro = $("<div class='mon-riquadro'>").appendTo(sinistra);
            riquadro.append($("<p class='mon-azione'>").text(c_VERBI_AZIONI[rapporto.azione]));
            if (rapporto.azione === "passare" && c_ha_destinatario(rapporto)) {
                riquadro.append(c_destinatario(rapporto.destinatario));
            }
            corpo.append(c_colonna_frammenti(rapporto.inventario || {}));
        }
        else {
            // "Informatore" è già detto dall'occhio: non si ripete
            var aVista = informatore && d.etichetta === "Informatore" ? "" : d.etichetta;
            if (aVista) {
                sinistra.append($("<p class='mon-riquadro mon-etichetta'>").text(aVista));
                if (d.nota) nascosto("nota: " + d.nota);
            }
            else if (d.nota) icone.append(c_icona_monitor("foglietto", "nota: " + d.nota));
        }
    });
}

//----------------------------------------------------------------------------------
// FUNZIONI: lo zoom su un monitor (una cella alla volta)

var c_DURATA_ZOOM = 500;
var c_zoom = { numero: null, anim: [], quando: 0, fine: null };

// rettangolo finale della cella ingrandita (il vetro): stesse proporzioni del monitor.
// Attorno c'è la cornice (#zoom-finestra::before: 76px sopra, 113 sotto, 72 ai lati): tutto sta tra y 60 e y 996
function c_posto_zoom(m) {
    var w = Math.min(1210, 747 * m[2] / m[3]), h = w * m[3] / m[2];
    return [(1900 - w) / 2, 136 + (747 - h) / 2, w, h];
}

function c_apri_zoom(numero) {
    var k = c_s.prigionieri.findIndex(function (p) { return p.numero === numero; });
    if (k === -1 || c_s.spie.indexOf(numero) !== -1 || c_s.ruolo !== "guardiano" || c_s.pannello || c_zoom.numero !== null) return;
    c_ferma_zoom(); // se stava ancora tornando indietro si riparte da capo
    c_zoom.numero = numero;
    c_zoom.quando = Date.now();
    $("#s3 .errore").prop("hidden", true);

    var m = c_MONITOR[k], f = c_posto_zoom(m), s = f[2] / m[2];
    var lastra = $("#zoom-finestra").css({ left: f[0], top: f[1], width: f[2], height: f[3] });
    $("#zoom-cella").prop("hidden", false);
    $("#s3").addClass("zoom-aperto");
    c_disegna_zoom();
    lastra[0].focus({ preventScroll: true });

    // la stanza e la cella ingrandita fanno lo stesso movimento: restano sovrapposte a ogni istante
    var fermo = "translate(0px, 0px) scale(1)";
    var opzioni = { duration: c_senza_movimento() ? 0 : c_DURATA_ZOOM, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" };
    var lineare = { duration: opzioni.duration, fill: "both" };
    c_zoom.anim = [
        $("#stanza")[0].animate([{ transform: fermo },
            { transform: "translate(" + (f[0] - m[0] * s) + "px, " + (f[1] - m[1] * s) + "px) scale(" + s + ")" }], opzioni),
        lastra[0].animate([{ transform: "translate(" + (m[0] - f[0]) + "px, " + (m[1] - f[1]) + "px) scale(" + 1 / s + ")" },
            { transform: fermo }], opzioni),
        // all'inizio la cella ingrandita sfuma sopra il monitor vero, senza scatti
        lastra[0].animate([{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1 }], lineare),
        $("#zoom-cella .zoom-buio")[0].animate([{ opacity: 0 }, { opacity: 1 }], lineare)
    ];
}

// toglie di mezzo lo zoom: stanza ferma, cella ingrandita nascosta
function c_ferma_zoom() {
    clearTimeout(c_zoom.fine);
    c_zoom.anim.forEach(function (a) { a.cancel(); });
    c_zoom.anim = [];
    $("#zoom-cella").prop("hidden", true);
    $("#s3").removeClass("zoom-aperto");
}

// "subito": senza movimento e senza riportare il fuoco (cambio schermata, altro pannello)
function c_chiudi_zoom(subito) {
    if ($("#zoom-cella").prop("hidden")) return;
    var numero = c_zoom.numero;
    c_zoom.numero = null;
    if (subito) return c_ferma_zoom();
    if (numero === null) return; // sta già tornando indietro
    if (c_senza_movimento()) c_ferma_zoom();
    else {
        c_zoom.anim.forEach(function (a) { a.reverse(); });
        // un timer, non l'evento di fine animazione: arriva anche se la pagina non si sta ridisegnando
        c_zoom.fine = setTimeout(c_ferma_zoom, c_DURATA_ZOOM + 40);
    }
    var monitor = $('#monitor .seleziona[data-numero="' + numero + '"]')[0];
    if (monitor) monitor.focus({ preventScroll: true });
}

// il pulsante in basso: [testo, perché è spento] oppure null se in questa fase non c'è
function c_comando_zoom(d) {
    var inviata = c_bloccato() ? "Scelta già inviata" : "";
    if (c_s.fase === "scelta") {
        var perche = inviata;
        if (!perche && d.gratis) perche = "Già sotto Sorveglianza speciale";
        else if (!perche && !d.scelto && c_s.celle.length >= c_max_celle()) {
            perche = c_max_celle() < 2 ? "Vigilanza insufficiente" : "Hai già scelto 2 celle";
        }
        return [d.scelto ? "Non osservare" : "Osserva questa cella", perche];
    }
    if (c_s.fase === "ordine" && c_s.sceltaOrdine === "sorveglianza") {
        return [d.scelto ? "Non sorvegliare" : "Sorveglia questa cella", inviata];
    }
    return null;
}

function c_disegna_zoom() {
    if (c_zoom.numero === null) return;
    var k = c_s.prigionieri.findIndex(function (p) { return p.numero === c_zoom.numero; });
    // se intanto è diventato la Spia, la cella si chiude
    if (k === -1 || c_s.spie.indexOf(c_zoom.numero) !== -1) return c_chiudi_zoom(true);
    var p = c_s.prigionieri[k], d = c_dati_cella(p), r = d.rapporto;
    var lastra = $("#zoom-finestra").attr("aria-label", "Cella di " + p.nome)
        .toggleClass("chiaro", !!r)
        .toggleClass("scelta", d.scelto).toggleClass("sorvegliata", d.gratis);
    lastra.find(".zoom-testa").empty().append(c_barra_monitor(p, d.segno, d.marchi, d.attiva));

    // le icone del monitor, ognuna con la sua spiegazione
    var dati = lastra.find(".zoom-dati").empty();
    var riga = function (voce, valore, icona) { dati.append(c_riga_log(voce, valore, icona)); };
    if (d.allarme) riga("allarme, può essere falso", "", "sirena");
    if (d.informatore) riga("informatore, lo sai solo tu", "", "occhio");
    // con la cella osservata i frammenti si leggono già nella colonna
    if (d.ispezionata && !r) riga("ispezione", c_testo_frammenti(d.ispezionata.quanti), "floppy");
    if (d.nota) riga("nota", d.nota, "foglietto");
    // "Informatore" è già detto dall'occhio: non si ripete
    if (d.etichetta && !(d.informatore && d.etichetta === "Informatore")) riga("etichetta", d.etichetta);
    if (!dati.children().length && !r) riga(d.osservata ? "nessun dato" : "nessun dato, non osservata");

    var rapporto = lastra.find(".zoom-rapporto").empty().prop("hidden", !r);
    lastra.find(".mon-colonna").remove();
    if (r) {
        var azione = $("<p class='zoom-azione'>").text(c_VERBI_AZIONI[r.azione]);
        if (r.azione === "passare" && c_ha_destinatario(r)) azione.append(" ", c_destinatario(r.destinatario));
        rapporto.append(azione);
        var usati = c_floppy_in_fila(c_conta_lista(r.frammenti));
        if (usati.length) rapporto.append($("<p class='zoom-usati'>").append($("<span>").text("frammenti usati"), usati));
        if (r.bigliettino) {
            rapporto.append(c_riga_log("bigliettino", "“" + r.bigliettino + "”", "busta"));
        }
        lastra.find(".zoom-corpo").append(c_colonna_frammenti(r.inventario || {}));
    }

    var comando = c_comando_zoom(d), box = lastra.find(".zoom-comando");
    var pulsante = box.find(".zoom-osserva");
    var aveva = document.activeElement === pulsante[0];
    box.prop("hidden", !comando);
    if (!comando) {
        if (aveva) lastra[0].focus({ preventScroll: true });
        return;
    }
    pulsante.text(comando[0]).attr("aria-disabled", String(!!comando[1])).toggleClass("pieno", !d.scelto && !comando[1]);
    box.find(".zoom-perche").text(comando[1]);
}

function c_disegna_colonna() {
    var annotati = c_s.prigionieri.filter(function (p) {
        var n = c_s.note[p.numero];
        return n && (n.testo || n.etichetta);
    }).length;
    var registrati = 0;
    for (var k = 1; k <= c_s.roundTotali; k++) if (c_voce_round(k).giocato) registrati++;
    $("#log-archivio .annotati").text(annotati + " di " + c_s.prigionieri.length);
    $("#log-archivio .registrati").text(registrati + " di " + c_s.roundTotali);
    $("#archivio-colonna .riga-archivio").each(function (i) {
        var b = $(this).empty();
        if (i < 5) {
            var p = c_s.prigionieri[i];
            b.prop("disabled", !p).removeClass("spenta");
            if (!p) {
                b.attr("aria-label", "Cella vuota").append($("<span class='riga-nome'>").text("—"));
                return;
            }
            var nota = c_s.note[p.numero];
            b.attr("aria-label", "Archivio di " + p.nome + " (" + p.colore + ")")
                .append(c_pallino(p.colore), $("<span class='riga-nome'>").text(p.nome));
            if (nota && nota.etichetta) b.append($("<span class='riga-spia'>").text(c_ETICHETTE_BREVI[nota.etichetta]));
            return;
        }
        var r = i - 4;
        var v = c_voce_round(r);
        var spie = c_stato_round(r);
        b.toggleClass("spenta", !v.giocato && r !== c_s.round).prop("disabled", false)
            .attr("aria-label", "Round " + r + (spie ? ", " + spie : ""))
            .append($("<span class='riga-nome'>").text("R" + r), $("<span class='riga-spia'>").text(spie));
    });
}

// stato breve di un round: allarmi scattati oppure in corso
function c_stato_round(r) {
    var v = c_voce_round(r);
    if (v.log) return v.log.length + (v.log.length === 1 ? " allarme" : " allarmi");
    return r === c_s.round ? "in corso" : "";
}

// la chat che il Guardiano sta ascoltando, o l'ultima ascoltata
function c_ultima_chat() {
    for (var r = c_s.roundTotali; r >= 1; r--) {
        var v = c_voce_round(r);
        if (v.chat.length) return v;
    }
    return null;
}

function c_stato_chat() {
    if (c_s.fase === "oraAria_voto" && c_s.risultato === null) return "voto";
    if (c_s.fase === "oraAria_chat" && c_s.risultato === null) return c_s.silenzio ? "silenzio" : "ascolto";
    return "spenta";
}

function c_disegna_schermo_chat() {
    var stato = c_stato_chat();
    // "ascolto" e "voto": sta succedendo adesso, quindi il contorno pulsa
    var dal_vivo = stato === "ascolto" || stato === "voto";
    var el = $("#schermo-chat").attr("class", "oggetto sagoma " + stato).toggleClass("richiamo", dal_vivo);
    el.children(":not(.contorno)").remove();
    var titoli = { ascolto: "Linea intercettata", voto: "Votazione in corso",
        silenzio: "Il Partito non concede parola", spenta: "Linea chiusa" };
    el.append($("<b>").text(titoli[stato]));
    if (stato === "ascolto") {
        c_s.chat.slice(-3).forEach(function (m) {
            el.append($("<span>").append(c_pallino(c_prigioniero(m.autore).colore), document.createTextNode(m.testo)));
        });
    }
    var ultima = stato === "spenta" ? c_ultima_chat() : null;
    var log = $("#log-chat");
    log.find(".stato").text(titoli[stato].toLowerCase().replace("partito", "Partito"));
    log.find(".quanti").text(ultima ? ultima.chat.length + " nell'ultima Linea aperta (round " + ultima.round + ")"
        : c_s.chat.length && stato !== "spenta" ? c_s.chat.length : "nessuno");
    log.find(".apertura").text(ultima ? "clicca lo schermo per rileggere l'ultima chat"
        : dal_vivo ? "clicca lo schermo per leggere la chat" : "clicca lo schermo per aprirlo");
}

function c_disegna_schermo_log() {
    var el = $("#schermo-log"), log = $("#log-sensori");
    el.children(":not(.contorno)").remove();
    el.toggleClass("pieno", !!c_s.log && c_s.log.celle.length > 3);
    log.find(".stato").text(c_s.log ? "dati del round " + c_s.log.round
        : c_s.round < 2 ? "attivi dal round 2" : "nessun dato");
    log.find(".quanti").text(c_s.log && c_s.log.celle.length ? c_s.log.celle.length : "nessuno");
    if (c_s.log) {
        el.append($("<b>").text("Sensori · R" + c_s.log.round));
        c_s.log.celle.forEach(function (n) {
            var p = c_prigioniero(n);
            el.append($("<span class='voce-log'>").append(c_pallino(p.colore), $("<span>").text(p.nome)));
        });
        el.append($("<span class='nota-log'>").text(c_s.log.celle.length ? "Uno può essere falso" : "Nessun allarme"));
    }
    else {
        el.append($("<b>").text("Sensori"),
            $("<span class='nota-log'>").text(c_s.round < 2 ? "Attivi dal round 2" : "Nessun dato"));
    }
}

// l'Ordine emanato nel round r (o null)
function c_ordine_del_round(r) {
    return c_s.ordine && c_s.ordine.round === r ? c_s.ordine : c_voce_round(r).ordine;
}

// l'Ordine in vigore adesso: Sorveglianza e Ispezione valgono nel round dopo, il Silenzio subito
function c_ordine_in_vigore() {
    var prima = c_ordine_del_round(c_s.round - 1), ora = c_ordine_del_round(c_s.round);
    if (ora && ora.tipo === "silenzio") return ora;
    if (c_s.silenzio && c_s.fase !== null && c_s.fase.indexOf("oraAria") === 0) return { tipo: "silenzio", cella: null };
    return prima && prima.tipo !== "silenzio" ? prima : null;
}

// stato breve di un Ordine per lo schermo: [classe, testo]
function c_stato_breve(o) {
    var vigore = c_ordine_in_vigore(), ora = c_ordine_del_round(c_s.round);
    if (vigore && vigore.tipo === o) return ["attivo", "attivo"];
    if (ora && ora.tipo === o) return ["attivo", "dal R" + (c_s.round + 1)];
    if (c_s.fase === "ordine" && c_s.sceltaOrdine === o) return ["scelto", c_bloccato() ? "inviato" : "scelto"];
    if (c_s.ordiniDisponibili.indexOf(o) === -1) return ["usato", "usato"];
    if (o === "silenzio") {
        // si emana solo nei round 3 e 6, finché non è finita la Fase 3
        var passata = c_s.fase !== null && (c_s.fase === "aggiornamento" || c_s.fase.indexOf("oraAria") === 0);
        var r = c_s.round + (passata ? 1 : 0);
        if (r > 6) return ["usato", "scaduto"];
        if (r !== 3 && r !== 6) return ["", r < 3 ? "round 3" : "round 6"];
    }
    return ["", "pronto"];
}

function c_disegna_schermo_ordini() {
    var el = $("#schermo-ordini"), log = $("#log-ordini"), n = c_s.ordiniDisponibili.length;
    var scegli = c_s.fase === "ordine" && !c_bloccato();
    el.children(":not(.contorno)").remove();
    el.append($("<b>").text("Ordini"));
    ["sorveglianza", "ispezione", "silenzio"].forEach(function (o) {
        var s = c_stato_breve(o);
        el.append($("<span class='voce-ordine'>").addClass(s[0])
            .append($("<span>").text(c_maiuscola(o)), " ", $("<span>").text(s[1])));
    });
    el.toggleClass("richiamo", scegli && !c_s.sceltaOrdine && n > 0);
    var v = c_ordine_in_vigore();
    log.find(".quanti").text(n ? n + " di 3" : "nessuno");
    log.find(".vigore").text(!v ? "nessuno" : c_NOMI_ORDINI[v.tipo] + (v.cella !== null ? " su " + c_nome_colore(v.cella) : ""));
    log.find(".apertura").text(scegli ? "clicca lo schermo per scegliere un Ordine" : "clicca lo schermo per leggere le carte");
}

// il pulsante rosso: comando = riga sopra, pronta = si può confermare
function c_disegna_conferma_guardiano() {
    var scelta = c_s.fase === "scelta", ordine = c_s.fase === "ordine";
    var n = c_s.celle.length, o = c_s.sceltaOrdine;
    var comando = "", pronta = false, scelto = false, istruzione = "";
    if (c_bloccato()) comando = c_s.confermato ? "scelta inviata" : "invio in corso";
    else if (scelta) {
        pronta = true;
        scelto = n > 0;
        comando = n === 0 ? "conferma: non guardare nessuno" : "conferma: osserva " + n + (n === 1 ? " cella" : " celle");
    }
    else if (ordine && o === "sorveglianza" && c_s.cellaOrdine === null) {
        comando = "manca la cella";
        istruzione = "Apri la cella da sorvegliare";
    }
    else if (ordine) {
        pronta = true;
        scelto = !!o;
        comando = !o ? "conferma: nessun Ordine" : o === "sorveglianza"
            ? "conferma: sorveglia " + c_nome_colore(c_s.cellaOrdine)
            : "conferma: " + c_NOMI_ORDINI[o];
        if (o === "sorveglianza") istruzione = "Per cambiare, apri un'altra cella";
    }
    $("#conferma-guardiano").attr({ "aria-disabled": String(!pronta), "aria-label": "Pulsante rosso: " + (comando || "in attesa") })
        .toggleClass("richiamo", pronta && scelto)
        .find(".comando").prop("hidden", !comando).find("b").text(comando.replace(": ", ":\n")); // su due righe: resta stretta sopra il pulsante
    $("#conferma-guardiano .cursore").prop("hidden", !pronta);
    var log = $("#log-conferma");
    log.find(".stato").text(pronta ? "pronto" : comando || "in attesa");
    log.find(".apertura").text(!pronta ? "nessuno" : "clicca il pulsante rosso per "
        + (scelta ? (n === 0 ? "non guardare nessuno" : "osservare " + n + (n === 1 ? " cella" : " celle"))
            : !o ? "non emanare Ordini" : "emanare l'Ordine"));
    $("#istruzione").prop("hidden", !istruzione).find("span").text(istruzione);
}

// ---------- il pannello ingrandito (uno solo alla volta) ----------

function c_apri_pannello(tipo, valore, ritorno) {
    if (c_s.ruolo !== "guardiano") return;
    c_chiudi_zoom(true);
    if (!c_s.pannello) c_ritorno_fuoco = ritorno || null;
    c_s.pannello = { tipo: tipo, valore: valore };
    $("#s3 .errore").prop("hidden", true); // un vecchio avviso non deve coprire il pannello
    if (tipo === "cifrario") c_s.nuovoSpia = false;
    $("#finestra-torre .corpo").empty();
    $("#velo-torre").prop("hidden", false);
    c_disegna_torre();
    $("#finestra-torre").focus();
}

function c_chiudi_pannello() {
    if (!c_s.pannello) return;
    c_salva_traduzioni();
    c_s.pannello = null;
    c_sto_ridisegnando = true;
    $("#velo-torre").prop("hidden", true);
    $("#finestra-torre .corpo, #finestra-torre nav").empty();
    c_sto_ridisegnando = false;
    if (c_ritorno_fuoco) $(c_ritorno_fuoco).focus();
}

// ridisegna il contenuto senza perdere focus, testo in scrittura e scorrimento
function c_disegna_pannello() {
    var p = c_s.pannello;
    if (!p) return;
    var finestra = $("#finestra-torre");
    var corpo = finestra.find(".corpo");
    var attivo = document.activeElement;
    var chiave = finestra[0].contains(attivo) ? $(attivo).attr("data-fuoco") : null;
    var inizio = chiave && attivo.selectionStart, fine = chiave && attivo.selectionEnd;
    var scorri = corpo.scrollTop();
    var lista = corpo.find(".chat-lista")[0];
    var inFondo = !lista || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 30;
    var scorriLista = lista ? lista.scrollTop : 0;

    c_sto_ridisegnando = true;
    var crt = c_TIPI_CRT.indexOf(p.tipo) !== -1;
    finestra.attr("class", "p-" + p.tipo + (crt ? " crt" : ""));
    corpo.empty();
    var nav = finestra.find("nav").empty().prop("hidden", p.tipo !== "detenuto" && p.tipo !== "round");
    if (!nav.prop("hidden")) c_disegna_linguette(nav, p);
    else if (crt) finestra.addClass("senza-elenco");
    var icona = { detenuto: "cassetto", round: "cartella", chat: "onda", log: "sirena", ordini: "foglio" }[p.tipo];
    finestra.find(".crt-icona").html(icona ? c_icona(icona) : "");
    finestra.find(".crt-conta").text("");
    // riga di stato; per il detenuto la prima voce la scrive la scheda
    finestra.find(".riga-stato").prop("hidden", p.tipo === "cifrario");
    finestra.find(".stato-info").text(p.tipo === "ordini" ? "si emanano nella fase 3" : "sola lettura");
    finestra.find(".stato-round").text("round " + c_s.round + " di " + c_s.roundTotali);
    var titolo = {
        detenuto: c_pannello_detenuto, round: c_pannello_round, chat: c_pannello_chat,
        log: c_pannello_log, ordini: c_pannello_ordini, cifrario: c_pannello_cifrario
    }[p.tipo](corpo, p.valore);
    finestra.find("h2").text(titolo);
    c_sto_ridisegnando = false;

    corpo.scrollTop(scorri);
    var nuova = corpo.find(".chat-lista")[0];
    if (nuova) nuova.scrollTop = inFondo ? nuova.scrollHeight : scorriLista;
    if (chiave) {
        var el = finestra.find('[data-fuoco="' + chiave + '"]:enabled')[0];
        if (!el) finestra.focus();
        else {
            el.focus({ preventScroll: true });
            if (el.tagName === "INPUT") el.setSelectionRange(inizio, fine);
        }
    }
}

function c_scrivi_contatore(testo) { $("#finestra-torre .crt-conta").text(testo); }

function c_icona(nome) {
    return "<svg viewBox='0 0 16 16' width='24' height='24' shape-rendering='crispEdges' fill='currentColor' aria-hidden='true'><path fill-rule='evenodd' d='" + c_ICONE[nome] + "'/></svg>";
}

// l'elenco per passare da un elemento dell'archivio all'altro
function c_disegna_linguette(nav, p) {
    c_gruppo_elenco(nav, "cassetto", "Detenuti");
    c_s.prigionieri.forEach(function (g) {
        c_voce_elenco(nav, "detenuto", g.numero, "ling-d" + g.numero, p)
            .children().append(c_pallino(g.colore), $("<span class='voce-nome'>").text(g.nome));
    });
    c_gruppo_elenco(nav, "cartella", "Round");
    for (var r = 1; r <= c_s.roundTotali; r++) {
        c_voce_elenco(nav, "round", r, "ling-r" + r, p)
            .addClass("round").toggleClass("non-giocato", !c_voce_round(r).giocato && r !== c_s.round)
            .children().append($("<span class='voce-nome'>").text("Round " + r),
                $("<span class='voce-stato'>").text(c_stato_round(r)));
    }
}

function c_gruppo_elenco(nav, icona, nome) {
    $("<p class='elenco-gruppo'>")
        .html(c_icona(icona))
        .append($("<span>").text("─ " + nome + " ─")).appendTo(nav);
}

function c_voce_elenco(nav, tipo, valore, fuoco, p) {
    return $("<button type='button' class='btn linguetta'>")
        .attr({ "data-tipo": tipo, "data-valore": valore, "data-fuoco": fuoco,
            "aria-pressed": p.tipo === tipo && p.valore === valore })
        .append("<span class='voce-riga'>").appendTo(nav);
}

function c_sezione(corpo, titolo) {
    var s = $("<section>").append($("<h3>").text(titolo)).appendTo(corpo);
    return s;
}

function c_blocco_rapporto(r, conNome) {
    var el = $("<div class='rapporto'>");
    if (conNome) el.append($("<div>").append(c_nome_pallino(r.cella)));
    el.append($("<div>").text("Azione: " + c_testo_azione(r)));
    if (r.frammenti && r.frammenti.length) el.append(c_conteggio_colori("Frammenti usati:", c_conta_lista(r.frammenti)));
    if (r.inventario) el.append(c_conteggio_colori("Inventario:", r.inventario));
    if (r.azione === "passare") el.append($("<div>").text("Bigliettino: " + (r.bigliettino ? "“" + r.bigliettino + "”" : "nessuno")));
    return el;
}

function c_pannello_detenuto(corpo, n) {
    var p = c_prigioniero(n);
    var stato = c_s.stato[n] || { marchi: 0, ruolo: "leale" };
    var nota = c_s.note[n] || { testo: "", etichetta: null };
    var spia = c_s.spie.indexOf(n) !== -1;
    c_scrivi_contatore((c_s.prigionieri.indexOf(p) + 1) + "/" + c_s.prigionieri.length);
    var scheda = $("<div class='scheda'>").appendTo(corpo);

    // foto virata al verde del fosforo
    $("<div class='foto-fosforo'>").append($("<img class='scheda-foto'>").attr({
        src: "img/scheda-" + (c_NUMERO_SCHEDA[p.colore] || 1) + ".jpg",
        alt: "Scheda segnaletica di " + p.nome })).appendTo(scheda);
    var dati = $("<div class='dati'>").appendTo(scheda);
    var caselle = $("<span class='caselle' aria-hidden='true'>");
    for (var m = 0; m < 2; m++) caselle.append($("<i>").toggleClass("piena", m < stato.marchi));
    dati.append($("<p class='riga-dato'>").text(spia ? "stato: fuori dall'anello, è la Spia" : "stato: nell'anello"),
        $("<p class='riga-dato'>").text("colore: " + p.colore),
        $("<p class='riga-dato'>").text("marchi: " + stato.marchi + " di 2").append(caselle));
    if (stato.ruolo === "informatore") dati.append($("<p><span class='tag forte'>Informatore · solo tu lo vedi</span></p>"));

    // annotazione: la bozza resta finché non si salva
    var bozza = c_s.bozze["nota" + n] || { testo: nota.testo, etichetta: nota.etichetta || "" };
    var form = $("<form class='form-nota'>").attr("data-numero", n).appendTo(corpo);
    form.append($("<label for='nota-testo'>").text("Nota (max 40 caratteri)"),
        $("<div class='riga-comando'>").append($("<span aria-hidden='true'>").text(">"),
            $("<input id='nota-testo' type='text' maxlength='40' autocomplete='off' data-fuoco='nota'>").val(bozza.testo)));
    var scelte = $("<div class='etichette'>").appendTo(form);
    [["", "Nessuna"], ["sospetto", "Sospetto"], ["leale", "Leale?"], ["informatore", "Informatore"]].forEach(function (e) {
        $("<button type='button' class='btn'>").attr({ "data-etichetta": e[0], "data-fuoco": "et-" + e[0],
            "aria-pressed": bozza.etichetta === e[0] }).text(e[1]).appendTo(scelte);
    });
    var modificata = bozza.testo !== nota.testo || bozza.etichetta !== (nota.etichetta || "");
    form.append($("<button type='submit' class='btn pieno' data-fuoco='salva'>").text("Salva nota"),
        $("<span class='stato-nota'>").text(modificata ? "Non ancora salvata" : ""));
    $("#finestra-torre .stato-info").text("nota: " +
        (modificata ? "non ancora salvata" : nota.testo || nota.etichetta ? "salvata" : "vuota"));

    var storia = c_sezione(corpo, "Visto di " + p.nome);
    var vuoto = true;
    for (var r = c_s.roundTotali; r >= 1; r--) {
        var v = c_voce_round(r);
        var rapporto = v.rapporti.find(function (x) { return x.cella === n; });
        var isp = v.ispezione && v.ispezione.find(function (x) { return x.cella === n; });
        var allarme = v.log && v.log.indexOf(n) !== -1;
        if (!rapporto && !isp && !allarme) continue;
        vuoto = false;
        var box = $("<div class='voce'>").append($("<h4>").text("Round " + r)).appendTo(storia);
        if (rapporto) box.append(c_blocco_rapporto(rapporto, false));
        if (isp) box.append($("<p>").text("Ispezione: " + c_testo_frammenti(isp.quanti)));
        if (allarme) box.append($("<p class='rosso'>").text("⚠ Allarme dei sensori"));
    }
    if (vuoto) storia.append($("<p>").text("Ancora niente."));
    return p.nome + " · Detenuto " + ("0" + (n + 1)).slice(-2);
}

function c_pannello_round(corpo, r) {
    var v = c_voce_round(r);
    c_scrivi_contatore(r + "/" + c_s.roundTotali);
    if (!v.giocato && r !== c_s.round) {
        corpo.append($("<p class='stato-vuoto'>").text("Round non ancora giocato."));
        return "Round " + r;
    }
    var colonne = $("<div class='due-colonne uguali'>").appendTo(corpo);
    var sinistra = $("<div>").appendTo(colonne), destra = $("<div>").appendTo(colonne);

    var oss = c_sezione(sinistra, "Celle osservate");
    v.rapporti.forEach(function (x) { oss.append(c_blocco_rapporto(x, true)); });
    if (!v.rapporti.length) oss.append($("<p>").text("Nessuna."));
    if (v.ispezione) {
        var isp = c_sezione(sinistra, "Ispezione generale");
        v.ispezione.forEach(function (x) {
            isp.append($("<p>").append(c_nome_pallino(x.cella), document.createTextNode(": " + c_testo_frammenti(x.quanti))));
        });
    }

    var log = c_sezione(destra, "Log dei sensori");
    (v.log || []).forEach(function (n) { log.append($("<p>").append(c_nome_pallino(n))); });
    if (!v.log || !v.log.length) log.append($("<p>").text(v.log ? "Nessun allarme." : "Nessun dato."));
    c_sezione(destra, "Ordine").append($("<p>").text(v.ordine
        ? c_NOMI_ORDINI[v.ordine.tipo] + (v.ordine.cella !== null ? " · cella " + c_nome_colore(v.ordine.cella) : "")
        : "Nessuno."));
    var spie = c_sezione(destra, "Messaggi della Spia");
    v.spie.forEach(function (m) {
        spie.append($("<div class='voce-glifo'>").append(c_riquadro_glifo(m.glifi[0]), c_riquadro_glifo(m.glifi[1]), c_nome_pallino(m.spia)));
    });
    if (!v.spie.length) spie.append($("<p>").text("Nessuno."));
    if (v.chat.length || v.voto) {
        var ora = c_sezione(destra, "Linea aperta");
        v.chat.forEach(function (m) { ora.append(c_messaggio(m.autore, m.testo)); });
        if (v.voto) {
            var ul = $("<ul class='voti-piccoli'>").appendTo(ora);
            if (v.voto.voti.length) c_elenco_voti(ul, v.voto.voti);
            ora.append($("<p>").text(c_testo_verdetto(v.voto.accusato, v.voto.esito)));
        }
    }
    return "Round " + r;
}

function c_messaggio(autore, testo) {
    var p = c_prigioniero(autore);
    return $("<p class='messaggio'>").append($("<b>").append(c_pallino(p.colore),
        document.createTextNode(p.nome)), $("<span>").text(testo));
}

// sola lettura: il Guardiano ascolta e basta
function c_pannello_chat(corpo) {
    var stato = c_stato_chat();
    var v = stato === "spenta" ? c_ultima_chat() : null;
    var messaggi = v ? v.chat : stato === "spenta" ? [] : c_s.chat;
    var avviso = stato === "ascolto" ? "Linea intercettata. Sola lettura."
        : stato === "voto" ? "Votazione in corso."
        : stato === "silenzio" ? "Il Partito non concede parola."
        : v ? "Ultima Linea aperta ascoltata (round " + v.round + "). Sola lettura." : "Linea chiusa.";
    c_scrivi_contatore(messaggi.length + (messaggi.length === 1 ? " messaggio" : " messaggi"));
    corpo.append($("<p class='avviso-chat'>").toggleClass("muto", stato === "silenzio").text(avviso));
    var lista = $("<div class='chat-lista' tabindex='0' data-fuoco='chat' aria-live='polite'>").appendTo(corpo);
    messaggi.forEach(function (m) { lista.append(c_messaggio(m.autore, m.testo)); });
    // cursore che aspetta il prossimo messaggio, solo a linea aperta
    if (stato === "ascolto") lista.append("<p class='riga-attesa' aria-hidden='true'>&gt;<i class='cursore'></i></p>");
    return "Linea aperta";
}

// una riga per round, dal più recente
function c_pannello_log(corpo) {
    if (!c_s.log) {
        corpo.append($("<p class='stato-vuoto'>").text(c_s.round < 2 ? "Attivi dal round 2." : "Nessun dato dai sensori."));
    }
    var righe = $("<tbody>");
    for (var r = c_s.roundTotali; r >= 1; r--) {
        var v = c_voce_round(r);
        if (!v.log) continue;
        var celle = $("<td>");
        v.log.forEach(function (n) { celle.append(c_nome_pallino(n)); });
        if (!v.log.length) celle.text("Nessun allarme.");
        righe.append($("<tr>").append($("<th scope='row'>").text("R" + r), celle,
            $("<td class='nota-log'>").text(v.log.length ? "Uno degli allarmi può essere falso." : "—")));
    }
    c_scrivi_contatore(righe.children().length + "/" + c_s.roundTotali);
    if (righe.children().length) {
        var testa = $("<tr>");
        ["Round", "Allarmi", "Nota"].forEach(function (t) { testa.append($("<th scope='col'>").text(t)); });
        $("<table class='registro'>").append($("<thead>").append(testa), righe).appendTo(corpo);
    }
    else if (c_s.log) corpo.append($("<p class='stato-vuoto'>").text("Nessun dato dai sensori."));
    return "Log degli allarmi";
}

function c_stato_ordine(o) {
    if (c_s.ordiniDisponibili.indexOf(o) === -1) return ["usato", "✗ Già usato"];
    if (o === "silenzio" && c_s.round !== 3 && c_s.round !== 6) return ["chiuso", "Non disponibile adesso: solo nei round 3 e 6"];
    if (c_s.fase !== "ordine" || c_bloccato()) return ["chiuso", "Non disponibile adesso: si emana nella Fase 3"];
    if (c_s.sceltaOrdine === o) return ["scelto", o === "sorveglianza" ? "✓ Selezionato: chiudi e scegli la cella" : "✓ Selezionato: chiudi e conferma"];
    return ["libero", "Disponibile: clicca per scegliere"];
}

// tre schede del terminale, una per Ordine
function c_pannello_ordini(corpo) {
    c_scrivi_contatore(c_s.ordiniDisponibili.length + "/3");
    var schede = $("<div class='schede-ordini'>").appendTo(corpo);
    ["sorveglianza", "ispezione", "silenzio"].forEach(function (o, i) {
        var s = c_stato_ordine(o);
        var b = $("<button type='button' class='area-ordine'>").addClass(s[0])
            .attr({ "data-ordine": o, "data-fuoco": "ord-" + o, "aria-pressed": s[0] === "scelto",
                "aria-disabled": s[0] === "usato" || s[0] === "chiuso",
                "aria-label": c_NOMI_ORDINI[o] + ". " + c_DESCRIZIONI_ORDINI[o] + " " + s[1] })
            .appendTo(schede);
        b.append($("<span class='ordine-numero'>").text("ORDINE 0" + (i + 1)),
            $("<span class='ordine-icona'>").html("<svg viewBox='0 0 120 104' width='120' height='104' aria-hidden='true'><path d='M60 6 114 98H6Z'/>" + c_ICONE_ORDINI[o] + "</svg>"),
            $("<span class='ordine-nome'>").text(c_NOMI_ORDINI[o]),
            $("<span class='ordine-voce'>").text("[EFFETTO]"),
            $("<span class='ordine-testo'>").text(c_DESCRIZIONI_ORDINI[o]),
            $("<span class='ordine-voce'>").text("[PERCHÉ TI SERVE]"),
            $("<span class='ordine-testo'>").text(c_PERCHE_ORDINI[o]),
            $("<span class='ordine-stato'>").text(s[1]));
    });
    if (c_s.fase === "ordine" && !c_bloccato()) {
        corpo.append($("<button type='button' class='btn nessun-ordine' data-fuoco='nessuno'>").text("Nessun Ordine"));
    }
    else corpo.append($("<p class='nota-ordini'>").text("Puoi consultarli sempre; si emanano solo nella Fase 3."));
    return "Ordini del Partito";
}

function c_pannello_cifrario(corpo) {
    // tutti i messaggi ricevuti, dal più recente
    var messaggi = c_s.messaggi.slice().sort(function (a, b) { return b.round - a.round; });
    if (!messaggi.length) corpo.append($("<p>").text("Nessun messaggio della Spia."));
    var colonne = $("<div class='due-colonne uguali'>").appendTo(corpo);
    var ricevuti = $("<div>").appendTo(colonne), traduzioni = $("<div>").appendTo(colonne);
    var glifi = [];
    if (messaggi.length) c_sezione(ricevuti, "Messaggi ricevuti");
    messaggi.forEach(function (m) {
        ricevuti.append($("<div class='voce-glifo'>").append($("<span class='quando'>").text("Round " + m.round),
            c_riquadro_glifo(m.glifi[0]), c_riquadro_glifo(m.glifi[1]), c_nome_pallino(m.spia)));
        m.glifi.forEach(function (g) { if (glifi.indexOf(g) === -1) glifi.push(g); });
    });
    if (messaggi.length) {
        ricevuti.append($("<p>").text("Primo glifo: una cella. Secondo: un'azione."));
        c_sezione(traduzioni, "Le tue traduzioni");
    }
    glifi.forEach(function (g) {
        var valore = c_s.bozze["trad" + g] !== undefined ? c_s.bozze["trad" + g] : c_s.traduzioni[g] || "";
        traduzioni.append($("<div class='voce-glifo'>").append(c_riquadro_glifo(g),
            $("<input type='text' class='traduzione' maxlength='40' autocomplete='off'>")
                .attr({ "data-glifo": g, "data-fuoco": "trad-" + g, placeholder: "Scrivi la traduzione",
                    "aria-label": "Traduzione del glifo " + g }).val(valore)));
    });
    return "Cifrario";
}

// manda al master le traduzioni scritte e non ancora salvate
function c_salva_traduzioni() {
    Object.keys(c_s.bozze).forEach(function (k) {
        if (k.indexOf("trad") !== 0) return;
        var glifo = k.slice(4), testo = c_s.bozze[k];
        delete c_s.bozze[k];
        if (testo !== (c_s.traduzioni[glifo] || "")) batur.sendControl("scrivi_traduzione", glifo, testo);
    });
}


//----------------------------------------------------------------------------------
// FUNZIONI: S4 spia

function c_disegna_spia() {
    if (c_s.ruolo !== "spia") return;
    c_disegna_avviso();
    var scelta = c_s.fase === "scelta", ordine = c_s.fase === "ordine", bloccato = c_bloccato();
    $("#spia-chi").empty().append(c_pallino(c_s.colore), $("<span>").text("Spia · " + c_prigioniero(c_s.numero).nome + " — fuori dall'anello"));
    $("#spia-tu").empty().append(c_pallino(c_s.colore), $("<span>").text("Tu"));

    var box = $("#celle-spia").empty();
    c_posizioni_anello(c_s.anello, null).forEach(function (pos) {
        var el = $("<button type='button' class='btn cella-spia'>")
            .css({ left: 650 + pos.x * 420, top: 540 + pos.y * 320 })
            .attr({ "data-numero": pos.numero, "aria-pressed": (scelta && c_s.bersaglio === pos.numero) || c_s.spiato === pos.numero })
            .prop("disabled", !scelta || bloccato)
            .append(c_nome_pallino(pos.numero));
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
            // il pallino lega il nome del colore alle celle, dove il colore non è scritto
            ul.append($("<li>").append(c_riquadro_glifo(v.glifo), $("<span>").append("= ",
                tipo === "cella" ? c_pallino(c_prigioniero(v.valore).colore) : "",
                document.createTextNode(tipo === "cella" ? c_nome_colore(v.valore) : c_NOMI_AZIONI[v.valore]))));
        });
        colonne.append($("<div>").append($("<b>").text(tipo === "cella" ? "Glifi-cella" : "Glifi-azione"), ul));
    });

    var esito = "Scegli una cella da spiare";
    if (c_s.esitoSpia) {
        esito = "Hai visto " + c_prigioniero(c_s.esitoSpia.cella).nome +
            ": " + c_NOMI_AZIONI[c_s.esitoSpia.azione];
    }
    else if (c_s.spiato !== null) esito = "Bersaglio: " + c_prigioniero(c_s.spiato).nome + ". L'esito arriva nella Fase 2.";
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
// FUNZIONI: O2 Linea aperta

function c_disegna_oraaria() {
    var aperta = c_s.fase !== null && c_s.fase.indexOf("oraAria") === 0;
    var spia = c_s.ruolo === "spia";
    var risultato = c_s.risultato !== null;
    // il Guardiano segue chat e voto dalla sua stanza: qui vede solo il risultato
    if (c_s.ruolo === "guardiano" && !risultato) aperta = false;
    // momento della Linea aperta: quando cambia, O2 si riapre da sola
    var momento = !aperta ? null : risultato || c_s.fase === "oraAria_esito" ? "risultato"
        : c_s.fase === "oraAria_voto" ? "voto" : "chat";
    var prigioniero = c_e_prigioniero();
    if (momento !== c_s.o2Momento) {
        c_s.o2Momento = momento;
        c_s.o2Chiuso = false;
        if (aperta && prigioniero) { // il pannello della cella si chiude
            c_ritorno_cella = null;
            c_chiudi_cella();
        }
    }
    c_disegna_terminale(prigioniero ? momento : null);
    $("#o2 .chiudi-o2").prop("hidden", !prigioniero); // solo i prigionieri possono chiuderla
    var chiusa = prigioniero && c_s.o2Chiuso;
    $("#o2").prop("hidden", !aperta || chiusa);
    if (!aperta || chiusa) return;
    c_chiudi_mappa(false); // la Linea aperta copre la cella

    var voto = !risultato && c_s.fase === "oraAria_voto";
    var chat = !risultato && c_s.fase === "oraAria_chat";

    // cosa mostrare: attesa (Spia o Silenzio), chat, voto o risultato
    var attesa = null;
    if (!risultato && spia) attesa = ["Gli altri sono in linea", "La Spia non partecipa: niente chat e niente voto. Vedrai il risultato."];
    else if (chat && c_s.silenzio) attesa = ["Il Partito non concede parola.", "Ordine Silenzio: la chat salta, si passa subito al voto."];

    $("#o2 .ascolta").toggleClass("spenta", spia);
    $("#o2 .momento").text(risultato ? "Risultato" : voto ? (c_s.silenzio ? "Voto · il Partito non concede parola" : "Voto")
        : c_s.silenzio ? "Ordine Silenzio" : "Chat");
    $("#o2 .timer").prop("hidden", risultato);
    $("#o2-attesa").prop("hidden", !attesa);
    if (attesa) {
        $("#o2-attesa .grande").text(attesa[0]);
        $("#o2-attesa .piccolo").text(attesa[1]);
    }
    $("#o2-chat").prop("hidden", !chat || !!attesa);
    $("#o2-voto").prop("hidden", !voto || !!attesa);
    $("#o2-risultato").prop("hidden", !risultato);

    c_disegna_spie();
    if (voto && !attesa) c_disegna_voto();
    if (risultato) c_disegna_risultato();
}

// il tastierino del terminale: cinque spie, accese quelle di chi è in linea
function c_disegna_spie() {
    var box = $("#o2 .o2-spie").empty();
    for (var k = 0; k < 5; k++) {
        var n = c_s.partecipanti[k], p = n === undefined ? null : c_prigioniero(n);
        if (!p) { $("<li aria-hidden='true'><i></i></li>").appendTo(box); continue; }
        $("<li>").attr("data-n", n).append($("<i aria-hidden='true'>").css("--luce", "var(--" + p.colore + ")"),
            $("<span>").text(n === c_s.numero ? "Tu" : p.nome)).appendTo(box);
    }
}

// il terminale della cella: spento fuori dalla Linea aperta
function c_disegna_terminale(momento) {
    // nessuna scritta visibile: il testo serve solo ai lettori di schermo
    var testo = { chat: "apri la chat della Linea aperta", voto: "apri la votazione", risultato: "apri il risultato" }[momento] || "spento";
    // da spento non si usa la proprietà disabled: il log deve aprirsi anche da tastiera
    $("#terminale").attr("aria-disabled", String(!momento)).toggleClass("acceso", !!momento)
        .attr("aria-label", "Terminale: " + testo);
    var stato = { chat: c_s.silenzio ? "Ordine Silenzio, niente chat" : "linea aperta, chat in corso", voto: "votazione in corso", risultato: "esito dei voti" }[momento];
    var prossima = c_s.round <= 3 ? 3 : c_s.round <= 6 ? 6 : 0;
    var log = $("#log-terminale").toggleClass("attivo", !!momento);
    log.find(".stato").text(stato || "linea chiusa");
    log.find(".quando").text(momento ? "comando:" : "prossima apertura:");
    log.find(".apertura").text(momento ? "clicca per aprire"
        : !prossima ? "nessuna" : "fine del round " + prossima);
}

function c_chiudi_o2() {
    if (!c_e_prigioniero()) return;
    c_s.o2Chiuso = true;
    c_disegna_oraaria();
    $("#terminale").focus();
}

function c_riapri_o2() {
    c_chiudi_cella();
    c_s.o2Chiuso = false;
    c_disegna_oraaria();
    var lista = $("#o2-chat ul");
    lista.scrollTop(lista[0].scrollHeight);
    if ($("#chat-testo").is(":visible")) $("#chat-testo").focus();
    else $("#o2 .chiudi-o2").focus();
}

function c_disegna_voto() {
    var io = c_prigioniero(c_s.numero);
    $("#o2-voto .domanda").text("Chi lavora per il Partito? Vota un altro prigioniero o “Nessuno”. Tu sei ")
        .append($("<span class='nome-tuo'>").append(c_pallino(io.colore), document.createTextNode(io.nome + ".")));
    var box = $("#o2-voto .schede-voto").empty();
    c_s.partecipanti.filter(function (n) { return n !== c_s.numero; }).concat([null]).forEach(function (n) {
        var scelto = c_s.voto === n;
        var p = n === null ? null : c_prigioniero(n);
        $("<button type='button' class='btn'>").attr({ "data-voto": n === null ? "" : n, "aria-pressed": scelto })
            .prop("disabled", c_bloccato())
            .append(p ? c_pallino(p.colore) : "",
                $("<span>").text(p ? p.nome : "Nessuno"),
                $("<small>").text(scelto ? "il tuo voto" : p ? "" : "non accusi nessuno"))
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
            $("<span>").append(c_pallino(da.colore), $("<span>").text(da.nome)),
            $("<span class='freccia'>").text("⟶"),
            $("<span>").append(c_pallino(contro ? contro.colore : ""),
                $("<b>").text(contro ? contro.nome : "nessuno"))));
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

    // linea del tempo: i round e le Linee aperte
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
            .append($("<span>").text(t.tipo === "round" ? "R" + v.round : "Linea " + v.round), $("<small>").text(nota))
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
        : "Linea aperta dopo il round " + v.round);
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
            .append($("<div>").append(c_nome_pallino(n)),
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
