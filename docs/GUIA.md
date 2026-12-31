# Guía: publicar la tienda DYM TECH

Unos 20 minutos. Todo es gratis y no pide tarjeta.

## 1. Crear el proyecto en Supabase

1. Entra a <https://supabase.com>, crea una cuenta (puedes usar tu GitHub) y pulsa **New project**.
2. Nombre: `dym-tech`. Región: **East US (North Virginia)** (la más cercana a Venezuela). Guarda la contraseña de la base de datos en un lugar seguro (no la vas a necesitar en la tienda).
3. Espera a que termine de crearse (1–2 minutos).

## 2. Crear las tablas y permisos

1. En el menú izquierdo: **SQL Editor > New query**.
2. Copia todo el contenido de [`supabase/schema.sql`](../supabase/schema.sql), pégalo y pulsa **Run**. Debe decir "Success".
   Luego, en otra consulta, haz lo mismo con [`supabase/tasa_bcv.sql`](../supabase/tasa_bcv.sql): activa la actualización automática de la Tasa BCV cada 30 minutos. Haz lo mismo con [`supabase/tasa_usdt.sql`](../supabase/tasa_usdt.sql), que actualiza el promedio USDT de las recargas Zinli.

## 3. Desactivar el registro público

**Authentication > Sign In / Providers**:

- Desactiva **Allow new users to sign up**.
- En Email, puedes dejar activo "Confirm email".

Así nadie puede crearse una cuenta. (Aunque alguien lo lograra, no tendría permisos: solo escriben los usuarios de la tabla `admins`.)

## 4. Crear tu usuario administrador

1. **Authentication > Users > Add user > Create new user**.
2. Escribe tu correo y una contraseña fuerte. Marca **Auto Confirm User**.
3. Vuelve a **SQL Editor** y ejecuta (con tu correo):

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'tu-correo@ejemplo.com';
```

## 5. Copiar las claves públicas

**Project Settings > API** (o "Data API"):

- **Project URL** → algo como `https://abcd1234.supabase.co`
- **anon public** key → una clave larga que empieza por `eyJ...`

⚠️ **No copies la `service_role`.** Esa nunca va en la tienda.

## 6. Configurar el repositorio en GitHub

En <https://github.com/daedyeye25/dym-tech-tienda>:

1. **Settings > Secrets and variables > Actions > pestaña Variables > New repository variable**:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la anon key
2. **Settings > Pages > Build and deployment > Source: GitHub Actions**.

## 7. Publicar

1. Pestaña **Actions > Publicar en GitHub Pages > Run workflow** (o cualquier commit a `main`).
2. Cuando termine (2–3 minutos), la tienda queda en:
   **<https://tiendasdymtech.com/>**
3. Pestaña **Actions > Mantener Supabase activo > Run workflow** una vez para probarlo (debe terminar en verde).

## 8. Primera carga

1. Entra a **<https://tiendasdymtech.com/#/admin>** con tu correo y contraseña.
2. **Cargar Excel**: arrastra el archivo del día, revisa la vista previa y pulsa **Confirmar y aplicar**.
3. **Productos > filtro "Sin imagen"**: entra a cada producto y sube sus fotos. En cuanto tiene una, aparece en la tienda.
4. Para muchas fotos a la vez: **Imágenes masivas**, con los archivos nombrados por código (`01001.jpg`, `01001-2.jpg`).

## Si algo falla

- **"Falta configurar Supabase"** en la tienda: revisa las variables del paso 6 y vuelve a correr el workflow.
- **"Esta cuenta no tiene permisos de administrador"**: falta el `insert into public.admins` del paso 4.
- **La tienda dejó de cargar productos después de un tiempo**: el proyecto de Supabase se pausó. Entra al panel de Supabase y pulsa **Restore**; luego revisa que el workflow "Mantener Supabase activo" siga habilitado.
