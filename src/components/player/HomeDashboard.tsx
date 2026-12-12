import { useMemo, useState } from 'react';
import { Calendar, ChevronRight, Crosshair, MapPin, Shield, Trophy, Users } from 'lucide-react';
import {
  ASSETS,
  BannerItem,
  EntryType,
  formatCurrency,
  GameType,
  getBannerImage,
  ScheduleType,
  Tournament,
  TournamentEntry,
  TournamentMode,
  TournamentStatus,
} from '../../types/gamex';

interface HomeDashboardProps {
  tournaments: Tournament[];
  banners: BannerItem[];
  myEntriesByTournamentId: Record<string, TournamentEntry>;
  announcement: string;
  loading: boolean;
  isAdmin: boolean;
  onSelectTournament: (t: Tournament) => void;
  onSeedData?: () => void;
}

export function HomeDashboard({
  tournaments,
  banners,
  myEntriesByTournamentId,
  announcement,
  loading,
  isAdmin,
  onSelectTournament,
  onSeedData,
}: HomeDashboardProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TournamentStatus>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TournamentMode>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | GameType>('all');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | ScheduleType>('all');
  const [entryFilter, setEntryFilter] = useState<'all' | EntryType>('all');
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);

  const activeBanners = useMemo(() => {
    const visible = banners.filter((b) => b.active);
    if (visible.length > 0) return visible;
    return [
      {
        id: 'default_1',
        title: 'GAME X BATTLE Championship',
        subtitle: 'Compete in Solo, Duo, Squad & Clash Squad Free Fire rooms with instant payouts.',
        imageKey: 'weekly_championship' as const,
        ctaText: 'Browse Tournaments',
        targetMode: 'all',
        active: true,
        sortOrder: 1,
      },
    ];
  }, [banners]);

  const currentBanner = activeBanners[activeBannerIdx % activeBanners.length];

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (modeFilter !== 'all' && t.mode !== modeFilter) return false;
      if (formatFilter !== 'all' && t.gameType !== formatFilter) return false;
      if (scheduleFilter !== 'all' && t.scheduleType !== scheduleFilter) return false;
      if (entryFilter !== 'all' && t.entryType !== entryFilter) return false;
      return true;
    });
  }, [tournaments, statusFilter, modeFilter, formatFilter, scheduleFilter, entryFilter]);

  return (
    <div className="space-y-8">
      {/* Announcement strip if configured */}
      {announcement && (
        <div className="bg-[#131720] border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm text-slate-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-4 h-4 text-orange-400 shrink-0" />
            <span className="truncate">{announcement}</span>
          </div>
        </div>
      )}

      {/* Hero Featured Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-white/10 min-h-[260px] sm:min-h-[320px] flex items-end">
        <img
          src={getBannerImage(currentBanner.imageKey)}
          alt={currentBanner.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/65 to-transparent" />
        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-medium text-orange-400">
              Featured Arena Event
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-none text-balance">
              {currentBanner.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-lg">
              {currentBanner.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {activeBanners.length > 1 && (
              <div className="flex items-center gap-1.5">
                {activeBanners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Show banner ${idx + 1}`}
                    onClick={() => setActiveBannerIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeBannerIdx % activeBanners.length
                        ? 'w-6 bg-orange-500'
                        : 'w-2 bg-white/30 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (currentBanner.targetMode === 'Clash Squad') {
                  setFormatFilter('Clash Squad');
                } else if (currentBanner.targetMode === 'Squad') {
                  setModeFilter('Squad');
                } else {
                  setModeFilter('all');
                  setFormatFilter('all');
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {currentBanner.ctaText}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Tournament Filters */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Active & Upcoming Tournaments
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Select mode, format, schedule, or entry type to join a Free Fire room.
            </p>
          </div>

          {/* Primary Status Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl self-start">
            {(['all', 'upcoming', 'live', 'completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl">
            {(['all', 'Solo', 'Duo', 'Squad'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  modeFilter === m ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'all' ? 'All Modes' : m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl">
            {(['all', 'Battle Royale', 'Clash Squad', 'Custom Room'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormatFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  formatFilter === f ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f === 'all' ? 'All Formats' : f}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl">
            {(['all', 'Daily', 'Weekly', 'Special'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScheduleFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  scheduleFilter === s ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {s === 'all' ? 'All Schedules' : s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl">
            {(['all', 'Free', 'Paid'] as const).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEntryFilter(e)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  entryFilter === e ? 'bg-white/12 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {e === 'all' ? 'Free & Paid' : `${e} Entry`}
              </button>
            ))}
          </div>
        </div>

        {/* Tournament Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-2xl bg-[#131720] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : filteredTournaments.length === 0 ? (
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-10 text-center space-y-3">
            <img
              src={ASSETS.emblemLogo}
              alt="Empty arena"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover mx-auto opacity-80"
            />
            <h3 className="font-display text-2xl font-bold text-white">
              {tournaments.length === 0 ? 'No Tournaments Published Yet' : 'No Matching Tournaments'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              {tournaments.length === 0
                ? 'Tournaments created in the Admin Panel appear here in real time.'
                : 'Try resetting your filters to see all upcoming, live, and completed Free Fire rooms.'}
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              {tournaments.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setModeFilter('all');
                    setFormatFilter('all');
                    setScheduleFilter('all');
                    setEntryFilter('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              {isAdmin && tournaments.length === 0 && onSeedData && (
                <button
                  type="button"
                  onClick={onSeedData}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Publish Starter Tournaments
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTournaments.map((t) => {
              const joined = Boolean(myEntriesByTournamentId[t.id]);
              const pct = Math.min(100, Math.round((t.joinedSlots / t.maxSlots) * 100));
              const statusColor =
                t.status === 'live'
                  ? 'text-red-400'
                  : t.status === 'upcoming'
                    ? 'text-emerald-400'
                    : 'text-slate-400';

              return (
                <article
                  key={t.id}
                  onClick={() => onSelectTournament(t)}
                  className="bg-[#131720] border border-white/10 hover:border-orange-500/40 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors cursor-pointer group"
                >
                  <div>
                    <div className="relative h-36 overflow-hidden">
                      <img
                        src={getBannerImage(t.bannerKey)}
                        alt={t.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#131720] via-[#131720]/30 to-transparent" />
                      <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-xs">
                        <span className={`font-semibold uppercase ${statusColor}`}>
                          {t.status}
                        </span>
                        <span className="text-slate-200 font-medium">
                          {t.scheduleType} · {t.entryType === 'Free' ? 'Free Entry' : formatCurrency(t.entryFee)}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          <span>{t.mode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.gameType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {t.mapName}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-white leading-snug line-clamp-1">
                          {t.title}
                        </h3>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                        <div>
                          <div className="text-slate-400 flex items-center gap-1">
                            <Trophy className="w-3 h-3 text-amber-400" />
                            Prize
                          </div>
                          <div className="font-mono-num font-bold text-amber-400 mt-0.5">
                            {formatCurrency(t.prizePool)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 flex items-center gap-1">
                            <Crosshair className="w-3 h-3 text-orange-400" />
                            Per Kill
                          </div>
                          <div className="font-mono-num font-semibold text-white mt-0.5">
                            {formatCurrency(t.perKillReward)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            Time
                          </div>
                          <div className="text-slate-200 font-medium mt-0.5 truncate">
                            {t.startTime}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          Slots
                        </span>
                        <span className="font-mono-num text-slate-200">
                          {t.joinedSlots}/{t.maxSlots}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTournament(t);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        joined
                          ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                          : 'bg-orange-600 hover:bg-orange-500 text-white'
                      }`}
                    >
                      {joined ? 'Joined · View Room & Details' : 'View Details & Join'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
