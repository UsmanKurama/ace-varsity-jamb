-- =====================================================================
-- PHASE J (OPTIONAL): pay the 2,000 XP referral bonus for referrals that
-- were recorded BEFORE the bonus existed.
--
-- NOT run automatically. The bonus only pays for new referrals, so any
-- referral made earlier has received nothing. Run this once if you want to
-- pay them too. It is safe to re-run: it skips any referral that has
-- already been paid (it checks for an existing "referral" XP row).
-- =====================================================================
do $$
declare r record;
begin
  for r in
    select rf.id, rf.referrer_id, rf.referred_id
    from public.referrals rf
    where not exists (
      select 1 from public.xp_transactions x
      where x.reference_type = 'referral' and x.reference_id = rf.id
    )
  loop
    perform public.award_xp(r.referrer_id, public.referral_bonus_xp(), 'referral_bonus_referrer', 'referral', r.id);
    perform public.award_xp(r.referred_id, public.referral_bonus_xp(), 'referral_bonus_referred', 'referral', r.id);
    perform public.check_and_award_achievements(r.referrer_id);
    perform public.check_and_award_achievements(r.referred_id);
  end loop;
end $$;
