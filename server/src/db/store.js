import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import {
  UserModel,
  MatchModel,
  DeliveryModel,
  PredictionModel,
  ChatMessageModel,
} from './models.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultStoreFile = path.resolve(__dirname, '../../data/store.json');

function genId() {
  return crypto.randomBytes(12).toString('hex');
}

function nowIso() {
  return new Date().toISOString();
}

function clone(val) {
  return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = obj._id ? String(obj._id) : obj.id;
  delete obj._id;
  delete obj.__v;
  return { ...obj, id };
}

class MemoryJsonStore {
  constructor(filePath = defaultStoreFile) {
    this.mode = 'local-json';
    this.filePath = filePath;
    this.persistEnabled = Boolean(filePath);
    this.saveTimer = null;
    this.data = {
      users: [],
      matches: [],
      deliveries: [],
      predictions: [],
      chatMessages: [],
    };
    this.#load();
  }

  #load() {
    if (!this.persistEnabled) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.data = {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          matches: Array.isArray(parsed.matches) ? parsed.matches : [],
          deliveries: Array.isArray(parsed.deliveries) ? parsed.deliveries : [],
          predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [],
          chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
        };
      }
    } catch {
      // Ignore corrupt cache and start clean
    }
  }

  #scheduleSave() {
    if (!this.persistEnabled) return;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushSync();
    }, 80);
    if (typeof this.saveTimer.unref === 'function') {
      this.saveTimer.unref();
    }
  }

  flushSync() {
    if (!this.persistEnabled) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Best-effort persistence
    }
  }

  resetAll() {
    this.data = {
      users: [],
      matches: [],
      deliveries: [],
      predictions: [],
      chatMessages: [],
    };
    this.flushSync();
  }

  // Users
  async findUserByEmail(email) {
    const e = email.toLowerCase().trim();
    const u = this.data.users.find((x) => x.email === e);
    return u ? clone(u) : null;
  }

  async findUserById(id) {
    const u = this.data.users.find((x) => x.id === String(id));
    return u ? clone(u) : null;
  }

  async createUser(payload) {
    const email = payload.email.toLowerCase().trim();
    if (this.data.users.some((x) => x.email === email)) {
      const err = new Error('Email is already registered');
      err.code = 11000;
      throw err;
    }
    const user = {
      id: genId(),
      name: payload.name.trim(),
      email,
      passwordHash: payload.passwordHash,
      role: payload.role || 'fan',
      points: payload.points ?? 0,
      exactHits: payload.exactHits ?? 0,
      adjacentHits: payload.adjacentHits ?? 0,
      totalPredictions: payload.totalPredictions ?? 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    this.data.users.push(user);
    this.#scheduleSave();
    return clone(user);
  }

  async incrementUserScore(id, { points = 0, exact = 0, adjacent = 0, predictions = 0 }) {
    const u = this.data.users.find((x) => x.id === String(id));
    if (!u) return null;
    u.points += points;
    u.exactHits += exact;
    u.adjacentHits += adjacent;
    u.totalPredictions += predictions;
    u.updatedAt = nowIso();
    this.#scheduleSave();
    return clone(u);
  }

  async updateUserPassword(email, passwordHash) {
    const e = email.toLowerCase().trim();
    const u = this.data.users.find((x) => x.email === e);
    if (!u) return null;
    u.passwordHash = passwordHash;
    u.updatedAt = nowIso();
    this.#scheduleSave();
    return clone(u);
  }

  async getLeaderboard(limit = 20) {
    const sorted = [...this.data.users]
      .sort((a, b) => b.points - a.points || b.exactHits - a.exactHits || a.name.localeCompare(b.name))
      .slice(0, limit);
    return clone(sorted);
  }

  // Matches
  async listMatches() {
    const sorted = [...this.data.matches].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return clone(sorted);
  }

  async findMatchById(id) {
    const m = this.data.matches.find((x) => x.id === String(id));
    return m ? clone(m) : null;
  }

  async findMatchBySlug(slug) {
    const m = this.data.matches.find((x) => x.slug === slug);
    return m ? clone(m) : null;
  }

  async createMatch(payload) {
    const match = {
      id: genId(),
      slug: payload.slug,
      title: payload.title,
      series: payload.series || 'Krikbuzz Live Demo Cup',
      venue: payload.venue || 'M. Chinnaswamy Stadium, Bengaluru',
      format: payload.format || 'T20',
      maxOvers: payload.maxOvers || 20,
      battingTeam: payload.battingTeam,
      bowlingTeam: payload.bowlingTeam,
      battingOrder: payload.battingOrder || [],
      bowlingOrder: payload.bowlingOrder || [],
      target: payload.target ?? null,
      status: payload.status || 'live',
      resultText: payload.resultText || '',
      lastSeq: payload.lastSeq || 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    this.data.matches.push(match);
    this.#scheduleSave();
    return clone(match);
  }

  async updateMatch(id, patch) {
    const m = this.data.matches.find((x) => x.id === String(id));
    if (!m) return null;
    Object.assign(m, patch, { updatedAt: nowIso() });
    this.#scheduleSave();
    return clone(m);
  }

  async nextMatchSeq(id) {
    const m = this.data.matches.find((x) => x.id === String(id));
    if (!m) return null;
    m.lastSeq = (m.lastSeq || 0) + 1;
    m.updatedAt = nowIso();
    this.#scheduleSave();
    return m.lastSeq;
  }

  async clearMatchData(matchId) {
    const mid = String(matchId);
    this.data.deliveries = this.data.deliveries.filter((d) => d.matchId !== mid);
    this.data.predictions = this.data.predictions.filter((p) => p.matchId !== mid);
    const m = this.data.matches.find((x) => x.id === mid);
    if (m) {
      m.lastSeq = 0;
      m.status = 'live';
      m.resultText = '';
      m.updatedAt = nowIso();
    }
    this.#scheduleSave();
  }

  // Deliveries
  async createDelivery(payload) {
    const delivery = {
      id: genId(),
      matchId: String(payload.matchId),
      seq: payload.seq,
      overNumber: payload.overNumber,
      ballInOver: payload.ballInOver,
      isLegal: payload.isLegal,
      batter: payload.batter,
      bowler: payload.bowler,
      runsBat: payload.runsBat || 0,
      runsExtra: payload.runsExtra || 0,
      totalRuns: payload.totalRuns || 0,
      extraType: payload.extraType || 'none',
      isWicket: Boolean(payload.isWicket),
      wicketType: payload.wicketType || null,
      dismissedBatter: payload.dismissedBatter || null,
      displayLabel: payload.displayLabel,
      commentary: payload.commentary || '',
      commentaryStatus: payload.commentaryStatus || 'pending',
      commentarySource: payload.commentarySource || '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    this.data.deliveries.push(delivery);
    this.#scheduleSave();
    return clone(delivery);
  }

  async updateDeliveryCommentary(matchId, seq, patch) {
    const d = this.data.deliveries.find(
      (x) => x.matchId === String(matchId) && x.seq === Number(seq)
    );
    if (!d) return null;
    Object.assign(d, patch, { updatedAt: nowIso() });
    this.#scheduleSave();
    return clone(d);
  }

  async getDeliveries(matchId, { afterSeq = 0, limit = null } = {}) {
    let list = this.data.deliveries
      .filter((d) => d.matchId === String(matchId) && d.seq > Number(afterSeq))
      .sort((a, b) => a.seq - b.seq);
    if (limit) list = list.slice(0, limit);
    return clone(list);
  }

  async getDeliveriesForOver(matchId, overNumber) {
    const list = this.data.deliveries
      .filter((d) => d.matchId === String(matchId) && d.overNumber === Number(overNumber))
      .sort((a, b) => a.seq - b.seq);
    return clone(list);
  }

  // Predictions
  async findPrediction(matchId, overNumber, userId) {
    const p = this.data.predictions.find(
      (x) =>
        x.matchId === String(matchId) &&
        x.overNumber === Number(overNumber) &&
        x.userId === String(userId)
    );
    return p ? clone(p) : null;
  }

  async createPrediction(payload) {
    const exists = await this.findPrediction(payload.matchId, payload.overNumber, payload.userId);
    if (exists) {
      const err = new Error('Prediction already submitted for this over');
      err.code = 11000;
      throw err;
    }
    const prediction = {
      id: genId(),
      matchId: String(payload.matchId),
      userId: String(payload.userId),
      userName: payload.userName,
      overNumber: Number(payload.overNumber),
      bucket: payload.bucket,
      status: 'locked',
      actualRuns: null,
      actualBucket: null,
      pointsAwarded: 0,
      outcome: 'pending',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    this.data.predictions.push(prediction);
    this.#scheduleSave();
    return clone(prediction);
  }

  async getPendingPredictionsForOver(matchId, overNumber) {
    const list = this.data.predictions.filter(
      (p) =>
        p.matchId === String(matchId) &&
        p.overNumber === Number(overNumber) &&
        p.status === 'locked'
    );
    return clone(list);
  }

  async getPredictionsForUser(matchId, userId) {
    const list = this.data.predictions
      .filter((p) => p.matchId === String(matchId) && p.userId === String(userId))
      .sort((a, b) => b.overNumber - a.overNumber);
    return clone(list);
  }

  async updatePrediction(id, patch) {
    const p = this.data.predictions.find((x) => x.id === String(id));
    if (!p) return null;
    Object.assign(p, patch, { updatedAt: nowIso() });
    this.#scheduleSave();
    return clone(p);
  }

  // Chat
  async createChatMessage(payload) {
    const msg = {
      id: genId(),
      matchId: String(payload.matchId),
      userId: String(payload.userId),
      userName: payload.userName,
      userRole: payload.userRole || 'fan',
      text: payload.text,
      moderationSource: payload.moderationSource || 'local',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    this.data.chatMessages.push(msg);
    if (this.data.chatMessages.length > 500) {
      this.data.chatMessages = this.data.chatMessages.slice(-500);
    }
    this.#scheduleSave();
    return clone(msg);
  }

  async getChatMessages(matchId, limit = 50) {
    const list = this.data.chatMessages
      .filter((m) => m.matchId === String(matchId))
      .slice(-limit);
    return clone(list);
  }
}

class MongoStore {
  constructor() {
    this.mode = 'mongodb';
  }

  async findUserByEmail(email) {
    return normalizeDoc(await UserModel.findOne({ email: email.toLowerCase().trim() }));
  }

  async findUserById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return normalizeDoc(await UserModel.findById(id));
  }

  async createUser(payload) {
    return normalizeDoc(await UserModel.create(payload));
  }

  async incrementUserScore(id, { points = 0, exact = 0, adjacent = 0, predictions = 0 }) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return normalizeDoc(
      await UserModel.findByIdAndUpdate(
        id,
        {
          $inc: {
            points,
            exactHits: exact,
            adjacentHits: adjacent,
            totalPredictions: predictions,
          },
        },
        { new: true }
      )
    );
  }

  async updateUserPassword(email, passwordHash) {
    return normalizeDoc(
      await UserModel.findOneAndUpdate(
        { email: email.toLowerCase().trim() },
        { $set: { passwordHash } },
        { new: true }
      )
    );
  }

  async getLeaderboard(limit = 20) {
    const docs = await UserModel.find({})
      .sort({ points: -1, exactHits: -1, name: 1 })
      .limit(limit);
    return docs.map(normalizeDoc);
  }

  async listMatches() {
    const docs = await MatchModel.find({}).sort({ createdAt: -1 });
    return docs.map(normalizeDoc);
  }

  async findMatchById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return normalizeDoc(await MatchModel.findById(id));
  }

  async findMatchBySlug(slug) {
    return normalizeDoc(await MatchModel.findOne({ slug }));
  }

  async createMatch(payload) {
    return normalizeDoc(await MatchModel.create(payload));
  }

  async updateMatch(id, patch) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return normalizeDoc(await MatchModel.findByIdAndUpdate(id, { $set: patch }, { new: true }));
  }

  async nextMatchSeq(id) {
    const doc = await MatchModel.findByIdAndUpdate(
      id,
      { $inc: { lastSeq: 1 } },
      { new: true }
    );
    return doc ? doc.lastSeq : null;
  }

  async clearMatchData(matchId) {
    const mid = String(matchId);
    await DeliveryModel.deleteMany({ matchId: mid });
    await PredictionModel.deleteMany({ matchId: mid });
    await MatchModel.findByIdAndUpdate(mid, {
      $set: { lastSeq: 0, status: 'live', resultText: '' },
    });
  }

  async createDelivery(payload) {
    return normalizeDoc(await DeliveryModel.create(payload));
  }

  async updateDeliveryCommentary(matchId, seq, patch) {
    return normalizeDoc(
      await DeliveryModel.findOneAndUpdate(
        { matchId: String(matchId), seq: Number(seq) },
        { $set: patch },
        { new: true }
      )
    );
  }

  async getDeliveries(matchId, { afterSeq = 0, limit = null } = {}) {
    let q = DeliveryModel.find({
      matchId: String(matchId),
      seq: { $gt: Number(afterSeq) },
    }).sort({ seq: 1 });
    if (limit) q = q.limit(limit);
    const docs = await q;
    return docs.map(normalizeDoc);
  }

  async getDeliveriesForOver(matchId, overNumber) {
    const docs = await DeliveryModel.find({
      matchId: String(matchId),
      overNumber: Number(overNumber),
    }).sort({ seq: 1 });
    return docs.map(normalizeDoc);
  }

  async findPrediction(matchId, overNumber, userId) {
    return normalizeDoc(
      await PredictionModel.findOne({
        matchId: String(matchId),
        overNumber: Number(overNumber),
        userId: String(userId),
      })
    );
  }

  async createPrediction(payload) {
    return normalizeDoc(await PredictionModel.create(payload));
  }

  async getPendingPredictionsForOver(matchId, overNumber) {
    const docs = await PredictionModel.find({
      matchId: String(matchId),
      overNumber: Number(overNumber),
      status: 'locked',
    });
    return docs.map(normalizeDoc);
  }

  async getPredictionsForUser(matchId, userId) {
    const docs = await PredictionModel.find({
      matchId: String(matchId),
      userId: String(userId),
    }).sort({ overNumber: -1 });
    return docs.map(normalizeDoc);
  }

  async updatePrediction(id, patch) {
    return normalizeDoc(
      await PredictionModel.findByIdAndUpdate(id, { $set: patch }, { new: true })
    );
  }

  async createChatMessage(payload) {
    return normalizeDoc(await ChatMessageModel.create(payload));
  }

  async getChatMessages(matchId, limit = 50) {
    const docs = await ChatMessageModel.find({ matchId: String(matchId) })
      .sort({ createdAt: -1 })
      .limit(limit);
    return docs.reverse().map(normalizeDoc);
  }
}

export async function createStore({ mongodbUri = '', storeFile = '' } = {}) {
  if (mongodbUri) {
    try {
      await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 5000 });
      console.log('[DB] Connected to MongoDB');
      return new MongoStore();
    } catch (err) {
      console.warn(`[DB] MongoDB connection failed (${err.message}). Falling back to local JSON store.`);
    }
  }
  const filePath = storeFile === ':memory:' ? '' : storeFile || defaultStoreFile;
  console.log(
    filePath
      ? `[DB] Using persistent local JSON store at ${filePath}`
      : '[DB] Using in-memory store (test mode)'
  );
  return new MemoryJsonStore(filePath);
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    points: user.points || 0,
    exactHits: user.exactHits || 0,
    adjacentHits: user.adjacentHits || 0,
    totalPredictions: user.totalPredictions || 0,
  };
}
