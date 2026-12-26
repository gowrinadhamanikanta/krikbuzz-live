import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    points: { type: Number, default: 0 },
    exactHits: { type: Number, default: 0 },
    adjacentHits: { type: Number, default: 0 },
    totalPredictions: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const matchSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    series: { type: String, default: 'Krikbuzz Live Demo Cup' },
    venue: { type: String, default: 'M. Chinnaswamy Stadium, Bengaluru' },
    format: { type: String, default: 'T20' },
    maxOvers: { type: Number, default: 20 },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    battingOrder: { type: [String], default: [] },
    bowlingOrder: { type: [String], default: [] },
    target: { type: Number, default: null },
    status: { type: String, enum: ['live', 'completed', 'paused'], default: 'live' },
    resultText: { type: String, default: '' },
    lastSeq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const deliverySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    overNumber: { type: Number, required: true }, // 1-indexed over (1..20)
    ballInOver: { type: Number, required: true }, // legal ball # in over (1..6), or next ball slot for extras
    isLegal: { type: Boolean, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    runsBat: { type: Number, required: true, default: 0 },
    runsExtra: { type: Number, required: true, default: 0 },
    totalRuns: { type: Number, required: true, default: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'no-ball', 'bye', 'leg-bye'],
      default: 'none',
    },
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: null },
    dismissedBatter: { type: String, default: null },
    displayLabel: { type: String, required: true }, // e.g. "4", "W", "1wd", "0", "6"
    commentary: { type: String, default: '' },
    commentaryStatus: {
      type: String,
      enum: ['pending', 'ready', 'failed'],
      default: 'pending',
    },
    commentarySource: { type: String, default: '' },
  },
  { timestamps: true }
);

deliverySchema.index({ matchId: 1, seq: 1 }, { unique: true });

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    overNumber: { type: Number, required: true },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    status: { type: String, enum: ['locked', 'scored'], default: 'locked' },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, default: null },
    pointsAwarded: { type: Number, default: 0 },
    outcome: { type: String, enum: ['pending', 'exact', 'adjacent', 'miss'], default: 'pending' },
  },
  { timestamps: true }
);

predictionSchema.index({ matchId: 1, overNumber: 1, userId: 1 }, { unique: true });

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    userRole: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    text: { type: String, required: true },
    moderationSource: { type: String, default: 'local' },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const MatchModel = mongoose.models.Match || mongoose.model('Match', matchSchema);
export const DeliveryModel =
  mongoose.models.Delivery || mongoose.model('Delivery', deliverySchema);
export const PredictionModel =
  mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);
export const ChatMessageModel =
  mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatMessageSchema);
