import { Award, CheckCircle2, Crosshair, Trophy } from 'lucide-react';
import { ASSETS, formatCurrency, MatchResult, UserPublic } from '../../types/gamex';

interface LeaderboardViewProps {
  players: UserPublic[];
  recentResults: MatchResult[];
  currentUid: string;
}

export function LeaderboardView({
  players,
  recentResults,
  currentUid,
}: LeaderboardViewProps) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Leaderboard & Winners</h1>
        <p className="text-sm text-slate-400">
          Top ranked Free Fire competitors by verified earnings, Booyah wins, and total eliminations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Global Rankings Table */}
        <div className="lg:col-span-8 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              Top Arena Players
            </h2>
            <span className="text-xs text-slate-400 font-mono-num">{players.length} ranked</span>
          </div>

          {players.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No ranked players yet. Compete in tournaments to climb the season leaderboard.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#0B0D11] text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4 font-medium">Rank</th>
                    <th className="py-3 px-4 font-medium">Player IGN</th>
                    <th className="py-3 px-4 font-medium text-right">Wins</th>
                    <th className="py-3 px-4 font-medium text-right">Kills</th>
                    <th className="py-3 px-4 font-medium text-right">Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {players.map((p, idx) => {
                    const isMe = p.uid === currentUid;
                    return (
                      <tr
                        key={p.uid}
                        className={isMe ? 'bg-orange-500/10' : 'hover:bg-white/[0.02]'}
                      >
                        <td className="py-3 px-4 font-mono-num font-bold text-amber-400">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={p.avatarUrl || ASSETS.avatarProPlayer}
                              alt={p.ign}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-medium text-white flex items-center gap-1.5 truncate">
                                {p.ign}
                                {p.verified && (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                    aria-label="Verified Player"
                                  />
                                )}
                              </div>
                              <div className="text-xs text-slate-400 font-mono-num">
                                UID {p.ffUid}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono-num text-right text-white">
                          {p.wins}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-right text-slate-300">
                          {p.kills}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-right font-semibold text-emerald-400">
                          {formatCurrency(p.totalEarned)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Match Winners */}
        <div className="lg:col-span-4 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-orange-400" />
              Recent Winner List
            </h2>
          </div>

          {recentResults.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Official match results published by Admin will appear here.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {recentResults.map((res) => (
                <div key={res.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400 truncate">{res.tournamentTitle}</div>
                    <div className="text-sm font-semibold text-white mt-0.5 truncate">
                      #{res.rank} · {res.winnerIgn}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 font-mono-num">
                      <Crosshair className="w-3 h-3 text-orange-400" />
                      {res.kills} Kills
                    </div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-emerald-400 shrink-0">
                    {formatCurrency(res.prizeAmount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
