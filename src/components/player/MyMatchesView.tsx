import { useMemo, useState } from 'react';
import { Calendar, KeyRound, ShieldAlert, Trophy } from 'lucide-react';
import { formatCurrency, Tournament, TournamentEntry } from '../../types/gamex';

interface MyMatchesViewProps {
  entries: TournamentEntry[];
  tournamentsById: Record<string, Tournament>;
  onSelectTournament: (t: Tournament) => void;
  onReportDispute: (tournamentId: string) => void;
  onBrowseTournaments: () => void;
}

export function MyMatchesView({
  entries,
  tournamentsById,
  onSelectTournament,
  onReportDispute,
  onBrowseTournaments,
}: MyMatchesViewProps) {
  const [tab, setTab] = useState<'upcoming' | 'live' | 'completed'>('upcoming');

  const categorized = useMemo(() => {
    const groups: Record<'upcoming' | 'live' | 'completed', Array<{ entry: TournamentEntry; tournament?: Tournament }>> = {
      upcoming: [],
      live: [],
      completed: [],
    };
    for (const entry of entries) {
      const t = tournamentsById[entry.tournamentId];
      const st = t?.status || 'upcoming';
      if (st === 'live') groups.live.push({ entry, tournament: t });
      else if (st === 'completed' || st === 'cancelled') groups.completed.push({ entry, tournament: t });
      else groups.upcoming.push({ entry, tournament: t });
    }
    return groups;
  }, [entries, tournamentsById]);

  const activeList = categorized[tab];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">My Matches</h1>
          <p className="text-sm text-slate-400">
            Track your registered slots, unlock Custom Room credentials, and inspect results.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#131720] border border-white/10 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'upcoming' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Upcoming ({categorized.upcoming.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('live')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'live' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Live ({categorized.live.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'completed' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Completed ({categorized.completed.length})
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <Trophy className="w-10 h-10 text-slate-500 mx-auto" />
          <h2 className="font-display text-2xl font-bold text-white">
            No {tab} matches found
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {tab === 'upcoming'
              ? 'Join any Solo, Duo, Squad, or Clash Squad tournament to see your confirmed slot here.'
              : `You have no ${tab} tournaments right now.`}
          </p>
          <button
            type="button"
            onClick={onBrowseTournaments}
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Browse Tournaments
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeList.map(({ entry, tournament }) => (
            <div
              key={entry.id}
              className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">
                    {tournament
                      ? `${tournament.mode} · ${tournament.gameType} · ${tournament.mapName}`
                      : 'Registered Match'}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">
                    {entry.tournamentTitle}
                  </h3>
                </div>
                <span className="font-mono-num text-xs font-semibold text-emerald-400">
                  Slot #{entry.slotNumber}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs bg-[#0B0D11] border border-white/10 rounded-xl p-3">
                <div>
                  <div className="text-slate-400">IGN</div>
                  <div className="text-white font-medium mt-0.5 truncate">{entry.ign}</div>
                </div>
                <div>
                  <div className="text-slate-400">Entry Paid</div>
                  <div className="font-mono-num text-white font-medium mt-0.5">
                    {entry.entryFeePaid === 0 ? 'Free' : formatCurrency(entry.entryFeePaid)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Start
                  </div>
                  <div className="text-white font-medium mt-0.5 truncate">
                    {tournament?.startTime || 'Scheduled'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {tournament && (
                  <button
                    type="button"
                    onClick={() => onSelectTournament(tournament)}
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {tab === 'completed' ? 'View Match Result' : 'Room ID & Details'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReportDispute(entry.tournamentId)}
                  className="py-2.5 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Dispute
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
