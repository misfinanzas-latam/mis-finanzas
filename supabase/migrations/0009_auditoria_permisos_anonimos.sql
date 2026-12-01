-- Auditoría #10: las funciones de espacios compartidos solo las llaman usuarios con sesión,
-- y las tablas espacio_* no dan permisos que la app no usa (TRUNCATE, TRIGGER, REFERENCES).
revoke execute on function public.cerrar_espacio(uuid), public.crear_espacio(text,text), public.es_miembro(uuid), public.invitar_espacio(uuid), public.quitar_miembro(uuid,uuid), public.renombrar_espacio(uuid,text), public.salir_espacio(uuid), public.unirse_espacio(text,text) from anon, public;
grant execute on function public.cerrar_espacio(uuid), public.crear_espacio(text,text), public.es_miembro(uuid), public.invitar_espacio(uuid), public.quitar_miembro(uuid,uuid), public.renombrar_espacio(uuid,text), public.salir_espacio(uuid), public.unirse_espacio(text,text) to authenticated, service_role;
revoke truncate, trigger, references on public.espacios, public.espacio_miembros, public.espacio_docs, public.espacio_invites from anon, authenticated;
