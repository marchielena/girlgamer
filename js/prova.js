// prova.js
//
// ************  SOLO TEST, togliere prima di pubblicare  ************
// (cancellare la riga <script src="js/prova.js"> in index.html)
//
// Pannello per vedere ogni schermata con dati finti, usando batur.testChange
// con i messaggi del protocollo, come se li mandasse il master.

"use strict";

(function () {
    if (!batur.test_mode) return;

    // servono nomi di giocatori anche per le scene finte
    batur.testStartGame(6);

    var t = function () { batur.testChange.apply(batur, arguments); };

    var PRIGIONIERI = [
        { numero: 0, nome: "Marta", colore: "rosso" },
        { numero: 1, nome: "Luca", colore: "blu" },
        { numero: 2, nome: "Sara", colore: "arancione" },
        { numero: 3, nome: "Elena", colore: "giallo" },
        { numero: 4, nome: "Gio", colore: "rosa" }
    ];
    var LEGENDA = [
        { glifo: "g0", tipo: "cella", valore: 0 }, { glifo: "g1", tipo: "cella", valore: 1 },
        { glifo: "g2", tipo: "cella", valore: 2 }, { glifo: "g6", tipo: "cella", valore: 3 },
        { glifo: "g7", tipo: "cella", valore: 4 },
        { glifo: "g3", tipo: "azione", valore: "obbedire" }, { glifo: "g4", tipo: "azione", valore: "passare" },
        { glifo: "g5", tipo: "azione", valore: "ricostruire" }
    ];

    function vista(numero, ruolo) {
        var p = PRIGIONIERI[numero];
        t("inizia_vista", {
            numero: numero, ruolo: ruolo, colore: p ? p.colore : null, prigionieri: PRIGIONIERI,
            tessereTotali: 6, roundTotali: 8, vigilanzaIniziale: ruolo === "guardiano" ? 14 : null
        });
        t("aggiorna_anello", [0, 1, 2, 4], [3]);
        t("aggiorna_memoria", 2, 6);
    }

    function prigioniero(ruolo) {
        vista(ruolo === "informatore" ? 2 : 0, ruolo || "leale");
        t("aggiorna_inventario", ruolo === "informatore"
            ? ["arancione", "arancione", "arancione", "rosso", "blu"] : ["rosso", "rosso", "rosso", "blu", "arancione"]);
        t("aggiorna_marchi", ruolo === "informatore" ? 2 : 1);
        t("aggiorna_lasciapassare", ruolo !== "informatore");
        t("ricevi_bigliettino", 3, 1, "Ricostruisci al cinque");
        if (ruolo === "informatore") t("celle_osservate", 3, [0, 4]);
    }

    // apre il quaderno su un'azione, con un click vero sul pulsante
    function quaderno(azione) {
        prigioniero();
        t("cambia_fase", "scelta", 4, 28);
        c_apri_cella("quaderno");
        $('#azioni [data-azione="' + azione + '"]').click();
    }

    // round 1: niente frammenti, bigliettini, marchi né Memoria
    function cellaVuota() {
        vista(0, "leale");
        t("aggiorna_memoria", 0, 6);
        t("cambia_fase", "scelta", 1, 30);
    }

    // cella con "quanti" pezzi di Memoria su "totali", senza animazione
    function memoria(quanti, totali) {
        prigioniero();
        t("aggiorna_memoria", quanti, totali || 6);
        t("cambia_fase", "scelta", 4, 28);
    }

    function nomiLunghi() {
        var nomi = ["Massimiliano Bartolomei", "Alessandra Castiglioni", "Francescomaria Delvecchio",
            "Elisabetta Montefeltro", "Giandomenico Santarcangelo"];
        t("inizia_vista", { numero: 0, ruolo: "informatore", colore: "rosso", tessereTotali: 6, roundTotali: 8,
            vigilanzaIniziale: null, prigionieri: PRIGIONIERI.map(function (g, i) {
                return { numero: g.numero, nome: nomi[i], colore: g.colore };
            }) });
        t("aggiorna_inventario", ["rosso", "rosso", "blu", "arancione", "giallo", "rosa"]);
        t("ricevi_bigliettino", 3, 1, "Precipitevolissimevolmente ricostruiremo incontrovertibilmente appuntamento contemporaneamente");
        t("celle_osservate", 3, [1, 4]);
        t("cambia_fase", "scelta", 4, 28);
    }

    // "testi" = [round, mittente, testo]: apre il pavimento con quei soli bigliettini
    function bigliettini(testi, nomi) {
        vista(0, "leale");
        if (nomi) c_s.prigionieri = PRIGIONIERI.map(function (g, i) {
            return { numero: g.numero, nome: nomi[i], colore: g.colore };
        });
        testi.forEach(function (m) { t("ricevi_bigliettino", m[0], m[1], m[2]); });
        t("cambia_fase", "scelta", 5, 60);
        if (testi.length) $("#bigliettini").click();
        else c_apri_cella("bigliettini");
    }

    function tantiBigliettini(quanti) {
        var frasi = ["Ricostruisci al cinque", "Aspetto il quinto", "Non fidarti di Blu", "Passami il rosso",
            "Stanotte obbedisco", "Ci osservano alle tre", "Ho due gialli", "Rosa è una spia",
            "Tieni duro", "Domani tocca a te"];
        var lista = [];
        for (var i = 0; i < quanti; i++) {
            lista.push([1 + Math.floor(i / 2), 1 + i % 4, frasi[i % frasi.length]]);
        }
        bigliettini(lista);
    }

    function guardiano() {
        vista(5, "guardiano");
        t("aggiorna_vigilanza", 9);
        t("aggiorna_prigionieri", [
            { numero: 0, marchi: 1, ruolo: "leale" }, { numero: 1, marchi: 0, ruolo: "leale" },
            { numero: 2, marchi: 2, ruolo: "informatore" }, { numero: 3, marchi: 2, ruolo: "spia" },
            { numero: 4, marchi: 0, ruolo: "leale" }]);
        t("aggiorna_ordini", ["sorveglianza", "silenzio"]);
    }

    function spia() {
        vista(3, "spia");
        t("diventa_spia", LEGENDA, [0, 1]);
    }

    function rapporti() {
        t("rapporto_sguardo", 4, { cella: 0, azione: "passare", destinatario: 1, frammenti: ["rosso", "rosso", "blu"],
            bigliettino: "Ricostruisci al cinque", inventario: { rosso: 3, blu: 1, arancione: 1 } });
        t("rapporto_sguardo", 4, { cella: 1, azione: "obbedire", destinatario: null, frammenti: [],
            bigliettino: "", inventario: { blu: 2, arancione: 1 } });
        t("aggiorna_prigionieri", [{ numero: 0, marchi: 2, ruolo: "leale" }]);
    }

    function datiTorre() {
        t("log_sensori", 3, [0, 1, 4]);
        t("messaggio_spia", 2, 3, "g1", "g4");
        t("messaggio_spia", 3, 3, "g2", "g3");
        t("aggiorna_nota", 0, "passa spesso a Blu", "sospetto");
        t("aggiorna_nota", 2, "convertita al round 2", "informatore");
        t("aggiorna_nota", 4, "obbedisce sempre", "leale");
        t("aggiorna_traduzione", "g1", "cella Blu?");
        t("aggiorna_archivio", [
            { round: 1, rapporti: [], log: [0], ordine: null, messaggiSpia: {}, oraAria: null },
            { round: 2, rapporti: [
                  { cella: 2, azione: "obbedire", destinatario: null, frammenti: [], bigliettino: "", inventario: { arancione: 3 } },
                  { cella: 4, azione: "passare", destinatario: 0, frammenti: ["rosa"], bigliettino: "Aspetto il quinto", inventario: { rosa: 2 } }],
              log: [0, 2], ordine: null, messaggiSpia: {}, oraAria: null },
            { round: 3, rapporti: [], log: [1, 4], ordine: { tipo: "ispezione", cella: null },
              messaggiSpia: { 3: ["g1", "g4"] }, oraAria: {
                  voti: [{ da: 0, contro: 3 }, { da: 1, contro: 3 }, { da: 2, contro: null }], accusato: 3, esito: "informatore",
                  chat: [{ da: 0, testo: "Secondo me è Giallo." }, { da: 1, testo: "Anche secondo me." }] } }]);
    }

    // il caso più lungo: 5 colori, 5 parole lunghe, Informatore, allarme
    function casoLungo() {
        t("rapporto_sguardo", 4, { cella: 2, azione: "passare", destinatario: 4,
            frammenti: ["rosso", "blu", "arancione", "giallo", "rosa"],
            bigliettino: "Precipitevolissimevolmente ricostruiremo incontrovertibilmente appuntamento contemporaneamente",
            inventario: { rosso: 12, blu: 11, arancione: 10, giallo: 13, rosa: 14 } });
        t("rapporto_ispezione", 4, [{ cella: 0, quanti: 5 }, { cella: 2, quanti: 60 }, { cella: 4, quanti: 2 }]);
    }

    // zoom con nomi, nota e bigliettino lunghi
    function zoomLungo() {
        guardiano();
        t("inizia_vista", { numero: 5, ruolo: "guardiano", colore: null, tessereTotali: 6, roundTotali: 8,
            vigilanzaIniziale: 14, prigionieri: prigionieriLunghi() });
        t("aggiorna_vigilanza", 9);
        t("aggiorna_prigionieri", [{ numero: 2, marchi: 2, ruolo: "informatore" }]);
        datiTorre();
        t("aggiorna_nota", 2, "convertita al round 2, non fidarsi mai", "informatore");
        t("cambia_fase", "risoluzione", 4, null);
        casoLungo();
        c_apri_zoom(2);
    }

    // stanza del Guardiano con un anello diverso (primo round, o meno giocatori)
    function stanzaIniziale(quanti) {
        var lista = PRIGIONIERI.slice(0, quanti);
        t("inizia_vista", { numero: 5, ruolo: "guardiano", colore: null, prigionieri: lista,
            tessereTotali: quanti + 1, roundTotali: 8, vigilanzaIniziale: quanti === 2 ? 8 : 14 });
        t("aggiorna_vigilanza", quanti === 2 ? 8 : 14);
        t("aggiorna_prigionieri", lista.map(function (p) { return { numero: p.numero, marchi: 0, ruolo: "leale" }; }));
        t("aggiorna_ordini", ["sorveglianza", "ispezione", "silenzio"]);
        t("cambia_fase", "scelta", 1, 45);
    }

    function chatLunga() {
        oraAria("guardiano", "chat");
        for (var i = 1; i <= 36; i++) {
            t("messaggio_chat", [0, 1, 2, 4][i % 4], "Messaggio numero " + i + ": chi ha i frammenti li passi al vicino.");
        }
    }

    function oraAria(chi, momento, silenzio) {
        if (chi === "guardiano") guardiano();
        else if (chi === "spia") spia();
        else prigioniero();
        t("apri_ora_aria", 6, !!silenzio, [0, 1, 2, 4]);
        t("cambia_fase", "oraAria_chat", 6, silenzio ? null : 42);
        if (momento === "chat" && chi !== "spia" && !silenzio) {
            t("messaggio_chat", 0, "Qualcuno ha passato frammenti falsi?");
            t("messaggio_chat", 1, "Non io. Ho ricostruito e la Memoria è scesa.");
            t("messaggio_chat", 2, "Allora il traditore è vicino a Luca.");
            t("messaggio_chat", 4, "Votiamo con calma, non accusiamo a caso. <b>test</b>");
        }
        if (momento === "voto") t("cambia_fase", "oraAria_voto", 6, 15);
        if (momento.indexOf("risultato") === 0) {
            var esito = momento.split(":")[1];
            var accusato = esito === "nessuno" ? null : esito === "innocente" ? 4 : 2;
            var contro = esito === "nessuno" ? [2, 4, null, 0] : [accusato, accusato, 4, accusato];
            if (esito === "innocente") contro = [4, 4, 4, null];
            t("cambia_fase", "oraAria_esito", 6, null);
            t("risultato_voto", [0, 1, 2, 4].map(function (n, i) { return { da: n, contro: contro[i] }; }), accusato, esito);
        }
    }

    function rivelazione(vincitore) {
        vista(0, "leale");
        var scelte = function (r) {
            return {
                0: { azione: "passare", destinatario: 1, frammenti: [{ colore: "rosso", contaminato: false }], bigliettino: "" },
                1: { azione: "ricostruire", destinatario: null, frammenti: [], bigliettino: "" },
                2: { azione: "passare", destinatario: 4, frammenti: [{ colore: "arancione", contaminato: r > 2 }], bigliettino: "" },
                3: { azione: "obbedire", destinatario: null, frammenti: [], bigliettino: "" },
                4: { azione: "obbedire", destinatario: null, frammenti: [], bigliettino: "" }
            };
        };
        var storico = [1, 2, 3, 4, 5, 6, 7, 8].map(function (r) {
            var voti = [{ da: 0, contro: 4 }, { da: 1, contro: 4 }, { da: 2, contro: 4 }, { da: 4, contro: 2 }];
            return {
                round: r, scelte: scelte(r), osservate: [0, 1], sorveglianza: r === 4 ? 2 : null,
                log: [0, 2, 4], falsoPositivo: 4, memoria: { prima: Math.min(5, r - 1), dopo: Math.min(5, r) },
                scoperti: r === 4 ? [0, 2] : [], conversioni: r === 2 ? [3] : r === 4 ? [2] : [], ordine: null, spie: { 3: 0 },
                oraAria: r === 3 || r === 6 ? { silenzio: false, chat: [], voti: voti, accusato: r === 3 ? 3 : 4,
                    esito: r === 3 ? "informatore" : "innocente" } : null
            };
        });
        var giocatori = {};
        PRIGIONIERI.forEach(function (p) {
            giocatori[p.numero] = { nome: p.nome, ruolo: "leale", convertitoAlRound: null, smascheratoAlRound: null };
        });
        giocatori[2] = { nome: "Sara", ruolo: "informatore", convertitoAlRound: 4, smascheratoAlRound: null };
        giocatori[3] = { nome: "Elena", ruolo: "spia", convertitoAlRound: 2, smascheratoAlRound: 3 };
        giocatori[5] = { nome: "Paolo", ruolo: "guardiano", convertitoAlRound: null, smascheratoAlRound: null };
        t("rivelazione", vincitore, storico, {
            giocatori: giocatori, memoria: vincitore === "leali" ? 6 : 4, tessereTotali: 6,
            obbedienzeSenzaSguardo: { 4: 6, 2: 4, 0: 3, 1: 2, 3: 1 }, roundTorreVuota: 2, votiControInnocenti: 3,
            contaminatiUsati: 4, noteGiuste: 3, noteTotali: 5, glifiTradotti: 4, glifiTotali: 8
        });
    }

    function partitaVera(ruolo) {
        m_ruolo_forzato = ruolo; // unico punto in cui il test tocca il master
        batur.testStartGame(6);
        batur.testInitView();
        m_ruolo_forzato = null;
    }

    // ---------- il comunicato di fine round (il master vero arriverà nel passo 7A) ----------

    var poiScelta = null; // "Comunicato → scelta": si annulla se si preme altro

    function comunicato(dati, secondi) {
        t("comunicato", dati);
        t("cambia_fase", "comunicato", 4, secondi || 14);
    }

    // round tranquillo: non visto, nessun ordine, nessuna Linea aperta
    function datiTranquilli() {
        return { azione: "obbedire", destinatario: null, frammenti: 0, visto: false, marchi: 0, bigliettini: 0,
            ricevuti: 0, memoria: { prima: 2, dopo: 2, totale: 6 }, linea: null, ordine: null };
    }

    // ha passato frammenti e nessuno l'ha visto: il Partito non può dirlo
    function datiNonVisto() {
        return { azione: "passare", destinatario: 1, frammenti: 2, visto: false, marchi: 1, bigliettini: 1,
            ricevuti: 3, memoria: { prima: 2, dopo: 3, totale: 6 }, linea: null, ordine: { tipo: "silenzio", cella: null } };
    }

    function comunicatoPrigioniero(ruolo) {
        prigioniero(ruolo);
        if (ruolo) vista(0, ruolo); // stesso giocatore del Leale: si confrontano a occhio
        comunicato(datiTranquilli());
    }

    var NOMI_LUNGHI = ["Massimiliano Bartolomei", "Alessandra Castiglioni", "Francescomaria Delvecchio",
        "Elisabetta Montefeltro", "Giandomenico Santarcangelo"];

    function prigionieriLunghi() {
        return PRIGIONIERI.map(function (g, i) { return { numero: g.numero, nome: NOMI_LUNGHI[i], colore: g.colore }; });
    }

    function comunicatoLungo() {
        t("inizia_vista", { numero: 2, ruolo: "leale", colore: "arancione", tessereTotali: 6, roundTotali: 8,
            vigilanzaIniziale: null, prigionieri: prigionieriLunghi() });
        comunicato({ azione: "passare", destinatario: 4, frammenti: 5, visto: true, marchi: 2, bigliettini: 3,
            ricevuti: 12, memoria: { prima: 4, dopo: 3, totale: 6 },
            linea: { accusato: 3, esito: "informatore" }, ordine: { tipo: "sorveglianza", cella: 2 } });
    }

    function comunicatoGuardiano(lungo) {
        guardiano();
        if (lungo) t("inizia_vista", { numero: 5, ruolo: "guardiano", colore: null, tessereTotali: 6, roundTotali: 8,
            vigilanzaIniziale: 14, prigionieri: prigionieriLunghi() });
        comunicato(lungo ? { osservate: [2, 4], sensori: [0, 1, 2, 3, 4], vigilanza: { prima: 11, dopo: 9 },
                memoria: { prima: 4, dopo: 3, totale: 6 }, messaggi: 3,
                linea: { accusato: 4, esito: "innocente" }, ordine: { tipo: "sorveglianza", cella: 2 } }
            : { osservate: [1], sensori: [2, 4], vigilanza: { prima: 9, dopo: 9 },
                memoria: { prima: 2, dopo: 2, totale: 6 }, messaggi: 0, linea: null, ordine: null });
    }

    var SCENE = {
        "Partita vera (conferme funzionanti)": {
            "Come prigioniero": function () { partitaVera("leale"); },
            "Come guardiano": function () { partitaVera("guardiano"); }
        },
        "Schermate": {
            "S1 prigioniero": function () { vista(0, "leale"); t("cambia_fase", "ruolo", 1, 8); },
            "S1 guardiano": function () { guardiano(); t("cambia_fase", "ruolo", 1, 8); },
            "S2 scelta": function () { prigioniero(); t("cambia_fase", "scelta", 4, 18); },
            "S2 attesa (Fase 3)": function () { prigioniero(); t("cambia_fase", "ordine", 4, null); },
            "S2 attesa con esito": function () {
                prigioniero(); t("cambia_fase", "ordine", 4, null);
                c_s.esitoTesto = "Passaggio riuscito: 2 frammenti a Arancione"; c_disegna_cella();
            },
            "S2 esito": function () {
                prigioniero(); t("cambia_fase", "risoluzione", 4, null);
                c_s.esitoTesto = "+1 frammento rosso"; c_disegna_cella();
            },
            "S2 inviata": function () { prigioniero(); t("cambia_fase", "scelta", 4, 18); t("scelta_ricevuta"); },
            "S2-I informatore": function () { prigioniero("informatore"); t("cambia_fase", "scelta", 5, 22); },
            "S2 quaderno Passare": function () { quaderno("passare"); },
            "S2 quaderno Ricostruire": function () { quaderno("ricostruire"); },
            "S2 frammenti (5 colori)": function () { prigioniero(); t("cambia_fase", "scelta", 4, 28);
                t("aggiorna_inventario", ["rosso", "rosso", "rosso", "blu", "arancione", "giallo", "giallo", "rosa"]); },
            "S2 bigliettini aperti": function () {
                prigioniero(); t("ricevi_bigliettino", 4, 4, "Aspetto il quinto"); t("cambia_fase", "scelta", 5, 28);
                $("#bigliettini").click();
            },
            "Bigliettini: uno": function () { bigliettini([[3, 1, "Ricostruisci al cinque"]]); },
            "Bigliettini: dieci": function () { tantiBigliettini(10); },
            "Bigliettini: sedici": function () { tantiBigliettini(16); },
            "Bigliettini: parole lunghe": function () {
                var lungo = "Precipitevolissimevolmente ricostruiremo incontrovertibilmente appuntamento contemporaneamente";
                bigliettini([[2, 2, ""], [2, 4, "Supercalifragilistichespiralidosoprecipitevolissimevolmenteincontrovertibilmente"],
                    [3, 1, lungo]], NOMI_LUNGHI);
            },
            "Bigliettini: nessuno": function () { bigliettini([]); },
            "Bigliettini: arrivo tra 3 s": function () {
                tantiBigliettini(3);
                setTimeout(function () { t("ricevi_bigliettino", 5, 4, "Arrivo adesso, leggimi"); }, 3000);
            },
            "S2 cella vuota (round 1)": cellaVuota,
            "S2 nomi lunghi": nomiLunghi,
            "S2 memoria 0": function () { memoria(0); },
            "S2 memoria 5 di 6": function () { memoria(5); },
            "S2 memoria completa": function () { memoria(6); },
            "S2 memoria +1": function () { memoria(2); t("aggiorna_memoria", 3, 6); },
            "S2 memoria -1": function () { memoria(3); t("aggiorna_memoria", 2, 6); },
            "S2 memoria con 3 giocatori": function () { memoria(2, 3); },
            "S2 terminale chiuso (chat)": function () { oraAria("leale", "chat"); c_chiudi_o2(); },
            "S3 scelta": function () { guardiano(); datiTorre(); t("cambia_fase", "scelta", 4, 31); },
            "S3 rapporti": function () { guardiano(); datiTorre(); t("cambia_fase", "risoluzione", 4, null); rapporti(); },
            "S3 rapporti (caso lungo)": function () { guardiano(); datiTorre(); t("cambia_fase", "risoluzione", 4, null); rapporti(); casoLungo(); },
            "S3 zoom (scelta)": function () {
                guardiano(); datiTorre(); t("cambia_fase", "scelta", 4, 31); c_apri_zoom(0);
            },
            "S3 zoom (osservata)": function () {
                guardiano(); datiTorre(); t("cambia_fase", "risoluzione", 4, null); rapporti(); c_apri_zoom(0);
            },
            "S3 zoom (caso lungo)": zoomLungo,
            "S3 ordine": function () { guardiano(); datiTorre(); t("cambia_fase", "ordine", 4, 7); rapporti(); },
            "S3 sorveglianza attiva": function () {
                guardiano(); datiTorre(); t("annuncia_ordine", "sorveglianza", 1); t("cambia_fase", "scelta", 4, 31);
            },
            "S3 round 1": function () { stanzaIniziale(5); },
            "S3 con 3 giocatori": function () { stanzaIniziale(2); },
            "S3 archivio aperto": function () {
                guardiano(); datiTorre(); t("cambia_fase", "scelta", 4, 31);
                c_apri_pannello("detenuto", 2);
            },
            "S4 scelta": function () { spia(); t("cambia_fase", "scelta", 5, 24); },
            "S4 ordine": function () { spia(); t("cambia_fase", "ordine", 5, 7); t("esito_spionaggio", 5, 1, "passare"); },
            "S5 vince il Partito": function () { rivelazione("guardiano"); },
            "S5 vincono i leali": function () { rivelazione("leali"); }
        },
        "Comunicato di fine round": {
            "Comunicato prigioniero": function () { comunicatoPrigioniero(); },
            "Comunicato prigioniero (non visto)": function () { prigioniero(); comunicato(datiNonVisto()); },
            "Comunicato prigioniero (caso lungo)": comunicatoLungo,
            "Comunicato informatore": function () { comunicatoPrigioniero("informatore"); },
            "Comunicato informatore (ha passato)": function () { prigioniero("informatore"); comunicato(datiNonVisto()); },
            "Comunicato guardiano": function () { comunicatoGuardiano(); },
            "Comunicato guardiano (caso lungo)": function () { comunicatoGuardiano(true); },
            "Comunicato spia": function () {
                spia();
                comunicato({ spiata: { cella: 1, azione: "passare" }, memoria: { prima: 2, dopo: 3, totale: 6 },
                    linea: null, ordine: { tipo: "ispezione", cella: null } });
            },
            "Comunicato → scelta": function () {
                prigioniero();
                comunicato(datiNonVisto(), 8);
                poiScelta = setTimeout(function () { t("cambia_fase", "scelta", 4, 30); }, 8000);
            }
        },
        "Eventi O1": {
            "Obbedire": function () { evento(); t("esito_azione", "obbedire", null, 0); },
            "Obbedire (informatore)": function () {
                prigioniero("informatore"); t("cambia_fase", "risoluzione", 4, null);
                t("esito_azione", "obbedire", null, 0);
            },
            "Passare": function () { passare(1, ["rosso", "blu"]); },
            "Passare con biglietto": function () { passare(4, ["rosso", "rosso", "arancione"], true); },
            "Passare (tanti)": function () {
                passare(1, ["rosso", "rosso", "rosso", "blu", "blu", "arancione", "arancione", "giallo", "giallo", "rosa"]);
            },
            "Ricostruire": function () { ricostruire(3); },
            "Ricostr. contaminata": function () { ricostruire(1); },
            "Ricostruire (invariata)": function () { ricostruire(2); },
            "Sei stato visto": function () {
                evento();
                c_s.usati = { colori: ["rosso", "rosso", "blu"], destinatario: 1, biglietto: false };
                t("sei_stato_visto", "passare");
            },
            "Visto mentre ricostruisce": function () {
                evento();
                c_s.usati = { colori: ["rosso", "blu", "arancione"], destinatario: null, biglietto: false };
                t("sei_stato_visto", "ricostruire");
            },
            "Stanza 101": function () { evento(); t("diventa_informatore"); },
            "Ordine (prigioniero)": function () { evento(); t("annuncia_ordine", "sorveglianza", 1); },
            "Ordine (spia)": function () { spia(); t("cambia_fase", "aggiornamento", 5, null); t("annuncia_ordine", "sorveglianza", 2); },
            "Ordine (guardiano)": function () { guardiano(); t("cambia_fase", "aggiornamento", 4, null); t("annuncia_ordine", "sorveglianza", 1); },
            "Smascheramento": function () { evento(); t("smascheramento", 2); },
            "Sei smascherato": function () { prigioniero("informatore"); t("cambia_fase", "oraAria_esito", 6, null); t("diventa_spia", LEGENDA, [0, 1, 4]); },
            "Nuovo informatore": function () { guardiano(); t("cambia_fase", "risoluzione", 4, null); t("aggiorna_prigionieri", [{ numero: 4, marchi: 2, ruolo: "informatore" }]); }
        },
        "Linea aperta O2": {
            "Partecipante chat": function () { oraAria("leale", "chat"); },
            "Partecipante voto": function () { oraAria("leale", "voto"); },
            "Esito: informatore": function () { oraAria("leale", "risultato:informatore"); },
            "Esito: innocente": function () { oraAria("leale", "risultato:innocente"); },
            "Esito: nessuno": function () { oraAria("leale", "risultato:nessuno"); },
            "Guardiano chat": function () { oraAria("guardiano", "chat"); },
            "Guardiano chat (40)": chatLunga,
            "Guardiano voto": function () { oraAria("guardiano", "voto"); },
            "Guardiano silenzio": function () { oraAria("guardiano", "chat", true); },
            "Guardiano esito": function () { oraAria("guardiano", "risultato:informatore"); },
            "Spia in corso": function () { oraAria("spia", "chat"); },
            "Spia esito": function () { oraAria("spia", "risultato:innocente"); },
            "Silenzio": function () { oraAria("leale", "chat", true); }
        }
    };

    function evento() {
        prigioniero();
        t("cambia_fase", "risoluzione", 4, null);
    }

    // il client ricorda cosa ha passato quando conferma: qui lo si finge
    function passare(a, colori, biglietto) {
        evento();
        c_s.usati = { colori: colori, destinatario: a, biglietto: !!biglietto };
        t("esito_azione", "passare", a, colori.length);
    }

    // la Memoria parte da 2 pezzi su 6 e diventa "memoria"
    function ricostruire(memoria) {
        evento();
        c_s.usati = { colori: ["rosso", "blu", "arancione"], destinatario: null, biglietto: false };
        t("esito_azione", "ricostruire", null, 3);
        t("aggiorna_memoria", memoria, 6);
    }

    // --- il pannello, fuori da #gioco, spostabile e richiudibile ---
    var stile = "#prova-apri{position:fixed;left:4px;bottom:2px;z-index:1000;font:12px monospace;padding:2px 8px;" +
        "background:#ffd54a;color:#000;border:0;border-radius:3px;cursor:pointer}" +
        "#prova{position:fixed;left:8px;top:8px;z-index:1001;width:340px;max-height:calc(100vh - 40px);overflow:auto;" +
        "background:#fff;color:#111;font:13px/1.3 sans-serif;border:2px solid #ffd54a;border-radius:6px;padding:8px}" +
        "#prova header{cursor:move;font-weight:bold;display:flex;justify-content:space-between;touch-action:none}" +
        "#prova h3{font-size:12px;margin:8px 0 4px}" +
        "#prova button{font:12px sans-serif;color:#111;margin:0 3px 3px 0;padding:3px 7px;cursor:pointer}";
    $("<style>").text(stile).appendTo("head");

    var apri = $("<button type='button' id='prova-apri'>").text("TEST").appendTo("body");
    var box = $("<div id='prova'>").appendTo("body");
    var testa = $("<header>").append($("<span>").text("SOLO TEST · trascina qui"),
        $("<button type='button'>").text("chiudi").on("click", function () { box.hide(); })).appendTo(box);
    $("<p>").text("Nelle scene con dati finti le conferme vengono rifiutate dal master: per provarle usa “Partita vera”.").appendTo(box);
    Object.keys(SCENE).forEach(function (gruppo) {
        $("<h3>").text(gruppo).appendTo(box);
        Object.keys(SCENE[gruppo]).forEach(function (nome) {
            $("<button type='button'>").text(nome).on("click", function () {
                box.hide();
                clearTimeout(poiScelta);
                SCENE[gruppo][nome]();
            }).appendTo(box);
        });
    });
    apri.on("click", function () { box.toggle(); });

    testa.on("pointerdown", function (e) {
        var dx = e.clientX - box[0].offsetLeft, dy = e.clientY - box[0].offsetTop;
        $(window).on("pointermove.prova", function (m) {
            box.css({ left: m.clientX - dx, top: m.clientY - dy });
        }).one("pointerup", function () { $(window).off("pointermove.prova"); });
    });
})();
