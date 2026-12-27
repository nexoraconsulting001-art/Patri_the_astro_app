"""A stand-in for Google's sign-in servers, for tests only.

It follows the OpenID Connect code flow the way Google does, so the tests use
the app's real sign-in code. Choose the person with the `login` form (browser
tests) or `sign_code()` (Python tests). Run: python fake_oidc.py PORT
"""

from __future__ import annotations

import base64
import hashlib
import json
import secrets
import sys
import threading
import time
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

CLIENT_ID = "test-client"
CLIENT_SECRET = "test-secret"


class FakeGoogle:
    def __init__(self, port: int = 0):
        self.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.codes: dict[str, dict] = {}
        self.claims_override: dict = {}
        self.signing_key = self.key
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def _send(self, status, body, ctype="application/json", **headers):
                data = body.encode() if isinstance(body, str) else json.dumps(body).encode()
                self.send_response(status)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                for k, v in headers.items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                url = urlsplit(self.path)
                q = {k: v[0] for k, v in parse_qs(url.query).items()}
                if url.path == "/.well-known/openid-configuration":
                    self._send(200, {"issuer": fake.issuer, "authorization_endpoint": fake.issuer + "/auth",
                                     "token_endpoint": fake.issuer + "/token", "jwks_uri": fake.issuer + "/keys"})
                elif url.path == "/keys":
                    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(fake.key.public_key()))
                    self._send(200, {"keys": [{**jwk, "kid": "k1", "use": "sig", "alg": "RS256"}]})
                elif url.path == "/auth":
                    hidden = "".join(f'<input type="hidden" name="{escape(k)}" value="{escape(v)}">' for k, v in q.items())
                    cancel = q["redirect_uri"] + "?" + urlencode({"error": "access_denied", "state": q["state"]})
                    self._send(200, f'<h1>Fake Google</h1><form action="/choose">{hidden}<input name="login" id="login">'
                                    f'<button id="ok">Continue</button></form><a id="cancel" href="{escape(cancel)}">Cancel</a>', "text/html")
                elif url.path == "/choose":
                    code = fake.sign_code(q, q["login"])
                    self._send(302, "", Location=q["redirect_uri"] + "?" + urlencode({"code": code, "state": q["state"]}))
                else:
                    self._send(404, {})

            def do_POST(self):
                form = {k: v[0] for k, v in parse_qs(self.rfile.read(int(self.headers["Content-Length"])).decode()).items()}
                grant = fake.codes.pop(form.get("code", ""), None)
                challenge = base64.urlsafe_b64encode(hashlib.sha256(form.get("code_verifier", "").encode()).digest()).rstrip(b"=").decode()
                if (grant is None or form.get("client_secret") != CLIENT_SECRET or challenge != grant["code_challenge"]
                        or form.get("redirect_uri") != grant["redirect_uri"]):
                    return self._send(400, {"error": "invalid_grant"})
                now = int(time.time())
                login = grant["login"]
                claims = {"iss": fake.issuer, "aud": CLIENT_ID, "sub": "sub-" + login, "iat": now, "exp": now + 3600,
                          "nonce": grant["nonce"], "email": f"{login}@example.com", "email_verified": True, "name": login.title(),
                          **fake.claims_override}
                self._send(200, {"id_token": jwt.encode(claims, fake.signing_key, algorithm="RS256", headers={"kid": "k1"})})

        self.server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
        self.issuer = f"http://127.0.0.1:{self.server.server_port}"

    def sign_code(self, query: dict, login: str) -> str:
        code = secrets.token_urlsafe(16)
        self.codes[code] = {**query, "login": login}
        return code

    def start(self) -> "FakeGoogle":
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        return self


if __name__ == "__main__":
    FakeGoogle(int(sys.argv[1])).server.serve_forever()
