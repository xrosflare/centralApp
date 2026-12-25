import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798208595344 implements MigrationInterface {
  name = 'InitialSchema1798208595344';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('admin', 'user')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(120) NOT NULL, "email" character varying(255) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" "public"."user_role" NOT NULL DEFAULT 'user', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_email" ON "users"  ("email") `,
    );
    await queryRunner.query(
      `CREATE TABLE "systems" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(120) NOT NULL, "description" text, "url" character varying(2048) NOT NULL, "icon_url" character varying(2048), "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_aec3139aedeb09c5ae27f2c94d3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_systems_name" ON "systems"  ("name") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_systems" ("user_id" uuid NOT NULL, "system_id" uuid NOT NULL, CONSTRAINT "PK_2c3848a6002a2992aa38c1df77e" PRIMARY KEY ("user_id", "system_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dc3dff66a6aa3319472b96c59f" ON "user_systems"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1b93f1ca8571dee5d4cf2b1ffc" ON "user_systems"  ("system_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user_systems" ADD CONSTRAINT "FK_dc3dff66a6aa3319472b96c59fd" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_systems" ADD CONSTRAINT "FK_1b93f1ca8571dee5d4cf2b1ffc7" FOREIGN KEY ("system_id") REFERENCES "systems"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_systems" DROP CONSTRAINT "FK_1b93f1ca8571dee5d4cf2b1ffc7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_systems" DROP CONSTRAINT "FK_dc3dff66a6aa3319472b96c59fd"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1b93f1ca8571dee5d4cf2b1ffc"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_dc3dff66a6aa3319472b96c59f"`,
    );
    await queryRunner.query(`DROP TABLE "user_systems"`);
    await queryRunner.query(`DROP INDEX "public"."uq_systems_name"`);
    await queryRunner.query(`DROP TABLE "systems"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_email"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
  }
}
