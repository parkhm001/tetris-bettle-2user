/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Web Audio API Retro Arcade Synthesizer
class SoundController {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    // Lazy initialisation to prevent console warnings on load
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (val) {
      this.initCtx();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private playTone(freqs: number[], duration: number, type: OscillatorType = 'sine', cascadeDelay = 0, volumeMultiplier = 1) {
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;

    const mainGain = this.ctx.createGain();
    mainGain.gain.setValueAtTime(0, this.ctx.currentTime);
    mainGain.gain.linearRampToValueAtTime(0.15 * volumeMultiplier, this.ctx.currentTime + 0.02);
    mainGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    mainGain.connect(this.ctx.destination);

    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * cascadeDelay);
      
      const oscGain = this.ctx.createGain();
      oscGain.gain.setValueAtTime(1 / freqs.length, this.ctx.currentTime);
      
      osc.connect(oscGain);
      oscGain.connect(mainGain);
      
      osc.start(this.ctx.currentTime + idx * cascadeDelay);
      osc.stop(this.ctx.currentTime + duration + idx * cascadeDelay);
    });
  }

  public playMove() {
    // Quick tick
    this.playTone([160], 0.05, 'triangle', 0, 0.4);
  }

  public playRotate() {
    // Quick sweep
    this.playTone([240], 0.08, 'sine', 0, 0.8);
    setTimeout(() => {
      this.playTone([360], 0.08, 'sine', 0, 0.8);
    }, 30);
  }

  public playHold() {
    this.playTone([320, 480], 0.12, 'sine', 0.02, 0.6);
  }

  public playLand() {
    this.playTone([90], 0.1, 'triangle', 0, 0.8);
  }

  public playHardDrop() {
    this.playTone([120, 80], 0.15, 'sawtooth', 0.02, 0.5);
  }

  public playLineClear() {
    // Retro chord ascending
    this.playTone([261.63, 329.63, 392.00, 523.25], 0.35, 'sine', 0.05, 1.2);
  }

  public playTetris() {
    // Epic fan fare
    this.playTone([523.25, 659.25, 783.99, 1046.50], 0.5, 'square', 0.06, 1.0);
    // Extra bass rumble
    setTimeout(() => {
      this.playTone([130, 260], 0.4, 'sawtooth', 0, 0.8);
    }, 100);
  }

  public playAttack() {
    // Metallic crash
    this.playTone([100, 150, 180, 220], 0.3, 'sawtooth', 0.01, 1.0);
  }

  public playItemGet() {
    // Shiny bubble sound
    this.playTone([440, 554.37, 659.25, 880], 0.25, 'sine', 0.03, 1.0);
  }

  public playItemUse() {
    // Laser drop frequency modulation
    if (!this.enabled) return;
    this.initCtx();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, this.ctx.currentTime + 0.35);

    gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.18, this.ctx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.35);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.35);
  }

  public playGameOver() {
    this.playTone([196, 146, 98], 0.6, 'sawtooth', 0.15, 1.0);
  }

  public playVictory() {
    // Happy triumphant ditty
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.50];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone([freq], 0.12, 'square', 0, 0.7);
      }, idx * 100);
    });
  }

  public playStart() {
    const notes = [261.63, 329.63, 392.00, 523.25];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone([freq], 0.1, 'sine', 0, 0.8);
      }, idx * 70);
    });
  }
}

export const audio = new SoundController();
