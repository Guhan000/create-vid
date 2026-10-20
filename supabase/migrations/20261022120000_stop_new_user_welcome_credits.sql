-- Hard paywall: new sign-ups no longer receive the 200 welcome credits from
-- 20261012130000_grant_new_user_welcome_credits.sql. Their credit account is
-- created lazily by refresh_credit_account with the column default (0).
--
-- Existing users keep every credit and ledger row they already have; nothing is
-- reversed. The function and the one-grant-per-user index stay in place, so the
-- welcome grant can be restored by recreating only the trigger:
--   create trigger on_auth_user_created_credit_grant after insert on auth.users
--     for each row execute function public.grant_new_user_welcome_credits();
begin;
set local lock_timeout = '5s';

drop trigger if exists on_auth_user_created_credit_grant on auth.users;

commit;
