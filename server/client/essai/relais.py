"""Le serveur d'essai de Tawfeex, à la vraie adresse, pour un navigateur dont on ne peut pas détourner les demandes (le moteur de Safari).

Le navigateur passe par ce relais local. Une demande vers l'adresse attendue y reçoit la réponse du serveur d'essai,
avec un certificat fait sur le moment ; toute autre adresse est refusée et notée : rien ne sort de la machine."""
import socketserver
import ssl
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

ENTETES = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-upsert,cache-control',
           'access-control-allow-methods': 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS'}


class Relais:
    def __init__(self, hote, repondre):
        """repondre : celui de « Serveur » ou de « Petit » (méthode, chemin, paramètres, en-têtes, corps) → (code, sorte, octets)."""
        self.dehors = []
        with tempfile.TemporaryDirectory() as t:
            cle, cert = Path(t) / 'cle.pem', Path(t) / 'cert.pem'
            subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=' + hote, '-addext', 'subjectAltName=DNS:' + hote, '-keyout', cle, '-out', cert],
                           check=True, capture_output=True)
            tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            tls.load_cert_chain(cert, cle)
        relais = self

        class Requete(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def tout(self):
                u = urlparse(self.path)
                corps = self.rfile.read(int(self.headers.get('content-length') or 0))
                code, sorte, r = (204, 'text/plain', b'') if self.command == 'OPTIONS' else repondre(
                    self.command, u.path, parse_qsl(u.query), {k.lower(): v for k, v in self.headers.items()}, corps)
                self.send_response(code)
                for k, v in {**ENTETES, 'content-type': sorte, 'content-length': str(len(r))}.items():
                    self.send_header(k, v)
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(r)
            do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = do_HEAD = tout

            def log_message(self, *a):
                pass

        class Tunnel(socketserver.StreamRequestHandler):
            def handle(self):
                premiere = self.rfile.readline().decode('latin-1').split()
                while self.rfile.readline().strip():
                    pass
                if len(premiere) < 2 or premiere[0] != 'CONNECT' or premiere[1] != hote + ':443':
                    relais.dehors.append(' '.join(premiere[:2]))
                    self.wfile.write(b'HTTP/1.1 403 Forbidden\r\ncontent-length: 0\r\nconnection: close\r\n\r\n')
                    return
                self.wfile.write(b'HTTP/1.1 200 Connection established\r\n\r\n')
                self.wfile.flush()
                try:
                    Requete(tls.wrap_socket(self.connection, server_side=True), self.client_address, self.server)
                except (OSError, ValueError):
                    pass   # le navigateur a fermé avant la fin

        class Serveur(socketserver.ThreadingTCPServer):
            allow_reuse_address = daemon_threads = True
        self.serveur = Serveur(('127.0.0.1', 0), Tunnel)
        self.port = self.serveur.server_address[1]
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()

    def fermer(self):
        self.serveur.shutdown()
        self.serveur.server_close()
