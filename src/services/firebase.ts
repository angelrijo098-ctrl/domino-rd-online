import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AvatarId,
  FriendEntry,
  GameMode,
  getLevelInfo,
  MatchHistoryRecord,
  UserProfile,
} from '../shared/dominoTypes.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

function sanitizeName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 32);
  return clean.length >= 2 ? clean : 'Jugador RD';
}

export async function loginWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: sanitizeName(displayName) });
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

function mapDocToProfile(data: Record<string, unknown>): UserProfile {
  const xp = Number(data.xp ?? 0);
  const computedLevel = getLevelInfo(xp).level;
  return {
    uid: String(data.uid ?? ''),
    displayName: String(data.displayName ?? 'Jugador RD'),
    avatarId: (['tigre', 'reina', 'campeon', 'estrella'].includes(String(data.avatarId))
      ? String(data.avatarId)
      : 'tigre') as AvatarId,
    country: String(data.country ?? 'DO'),
    motto: String(data.motto ?? ''),
    coins: Number(data.coins ?? 1000),
    diamonds: Number(data.diamonds ?? 10),
    xp,
    level: Number(data.level ?? computedLevel),
    points: Number(data.points ?? 0),
    wins: Number(data.wins ?? 0),
    losses: Number(data.losses ?? 0),
    gamesPlayed: Number(data.gamesPlayed ?? 0),
    streak: Number(data.streak ?? 0),
    lastDailyClaimDate: String(data.lastDailyClaimDate ?? ''),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      return mapDocToProfile(snap.data());
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const displayName = sanitizeName(user.displayName || user.email?.split('@')[0] || 'Jugador RD');
  const newProfile: UserProfile = {
    uid: user.uid,
    displayName,
    avatarId: 'tigre',
    country: 'DO',
    motto: '¡Dominó en la mano!',
    coins: 1000,
    diamonds: 0,
    xp: 0,
    level: 1,
    points: 0,
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    streak: 0,
    lastDailyClaimDate: '',
  };

  if (!user.emailVerified) {
    return newProfile;
  }

  try {
    await setDoc(doc(db, 'users', user.uid), {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  if (user.email) {
    const privPath = `userPrivate/${user.uid}`;
    try {
      await setDoc(doc(db, 'userPrivate', user.uid), {
        uid: user.uid,
        email: user.email.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, privPath);
    }
  }

  return newProfile;
}

export async function updateUserProfileInfo(
  profile: UserProfile,
  updates: { displayName: string; avatarId: AvatarId; country: string; motto: string }
): Promise<void> {
  const path = `users/${profile.uid}`;
  const cleanCountry = updates.country.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      displayName: sanitizeName(updates.displayName),
      avatarId: updates.avatarId,
      country: cleanCountry.length >= 2 ? cleanCountry : 'DO',
      motto: updates.motto.trim().slice(0, 80),
      diamonds: profile.diamonds,
      xp: profile.xp,
      level: profile.level,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimDailyCoinsBonus(
  profile: UserProfile
): Promise<{ claimed: boolean; today: string; newCoins: number; newDiamonds: number }> {
  const today = new Date().toISOString().slice(0, 10);
  if (profile.lastDailyClaimDate === today) {
    return {
      claimed: false,
      today,
      newCoins: profile.coins,
      newDiamonds: profile.diamonds,
    };
  }
  const newCoins = profile.coins + 350;
  const newDiamonds = profile.diamonds;
  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coins: newCoins,
      diamonds: newDiamonds,
      xp: profile.xp,
      level: profile.level,
      lastDailyClaimDate: today,
      updatedAt: serverTimestamp(),
    });
    return { claimed: true, today, newCoins, newDiamonds };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function exchangeDiamondsForCoins(
  profile: UserProfile
): Promise<{ ok: boolean; newCoins: number; newDiamonds: number }> {
  if (profile.diamonds < 5) {
    return { ok: false, newCoins: profile.coins, newDiamonds: profile.diamonds };
  }
  const newDiamonds = profile.diamonds - 5;
  const newCoins = profile.coins + 500;
  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coins: newCoins,
      diamonds: newDiamonds,
      xp: profile.xp,
      level: profile.level,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, newCoins, newDiamonds };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyWheelReward(
  profile: UserProfile,
  coinsGain: number,
  diamondsDelta: number
): Promise<{ newCoins: number; newDiamonds: number }> {
  const safeCoins = Math.max(0, Math.min(500, Math.round(coinsGain)));
  const safeDia = Math.max(-3, Math.min(0, Math.round(diamondsDelta)));
  const newCoins = profile.coins + safeCoins;
  const newDiamonds = Math.max(0, profile.diamonds + safeDia);
  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coins: newCoins,
      diamonds: newDiamonds,
      xp: profile.xp,
      level: profile.level,
      updatedAt: serverTimestamp(),
    });
    return { newCoins, newDiamonds };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchResult(params: {
  profile: UserProfile;
  roomCode: string;
  mode: GameMode;
  isPrivate: boolean;
  result: 'win' | 'loss' | 'draw';
  reason: 'domino' | 'tranque' | 'target_score' | 'forfeit';
  finalScore: number;
  opponentScore: number;
  coinsDelta: number;
  pointsDelta: number;
  roundsPlayed: number;
  opponents: string[];
}): Promise<UserProfile> {
  const { profile } = params;
  const won = params.result === 'win';
  const lost = params.result === 'loss';
  const nextCoins = Math.max(0, profile.coins + params.coinsDelta);
  const nextXp = profile.xp + (won ? 80 : 35);
  const nextLevel = getLevelInfo(nextXp).level;
  const nextDiamonds = profile.diamonds;
  const nextPoints = Math.max(0, profile.points + params.pointsDelta);
  const nextWins = profile.wins + (won ? 1 : 0);
  const nextLosses = profile.losses + (lost ? 1 : 0);
  const nextGames = profile.gamesPlayed + 1;
  const nextStreak = won ? profile.streak + 1 : 0;

  const userPath = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coins: nextCoins,
      diamonds: nextDiamonds,
      xp: nextXp,
      level: nextLevel,
      points: nextPoints,
      wins: nextWins,
      losses: nextLosses,
      gamesPlayed: nextGames,
      streak: nextStreak,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  const safeCode = params.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'MESARD';
  const matchId = `m_${profile.uid.slice(0, 12)}_${Date.now()}`;
  const matchPath = `matches/${matchId}`;
  try {
    await setDoc(doc(db, 'matches', matchId), {
      matchId,
      ownerId: profile.uid,
      roomCode: safeCode,
      mode: params.mode,
      isPrivate: params.isPrivate,
      result: params.result,
      reason: params.reason,
      finalScore: Math.max(0, Math.min(2000, params.finalScore)),
      opponentScore: Math.max(0, Math.min(2000, params.opponentScore)),
      coinsDelta: Math.max(-500, Math.min(1000, params.coinsDelta)),
      pointsDelta: Math.max(-500, Math.min(1000, params.pointsDelta)),
      roundsPlayed: Math.max(1, Math.min(50, params.roundsPlayed)),
      opponents: params.opponents.slice(0, 4).map((n) => n.slice(0, 32)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }

  return {
    ...profile,
    coins: nextCoins,
    diamonds: nextDiamonds,
    xp: nextXp,
    level: nextLevel,
    points: nextPoints,
    wins: nextWins,
    losses: nextLosses,
    gamesPlayed: nextGames,
    streak: nextStreak,
  };
}

export async function fetchLeaderboard(): Promise<UserProfile[]> {
  if (!auth.currentUser) return [];
  const path = 'users';
  try {
    const q = query(
      collection(db, 'users'),
      where('gamesPlayed', '>=', 0),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToProfile(d.data()))
      .sort((a, b) => b.points - a.points || b.wins - a.wins);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMatchHistory(uid: string): Promise<MatchHistoryRecord[]> {
  const path = 'matches';
  try {
    const q = query(
      collection(db, 'matches'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      return {
        matchId: String(data.matchId ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        roomCode: String(data.roomCode ?? ''),
        mode: (data.mode === '4p' ? '4p' : '2p') as GameMode,
        isPrivate: Boolean(data.isPrivate),
        result: (['win', 'loss', 'draw'].includes(String(data.result))
          ? String(data.result)
          : 'loss') as 'win' | 'loss' | 'draw',
        reason: (['domino', 'tranque', 'target_score', 'forfeit'].includes(String(data.reason))
          ? String(data.reason)
          : 'domino') as 'domino' | 'tranque' | 'target_score' | 'forfeit',
        finalScore: Number(data.finalScore ?? 0),
        opponentScore: Number(data.opponentScore ?? 0),
        coinsDelta: Number(data.coinsDelta ?? 0),
        pointsDelta: Number(data.pointsDelta ?? 0),
        roundsPlayed: Number(data.roundsPlayed ?? 1),
        opponents: Array.isArray(data.opponents) ? data.opponents.map(String) : [],
        createdAt: ts,
      };
    });
  } catch (error) {
    // Fallback without orderBy if composite index is still building
    try {
      const fallbackQ = query(
        collection(db, 'matches'),
        where('ownerId', '==', uid),
        limit(25)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
          return {
            matchId: String(data.matchId ?? d.id),
            ownerId: String(data.ownerId ?? uid),
            roomCode: String(data.roomCode ?? ''),
            mode: (data.mode === '4p' ? '4p' : '2p') as GameMode,
            isPrivate: Boolean(data.isPrivate),
            result: (['win', 'loss', 'draw'].includes(String(data.result))
              ? String(data.result)
              : 'loss') as 'win' | 'loss' | 'draw',
            reason: (['domino', 'tranque', 'target_score', 'forfeit'].includes(String(data.reason))
              ? String(data.reason)
              : 'domino') as 'domino' | 'tranque' | 'target_score' | 'forfeit',
            finalScore: Number(data.finalScore ?? 0),
            opponentScore: Number(data.opponentScore ?? 0),
            coinsDelta: Number(data.coinsDelta ?? 0),
            pointsDelta: Number(data.pointsDelta ?? 0),
            roundsPlayed: Number(data.roundsPlayed ?? 1),
            opponents: Array.isArray(data.opponents) ? data.opponents.map(String) : [],
            createdAt: ts,
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function fetchFriends(uid: string): Promise<FriendEntry[]> {
  const path = `users/${uid}/friends`;
  try {
    const q = query(collection(db, 'users', uid, 'friends'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        friendUid: String(data.friendUid ?? d.id),
        displayName: String(data.displayName ?? 'Jugador'),
        avatarId: (['tigre', 'reina', 'campeon', 'estrella'].includes(String(data.avatarId))
          ? String(data.avatarId)
          : 'tigre') as AvatarId,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFriend(uid: string, friend: FriendEntry): Promise<void> {
  const path = `users/${uid}/friends/${friend.friendUid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'friends', friend.friendUid), {
      friendUid: friend.friendUid,
      displayName: sanitizeName(friend.displayName),
      avatarId: friend.avatarId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeFriend(uid: string, friendUid: string): Promise<void> {
  const path = `users/${uid}/friends/${friendUid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'friends', friendUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
