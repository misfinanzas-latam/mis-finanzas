-- Auditoría #8: al salir de un espacio compartido (también al borrar la cuenta) tu nombre ya no queda guardado en él.
create or replace function public.salir_espacio(p_espacio uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare u uuid := auth.uid(); dueno boolean; otro uuid;
begin
  if u is null or not public.es_miembro(p_espacio) then raise exception 'forbidden' using errcode = '42501'; end if;
  select (owner = u) into dueno from public.espacios where id = p_espacio;
  update public.espacio_miembros set salio = now(), nombre = '' where espacio_id = p_espacio and user_id = u;
  if dueno then
    select m.user_id into otro from public.espacio_miembros m where m.espacio_id = p_espacio and m.salio is null order by m.created_at limit 1;
    if otro is null then update public.espacios set borrado = now() where id = p_espacio;
    else
      update public.espacios set owner = otro where id = p_espacio;
      update public.espacio_miembros set rol = 'dueno' where espacio_id = p_espacio and user_id = otro;
    end if;
  end if;
end $function$;
