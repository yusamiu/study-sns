CREATE TABLE `rate_limit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`bucket` text NOT NULL,
	`key_hash` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rate_limit_events_bucket_key_created_idx` ON `rate_limit_events` (`bucket`,`key_hash`,`created_at`);