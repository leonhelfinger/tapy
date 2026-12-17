-- Dump des Live-Schemas vom 13.11.2026, ersetzt die nie angewendete initial_production_schema.sql.
-- Nicht editieren — Änderungen gehören in neue Migrationen.

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.11
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA IF NOT EXISTS private;


ALTER SCHEMA private OWNER TO postgres;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: pg_database_owner
--

CREATE SCHEMA IF NOT EXISTS public;


ALTER SCHEMA public OWNER TO pg_database_owner;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: has_sheet_access(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.has_sheet_access(p_sheet_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sheet_shares
    WHERE sheet_id = p_sheet_id
    AND (
      user_id = (SELECT auth.uid())
      OR (invited_email IS NOT NULL AND invited_email = ((SELECT auth.jwt())->>'email'))
    )
  );
$$;


ALTER FUNCTION private.has_sheet_access(p_sheet_id uuid) OWNER TO postgres;

--
-- Name: has_sheet_edit_access(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.has_sheet_edit_access(p_sheet_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sheet_shares
    WHERE sheet_id = p_sheet_id
    AND (
      user_id = (SELECT auth.uid())
      OR (invited_email IS NOT NULL AND invited_email = ((SELECT auth.jwt())->>'email'))
    )
    AND role = 'edit'
  );
$$;


ALTER FUNCTION private.has_sheet_edit_access(p_sheet_id uuid) OWNER TO postgres;

--
-- Name: is_sheet_owner(uuid); Type: FUNCTION; Schema: private; Owner: postgres
--

CREATE FUNCTION private.is_sheet_owner(p_sheet_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.sheets
    WHERE id = p_sheet_id AND user_id = (SELECT auth.uid())
  );
$$;


ALTER FUNCTION private.is_sheet_owner(p_sheet_id uuid) OWNER TO postgres;

--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  raw_username TEXT;
  cleaned_username TEXT;
  final_username TEXT;
  user_display_name TEXT;
  suffix INT := 0;
BEGIN
  raw_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  cleaned_username := regexp_replace(lower(raw_username), '[^a-z0-9_]', '_', 'g');
  IF length(cleaned_username) < 3 THEN
    cleaned_username := rpad(cleaned_username, 3, '0');
  ELSIF length(cleaned_username) > 20 THEN
    cleaned_username := substr(cleaned_username, 1, 20);
  END IF;

  final_username := cleaned_username;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username AND id != NEW.id) LOOP
    suffix := suffix + 1;
    final_username := substr(cleaned_username, 1, 16) || '_' || suffix;
  END LOOP;

  user_display_name := COALESCE(
    NEW.raw_user_meta_data->>'display_name',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(COALESCE(NEW.email, 'User'), '@', 1)
  );

  INSERT INTO public.profiles (id, username, display_name, avatar_url, created_at)
  VALUES (
    NEW.id,
    final_username,
    user_display_name,
    NEW.raw_user_meta_data->>'avatar_url',
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);

  RETURN NEW;
END;
$$;


ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

--
-- Name: handle_sheet_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.handle_sheet_updated_at() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION public.handle_sheet_updated_at() OWNER TO postgres;

--
-- Name: prevent_sheet_owner_change(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.prevent_sheet_owner_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Ownership (user_id) cannot be transferred or modified';
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION public.prevent_sheet_owner_change() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: profiles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    username text NOT NULL,
    display_name text NOT NULL,
    avatar_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT username_format CHECK ((username ~ '^[a-z0-9_]{3,20}$'::text))
);


ALTER TABLE public.profiles OWNER TO postgres;

--
-- Name: sheet_shares; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sheet_shares (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sheet_id uuid NOT NULL,
    user_id uuid,
    invited_email text,
    role text DEFAULT 'view'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sheet_shares_role_check CHECK ((role = ANY (ARRAY['view'::text, 'comment'::text, 'edit'::text])))
);


ALTER TABLE public.sheet_shares OWNER TO postgres;

--
-- Name: sheets; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sheets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'Neues Sheet'::text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    folder text DEFAULT 'General'::text,
    is_trashed boolean DEFAULT false,
    trashed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sheets OWNER TO postgres;

--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_username_key UNIQUE (username);


--
-- Name: sheet_shares sheet_shares_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sheet_shares
    ADD CONSTRAINT sheet_shares_pkey PRIMARY KEY (id);


--
-- Name: sheets sheets_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sheets
    ADD CONSTRAINT sheets_pkey PRIMARY KEY (id);


--
-- Name: idx_sheet_shares_sheet_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sheet_shares_sheet_id ON public.sheet_shares USING btree (sheet_id);


--
-- Name: idx_sheet_shares_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sheet_shares_user_id ON public.sheet_shares USING btree (user_id);


--
-- Name: idx_sheets_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sheets_user_id ON public.sheets USING btree (user_id);


--
-- Name: sheets on_sheet_updated; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER on_sheet_updated BEFORE UPDATE ON public.sheets FOR EACH ROW EXECUTE FUNCTION public.handle_sheet_updated_at();


--
-- Name: sheets trg_prevent_sheet_owner_change; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_prevent_sheet_owner_change BEFORE UPDATE ON public.sheets FOR EACH ROW EXECUTE FUNCTION public.prevent_sheet_owner_change();


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sheet_shares sheet_shares_sheet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sheet_shares
    ADD CONSTRAINT sheet_shares_sheet_id_fkey FOREIGN KEY (sheet_id) REFERENCES public.sheets(id) ON DELETE CASCADE;


--
-- Name: sheet_shares sheet_shares_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sheet_shares
    ADD CONSTRAINT sheet_shares_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sheets sheets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sheets
    ADD CONSTRAINT sheets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sheet_shares Owners can delete sheet shares; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Owners can delete sheet shares" ON public.sheet_shares FOR DELETE USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.is_sheet_owner(sheet_id)));


--
-- Name: sheet_shares Owners can insert sheet shares; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Owners can insert sheet shares" ON public.sheet_shares FOR INSERT WITH CHECK (private.is_sheet_owner(sheet_id));


--
-- Name: sheet_shares Owners can update sheet shares; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Owners can update sheet shares" ON public.sheet_shares FOR UPDATE USING (private.is_sheet_owner(sheet_id));


--
-- Name: sheets Users can delete own sheets; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can delete own sheets" ON public.sheets FOR DELETE USING ((( SELECT auth.uid() AS uid) = user_id));


--
-- Name: profiles Users can insert own profile; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK ((( SELECT auth.uid() AS uid) = id));


--
-- Name: sheets Users can insert own sheets; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can insert own sheets" ON public.sheets FOR INSERT WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));


--
-- Name: sheets Users can update own or editable sheets; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can update own or editable sheets" ON public.sheets FOR UPDATE USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.has_sheet_edit_access(id))) WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) OR private.has_sheet_edit_access(id)));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING ((( SELECT auth.uid() AS uid) = id));


--
-- Name: profiles Users can view own profile; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = id));


--
-- Name: sheets Users can view own sheets or shared sheets; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can view own sheets or shared sheets" ON public.sheets FOR SELECT USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.has_sheet_access(id)));


--
-- Name: sheet_shares Users can view sheet shares; Type: POLICY; Schema: public; Owner: postgres
--

CREATE POLICY "Users can view sheet shares" ON public.sheet_shares FOR SELECT USING (((user_id = ( SELECT auth.uid() AS uid)) OR ((invited_email IS NOT NULL) AND (invited_email = (( SELECT auth.jwt() AS jwt) ->> 'email'::text))) OR private.is_sheet_owner(sheet_id)));


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: sheet_shares; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.sheet_shares ENABLE ROW LEVEL SECURITY;

--
-- Name: sheets; Type: ROW SECURITY; Schema: public; Owner: postgres
--

ALTER TABLE public.sheets ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA private; Type: ACL; Schema: -; Owner: postgres
--

GRANT USAGE ON SCHEMA private TO authenticated;
GRANT USAGE ON SCHEMA private TO anon;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION has_sheet_access(p_sheet_id uuid); Type: ACL; Schema: private; Owner: postgres
--

GRANT ALL ON FUNCTION private.has_sheet_access(p_sheet_id uuid) TO authenticated;
GRANT ALL ON FUNCTION private.has_sheet_access(p_sheet_id uuid) TO anon;


--
-- Name: FUNCTION has_sheet_edit_access(p_sheet_id uuid); Type: ACL; Schema: private; Owner: postgres
--

GRANT ALL ON FUNCTION private.has_sheet_edit_access(p_sheet_id uuid) TO authenticated;
GRANT ALL ON FUNCTION private.has_sheet_edit_access(p_sheet_id uuid) TO anon;


--
-- Name: FUNCTION is_sheet_owner(p_sheet_id uuid); Type: ACL; Schema: private; Owner: postgres
--

GRANT ALL ON FUNCTION private.is_sheet_owner(p_sheet_id uuid) TO authenticated;
GRANT ALL ON FUNCTION private.is_sheet_owner(p_sheet_id uuid) TO anon;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: postgres
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;


--
-- Name: FUNCTION handle_sheet_updated_at(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION public.handle_sheet_updated_at() TO anon;
GRANT ALL ON FUNCTION public.handle_sheet_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.handle_sheet_updated_at() TO service_role;


--
-- Name: FUNCTION prevent_sheet_owner_change(); Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON FUNCTION public.prevent_sheet_owner_change() TO anon;
GRANT ALL ON FUNCTION public.prevent_sheet_owner_change() TO authenticated;
GRANT ALL ON FUNCTION public.prevent_sheet_owner_change() TO service_role;


--
-- Name: TABLE profiles; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.profiles TO anon;
GRANT ALL ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;


--
-- Name: TABLE sheet_shares; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.sheet_shares TO anon;
GRANT ALL ON TABLE public.sheet_shares TO authenticated;
GRANT ALL ON TABLE public.sheet_shares TO service_role;


--
-- Name: TABLE sheets; Type: ACL; Schema: public; Owner: postgres
--

GRANT ALL ON TABLE public.sheets TO anon;
GRANT ALL ON TABLE public.sheets TO authenticated;
GRANT ALL ON TABLE public.sheets TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: postgres
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: supabase_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--


