ALTER TABLE "persons" ADD COLUMN "specialties" jsonb;--> statement-breakpoint
UPDATE "persons" SET "specialties" = "team_members"."specialties" FROM "team_members" WHERE "persons"."wca_id" = "team_members"."person_id" AND "team_members"."specialties" IS NOT NULL;--> statement-breakpoint
UPDATE "persons" SET "specialties" = "group_memberships"."specialties" FROM "group_memberships" WHERE "persons"."wca_id" = "group_memberships"."person_id" AND "persons"."specialties" IS NULL AND "group_memberships"."specialties" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "group_memberships" DROP COLUMN "specialties";--> statement-breakpoint
ALTER TABLE "team_members" DROP COLUMN "specialties";
