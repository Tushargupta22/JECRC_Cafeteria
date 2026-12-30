import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStudent } from '../context/StudentContext';
import { LeaderboardUser } from '../data/mockData';
import { leaderboardApi, subscriptionApi, loyaltyApi, dealsApi, SubscriptionPlan, LoyaltyTransaction, Reward } from '../services/api';

export const DEFAULT_DINING_CLUB_PLANS: SubscriptionPlan[] = [
  {
    id: 'weekly-dining-club',
    plan: 'weekly-dining-club',
    planType: 'weekly',
    name: 'Weekly Dining Club',
    price: 99,
    durationDays: 7,
    minOrder: 31,
    discountType: 'flat',
    discountAmount: 10,
    maxDiscount: 10,
    dailyLimit: 1,
    maxDiscountedOrders: 7,
    description: 'Flat ₹10 OFF on eligible orders (₹31+) • 1 order/day',
    features: [
      '7 Days',
      '₹10 OFF on eligible orders',
      '₹31+ minimum order',
      '1 discounted order per day'
    ]
  },
  {
    id: 'monthly-dining-club',
    plan: 'monthly-dining-club',
    planType: 'monthly',
    name: 'Monthly Dining Club',
    price: 199,
    durationDays: 30,
    minOrder: 41,
    discountType: 'percentage',
    discountPercentage: 15,
    maxDiscount: 20,
    dailyLimit: 1,
    maxDiscountedOrders: 8,
    joiningBonusLoyalty: 10,
    description: '15% OFF up to ₹20 • ₹41+ min order • Bonus milestone coupons',
    features: [
      '30 Days',
      '15% OFF up to ₹20',
      '₹41+ minimum order',
      '1 discounted order per day',
      'Bonus milestone coupons',
      'Extra loyalty points'
    ]
  },
  {
    id: '3-month-dining-club',
    plan: '3-month-dining-club',
    planType: '3-month',
    name: '3-Month Dining Club',
    price: 499,
    durationDays: 90,
    minOrder: 41,
    discountType: 'percentage',
    discountPercentage: 15,
    maxDiscount: 20,
    dailyLimit: 1,
    maxDiscountedOrders: 20,
    joiningBonusLoyalty: 10,
    description: '15% OFF up to ₹20 • ₹41+ min order • Milestone bonus coupons',
    features: [
      '90 Days',
      '15% OFF up to ₹20',
      '₹41+ minimum order',
      '1 discounted order per day',
      'Milestone bonus coupons',
      'Extra loyalty points'
    ]
  }
];

export const RewardsPlus: React.FC = () => {
  const { student, user, redeemReward, redeemedVouchers, refreshUser, isAuthenticated, openAuthModal, openEditProfileModal } = useStudent();
  const [leaderboardUsers, setLeaderboardUsers] = useState<LeaderboardUser[]>([]);  // Empty by default, no fake data
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_DINING_CLUB_PLANS);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [dbRewards, setDbRewards] = useState<Reward[]>([]);

  // Fetch real data from backend
  useEffect(() => {
    const fetchData = () => {
      // 1. Leaderboard - FIXED: Only show real users from database
      leaderboardApi.getLeaderboard('daily').then(res => {
        if (res && res.leaderboard) {
          const mapped: LeaderboardUser[] = res.leaderboard.map(u => ({
            rank: u.rank,
            name: u.name,
            shortName: u.shortName || u.name.split(' ')[0],
            department: u.department || 'B.Tech CS',
            spend: u.spend,
            points: u.points,
            ordersCount: u.ordersCount,
            avatar: u.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200',
            isCurrentUser: u.isCurrentUser || (user ? (u.userId === user._id || u.name === user.name) : false)
          }));
          setLeaderboardUsers(mapped);
        } else {
          // If no users, show empty array (not mock data)
          setLeaderboardUsers([]);
        }
      }).catch(() => {
        // On error, show empty array (not mock data)
        setLeaderboardUsers([]);
      });

      // 2. Subscription plans
      subscriptionApi.getPlans().then(res => {
        if (res && res.plans && res.plans.length > 0) {
          setPlans(res.plans);
        } else {
          setPlans(DEFAULT_DINING_CLUB_PLANS);
        }
      }).catch(() => {
        setPlans(DEFAULT_DINING_CLUB_PLANS);
      });

      // 3. Loyalty Transactions
      if (isAuthenticated) {
        loyaltyApi.getTransactions().then(res => {
          if (res && res.transactions) {
            setTransactions(res.transactions);
          }
        }).catch(() => {});
      }

      // 4. Rewards & Available Perks from MongoDB
      dealsApi.getActiveRewards().then(res => {
        if (res && res.rewards) {
          setDbRewards(res.rewards);
        }
      }).catch(() => {});
    };

    // Initial fetch
    fetchData();

    // Auto-refresh leaderboard every 15 seconds
    const refreshInterval = setInterval(() => {
      leaderboardApi.getLeaderboard('daily').then(res => {
        if (res && res.leaderboard) {
          const mapped: LeaderboardUser[] = res.leaderboard.map(u => ({
            rank: u.rank,
            name: u.name,
            shortName: u.shortName || u.name.split(' ')[0],
            department: u.department || 'B.Tech CS',
            spend: u.spend,
            points: u.points,
            ordersCount: u.ordersCount,
            avatar: u.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200',
            isCurrentUser: u.isCurrentUser || (user ? (u.userId === user._id || u.name === user.name) : false)
          }));
          setLeaderboardUsers(mapped);
        } else {
          setLeaderboardUsers([]);
        }
      }).catch(() => {
        setLeaderboardUsers([]);
      });
    }, 15000);

    return () => clearInterval(refreshInterval);
  }, [user, isAuthenticated]);

  const handleRedeem = (cost: number, title: string) => {
    redeemReward(cost, title);
  };

  const handleSubscribe = async (planKey: string) => {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setSubscribing(planKey);
    try {
      // Find the plan details to get the correct discount percentage
      const selectedPlan = plans.find(p => 
        p.name === planKey || 
        p.id === planKey || 
        p.plan === planKey ||
        (p.name || '').toLowerCase().includes(planKey.toLowerCase()) ||
        (p.id || '').toLowerCase().includes(planKey.toLowerCase())
      );
      
      await subscriptionApi.subscribe(planKey);
      await refreshUser();
      
      const isWeekly = selectedPlan?.planType === 'weekly' || selectedPlan?.name?.toLowerCase().includes('weekly');
      const discountMsg = isWeekly ? 'Flat ₹10 OFF' : '15% discount (up to ₹20)';
      alert(`🎉 Congratulations! Your ${selectedPlan?.name || 'Dining Club'} membership is now active. ${discountMsg} will automatically apply on eligible orders at checkout!`);
    } catch (err: any) {
      alert(err.message || 'Subscription failed');
    } finally {
      setSubscribing(null);
    }
  };

  // FIXED: Properly construct podium with users in correct positions
  // Podium visual layout: [2nd, 1st, 3rd] but only show users that actually exist
  const rank1User = leaderboardUsers.find(u => u.rank === 1);
  const rank2User = leaderboardUsers.find(u => u.rank === 2);
  const rank3User = leaderboardUsers.find(u => u.rank === 3);

  const hasEnoughUsers = Boolean(rank1User || rank2User || rank3User);

  return (
    <div className="bg-surface w-full min-h-screen">
      <div className="space-y-space-xl sm:space-y-space-2xl mx-auto px-gutter-mobile sm:px-gutter-desktop py-6 sm:py-space-xl w-full max-w-container-max">
        {/* Header Hero Banner */}
        <div className="flex md:flex-row flex-col justify-between items-start md:items-center gap-space-md bg-gradient-to-r from-tertiary/15 via-primary-container/10 to-secondary-container/15 p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl">
          <div>
            <div className="flex flex-wrap items-center gap-space-xs mb-1">
              <span className={`px-space-xs py-0.5 rounded-full font-label-sm text-xs sm:text-label-sm font-bold ${
                student.isPlusMember
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container text-on-surface'
              }`}>
                {student.isPlusMember ? (user?.subscription?.plan ? `⭐ ${user.subscription.plan} Active` : '⭐ Dining Club Active') : 'Standard Plan'}
              </span>
              <span className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant">
                {student.isPlusMember ? (student.plusExpiry ? `Membership Valid till ${student.plusExpiry}` : 'Active Member') : 'Upgrade for Dining Club benefits'}
              </span>
            </div>
            <h1 className="font-headline-lg font-bold text-2xl sm:text-headline-lg text-on-surface">
              Campus Wallet &amp; Rewards
            </h1>
            <p className="max-w-xl font-body-md text-sm sm:text-body-md text-on-surface-variant mt-1">
              Earn 1 loyalty coin per ₹10 spent, climb daily food leaderboards, and enjoy exclusive Dining Club discounts across all university dining counters.
            </p>
          </div>
          {isAuthenticated ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-space-md w-full sm:w-auto">
              <div className="flex items-center gap-space-sm bg-surface-container-lowest shadow-sm px-3 sm:px-space-md py-2 sm:py-space-sm border border-surface-container/60 rounded-2xl">
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover border border-surface-container shadow-sm flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-title-md font-bold text-sm sm:text-title-md text-on-surface truncate">{student.name}</div>
                  <div className="font-body-sm text-xs text-on-surface-variant truncate">
                    {student.department} • {student.year}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="ml-1 sm:ml-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-xs sm:text-label-sm font-semibold border border-surface-container flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                  title="Edit Profile"
                >
                  <span className="material-symbols-outlined text-sm">edit</span>
                  <span>Edit</span>
                </button>
              </div>

              <div className="flex items-center gap-3 sm:gap-space-md bg-surface-container-lowest shadow-sm px-4 sm:px-space-lg py-2.5 sm:py-space-md border border-surface-container/60 rounded-2xl">
                <span className="text-2xl sm:text-3xl">🪙</span>
                <div>
                  <span className="font-label-sm font-bold text-xs sm:text-label-sm text-on-surface-variant uppercase">Available Coins</span>
                  <div className="mt-0.5 font-headline-lg font-black text-2xl sm:text-headline-lg text-primary leading-none">
                    {student.points} <span className="font-label-md font-bold text-xs sm:text-label-md text-on-surface-variant">PTS</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('login', 'student')}
              className="flex items-center justify-center gap-2 bg-primary-container shadow-md hover:shadow-lg px-space-lg py-2.5 sm:py-space-md rounded-2xl font-label-md font-bold text-label-md text-on-primary transition-all cursor-pointer w-full sm:w-auto"
            >
              <span className="text-xl material-symbols-outlined">login</span>
              <span>Sign In for Rewards</span>
            </button>
          )}
        </div>

        {/* 12-Column Layout */}
        <div className="items-start gap-space-lg grid grid-cols-1 lg:grid-cols-12">
          {/* Left 5 Columns: Wallet, Voucher, and Badges */}
          <div className="flex flex-col gap-space-lg lg:col-span-5">
            {/* Campus Wallet Card */}
            <div className="relative flex flex-col gap-space-md bg-surface-container-lowest shadow-md p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-space-xs">
                    <span className="font-headline-sm font-bold text-headline-sm text-on-surface">Campus Wallet</span>
                    {student.isPlusMember && (
                      <span className="bg-secondary-container px-space-xs py-0.5 rounded-full font-label-sm font-bold text-label-sm text-on-secondary-container">
                        ⭐ Dining Club Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                    ₹10 spent = 1 loyalty coin awarded on completed orders
                  </p>
                </div>
                <div className="flex items-center gap-space-2xs bg-surface-container px-space-sm py-space-xs rounded-full">
                  <span className="text-xl">🪙</span>
                  <span className="font-headline-md font-black text-headline-md text-primary">
                    {student.points}
                  </span>
                  <span className="font-label-sm font-bold text-label-sm text-on-surface-variant">PTS</span>
                </div>
              </div>

              {/* Milestone Progress */}
              <div className="space-y-space-xs bg-surface-container-low p-3 sm:p-space-md rounded-2xl">
                <div className="flex justify-between items-baseline">
                  <span className="font-label-md font-semibold text-label-md text-on-surface">
                    Voucher Milestone Progress
                  </span>
                  <span className="font-label-sm font-bold text-label-sm text-primary">
                    {student.points} / 500 points
                  </span>
                </div>
                <div className="relative bg-surface-container-highest rounded-full w-full h-3 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-primary-container to-primary rounded-full h-full transition-all duration-700 ease-out"
                    style={{ width: `${Math.min(100, (student.points / 500) * 100)}%` }}
                  ></div>
                </div>
                <div className="flex justify-between items-center pt-1 font-body-sm text-body-sm text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <span className="text-primary text-sm material-symbols-outlined">flag</span>
                    {student.points >= 500
                      ? 'Goal reached! Claim your voucher below.'
                      : `Only ${Math.max(0, 500 - student.points)} points away from ₹50 Instant Voucher`}
                  </span>
                  <span className="font-bold text-on-surface">
                    {Math.round(Math.min(100, (student.points / 500) * 100))}%
                  </span>
                </div>
              </div>

              {/* Streak Card */}
              <div className="flex items-center gap-space-sm bg-gradient-to-r from-primary-container/10 via-surface-container to-secondary-container/10 p-3 sm:p-space-md rounded-2xl">
                <div className="flex justify-center items-center bg-primary-container shadow-sm rounded-full w-10 h-10 text-on-primary shrink-0">
                  <span className="text-lg material-symbols-outlined">local_fire_department</span>
                </div>
                <div>
                  <div className="font-title-md font-bold text-on-surface text-title-md">
                    {student.orderStreakDays}-Day Order Streak! 🔥
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Total university orders: {student.ordersCount} meals completed
                  </p>
                </div>
              </div>
            </div>

            {/* Dining Club Subscription Plans */}
            {plans.length > 0 && (
              <div className="space-y-space-md bg-surface-container-lowest shadow-md p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl">
                <div className="flex justify-between items-center">
                  <div className="font-headline-sm font-bold text-headline-sm text-on-surface">
                    Dining Club Membership
                  </div>
                  <span className="font-label-sm font-bold text-label-sm text-primary">
                    Member-Only Discounts
                  </span>
                </div>
                <div className="space-y-space-sm">
                  {plans.map(plan => {
                    const planKey = plan.name || plan.id || plan.plan || '';
                    const is3Month = plan.planType === '3-month' || plan.name?.toLowerCase().includes('3-month') || plan.name?.toLowerCase().includes('three') || plan.name?.toLowerCase().includes('semester');
                    return (
                      <div
                        key={plan.id || plan.name || plan.plan}
                        className="bg-surface-container-low p-space-md border border-surface-container/60 hover:border-primary/40 rounded-2xl transition-colors space-y-space-xs"
                      >
                        <div className="flex justify-between items-start gap-space-sm">
                          <div>
                            <div className="flex items-center gap-1.5 font-title-md font-bold text-on-surface text-title-md">
                              <span>{plan.name}</span>
                              {is3Month && (
                                <span className="bg-primary-container px-2 py-0.2 rounded-full font-bold text-[10px] text-on-primary">
                                  BEST VALUE
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-headline-sm font-black text-headline-sm text-on-surface">
                              ₹{plan.price}
                            </div>
                          </div>
                          <button
                            onClick={() => handleSubscribe(planKey)}
                            disabled={subscribing === planKey}
                            className="bg-primary-container disabled:opacity-60 hover:shadow-sm px-4 py-1.5 rounded-full font-label-sm font-bold text-label-sm text-on-primary transition-all cursor-pointer shrink-0"
                          >
                            {subscribing === planKey ? 'Activating...' : student.isPlusMember ? 'Renew' : 'Join Plus'}
                          </button>
                        </div>
                        {plan.features && plan.features.length > 0 && (
                          <div className="pt-2 border-t border-surface-container/60">
                            <ul className="space-y-1 text-xs text-on-surface-variant font-medium">
                              {plan.features.map((feat, idx) => (
                                <li key={idx} className="flex items-center gap-1.5">
                                  <span className="text-primary text-xs material-symbols-outlined">check</span>
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Redeem Rewards Catalog */}
            <div className="space-y-space-md bg-surface-container-lowest shadow-md p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl">
              <div className="flex justify-between items-center">
                <div className="font-headline-sm font-bold text-headline-sm text-on-surface">Redeem Rewards</div>
                <span className="font-label-sm font-semibold text-label-sm text-on-surface-variant uppercase tracking-wider">
                  Available Perks
                </span>
              </div>

              <div className="space-y-space-sm">
                {/* Dynamic DB Rewards filtered by subscriber status */}
                {(() => {
                  const isSubscriber = Boolean(user?.subscription?.isActive);
                  const eligibleRewards = dbRewards.filter(r => {
                    if (!r.isActive) return false;
                    if (r.availableFor === 'both') return true;
                    if (r.availableFor === 'subscriber') return isSubscriber;
                    if (r.availableFor === 'normal') return !isSubscriber;
                    return true;
                  });

                  if (eligibleRewards.length === 0) {
                    return (
                      <>
                        {/* Fallback Perk 1 */}
                        <div className="flex justify-between items-center gap-space-sm bg-surface-container-low hover:bg-surface-container p-space-md rounded-2xl transition-all">
                          <div className="flex items-center gap-space-sm">
                            <div className="flex justify-center items-center bg-primary-container/15 rounded-xl w-12 h-12 text-primary shrink-0">
                              <span className="text-2xl material-symbols-outlined">confirmation_number</span>
                            </div>
                            <div>
                              <div className="font-title-md font-bold text-on-surface text-title-md">₹50 OFF Coupon (JECRC50)</div>
                              <div className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
                                <span>Valid on orders &gt; ₹100</span>
                                <span>•</span>
                                <span className="font-bold text-primary">500 pts</span>
                              </div>
                            </div>
                          </div>
                          {redeemedVouchers.includes('₹50 OFF Coupon') ? (
                            <span className="bg-secondary px-space-md py-space-xs rounded-full font-label-md font-bold text-label-md text-on-secondary">
                              Claimed!
                            </span>
                          ) : (
                            <button
                              onClick={() => handleRedeem(500, '₹50 OFF Coupon')}
                              className="bg-primary-container hover:opacity-90 shadow-sm px-space-md py-space-xs rounded-full font-label-md font-bold text-label-md text-on-primary active:scale-95 transition-transform cursor-pointer shrink-0"
                            >
                              Redeem
                            </button>
                          )}
                        </div>

                        {/* Fallback Perk 2 */}
                        <div className="flex justify-between items-center gap-space-sm bg-surface-container-low/60 opacity-85 p-space-md rounded-2xl">
                          <div className="flex items-center gap-space-sm">
                            <div className="flex justify-center items-center bg-surface-container-highest rounded-xl w-12 h-12 text-on-surface-variant shrink-0">
                              <span className="text-2xl material-symbols-outlined">local_cafe</span>
                            </div>
                            <div>
                              <div className="font-title-md font-bold text-on-surface text-title-md">Free Artisan Cold Coffee</div>
                              <div className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
                                <span>Hazelnut / Mocha</span>
                                <span>•</span>
                                <span className="font-bold">1,000 pts</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 bg-surface-container-highest px-space-sm py-1 rounded-full font-label-sm font-semibold text-label-sm text-on-surface-variant shrink-0">
                            <span className="text-xs material-symbols-outlined">lock</span>
                            Need {Math.max(0, 1000 - student.points)} pts
                          </div>
                        </div>
                      </>
                    );
                  }

                  return eligibleRewards.map(reward => {
                    const iconName = reward.rewardType === 'voucher' ? 'confirmation_number' : reward.rewardType === 'free_item' ? 'local_cafe' : reward.rewardType === 'combo' ? 'fastfood' : 'stars';
                    const hasEnoughPoints = student.points >= (reward.pointsCost || 0);
                    const isClaimed = redeemedVouchers.includes(reward.title);

                    return (
                      <div key={reward._id} className="flex justify-between items-center gap-space-sm bg-surface-container-low hover:bg-surface-container p-space-md rounded-2xl transition-all">
                        <div className="flex items-center gap-space-sm">
                          <div className="flex justify-center items-center bg-primary-container/15 rounded-xl w-12 h-12 text-primary shrink-0">
                            <span className="text-2xl material-symbols-outlined">{iconName}</span>
                          </div>
                          <div>
                            <div className="font-title-md font-bold text-on-surface text-title-md">{reward.title}</div>
                            <div className="text-xs text-primary font-medium">{reward.offerText}</div>
                            <div className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                              <span>{reward.eligibility || 'All students'}</span>
                              <span>•</span>
                              <span className="font-bold text-primary">{reward.pointsCost > 0 ? `${reward.pointsCost} pts` : 'Free Perk'}</span>
                            </div>
                          </div>
                        </div>

                        {isClaimed ? (
                          <span className="bg-secondary px-space-md py-space-xs rounded-full font-label-md font-bold text-label-md text-on-secondary">
                            Claimed!
                          </span>
                        ) : hasEnoughPoints ? (
                          <button
                            onClick={() => handleRedeem(reward.pointsCost || 0, reward.title)}
                            className="bg-primary-container hover:opacity-90 shadow-sm px-space-md py-space-xs rounded-full font-label-md font-bold text-label-md text-on-primary active:scale-95 transition-transform cursor-pointer shrink-0"
                          >
                            Redeem
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 bg-surface-container-highest px-space-sm py-1 rounded-full font-label-sm font-semibold text-label-sm text-on-surface-variant shrink-0">
                            <span className="text-xs material-symbols-outlined">lock</span>
                            Need {Math.max(0, (reward.pointsCost || 0) - student.points)} pts
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Campus Badges Unlocked */}
            <div className="space-y-space-md bg-surface-container-lowest shadow-md p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl">
              <div className="font-title-lg font-bold text-on-surface text-title-lg">Campus Badges Unlocked</div>
              <div className="gap-space-xs grid grid-cols-3 text-center">
                <div className="flex flex-col items-center gap-1 bg-surface-container-low shadow-sm p-space-sm rounded-2xl">
                  <div className="flex justify-center items-center bg-surface-container-highest rounded-full w-10 h-10 text-xl">
                    ☕
                  </div>
                  <span className="font-label-sm font-bold text-label-sm text-on-surface line-clamp-1">Coffee Aficionado</span>
                  <span className="font-body-sm text-[10px] text-body-sm text-on-surface-variant">Cold Brew Regular</span>
                </div>

                <div className="flex flex-col items-center gap-1 bg-surface-container-low shadow-sm p-space-sm rounded-2xl">
                  <div className="flex justify-center items-center bg-surface-container-highest rounded-full w-10 h-10 text-xl">
                    🏆
                  </div>
                  <span className="font-label-sm font-bold text-label-sm text-on-surface line-clamp-1">
                    {student.dailyRank > 0 ? `Campus Rank #${student.dailyRank}` : 'Unranked'}
                  </span>
                  <span className="font-body-sm text-[10px] text-body-sm text-on-surface-variant">
                    {student.dailyRank === 1 ? 'Active Leader' : student.dailyRank > 0 ? 'Top Contender' : 'Order to Rank'}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1 bg-surface-container-low shadow-sm p-space-sm rounded-2xl">
                  <div className="flex justify-center items-center bg-surface-container-highest rounded-full w-10 h-10 text-xl">
                    ⭐
                  </div>
                  <span className="font-label-sm font-bold text-label-sm text-on-surface line-clamp-1">Plus Member</span>
                  <span className="font-body-sm text-[10px] text-body-sm text-on-surface-variant">Dining Club Member</span>
                </div>
              </div>
            </div>

            {/* Points Activity Ledger */}
            {transactions.length > 0 && (
              <div className="space-y-space-sm bg-surface-container-lowest shadow-md p-4 sm:p-space-lg border border-surface-container/60 rounded-3xl">
                <div className="flex justify-between items-center font-title-lg font-bold text-on-surface text-title-lg">
                  <span>Recent Points Ledger</span>
                  <span className="font-bold text-primary text-xs">{transactions.length} events</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {transactions.slice(0, 5).map(t => (
                    <div key={t._id} className="flex justify-between items-center bg-surface-container-low p-2 rounded-xl text-xs">
                      <div>
                        <div className="font-bold text-on-surface">{t.reason}</div>
                        <div className="text-[10px] text-on-surface-variant">{new Date(t.createdAt).toLocaleDateString()}</div>
                      </div>
                      <span className={`font-bold ${t.type === 'earned' ? 'text-primary' : 'text-error'}`}>
                        {t.type === 'earned' ? '+' : '-'}{t.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 7 Columns: Today's Top Spenders Podium & Full Standings */}
          <div className="flex flex-col gap-space-lg lg:col-span-7 lg:sticky lg:top-32 lg:self-start lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto">
            <div className="relative shrink-0 bg-surface-container-lowest shadow-md p-4 sm:p-space-lg md:p-space-xl border border-surface-container/60 rounded-3xl overflow-hidden">
              <div className="flex sm:flex-row flex-col justify-between sm:items-center gap-space-xs mb-space-lg">
                <div>
                  <div className="flex items-center gap-space-xs">
                    <span className="text-2xl">🏆</span>
                    <h2 className="font-headline-md font-bold text-headline-md text-on-surface">
                      Today's Top Spenders
                    </h2>
                  </div>
                  <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                    Calculated live from MongoDB order completions
                  </p>
                </div>
                <div className="flex items-center self-start sm:self-auto gap-space-xs bg-surface-container-low px-space-sm py-1 rounded-full">
                  <span className="inline-block bg-secondary rounded-full w-2 h-2"></span>
                  <span className="font-label-sm font-semibold text-label-sm text-on-surface-variant">
                    Live Standings
                  </span>
                </div>
              </div>

              {/* Top 3 Podium Cards - Only show if we have enough users */}
              {hasEnoughUsers ? (
              <div className="items-end gap-1.5 sm:gap-space-sm grid grid-cols-3 mb-space-xl pt-space-md">
                {/* 🥈 #2 Silver */}
                {rank2User && (
                <div className="relative flex flex-col items-center bg-surface-container-low p-1.5 sm:p-space-md rounded-2xl text-center">
                  <div className="flex justify-center items-center bg-surface-container-highest shadow-sm mb-1 sm:mb-space-2xs rounded-full w-6 h-6 sm:w-8 sm:h-8 font-bold text-on-surface text-xs sm:text-sm">
                    🥈
                  </div>
                  <img
                    src={rank2User.avatar}
                    alt={rank2User.name}
                    className="shadow-md mb-1 sm:mb-space-2xs rounded-full w-9 sm:w-14 h-9 sm:h-14 object-cover"
                  />
                  <span className="max-w-full font-title-md font-bold text-on-surface text-xs sm:text-title-md truncate">
                    {rank2User.shortName}
                  </span>
                  <span className="font-body-sm text-on-surface-variant text-[10px] sm:text-xs truncate max-w-full">{rank2User.department}</span>
                  <span className="mt-0.5 sm:mt-space-xs font-headline-sm font-black text-xs sm:text-headline-sm text-on-surface">
                    ₹{rank2User.spend}
                  </span>
                  <span className="mt-0.5 sm:mt-1 font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant">Rank #2</span>
                </div>
                )}

                {/* 👑 🥇 #1 Gold Champion */}
                {rank1User && (
                <div className={`relative flex flex-col items-center bg-gradient-to-b from-primary-container/20 to-surface-container-low shadow-lg -mt-3 sm:-mt-4 p-2 sm:p-space-md border-2 border-primary-container rounded-2xl text-center ${
                  !rank2User ? 'col-start-2' : ''
                }`}>
                  <div className="-top-2.5 sm:-top-3 absolute bg-primary-container shadow-md px-1.5 sm:px-space-xs py-0.5 rounded-full font-label-sm font-black text-[9px] sm:text-label-sm text-on-primary uppercase tracking-wide">
                    👑 Leading
                  </div>
                  <div className="flex justify-center items-center bg-primary-container shadow-sm mb-1 sm:mb-space-2xs rounded-full w-7 h-7 sm:w-9 sm:h-9 font-bold text-on-primary text-xs sm:text-base">
                    🥇
                  </div>
                  <img
                    src={rank1User.avatar}
                    alt={rank1User.name}
                    className="shadow-lg shadow-primary-container/30 mb-1 sm:mb-space-2xs rounded-full w-11 sm:w-16 h-11 sm:h-16 object-cover"
                  />
                  <div className="flex items-center gap-0.5 sm:gap-1 max-w-full">
                    <span className="max-w-full font-title-md font-black text-on-surface text-xs sm:text-title-md truncate">
                      {rank1User.name}
                    </span>
                    <span className="text-[10px] sm:text-xs shrink-0">✨</span>
                  </div>
                  <span className="bg-secondary-container mt-0.5 sm:mt-1 px-1 sm:px-space-xs py-0.5 rounded-full font-label-sm font-semibold text-[9px] sm:text-label-sm text-on-secondary-container truncate max-w-full">
                    {rank1User.isCurrentUser ? 'You • Champion' : 'Campus Leader'}
                  </span>
                  <span className="mt-0.5 sm:mt-space-xs font-headline-md font-black text-sm sm:text-headline-md text-primary">
                    ₹{rank1User.spend}
                  </span>
                  <span className="font-body-sm text-on-surface-variant text-[10px] sm:text-xs hidden sm:block">
                    {rank1User.ordersCount} orders this term
                  </span>
                </div>
                )}

                {/* 🥉 #3 Bronze */}
                {rank3User && (
                <div className="relative flex flex-col items-center bg-surface-container-low p-1.5 sm:p-space-md rounded-2xl text-center">
                  <div className="flex justify-center items-center bg-surface-container-highest shadow-sm mb-1 sm:mb-space-2xs rounded-full w-6 h-6 sm:w-8 sm:h-8 font-bold text-on-surface text-xs sm:text-sm">
                    🥉
                  </div>
                  <img
                    src={rank3User.avatar}
                    alt={rank3User.name}
                    className="shadow-md mb-1 sm:mb-space-2xs rounded-full w-9 sm:w-14 h-9 sm:h-14 object-cover"
                  />
                  <span className="max-w-full font-title-md font-bold text-on-surface text-xs sm:text-title-md truncate">
                    {rank3User.shortName}
                  </span>
                  <span className="font-body-sm text-on-surface-variant text-[10px] sm:text-xs truncate max-w-full">{rank3User.department}</span>
                  <span className="mt-0.5 sm:mt-space-xs font-headline-sm font-black text-xs sm:text-headline-sm text-on-surface">
                    ₹{rank3User.spend}
                  </span>
                  <span className="mt-0.5 sm:mt-1 font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant">Rank #3</span>
                </div>
                )}
              </div>
              ) : (
                <div className="flex flex-col justify-center items-center gap-space-md bg-surface-container-low mb-space-xl p-space-xl rounded-2xl text-center">
                  <div className="text-5xl">🏆</div>
                  <div>
                    <h3 className="font-headline-sm font-bold text-headline-sm text-on-surface">
                      Leaderboard Coming Soon
                    </h3>
                    <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                      Place orders to climb the rankings and earn rewards
                    </p>
                  </div>
                </div>
              )}

              {/* Full Standings List */}
              {leaderboardUsers.length > 0 && (
              <div className="space-y-space-xs">
                <div className="px-space-md py-space-2xs font-label-sm font-semibold text-label-sm text-on-surface-variant uppercase tracking-wider">
                  Full Campus Standings
                </div>
                {leaderboardUsers.map(userItem => (
                  <div
                    key={userItem.rank}
                    className={`p-space-md rounded-2xl flex items-center justify-between shadow-sm transition-colors ${
                      userItem.isCurrentUser
                        ? 'bg-gradient-to-r from-primary-container/15 via-surface-container-low to-surface-container-lowest border border-primary-container/30'
                        : 'bg-surface-container-low hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center gap-space-md">
                      <div className={`font-headline-sm text-headline-sm font-black w-6 text-center ${
                        userItem.rank === 1 ? 'text-primary' : 'text-on-surface-variant'
                      }`}>
                        {userItem.rank}
                      </div>
                      {userItem.avatar ? (
                        <img
                          src={userItem.avatar}
                          alt={userItem.name}
                          className="shadow-sm rounded-full w-10 h-10 object-cover"
                        />
                      ) : (
                        <div className="flex justify-center items-center bg-surface-container-highest rounded-full w-10 h-10 font-bold text-on-surface text-sm">
                          {userItem.initials || 'CB'}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-space-2xs">
                          <span className="font-title-md font-bold text-on-surface text-title-md">
                            {userItem.name}
                          </span>
                          {userItem.isCurrentUser && (
                            <span className="bg-primary-container px-space-xs py-0.2 rounded-full font-label-sm font-bold text-label-sm text-on-primary">
                              YOU
                            </span>
                          )}
                        </div>
                        <span className="font-body-sm text-body-sm text-on-surface-variant">
                          {userItem.department} • {userItem.ordersCount} orders
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-headline-sm text-headline-sm font-black ${
                        userItem.rank === 1 ? 'text-primary' : 'text-on-surface font-bold'
                      }`}>
                        ₹{userItem.spend}
                      </div>
                      <span className="font-label-sm font-bold text-label-sm text-secondary">
                        +{userItem.points} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              )}

              {/* Reset Callout Banner */}
              <div className="flex justify-between items-center bg-surface-container mt-space-lg p-space-md rounded-2xl">
                <div className="flex items-center gap-space-xs">
                  <span className="text-primary text-xl material-symbols-outlined">info</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Leaderboard points credited live at midnight to student campus cards.
                  </span>
                </div>
                <Link to="/live-leaderboard" className="font-label-md font-bold text-label-md text-primary hover:underline">
                  View Full Standings →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
