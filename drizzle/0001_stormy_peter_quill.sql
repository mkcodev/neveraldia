CREATE TABLE `cooked_recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`recipe_id` text NOT NULL,
	`recipe_name` text NOT NULL,
	`servings` integer NOT NULL,
	`cooked_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `cooked_recipes_cooked_at_idx` ON `cooked_recipes` (`cooked_at`);