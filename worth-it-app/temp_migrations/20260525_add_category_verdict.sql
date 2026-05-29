-- Migration: Add category and verdict columns to purchases table
-- These columns store AI-computed classification data from the Edge Functions

ALTER TABLE purchases ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Uncategorized';
ALTER TABLE purchases ADD COLUMN IF NOT EXISTS verdict TEXT DEFAULT 'fair_deal';
