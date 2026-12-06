-- Pedido agendado para um dia mas entregue num dia anterior: conta no dia em que foi entregue.
-- Ao marcar como entregue antes do dia agendado, deliver_at passa a ser o momento da entrega
-- (as contas usam dia_venda(created_at, deliver_at)).
-- Aplicada via MCP a 06/12/2026 como `entrega_antecipada_conta_no_dia`.
create or replace function public.orders_entrega_antecipada()
returns trigger language plpgsql set search_path to '' as $f$
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered'
     and new.deliver_at is not null
     and (new.deliver_at at time zone 'Europe/Lisbon')::date > (now() at time zone 'Europe/Lisbon')::date then
    new.deliver_at := now();
  end if;
  return new;
end $f$;

drop trigger if exists orders_entrega_antecipada on public.orders;
create trigger orders_entrega_antecipada before update of status on public.orders
  for each row execute function public.orders_entrega_antecipada();

-- Corrigir os pedidos já entregues antes do dia agendado (n.º 50 e 51, de 05/12 para 06/12)
update public.orders o set deliver_at = h.changed_at
  from (select order_id, max(changed_at) changed_at from public.order_status_history
        where status = 'delivered' group by order_id) h
  where h.order_id = o.id and o.status = 'delivered' and not o.is_test and o.deliver_at is not null
    and (o.deliver_at at time zone 'Europe/Lisbon')::date > (h.changed_at at time zone 'Europe/Lisbon')::date;
