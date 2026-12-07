-- MMS database schema (PostgreSQL)
-- Generated with: pg_dump --schema-only --no-owner --no-privileges
-- Safe to run on a fresh database. Migrations in src/db/migrations are also idempotent.

--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6 (Ubuntu 18.6-0ubuntu0.26.04.1)
-- Dumped by pg_dump version 18.6 (Ubuntu 18.6-0ubuntu0.26.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: create_mess(text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_mess(p_name text, p_mess_code text, p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_mess JSONB;
BEGIN
  INSERT INTO public.messes (name, mess_code, created_by)
  VALUES (p_name, p_mess_code, p_user_id)
  RETURNING to_jsonb(messes.*) INTO v_mess;

  INSERT INTO public.memberships (user_id, mess_id, role, status)
  VALUES (p_user_id, (v_mess->>'id')::UUID, 'manager', 'active');

  RETURN v_mess;
END;
$$;


--
-- Name: prune_rate_limits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prune_rate_limits() RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  DELETE FROM public.rate_limits WHERE window_start < now() - interval '1 day';
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: bazar_duties; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bazar_duties (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    user_id uuid NOT NULL,
    assigned_date date DEFAULT CURRENT_DATE NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT bazar_duties_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text])))
);


--
-- Name: bazar_expenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bazar_expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    date date NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: contacts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    name text NOT NULL,
    category text DEFAULT 'General'::text NOT NULL,
    phone text NOT NULL,
    description text,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: deposits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deposits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    date date NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: email_otps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_otps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    purpose text NOT NULL,
    code_hash text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    author_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    event_date date NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: freezer_stock; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.freezer_stock (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    item text NOT NULL,
    quantity numeric(10,2) NOT NULL,
    unit text DEFAULT 'kg'::text,
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: meal_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meal_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    user_id uuid NOT NULL,
    date date NOT NULL,
    slot text NOT NULL,
    quantity numeric(4,2) NOT NULL,
    is_guest boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT meal_entries_quantity_check CHECK ((quantity >= (0)::numeric)),
    CONSTRAINT meal_entries_slot_check CHECK ((slot = ANY (ARRAY['breakfast'::text, 'lunch'::text, 'dinner'::text])))
);


--
-- Name: memberships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    mess_id uuid NOT NULL,
    role text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now(),
    moderator_from date,
    moderator_until date,
    CONSTRAINT memberships_role_check CHECK ((role = ANY (ARRAY['manager'::text, 'moderator'::text, 'member'::text]))),
    CONSTRAINT memberships_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'left'::text])))
);


--
-- Name: menus; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menus (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    date date NOT NULL,
    lunch text,
    dinner text,
    breakfast text
);


--
-- Name: messes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    mess_code text NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: notices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    author_id uuid NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    target_type text DEFAULT 'all'::text,
    target_user_ids uuid[],
    edited_at timestamp with time zone
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    mess_id uuid NOT NULL,
    type text NOT NULL,
    message text NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    edited_at timestamp with time zone
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    name text NOT NULL,
    phone text,
    avatar_url text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    key text NOT NULL,
    count integer DEFAULT 0 NOT NULL,
    window_start timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    mess_id uuid NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    details jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))),
    CONSTRAINT requests_type_check CHECK ((type = ANY (ARRAY['meal_off'::text, 'meal_on'::text, 'guest_meal'::text, 'join'::text, 'stock_access'::text, 'leave'::text])))
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    name text NOT NULL,
    phone text,
    avatar_url text,
    created_at timestamp with time zone DEFAULT now(),
    email_verified boolean DEFAULT true NOT NULL
);


--
-- Name: bazar_duties bazar_duties_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_duties
    ADD CONSTRAINT bazar_duties_pkey PRIMARY KEY (id);


--
-- Name: bazar_expenses bazar_expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_expenses
    ADD CONSTRAINT bazar_expenses_pkey PRIMARY KEY (id);


--
-- Name: contacts contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_pkey PRIMARY KEY (id);


--
-- Name: deposits deposits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deposits
    ADD CONSTRAINT deposits_pkey PRIMARY KEY (id);


--
-- Name: email_otps email_otps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_otps
    ADD CONSTRAINT email_otps_pkey PRIMARY KEY (id);


--
-- Name: events events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);


--
-- Name: freezer_stock freezer_stock_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.freezer_stock
    ADD CONSTRAINT freezer_stock_pkey PRIMARY KEY (id);


--
-- Name: meal_entries meal_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meal_entries
    ADD CONSTRAINT meal_entries_pkey PRIMARY KEY (id);


--
-- Name: meal_entries meal_entries_unique_per_day; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meal_entries
    ADD CONSTRAINT meal_entries_unique_per_day UNIQUE (mess_id, user_id, date, slot, is_guest);


--
-- Name: memberships memberships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_pkey PRIMARY KEY (id);


--
-- Name: memberships memberships_user_id_mess_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_user_id_mess_id_key UNIQUE (user_id, mess_id);


--
-- Name: menus menus_mess_id_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus
    ADD CONSTRAINT menus_mess_id_date_key UNIQUE (mess_id, date);


--
-- Name: menus menus_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus
    ADD CONSTRAINT menus_pkey PRIMARY KEY (id);


--
-- Name: messes messes_mess_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messes
    ADD CONSTRAINT messes_mess_code_key UNIQUE (mess_code);


--
-- Name: messes messes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messes
    ADD CONSTRAINT messes_pkey PRIMARY KEY (id);


--
-- Name: notices notices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notices
    ADD CONSTRAINT notices_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (key);


--
-- Name: requests requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.requests
    ADD CONSTRAINT requests_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_phone_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_unique UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: email_otps_lookup_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX email_otps_lookup_idx ON public.email_otps USING btree (email, purpose, created_at DESC);


--
-- Name: idx_bazar_expenses_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bazar_expenses_mess_id ON public.bazar_expenses USING btree (mess_id);


--
-- Name: idx_contacts_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contacts_mess_id ON public.contacts USING btree (mess_id);


--
-- Name: idx_deposits_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deposits_mess_id ON public.deposits USING btree (mess_id);


--
-- Name: idx_deposits_mess_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deposits_mess_user ON public.deposits USING btree (mess_id, user_id);


--
-- Name: idx_deposits_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deposits_user_id ON public.deposits USING btree (user_id);


--
-- Name: idx_freezer_stock_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_freezer_stock_mess_id ON public.freezer_stock USING btree (mess_id);


--
-- Name: idx_meal_entries_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meal_entries_date ON public.meal_entries USING btree (date);


--
-- Name: idx_meal_entries_is_guest; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meal_entries_is_guest ON public.meal_entries USING btree (is_guest);


--
-- Name: idx_meal_entries_mess_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meal_entries_mess_date ON public.meal_entries USING btree (mess_id, date);


--
-- Name: idx_meal_entries_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meal_entries_mess_id ON public.meal_entries USING btree (mess_id);


--
-- Name: idx_meal_entries_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meal_entries_user_id ON public.meal_entries USING btree (user_id);


--
-- Name: idx_memberships_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_memberships_mess_id ON public.memberships USING btree (mess_id);


--
-- Name: idx_memberships_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_memberships_status ON public.memberships USING btree (status);


--
-- Name: idx_memberships_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_memberships_user_id ON public.memberships USING btree (user_id);


--
-- Name: idx_memberships_user_mess_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_memberships_user_mess_status ON public.memberships USING btree (user_id, mess_id, status);


--
-- Name: idx_menus_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_menus_mess_id ON public.menus USING btree (mess_id);


--
-- Name: idx_messes_mess_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messes_mess_code ON public.messes USING btree (mess_code);


--
-- Name: idx_notices_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notices_mess_id ON public.notices USING btree (mess_id);


--
-- Name: idx_notifications_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_mess_id ON public.notifications USING btree (mess_id);


--
-- Name: idx_requests_mess_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_requests_mess_id ON public.requests USING btree (mess_id);


--
-- Name: idx_requests_mess_type_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_requests_mess_type_status ON public.requests USING btree (mess_id, type, status);


--
-- Name: idx_requests_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_requests_type ON public.requests USING btree (type);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: rate_limits_window_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rate_limits_window_idx ON public.rate_limits USING btree (window_start);


--
-- Name: bazar_duties bazar_duties_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_duties
    ADD CONSTRAINT bazar_duties_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: bazar_duties bazar_duties_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_duties
    ADD CONSTRAINT bazar_duties_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: bazar_expenses bazar_expenses_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_expenses
    ADD CONSTRAINT bazar_expenses_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: bazar_expenses bazar_expenses_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bazar_expenses
    ADD CONSTRAINT bazar_expenses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: contacts contacts_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: deposits deposits_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deposits
    ADD CONSTRAINT deposits_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: deposits deposits_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deposits
    ADD CONSTRAINT deposits_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: events events_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: events events_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: freezer_stock freezer_stock_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.freezer_stock
    ADD CONSTRAINT freezer_stock_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: meal_entries meal_entries_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meal_entries
    ADD CONSTRAINT meal_entries_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: meal_entries meal_entries_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meal_entries
    ADD CONSTRAINT meal_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: memberships memberships_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: memberships memberships_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: menus menus_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menus
    ADD CONSTRAINT menus_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: messes messes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messes
    ADD CONSTRAINT messes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: notices notices_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notices
    ADD CONSTRAINT notices_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: notices notices_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notices
    ADD CONSTRAINT notices_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: requests requests_mess_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.requests
    ADD CONSTRAINT requests_mess_id_fkey FOREIGN KEY (mess_id) REFERENCES public.messes(id) ON DELETE CASCADE;


--
-- Name: requests requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.requests
    ADD CONSTRAINT requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--


