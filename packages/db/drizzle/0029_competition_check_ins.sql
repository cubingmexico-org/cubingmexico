CREATE TABLE "competition_check_ins" (
	"competition_id" varchar(64) NOT NULL,
	"wca_user_id" integer NOT NULL,
	"status" varchar(10) NOT NULL,
	"updated_by" varchar(10),
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "competition_check_ins_competition_id_wca_user_id_pk" PRIMARY KEY("competition_id","wca_user_id")
);
--> statement-breakpoint
CREATE INDEX "competition_check_in_competition_idx" ON "competition_check_ins" USING btree ("competition_id");