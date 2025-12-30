-- Migration: add profile_photo to users
ALTER TABLE users
ADD COLUMN profile_photo TEXT NULL;
