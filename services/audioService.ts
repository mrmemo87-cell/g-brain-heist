// Audio Service for managing game sound effects
// All audio files are located in /public/sounds/

import { feelGameCue } from '../src/native/effects/gameFeedback';
type SoundEffect = 
  | 'achievement'  // Achievement unlocked (special fanfare)
  | 'activate'      // Item activation sound
  | 'bg'           // Background music
  | 'buy'          // Shop purchase sound
  | 'collect'      // Reward collection sound
  | 'correct'      // Correct answer sound
  | 'hack_fail'    // Failed hack attempt
  | 'hack_win'     // Successful hack
  | 'level_up'     // Level up celebration
  | 'notification' // Generic notification ping
  | 'tada'         // General success sound
  | 'wrong';       // Wrong answer sound

// Export SoundEffect type for external use
export type { SoundEffect };

class AudioManager {
  private sounds: Map<SoundEffect, HTMLAudioElement> = new Map();
  private audioEnabled: boolean = true;
  private bgMusic: HTMLAudioElement | null = null;
  private bgMusicEnabled: boolean = false;
  private hasUserInteracted: boolean = false;
  private readonly isBrowserRuntime: boolean = typeof window !== 'undefined' && typeof document !== 'undefined';
  private readonly hasLocalStorage: boolean = typeof localStorage !== 'undefined';
  private readonly hasAudioConstructor: boolean = typeof Audio !== 'undefined';

  constructor() {
    if (!this.isBrowserRuntime) {
      this.audioEnabled = false;
      this.bgMusicEnabled = false;
      return;
    }

    // Load audio enabled state from localStorage (default: true)
    const savedAudioState = this.hasLocalStorage ? localStorage.getItem('gbh_audio_enabled') : null;
    this.audioEnabled = savedAudioState !== 'false'; // Default to true
    
    const savedBgMusicState = this.hasLocalStorage ? localStorage.getItem('gbh_bg_music_enabled') : null;
    // Default to false so pages never start with background music automatically
    this.bgMusicEnabled = savedBgMusicState === 'true';
    
    this.preloadSounds();
    this.setupUserInteractionListener();
  }

  private setupUserInteractionListener() {
    if (!this.isBrowserRuntime) return;

    const handleInteraction = () => {
      if (!this.hasUserInteracted) {
        this.hasUserInteracted = true;
        // IELTS pages never play these effects, so a learner there does not pay for them.
        if (!/^\/ielts(\/|$|-)/.test(window.location.pathname)) this.warm();
        // Remove listeners after first interaction
        document.removeEventListener('click', handleInteraction);
        document.removeEventListener('touchstart', handleInteraction);
        document.removeEventListener('keydown', handleInteraction);
      }
    };

    document.addEventListener('click', handleInteraction);
    document.addEventListener('touchstart', handleInteraction);
    document.addEventListener('keydown', handleInteraction);
  }

  private preloadSounds() {
    if (!this.hasAudioConstructor) return;

    // Map of sound effects to their file paths (some share files)
    // Answers, wins and celebrations use the shared Brains Heist sound set (public/sounds/mascot),
    // so the website, the app and IELTS all sound the same.
    const soundFileMap: Record<SoundEffect, string> = {
      'achievement': 'mascot/lesson-complete',
      'activate': 'activate',
      'bg': 'bg',
      'buy': 'buy',
      'collect': 'collect',
      'correct': 'mascot/correct',
      'hack_fail': 'mascot/wrong',
      'hack_win': 'mascot/battle-win',
      'level_up': 'level_up',
      'notification': 'notification',
      'tada': 'mascot/lesson-complete',
      'wrong': 'mascot/wrong'
    };

    // Nothing is downloaded here. Every visitor used to fetch all thirteen files (about 880 kB) while the first page
    // was still loading, IELTS learners included, who never hear them. The files are now fetched by `warm()`: after
    // the first tap outside IELTS, or the first time a sound is asked for.
    (Object.entries(soundFileMap) as [SoundEffect, string][]).forEach(([sound, file]) => {
      const audio = new Audio();
      audio.preload = 'none';
      audio.src = `/sounds/${file}.mp3`;
      this.sounds.set(sound, audio);
    });

    // Separate handling for background music
    this.bgMusic = new Audio();
    this.bgMusic.preload = 'none';
    this.bgMusic.src = '/sounds/bg.mp3';
    this.bgMusic.loop = true;
    this.bgMusic.volume = 0.3; // Lower volume for background music
    
  }

  private warmed = false;
  /** Fetch the short effects so they play without a gap. Background music is fetched only when it is switched on. */
  private warm() {
    if (this.warmed || !this.hasAudioConstructor || !this.audioEnabled) return;
    this.warmed = true;
    this.sounds.forEach((audio, sound) => {
      if (sound === 'bg') return;
      audio.preload = 'auto';
      // Setting the address again starts the download; it is the same step a new Audio(address) takes.
      audio.src = audio.src;
    });
  }

  play(sound: SoundEffect) {
    if (sound !== 'bg') this.warm();
    if (sound !== 'bg' && this.isBrowserRuntime) feelGameCue(sound); // phone vibration in the app; no-op on the website
    if (!this.audioEnabled || sound === 'bg') return;
    
    const audio = this.sounds.get(sound);
    if (audio) {
      // Clone the audio to allow overlapping sounds
      const soundClone = audio.cloneNode() as HTMLAudioElement;
      soundClone.volume = 0.5;
      soundClone.play().catch(err => {
        console.warn(`Failed to play sound ${sound}:`, err);
      });
    }
  }

  playBackgroundMusic() {
    if (!this.bgMusicEnabled || !this.bgMusic || !this.hasUserInteracted) return;
    // The IELTS area is a study space: the game soundtrack never plays there.
    if (isQuietMusicPath()) return;
    
    this.bgMusic.play().catch(err => {
      console.warn('Failed to play background music (autoplay blocked):', err);
    });
  }

  stopBackgroundMusic() {
    if (this.bgMusic) {
      this.bgMusic.pause();
      this.bgMusic.currentTime = 0;
    }
  }

  setAudioEnabled(enabled: boolean) {
    this.audioEnabled = enabled;
    if (this.hasLocalStorage) {
      localStorage.setItem('gbh_audio_enabled', enabled.toString());
    }
    
    if (!enabled) {
      this.stopBackgroundMusic();
    } else if (this.bgMusicEnabled && this.hasUserInteracted) {
      this.playBackgroundMusic();
    }
  }

  setBgMusicEnabled(enabled: boolean) {
    this.bgMusicEnabled = enabled;
    if (this.hasLocalStorage) {
      localStorage.setItem('gbh_bg_music_enabled', enabled.toString());
    }
    
    if (enabled && this.audioEnabled && this.hasUserInteracted) {
      this.playBackgroundMusic();
    } else {
      this.stopBackgroundMusic();
    }
  }

  isAudioEnabled(): boolean {
    return this.audioEnabled;
  }

  isBgMusicEnabled(): boolean {
    return this.bgMusicEnabled;
  }
}

/** Paths where the game soundtrack must stay silent (IELTS study area). */
export function isQuietMusicPath(pathname?: string): boolean {
  const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
  return path === '/ielts' || path.startsWith('/ielts/') || path.startsWith('/ielts-prep');
}

// Export singleton instance
export const audioService = new AudioManager();

// Entering the IELTS area stops any soundtrack that was already playing.
if (typeof window !== 'undefined') {
  const stopIfQuiet = () => {
    if (isQuietMusicPath()) audioService.stopBackgroundMusic();
  };
  window.addEventListener('bh:routechange', stopIfQuiet);
  window.addEventListener('popstate', stopIfQuiet);
}

// Expose methods for IELTS pages to control music
export const stopBackgroundMusic = () => audioService.stopBackgroundMusic();
export const resumeBackgroundMusic = () => {
  if (audioService.isBgMusicEnabled() && audioService.isAudioEnabled()) {
    audioService.playBackgroundMusic();
  }
};
