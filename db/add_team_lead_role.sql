-- Migration: Add 'team_lead' role to users table
-- Run this SQL to update existing database

USE employee_monitoring;

-- Alter the users table to add 'team_lead' to the role ENUM


ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user';