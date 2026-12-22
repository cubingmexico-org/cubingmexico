ALTER TABLE "results" ADD COLUMN "female_single_record" varchar(3);--> statement-breakpoint
ALTER TABLE "results" ADD COLUMN "female_average_record" varchar(3);--> statement-breakpoint
CREATE INDEX "results_female_single_record_idx" ON "results" USING btree ("female_single_record");--> statement-breakpoint
CREATE INDEX "results_female_average_record_idx" ON "results" USING btree ("female_average_record");