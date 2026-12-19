CREATE TABLE `ai_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`input_hash` text NOT NULL,
	`kind` text NOT NULL,
	`response` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_cache_input_hash_uq` ON `ai_cache` (`input_hash`);--> statement-breakpoint
CREATE INDEX `ai_cache_expires_idx` ON `ai_cache` (`expires_at`);--> statement-breakpoint
CREATE TABLE `history` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`product_id` text,
	`batch_id` text,
	`product_name` text NOT NULL,
	`action` text NOT NULL,
	`quantity` real NOT NULL,
	`unit` text NOT NULL,
	`price` real,
	`reason` text,
	`undo_of` text,
	`occurred_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `history_occurred_idx` ON `history` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `history_action_occurred_idx` ON `history` (`action`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `history_product_idx` ON `history` (`product_id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`category` text DEFAULT 'other' NOT NULL,
	`default_zone` text DEFAULT 'fridge' NOT NULL,
	`default_unit` text DEFAULT 'ud' NOT NULL,
	`freezable` integer DEFAULT false NOT NULL,
	`shelf_life_days` integer,
	`min_stock` real,
	`barcode` text,
	`avg_weight_g` real,
	`use_count` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_normalized_name_uq` ON `products` (`normalized_name`);--> statement-breakpoint
CREATE UNIQUE INDEX `products_barcode_uq` ON `products` (`barcode`);--> statement-breakpoint
CREATE INDEX `products_category_idx` ON `products` (`category`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shopping_items` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`product_id` text,
	`quantity` real,
	`unit` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`reason` text,
	`recipe_id` text,
	`checked` integer DEFAULT false NOT NULL,
	`recurrence_days` integer,
	`next_due_at` text
);
--> statement-breakpoint
CREATE INDEX `shopping_items_checked_idx` ON `shopping_items` (`checked`);--> statement-breakpoint
CREATE INDEX `shopping_items_source_idx` ON `shopping_items` (`source`);--> statement-breakpoint
CREATE INDEX `shopping_items_next_due_idx` ON `shopping_items` (`next_due_at`);--> statement-breakpoint
CREATE TABLE `stock_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`product_id` text NOT NULL,
	`quantity` real NOT NULL,
	`unit` text NOT NULL,
	`zone` text NOT NULL,
	`expires_at` text,
	`opened_at` text,
	`unit_price` real,
	`currency` text,
	`source` text DEFAULT 'manual' NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `stock_batches_product_idx` ON `stock_batches` (`product_id`);--> statement-breakpoint
CREATE INDEX `stock_batches_zone_expires_idx` ON `stock_batches` (`zone`,`expires_at`);--> statement-breakpoint
CREATE INDEX `stock_batches_expires_idx` ON `stock_batches` (`expires_at`);