-- This RPC is called exclusively by the Next.js server.
create schema if not exists blindui_private;
revoke all on schema blindui_private from public, anon, authenticated;
create table blindui_private.polls (
  id text primary key,
  payload jsonb not null,
  expires bigint not null
);
create index blindui_expiry on blindui_private.polls(expires);
create table blindui_private.votes (
  poll_id text references blindui_private.polls on delete cascade,
  actor text not null,
  choice smallint not null check(choice in (0,1)),
  primary key (poll_id,actor)
);
alter table blindui_private.polls enable row level security;
alter table blindui_private.votes enable row level security;
create or replace function public.blindui_poll(request jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  poll_key text := request->>'id';
  visitor text := request->>'actor';
  op text := request->>'action';
  payload_value jsonb;
begin
  delete from blindui_private.polls where expires <= extract(epoch from now())*1000;
  if op='create' then
    insert into blindui_private.polls values (poll_key,request->'poll',(request->'poll'->>'expires')::bigint);
  end if;
  if op='delete' then
    delete from blindui_private.polls where id=poll_key and payload->>'owner'=visitor;
    if found then return to_jsonb('deleted'::text); end if;
    return null;
  end if;
  select payload into payload_value from blindui_private.polls where id=poll_key for share;
  if not found then return null; end if;
  if op='vote' then
    insert into blindui_private.votes values (poll_key,visitor,(request->>'choice')::smallint)
      on conflict (poll_id,actor) do nothing;
  end if;
  return (select jsonb_build_object(
    'poll',payload_value,
    'counts',jsonb_build_array(count(*) filter(where choice=0),count(*) filter(where choice=1)),
    'picked',max(choice) filter(where actor=visitor)
  ) from blindui_private.votes where poll_id=poll_key);
end;
$$;
revoke all on function public.blindui_poll(jsonb) from public, anon, authenticated;
grant execute on function public.blindui_poll(jsonb) to service_role;
