-- Payload-Obergrenzen für Sheets und Profile.
--
-- Ohne diese Grenzen kann ein angemeldeter Nutzer beliebig große Inhalte in die
-- Datenbank schreiben; die Quota-Prüfung im Client ist freiwillig und schützt
-- den Server nicht. Die Grenzen sind bewusst großzügig: eine Notiz über 1 MB ist
-- kein Rechenblatt mehr, und niemand hier speichert Dateien in Sheets.
--
-- NOT VALID + VALIDATE, damit der Replay auf einer leeren Datenbank und das
-- Nachziehen auf einer bestehenden gleich funktionieren.

ALTER TABLE public.sheets
  ADD CONSTRAINT sheets_content_bytes_check
  CHECK (octet_length(content) <= 1048576) NOT VALID;

ALTER TABLE public.sheets
  ADD CONSTRAINT sheets_title_length_check
  CHECK (char_length(title) <= 255) NOT VALID;

ALTER TABLE public.sheets
  ADD CONSTRAINT sheets_folder_length_check
  CHECK (char_length(folder) <= 100) NOT VALID;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_display_name_length_check
  CHECK (char_length(display_name) <= 100) NOT VALID;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_url_length_check
  CHECK (char_length(avatar_url) <= 1000) NOT VALID;

ALTER TABLE public.sheet_shares
  ADD CONSTRAINT sheet_shares_invited_email_length_check
  CHECK (char_length(invited_email) <= 255) NOT VALID;

ALTER TABLE public.sheets VALIDATE CONSTRAINT sheets_content_bytes_check;
ALTER TABLE public.sheets VALIDATE CONSTRAINT sheets_title_length_check;
ALTER TABLE public.sheets VALIDATE CONSTRAINT sheets_folder_length_check;
ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_display_name_length_check;
ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_avatar_url_length_check;
ALTER TABLE public.sheet_shares VALIDATE CONSTRAINT sheet_shares_invited_email_length_check;
