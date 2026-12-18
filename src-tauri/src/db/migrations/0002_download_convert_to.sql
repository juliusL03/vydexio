-- 0002_download_convert_to.sql — persist requested audio conversion target.
-- Forward-only: never edit 0001 after it has shipped.

ALTER TABLE downloads ADD COLUMN convert_to TEXT;
