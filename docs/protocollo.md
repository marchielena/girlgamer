# Panopticon — Passo 3: protocollo di comunicazione

Tutti i messaggi che client e master si scambiano. Gli articoli R… sono quelli del documento «Passi 1 e 2».

## Convenzioni

- **Giocatore**: sempre il suo numero Batur (0, 1, 2…). Una **cella** è il numero del prigioniero che la occupa.
- **Colori**: `"rosso"`, `"blu"`, `"arancione"`, `"giallo"`, `"rosa"`.
- **Ruoli**: `"guardiano"`, `"leale"`, `"informatore"`, `"spia"`.
- **Azioni**: `"obbedire"`, `"passare"`, `"ricostruire"`.
- **Ordini**: `"sorveglianza"`, `"ispezione"`, `"silenzio"`.
- **Fasi**: `"ruolo"` (schermata S1), `"comunicato"`, `"scelta"`, `"risoluzione"`, `"ordine"`, `"aggiornamento"`, `"oraAria_chat"`, `"oraAria_voto"`, `"oraAria_esito"`, `"fine"`. Rispetto al passo 1.3 sono state aggiunte `ruolo` e `oraAria_esito`: servono a dare un tempo a due momenti che si vedono sullo schermo.
- **Glifi**: `"g0"` … `"g7"`; il disegno di ogni glifo lo decide il client.
- **Nomi nel codice**: tutto ciò che è del master comincia con `m_`, tutto ciò che è del client con `c_`.
- Il tempo viaggia come **secondi rimasti**, mai come orario: gli orologi dei computer non coincidono.

## A. Messaggi di controllo (client → master)

Le selezioni non confermate (azione, vicino, frammenti, celle) restano nel client: al master arriva solo la conferma. Il master ricontrolla sempre ruolo, fase e validità; se qualcosa non va risponde con `scelta_rifiutata`.

| Nome | Argomenti | Chi | Quando | Regola |
|---|---|---|---|---|
| `conferma_azione` | 1. azione; 2. destinatario o `null`; 3. lista di colori dei frammenti (es. `["rosso","blu"]`); 4. bigliettino (testo, anche vuoto) | Leale, Informatore | scelta | R4.3 |
| `conferma_osservazioni` | 1. lista di celle (0–2) | Guardiano | scelta | R4.5 |
| `conferma_bersaglio` | 1. cella o `null` | Spia | scelta | R4.6 |
| `emana_ordine` | 1. ordine o `null`; 2. cella X o `null` | Guardiano | ordine | R6.1 |
| `invia_messaggio_spia` | 1. glifo cella o `null`; 2. glifo azione o `null` | Spia | ordine | R6.2 |
| `scrivi_nota` | 1. giocatore; 2. testo (max 40 caratteri); 3. etichetta (`"sospetto"`, `"leale"`, `"informatore"` o `null`) | Guardiano | sempre | GDD §6 |
| `scrivi_traduzione` | 1. glifo; 2. testo | Guardiano | sempre | GDD §6 |
| `invia_chat` | 1. testo | Leale, Informatore | oraAria_chat | R8.2 |
| `conferma_voto` | 1. giocatore o `null` (= nessuno) | Leale, Informatore | oraAria_voto | R8.3 |

Interazioni che **non** mandano messaggi: aprire un bigliettino, cambiare scheda, aprire un round dell'Archivio, muovere il replay, uscire (`batur.closeClient()`).

## B. Messaggi di cambiamento (master → client)

### Per tutti

| Nome | Argomenti |
|---|---|
| `inizia_vista` | 1. oggetto `{numero, ruolo, colore, prigionieri, tessereTotali, roundTotali, vigilanzaIniziale}`. `prigionieri` è la lista `{numero, nome, colore}`. `vigilanzaIniziale` è `null` per chi non è il Guardiano |
| `cambia_fase` | 1. fase; 2. round; 3. secondi per questo giocatore (in «scelta»: 30 i prigionieri, 45 Guardiano e Spie), o `null` |
| `aggiorna_timer` | 1. secondi rimasti |
| `comunicato` | 1. oggetto col riassunto del round concluso, **filtrato per chi lo riceve** (vedi sotto). Va mandato subito prima di `cambia_fase("comunicato", round che comincia, 14)`, dal round 2 |
| `aggiorna_anello` | 1. lista ordinata dei prigionieri attivi; 2. lista delle Spie smascherate |
| `aggiorna_memoria` | 1. tessere scoperte; 2. tessere totali |
| `annuncia_ordine` | 1. ordine; 2. cella X o `null` |
| `risultato_voto` | 1. lista `{da, contro}` (`contro` è `null` per nessuno); 2. accusato o `null`; 3. esito: `"nessuno"`, `"innocente"`, `"informatore"` |
| `smascheramento` | 1. giocatore |
| `rivelazione` | 1. vincitore (`"leali"` o `"guardiano"`); 2. storico completo; 3. statistiche |

### Il comunicato di fine round

Nel master le fasi non ci sono ancora (passo 7A). Tutti i campi sono facoltativi.

| Per | Oggetto |
|---|---|
| Leale e Informatore (stessa forma) | `{azione, destinatario, frammenti, visto, marchi, bigliettini, ricevuti, memoria, linea, ordine}` |
| Guardiano | `{osservate, sensori, vigilanza, memoria, messaggi, linea, ordine}` |
| Spia | `{spiata, memoria, linea, ordine}` |

- `azione`: `"obbedire"`, `"passare"`, `"ricostruire"` o `null` (nessuna); `destinatario`: numero o `null`.
- `frammenti` (passati), `bigliettini` e `ricevuti` (frammenti arrivati) sono solo quantità: mai mittente né testo.
- `visto`: vero/falso. Per chi è già Informatore è sempre falso (niente gli è vietato): vero solo nel round in cui viene convertito; `marchi`, `messaggi`: numeri.
- `memoria`: `{prima, dopo, totale}`; `vigilanza`: `{prima, dopo}`.
- `linea`: `{accusato, esito}` come in `risultato_voto`, o `null` se non c'è stata.
- `ordine`: `{tipo, cella}` in vigore nel round che comincia, o `null`.
- `osservate`, `sensori`: liste di celle (mai quale allarme è falso). `spiata`: `{cella, azione}` o `null`.

### Risposta a una conferma (solo a chi l'ha mandata)

| Nome | Argomenti |
|---|---|
| `scelta_ricevuta` | nessuno: la schermata si blocca e mostra «Scelta inviata» |
| `scelta_rifiutata` | 1. motivo |

### Per i prigionieri attivi (ognuno riceve solo i propri dati)

| Nome | Argomenti |
|---|---|
| `aggiorna_inventario` | 1. lista di colori |
| `aggiorna_marchi` | 1. numero |
| `aggiorna_lasciapassare` | 1. vero/falso |
| `ricevi_bigliettino` | 1. round; 2. mittente; 3. testo |
| `esito_azione` | 1. azione; 2. destinatario o `null`; 3. numero di frammenti |
| `sei_stato_visto` | 1. azione interrotta |
| `diventa_informatore` | nessuno |
| `celle_osservate` | 1. round; 2. lista di celle — **solo Informatori** |

### Per il Guardiano

| Nome | Argomenti |
|---|---|
| `aggiorna_vigilanza` | 1. punti rimasti |
| `aggiorna_prigionieri` | 1. lista `{numero, marchi, ruolo}` |
| `log_sensori` | 1. round; 2. lista di celle |
| `rapporto_sguardo` | 1. round; 2. `{cella, azione, destinatario, frammenti, bigliettino, inventario}`; `inventario` è un conteggio per colore |
| `rapporto_ispezione` | 1. round; 2. lista `{cella, quanti}` |
| `messaggio_spia` | 1. round; 2. Spia che lo manda; 3. glifo cella; 4. glifo azione |
| `aggiorna_ordini` | 1. lista degli ordini ancora disponibili |
| `aggiorna_nota` | 1. giocatore; 2. testo; 3. etichetta o `null` |
| `aggiorna_traduzione` | 1. glifo; 2. testo |
| `aggiorna_archivio` | 1. lista di voci per round (per ricostruire lo storico) |

### Per la Spia

| Nome | Argomenti |
|---|---|
| `diventa_spia` | 1. legenda: lista `{glifo, tipo, valore}` con tipo `"cella"` o `"azione"`; 2. lista di chi l'ha votata |
| `esito_spionaggio` | 1. round; 2. cella; 3. azione |

### Linea aperta

È il nuovo nome dell'«Ora d'aria». Nei messaggi e nel codice restano i nomi tecnici `apri_ora_aria` e `oraAria_…`.

| Nome | Argomenti | A chi |
|---|---|---|
| `apri_ora_aria` | 1. round; 2. silenzio (vero/falso); 3. lista dei partecipanti | Tutti |
| `messaggio_chat` | 1. autore; 2. testo | Partecipanti e Guardiano, **mai le Spie** |

## C. Che cosa non deve mai partire

- Il campo `contaminato` di un frammento, fino a `rivelazione`.
- Quale allarme del log è falso, fino a `rivelazione`.
- `diventa_informatore` a chiunque non sia il convertito. Il Guardiano lo sa da `aggiorna_prigionieri`.
- La legenda dei glifi a chi non è Spia.
- Il motivo per cui la Memoria è scesa: `esito_azione` non lo dice.

## D. Ingresso e riconnessione

All'inizio, e quando qualcuno rientra dopo una caduta di rete, `onInitView` rimanda con `sendInit`: `inizia_vista`, `aggiorna_anello`, `aggiorna_memoria`, i messaggi `aggiorna_…` del proprio ruolo, `comunicato` se la fase è quella, e per ultimo `cambia_fase`.

## E. Due errori della libreria batur-2.0.3 da aggirare

1. `sendChangeTo` va in errore se riceve una lista di giocatori. Nel master si usa la funzione `m_invia_a(lista, tipo, …)`, che manda un messaggio alla volta.
2. `sendImmediateChangeTo` e `sendImmediateChangeToAll` funzionano in test ma vanno in errore online. Non si usano mai.

## F. Punti da confermare

1. **Colori uguali, frammenti diversi.** Il client indica solo i colori. Se un prigioniero ha due rossi, uno pulito e uno contaminato, il master usa il più vecchio.
2. **Mittente del bigliettino.** Chi lo riceve vede chi l'ha mandato.
3. **Più Spie.** Il Guardiano vede quale Spia ha mandato ogni messaggio.
