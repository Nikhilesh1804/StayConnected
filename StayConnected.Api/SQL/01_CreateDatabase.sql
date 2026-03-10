-- =============================================
-- Script 01: Create Database
-- Run this first in SSMS or sqlcmd
-- =============================================

USE master;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'StayConnected')
BEGIN
    CREATE DATABASE StayConnected;
    PRINT 'Database StayConnected created successfully.';
END
ELSE
BEGIN
    PRINT 'Database StayConnected already exists.';
END
GO
