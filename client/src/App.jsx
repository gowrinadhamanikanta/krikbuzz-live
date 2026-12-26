import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from './lib/api.js';
import { createMatchSocket } from './lib/socket.js';
import { useAuth } from './context/AuthContext.jsx';
import Header from './components/Header.jsx';
import ConnectionBanner from './components/ConnectionBanner.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import LivePitchAnimation from './components/LivePitchAnimation.jsx';
import CommentaryFeed from './components/CommentaryFeed.jsx';
import PredictionPanel from './components/PredictionPanel.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import FanChat from './components/FanChat.jsx';
import AskMatch from './components/AskMatch.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

function mergeBySeq(existing, incoming) {
  const map = new Map();
  for (const d of existing) map.set(d.seq, d);
  for (const d of incoming) {
    const prev = map.get(d.seq);
    map.set(d.seq, prev ? { ...prev, ...d, commentary: d.commentary || prev.commentary } : d);
  }
  return [...map.values()].sort((a, b) => a.seq - b.seq).slice(-80);
}

export default function App() {
  const { user, refreshMe } = useAuth();
  const [match, setMatch] = useState(null);
  const [scoreboard, setScoreboard] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [connectionState, setConnectionState] = useState('connecting');
  const [replayNotice, setReplayNotice] = useState('');
  const [route, setRoute] = useState(() => window.location.pathname || '/');
  const [initialError, setInitialError] = useState('');
  const [disconnectCountdown, setDisconnectCountdown] = useState(0);

  const navigate = useCallback((path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    function onPopState() {
      setRoute(window.location.pathname || '/');
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const lastSeqRef = useRef(0);
  const matchIdRef = useRef(null);
  const isReplayingRef = useRef(false);
  const liveBufferRef = useRef([]);
  const socketRef = useRef(null);
  const replayNoticeTimerRef = useRef(null);

  const [lastSeq, setLastSeq] = useState(0);

  const showReplayNotice = useCallback((msg) => {
    setReplayNotice(msg);
    if (replayNoticeTimerRef.current) clearTimeout(replayNoticeTimerRef.current);
    replayNoticeTimerRef.current = setTimeout(() => setReplayNotice(''), 5500);
  }, []);

  const fetchAuxData = useCallback(async (matchId) => {
    try {
      const [lbData, chatData] = await Promise.all([
        apiRequest('/api/predictions/leaderboard'),
        apiRequest(`/api/chat/${matchId}?limit=50`),
      ]);
      setLeaderboard(lbData.leaderboard || []);
      setChatMessages(chatData.messages || []);
    } catch {
      // Non-fatal auxiliary refresh
    }
  }, []);

  const fetchMyPredictions = useCallback(
    async (matchId) => {
      if (!user || !matchId) {
        setMyPredictions([]);
        return;
      }
      try {
        const data = await apiRequest(`/api/predictions/me?matchId=${encodeURIComponent(matchId)}`);
        setMyPredictions(data.predictions || []);
      } catch {
        // Ignore when unauthorized
      }
    },
    [user]
  );

  // Load initial active match snapshot
  const loadInitialMatch = useCallback(async () => {
    setInitialError('');
    try {
      const list = await apiRequest('/api/matches');
      const first = list.matches?.[0];
      if (!first?.match) {
        setInitialError('No active match found. Make sure the backend server is running.');
        return;
      }
      const snap = await apiRequest(`/api/matches/${first.match.id}`);
      matchIdRef.current = snap.match.id;
      setMatch(snap.match);
      setScoreboard(snap.scoreboard);
      setDeliveries(snap.deliveries || []);
      lastSeqRef.current = snap.scoreboard?.lastSeq || 0;
      setLastSeq(lastSeqRef.current);
      await fetchAuxData(snap.match.id);
    } catch (err) {
      setInitialError(`Unable to connect to Krikbuzz Live API: ${err.message}`);
    }
  }, [fetchAuxData]);

  useEffect(() => {
    loadInitialMatch();
  }, [loadInitialMatch]);

  useEffect(() => {
    if (match?.id) fetchMyPredictions(match.id);
  }, [match?.id, user, fetchMyPredictions]);

  // Socket.IO lifecycle with guaranteed sequence replay on reconnect
  useEffect(() => {
    if (!match?.id) return;

    const socket = createMatchSocket();
    socketRef.current = socket;

    function subscribeWithReplay() {
      isReplayingRef.current = true;
      liveBufferRef.current = [];
      setConnectionState('replaying');
      socket.emit('match:subscribe', {
        matchId: matchIdRef.current,
        lastSeq: lastSeqRef.current,
      });
    }

    socket.on('connect', () => {
      subscribeWithReplay();
    });

    socket.on('disconnect', () => {
      setConnectionState('offline');
    });

    socket.on('match:replay', (payload) => {
      if (payload.matchId !== matchIdRef.current) return;

      const replayedBalls = payload.balls || [];
      setDeliveries((prev) => mergeBySeq(prev, replayedBalls));
      if (payload.scoreboard) setScoreboard(payload.scoreboard);
      if (payload.match) setMatch(payload.match);

      const newSeq = Math.max(lastSeqRef.current, payload.latestSeq || 0);
      lastSeqRef.current = newSeq;
      setLastSeq(newSeq);

      // Flush any live balls buffered while replay was in flight (deduplicated & ordered by seq)
      if (liveBufferRef.current.length > 0) {
        const buffered = [...liveBufferRef.current].sort((a, b) => a.seq - b.seq);
        liveBufferRef.current = [];
        const newDeliveries = [];
        let latestSb = null;
        for (const ev of buffered) {
          if (ev.seq > lastSeqRef.current) {
            newDeliveries.push(ev.delivery);
            latestSb = ev.scoreboard;
            lastSeqRef.current = ev.seq;
          }
        }
        if (newDeliveries.length > 0) {
          setDeliveries((prev) => mergeBySeq(prev, newDeliveries));
          if (latestSb) setScoreboard(latestSb);
          setLastSeq(lastSeqRef.current);
        }
      }

      isReplayingRef.current = false;
      setConnectionState('live');

      if (payload.isReconnectReplay) {
        showReplayNotice(
          payload.replayedCount > 0
            ? `Reconnected! Replayed ${payload.replayedCount} missed ball(s) in sequence order (now at seq #${lastSeqRef.current}).`
            : `Reconnected! Feed is fully up to date (seq #${lastSeqRef.current}).`
        );
      }
    });

    socket.on('ball:new', (ev) => {
      if (ev.matchId !== matchIdRef.current) return;
      if (isReplayingRef.current) {
        liveBufferRef.current.push(ev);
        return;
      }
      if (ev.seq <= lastSeqRef.current) return; // deduplicate

      // Detect sequence gap -> request immediate replay catch-up!
      if (lastSeqRef.current > 0 && ev.seq > lastSeqRef.current + 1) {
        subscribeWithReplay();
        return;
      }

      lastSeqRef.current = ev.seq;
      setLastSeq(ev.seq);
      setDeliveries((prev) => mergeBySeq(prev, [ev.delivery]));
      if (ev.scoreboard) setScoreboard(ev.scoreboard);
      if (ev.match) setMatch(ev.match);
    });

    socket.on('ball:commentary', (ev) => {
      if (ev.matchId !== matchIdRef.current) return;
      setDeliveries((prev) =>
        prev.map((d) =>
          d.seq === ev.seq
            ? {
                ...d,
                commentary: ev.commentary,
                commentaryStatus: ev.commentaryStatus,
                commentarySource: ev.commentarySource,
              }
            : d
        )
      );
    });

    socket.on('chat:message', ({ message }) => {
      if (!message || message.matchId !== matchIdRef.current) return;
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message].slice(-80);
      });
    });

    socket.on('leaderboard:update', ({ leaderboard: lb }) => {
      if (Array.isArray(lb)) setLeaderboard(lb);
    });

    socket.on('prediction:scored', () => {
      if (matchIdRef.current) fetchMyPredictions(matchIdRef.current);
      refreshMe();
    });

    socket.on('match:status', ({ matchId, status }) => {
      if (matchId === matchIdRef.current) {
        setMatch((prev) => (prev ? { ...prev, status } : prev));
      }
    });

    socket.on('match:reset', (payload) => {
      if (payload.matchId !== matchIdRef.current) return;
      lastSeqRef.current = 0;
      setLastSeq(0);
      setDeliveries([]);
      setMyPredictions([]);
      if (payload.match) setMatch(payload.match);
      if (payload.scoreboard) setScoreboard(payload.scoreboard);
      showReplayNotice('Match reset — starting a fresh live innings!');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [match?.id, fetchMyPredictions, refreshMe, showReplayNotice]);

  // Visual demo button to prove reliable reconnection & ordered replay
  const handleSimulateDisconnect = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || disconnectCountdown > 0) return;

    socket.disconnect();
    setConnectionState('offline');
    setDisconnectCountdown(5);

    let remaining = 5;
    const interval = setInterval(() => {
      remaining -= 1;
      setDisconnectCountdown(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        socket.connect();
      }
    }, 1000);
  }, [disconnectCountdown]);

  if (route === '/login') {
    return <LoginPage onNavigate={navigate} />;
  }

  if (route === '/register') {
    return <RegisterPage onNavigate={navigate} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950"
      >
        Skip to live scoreboard
      </a>

      <Header
        connectionState={connectionState}
        lastSeq={lastSeq}
        onNavigate={navigate}
        onSimulateDisconnect={handleSimulateDisconnect}
        disconnectCountdown={disconnectCountdown}
      />

      <main id="main-content" className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:py-6">
        {initialError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200"
          >
            <span>{initialError}</span>
            <button
              type="button"
              onClick={loadInitialMatch}
              className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
            >
              Retry
            </button>
          </div>
        )}

        <ConnectionBanner
          connectionState={connectionState}
          replayNotice={replayNotice}
          disconnectCountdown={disconnectCountdown}
          onSimulateDisconnect={handleSimulateDisconnect}
        />

        <Scoreboard match={match} scoreboard={scoreboard} />

        <LivePitchAnimation
          delivery={
            deliveries.length > 0
              ? deliveries.reduce((latest, d) => (d.seq > latest.seq ? d : latest), deliveries[0])
              : null
          }
        />

        <AdminPanel match={match} onMatchChanged={() => match?.id && fetchAuxData(match.id)} />

        {/* Responsive 12-column grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Primary column: Commentary locks cleanly to the exact bottom of FanChat on desktop */}
          <div className="relative flex flex-col lg:col-span-7 xl:col-span-8">
            <CommentaryFeed deliveries={deliveries} />
          </div>

          {/* Side column: Predictions + Leaderboard + Fan Chat */}
          <div className="space-y-5 lg:col-span-5 xl:col-span-4">
            {match && (
              <PredictionPanel
                matchId={match.id}
                scoreboard={scoreboard}
                myPredictions={myPredictions}
                onPredictionCreated={(pred) => setMyPredictions((prev) => [pred, ...prev])}
                onRequireAuth={() => navigate('/login')}
              />
            )}
            <Leaderboard entries={leaderboard} />
            {match && (
              <FanChat
                matchId={match.id}
                messages={chatMessages}
                onRequireAuth={() => navigate('/login')}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="mt-10 border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        Krikbuzz Live — Modular Monolith • Node.js + Express + Socket.IO + React + Tailwind + Grounded AI
      </footer>

      {match && <AskMatch matchId={match.id} />}
    </div>
  );
}
