#!/bin/zsh -l
# SOLO TEST: accende il server di prova sul proprio computer e apre il gioco.
# Si usa con un doppio clic. Per spegnere il server basta chiudere questa finestra.
cd "${0:A:h}" || exit 1
INDIRIZZO="http://127.0.0.1:8124/"

if curl -s "$INDIRIZZO" | grep -qi panopticon; then
    echo "Il server è già acceso: apro il gioco."
    open "$INDIRIZZO"
    exit 0
fi

echo "Panopticon è acceso su $INDIRIZZO"
echo "Lascia aperta questa finestra mentre giochi. Chiudila per spegnere."
(sleep 1; open "$INDIRIZZO") &
# "no-store": il browser non tiene copie vecchie dei file
python3 -c '
import http.server
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 8124), H).serve_forever()
'
