-- Editar a morada de um cliente na gestão (Mais → Clientes → ficha → "Editar morada").
-- Pedido do Fabricio (21/12): a Nicole Sequeira escreveu "Travessa José Carvalho" no campo
-- "Nome desta morada" e só "3" na rua; o pedido ficou com "3, Soutosa".
-- A morada do cliente na gestão é a do último pedido (não cancelado, não de teste); é essa que se corrige.
-- Também é a que "Registar pedido" usa para preencher a morada quando se escreve o telemóvel.

create or replace function public.customer_update_address(
  p_phone text, p_street text, p_locality text, p_reference text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_chave text := public.tel_chave(coalesce(p_phone, ''));
  v_street text := nullif(btrim(coalesce(p_street, '')), '');
  v_locality text := nullif(btrim(coalesce(p_locality, '')), '');
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
  o public.orders%rowtype;
begin
  if not public.is_staff() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  if v_chave = '' then raise exception 'Telemóvel em falta.'; end if;
  if v_street is null or v_locality is null then raise exception 'Escreva a rua e a localidade.'; end if;
  if length(v_street) > 200 or length(v_locality) > 120 or length(coalesce(v_reference, '')) > 300 then
    raise exception 'Morada demasiado comprida.';
  end if;

  select * into o from public.orders
   where not is_test and status <> 'cancelled' and public.tel_chave(customer_phone) = v_chave
   order by created_at desc limit 1
   for update;
  if not found then raise exception 'Este cliente ainda não tem pedidos.'; end if;

  update public.orders
     set address_street = v_street, address_locality = v_locality, address_reference = v_reference, updated_at = now()
   where id = o.id;

  return jsonb_build_object('order_id', o.id, 'number', o.number, 'code', o.public_code,
    'old', jsonb_build_object('street', o.address_street, 'locality', o.address_locality, 'reference', o.address_reference),
    'street', v_street, 'locality', v_locality, 'reference', v_reference);
end;
$function$;

revoke all on function public.customer_update_address(text, text, text, text) from public, anon;
grant execute on function public.customer_update_address(text, text, text, text) to authenticated;
