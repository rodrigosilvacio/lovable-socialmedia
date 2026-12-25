create or replace function public.grant_owner_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    if new.email_confirmed_at is not null
       and lower(new.email) = 'rodrigosilvapmp@hotmail.com' then
      insert into public.user_roles (user_id, role)
      values (new.id, 'admin')
      on conflict (user_id, role) do nothing;
    end if;
  exception when others then
    -- never block a sign-up because of the role grant
    null;
  end;
  return new;
end;
$$;
revoke execute on function public.grant_owner_admin() from public, anon, authenticated;

create trigger grant_owner_admin_on_user
after insert or update of email_confirmed_at, email on auth.users
for each row execute function public.grant_owner_admin();

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users
where lower(email) = 'rodrigosilvapmp@hotmail.com' and email_confirmed_at is not null
on conflict (user_id, role) do nothing;