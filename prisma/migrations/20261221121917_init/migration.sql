-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('fan', 'admin');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('scheduled', 'live', 'completed');

-- CreateEnum
CREATE TYPE "CycleStatus" AS ENUM ('live', 'completed');

-- CreateEnum
CREATE TYPE "InningsStatus" AS ENUM ('scheduled', 'live', 'completed');

-- CreateEnum
CREATE TYPE "PredictionWindowStatus" AS ENUM ('open', 'locked', 'settled', 'cancelled');

-- CreateEnum
CREATE TYPE "PredictionBucket" AS ENUM ('0-5', '6-10', '11+');

-- CreateEnum
CREATE TYPE "PredictionStatus" AS ENUM ('submitted', 'scored', 'cancelled');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('approved', 'rejected');

-- CreateEnum
CREATE TYPE "CommentarySource" AS ENUM ('llm', 'fallback');

-- CreateEnum
CREATE TYPE "CommentaryStatus" AS ENUM ('pending', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('pending', 'processing', 'delivered', 'dead_letter');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'fan',
    "disabled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "format_overs" SMALLINT NOT NULL DEFAULT 20,
    "status" "MatchStatus" NOT NULL DEFAULT 'live',
    "current_cycle_no" INTEGER NOT NULL DEFAULT 1,
    "current_innings_no" INTEGER NOT NULL DEFAULT 1,
    "next_seq" BIGINT NOT NULL DEFAULT 1,
    "last_seq" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_cycles" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "status" "CycleStatus" NOT NULL DEFAULT 'live',
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "result_summary" JSONB,

    CONSTRAINT "match_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "team_code" VARCHAR(16) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "short_name" VARCHAR(16) NOT NULL,
    "color" VARCHAR(16) NOT NULL DEFAULT '#059669',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "role_label" VARCHAR(32) NOT NULL DEFAULT 'all-rounder',
    "bat_order" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "innings" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "innings_no" SMALLINT NOT NULL,
    "batting_team_id" UUID NOT NULL,
    "bowling_team_id" UUID NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "extras" INTEGER NOT NULL DEFAULT 0,
    "status" "InningsStatus" NOT NULL DEFAULT 'live',
    "target_runs" INTEGER,
    "last_seq" BIGINT NOT NULL DEFAULT 0,
    "striker_id" UUID,
    "non_striker_id" UUID,
    "bowler_id" UUID,
    "next_batter_ord" SMALLINT NOT NULL DEFAULT 3,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "innings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balls" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "seq" BIGINT NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "innings_no" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "delivery_attempt_no" INTEGER NOT NULL,
    "legal_ball_no" INTEGER,
    "striker_id" UUID,
    "striker_name" VARCHAR(80) NOT NULL,
    "non_striker_id" UUID,
    "non_striker_name" VARCHAR(80) NOT NULL,
    "bowler_id" UUID,
    "bowler_name" VARCHAR(80) NOT NULL,
    "batter_runs" SMALLINT NOT NULL,
    "wide_runs" SMALLINT NOT NULL DEFAULT 0,
    "noball_runs" SMALLINT NOT NULL DEFAULT 0,
    "bye_runs" SMALLINT NOT NULL DEFAULT 0,
    "legbye_runs" SMALLINT NOT NULL DEFAULT 0,
    "penalty_runs" SMALLINT NOT NULL DEFAULT 0,
    "extras" SMALLINT NOT NULL,
    "total_runs" SMALLINT NOT NULL,
    "is_legal" BOOLEAN NOT NULL,
    "is_wicket" BOOLEAN NOT NULL DEFAULT false,
    "wicket_type" VARCHAR(32),
    "dismissed_batter_id" UUID,
    "dismissed_batter_name" VARCHAR(80),
    "score_runs" INTEGER NOT NULL,
    "score_wickets" INTEGER NOT NULL,
    "score_legal_balls" INTEGER NOT NULL,
    "score_target_runs" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "balls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prediction_windows" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "innings_no" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "status" "PredictionWindowStatus" NOT NULL DEFAULT 'open',
    "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_at" TIMESTAMPTZ(6),
    "settled_at" TIMESTAMPTZ(6),
    "actual_runs" INTEGER,
    "actual_bucket" "PredictionBucket",

    CONSTRAINT "prediction_windows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "predictions" (
    "id" UUID NOT NULL,
    "window_id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "cycle_no" INTEGER NOT NULL,
    "innings_no" INTEGER NOT NULL,
    "over_no" INTEGER NOT NULL,
    "user_id" UUID NOT NULL,
    "bucket" "PredictionBucket" NOT NULL,
    "points_awarded" SMALLINT NOT NULL DEFAULT 0,
    "status" "PredictionStatus" NOT NULL DEFAULT 'submitted',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settled_at" TIMESTAMPTZ(6),

    CONSTRAINT "predictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "text" VARCHAR(500) NOT NULL,
    "moderation_status" "ModerationStatus" NOT NULL DEFAULT 'approved',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_rate_events" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "attempted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_rate_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commentaries" (
    "id" UUID NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "ball_seq" BIGINT NOT NULL,
    "text" VARCHAR(400) NOT NULL,
    "source" "CommentarySource" NOT NULL DEFAULT 'llm',
    "status" "CommentaryStatus" NOT NULL DEFAULT 'ready',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "commentaries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL,
    "aggregate_type" VARCHAR(32) NOT NULL,
    "aggregate_id" VARCHAR(64) NOT NULL,
    "aggregate_seq" BIGINT NOT NULL,
    "event_type" VARCHAR(48) NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "available_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_events" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "action" VARCHAR(64) NOT NULL,
    "match_id" VARCHAR(64) NOT NULL,
    "result" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "match_cycles_match_id_cycle_no_key" ON "match_cycles"("match_id", "cycle_no");

-- CreateIndex
CREATE UNIQUE INDEX "teams_match_id_team_code_key" ON "teams"("match_id", "team_code");

-- CreateIndex
CREATE INDEX "players_team_id_name_idx" ON "players"("team_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "innings_match_id_cycle_no_innings_no_key" ON "innings"("match_id", "cycle_no", "innings_no");

-- CreateIndex
CREATE INDEX "balls_match_id_seq_idx" ON "balls"("match_id", "seq");

-- CreateIndex
CREATE INDEX "balls_match_id_cycle_no_innings_no_over_no_idx" ON "balls"("match_id", "cycle_no", "innings_no", "over_no");

-- CreateIndex
CREATE UNIQUE INDEX "balls_match_id_seq_key" ON "balls"("match_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "prediction_windows_match_id_cycle_no_innings_no_over_no_key" ON "prediction_windows"("match_id", "cycle_no", "innings_no", "over_no");

-- CreateIndex
CREATE INDEX "predictions_match_id_cycle_no_user_id_idx" ON "predictions"("match_id", "cycle_no", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "predictions_user_id_match_id_cycle_no_innings_no_over_no_key" ON "predictions"("user_id", "match_id", "cycle_no", "innings_no", "over_no");

-- CreateIndex
CREATE INDEX "chat_messages_match_id_created_at_idx" ON "chat_messages"("match_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_rate_events_user_id_attempted_at_idx" ON "chat_rate_events"("user_id", "attempted_at");

-- CreateIndex
CREATE UNIQUE INDEX "commentaries_match_id_ball_seq_key" ON "commentaries"("match_id", "ball_seq");

-- CreateIndex
CREATE INDEX "outbox_events_status_available_at_created_at_idx" ON "outbox_events"("status", "available_at", "created_at");

-- CreateIndex
CREATE INDEX "outbox_events_aggregate_id_aggregate_seq_idx" ON "outbox_events"("aggregate_id", "aggregate_seq");

-- CreateIndex
CREATE INDEX "admin_audit_events_match_id_created_at_idx" ON "admin_audit_events"("match_id", "created_at");

-- AddForeignKey
ALTER TABLE "match_cycles" ADD CONSTRAINT "match_cycles_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_batting_team_id_fkey" FOREIGN KEY ("batting_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_bowling_team_id_fkey" FOREIGN KEY ("bowling_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediction_windows" ADD CONSTRAINT "prediction_windows_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_window_id_fkey" FOREIGN KEY ("window_id") REFERENCES "prediction_windows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_rate_events" ADD CONSTRAINT "chat_rate_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commentaries" ADD CONSTRAINT "commentaries_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_audit_events" ADD CONSTRAINT "admin_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
