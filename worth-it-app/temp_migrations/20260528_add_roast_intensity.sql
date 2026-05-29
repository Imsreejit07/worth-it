-- Migration: Add roast_intensity column to profiles table
-- This allows the user to persist their preferred AI aggressiveness level.

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS roast_intensity INTEGER DEFAULT 7 CHECK (roast_intensity >= 1 AND roast_intensity <= 10);
