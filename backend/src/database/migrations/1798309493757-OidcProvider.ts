import { MigrationInterface, QueryRunner } from 'typeorm';

export class OidcProvider1798309493757 implements MigrationInterface {
  name = 'OidcProvider1798309493757';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "oidc_payloads" ("model" character varying(40) NOT NULL, "id" text NOT NULL, "payload" jsonb NOT NULL, "uid" text, "grant_id" text, "central_session_id" text, "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_d9486974390cddb7406abddf347" PRIMARY KEY ("model", "id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_payloads_expires_at" ON "oidc_payloads"  ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_payloads_central_session_id" ON "oidc_payloads"  ("central_session_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_payloads_grant_id" ON "oidc_payloads"  ("grant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_oidc_payloads_uid" ON "oidc_payloads"  ("uid") `,
    );
    await queryRunner.query(
      `CREATE TABLE "oidc_signing_keys" ("kid" text NOT NULL, "encrypted_jwk" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_1dcc044c28147e32bff57544064" PRIMARY KEY ("kid"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" ADD "client_id" character varying(60)`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" ADD "client_secret_hash" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" ADD "redirect_uris" text array NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" ADD "post_logout_redirect_uris" text array NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" ADD "backchannel_logout_uri" text`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_systems_client_id" ON "systems"  ("client_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_systems_client_id"`);
    await queryRunner.query(
      `ALTER TABLE "systems" DROP COLUMN "backchannel_logout_uri"`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" DROP COLUMN "post_logout_redirect_uris"`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" DROP COLUMN "redirect_uris"`,
    );
    await queryRunner.query(
      `ALTER TABLE "systems" DROP COLUMN "client_secret_hash"`,
    );
    await queryRunner.query(`ALTER TABLE "systems" DROP COLUMN "client_id"`);
    await queryRunner.query(`DROP TABLE "oidc_signing_keys"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oidc_payloads_uid"`);
    await queryRunner.query(`DROP INDEX "public"."idx_oidc_payloads_grant_id"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_oidc_payloads_central_session_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_oidc_payloads_expires_at"`,
    );
    await queryRunner.query(`DROP TABLE "oidc_payloads"`);
  }
}
