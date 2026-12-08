import { useEffect, useRef, useState } from "react";

const PLAYLIST_ID = "PLEy_-OzyS_Dc";
const playlistUrl = `https://music.youtube.com/playlist?list=${PLAYLIST_ID}`;
const localFile = window.location.protocol === "file:";
const monogramUrl = `${import.meta.env.BASE_URL}purplechess-monogram.png`;
const wordmarkUrl = `${import.meta.env.BASE_URL}purplechess-wordmark.png`;
const outputVolume = (position: number) => Math.round(100 * (position / 100) ** 1.35);
const spectrumBars = Array.from({ length: 48 }, (_, index) => {
  const noise = (salt: number) => {
    const sample = Math.sin((index + 1) * 78.233 + salt * 12.9898) * 43758.5453;
    return sample - Math.floor(sample);
  };
  return {
    angle: index * 7.5 + (noise(1) - .5) * 4,
    length: 10 + noise(2) * 26,
    width: 1.5 + noise(3) * 2.5,
    delay: -(noise(4) * 2450),
    duration: 650 + noise(5) * 1800,
    motion: noise(6) > .55 ? "spectrum-rise" : "spectrum-drift",
  };
});

type Track = {
  id: string;
  title: string;
  artist: string;
  length: string;
};

type YouTubePlayer = {
  cuePlaylist: (videos: string[] | { list: string; listType: "playlist" }) => void;
  getIframe: () => HTMLIFrameElement;
  destroy: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlaylist: () => string[] | undefined;
  getPlaylistIndex: () => number;
  getVideoUrl: () => string;
  loadPlaylist: (options: { playlist: string[]; index: number }) => void;
  nextVideo: () => void;
  pauseVideo: () => void;
  playVideo: () => void;
  playVideoAt: (index: number) => void;
  previousVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setLoop: (loop: boolean) => void;
  setShuffle: (shuffle: boolean) => void;
  setVolume: (volume: number) => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          height: string;
          width: string;
          playerVars: Record<string, string | number>;
          events: {
            onReady: (event: { target: YouTubePlayer }) => void;
            onStateChange: (event: { data: number; target: YouTubePlayer }) => void;
            onError: () => void;
            onAutoplayBlocked: () => void;
          };
        },
      ) => YouTubePlayer;
      PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const queue: Track[] = [
  { id: "Qigj7iAkVqc", title: "Earth", artist: "Release - Topic", length: "3:54" },
  { id: "01k6ji1vOFA", title: "Linked", artist: "Jim Yosef", length: "3:44" },
  { id: "5EqNdzmJdCU", title: "Hellcat", artist: "Desmeon", length: "3:46" },
  { id: "DY7XljLkjJ4", title: "Sky High", artist: "Elektronomia", length: "3:57" },
  { id: "bSdnOdmDtvQ", title: "Invincible", artist: "DEAF KEV", length: "4:40" },
  { id: "t5ocorAnGV8", title: "Blank", artist: "Disfigure - Topic", length: "3:29" },
  { id: "BItYAkiu3fY", title: "My Heart", artist: "Different Heaven", length: "4:28" },
  { id: "-d7yUp03nX0", title: "Firefly", artist: "Jim Yosef", length: "4:17" },
  { id: "xm2vmFucZj0", title: "High", artist: "JPB", length: "3:12" },
  { id: "xEWWdsM6CIg", title: "Popsicle", artist: "LFZ - Topic", length: "4:26" },
  { id: "3guL5bGJ_zY", title: "Nekozilla", artist: "Different Heaven", length: "2:47" },
  { id: "So772-l0Gd0", title: "Eclipse", artist: "Jim Yosef", length: "3:56" },
  { id: "xQ5UjixgSY0", title: "Energy", artist: "Elektronomia", length: "3:19" },
  { id: "DCAMcC9VxfE", title: "Limitless", artist: "Elektronomia", length: "4:05" },
  { id: "uFbiEKwcNgg", title: "Fire", artist: "Elektronomia", length: "3:10" },
  { id: "brvNl3m1gPo", title: "Rollercoaster", artist: "Elektronomia", length: "3:41" },
  { id: "TrqObE57shk", title: "Megalovania", artist: "Carameii", length: "4:18" },
  { id: "jOgjcOMnjjs", title: "Xenogenesis", artist: "TheFatRat", length: "3:54" },
  { id: "QOs8GRXQ85M", title: "1984", artist: "LFZ - Topic", length: "6:10" },
  { id: "H6zKY05tm1A", title: "Origin", artist: "TheFatRat", length: "2:03" },
  { id: "UxyTxj3Y0Jo", title: "Epic", artist: "TheFatRat", length: "3:01" },
  { id: "jFVn43lnNg0", title: "Entropy", artist: "Distrion - Topic", length: "3:25" },
  { id: "NmQAW7VtSHc", title: "On the Run", artist: "Timecop1983", length: "5:01" },
  { id: "eZQBNunmYkI", title: "Ark", artist: "Star Party - Topic", length: "3:01" },
  { id: "uMqkloIfD2s", title: "Time Lapse", artist: "TheFatRat", length: "3:06" },
];

function getCurrentVideoId(player: YouTubePlayer) {
  const url = player.getVideoUrl();
  if (url) {
    const id = new URL(url, "https://www.youtube.com").searchParams.get("v");
    if (id) return id;
  }
  return player.getPlaylist()?.[player.getPlaylistIndex()];
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}

function Icon({
  name,
  size = 20,
}: {
  name: "play" | "pause" | "next" | "previous" | "shuffle" | "repeat" | "volume" | "external";
  size?: number;
}) {
  const paths = {
    play: <path d="m8 5 11 7-11 7V5Z" />,
    pause: <><path d="M8 5v14" /><path d="M16 5v14" /></>,
    next: <><path d="m6 5 9 7-9 7V5Z" /><path d="M18 5v14" /></>,
    previous: <><path d="m18 5-9 7 9 7V5Z" /><path d="M6 5v14" /></>,
    shuffle: <><path d="M3 7h3c4 0 5 10 9 10h6" /><path d="m18 14 3 3-3 3" /><path d="M3 17h3c1.4 0 2.5-1.2 3.5-2.8" /><path d="M14.5 9.8C15.5 8.2 16.5 7 18 7h3" /><path d="m18 4 3 3-3 3" /></>,
    repeat: <><path d="m17 2 4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="m7 22-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></>,
    volume: <><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>,
    external: <><path d="M14 4h6v6" /><path d="m20 4-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></>,
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function App() {
  const playerMountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const [liveTracks, setLiveTracks] = useState<Track[] | null>(null);
  const tracks = liveTracks ?? queue;
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(72);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  useEffect(() => {
    if (localFile) return;
    let cancelled = false;
    const fail = () => {
      if (cancelled) return;
      setHasError(true);
      setIsPlaying(false);
    };
    const timeout = window.setTimeout(fail, 12000);
    let script: HTMLScriptElement | null = null;
    let playlistTimer: number | undefined;
    let loadingPlaylist = false;
    const fallback = (target: YouTubePlayer) => {
      if (cancelled || !loadingPlaylist) return;
      loadingPlaylist = false;
      window.clearInterval(playlistTimer);
      target.cuePlaylist(queue.map(track => track.id));
      setIsReady(true);
    };

    const createPlayer = () => {
      if (cancelled || !window.YT?.Player || !playerMountRef.current || playerRef.current) return;
      const mount = document.createElement("div");
      playerMountRef.current.replaceChildren(mount);
      playerRef.current = new window.YT.Player(mount, {
        width: "320",
        height: "200",
        playerVars: {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            window.clearTimeout(timeout);
            target.getIframe().tabIndex = -1;
            target.setVolume(outputVolume(volume));
            setHasError(false);
            loadingPlaylist = true;
            target.cuePlaylist({ list: PLAYLIST_ID, listType: "playlist" });
            const deadline = Date.now() + 6000;
            playlistTimer = window.setInterval(() => {
              const ids = target.getPlaylist();
              if (ids?.length) {
                loadingPlaylist = false;
                window.clearInterval(playlistTimer);
                setLiveTracks(ids.map((id, index) => queue.find(track => track.id === id) ??
                  { id, title: `Track ${index + 1}`, artist: "YouTube Music", length: "—" }));
                setIsReady(true);
              } else if (Date.now() >= deadline) fallback(target);
            }, 200);
          },
          onStateChange: ({ data, target }) => {
            const playing = data === window.YT?.PlayerState.PLAYING;
            setIsPlaying(playing);
            if (playing || data === window.YT?.PlayerState.PAUSED) {
              if (playing) setHasError(false);
              const id = getCurrentVideoId(target);
              if (id) setActiveId(id);
              setCurrentTime(target.getCurrentTime() || 0);
              setDuration(target.getDuration() || 0);
            }
          },
          onError: () => {
            if (loadingPlaylist && playerRef.current) fallback(playerRef.current);
            else fail();
          },
          onAutoplayBlocked: fail,
        },
      });
    };

    if (window.YT?.Player) {
      createPlayer();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]',
      );
      window.onYouTubeIframeAPIReady = createPlayer;
      script = existingScript;
      if (!script) {
        script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("error", fail);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.clearInterval(playlistTimer);
      script?.removeEventListener("error", fail);
      if (window.onYouTubeIframeAPIReady === createPlayer) delete window.onYouTubeIframeAPIReady;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      setCurrentTime(player.getCurrentTime() || 0);
      setDuration(player.getDuration() || 0);
      if (isPlaying) {
        const id = getCurrentVideoId(player);
        if (id) setActiveId(id);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isReady, isPlaying]);

  const togglePlay = () => {
    if (!isReady || !playerRef.current) return;
    if (isPlaying) playerRef.current.pauseVideo();
    else playerRef.current.playVideo();
  };

  const changeTrack = (direction: "next" | "previous") => {
    if (!isReady || !playerRef.current) return;
    if (direction === "next") playerRef.current.nextVideo();
    else playerRef.current.previousVideo();
  };

  const chooseTrack = (index: number) => {
    const track = tracks[index];
    if (localFile) {
      setActiveId(track.id);
      return;
    }
    const player = playerRef.current;
    if (!isReady || !player) return;
    const playbackIndex = player.getPlaylist()?.indexOf(track.id) ?? -1;
    setHasError(false);
    setActiveId(track.id);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    if (playbackIndex >= 0) {
      player.playVideoAt(playbackIndex);
    } else {
      player.loadPlaylist({ playlist: tracks.map(item => item.id), index });
      player.setShuffle(shuffle);
      player.setLoop(repeat);
    }
  };

  const updateVolume = (value: number) => {
    setVolume(value);
    playerRef.current?.setVolume(outputVolume(value));
  };

  const toggleShuffle = () => {
    const next = !shuffle;
    setShuffle(next);
    playerRef.current?.setShuffle(next);
  };

  const toggleRepeat = () => {
    const next = !repeat;
    setRepeat(next);
    playerRef.current?.setLoop(next);
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const activeTrack = tracks.findIndex(track => track.id === activeId);
  const currentTrack = tracks[activeTrack] ?? (localFile ? undefined : tracks[0]);

  return (
    <main className="site-shell">
      <header className="hero" id="top">
        <div className="hero-copy">
          <h1 className="hero-brand">
            <img className="hero-monogram" src={monogramUrl} alt="" />
            <img className="hero-wordmark" src={wordmarkUrl} alt="PurpleChess" />
          </h1>
        </div>

      </header>

      <section className="synth-deck" aria-label="Music player">
        <div className="art-column">
          <div className={`album-art ${isPlaying ? "is-playing" : ""}`}>
            <div className="deck-visual" aria-hidden="true">
              <div className="grid-plane" />
              <svg className="deck-spectrum" viewBox="0 0 240 240" focusable="false">
                <circle cx="120" cy="120" r="77" fill="none" stroke="#67418a" />
                {spectrumBars.map(bar => (
                  <g key={bar.angle} transform={`rotate(${bar.angle} 120 120)`}>
                    <line className={`spectrum-bar ${bar.motion}`} x1="120" x2="120" y1="38" y2={38 - bar.length}
                      strokeWidth={bar.width} style={{ animationDelay: `${bar.delay}ms`, animationDuration: `${bar.duration}ms` }} />
                  </g>
                ))}
              </svg>
              <div className="logo-wrap"><img src={monogramUrl} alt="" /></div>
            </div>
            <div className="deck-info">
              <span className="deck-index">{activeTrack < 0 ? `${tracks.length} TRACKS` : `TRACK ${String(activeTrack + 1).padStart(2, "0")} / ${tracks.length}`}</span>
              <div className="deck-track" key={currentTrack?.id}>
                <h2>{currentTrack?.title ?? "Pick a song"}</h2>
                <p>{currentTrack?.artist ?? "Choose a track from the queue below."}</p>
              </div>
              <span className="deck-status" role="status"><i /> {localFile ? activeId ? "Opened on YouTube" : "Local file" : hasError ? "Stream unavailable" : !isReady ? "Connecting" : isPlaying ? "On air" : currentTime > 0 ? "Paused" : "Ready to play"}</span>
            </div>
            <div className="youtube-player" aria-hidden="true"><div ref={playerMountRef} /></div>
            {hasError && currentTrack && (
              <a className="player-error" href={`https://www.youtube.com/watch?v=${currentTrack.id}`} target="_blank" rel="noreferrer">
                Playback unavailable here. Open this track on YouTube <Icon name="external" size={16} />
              </a>
            )}
          </div>
        </div>
      <div className="player-panel">
        {localFile ? (
          <div className="col-span-full flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="text-sm text-[#d2b9e2]">Songs open in a YouTube tab. Return here to choose another. In-page playback requires a hosted page.</p>
            <a className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#e9befa] underline" href={playlistUrl} target="_blank" rel="noreferrer">
              Open in YouTube Music <Icon name="external" size={16} />
            </a>
          </div>
        ) : <>
        <div className="player-center">
          <div className="transport">
            <button className={shuffle ? "active" : ""} onClick={toggleShuffle} disabled={!isReady} aria-label="Toggle shuffle" aria-pressed={shuffle}><Icon name="shuffle" size={17} /></button>
            <button onClick={() => changeTrack("previous")} disabled={!isReady} aria-label="Previous track"><Icon name="previous" /></button>
            <button className={`play-button${isPlaying ? " active" : ""}`} onClick={togglePlay} disabled={!isReady} aria-label={isPlaying ? "Pause" : "Play"}>
              <Icon name={isPlaying ? "pause" : "play"} size={25} />
            </button>
            <button onClick={() => changeTrack("next")} disabled={!isReady} aria-label="Next track"><Icon name="next" /></button>
            <button className={repeat ? "active" : ""} onClick={toggleRepeat} disabled={!isReady} aria-label="Toggle repeat" aria-pressed={repeat}><Icon name="repeat" size={17} /></button>
          </div>
          <div className="timeline">
            <span>{formatTime(currentTime)}</span>
            <input
              className="deck-seek"
              type="range"
              min={0}
              max={duration || 1}
              step="any"
              value={Math.min(currentTime, duration)}
              disabled={!isReady || duration === 0}
              onChange={(event) => {
                const seconds = event.currentTarget.valueAsNumber;
                playerRef.current?.seekTo(seconds, true);
                setCurrentTime(seconds);
              }}
              aria-label="Seek in track"
              aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
              style={{ backgroundImage: `linear-gradient(90deg, var(--pc-pink) ${Math.min(progress, 100)}%, #49335d ${Math.min(progress, 100)}%)` }}
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="volume">
          <Icon name="volume" size={18} />
          <input className="deck-seek" type="range" min="0" max="100" value={volume} onChange={(event) => updateVolume(Number(event.target.value))} aria-label="Volume" aria-valuetext={`${outputVolume(volume)}% output`} style={{ backgroundImage: `linear-gradient(90deg, var(--pc-pink) ${volume}%, #49335d ${volume}%)` }} />
          <span>{outputVolume(volume)}%</span>
        </div>
        </>}
      </div>
      </section>

      <section className="queue-section">
        <div className="section-heading">
          <div>
            <p className="text-sm text-[#d2b9e2]">{tracks.length} tracks · {localFile ? "Saved queue" : liveTracks ? "YouTube Music playlist" : isReady ? "Saved queue · live playlist unavailable" : "Checking YouTube Music…"}</p>
            <h2>THE QUEUE</h2>
          </div>
          <a href={playlistUrl} target="_blank" rel="noreferrer">
            VIEW ON YOUTUBE MUSIC <Icon name="external" size={16} />
          </a>
        </div>
        <ol className="track-list">
          {tracks.map((track, index) => {
            const content = <>
              <span className="track-number">{activeTrack === index && isPlaying ? "▶" : String(index + 1).padStart(2, "0")}</span>
              <span className="track-cover">
                <img src={`https://i.ytimg.com/vi/${track.id}/mqdefault.jpg`} alt="" loading="lazy" onError={event => { event.currentTarget.hidden = true; }} />
              </span>
              <span className="track-title">{track.title}<small>{track.artist}</small></span>
              <span className="track-length">{track.length}</span>
            </>;
            return <li key={`${track.id}-${index}`}>{localFile ? (
              <a className={`track-row ${activeTrack === index ? "selected" : ""}`} aria-current={activeTrack === index ? "true" : undefined} onClick={() => chooseTrack(index)} href={`https://www.youtube.com/watch?v=${track.id}`} target="_blank" rel="noreferrer">{content}</a>
            ) : (
              <button className={`track-row ${activeTrack === index ? "selected" : ""}`} aria-current={activeTrack === index ? "true" : undefined} onClick={() => chooseTrack(index)} disabled={!isReady}>{content}</button>
            )}</li>;
          })}
        </ol>
      </section>

      <footer>
        <img src={wordmarkUrl} alt="Purplechess" />
        <p>MUSIC FOR THE ENDGAME.</p>
        <p>STREAMED VIA YOUTUBE</p>
      </footer>
    </main>
  );
}
