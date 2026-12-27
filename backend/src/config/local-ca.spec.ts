import { X509Certificate } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import tls from 'node:tls';
import { localCaTrust } from './local-ca.js';

/** Parte pública de um certificado raiz de teste, cuja chave foi apagada. */
const CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIB5DCCAYugAwIBAgIUfrcNoX1tIGfxImjBdoprqtCSHkcwCgYIKoZIzj0EAwIw
KTEnMCUGA1UEAwweQXBwcyBsb2NhaXMgKGNlcnRpZmljYWRvIHJhaXopMB4XDTI2
MTIyNjE5MTAxN1oXDTM2MTIyNDE5MTAxN1owKTEnMCUGA1UEAwweQXBwcyBsb2Nh
aXMgKGNlcnRpZmljYWRvIHJhaXopMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE
6poSOs1Qc9/VSxaCDbMkQuIdlx/m+PiJwG8vihpmYYO8Z1EqSUrPOkcPJzBwLmYW
OmkfXzleU68nxMLOUopC7KOBkDCBjTASBgNVHRMBAf8ECDAGAQH/AgEAMA4GA1Ud
DwEB/wQEAwIBBjAdBgNVHQ4EFgQUbkqPf283ib9a93h8Bw9jFke0pEQwSAYDVR0e
BEEwP6A9MAuCCWxvY2FsaG9zdDAKhwh/AAAA/wAAADAKhwgKAAAA/wAAADAKhwis
EAAA//AAADAKhwjAqAAA//8AADAKBggqhkjOPQQDAgNHADBEAiAtus9eKAIi5htB
eaf/L8U9MggXIRCGumtpJPigJqetiQIgApkKTRYXD6f4BP09kIo0Yfy/IjqzWW7d
sLGzjOX9IUE=
-----END CERTIFICATE-----
`;

// O mesmo certificado pode voltar com outra formatação de texto.
const print = (pem: string) => new X509Certificate(pem).fingerprint256;
const trusted = () => tls.getCACertificates('default').map(print);

describe('localCaTrust', () => {
  const folder = mkdtempSync(join(tmpdir(), 'local-ca-'));
  const file = join(folder, 'ca.crt');
  const defaults = tls.getCACertificates('default');
  const before = trusted();
  const added = () => trusted().filter((item) => !before.includes(item));

  afterEach(() => {
    tls.setDefaultCACertificates(defaults);
    rmSync(file, { force: true });
  });
  afterAll(() => rmSync(folder, { recursive: true }));

  it('espera o arquivo aparecer: quem o cria sobe depois da API', () => {
    const trust = localCaTrust(file);

    trust();
    expect(added()).toEqual([]);

    writeFileSync(file, CERTIFICATE);
    trust();
    expect(added()).toEqual([print(CERTIFICATE)]);
  });

  it('acrescenta aos certificados do Node, sem tirar nenhum', () => {
    writeFileSync(file, CERTIFICATE);

    localCaTrust(file)();

    expect(trusted()).toEqual(expect.arrayContaining(before));
  });

  it('sem arquivo configurado, não faz nada', () => {
    localCaTrust(undefined)();

    expect(added()).toEqual([]);
  });
});
