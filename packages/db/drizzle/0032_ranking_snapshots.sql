CREATE TABLE "ranking_snapshots" (
	"snapshot_date" date NOT NULL,
	"event_id" varchar(16) NOT NULL,
	"rank_type" varchar(10) NOT NULL,
	"scope" varchar(10) DEFAULT 'official' NOT NULL,
	"person_id" varchar(10) NOT NULL,
	"national_rank" integer NOT NULL,
	"state_id" varchar(3),
	"state_rank" integer,
	"value" double precision NOT NULL,
	CONSTRAINT "ranking_snapshots_snapshot_date_event_id_rank_type_scope_person_id_pk" PRIMARY KEY("snapshot_date","event_id","rank_type","scope","person_id")
);
--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_person_id_persons_wca_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("wca_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_state_id_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."states"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ranking_snapshots_person_idx" ON "ranking_snapshots" USING btree ("person_id","event_id","rank_type","scope","snapshot_date");--> statement-breakpoint
CREATE INDEX "ranking_snapshots_event_date_idx" ON "ranking_snapshots" USING btree ("event_id","rank_type","scope","snapshot_date","state_id");