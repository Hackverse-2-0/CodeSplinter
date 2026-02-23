
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('farmer', 'panchayat', 'vet');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  role app_role NOT NULL DEFAULT 'farmer',
  village TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles: everyone can read (needed for animal owner info on public pages)
CREATE POLICY "Profiles are publicly readable"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Create animals table
CREATE TABLE public.animals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  breed TEXT NOT NULL DEFAULT '',
  age_months INTEGER NOT NULL DEFAULT 0,
  gender TEXT NOT NULL DEFAULT 'Male',
  color_marking TEXT DEFAULT '',
  village TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  last_vaccination TIMESTAMPTZ,
  next_vaccination_fmd TIMESTAMPTZ,
  next_vaccination_hs TIMESTAMPTZ,
  next_vaccination_bq TIMESTAMPTZ,
  next_vaccination_ppr TIMESTAMPTZ,
  next_vaccination_rabies TIMESTAMPTZ,
  health_status TEXT NOT NULL DEFAULT 'healthy',
  registered_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.animals ENABLE ROW LEVEL SECURITY;

-- Animals: publicly readable (for QR code scan)
CREATE POLICY "Animals are publicly readable"
  ON public.animals FOR SELECT
  USING (true);

-- Role check helper function
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = _user_id LIMIT 1;
$$;

-- Farmers can insert animals
CREATE POLICY "Authenticated users can insert animals"
  ON public.animals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = registered_by);

-- Farmers can update own animals
CREATE POLICY "Owners can update own animals"
  ON public.animals FOR UPDATE
  TO authenticated
  USING (auth.uid() = registered_by);

-- Farmers can delete own animals
CREATE POLICY "Owners can delete own animals"
  ON public.animals FOR DELETE
  TO authenticated
  USING (auth.uid() = registered_by);

-- Vets can update animals (for marking vaccinations)
CREATE POLICY "Vets can update animals"
  ON public.animals FOR UPDATE
  TO authenticated
  USING (public.get_user_role(auth.uid()) = 'vet');

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, role, village)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'farmer'),
    COALESCE(NEW.raw_user_meta_data->>'village', '')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_animals_updated_at
  BEFORE UPDATE ON public.animals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
