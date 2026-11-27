-- VibeStack Stacks Registry Schema
-- Migration 001: Create stacks table with Row Level Security

CREATE TABLE IF NOT EXISTS public.stacks (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT '1.0.0',
    description TEXT NOT NULL DEFAULT '',
    manifest JSONB NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    grade TEXT NOT NULL CHECK (grade IN ('A', 'B', 'C', 'D', 'F')),
    passed BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for search and score ordering
CREATE INDEX IF NOT EXISTS idx_stacks_score ON public.stacks (score DESC);
CREATE INDEX IF NOT EXISTS idx_stacks_created_at ON public.stacks (created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.stacks ENABLE ROW LEVEL SECURITY;

-- 1. Public Read Policy: anyone can view published stacks
CREATE POLICY "Public stacks are readable by everyone"
    ON public.stacks
    FOR SELECT
    USING (true);

-- 2. Service Role Write Policy: only trusted backend service role can insert or update stacks
CREATE POLICY "Service role can insert stacks"
    ON public.stacks
    FOR INSERT
    TO service_role
    WITH CHECK (true);

CREATE POLICY "Service role can update stacks"
    ON public.stacks
    FOR UPDATE
    TO service_role
    USING (true)
    WITH CHECK (true);
