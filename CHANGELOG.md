# Versioni

## 1.22.1 · 17 dicembre 2026

- **Firme digitali fra due dispositivi**: corretto il collegamento della raccolta firme (il canale del tutor non viene più usato prima di essere pronto, la ricevuta della firma arriva davvero all'allievo e l'elenco del tutor si aggiorna senza errori) e l'app Allievo ripete la richiesta dell'elenco finché il tutor risponde; sparita l'opzione doppia del referente.
- **Conferme di presenza nell'Agenda del tutor**: la pagina Agenda ascolta le caselle dei clienti e aggiorna subito l'agenda all'arrivo di una conferma o di una richiesta di rinvio, anche senza aprire prima Aiuti o la casella.
- **Avvisi in home del tutor**: una scheda **Avvisi** raccoglie in un unico punto le richieste di aiuto da leggere, le correzioni pronte da rimandare, le conferme di presenza da mettere in agenda e il backup in ritardo o mai fatto, con il link alla pagina giusta. Nuovo modulo `avvisi.js`.
- **Avviso «nuova versione pronta» con Aggiorna**: il service worker resta in attesa; in pagina compare il banner con **Aggiorna** e **Dopo**. Aggiorna chiede al worker in attesa di attivarsi e la pagina si ricarica una sola volta al cambio di controller. Funziona in tutor e nell'app Allievo.
- **Foglio firme digitale nel registro presenze**: dal registro presenze il tutor apre una raccolta firme con QR e sessione cifrata usa e getta. L'allievo la apre nell'app (`#/firma?s=&k=&b=`), sceglie chi firma e firma col dito. Le firme entrano nell'incontro (`r.firme[pid]`, `r.firmaReferente`, `r.firmeLibere`) e il PDF delle presenze aggiunge le pagine **Firme digitali** con `d.firme([...])`. Nuovo modulo `firme.js`.
- **Presa in carico e risposta alle richieste di aiuto**: in **Richieste di aiuto** il tutor può prendere in carico una richiesta e inviare una risposta breve; la risposta viaggia cifrata nella casella del cliente e l'allievo la legge nella sua casella come «Risposta del tutor», con «Risposta ricevuta».
- **Ripasso mirato per tutti i quiz e nell'app Allievo**: quiz in aula, dal telefono, scheda cliente e Allenamento salvano le domande sbagliate con la chiave; il risultato del quiz, la correzione nell'app Allievo e la scheda cliente mostrano le lezioni collegate. `ripasso.js` ora è condiviso con l'app Allievo.
- **Presenze automatiche dal quiz di gruppo**: nella schermata finale del quiz di gruppo un pulsante segna presenti i partecipanti dell'elenco abbinati a un telefono nella lezione di oggi, creandola nel registro se manca senza toccare chi non era collegato.
- **Nuova edizione di un corso**: dalla scheda cliente **Nuova edizione** crea una scheda nuova con anagrafica, partecipanti con nuovi codici e percorso di misura, senza registro, quiz, compiti, consegne, casella e attestati. Nuovo modulo `corsi.js`.
- **Conferma di presenza della prossima lezione dall'app Allievo**: il kit porta gli appuntamenti futuri e la home dell'app Allievo mostra la prossima lezione con «Confermo la presenza» e «Chiedo di rinviare»; la risposta viaggia cifrata nella casella (coda offline) e il tutor la applica dall'agenda o dalla casella, con le pill «Confermato» e «Chiede di rinviare». Nuovo modulo `conferme.js`.
- **Lettura ad alta voce passo per passo**: nelle guide ogni passo ha `data-passo` e «Leggi questo passo»; «Leggi un passo alla volta» evidenzia il passo attivo (`.passo-attivo`), si ferma a fine passo e c'è «Ferma la lettura».
- Test automatici aggiornati (avvisi, banner versione, firme, aiuto, ripasso esteso, presenze dal quiz, nuova edizione, conferme, lettura a passi); cache aggiornata alla 1.22.1 in entrambe le app.

## 1.21.0 · 15 dicembre 2026

- **Ripasso mirato dopo il quiz, per partecipante**: nella correzione di un quiz ricevuto dall'app Allievo (**Scambio con gli allievi**), sotto le risposte compare **Ripasso mirato per …**. Dalle sole risposte sbagliate propone le **lezioni collegate** e le **guide illustrate** di quelle lezioni (della 25), con i link per aprirle, e prepara un **messaggio pronto per l'allievo** con punteggio, saluto, lezioni e guide con i link all'app Allievo. Il tutor può **copiarlo** oppure **metterlo nel commento** della correzione. I collegamenti domanda→lezione sono solo quelli espliciti (tabella dedicata nel nuovo modulo `ripasso.js`, oppure campo `lezioni`/`lezione` sulla domanda): niente collegamenti inventati per livello o percorso.
- **Casi limite**: se tutte le risposte sono giuste, il ripasso dice che non serve e non prepara messaggi; se nessuna domanda sbagliata ha un collegamento, lo dice chiaramente, elenca le domande da rivedere e non propone lezioni, guide o messaggi inventati; un partecipante fuori elenco usa il nome del cliente senza rompere il ripasso; lezioni e guide non si ripetono.
- Test su collegamenti espliciti (tutte le chiavi esistono nelle domande e portano a lezioni esistenti), risposte sbagliate con e senza collegamento, risposte tutte giuste, partecipante fuori elenco, consegna senza esito e controlli del sorgente; prova nel browser della correzione con lezioni, guide, messaggio e «Metti nel commento». Cache aggiornata alla 1.21.0.

## 1.20.0 · 15 dicembre 2026

- **«Chiedi aiuto» dall'app Allievo, agganciato al passo**: nella lezione, accanto a ogni passo, c'è il pulsante **«Chiedi aiuto»** (solo nell'app Allievo). Si apre una finestra con la lezione e il passo già indicati, un campo facoltativo per dire cosa non capisce e **«Copia il messaggio»**. La richiesta porta con sé nome e cliente, lezione, numero e testo del passo e messaggio; viaggia **cifrata nella casella condivisa del cliente**, come messaggio conservato, così il tutor la riceve anche se apre dopo.
- **Il tutor vede le richieste**: in **Altro › Richieste di aiuto** c'è una pagina dedicata che ascolta le caselle dei clienti e mostra ogni richiesta con cliente, allievo, lezione, passo, testo e messaggio, con i pulsanti **«Apri la casella»** e **«Assistenza a distanza»**. La richiesta compare anche nella **Casella condivisa** del cliente, con il pulsante per l'assistenza. Una richiesta segnata come risolta esce dall'elenco.
- **Senza profilo o offline**: se l'allievo **non ha ancora attivato il kit** o manca la casella, il tutor non vede nulla e l'allievo legge un messaggio chiaro; la richiesta resta salvata in locale e si può copiare per mandarla a mano. Se l'allievo è **offline** o la rete non risponde, la richiesta resta **«da inviare»** e riparte da sola appena torna Internet o all'apertura dell'app; se più tardi attiva il kit, anche le richieste in attesa partono. Test su creazione e limiti dei campi, voce di casella ripulita, invio cifrato, riapertura, stato offline, mancato invio, invio delle richieste in attesa e pagine del tutor; prova nel browser con Allievo e tutor.
- Cache aggiornata alla 1.20.0.

## 1.19.0 · 15 dicembre 2026

- **Backup automatico su una cartella scelta**: in **Impostazioni › Backup automatico** si sceglie una cartella (Chrome o Edge, computer e Android) e il programma salva da solo una copia cifrata dell'archivio ogni volta che i dati cambiano, poco dopo l'ultimo salvataggio, senza chiedere di nuovo la password. Le copie sono la **busta cifrata dell'archivio** (stessa password o chiave di recupero valida quando sono state salvate) e si riaprono da **Importa backup**; non contengono dati in chiaro. Se la cartella o il permesso non sono disponibili, il backup automatico si ferma e lo dice. Negli altri browser resta il backup cifrato manuale.
- **Più copie e promemoria**: nella cartella si tengono le ultime **3, 5 o 10 copie** (`tutor-digitale-backup-auto_AAAA-MM-GG_oreminuti.tdcifrato`); quelle più vecchie vengono tolte da sole, senza toccare gli altri file. Se l'ultima copia automatica ha più di **7 giorni**, non è ancora stata fatta o il permesso alla cartella va rinnovato, in home compare un promemoria che porta alle Impostazioni. Da lì si può fare **«Backup adesso»**, **«Riconnetti la cartella»** o **«Disattiva»**. Test su nome file, rotazione, file estranei, copia uguale alla busta cifrata, remissione del permesso, promemoria vecchio e in pausa, avvio automatico dopo i salvataggi e ripristino di una copia automatica; prova nel browser con cartella simulata, sei copie con limite tre e ripristino.
- **Caricamento all'avvio**: corretto l'ordine delle funzioni del nucleo, così all'apertura o dopo un ricaricamento l'archivio rilegge subito la busta cifrata (e si blocca) oppure i dati in chiaro salvati nel browser. Prima la lettura poteva fallire in silenzio e partire con un archivio vuoto; il backup automatico e il ripristino ora ricaricano sulla schermata «Archivio protetto» con i dati al posto giusto.
- Cache aggiornata alla 1.19.0.

## 1.18.0 · 15 dicembre 2026

- **Cambio password dell'archivio protetto**: in **Impostazioni › Archivio protetto** c'è **«Cambia password»**. Chiede la password attuale e la nuova (almeno 8 caratteri, diversa dalla precedente). La chiave che cifra i dati resta la stessa: cambia solo il suo involucro, quindi i dati non vengono riscritti e la chiave di recupero, se presente, resta valida. La password vecchia non apre più l'archivio. Un archivio della versione precedente viene convertito automaticamente alla prima modifica. Test su password attuale sbagliata, nuova uguale alla vecchia, riapertura con la nuova password e vecchia rifiutata.
- **Chiave di recupero da stampare**: **«Crea chiave di recupero»** genera una chiave di 24 caratteri in 6 gruppi leggibili, la mostra una sola volta e permette di scaricare un **foglio PDF da stampare** con la chiave e le istruzioni. Nel browser resta solo l'involucro cifrato della chiave maestra, mai la chiave in chiaro. Se la password viene dimenticata, dalla schermata **«Archivio protetto»** si sceglie **«Ho perso la password»**, si scrive la chiave e si imposta una nuova password. Una chiave sbagliata non apre; creando una nuova chiave, la vecchia smette di funzionare. Test su creazione, assenza della chiave in chiaro, apertura con chiave giusta e sbagliata, nuova password, chiave ancora valida dopo il cambio password e conversione di un archivio vecchio.
- Cache aggiornata alla 1.18.0.

## 1.17.1 · 15 dicembre 2026

- **Kit senza partecipante scelto**: per un ente o gruppo, il kit creato senza scegliere la persona non porta più all'app Allievo gli attestati di tutti i partecipanti. L'elenco resta vuoto, così i codici degli altri non vengono esposti; per una persona singola arrivano solo i suoi attestati.
- **Verifica dei PDF di fine corso**: il controllo automatico apre i PDF del documento per l'ente e dei dossier e verifica che ogni pagina non sia vuota, che l'indice del PDF sia valido e che testi e tabelle non si sovrappongano né escano dai margini. Provato con 5 partecipanti, nomi lunghi e 16 incontri su più pagine.
- Cache aggiornata alla 1.17.1.

## 1.17.0 · 11 dicembre 2026

- **Archivio locale cifrato con blocco automatico**: in **Impostazioni › Archivio protetto** si sceglie una password e l'archivio clienti viene riscritto in una **busta cifrata** con PBKDF2-SHA-256 (310.000 giri) e AES-GCM-256; la copia in chiaro viene tolta dal browser e la password non viene mai salvata. Dopo **5 minuti** senza attività (1, 5, 10, 15, 30, 60 a scelta) l'archivio si blocca: i dati escono dalla memoria e la busta resta sul disco. Alla riapertura o al ritorno sulla pagina compare **«Archivio protetto»** con la password; nessuna schermata viene disegnata prima dello sblocco. **«Blocca ora»** chiude subito; **«Togli la password»** riporta l'archivio in chiaro solo con la password giusta. Backup cifrato, importazione, sincronizzazione e salvataggi continuano a funzionare con l'archivio aperto e si fermano quando è bloccato; **l'app Allievo non chiede mai la password del tutor** e continua a usare il proprio archivio separato. Test su attivazione senza copia in chiaro, busta valida, salvataggio cifrato, password giusta e sbagliata, blocco che svuota la memoria senza cancellare la busta, backup cifrato creato e riletto, unione della sincronizzazione, rimozione della password e app Allievo in un contesto separato; prova nel browser con attivazione, ricarica bloccata, password errata, sblocco, blocco automatico dopo 1 minuto, backup cifrato e sincronizzazione che sopravvive al blocco.
- Cache aggiornata alla 1.17.0.

## 1.16.0 · 11 dicembre 2026

- **Chiusura del corso in un pacchetto unico**: dalla scheda di un ente o gruppo il pulsante **«Chiudi il corso»** apre una sola schermata con la **checklist** (liberatoria, incontri pianificati, 0 ore, quiz mancanti, nomi doppi, attestati già emessi) e con i documenti di fine corso. **«Scarica il documento per l'ente»** produce un PDF con relazione, attività svolta, partecipazione, punti da controllare e registro delle presenze firmato; **«Dossier per partecipante»** produce un PDF per persona con ore, incontri, quiz, argomenti, competenze e stato dell'attestato, e **«Scarica tutti i dossier»** li unisce in un solo file. I dati vengono solo dal registro, dalle lezioni, dai quiz e dagli attestati già presenti: nessun dato inventato. Dalla schermata si arriva anche a «Rilascia o rivedi gli attestati». Test su checklist, ore e presenze, periodo, quiz assenti (media vuota, non zero), argomenti per persona, attestato annullato; prova nel browser con 3 partecipanti: documento ente di 2 pagine, dossier singolo di 1 pagina, tutti i dossier di 3 pagine, PDF chiusi correttamente.
- **Attestati nell'app Allievo**: il kit del tutor porta ora anche gli **attestati** della persona: codice, data, ore, livello, titolo, competenze e **QR di verifica**. L'app li mostra in una nuova schermata **«I miei attestati»**, in home e nel profilo, con il dettaglio che apre il QR anche senza Internet. Un attestato **annullato** resta visibile con lo stato «annullato» e il **nuovo codice**; un kit successivo aggiorna lo stato dello stesso codice senza perdere l'elenco già salvato. I codici e i link che arrivano dal kit vengono controllati e ripuliti prima di essere salvati. Test su invio degli attestati nel kit, unione senza duplicati, aggiornamento della revoca, elenco conservato con un kit senza attestati e scarto di codici o link non validi; prova nel browser con un kit vero (3 attestati, revoca aggiornata) e con il QR visibile.
- Cache aggiornata alla 1.16.0.

## 1.15.0 · 11 dicembre 2026

- **Revoca o sostituzione di un attestato**: dalla scheda cliente › Attestati ogni attestato ha **«Revoca o sostituisci»**. Si conferma, si scrive il motivo e si sceglie se emettere un sostituto con **codice nuovo** e gli stessi dati (ore, date, competenze, esito, titolo). Il vecchio resta nello storico come **annullato**, con data, motivo e nuovo codice; il sostituto ricorda il codice che sostituisce. La pagina di verifica legge **`verifica/revoche.json`** e dice **«Attestato annullato»** con il nuovo codice; se l'elenco manca, la firma resta valida ma avvisa che il codice potrebbe essere annullato. L'elenco si scarica dal programma con **«Elenco revoche per il sito»**, senza nomi, e va messo in `verifica/revoche.json` e ripubblicato.
- **Pagina singola identica all'originale**: il download di una pagina usa ora ore, date, esito, competenze, percorsi e titolo **salvati nell'attestato emesso**, non quelli attuali del cliente, anche se registro e lezioni cambiano. «Scarica la pagina» usa il sostituto, non l'attestato annullato.
- Cache aggiornata alla 1.15.0.

## 1.14.0 · 11 dicembre 2026

- **Controllo del lotto prima del rilascio**: nella pagina degli attestati di gruppo il riepilogo di conferma segnala chi ha **0 ore**, chi non ha **quiz**, i **nomi uguali** e chi ha **già un attestato** (con il codice). Con segnalazioni compare **«Correggi la selezione»**, che chiude il riepilogo e porta alla tabella, oppure **«Confermo lo stesso e rilascio»**; senza segnalazioni vale la conferma normale. Il PDF nasce solo dopo la conferma. Test su ogni tipo di segnalazione, sul caso pulito e sul testo dell'interfaccia; prova con 24 partecipanti (5 segnalazioni, correzione senza attestati creati, conferma con 24 codici).
- **PDF leggero e una pagina per persona**: la casella **«PDF leggero per l'invio»**, attiva di default, comprime le immagini (qualità 0,62 invece di 0,9): con 24 partecipanti il PDF passa da 6,75 MB a 4,15 MB (−38%). Ogni persona già attestata ha **«Scarica la pagina»**, che ricostruisce la sua pagina dall'attestato emesso con lo stesso codice, la stessa firma e gli stessi titolo, competenze e percorsi, anche se nel frattempo il cliente ha fatto altre lezioni. Test su qualità, dimensioni, numero di pagine e dati salvati; prova con 24 partecipanti (pagina singola di 172 KB, identica prima e dopo la modifica del cliente).
- Cache aggiornata alla 1.14.0.

## 1.13.0 · 25 novembre 2026

- **Attestati in blocco per un gruppo**: dalla scheda di un ente o gruppo, **«Attestati del gruppo»** prepara un attestato per partecipante prendendo **ore, presenze e media dei quiz dal registro**; le lezioni pianificate non contano e chi non ha presenze resta a zero. La tabella mostra i dati di ogni persona e segnala chi ha già un attestato. Si sceglie chi includere, si vede l'**anteprima** e si scarica **un PDF con una pagina per partecipante**: ogni pagina ha il suo **codice progressivo** e il **QR firmato** con la chiave del tutor, verificabile dalla pagina di verifica. Il registro pubblico non viene toccato. Test su ore e presenze per persona, lezioni pianificate, quiz, codici validi e unici, PDF a più pagine e verifica della firma; cache aggiornata alla 1.13.0.

## 1.12.9 · 25 novembre 2026

- **Import dell'elenco partecipanti da CSV/Excel**: nel modulo di un ente o gruppo il pulsante **«Importa da CSV/Excel»** legge un file CSV/TSV (anche esportato o copiato da Excel) e mostra un'**anteprima** con nuovi, già presenti e doppioni nel file. Solo i nomi nuovi vengono aggiunti alla casella dei partecipanti, che resta modificabile e viene salvata col resto della scheda; i duplicati, le righe vuote e le intestazioni non entrano nell'elenco. Lettura locale, nessun file inviato fuori. Test su intestazioni, virgole tra virgolette, tabulazioni, BOM, righe vuote e nomi con accenti; cache aggiornata alla 1.12.9.

## 1.12.8 · 25 novembre 2026

- **Chiusura della lezione in un flusso unico**: dalla scheda cliente il pulsante **«Chiudi la lezione»** apre un solo modulo con data, ora e durata, argomenti già selezionati e presenze già segnate. Se oggi c'era un incontro pianificato diventa **«svolta» senza duplicati**; altrimenti ne viene creato uno nuovo. Nello stesso passaggio si scrivono le note e il **prossimo appuntamento**, che finisce in agenda con le presenze di tutto il gruppo (se esiste già allo stesso giorno e ora viene aggiornato, non duplicato). Gli argomenti svolti entrano nelle competenze del cliente. Test su precompilazione, aggiornamento senza duplicati, creazione da zero, prossimo appuntamento e data non valida; cache aggiornata alla 1.12.8.

## 1.12.7 · 25 novembre 2026

- **Riprova dal broker successivo dopo il timeout**: quando compare «Il monitor non risponde», il pulsante **Riprova** non si ricollega più allo stesso canale muto: riparte dal broker successivo nell'ordine (in modo circolare) e poi dagli altri. L'indice di avvio vale solo per quel tentativo (`G.avvio`), mentre il broker atteso resta quello della stanza, quindi se il nuovo canale è diverso l'avviso «Sei su un altro canale» resta. Test su `TD.aula.brokerSuccessivo` e sul passaggio dell'indice di avvio a `TD.relay.collega`; cache aggiornata alla 1.12.7.

## 1.12.6 · 25 novembre 2026

- **Canale diverso: avviso subito, non «Ci sei»**: se il telefono ripiega su un broker diverso da quello scritto nel QR (o nel prefisso della stanza), non aspetta più il timeout né mostra «Ci sei»: appena connesso mostra **«Sei su un altro canale»**, spiega che il monitor non lo vede e propone **Riprova**. Il confronto è esplicito (`TD.aula.canaleDiverso`, broker atteso da `b` o dalla stanza) e ha la precedenza su qualsiasi stato ricevuto. Test sul confronto e sull'ordine dei rami; cache aggiornata alla 1.12.6.

## 1.12.5 · 25 novembre 2026

- **«In attesa del monitor» e broker nel link del QR**: il link del QR porta ora anche l'indice del broker (`&b=`), accanto alla stanza che già lo conteneva. Il telefono non dice più «Ci sei» appena si connette: aspetta il primo stato dell'aula. Se dopo 8 secondi non arriva, mostra **«Il monitor non risponde»** con il pulsante **Riprova** e, se il ripiego lo ha portato su un canale diverso da quello del QR, lo dice esplicitamente invece di far finta di essere collegato. Il ripiego resta: prima il broker indicato, poi gli altri nello stesso ordine. Test su link, lettura del broker dal link, precedenza dell'indice e attesa del primo stato. Cache aggiornata alla 1.12.5.

## 1.12.4 · 25 novembre 2026

- **Stessa stanza, stesso broker**: il monitor sceglie il broker pubblico quando apre l'aula e lo scrive nel nome della stanza (`b1-…`), che viaggia nel QR, nel link e nella pagina dello schermo. Telefoni e schermo provano per primo quel broker, così non capita più che due dispositivi della stessa stanza finiscano su canali diversi e non si vedano. Se il broker scelto non risponde, tutti ripiegano sugli altri nello stesso ordine, restando insieme. Test automatici su stanza, lettura dell'indice, ordine di ripiego e scelta fatta dal monitor. Cache aggiornata alla 1.12.4.

## 1.12.3 · 24 novembre 2026

- **Avviso prima di esportare i dati di un cliente**: «Esporta dati» ora chiede conferma ricordando che il file contiene **in chiaro** anagrafica, registro delle lezioni, compiti, quiz, documenti e firme, e che per una copia protetta c'è il backup cifrato con password — lo stesso avviso del backup non cifrato. Se si annulla, non si scarica nulla. Cache aggiornata alla 1.12.3.

## 1.12.2 · 24 novembre 2026

- **«Chi ha risposto» prima di salvare**: nella schermata finale del quiz di gruppo la scheda con l'abbinamento dei telefoni ai partecipanti ora sta **sopra** i pulsanti, così si vede prima di premere «Salva i risultati» e non si può salvare senza averla incontrata. Cache aggiornata alla 1.12.2.

## 1.12.1 · 24 novembre 2026

- **«Cerca» si vede anche sul telefono e sul tablet**: la parola «Cerca» resta accanto alla lente a ogni larghezza (si nasconde solo la scorciatoia Ctrl K), e nel menu a cassetto c'è la voce **«Cerca nel programma»** con la lente e il testo, così non serve riconoscere l'icona. Il pulsante diventa visibile anche sui portatili con lo schermo stretto o lo zoom alto, dove prima restava solo la lente.
- **Ricerca rapida anche nell'app Allievo**: stessa lente nell'intestazione e stessa voce nel menu, con l'indice di pagine, lezioni e percorsi dell'allievo. Funziona offline, non manda nulla in rete e si apre anche con Ctrl/Cmd+K.
- Cache aggiornata alla 1.12.1.

## 1.12.0 · 24 novembre 2026

- **Abbina i nomi nel quiz di gruppo**: alla fine di una partita a più persone, se il cliente è un ente con l'elenco dei partecipanti, la schermata finale mostra «Chi ha risposto» con un elenco per ogni telefono. Il partecipante giusto è già proposto (nome e cognome, oppure solo il nome se è l'unico) e si può correggere prima di salvare; chi non è in elenco si salva comunque col nome scritto sul telefono. Così il risultato entra nella scheda della persona giusta, i filtri per partecipante e il cruscotto lo vedono.
- **Leggi ad alta voce in aula e sul telefono**: nella modalità aula e nel quiz dal telefono c'è «Leggi» sul monitor del tutor e su ogni telefono. Pronuncia la domanda, la proposta e le risposte con la lettera (A, B, C, D); dopo la correzione legge anche la spiegazione. È pensato per chi legge con fatica e per i gruppi, dove il pulsante sul monitor non basta.
- **Esporta i dati di un cliente**: nella scheda del cliente il pulsante «Esporta dati» scarica un file JSON leggibile con anagrafica, registro delle lezioni, compiti, quiz, documenti e attestati di quella sola persona, più un riepilogo di lezioni svolte, ore, numero di quiz e media. Serve per una richiesta di accesso o di portabilità senza esportare l'archivio intero.
- **Promemoria delle proposte**: le idee non ancora realizzate sono elencate in `MIGLIORIE.md` con stima e stato, da rileggere e verificare a ogni giro per non perderne nessuna.
- Cache aggiornata alla 1.12.0.

## 1.11.2 · 24 novembre 2026

- **Quinto telefono in sala d'attesa**: se uno dei quattro partecipanti chiude la pagina (o perde la connessione), dopo circa 20 secondi il suo posto si libera e il quinto telefono entra automaticamente, senza ricaricare. Se invece il quiz è già iniziato, il quinto riceve un messaggio chiaro: non si può entrare a partita in corso e va chiesto al tutor di riaprire l'aula. Cache aggiornata alla 1.11.2.

## 1.11.1 · 24 novembre 2026

- **Statistiche dei quiz di gruppo corrette**: i risultati di un quiz a più persone ora contano come **una sola sessione** nella media quiz e nel conteggio della scheda cliente, non come quattro quiz separati. Nella scheda restano visibili i risultati dei partecipanti (nome e percentuale) e la media del gruppo; cruscotto, andamento delle statistiche e attestato usano la media della sessione. Cache aggiornata alla 1.11.1.

## 1.11.0 · 24 novembre 2026

- **Ricerca rapida**: nuovo pulsante «Cerca» nell'header (si apre anche con Ctrl/Cmd+K) per trovare in un attimo funzioni, percorsi, lezioni e clienti. Ogni risultato mostra il percorso nel programma (per esempio «Lezioni › Tablet» o «Menu › Altro») e la rotta da aprire; frecce e Invio per scegliere, Esc per chiudere. La ricerca è locale, funziona anche offline e non manda nulla in rete. Cache aggiornata alla 1.11.0.

## 1.10.2 · 24 novembre 2026

- **Menu «Altro» completo e scorrevole**: il tendina ora sta dentro lo schermo e scorre fino all'ultima voce, che prima restava tagliata; le frecce su/giù, Inizio e Fine spostano l'evidenziazione e il menu scorre con lei, Esc chiude e riporta il cursore su «Altro», un clic fuori chiude. Anche il menu a cassetto degli schermi piccoli scorre tutto. Cache aggiornata alla 1.10.2.

## 1.10.1 · 24 novembre 2026

- **Risultati di gruppo leggibili nella scheda**: nella scheda del cliente la tabella dei quiz ha la colonna «Chi» con il nome del partecipante, così i risultati di un quiz dal telefono a più persone non sono più righe identiche senza nome. Cache aggiornata alla 1.10.1.

## 1.10.0 · 24 novembre 2026

- **Quiz dal telefono anche in piccolo gruppo**: nella modalità `#/quiz-telefono` si sceglie «1 persona» o «Fino a 4 persone». Le domande restano sul monitor, ognuno risponde dal proprio telefono col QR; con più di una persona la correzione mostra le risposte e una classifica essenziale, il telefono dice la propria posizione e alla fine i risultati si salvano nella scheda del gruppo (con una persona resta il riepilogo individuale nella scheda del cliente). Un quinto telefono riceve un avviso di quiz completo; l'aula di gruppo resta com'era.
- **Trasmetti allo schermo più affidabile**: la finestra si apre subito dentro il clic (niente popup bloccati), il selettore Chromecast è un'azione separata, lo schermo si riaggancia da solo se la connessione cade e si ferma quando l'aula chiude.
- **Schermo e telefono sempre allineati**: la pagina dello schermo richiede lo stato se non arriva, il conto alla rovescia non torna più al valore pieno a ogni aggiornamento e nelle stanze piccole il telefono recupera da solo un messaggio perso.
- **Meno rami duplicati**: form e schermata d'attesa del tutor condivisi tra singolo e piccolo gruppo, tolti campi di stato che nessuno leggeva.
- **Aggiornamento garantito**: nuova versione della cache del service worker (sito e app Allievo), così chi aveva già la 1.9.0 riceve i file nuovi al primo ricaricamento, senza perdere dati e impostazioni.

## 1.9.0 · 24 novembre 2026

- **Segni e voce**: una pagina nuova per rendere il programma utilizzabile anche da chi non sente e da chi non parla, senza servizi esterni. Il **comunicatore a frasi** mette in fila frasi intere scelte con due tocchi (presentarsi, bisogni, lezione, emergenza, cortesia, emozioni, più le risposte rapide sì/no) e le legge ad alta voce con la voce del dispositivo.
- **Video in lingua dei segni (LIS)**: la webcam registra un saluto, una spiegazione o il segno di una parola, con titolo e collegamento alla lezione; il video resta nel browser (IndexedDB), si rivede nella pagina, si scarica, si condivide con WhatsApp o email e si elimina. Massimo 90 secondi per video; la webcam si accende solo premendo il pulsante e si spegne da sola uscendo dalla pagina.
- **Collegamento alle lezioni**: nella testata di ogni lezione c'è «Video in LIS», che apre la registrazione già intitolata con il nome della lezione; la pagina compare anche nella home e nel menu delle due app.
- **Aggiornamento garantito**: nuova versione della cache del service worker (sito e app Allievo), così chi aveva già la 1.8.0 riceve i file nuovi al primo ricaricamento, senza perdere dati e impostazioni.

## 1.8.0 · 24 novembre 2026

- **Quiz dal telefono per una persona sola**: una modalità separata dall'aula di gruppo (`#/quiz-telefono`) pensata per chi è da solo davanti al computer. Le domande restano sul monitor, senza bisogno di un televisore: la persona inquadra il QR col telefono, scrive il nome e risponde; la correzione e il punteggio compaiono subito sullo schermo e alla fine il risultato si salva nella scheda del cliente. Un solo telefono per volta; l'aula di gruppo resta com'era.
- **Trasmetti allo schermo**: un pulsante sempre in vista sopra il quiz manda le domande a un Chromecast in Wi-Fi (con il selettore dei dispositivi del browser) o apre una finestra da portare sul televisore con il cavo HDMI; per il Fire TV si usa il rispecchiamento dello schermo del sistema. La nuova pagina `schermo/` riceve le domande dallo stesso canale cifrato, le mostra in grande con i colori delle risposte, il tempo, le barre dei risultati e la classifica, e ha il pulsante «Schermo intero».
- **Aggiornamento garantito**: nuova versione della cache del service worker (sito e app Allievo), così chi aveva già la 1.7.0 riceve i file nuovi al primo ricaricamento, senza perdere dati e impostazioni.

## 1.7.0 · 23 novembre 2026

- **Percorso di partenza dal test d'ingresso**: dopo il test il tutor vede subito il percorso consigliato (un incontro per percorso, con le prime lezioni dal livello emerso) e con un pulsante lo crea e apre nell'editor, pronto da controllare e assegnare.
- **Riepilogo della lezione per l'allievo**: dalla scheda cliente, una lezione svolta diventa un PDF da lasciare e un messaggio da copiare in WhatsApp con argomenti, passi da ricordare, compiti e prossimo incontro.
- **Guide centrate sul singolo passo**: `#/guida/<id>/<passo>` apre solo il passo richiesto, con disegno, lettura ad alta voce e link da copiare; ogni passo della guida completa ha il suo collegamento. Nella pagina guide si cerca per parola e il filtro per lezione resta insieme alla ricerca.
- **Modalità essenziale dell'app Allievo**: una home con quattro azioni grandi (compiti, lezioni, aiuto, profilo) e i contatti del tutor; si attiva dalla home o dal profilo e si disattiva con un pulsante.
- **Cruscotto del tutor**: una pagina che mette in fila chi ha bisogno di cosa oggi — compiti scaduti, quiz sotto soglia, allievi fermi da tre settimane, incassi arretrati e attestati da valutare — con totali e collegamenti alla scheda e all'agenda.
- **Aggiornamento garantito**: nuova versione della cache del service worker (sito e app Allievo), così chi aveva già la 1.6.1 riceve i file nuovi al primo ricaricamento, senza perdere dati e impostazioni.

## 1.6.1 · 23 novembre 2026

- **Schermate guida ripulite**: la cornice di Windows, lo sfondo e la barra delle applicazioni ora si disegnano una volta sola e le condividono tutte le scene; tolti i dettagli decorativi che non servono al passo (orologio, campo «Cerca», icone sulla scrivania, tasti colorati del telecomando, barra della TV). Nessun passo è cambiato.
- **Barra di Windows completa**: l'icona «Esplora file» c'è in tutte le schermate, anche in quella iniziale che la indica come primo passo (prima il cerchio evidenziava un punto vuoto). Il menu di spegnimento non è più coperto dal numero arancione.
- **Disegni controllati a 360 px**: in tutte le 16 guide nessuna didascalia esce dalla cornice della scena (61 scene, 750 testi misurati).
- **Guide in PDF impaginate meglio**: i passi ora riempiono il foglio (disegni grandi e leggibili, testo sotto o accanto secondo lo spazio) e nessuna guida lascia una pagina mezza vuota: «Acquisire con uno scanner da tavolo» passa da due pagine sbilanciate a due pagine piene; controllate tutte le 17 guide.
- **Una guida per iPhone**: «Scansionare un documento con iPhone» (Note, fotocamera, PDF allegato e condivisione), collegata alla lezione sullo scanner accanto alle due guide per computer.
- **Aggiornamento garantito**: nuova versione della cache del service worker (sito e app Allievo), così chi aveva già la 1.6.0 riceve i file nuovi al primo ricaricamento, senza perdere dati e impostazioni.

## 1.6.0 · 20 novembre 2026

- **Nuovo percorso «Accessori»**: 9 lezioni, almeno due per livello (tre all'Intermedio, dove allo scanner si affiancano videochiamate e postazione), per collegare e far funzionare stampante, webcam, disco esterno, chiavetta USB, scanner, mouse, tastiera, cuffie e secondo schermo. Prima installazione della stampante passo per passo, stampa in Wi-Fi da computer e telefono, formati del disco (exFAT, NTFS, APFS), videochiamate senza eco, acquisire un documento con lo scanner fino al PDF in Documenti, diagnosi in cinque controlli e postazione condivisa con indirizzo IP fisso.
- **Quiz e test d'ingresso**: 19 nuove domande a scelta multipla, 4 frasi da completare, 3 sequenze da ordinare e 6 voci di glossario per il percorso Accessori; il test d'ingresso ha le sue quattro capacità.
- Il programma passa a **49 lezioni in 6 percorsi** e **147 esercizi**.
- Accessori è selezionabile tra i **dispositivi del cliente** (con il suo livello), compare nell'app Allievo anche senza percorsi scelti e la pagina di verifica degli attestati ne mostra il nome; aggiunto il collegamento nel piede di pagina.
- **Testata più stretta**: su telefoni da 320–360 px il pulsante «Menu» non esce più dallo schermo.
- **Schermate guida**: ora sono **sedici**, sempre con il cerchio arancione sul punto da toccare: installare la stampante la prima volta, su Windows e su Mac (Impostazioni di Sistema, «Aggiungi stampante», pagina di prova); acquisire un documento con lo scanner della multifunzione e con uno scanner da tavolo; copiare i file su una chiavetta o un disco esterno (unità, barra di copia, rimozione sicura); abbinare le cuffie Bluetooth al telefono. Si filtrano per dispositivo e per lezione: dentro ogni lezione il pulsante «Tutte le guide di questa lezione» apre l'elenco già filtrato.

## 1.5.2 · 14 novembre 2026

- **Libricino da pinzare**: i fogli si mettono in pila (foglio 1 sotto), si piegano insieme e si pinzano sulla piega; ogni foglio porta «Foglio n di N · fronte/retro» vicino alla piega, il foglio 1 ha le tacche per le graffette, le facciate in più diventano «Appunti» e c'è una vera quarta di copertina. Nuovi file «solo fronti» e «solo retri» per le stampanti senza fronte-retro. Il programma che crea il PDF simula la piegatura e si ferma se l'ordine delle pagine non torna.

- **Chiave dell'autore pubblicata** (impronta `D875-1419-D6E1-1819`): la pagina di verifica mostra «Chiave riconosciuta: Danilo D'Auria» sugli attestati firmati da Danilo, e le licenze per formatori emesse da lui risultano valide nel programma di chi le importa.

## 1.5.1 · 14 novembre 2026

Revisione di sicurezza completa, con controlli automatici per le versioni future.

- **Allegati delle risposte**: un allegato preparato ad arte poteva eseguire codice nel programma del tutor; ora gli allegati sono accettati solo come immagini o file `data:` di tipi ammessi e sempre protetti.
- **Dati in arrivo ripuliti** da kit, risposte, casella, aula, sincronizzazione e file importati: niente inquinamento dei prototipi, identificativi controllati, lezioni e domande ricostruite campo per campo, pacchetti compressi limitati a 40 MB, messaggi ripetuti o vecchi scartati.
- **Firme più severe**: risposte e correzioni senza firma vengono rifiutate; l'app Allievo avvisa se un kit arriva senza la firma del tutor; le licenze sono valide solo se firmate da una chiave dell'autore pubblicata.
- **Content-Security-Policy** in tutte le pagine e protezione contro l'inserimento in cornici di altri siti.
- **CSV senza formule eseguibili** (clienti, presenze, statistiche) e calendario .ics più robusto.
- **Backup cifrato** con 600.000 giri di PBKDF2; i backup precedenti si aprono come prima.
- **Assistenza a distanza**: i file ricevuti si scaricano sempre (mai aperti nel programma), nomi e dimensioni controllati.
- **Casella**: corretta una condizione di gara che poteva svuotare la copia condivisa quando l'altro dispositivo si collegava.
- **Versione desktop**: Electron 45 (la 38 non riceveva più correzioni), collegamenti esterni filtrati, permessi solo per le pagine del programma, controllo dei percorsi rafforzato, dipendenze bloccate con `package-lock.json`.
- **Automazioni**: `scripts/sicurezza.cjs` nei test di ogni pubblicazione; workflow «Controllo di sicurezza» settimanale con `npm audit`, verifica del supporto di Electron e CodeQL; Dependabot; azioni dei workflow fissate all'impronta del commit; [SECURITY.md](SECURITY.md).

## 1.5.0 · 14 novembre 2026

- **Sincronizzazione tra i tuoi dispositivi** (miglioria 13): abbinamento con un QR, poi PC, tablet e telefono si scambiano l'archivio cifrato end-to-end e lo uniscono (vince la modifica più recente, le cancellazioni si propagano). Senza Internet: Importa backup › «Unisci».
- **Casella condivisa cifrata** (miglioria 14): per ogni cliente note, password con scadenza e piccoli file tra tutor e allievo, senza email; l'allievo la riceve con il kit, le voci scadute si cancellano da sole.
- **Assistente vocale** (miglioria 15): domande a voce o scritte, risposta cercata sul dispositivo nelle lezioni, nelle schermate guida, nel glossario e nelle domande frequenti, letta ad alta voce.
- **Controllo completo con RustDesk** (miglioria 16): guida per tutor e allievo, ID RustDesk nella scheda cliente e pulsante che apre il collegamento.
- **Versione desktop** (miglioria 17): programmi per Windows (.exe e portatile), Linux (.deb, .AppImage) e Mac (.dmg) costruiti da GitHub e allegati alla Release, con aggiornamento automatico.
- **Kit per altri tutor** (miglioria 20): marchio personale su documenti, attestati e app Allievo; listino delle licenze e scheda prodotto; licenze per formatori firmate e verificabili.

## 1.4.0 · 14 novembre 2026

- **Percorsi su misura** (miglioria 7): componi un percorso incontro per incontro o parti da sei modelli pronti (SPID in 4 incontri, Smartphone da zero, Truffe? No grazie, Nonni e nipoti, Ufficio in ordine, Smart TV senza stress). Programma in PDF, assegnazione con appuntamenti in agenda e compiti con scadenza, «Il mio percorso» nell'app Allievo tramite il kit.
- **Editor delle lezioni e delle domande** (miglioria 8): lezioni proprie con immagini, domande a scelta multipla, annotatore di schermate con frecce, cerchi, riquadri, numeri e scritte; esportazione e importazione dei contenuti.
- **Schermate guida illustrate** (miglioria 9): dieci guide disegnate da zero per Android, iPhone, Windows e Smart TV con il punto da toccare, dentro le lezioni collegate e stampabili in PDF.
- **Fattura elettronica** (miglioria 11): file XML FatturaPA (FPR12) per forfettari, minimi e regime ordinario, con bollo virtuale, controllo di partita IVA, codice fiscale e indirizzi, e PDF di cortesia. Il file si carica nel portale dell'Agenzia delle Entrate o si dà al commercialista.
- **Modalità gruppo in aula** (miglioria 12): domanda sulla Smart TV, risposte dai telefoni inquadrando un QR, punteggio per velocità, grafico delle risposte e classifica, risultati salvati nella scheda del gruppo. Canale cifrato end-to-end; senza Internet, conta per alzata di mano.
- **Accessibilità** (miglioria 19): contrasto elevato, pulsanti grandi, niente animazioni e la modalità «un pulsante alla volta» per chi ha difficoltà motorie. Contrasti corretti e pagine controllate con axe sulle regole WCAG 2 AA in tema chiaro, scuro e ad alto contrasto.

## 1.3.0 · 14 novembre 2026

- **Backup cifrato con password** (miglioria 5): Impostazioni › «Backup cifrato con password» salva un file `.tdcifrato` protetto con AES-256 e PBKDF2, da tenere su chiavetta o cloud senza rischi per la privacy dei clienti; «Importa backup» riconosce da solo il file cifrato e chiede la password. In home compare un promemoria se l'ultima copia ha più di una settimana.
- **Registro presenze per gli enti** (miglioria 6): Documenti › «Registro presenze», o dalla scheda cliente › Registro lezioni. Foglio mensile in PDF con incontri, orari, ore, argomenti, griglia presente/assente per ogni partecipante, firme del docente e del referente; a scelta un foglio firme a mano per ogni incontro e la tabella per Excel.
- **Statistiche del lavoro** (miglioria 10): ore e incassi per mese, da incassare, clienti per luogo e città, argomenti più richiesti, progressi e andamento dei quiz di ogni allievo; tabella per Excel e riepilogo in PDF.
- **Firma digitale dei kit** (miglioria 4): kit e correzioni escono firmati con una chiave ECDSA del tutor. L'app Allievo mostra «Kit verificato», ricorda l'impronta della chiave e rifiuta i kit modificati o firmati da un'altra chiave.
- **Attestato con QR di verifica** (miglioria 18): il QR in alto a destra apre la pagina pubblica `verifica/`, che controlla la firma e mostra codice, intestatario, data e livello senza server né archivio online. Registro pubblico facoltativo, solo con il consenso dell'intestatario.
- **Vademecum in PDF** (A5 da schermo, A4 da stampare e libricino da piegare), collegato nel menu e rigenerato in automatico da GitHub a ogni nuova versione.

## 1.2.0 · 13 novembre 2026

- **QR code** scritto nel progetto (nessuna libreria): kit dell'allievo, sessione di assistenza a distanza e correzione si aprono inquadrando il QR con la fotocamera del telefono o del tablet.
- **Promemoria delle scadenze** nell'app Allievo: riquadro «Scadenze» in home, file per il calendario con avviso il giorno prima e la mattina, notifiche all'apertura e, dove il browser lo consente, anche ad app chiusa.
- **Approvazione dei compiti pratici e delle foto**: per ogni compito e allegato «Approvato» o «Da rifare» con nota; l'esito arriva all'allievo con la correzione e i compiti da rifare restano aperti per il prossimo kit.

## 1.1.1 · 13 novembre 2026

- I file di programma hanno il numero di versione nell'indirizzo: dopo un aggiornamento il browser non può più mescolare file vecchi e nuovi (succedeva aprendo l'app Allievo dove era già installata quella del tutor).
- Avvio più robusto se manca un pulsante dell'intestazione.

## 1.1.0 · 13 novembre 2026

- Nuova app **Tutor Digitale · Allievo** (`allievo/`), installabile e personalizzata dal kit del tutor: compiti, quiz da consegnare, correzioni, allenamento, lezioni, palestra, profilo e copia di sicurezza.
- **Compiti a distanza**: kit firmato con un segreto per cliente e quiz senza soluzioni; risposte via condivisione, email, codice, file o sessione a distanza; **correzione automatica** nel programma del tutor e correzione rimandata all'allievo.
- **Assistenza a distanza**: codice + password di 6 cifre che si rigenera, collegamento diretto cifrato, schermo condiviso, chat, invio di file.
- Scheda cliente › «App allievo»; pagina «Scambio con gli allievi».
- Correzioni: titolo della pagina doppio, cache del service worker che poteva conservare file vecchi, collegamento al quiz durante il gioco, logo mancante nei PDF dell'app Allievo.

## 1.0.0 · 13 novembre 2026

Prima versione pubblica.

- 40 lezioni in 4 livelli (Primi passi, Principiante, Intermedio, Esperto) e 5 percorsi (Computer, Tablet, Smartphone, Smart TV, Internet e sicurezza), ognuna con obiettivi, spiegazione, passi, tre esercizi e compito.
- Quiz con cinque tipi di domanda; ordine delle domande, posizione e lettera/numero delle risposte cambiano a ogni partita. Verifiche stampabili sempre diverse con chiave separata.
- Palestra interattiva: mouse, trascinamento, tastiera, «Truffa o no?», laboratorio password.
- Clienti persone, enti e gruppi: scheda, test d'ingresso, registro lezioni, percorso, compiti, quiz, documenti.
- Liberatoria con informativa privacy firmabile sullo schermo, modulo vuoto stampabile, foglio firme per i gruppi.
- Attestato finale in PDF con competenze per area DigComp e codice verificabile.
- Preventivi e ricevute dal listino; agenda con esportazione .ics; timer della lezione; modalità lavagna.
- PWA installabile, identica online e offline, spia verde della connessione.
