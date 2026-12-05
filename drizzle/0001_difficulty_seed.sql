DROP INDEX `game_run_score_idx`;--> statement-breakpoint
DROP INDEX `game_run_user_idx`;--> statement-breakpoint
ALTER TABLE `game_run` ADD `difficulty` text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE `game_run` ADD `seed` text;--> statement-breakpoint
CREATE INDEX `game_run_score_idx` ON `game_run` (`difficulty`,`score`);--> statement-breakpoint
CREATE INDEX `game_run_user_idx` ON `game_run` (`user_id`,`difficulty`,`score`);