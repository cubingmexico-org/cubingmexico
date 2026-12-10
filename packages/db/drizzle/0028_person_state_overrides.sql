CREATE TABLE "person_state_overrides" (
	"wca_user_id" integer PRIMARY KEY NOT NULL,
	"state_id" varchar(3) NOT NULL,
	"wca_id" varchar(10),
	"set_by" varchar(10),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "person_state_overrides" ADD CONSTRAINT "person_state_overrides_state_id_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."states"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "person_state_override_wca_id_idx" ON "person_state_overrides" USING btree ("wca_id");