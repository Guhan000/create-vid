-- Give future Auth sign-ups a one-time, non-expiring welcome balance.
-- This intentionally does not backfill existing users or change the zero-balance
-- default used by lazy account creation for older users.
begin;
set local lock_timeout = '5s';

create unique index if not exists credit_transactions_signup_bonus_uidx
  on public.credit_transactions (user_id)
  where source = 'signup_bonus';

create or replace function public.grant_new_user_welcome_credits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  starting_balance integer;
begin
  insert into public.credit_accounts (user_id, balance)
  values (new.id, 200)
  on conflict (user_id) do nothing
  returning balance into starting_balance;

  if starting_balance is not null then
    insert into public.credit_transactions (
      user_id,
      amount,
      balance_after,
      type,
      source,
      description,
      metadata
    )
    values (
      new.id,
      200,
      starting_balance,
      'grant',
      'signup_bonus',
      'New account welcome credits',
      jsonb_build_object('grant_version', 1)
    )
    on conflict (user_id) where source = 'signup_bonus' do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_credit_grant on auth.users;
create trigger on_auth_user_created_credit_grant
  after insert on auth.users
  for each row execute function public.grant_new_user_welcome_credits();

revoke all on function public.grant_new_user_welcome_credits()
  from public, anon, authenticated;

commit;
