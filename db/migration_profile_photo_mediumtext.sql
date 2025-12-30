-- Migration: convert profile_photo to MEDIUMTEXT to support larger images
ALTER TABLE users MODIFY COLUMN profile_photo MEDIUMTEXT NULL;
