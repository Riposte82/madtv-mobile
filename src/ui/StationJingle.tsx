import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/GameProvider';

// A two-voice station ident, synthesized only on explicit playback.
const phrase = [62, 69, 73, 71, 66, 69, 76, 74];

export function StationJingle() {
  const { t } = useGame();
  const audio = useRef<AudioContext | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const stop = () => {
      if (audio.current) void audio.current.close();
      audio.current = null;
      setPlaying(false);
    };
    document.addEventListener('visibilitychange', stop);
    return () => {
      document.removeEventListener('visibilitychange', stop);
      if (audio.current) void audio.current.close();
      audio.current = null;
    };
  }, []);

  const play = async () => {
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      setPlaying(true);
      await ctx.resume();
      if (ctx !== audio.current) return;
      const start = ctx.currentTime + 0.02;
      for (const [i, pitch] of phrase.entries()) {
        for (const voice of [0, 1]) {
          const note = ctx.createOscillator();
          const volume = ctx.createGain();
          const at = start + i * 0.16 + voice * 0.07;
          const end = at + (i === phrase.length - 1 ? 0.45 : 0.21);
          note.type = voice ? 'sine' : 'triangle';
          note.frequency.value = 440 * 2 ** ((pitch - 69) / 12 - voice);
          volume.gain.setValueAtTime(0, at);
          volume.gain.linearRampToValueAtTime(0.06, at + 0.015);
          volume.gain.exponentialRampToValueAtTime(0.0001, end);
          note.connect(volume).connect(ctx.destination);
          if (i === phrase.length - 1 && voice) note.onended = () => {
            if (audio.current !== ctx) return;
            void ctx.close();
            audio.current = null;
            setPlaying(false);
          };
          note.start(at);
          note.stop(end);
        }
      }
    } catch {
      if (audio.current) void audio.current.close();
      audio.current = null;
      setFailed(true);
    }
  };

  return <button type="button" className="btn" disabled={playing || failed} onClick={play}>
    {t(failed ? 'sound.unavailable' : 'sound.play')}
  </button>;
}
