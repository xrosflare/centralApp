import { readFileSync } from 'node:fs';
import tls from 'node:tls';

/**
 * Faz o Node confiar no certificado raiz dos apps desta máquina (LAN_CA_FILE), para
 * falar com outro deles pelo IP da rede local.
 *
 * Lido na hora do uso, e não quando a API sobe: quem cria o arquivo é o container do
 * frontend, que sobe depois dela.
 */
export function localCaTrust(file: string | undefined): () => void {
  let trusted = false;
  return () => {
    if (trusted || !file) return;
    let certificate: string;
    try {
      certificate = readFileSync(file, 'utf8');
    } catch {
      return; // Ainda não existe: tenta de novo na próxima chamada.
    }
    tls.setDefaultCACertificates([
      ...tls.getCACertificates('default'),
      certificate,
    ]);
    trusted = true;
  };
}
