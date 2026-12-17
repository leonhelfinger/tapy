CREATE OR REPLACE FUNCTION public.prevent_sheet_owner_change() RETURNS trigger AS $$ BEGIN IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Ownership (user_id) cannot be transferred or modified'; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
DROP TRIGGER IF EXISTS trg_prevent_sheet_owner_change ON public.sheets;
CREATE TRIGGER trg_prevent_sheet_owner_change BEFORE UPDATE ON public.sheets FOR EACH ROW EXECUTE FUNCTION public.prevent_sheet_owner_change();
ALTER POLICY "Users can update own or editable sheets" ON public.sheets WITH CHECK (((SELECT auth.uid()) = user_id) OR private.has_sheet_edit_access(id));
CREATE OR REPLACE FUNCTION public.handle_sheet_updated_at() RETURNS trigger AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
DROP TRIGGER IF EXISTS on_sheet_updated ON public.sheets;
CREATE TRIGGER on_sheet_updated BEFORE UPDATE ON public.sheets FOR EACH ROW EXECUTE FUNCTION public.handle_sheet_updated_at();
