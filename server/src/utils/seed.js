import bcrypt from 'bcryptjs';

const DEFAULT_MATCH_SLUG = 'ind-vs-aus-live-t20';

export const DEFAULT_BATTING_ORDER = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Kuldeep Yadav',
  'Jasprit Bumrah',
  'Arshdeep Singh',
];

export const DEFAULT_BOWLING_ORDER = [
  'Mitchell Starc',
  'Josh Hazlewood',
  'Pat Cummins',
  'Adam Zampa',
  'Glenn Maxwell',
  'Marcus Stoinis',
];

export async function seedInitialData(store) {
  // Seed demo admin & fan accounts
  const adminEmail = 'admin@krikbuzz.live';
  if (!(await store.findUserByEmail(adminEmail))) {
    await store.createUser({
      name: 'Match Admin',
      email: adminEmail,
      passwordHash: await bcrypt.hash('Admin@123', 10),
      role: 'admin',
      points: 26,
      exactHits: 2,
      adjacentHits: 2,
      totalPredictions: 5,
    });
  }

  const demoFans = [
    { name: 'Rahul Verma', email: 'rahul@krikbuzz.live', points: 43, exactHits: 4, adjacentHits: 1, totalPredictions: 6 },
    { name: 'Priya Nair', email: 'priya@krikbuzz.live', points: 36, exactHits: 3, adjacentHits: 2, totalPredictions: 6 },
    { name: 'Arjun Mehta', email: 'arjun@krikbuzz.live', points: 23, exactHits: 2, adjacentHits: 1, totalPredictions: 5 },
    { name: 'Sneha Rao', email: 'sneha@krikbuzz.live', points: 13, exactHits: 1, adjacentHits: 1, totalPredictions: 4 },
  ];

  for (const fan of demoFans) {
    if (!(await store.findUserByEmail(fan.email))) {
      await store.createUser({
        name: fan.name,
        email: fan.email,
        passwordHash: await bcrypt.hash('Fan@123', 10),
        role: 'fan',
        points: fan.points,
        exactHits: fan.exactHits,
        adjacentHits: fan.adjacentHits,
        totalPredictions: fan.totalPredictions,
      });
    }
  }

  // Seed default always-live match
  let match = await store.findMatchBySlug(DEFAULT_MATCH_SLUG);
  if (!match) {
    match = await store.createMatch({
      slug: DEFAULT_MATCH_SLUG,
      title: 'India vs Australia — 3rd T20I',
      series: 'Krikbuzz Live Demo Series',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      format: 'T20',
      maxOvers: 20,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      battingOrder: DEFAULT_BATTING_ORDER,
      bowlingOrder: DEFAULT_BOWLING_ORDER,
      target: 185,
      status: 'live',
      lastSeq: 0,
    });
  }

  return match;
}
