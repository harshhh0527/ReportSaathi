"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import languages from "@/lib/languages.json";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Loader2,
  Sparkles,
} from "lucide-react";

interface AudioPlayerProps {
  speechText: string;
  languageCode: string;
  disabled?: boolean;
}

export function AudioPlayer({
  speechText,
  languageCode,
  disabled = false,
}: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isUsingBrowserTts, setIsUsingBrowserTts] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const currentLang = (
    languages as {
      code: string;
      englishName: string;
      nativeName: string;
      voice: unknown;
    }[]
  ).find((l) => l.code === languageCode);

  // Stop audio immediately when language or speech text changes, or on unmount
  const stopAllAudio = useCallback(() => {
    if (speakAbortRef.current) {
      speakAbortRef.current.abort();
      speakAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (isMountedRef.current) {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    }
  }, []);

  // Ensure audio is always stopped when AudioPlayer unmounts (e.g. during translation loading)
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopAllAudio();
    };
  }, [stopAllAudio]);

  useEffect(() => {
    stopAllAudio();
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl(null);
    setIsUsingBrowserTts(false);
    setVoiceNotice(null);
  }, [languageCode, speechText, stopAllAudio]);

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = Math.floor(secs % 60);
    return `${mins}:${remaining < 10 ? "0" : ""}${remaining}`;
  };

  // Play audio using browser Web Speech API fallback
  const playWithBrowserSpeech = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        setVoiceNotice(
          "Voice synthesis is not supported on this device/browser."
        );
        setIsLoading(false);
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = languageCode;
      utterance.rate = playbackSpeed;

      // Try finding installed voice for language
      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find((v) => v.lang === languageCode) ||
        voices.find((v) => v.lang.startsWith(languageCode.split("-")[0]));

      if (match) {
        utterance.voice = match;
      }

      utterance.onstart = () => {
        setIsPlaying(true);
        setIsLoading(false);
        setIsUsingBrowserTts(true);
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setProgress(100);
      };

      utterance.onerror = (e) => {
        console.warn("Browser Speech error:", e);
        setIsPlaying(false);
        setIsLoading(false);
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [languageCode, playbackSpeed]
  );

  // Play or Pause toggle
  const togglePlay = async () => {
    if (disabled || !speechText) return;

    if (isPlaying) {
      if (isUsingBrowserTts) {
        window.speechSynthesis?.pause();
      } else if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    // If browser TTS was paused, resume it
    if (isUsingBrowserTts && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
      return;
    }

    // If audio element already exists and loaded, play it
    if (audioRef.current && audioUrl) {
      audioRef.current.playbackRate = playbackSpeed;
      audioRef.current.play();
      setIsPlaying(true);
      return;
    }

    // Fetch from /api/speak
    if (speakAbortRef.current) {
      speakAbortRef.current.abort();
    }
    const controller = new AbortController();
    speakAbortRef.current = controller;

    setIsLoading(true);
    setVoiceNotice(null);

    try {
      const res = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: speechText,
          languageCode,
        }),
      });

      if (controller.signal.aborted || !isMountedRef.current) return;

      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("audio/mpeg")) {
        const blob = await res.blob();
        if (controller.signal.aborted || !isMountedRef.current) return;

        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        const audio = new Audio(url);
        audioRef.current = audio;
        audio.playbackRate = playbackSpeed;

        audio.onloadedmetadata = () => {
          if (controller.signal.aborted || !isMountedRef.current || audioRef.current !== audio) {
            audio.pause();
            return;
          }
          setDuration(audio.duration);
          setIsLoading(false);
          audio.play();
          setIsPlaying(true);
        };

        audio.ontimeupdate = () => {
          setCurrentTime(audio.currentTime);
          if (audio.duration) {
            setProgress((audio.currentTime / audio.duration) * 100);
          }
        };

        audio.onended = () => {
          setIsPlaying(false);
          setProgress(100);
        };
      } else {
        // Fallback response from server
        playWithBrowserSpeech(speechText);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return; // Intentionally aborted due to language switch or unmount
      }
      console.warn("Speech API error, falling back to browser TTS:", err);
      if (isMountedRef.current) {
        playWithBrowserSpeech(speechText);
      }
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const handleRestart = () => {
    stopAllAudio();
    togglePlay();
  };

  return (
    <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-3">
      {/* Speaking in info pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Volume2 className="w-4 h-4 text-sky-500 shrink-0" />
          <span>
            Speaking in:{" "}
            <span className="font-bold text-slate-900 dark:text-white">
              {currentLang?.nativeName} ({currentLang?.englishName})
            </span>
          </span>
        </div>
        {isUsingBrowserTts && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
            Device voice
          </span>
        )}
      </div>

      {/* Main player controls */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={disabled || isLoading || !speechText}
          onClick={togglePlay}
          className="flex items-center justify-center w-11 h-11 rounded-full bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          aria-label={isPlaying ? "Pause audio guidance" : "Play audio guidance"}
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          disabled={disabled || !speechText}
          onClick={handleRestart}
          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Restart from beginning"
          aria-label="Restart audio"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        {/* Progress bar */}
        <div className="flex-1 min-w-[140px] space-y-1">
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-sky-500 h-full rounded-full transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>{formatTime(currentTime)}</span>
            <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
          </div>
        </div>

        {/* Speed buttons */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold shrink-0">
          {[0.75, 1, 1.25].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSpeedChange(s)}
              className={`px-2 py-0.5 rounded-md text-[11px] transition-colors ${
                playbackSpeed === s
                  ? "bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {voiceNotice && (
        <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2">
          <VolumeX className="w-4 h-4 shrink-0" />
          <span>{voiceNotice}</span>
        </div>
      )}
    </div>
  );
}
