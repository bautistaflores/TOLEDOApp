-- 1. Tablas
CREATE TABLE perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL
);

CREATE TABLE responsables (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  reserva_default TEXT NOT NULL
);

CREATE TABLE materiales (
  id SERIAL PRIMARY KEY,
  matricula TEXT NOT NULL UNIQUE,
  descripcion TEXT NOT NULL,
  um TEXT NOT NULL
);

CREATE TYPE estado_pedido AS ENUM ('PENDIENTE', 'DISPONIBLE', 'RETIRADO');

CREATE TABLE pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_id TEXT UNIQUE,
  estado estado_pedido NOT NULL DEFAULT 'PENDIENTE',
  reserva TEXT NOT NULL,
  responsable_nombre TEXT NOT NULL,
  almacen TEXT NOT NULL CHECK (almacen IN ('central', 'rural')),
  contratista TEXT NOT NULL DEFAULT 'TOLEDO',
  fecha_pedido DATE NOT NULL,
  creado_por UUID REFERENCES perfiles(id),
  actualizado_por UUID REFERENCES perfiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  retirado_at TIMESTAMPTZ
);

CREATE TABLE pedido_items (
  id SERIAL PRIMARY KEY,
  pedido_id UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  matricula TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  um TEXT NOT NULL,
  cantidad NUMERIC NOT NULL CHECK (cantidad > 0)
);

-- 2. Trigger: cuando creás un usuario en Auth, se crea su perfil automático
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.perfiles (id, nombre)
  VALUES (NEW.id, split_part(NEW.email, '@', 1));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 3. Seguridad (RLS): solo los usuarios logueados leen y escriben
ALTER TABLE perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE responsables ENABLE ROW LEVEL SECURITY;
ALTER TABLE materiales ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedido_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth_all_perfiles" ON perfiles FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_responsables" ON responsables FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_materiales" ON materiales FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_pedidos" ON pedidos FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_pedido_items" ON pedido_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 4. Habilitar tiempo real en pedidos
ALTER PUBLICATION supabase_realtime ADD TABLE pedidos;

-- 5. Datos de prueba iniciales
INSERT INTO responsables (nombre, reserva_default)
VALUES ('Casali, Christian', '74831');

INSERT INTO materiales (matricula, descripcion, um)
VALUES ('1027500', 'POSTE EUCALIPTO 7,5M DIAM CIMA 14A16CM', 'PZ');