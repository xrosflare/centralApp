import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Chave que assina os tokens da Central. A parte privada fica cifrada. */
@Entity({ name: 'oidc_signing_keys' })
export class SigningKey {
  @PrimaryColumn({ type: 'text' })
  kid: string;

  /** JWK privada cifrada com AES-256-GCM (chave derivada do `OIDC_SECRET`). */
  @Column({ name: 'encrypted_jwk', type: 'text' })
  encryptedJwk: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
