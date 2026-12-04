-- Cada suscripción guarda la dirección de la app desde la que se activó (en el iPhone, otra dirección es otra app).
-- Las que no la tienen son de antes; la app las reemplaza por la suya al abrirse con los avisos activos.
alter table public.push_subs add column if not exists origen text;
