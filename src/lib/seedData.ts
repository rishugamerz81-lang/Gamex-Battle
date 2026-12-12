import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export async function seedStarterArenaData(adminUid: string): Promise<void> {
  const batch = writeBatch(db);

  const tournaments = [
    {
      id: 'tour_br_solo_daily',
      title: 'Bermuda Solo Survivor Cup',
      mode: 'Solo',
      gameType: 'Battle Royale',
      scheduleType: 'Daily',
      entryType: 'Free',
      entryFee: 0,
      prizePool: 1000,
      perKillReward: 15,
      mapName: 'Bermuda',
      maxSlots: 48,
      joinedSlots: 0,
      startTime: 'Today, 08:00 PM IST',
      status: 'upcoming',
      rules:
        'Mobile devices only. No emulators, GFX tools, or hacks. Players must join the Custom Room 10 minutes before start time using exact registered IGN and Free Fire UID.',
      bannerKey: 'battle_royale',
    },
    {
      id: 'tour_cs_squad_pro',
      title: 'Clash Squad 4v4 Tactical Showdown',
      mode: 'Squad',
      gameType: 'Clash Squad',
      scheduleType: 'Daily',
      entryType: 'Paid',
      entryFee: 40,
      prizePool: 3200,
      perKillReward: 20,
      mapName: 'Kalahari',
      maxSlots: 16,
      joinedSlots: 0,
      startTime: 'Today, 09:30 PM IST',
      status: 'upcoming',
      rules:
        '4v4 Clash Squad rules. Unlimited ammo OFF. Character skills ON. Double Vector & grenade spam strictly prohibited. Team Captain registers the squad slot.',
      bannerKey: 'clash_squad',
    },
    {
      id: 'tour_weekly_grand',
      title: 'GAME X Weekly Grand Championship',
      mode: 'Squad',
      gameType: 'Battle Royale',
      scheduleType: 'Weekly',
      entryType: 'Paid',
      entryFee: 50,
      prizePool: 10000,
      perKillReward: 30,
      mapName: 'Purgatory',
      maxSlots: 48,
      joinedSlots: 0,
      startTime: 'Sunday, 07:00 PM IST',
      status: 'upcoming',
      rules:
        'Official weekly flagship championship. Mandatory anti-cheat screen recording on request. Top 3 squads and highest kill MVP receive instant wallet payouts.',
      bannerKey: 'weekly_championship',
    },
    {
      id: 'tour_duo_custom_special',
      title: 'Night Ops Duo Custom Room',
      mode: 'Duo',
      gameType: 'Custom Room',
      scheduleType: 'Special',
      entryType: 'Paid',
      entryFee: 25,
      prizePool: 2000,
      perKillReward: 20,
      mapName: 'NexTerra',
      maxSlots: 24,
      joinedSlots: 0,
      startTime: 'Tomorrow, 06:30 PM IST',
      status: 'live',
      rules:
        'Duo Custom Room elimination. Teaming with enemy duos leads to instant permanent account ban and prize forfeiture.',
      bannerKey: 'battle_royale',
    },
  ];

  for (const t of tournaments) {
    batch.set(doc(db, 'tournaments', t.id), {
      title: t.title,
      mode: t.mode,
      gameType: t.gameType,
      scheduleType: t.scheduleType,
      entryType: t.entryType,
      entryFee: t.entryFee,
      prizePool: t.prizePool,
      perKillReward: t.perKillReward,
      mapName: t.mapName,
      maxSlots: t.maxSlots,
      joinedSlots: t.joinedSlots,
      startTime: t.startTime,
      status: t.status,
      rules: t.rules,
      bannerKey: t.bannerKey,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'banners', 'banner_main_1'), {
    title: 'GAME X Weekly Championship',
    subtitle: 'Compete on Purgatory for a ₹10,000 verified prize pool. Squads open.',
    imageKey: 'weekly_championship',
    ctaText: 'Join Championship',
    targetMode: 'Squad',
    active: true,
    sortOrder: 1,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'banners', 'banner_main_2'), {
    title: 'Clash Squad 4v4 Showdown',
    subtitle: 'High-intensity tactical rounds with ₹20 per kill bonus.',
    imageKey: 'clash_squad',
    ctaText: 'View Clash Squad',
    targetMode: 'Clash Squad',
    active: true,
    sortOrder: 2,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', 'notif_welcome_arena'), {
    targetUid: 'all',
    title: 'Welcome to GAME X BATTLE Season 1',
    message:
      'New players receive ₹50 Welcome Bonus in their wallet. Join Free & Paid Free Fire rooms with instant Room ID & Password delivery.',
    category: 'system',
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'app_settings', 'global'), {
    platformName: 'GAME X BATTLE',
    maintenanceMode: false,
    minWithdrawal: 50,
    minDeposit: 20,
    supportEmail: 'support@gamexbattle.gg',
    supportWhatsapp: '+91 98765 43210',
    antiCheatVersion: 'FairPlay Shield 2.4',
    announcement:
      'Room ID & Password unlock automatically 15 minutes before match time inside Tournament Details and My Matches.',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedStarterArenaData');
  }
}
