-- A new enum value can be used only after the transaction that adds it. 0024 uses it.
ALTER TYPE role ADD VALUE IF NOT EXISTS 'DEVELOPER' AFTER 'APPLICATION_ADMIN';
