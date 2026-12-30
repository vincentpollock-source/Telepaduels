    const AUDIO_PREFS_KEY = 'telepaduells_audio_v1';
    const SFX = {
      ctx: null,
      enabled: true,
      masterVol: 1.0,
      sfxVol: 1.0,
      noiseBuf: null,
      limiter: null,
      masterGain: null,
      sfxGain: null,
      limiterCtx: null,
      lastPlayed: {},
      loadPrefs() {
        try {
          const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(AUDIO_PREFS_KEY) : null;
          if (!raw) return;
          const p = JSON.parse(raw);
          if (typeof p.masterVol === 'number') this.masterVol = Math.max(0, Math.min(1, p.masterVol));
          if (typeof p.sfxVol === 'number') this.sfxVol = Math.max(0, Math.min(1, p.sfxVol));
          if (typeof p.sfxEnabled === 'boolean') this.enabled = p.sfxEnabled;
          if (typeof BGM !== 'undefined') {
            if (typeof p.bgmVol === 'number') BGM.volume = Math.max(0, Math.min(1, p.bgmVol));
            if (typeof p.bgmEnabled === 'boolean') BGM.enabled = p.bgmEnabled;
          }
        } catch (e) {}
      },
      savePrefs() {
        try {
          if (typeof localStorage === 'undefined') return;
          window.tdSafeStorageSet(AUDIO_PREFS_KEY, JSON.stringify({
            masterVol: this.masterVol,
            sfxVol: this.sfxVol,
            sfxEnabled: this.enabled,
            bgmVol: typeof BGM !== 'undefined' ? BGM.volume : 0.75,
            bgmEnabled: typeof BGM !== 'undefined' ? BGM.enabled : true
          }));
        } catch (e) {}
      },
      applyGains() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.masterVol, t, 0.015);
        if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVol, t, 0.015);
        if (typeof BGM !== 'undefined' && BGM.masterGain) {
          BGM.masterGain.gain.setTargetAtTime(BGM.volume, t, 0.015);
        }
      },
      init() {
        if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          try {
            // 'playback' latencyHint allocates a larger hardware buffer to prevent Bluetooth A2DP underruns/crackling
            this.ctx = new AudioCtx({ latencyHint: 'playback' });
          } catch (e) {
            this.ctx = new AudioCtx();
          }
        }
        if (this.ctx && this._stateBoundCtx !== this.ctx && !(typeof OfflineAudioContext !== 'undefined' && this.ctx instanceof OfflineAudioContext)) {
          this._stateBoundCtx = this.ctx;
          this.ctx.onstatechange = () => {
            if (!this.ctx) return;
            if (this.ctx.state === 'running') {
              if (typeof BGM !== 'undefined' && BGM.playing) {
                BGM.nextNoteTime = 0;
              }
            } else if ((this.ctx.state === 'interrupted' || this.ctx.state === 'suspended') && typeof document !== 'undefined' && !document.hidden) {
              if (this.enabled || (typeof BGM !== 'undefined' && BGM.enabled && BGM.playing)) {
                this.ctx.resume().catch(() => {});
              }
            }
          };
        }
        if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') && !(typeof OfflineAudioContext !== 'undefined' && this.ctx instanceof OfflineAudioContext)) {
          this.ctx.resume().catch(() => {});
        }
        if (this.ctx && !this.noiseBuf) {
          const len = Math.floor(this.ctx.sampleRate * 1.0);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
          this.noiseBuf = buf;
        }
      },
      runWhenReady(fn) {
        if (EngineBridge.headless || !this.enabled || typeof fn !== 'function') return;
        this.init();
        if (!this.ctx) return;
        const isOffline = (typeof OfflineAudioContext !== 'undefined' && this.ctx instanceof OfflineAudioContext);
        if (!isOffline && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          const queuedAt = Date.now();
          this.ctx.resume().then(() => {
            if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
            // Drop stale cues if audio was unlocked much later, but play immediately on fast Firefox resume
            if (Date.now() - queuedAt > 650) return;
            try { fn.call(this); } catch (e) {}
          }).catch(() => {});
          return;
        }
        try { fn.call(this); } catch (e) {}
      },
      shouldDebounce(type, minMs = 45) {
        const useAudioClock = !!(this.ctx && this.ctx.state === 'running' && this.ctx.currentTime > 0);
        const nowMs = useAudioClock ? (this.ctx.currentTime * 1000) : performance.now();
        const prev = this.lastPlayed[type];
        if (prev !== undefined) {
          const delta = nowMs - prev;
          // Under Firefox privacy.reduceTimerPrecision / RFP, quantized clocks can return delta === 0;
          // only suppress genuine rapid duplicates when using the hardware audio clock or positive delta.
          if (delta >= 0 && delta < minMs && (useAudioClock || delta > 0)) {
            return true;
          }
        }
        this.lastPlayed[type] = nowMs;
        return false;
      },
      getOut() {
        if (!this.ctx) return null;
        if (!this.limiter || this.limiterCtx !== this.ctx) {
          this.limiterCtx = this.ctx;
          const t = this.ctx.currentTime;
          // Studio Mastering Chain: 28Hz Sub-HP -> Transparent Master Limiter -> Headroom Trim -> Master Gain
          // Single-stage master dynamics keeps Bluetooth audio-thread CPU & latency low while preventing clipping
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(28, t);
          hp.Q.setValueAtTime(0.7, t);

          const peak = this.ctx.createDynamicsCompressor();
          peak.threshold.setValueAtTime(-8, t);
          peak.knee.setValueAtTime(12, t);
          peak.ratio.setValueAtTime(8, t);
          peak.attack.setValueAtTime(0.005, t);
          peak.release.setValueAtTime(0.12, t);

          // Calibrated master headroom trim (0.82) prevents mobile/Bluetooth speaker DAC clipping crackles
          const headroom = this.ctx.createGain();
          headroom.gain.setValueAtTime(0.82, t);

          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.masterVol, t);
          hp.connect(peak);
          peak.connect(headroom);
          headroom.connect(this.masterGain);
          this.masterGain.connect(this.ctx.destination);

          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.setValueAtTime(this.sfxVol, t);
          this.sfxGain.connect(hp);

          // Dedicated Telepastone animation attenuation bus (-6 dB) so throws/clashes sit cleanly in the mix
          this.telepaGain = this.ctx.createGain();
          this.telepaGain.gain.setValueAtTime(0.50, t);
          this.telepaGain.connect(this.sfxGain);

          // Shared subtle stereo space send for crystalline SFX cohesion
          const spIn = this.ctx.createGain();
          const spDel = this.ctx.createDelay(0.6);
          spDel.delayTime.setValueAtTime(0.19, t);
          const spFilt = this.ctx.createBiquadFilter();
          spFilt.type = 'lowpass';
          spFilt.frequency.setValueAtTime(2200, t);
          const spFb = this.ctx.createGain();
          spFb.gain.setValueAtTime(0.22, t);
          const spWet = this.ctx.createGain();
          spWet.gain.setValueAtTime(0.24, t);
          spIn.connect(spDel);
          spDel.connect(spFilt);
          spFilt.connect(spFb);
          spFb.connect(spDel);
          spFilt.connect(spWet);
          spWet.connect(this.sfxGain);
          this.spaceIn = spIn;

          this.masterHp = hp;
          this.glueComp = peak;
          this.limiter = hp;
        }
        return this.limiter;
      },
      getSfxOut() {
        this.getOut();
        return this.sfxGain || this.limiter || (this.ctx ? this.ctx.destination : null);
      },
      getTelepaOut() {
        this.getOut();
        return this.telepaGain || this.sfxGain || this.limiter || (this.ctx ? this.ctx.destination : null);
      },
      getSpaceOut() {
        this.getOut();
        return this.spaceIn || null;
      },
      getKeyFreq(deg = 0, oct = 1) {
        if (typeof BGM !== 'undefined' && typeof BGM.scaleFreq === 'function' && typeof BGM.getCurrentTrack === 'function') {
          try { return BGM.scaleFreq(BGM.getCurrentTrack(), deg, oct); } catch (e) {}
        }
        const base = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
        return base[((deg % base.length) + base.length) % base.length] * Math.pow(2, oct - 1);
      },
      nextComboDeg() {
        const nowMs = performance.now();
        if (!this._comboAt || nowMs - this._comboAt > 2400) this._comboIdx = 0;
        else this._comboIdx = Math.min(5, (this._comboIdx || 0) + 1);
        this._comboAt = nowMs;
        const ladder = [0, 2, 4, 5, 7, 9];
        return ladder[this._comboIdx];
      },
      cleanupOnEnd(osc, nodes) {
        osc.onended = () => {
          for (const n of nodes) {
            try { n.disconnect(); } catch (e) {}
          }
        };
      },
      playNoise(startTime, duration, freq, q, vol, dest = null) {
        if (!this.ctx || !this.noiseBuf) return;
        const t = Math.max(startTime, this.ctx.currentTime + 0.015);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(freq, t);
        filter.Q.setValueAtTime(q, t);
        const g = this.ctx.createGain();
        const atk = Math.min(0.005, Math.max(0.002, duration * 0.2));
        const safeVol = Math.max(0.001, vol);
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(safeVol, t + atk);
        g.gain.exponentialRampToValueAtTime(0.0005, t + Math.max(atk + 0.008, duration));
        src.connect(filter); filter.connect(g); g.connect(dest || this.getSfxOut());
        src.onended = () => {
          try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch (e) {}
        };
        src.start(t); src.stop(t + duration + 0.01);
      },
      play(type) {
        if (EngineBridge.headless) { EngineBridge.emit('sfx', type); return; }
        // Notify adaptive BGM engine of every player/combat event (even if SFX is muted)
        if (typeof BGM !== 'undefined' && typeof BGM.reactToEvent === 'function') {
          try { BGM.reactToEvent(type); } catch (e) {}
        }
        if (!this.enabled) return;
        if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onSfxPlay)) {
          for (const fn of TDHooks.onSfxPlay) {
            try { if (fn.call(this, type) === true) return; } catch (e) {}
          }
        }
        this.runWhenReady(() => {
          if ((type === 'click' || type === 'stone' || type === 'meditate' || type === 'hit' || type === 'miss') &&
              this.shouldDebounce(type, 45)) {
            return;
          }
          const now = this.ctx.currentTime + 0.015;
          const out = this.getSfxOut();
          const space = this.getSpaceOut();
          const jitter = 1 + (Math.random() - 0.5) * 0.04; // subtle organic micro-variation

          if (type === 'cataclysm_core') {
            // 1. Orbital charge whine -> massive sub-bass supernova + shockwave roar
            const chg = this.ctx.createOscillator();
            const chgG = this.ctx.createGain();
            chg.type = 'sawtooth';
            chg.frequency.setValueAtTime(180 * jitter, now);
            chg.frequency.exponentialRampToValueAtTime(920 * jitter, now + 0.14);
            chgG.gain.setValueAtTime(0.001, now);
            chgG.gain.linearRampToValueAtTime(0.08, now + 0.04);
            chgG.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
            chg.connect(chgG); chgG.connect(out);
            this.cleanupOnEnd(chg, [chg, chgG]);
            chg.start(now); chg.stop(now + 0.20);

            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(135, now + 0.11);
            sub.frequency.exponentialRampToValueAtTime(32, now + 0.72);
            subG.gain.setValueAtTime(0.001, now + 0.11);
            subG.gain.linearRampToValueAtTime(0.22, now + 0.14);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
            sub.connect(subG); subG.connect(out);
            if (space) subG.connect(space);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now + 0.11); sub.stop(now + 0.82);

            this.playNoise(now + 0.11, 0.52, 950, 0.9, 0.14, out);
            this.playNoise(now + 0.16, 0.36, 2200, 1.4, 0.07, space || out);
            return;
          }
          if (type === 'event_horizon') {
            // 2. Gravity-well downward warble + suction vortex + void chime
            const grav = this.ctx.createOscillator();
            const flt = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            grav.type = 'sawtooth';
            grav.frequency.setValueAtTime(210 * jitter, now);
            grav.frequency.exponentialRampToValueAtTime(40, now + 0.68);
            flt.type = 'lowpass';
            flt.frequency.setValueAtTime(1200, now);
            flt.frequency.exponentialRampToValueAtTime(160, now + 0.68);
            flt.Q.setValueAtTime(4.5, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.15, now + 0.08);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.74);
            grav.connect(flt); flt.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(grav, [grav, flt, g]);
            grav.start(now); grav.stop(now + 0.78);

            this.playNoise(now + 0.04, 0.44, 520, 2.2, 0.085, space || out);
            const ping = this.ctx.createOscillator();
            const pingG = this.ctx.createGain();
            ping.type = 'sine';
            ping.frequency.setValueAtTime(this.getKeyFreq(4, 2), now + 0.18);
            pingG.gain.setValueAtTime(0.0008, now + 0.18);
            pingG.gain.linearRampToValueAtTime(0.065, now + 0.21);
            pingG.gain.exponentialRampToValueAtTime(0.0008, now + 0.62);
            ping.connect(pingG); pingG.connect(space || out);
            this.cleanupOnEnd(ping, [ping, pingG]);
            ping.start(now + 0.18); ping.stop(now + 0.66);
            return;
          }
          if (type === 'tractor_surge') {
            // 3. Dual detuned magnetic tractor tether + 3 contracting pull pulses
            [0, 0.095, 0.19].forEach((off, idx) => {
              const t = now + off;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'triangle';
              o.frequency.setValueAtTime((155 + idx * 45) * jitter, t);
              o.frequency.exponentialRampToValueAtTime((310 + idx * 65) * jitter, t + 0.11);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.09, t + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.16);
            });
            this.playNoise(now + 0.18, 0.12, 1100, 2.0, 0.055, out);
            return;
          }
          if (type === 'phase_barrage') {
            // 4. 3 staggered sci-fi phase-rift plasma lances
            [0, 0.105, 0.21].forEach((off, idx) => {
              const t = now + off;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = idx === 1 ? 'sawtooth' : 'triangle';
              o.frequency.setValueAtTime((1480 + idx * 140) * jitter, t);
              o.frequency.exponentialRampToValueAtTime(320 * jitter, t + 0.13);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.095, t + 0.008);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.17);
              this.playNoise(t, 0.06, 2600 + idx * 240, 2.4, 0.04, out);
            });
            return;
          }
          if (type === 'overcharge_dash') {
            // 5. Electric arc crackle + neon volt zip
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(320 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(1260 * jitter, now + 0.09);
            o.frequency.exponentialRampToValueAtTime(420 * jitter, now + 0.24);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.095, now + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.27);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.29);
            this.playNoise(now, 0.16, 3100, 3.0, 0.07, out);
            return;
          }
          if (type === 'blitz_maneuver') {
            // 6. Kinetic thruster whoosh + ascending golden power stab
            this.playNoise(now, 0.22, 720, 1.2, 0.09, out);
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(210 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(460 * jitter, now + 0.18);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.11, now + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.29);
            return;
          }
          if (type === 'nanite_mend') {
            // 7. Sparkling ascending key-locked emerald repair arpeggio
            [0, 2, 4, 7].forEach((deg, idx) => {
              const t = now + idx * 0.068;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(0.075, t + 0.014);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.30);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.33);
            });
            this.playNoise(now + 0.04, 0.22, 3400, 3.2, 0.028, space || out);
            return;
          }
          if (type === 'hangar_launch') {
            // 8. Pneumatic catapult hiss + rising cyan turbine spool
            this.playNoise(now, 0.20, 1950, 1.8, 0.075, out);
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(175 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.26);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.10, now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.35);
            return;
          }
          if (type === 'conduit_boost') {
            // 9. Golden key-locked overdrive harmonic chord swell
            [0, 4, 7].forEach((deg, idx) => {
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = idx === 2 ? 'sine' : 'triangle';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, idx === 2 ? 2 : 1), now + idx * 0.035);
              g.gain.setValueAtTime(0.0008, now + idx * 0.035);
              g.gain.linearRampToValueAtTime(0.08, now + idx * 0.035 + 0.03);
              g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(now + idx * 0.035); o.stop(now + 0.46);
            });
            return;
          }
          if (type === 'refraction_catch') {
            // 10. Crystalline prism ping + deflected laser ricochet chirp
            [1680, 2520].forEach((freq, idx) => {
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(freq * jitter, now + idx * 0.02);
              g.gain.setValueAtTime(0.0008, now + idx * 0.02);
              g.gain.linearRampToValueAtTime(0.07, now + idx * 0.02 + 0.008);
              g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(now + idx * 0.02); o.stop(now + 0.27);
            });
            const ric = this.ctx.createOscillator();
            const ricG = this.ctx.createGain();
            ric.type = 'triangle';
            ric.frequency.setValueAtTime(1920 * jitter, now + 0.04);
            ric.frequency.exponentialRampToValueAtTime(620 * jitter, now + 0.16);
            ricG.gain.setValueAtTime(0.001, now + 0.04);
            ricG.gain.linearRampToValueAtTime(0.06, now + 0.05);
            ricG.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
            ric.connect(ricG); ricG.connect(out);
            this.cleanupOnEnd(ric, [ric, ricG]);
            ric.start(now + 0.04); ric.stop(now + 0.20);
            return;
          }
          if (type === 'gyro_sweep') {
            // 11. Spinning fiery plasma-blade whoosh + metallic cleave
            this.playNoise(now, 0.30, 1150, 1.3, 0.11, out);
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(310 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(135 * jitter, now + 0.28);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.11, now + 0.025);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.35);
            return;
          }

          if (type === 'drumroll') {
            for (let i = 0; i < 8; i++) {
              const t = now + i * 0.052;
              this.playNoise(t, 0.042, 1600 + i * 110, 1.5, 0.032 + i * 0.01, out);
            }
            return;
          }
          if (type === 'win') {
            // Lush key-locked space-opera resolution cadence
            [0, 2, 4, 7].forEach((deg, i) => {
              const f = this.getKeyFreq(deg, i === 3 ? 2 : 1);
              const t = now + i * 0.095;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i === 3 ? 'sine' : 'triangle';
              o.frequency.setValueAtTime(f, t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(0.10, t + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.52);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.55);
            });
            return;
          }
          if (type === 'defeat') {
            // Somber descending minor elegy + deep resonant power-down sub
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(110, now);
            sub.frequency.exponentialRampToValueAtTime(46, now + 0.72);
            subG.gain.setValueAtTime(0.001, now);
            subG.gain.linearRampToValueAtTime(0.14, now + 0.04);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.82);
            [329.63, 293.66, 261.63, 220.0].forEach((freq, i) => {
              const t = now + i * 0.145;
              const o = this.ctx.createOscillator();
              const lp = this.ctx.createBiquadFilter();
              const g = this.ctx.createGain();
              o.type = i === 3 ? 'sine' : 'triangle';
              o.frequency.setValueAtTime(freq, t);
              if (i === 3) o.frequency.exponentialRampToValueAtTime(freq * 0.985, t + 0.65);
              lp.type = 'lowpass';
              lp.frequency.setValueAtTime(980, t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(i === 3 ? 0.095 : 0.072, t + 0.025);
              g.gain.exponentialRampToValueAtTime(0.0008, t + (i === 3 ? 0.72 : 0.42));
              o.connect(lp); lp.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, lp, g]);
              o.start(t); o.stop(t + (i === 3 ? 0.76 : 0.45));
            });
            return;
          }
          if (type === 'draw') {
            // Neutral suspended fifth resonance cadence
            [261.63, 392.0, 293.66].forEach((freq, i) => {
              const t = now + i * 0.11;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(freq, t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(0.075, t + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.60);
            });
            return;
          }
          if (type === 'move') {
            // Crisp procedural tactical hover-slide & magnetized step lock
            this.playNoise(now, 0.085, 1650 * jitter, 2.2, 0.052, out);
            const glide = this.ctx.createOscillator();
            const glideG = this.ctx.createGain();
            glide.type = 'triangle';
            glide.frequency.setValueAtTime(220 * jitter, now);
            glide.frequency.exponentialRampToValueAtTime(142 * jitter, now + 0.085);
            glideG.gain.setValueAtTime(0.001, now);
            glideG.gain.linearRampToValueAtTime(0.072, now + 0.012);
            glideG.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
            glide.connect(glideG); glideG.connect(out);
            this.cleanupOnEnd(glide, [glide, glideG]);
            glide.start(now); glide.stop(now + 0.105);

            const step = this.ctx.createOscillator();
            const stepG = this.ctx.createGain();
            step.type = 'sine';
            step.frequency.setValueAtTime(480 * jitter, now + 0.06);
            step.frequency.exponentialRampToValueAtTime(290 * jitter, now + 0.11);
            stepG.gain.setValueAtTime(0.05, now + 0.06);
            stepG.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
            step.connect(stepG); stepG.connect(out);
            this.cleanupOnEnd(step, [step, stepG]);
            step.start(now + 0.06); step.stop(now + 0.13);
            return;
          }
          if (type === 'click') {
            // Silky frosted-glass tactile micro-click
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(580 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(920 * jitter, now + 0.038);
            g.gain.setValueAtTime(0.055, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.055);
            return;
          }
          if (type === 'stone' || type === 'meditate') {
            // Key-locked crystalline chordal chime with combo pitch climb
            const deg = this.nextComboDeg();
            const f1 = this.getKeyFreq(deg, type === 'meditate' ? 2 : 1);
            const f2 = this.getKeyFreq(deg + 4, type === 'meditate' ? 2 : 1);
            [f1, f2].forEach((freq, idx) => {
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = idx === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(freq, now + idx * 0.022);
              g.gain.setValueAtTime(0.0008, now + idx * 0.022);
              g.gain.linearRampToValueAtTime(idx === 0 ? 0.088 : 0.048, now + idx * 0.022 + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.022 + 0.28);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(now + idx * 0.022); o.stop(now + idx * 0.022 + 0.30);
            });
            return;
          }
          if (type === 'hit') {
            // Layered AAA impact: tight sub-thump + warm filtered mid punch
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(145 * jitter, now);
            sub.frequency.exponentialRampToValueAtTime(42, now + 0.16);
            subG.gain.setValueAtTime(0.18, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.21);
            this.playNoise(now, 0.09, 1350 * jitter, 1.3, 0.075, out);
            return;
          }
          if (type === 'miss') {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(290 * jitter, now);
            o.frequency.exponentialRampToValueAtTime(125, now + 0.11);
            g.gain.setValueAtTime(0.05, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.13);
            this.playNoise(now, 0.08, 1200, 1.8, 0.032, out);
            return;
          }
          if (type === 'player_hit') {
            // Cinematic low chest-impact + tense key-locked sting
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(165, now);
            sub.frequency.exponentialRampToValueAtTime(36, now + 0.26);
            subG.gain.setValueAtTime(0.22, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.29);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.31);

            const st = this.ctx.createOscillator();
            const stF = this.ctx.createBiquadFilter();
            const stG = this.ctx.createGain();
            st.type = 'triangle';
            st.frequency.setValueAtTime(this.getKeyFreq(1, 0), now + 0.02);
            st.frequency.exponentialRampToValueAtTime(this.getKeyFreq(0, 0) * 0.5, now + 0.24);
            stF.type = 'lowpass';
            stF.frequency.setValueAtTime(880, now + 0.02);
            stG.gain.setValueAtTime(0.11, now + 0.02);
            stG.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
            st.connect(stF); stF.connect(stG); stG.connect(out);
            this.cleanupOnEnd(st, [st, stF, stG]);
            st.start(now + 0.02); st.stop(now + 0.28);
            this.playNoise(now, 0.14, 720, 1.0, 0.09, out);
            return;
          }
          if (type === 'destroy') {
            // Deep resonant sub-implosion + descending harmonic tail
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(125, now);
            sub.frequency.exponentialRampToValueAtTime(28, now + 0.38);
            subG.gain.setValueAtTime(0.24, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.44);

            const tail = this.ctx.createOscillator();
            const tailG = this.ctx.createGain();
            tail.type = 'triangle';
            tail.frequency.setValueAtTime(this.getKeyFreq(4, 1), now + 0.03);
            tail.frequency.exponentialRampToValueAtTime(this.getKeyFreq(0, 0), now + 0.36);
            tailG.gain.setValueAtTime(0.075, now + 0.03);
            tailG.gain.exponentialRampToValueAtTime(0.0008, now + 0.39);
            tail.connect(tailG); tailG.connect(out);
            if (space) tailG.connect(space);
            this.cleanupOnEnd(tail, [tail, tailG]);
            tail.start(now + 0.03); tail.stop(now + 0.41);

            this.playNoise(now, 0.28, 560, 0.9, 0.13, out);
            this.playNoise(now + 0.06, 0.22, 1850, 1.6, 0.07, out);
            return;
          }
          if (type === 'duel') {
            // Sleek key-locked harmonic clash riser
            for (let i = 0; i < 6; i++) {
              this.playNoise(now + i * 0.048, 0.04, 1500 + i * 240, 1.5, 0.028 + i * 0.009, out);
            }
            [0, 2, 4].forEach((deg, i) => {
              const t = now + 0.28 + i * 0.065;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'triangle';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 1), t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(0.095, t + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.34);
            });
            return;
          }
          if (type === 'red_spawn') {
            // Crimson crystalline materialization chime + sub-gravity pulse
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(118, now);
            sub.frequency.exponentialRampToValueAtTime(48, now + 0.34);
            subG.gain.setValueAtTime(0.001, now);
            subG.gain.linearRampToValueAtTime(0.18, now + 0.03);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.40);
            [0, 4, 7].forEach((deg, i) => {
              const t = now + 0.04 + i * 0.055;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(0.075, t + 0.015);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.44);
            });
            return;
          }
          if (type === 'red_absorb') {
            // Ascending harmonic shimmer sweep + orbit lock-in chime
            [0, 2, 4, 7].forEach((deg, i) => {
              const t = now + i * 0.05;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i === 3 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 1 + (i > 2 ? 1 : 0)), t);
              g.gain.setValueAtTime(0.0008, t);
              g.gain.linearRampToValueAtTime(i === 3 ? 0.10 : 0.068, t + 0.014);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.36);
            });
            return;
          }
          if (type === 'telepathrow_launch') {
            // High-energy kinetic whoosh + rising telekinetic whistle
            this.playNoise(now, 0.24, 1400, 1.8, 0.095, out);
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(600, now);
            lp.frequency.exponentialRampToValueAtTime(3200, now + 0.22);
            o.frequency.setValueAtTime(this.getKeyFreq(0, 1), now);
            o.frequency.exponentialRampToValueAtTime(this.getKeyFreq(7, 2), now + 0.24);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.085, now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
            o.connect(lp); lp.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, lp, g]);
            o.start(now); o.stop(now + 0.30);
            return;
          }
          if (type === 'telepathrow_impact') {
            // Deep crimson sub-thud + crystalline shatter burst (attenuated via telepa bus + anti-click ramp)
            const tOut = this.getTelepaOut();
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(140, now);
            sub.frequency.exponentialRampToValueAtTime(34, now + 0.32);
            subG.gain.setValueAtTime(0.0008, now);
            subG.gain.linearRampToValueAtTime(0.20, now + 0.006);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
            sub.connect(subG); subG.connect(tOut);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.38);
            this.playNoise(now, 0.22, 2400, 1.4, 0.10, tOut);
            this.playNoise(now + 0.04, 0.18, 4200, 2.2, 0.065, tOut);
            return;
          }
          if (type === 'mount') {
            // Crisp mechanical cockpit lock-in + warm thruster hum
            this.playNoise(now, 0.045, 2200, 2.4, 0.065, out);
            [0, 4].forEach((deg, i) => {
              const t = now + i * 0.055;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'triangle';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 1), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.085, t + 0.012);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
              o.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.20);
            });
            return;
          }
          if (type === 'dismount') {
            // Pressurized release hiss + soft landing drop
            this.playNoise(now, 0.09, 3100, 1.6, 0.055, out);
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(this.getKeyFreq(4, 1), now);
            o.frequency.exponentialRampToValueAtTime(this.getKeyFreq(0, 0), now + 0.14);
            g.gain.setValueAtTime(0.075, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.18);
            return;
          }
          if (type === 'menu_hover') {
            // Ultra-subtle gossamer harmonic micro-tick for AAA menu hover feel
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(1480, now);
            o.frequency.exponentialRampToValueAtTime(1120, now + 0.025);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.018, now + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0005, now + 0.028);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.032);
            return;
          }
          if (type === 'menu_open') {
            // Silky psychic hub entrance whoosh + crystalline ping
            this.playNoise(now, 0.06, 2200, 1.8, 0.032, out);
            [0, 3].forEach((deg, i) => {
              const t = now + i * 0.042;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.052, t + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.19);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.21);
            });
            return;
          }
          if (type === 'menu_back') {
            // Crisp low-pass descending detent for returning to Main Menu
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(680, now);
            o.frequency.exponentialRampToValueAtTime(410, now + 0.065);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.048, now + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.08);
            return;
          }
          if (type === 'deck_equip') {
            // Confident locking harmonic chord when saving or equipping a 99★ deck
            this.playNoise(now, 0.05, 2900, 2.0, 0.048, out);
            [0, 2, 4, 7].forEach((deg, i) => {
              const t = now + i * 0.045;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i % 2 === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.072, t + 0.012);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.38);
            });
            return;
          }
          if (type === 'vault_tap') {
            // Crisp crystalline UI detent tap
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(1180, now);
            o.frequency.exponentialRampToValueAtTime(740, now + 0.042);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.055, now + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.055);
            return;
          }
          if (type === 'vault_confirm') {
            // Warm resonant double-chime when opening purchase confirmation
            [0, 4].forEach((deg, i) => {
              const t = now + i * 0.055;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.068, t + 0.012);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.26);
            });
            return;
          }
          if (type === 'vault_error') {
            // Tactile muted double-thud for unaffordable clicks
            [0, 0.09].forEach((off, i) => {
              const t = now + off;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sawtooth';
              const f = this.ctx.createBiquadFilter();
              f.type = 'lowpass';
              f.frequency.setValueAtTime(340, t);
              o.frequency.setValueAtTime(i === 0 ? 155 : 122, t);
              o.frequency.exponentialRampToValueAtTime(88, t + 0.075);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.085, t + 0.008);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
              o.connect(f); f.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, f, g]);
              o.start(t); o.stop(t + 0.095);
            });
            return;
          }
          if (type === 'vault_craft') {
            // Crisp mechanical-psychic snap + rising 2-note chime for copy crafting
            this.playNoise(now, 0.045, 2600, 2.2, 0.055, out);
            [2, 6].forEach((deg, i) => {
              const t = now + 0.02 + i * 0.065;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.082, t + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.30);
            });
            return;
          }
          if (type === 'vault_salvage') {
            // Warm descending star-reclaim chime
            [5, 2, 0].forEach((deg, i) => {
              const t = now + i * 0.055;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.065, t + 0.01);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.24);
            });
            return;
          }
          if (type === 'vault_purchase') {
            // Layered tactile latch + ascending star arpeggio + airy shimmer
            this.playNoise(now, 0.05, 3100, 1.9, 0.06, out);
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(140, now);
            sub.frequency.exponentialRampToValueAtTime(68, now + 0.14);
            subG.gain.setValueAtTime(0.095, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.18);
            [0, 2, 4, 7, 9].forEach((deg, i) => {
              const t = now + 0.03 + i * 0.055;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i % 2 === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.088, t + 0.014);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.45);
            });
            return;
          }
          if (type === 'vault_bundle_reveal') {
            // Grand AAA pack-opening fanfare: deep sub-swell + cascading crystalline chord + sparkle tail
            this.playNoise(now, 0.18, 2200, 1.2, 0.085, out);
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(92, now);
            sub.frequency.exponentialRampToValueAtTime(138, now + 0.22);
            sub.frequency.exponentialRampToValueAtTime(64, now + 0.55);
            subG.gain.setValueAtTime(0.001, now);
            subG.gain.linearRampToValueAtTime(0.14, now + 0.08);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.60);
            [0, 2, 4, 6, 7, 9, 11, 14].forEach((deg, i) => {
              const t = now + 0.05 + i * 0.058;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i >= 5 ? 'sine' : 'triangle';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.095, t + 0.018);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.68);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.72);
            });
            return;
          }
          if (type === 'vault_forge') {
            // Psychic anvil impact + resonant harmonic bloom for Design Lab blueprint forging
            this.playNoise(now, 0.11, 3400, 1.8, 0.11, out);
            const anvil = this.ctx.createOscillator();
            const anvilG = this.ctx.createGain();
            anvil.type = 'triangle';
            anvil.frequency.setValueAtTime(220, now);
            anvil.frequency.exponentialRampToValueAtTime(84, now + 0.20);
            anvilG.gain.setValueAtTime(0.14, now);
            anvilG.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
            anvil.connect(anvilG); anvilG.connect(out);
            this.cleanupOnEnd(anvil, [anvil, anvilG]);
            anvil.start(now); anvil.stop(now + 0.24);
            [0, 4, 7, 11, 14].forEach((deg, i) => {
              const t = now + 0.04 + i * 0.06;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.088, t + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.62);
            });
            return;
          }
          if (type === 'unwrap_tick') {
            // Subtle magnetic charge pulse while holding/sealing
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(340, now);
            o.frequency.exponentialRampToValueAtTime(520, now + 0.045);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.045, now + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.065);
            return;
          }
          if (type === 'unwrap_crack_1' || type === 'unwrap_crack_2') {
            // Crisp crystalline seal fracture pop with escalating pitch
            const isStage2 = type === 'unwrap_crack_2';
            this.playNoise(now, 0.065, isStage2 ? 4200 : 3200, 2.4, isStage2 ? 0.11 : 0.085, out);
            const pop = this.ctx.createOscillator();
            const popG = this.ctx.createGain();
            pop.type = 'triangle';
            pop.frequency.setValueAtTime(isStage2 ? 290 : 210, now);
            pop.frequency.exponentialRampToValueAtTime(isStage2 ? 120 : 88, now + 0.11);
            popG.gain.setValueAtTime(isStage2 ? 0.13 : 0.10, now);
            popG.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
            pop.connect(popG); popG.connect(out);
            this.cleanupOnEnd(pop, [pop, popG]);
            pop.start(now); pop.stop(now + 0.15);
            const ping = this.ctx.createOscillator();
            const pingG = this.ctx.createGain();
            ping.type = 'sine';
            ping.frequency.setValueAtTime(this.getKeyFreq(isStage2 ? 4 : 2, 2), now + 0.015);
            pingG.gain.setValueAtTime(0.001, now + 0.015);
            pingG.gain.linearRampToValueAtTime(0.075, now + 0.025);
            pingG.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
            ping.connect(pingG); pingG.connect(out);
            if (space) pingG.connect(space);
            this.cleanupOnEnd(ping, [ping, pingG]);
            ping.start(now + 0.015); ping.stop(now + 0.30);
            return;
          }
          if (type === 'unwrap_burst') {
            // Tactile foil tear + deep sub impact + celebratory harmonic bloom
            this.playNoise(now, 0.22, 2800, 1.1, 0.12, out);
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(160, now);
            sub.frequency.exponentialRampToValueAtTime(52, now + 0.32);
            subG.gain.setValueAtTime(0.16, now);
            subG.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(now + 0.40);
            [0, 2, 4, 7, 9, 11, 14].forEach((deg, i) => {
              const t = now + 0.035 + i * 0.048;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i >= 4 ? 'sine' : 'triangle';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.092, t + 0.016);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.66);
            });
            return;
          }
          if (type === 'unwrap_item') {
            // Crisp crystalline card-flip chime for sequential reward reveal
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(this.getKeyFreq(4, 2), now);
            o.frequency.exponentialRampToValueAtTime(this.getKeyFreq(0, 3), now + 0.09);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.072, now + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.32);
            return;
          }
          if (type === 'ascension_burst') {
            // Grand resonant harmonic swell + 8-stone cascading shimmer
            [0, 2, 4, 7, 9, 11, 12, 14].forEach((deg, i) => {
              const t = now + i * 0.065;
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = i % 2 === 0 ? 'triangle' : 'sine';
              o.frequency.setValueAtTime(this.getKeyFreq(deg % 7, 1 + Math.floor(deg / 7)), t);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.088, t + 0.03);
              g.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);
              o.connect(g); g.connect(out);
              if (space) g.connect(space);
              this.cleanupOnEnd(o, [o, g]);
              o.start(t); o.stop(t + 0.75);
            });
            return;
          }
        });
      },
      _tugAudio: null,
      stopDuelTugAudio(fadeSec = 0.08) {
        const h = this._tugAudio;
        if (!h) return;
        this._tugAudio = null;
        if (h.crackleTimer) { clearInterval(h.crackleTimer); h.crackleTimer = null; }
        if (h.safetyTimer) { clearTimeout(h.safetyTimer); h.safetyTimer = null; }
        try {
          if (this.ctx && h.master) {
            const now = this.ctx.currentTime;
            const fd = Math.max(0.02, Number(fadeSec) || 0.08);
            try { h.master.gain.cancelScheduledValues(now); } catch (e) {}
            h.master.gain.setValueAtTime(Math.max(0.0005, h.master.gain.value || 0.05), now);
            h.master.gain.exponentialRampToValueAtTime(0.0004, now + fd);
            const stopAt = now + fd + 0.03;
            (h.sources || []).forEach((s) => { try { s.stop(stopAt); } catch (e) {} });
            setTimeout(() => {
              (h.nodes || []).forEach((n) => { try { n.disconnect(); } catch (e) {} });
            }, Math.round((fd + 0.08) * 1000));
            return;
          }
        } catch (e) {}
        (h.sources || []).forEach((s) => { try { s.stop(); } catch (e) {} });
        (h.nodes || []).forEach((n) => { try { n.disconnect(); } catch (e) {} });
      },
      playDuelBidTick(ep = 1, stance = 'push') {
        if (EngineBridge.headless || !this.enabled) return;
        if (this.shouldDebounce('duel_bid_tick', 38)) return;
        const lvl = Math.max(0, Math.min(4, Number(ep) || 0));
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getSfxOut();
          const space = this.getSpaceOut();
          const baseFreq = stance === 'pull' ? 240 : (stance === 'push' ? 185 : 140);
          const f = baseFreq * Math.pow(1.26, lvl);
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = lvl >= 3 ? 'sawtooth' : 'triangle';
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(750 + lvl * 520, now);
          o.frequency.setValueAtTime(f * 0.92, now);
          o.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.075);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.06 + lvl * 0.018, now + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
          o.connect(lp); lp.connect(g); g.connect(out);
          if (space) g.connect(space);
          this.cleanupOnEnd(o, [o, lp, g]);
          o.start(now); o.stop(now + 0.12);
        });
      },
      startDuelTugAudio({ rollA = 0, rollB = 0, net = 0, totalForce = 0 } = {}) {
        if (EngineBridge.headless || !this.enabled) return;
        this.stopDuelTugAudio(0.04);
        const tot = Math.max(0, Number(totalForce) || ((rollA || 0) + (rollB || 0)));
        if (tot <= 0) return;
        const eNorm = Math.min(1.4, Math.max(0.15, tot / 14));
        const mag = Math.abs(Number(net) || 0);
        const isBig = tot >= 10 || mag >= 7;
        this.runWhenReady(() => {
          this.stopDuelTugAudio(0.02);
          if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(isBig ? 0.58 : 0.68, 1.8);
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          const master = this.ctx.createGain();
          master.gain.setValueAtTime(0.001, now);
          master.gain.linearRampToValueAtTime(0.14 + eNorm * 0.11, now + 0.14);
          master.gain.linearRampToValueAtTime(0.18 + eNorm * 0.13, now + 2.1);
          master.connect(out);
          if (space) master.connect(space);

          // 1. Overdriven dual-beam psychic plasma hum (detuned clash oscillators climbing under strain)
          const shaper = this.ctx.createWaveShaper();
          if (typeof this.getWeaponDrive === 'function') shaper.curve = this.getWeaponDrive(Math.round(10 + eNorm * 8));
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(420 + eNorm * 440, now);
          lp.frequency.exponentialRampToValueAtTime(1150 + eNorm * 1100, now + 2.2);
          lp.Q.setValueAtTime(2.8, now);

          const o1 = this.ctx.createOscillator();
          const o2 = this.ctx.createOscillator();
          const sub = this.ctx.createOscillator();
          o1.type = 'sawtooth';
          o2.type = 'sawtooth';
          sub.type = 'sine';
          const fBase = 62 + eNorm * 22;
          o1.frequency.setValueAtTime(fBase, now);
          o1.frequency.exponentialRampToValueAtTime(fBase * (1.28 + eNorm * 0.25), now + 2.2);
          // Slightly detuned opposing beam harmonic creates audible beating / tug tension
          o2.frequency.setValueAtTime(fBase * (rollA > 0 && rollB > 0 ? 1.495 : 2.01), now);
          o2.frequency.exponentialRampToValueAtTime(fBase * (rollA > 0 && rollB > 0 ? 1.98 : 2.55), now + 2.2);
          sub.frequency.setValueAtTime(46, now);
          sub.frequency.exponentialRampToValueAtTime(64 + eNorm * 18, now + 2.2);

          const beamG = this.ctx.createGain();
          beamG.gain.setValueAtTime(0.45, now);
          const subG = this.ctx.createGain();
          subG.gain.setValueAtTime(0.55, now);

          o1.connect(shaper); o2.connect(shaper);
          shaper.connect(lp); lp.connect(beamG); beamG.connect(master);
          sub.connect(subG); subG.connect(master);

          // 2. Spiraling energy vortex whirl (looping noise + fast LFO-swept resonant bandpass)
          const nSrc = this.ctx.createBufferSource();
          nSrc.buffer = this.noiseBuf;
          nSrc.loop = true;
          const vFilt = this.ctx.createBiquadFilter();
          vFilt.type = 'bandpass';
          vFilt.frequency.setValueAtTime(650 + eNorm * 500, now);
          vFilt.frequency.exponentialRampToValueAtTime(1500 + eNorm * 1100, now + 2.2);
          vFilt.Q.setValueAtTime(3.4, now);

          const lfo = this.ctx.createOscillator();
          const lfoG = this.ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(3.8 + eNorm * 4.5, now);
          lfo.frequency.linearRampToValueAtTime(7.5 + eNorm * 7.5, now + 2.2);
          lfoG.gain.setValueAtTime(320 + eNorm * 380, now);
          lfo.connect(lfoG);
          lfoG.connect(vFilt.frequency);

          const vG = this.ctx.createGain();
          vG.gain.setValueAtTime(0.32 + eNorm * 0.22, now);
          nSrc.connect(vFilt); vFilt.connect(vG); vG.connect(master);

          o1.start(now); o2.start(now); sub.start(now); nSrc.start(now); lfo.start(now);

          const handle = {
            master,
            sources: [o1, o2, sub, nSrc, lfo],
            nodes: [o1, o2, sub, nSrc, lfo, lfoG, shaper, lp, beamG, subG, vFilt, vG, master],
            crackleTimer: null,
            safetyTimer: null
          };
          this._tugAudio = handle;

          // 3. Periodic electric arc crackles & psychic strain snaps while heroes clash
          const snapMs = Math.max(115, Math.round(280 - eNorm * 115));
          handle.crackleTimer = setInterval(() => {
            if (this._tugAudio !== handle || !this.ctx || !this.enabled) {
              clearInterval(handle.crackleTimer);
              return;
            }
            const t = this.ctx.currentTime + 0.015;
            const freq = 1800 + Math.random() * (2200 + eNorm * 1200);
            this.playNoise(t, 0.042, freq, 2.4, 0.024 + eNorm * 0.02, out);
            if (eNorm >= 0.65 && Math.random() < 0.65) {
              const ping = this.ctx.createOscillator();
              const pg = this.ctx.createGain();
              ping.type = 'triangle';
              const pf = 520 + Math.random() * (750 + eNorm * 550);
              ping.frequency.setValueAtTime(pf, t);
              ping.frequency.exponentialRampToValueAtTime(pf * 1.42, t + 0.055);
              pg.gain.setValueAtTime(0.032 + eNorm * 0.022, t);
              pg.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
              ping.connect(pg); pg.connect(out);
              this.cleanupOnEnd(ping, [ping, pg]);
              ping.start(t); ping.stop(t + 0.07);
            }
          }, snapMs);

          // Safety auto-stop so no loop can ever hang indefinitely
          handle.safetyTimer = setTimeout(() => {
            if (this._tugAudio === handle) this.stopDuelTugAudio(0.12);
          }, 5500);
        });
      },
      startChargedStoneAudio(profile = null) {
        if (EngineBridge.headless || !this.enabled) return;
        this.stopDuelTugAudio(0.05);
        const eNorm = Math.min(1.4, Math.max(0.35, (profile && profile.energyNorm) || 0.7));
        const isRocket = !!(profile && profile.isRocket);
        this.runWhenReady(() => {
          this.stopDuelTugAudio(0.02);
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const master = this.ctx.createGain();
          master.gain.setValueAtTime(0.001, now);
          master.gain.linearRampToValueAtTime(isRocket ? 0.11 : 0.075, now + 0.12);
          master.connect(out);

          const hum = this.ctx.createOscillator();
          hum.type = isRocket ? 'sawtooth' : 'triangle';
          hum.frequency.setValueAtTime(isRocket ? 98 : 78, now);
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(isRocket ? 620 : 380, now);
          lp.Q.setValueAtTime(3.0, now);

          const pulseLfo = this.ctx.createOscillator();
          const pulseG = this.ctx.createGain();
          pulseLfo.type = 'sine';
          pulseLfo.frequency.setValueAtTime(isRocket ? 6.5 : 3.8, now);
          pulseG.gain.setValueAtTime(isRocket ? 240 : 120, now);
          pulseLfo.connect(pulseG);
          pulseG.connect(lp.frequency);

          hum.connect(lp); lp.connect(master);
          hum.start(now); pulseLfo.start(now);

          const handle = {
            master,
            sources: [hum, pulseLfo],
            nodes: [hum, pulseLfo, pulseG, lp, master],
            crackleTimer: null,
            safetyTimer: null
          };
          this._tugAudio = handle;
          handle.safetyTimer = setTimeout(() => {
            if (this._tugAudio === handle) this.stopDuelTugAudio(0.18);
          }, 12000);
        });
      },
      playKineticCharge(profileOrIntensity = 0.7, durMsArg = 380) {
        if (EngineBridge.headless || !this.enabled) return;
        const prof = (typeof profileOrIntensity === 'object' && profileOrIntensity !== null)
          ? profileOrIntensity
          : {
            tier: (profileOrIntensity >= 0.95 ? 'hyper' : (profileOrIntensity >= 0.58 ? 'rocket' : 'medium')),
            isRocket: profileOrIntensity >= 0.58,
            isHyper: profileOrIntensity >= 0.95,
            intensity: Number(profileOrIntensity) || 0.7,
            chargeMs: Number(durMsArg) || 380
          };
        const clamped = Math.max(0.2, Math.min(1.35, Number(prof.intensity) || 0.7));
        const durSec = Math.max(0.10, Math.min(0.60, (Number(prof.chargeMs || durMsArg) || 360) / 1000));
        const isRocket = !!prof.isRocket;
        const isHyper = !!prof.isHyper;

        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          if (isRocket && typeof BGM !== 'undefined' && BGM.duck) {
            BGM.duck(isHyper ? 0.56 : 0.64, durSec + 0.55);
          }

          // Low tier: subtle heavy magnetic gather hum
          if (prof.tier === 'low') {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(95, now);
            o.frequency.exponentialRampToValueAtTime(175, now + durSec * 0.9);
            g.gain.setValueAtTime(0.002, now);
            g.gain.linearRampToValueAtTime(0.11, now + durSec * 0.75);
            g.gain.exponentialRampToValueAtTime(0.001, now + durSec);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + durSec + 0.02);
            return;
          }

          // Medium / Rocket / Hyper: Obliteration-style escalating reactor turbine + spiral vortex + vacuum snap!
          const peakT = now + durSec * (isRocket ? 0.88 : 0.92);
          const snapEnd = now + durSec;

          const ch1 = this.ctx.createOscillator();
          const ch2 = this.ctx.createOscillator();
          const shaper = this.ctx.createWaveShaper();
          if (typeof this.getWeaponDrive === 'function') shaper.curve = this.getWeaponDrive(isHyper ? 20 : (isRocket ? 16 : 10));
          const chF = this.ctx.createBiquadFilter();
          const chG = this.ctx.createGain();

          ch1.type = 'sawtooth';
          ch2.type = 'triangle';
          ch1.frequency.setValueAtTime(isRocket ? 56 : 82, now);
          ch1.frequency.exponentialRampToValueAtTime(isHyper ? 680 : (isRocket ? 520 : 340), peakT);
          ch2.frequency.setValueAtTime(isRocket ? 260 : 210, now);
          ch2.frequency.exponentialRampToValueAtTime(isHyper ? 2900 : (isRocket ? 2300 : 1250), peakT);

          chF.type = 'lowpass';
          chF.frequency.setValueAtTime(340, now);
          chF.frequency.exponentialRampToValueAtTime(isHyper ? 4200 : (isRocket ? 3200 : 1850), peakT);
          chF.Q.setValueAtTime(isRocket ? 3.5 : 2.2, now);

          chG.gain.setValueAtTime(0.008, now);
          chG.gain.exponentialRampToValueAtTime(isHyper ? 0.28 : (isRocket ? 0.23 : 0.15), peakT);
          // Crisp vacuum compression silence right before rocket ignition!
          chG.gain.linearRampToValueAtTime(0.0008, snapEnd);

          ch1.connect(shaper); ch2.connect(shaper);
          shaper.connect(chF); chF.connect(chG); chG.connect(out);
          if (space) chG.connect(space);
          this.cleanupOnEnd(ch1, [ch1, ch2, shaper, chF, chG]);
          ch1.start(now); ch2.start(now);
          ch1.stop(snapEnd + 0.02); ch2.stop(snapEnd + 0.02);

          // Swirling spiral vortex noise sweeping rapidly upward
          const nSrc = this.ctx.createBufferSource();
          nSrc.buffer = this.noiseBuf;
          const nBp = this.ctx.createBiquadFilter();
          nBp.type = 'bandpass';
          nBp.frequency.setValueAtTime(420, now);
          nBp.frequency.exponentialRampToValueAtTime(isHyper ? 3800 : 2800, peakT);
          nBp.Q.setValueAtTime(2.6, now);
          const nG = this.ctx.createGain();
          nG.gain.setValueAtTime(0.005, now);
          nG.gain.exponentialRampToValueAtTime(isHyper ? 0.20 : (isRocket ? 0.16 : 0.10), peakT);
          nG.gain.linearRampToValueAtTime(0.0008, snapEnd);
          nSrc.connect(nBp); nBp.connect(nG); nG.connect(out);
          this.cleanupOnEnd(nSrc, [nSrc, nBp, nG]);
          nSrc.start(now); nSrc.stop(snapEnd + 0.02);

          // Sub-bass pressure build under rocket overcharge
          if (isRocket) {
            const sub = this.ctx.createOscillator();
            const subG = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(42, now);
            sub.frequency.exponentialRampToValueAtTime(118 + clamped * 32, peakT);
            subG.gain.setValueAtTime(0.01, now);
            subG.gain.linearRampToValueAtTime(isHyper ? 0.28 : 0.22, peakT);
            subG.gain.linearRampToValueAtTime(0.0008, snapEnd);
            sub.connect(subG); subG.connect(out);
            this.cleanupOnEnd(sub, [sub, subG]);
            sub.start(now); sub.stop(snapEnd + 0.02);
          }
        });
      },
      playKineticFlight(profile = null) {
        if (EngineBridge.headless || !this.enabled) return;
        const prof = profile || { tier: 'medium', isRocket: false, isHyper: false, intensity: 0.55, travelMs: 360 };
        const tier = prof.tier || 'medium';
        if (tier === 'absorb') {
          this.play('telepathrow_launch');
          return;
        }
        const clamped = Math.max(0.2, Math.min(1.35, Number(prof.intensity) || 0.6));
        const durSec = Math.max(0.18, Math.min(0.75, (Number(prof.travelMs) || 320) / 1000));

        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          // LOW FORCE: weighty, deliberate low magnetic shove / glide
          if (tier === 'low') {
            const sub = this.ctx.createOscillator();
            const sg = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(125, now);
            sub.frequency.exponentialRampToValueAtTime(52, now + 0.24);
            sg.gain.setValueAtTime(0.17, now);
            sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            sub.connect(sg); sg.connect(out);
            this.cleanupOnEnd(sub, [sub, sg]);
            sub.start(now); sub.stop(now + 0.30);

            const wh = this.ctx.createOscillator();
            const lp = this.ctx.createBiquadFilter();
            const wg = this.ctx.createGain();
            wh.type = 'triangle';
            wh.frequency.setValueAtTime(195, now);
            wh.frequency.exponentialRampToValueAtTime(128, now + durSec);
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(580, now);
            wg.gain.setValueAtTime(0.002, now);
            wg.gain.linearRampToValueAtTime(0.11, now + 0.05);
            wg.gain.exponentialRampToValueAtTime(0.001, now + durSec);
            wh.connect(lp); lp.connect(wg); wg.connect(out);
            this.cleanupOnEnd(wh, [wh, lp, wg]);
            wh.start(now); wh.stop(now + durSec + 0.03);
            this.playNoise(now, Math.min(0.45, durSec * 0.85), 520, 1.4, 0.09, out);
            return;
          }

          // MEDIUM FORCE: punchy psychic sling-hurl + crisp plasma trail
          if (tier === 'medium') {
            const kick = this.ctx.createOscillator();
            const kg = this.ctx.createGain();
            kick.type = 'sine';
            kick.frequency.setValueAtTime(170, now);
            kick.frequency.exponentialRampToValueAtTime(42, now + 0.16);
            kg.gain.setValueAtTime(0.24, now);
            kg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            kick.connect(kg); kg.connect(out);
            this.cleanupOnEnd(kick, [kick, kg]);
            kick.start(now); kick.stop(now + 0.21);

            const o = this.ctx.createOscillator();
            const shaper = this.ctx.createWaveShaper();
            if (typeof this.getWeaponDrive === 'function') shaper.curve = this.getWeaponDrive(20);
            const lp = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(210, now);
            o.frequency.exponentialRampToValueAtTime(640, now + durSec * 0.45);
            o.frequency.exponentialRampToValueAtTime(240, now + durSec);
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(900, now);
            lp.frequency.exponentialRampToValueAtTime(2800, now + durSec * 0.4);
            lp.frequency.exponentialRampToValueAtTime(700, now + durSec);
            g.gain.setValueAtTime(0.002, now);
            g.gain.linearRampToValueAtTime(0.15, now + 0.025);
            g.gain.exponentialRampToValueAtTime(0.001, now + durSec + 0.04);
            o.connect(shaper); shaper.connect(lp); lp.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, shaper, lp, g]);
            o.start(now); o.stop(now + durSec + 0.06);
            this.playNoise(now, Math.min(0.38, durSec + 0.06), 1450, 1.3, 0.16, out);
            return;
          }

          // ROCKET / HYPER ROCKET: explosive ignition blast + roaring overdriven afterburner + Doppler scream!
          const isHyper = tier === 'hyper' || !!prof.isHyper;
          if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(isHyper ? 0.56 : 0.64, durSec + 0.45);

          // 1. Massive chest-thumping thruster ignition detonation
          const sub = this.ctx.createOscillator();
          const subG = this.ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(isHyper ? 185 : 155, now);
          sub.frequency.exponentialRampToValueAtTime(24, now + (isHyper ? 0.34 : 0.26));
          subG.gain.setValueAtTime(0.0008, now);
          subG.gain.linearRampToValueAtTime(isHyper ? 0.32 : 0.26, now + 0.006);
          subG.gain.exponentialRampToValueAtTime(0.0008, now + (isHyper ? 0.38 : 0.30));
          sub.connect(subG); subG.connect(out);
          this.cleanupOnEnd(sub, [sub, subG]);
          sub.start(now); sub.stop(now + 0.40);

          // 2. Overdriven WaveShaper rocket booster roar + screaming Doppler jet
          const shaper = this.ctx.createWaveShaper();
          if (typeof this.getWeaponDrive === 'function') shaper.curve = this.getWeaponDrive(isHyper ? 20 : 16);
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1400, now);
          lp.frequency.exponentialRampToValueAtTime(isHyper ? 5200 : 4200, now + Math.min(0.11, durSec * 0.45));
          lp.frequency.exponentialRampToValueAtTime(780, now + durSec + 0.14);

          const jetG = this.ctx.createGain();
          jetG.gain.setValueAtTime(0.004, now);
          jetG.gain.linearRampToValueAtTime(isHyper ? 0.26 : 0.21, now + 0.018);
          jetG.gain.linearRampToValueAtTime(isHyper ? 0.22 : 0.17, now + durSec * 0.72);
          jetG.gain.exponentialRampToValueAtTime(0.0008, now + durSec + 0.16);

          const jet1 = this.ctx.createOscillator();
          const jet2 = this.ctx.createOscillator();
          jet1.type = 'sawtooth';
          jet2.type = 'sawtooth';
          jet1.frequency.setValueAtTime(150 + clamped * 45, now);
          jet1.frequency.exponentialRampToValueAtTime(isHyper ? 920 : 680, now + Math.min(0.10, durSec * 0.45));
          jet1.frequency.exponentialRampToValueAtTime(160, now + durSec + 0.14);
          jet2.frequency.setValueAtTime(225 + clamped * 60, now);
          jet2.frequency.exponentialRampToValueAtTime(isHyper ? 1580 : 1180, now + Math.min(0.11, durSec * 0.48));
          jet2.frequency.exponentialRampToValueAtTime(210, now + durSec + 0.14);

          jet1.connect(shaper); jet2.connect(shaper);
          shaper.connect(lp); lp.connect(jetG); jetG.connect(out);
          if (space) jetG.connect(space);
          this.cleanupOnEnd(jet1, [jet1, jet2, shaper, lp, jetG]);
          jet1.start(now); jet2.start(now);
          jet1.stop(now + durSec + 0.18); jet2.stop(now + durSec + 0.18);

          // 3. Wide afterburner plasma torrent roar + sizzling tail
          this.playNoise(now, durSec + 0.14, isHyper ? 1200 : 1050, 0.75, isHyper ? 0.28 : 0.23, out);
          this.playNoise(now + 0.015, durSec + 0.08, 3600, 1.5, isHyper ? 0.16 : 0.12, out);
        });
      },
      playRocketLaunch(intensity = 0.9) {
        this.playKineticFlight({ tier: intensity >= 1.0 ? 'hyper' : 'rocket', isRocket: true, isHyper: intensity >= 1.0, intensity, travelMs: 240 });
      },
      playMachCrack(idx = 0, isHyper = false) {
        if (EngineBridge.headless || !this.enabled) return;
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          // Crisp supersonic whip-crack pop synced to Mach shock ring
          const pitch = (isHyper ? 1150 : 880) + idx * 170;
          this.playNoise(now, 0.055, 2900 + idx * 420, 1.4, isHyper ? 0.17 : 0.12, out);
          const snap = this.ctx.createOscillator();
          const sg = this.ctx.createGain();
          snap.type = 'triangle';
          snap.frequency.setValueAtTime(pitch, now);
          snap.frequency.exponentialRampToValueAtTime(160, now + 0.048);
          sg.gain.setValueAtTime(isHyper ? 0.14 : 0.10, now);
          sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          snap.connect(sg); sg.connect(out);
          this.cleanupOnEnd(snap, [snap, sg]);
          snap.start(now); snap.stop(now + 0.06);
        });
      },
      playKineticImpact(profileOrIntensity = 0.9) {
        if (EngineBridge.headless || !this.enabled) return;
        const prof = (typeof profileOrIntensity === 'object' && profileOrIntensity !== null)
          ? profileOrIntensity
          : {
            tier: profileOrIntensity >= 1.0 ? 'hyper' : (profileOrIntensity >= 0.6 ? 'rocket' : 'medium'),
            isRocket: profileOrIntensity >= 0.6,
            isHyper: profileOrIntensity >= 1.0,
            intensity: Number(profileOrIntensity) || 0.9
          };
        const tier = prof.tier || 'medium';
        if (tier === 'absorb' || tier === 'low') {
          this.play('telepathrow_impact');
          return;
        }
        const isRocket = !!prof.isRocket;
        const isHyper = tier === 'hyper' || !!prof.isHyper;
        const clamped = Math.max(0.35, Math.min(1.35, Number(prof.intensity) || 0.85));

        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          if (isRocket && typeof BGM !== 'undefined' && BGM.duck) {
            BGM.duck(isHyper ? 0.54 : 0.62, isHyper ? 0.75 : 0.55);
          }

          // 1. Seismic sub-bass earth-shaker drop
          const sub = this.ctx.createOscillator();
          const subG = this.ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(isHyper ? 150 : (isRocket ? 135 : 120), now);
          sub.frequency.exponentialRampToValueAtTime(isHyper ? 20 : 26, now + (isHyper ? 0.64 : (isRocket ? 0.48 : 0.32)));
          subG.gain.setValueAtTime(0.0008, now);
          subG.gain.linearRampToValueAtTime(isHyper ? 0.32 : (isRocket ? 0.26 : 0.20), now + 0.006);
          subG.gain.exponentialRampToValueAtTime(0.0008, now + (isHyper ? 0.72 : (isRocket ? 0.54 : 0.36)));
          sub.connect(subG); subG.connect(out);
          this.cleanupOnEnd(sub, [sub, subG]);
          sub.start(now); sub.stop(now + (isHyper ? 0.75 : 0.58));

          // 2. Overdriven kinetic shockwave detonation body
          if (isRocket) {
            const shaper = this.ctx.createWaveShaper();
            if (typeof this.getWeaponDrive === 'function') shaper.curve = this.getWeaponDrive(isHyper ? 20 : 16);
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(isHyper ? 3200 : 2400, now);
            lp.frequency.exponentialRampToValueAtTime(220, now + (isHyper ? 0.62 : 0.44));
            const bg = this.ctx.createGain();
            bg.gain.setValueAtTime(isHyper ? 0.26 : 0.20, now);
            bg.gain.exponentialRampToValueAtTime(0.0008, now + (isHyper ? 0.66 : 0.48));
            const oscs = (isHyper ? [86, 129, 174] : [104, 156]).map((f) => {
              const o = this.ctx.createOscillator();
              o.type = 'sawtooth';
              o.frequency.setValueAtTime(f * 1.18, now);
              o.frequency.exponentialRampToValueAtTime(f * 0.52, now + (isHyper ? 0.58 : 0.42));
              o.connect(shaper);
              o.start(now); o.stop(now + (isHyper ? 0.68 : 0.50));
              return o;
            });
            shaper.connect(lp); lp.connect(bg); bg.connect(out);
            if (space) bg.connect(space);
            this.cleanupOnEnd(oscs[0], [...oscs, shaper, lp, bg]);
          }

          // 3. Heavy blast crunch + cascading crystalline Telepastone shatter shards
          this.playNoise(now, isHyper ? 0.48 : 0.32, isHyper ? 920 : 1350, 0.85, isHyper ? 0.28 : (isRocket ? 0.22 : 0.16), out);
          this.playNoise(now + 0.025, 0.24, 3800, 1.6, isHyper ? 0.18 : 0.13, out);
          const shardTaps = isHyper ? [0.04, 0.09, 0.15, 0.22] : (isRocket ? [0.04, 0.10, 0.17] : [0.05, 0.12]);
          shardTaps.forEach((off, idx) => {
            const t = now + off;
            const c = this.ctx.createOscillator();
            const cg = this.ctx.createGain();
            c.type = 'sine';
            const f = (1650 + idx * 420 + clamped * 280);
            c.frequency.setValueAtTime(f, t);
            c.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.14);
            cg.gain.setValueAtTime((isHyper ? 0.085 : 0.06) / (1 + idx * 0.25), t);
            cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
            c.connect(cg); cg.connect(out);
            if (space) cg.connect(space);
            this.cleanupOnEnd(c, [c, cg]);
            c.start(t); c.stop(t + 0.18);
          });
        });
      },
      playTelepacatchField(profile = null) {
        if (EngineBridge.headless || !this.enabled) return;
        const catchNorm = Math.min(1.45, Math.max(0.24, Number(profile && profile.catchNorm) || 0.5));
        const durSec = Math.min(0.52, Math.max(0.22, ((Number(profile && profile.brakeAddMs) || 260) / 1000) * 0.95));
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.01;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          // Resonant psychic field hum + velocity-braking filter sweep
          const hum = this.ctx.createOscillator();
          const sub = this.ctx.createOscillator();
          const bp = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          hum.type = 'sawtooth';
          sub.type = 'sine';
          const startFreq = 420 + catchNorm * 340;
          const endFreq = 145 + catchNorm * 65;
          hum.frequency.setValueAtTime(startFreq, now);
          hum.frequency.exponentialRampToValueAtTime(endFreq, now + durSec);
          sub.frequency.setValueAtTime(110 + catchNorm * 45, now);
          sub.frequency.exponentialRampToValueAtTime(62, now + durSec);
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1350 + catchNorm * 900, now);
          bp.frequency.exponentialRampToValueAtTime(340 + catchNorm * 140, now + durSec);
          bp.Q.setValueAtTime(3.2, now);
          const peak = Math.min(0.18, 0.075 + catchNorm * 0.065);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(peak, now + 0.035);
          g.gain.exponentialRampToValueAtTime(0.0008, now + durSec + 0.04);
          hum.connect(bp); sub.connect(bp); bp.connect(g); g.connect(out);
          if (space) g.connect(space);
          this.cleanupOnEnd(hum, [hum, sub, bp, g]);
          hum.start(now); sub.start(now);
          hum.stop(now + durSec + 0.06); sub.stop(now + durSec + 0.06);

          // Tangential friction hiss as the stone drags through the braking field
          this.playNoise(now, durSec * 0.9, 1900 + catchNorm * 800, 2.2, Math.min(0.12, 0.045 + catchNorm * 0.045), out);
        });
      },
      playTelepacatchFieldBreak(profile = null) {
        if (EngineBridge.headless || !this.enabled) return;
        const catchNorm = Math.min(1.45, Math.max(0.24, Number(profile && profile.catchNorm) || 0.5));
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.008;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          // Crystalline psychic-field fracture chimes + power-down drop
          [0, 3, 6].forEach((deg, idx) => {
            const t = now + idx * 0.022;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            const f0 = this.getKeyFreq(deg, 3) * (1.0 + catchNorm * 0.08);
            o.frequency.setValueAtTime(f0, t);
            o.frequency.exponentialRampToValueAtTime(f0 * 0.52, t + 0.16);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(Math.min(0.11, 0.05 + catchNorm * 0.035), t + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(t); o.stop(t + 0.2);
          });
          this.playNoise(now, 0.16, 3600, 3.0, Math.min(0.11, 0.05 + catchNorm * 0.04), out);
        });
      },
      playKineticCatch(profile = null) {
        if (EngineBridge.headless || !this.enabled) return;
        const isCatchActive = !!(profile && profile.catchActive);
        const eqNorm = isCatchActive
          ? Math.min(1.5, Math.max(0.22, Number(profile.equationNorm) || 0.5))
          : 0.45;
        const isHigh = !!(profile && (profile.isRocket || profile.tier === 'medium' || isCatchActive));
        const isRocket = !!(profile && (profile.isRocket || (isCatchActive && eqNorm >= 0.72)));
        const isCataclysmic = !!(isCatchActive && eqNorm >= 1.1);
        if (!isHigh) {
          this.play('red_absorb');
          return;
        }
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();

          // 1. Kinetic arrest thump + tangential spark braking hiss (scaled with equation force)
          const thump = this.ctx.createOscillator();
          const tg = this.ctx.createGain();
          thump.type = 'sine';
          thump.frequency.setValueAtTime((isCataclysmic ? 175 : (isRocket ? 150 : 118)) + eqNorm * 18, now);
          thump.frequency.exponentialRampToValueAtTime(isCataclysmic ? 34 : 44, now + (isCataclysmic ? 0.24 : 0.18));
          tg.gain.setValueAtTime(0.0008, now);
          tg.gain.linearRampToValueAtTime(Math.min(0.28, (isRocket ? 0.18 : 0.12) + eqNorm * 0.07), now + 0.006);
          tg.gain.exponentialRampToValueAtTime(0.001, now + (isCataclysmic ? 0.28 : 0.22));
          thump.connect(tg); tg.connect(out);
          this.cleanupOnEnd(thump, [thump, tg]);
          thump.start(now); thump.stop(now + (isCataclysmic ? 0.30 : 0.24));
          this.playNoise(now, isCataclysmic ? 0.40 : (isRocket ? 0.32 : 0.22), 2100 + eqNorm * 500, 1.8, Math.min(0.18, 0.08 + eqNorm * 0.06), out);

          // 2. Decelerating magneto-vortex braking turbine sweep (matches catch swirl deceleration!)
          const brk = this.ctx.createOscillator();
          const bp = this.ctx.createBiquadFilter();
          const bg = this.ctx.createGain();
          brk.type = 'sawtooth';
          brk.frequency.setValueAtTime(860 + eqNorm * 680, now);
          brk.frequency.exponentialRampToValueAtTime(200, now + 0.42);
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1650 + eqNorm * 700, now);
          bp.frequency.exponentialRampToValueAtTime(400, now + 0.42);
          bp.Q.setValueAtTime(2.6, now);
          bg.gain.setValueAtTime(0.002, now);
          bg.gain.linearRampToValueAtTime(Math.min(0.18, 0.085 + eqNorm * 0.065), now + 0.03);
          bg.gain.exponentialRampToValueAtTime(0.0008, now + 0.46);
          brk.connect(bp); bp.connect(bg); bg.connect(out);
          if (space) bg.connect(space);
          this.cleanupOnEnd(brk, [brk, bp, bg]);
          brk.start(now); brk.stop(now + 0.48);

          // 3. Orbit lock-in harmonic chime once momentum is captured (richer chord at high equation force)
          const notes = isCataclysmic ? [0, 4, 7, 11, 14] : (isRocket ? [0, 4, 7, 11] : [0, 4, 7]);
          notes.forEach((deg, i) => {
            const t = now + 0.21 + i * 0.05;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = i >= 2 ? 'triangle' : 'sine';
            o.frequency.setValueAtTime(this.getKeyFreq(deg, 2), t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(Math.min(0.125, 0.075 + eqNorm * 0.032), t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0008, t + (isCataclysmic ? 0.42 : 0.32));
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(t); o.stop(t + (isCataclysmic ? 0.44 : 0.34));
          });
        });
      },
      playDuelStalemate(totalForce = 4) {
        if (EngineBridge.headless || !this.enabled) return;
        const scale = Math.min(1.4, Math.max(0.4, (Number(totalForce) || 4) / 12));
        this.runWhenReady(() => {
          const now = this.ctx.currentTime + 0.015;
          const out = this.getTelepaOut();
          const space = this.getSpaceOut();
          // Two opposing tones collapsing into hollow electromagnetic cancellation burst
          [220, 311.13].forEach((f, idx) => {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(f * (1 + scale * 0.2), now);
            o.frequency.exponentialRampToValueAtTime(idx === 0 ? 74 : 110, now + 0.34);
            g.gain.setValueAtTime(0.13 * scale, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
            o.connect(g); g.connect(out);
            if (space) g.connect(space);
            this.cleanupOnEnd(o, [o, g]);
            o.start(now); o.stop(now + 0.40);
          });
          this.playNoise(now, 0.26, 1650, 2.2, 0.13 * scale, out);
        });
      }
    };

    // 30-Minute Continuous Master Soundtrack Suite (12 Seamless Deep-Space Movements, Web Audio API)
    const BGM = {
      enabled: true,
      volume: 0.75,
      playing: false,
      mode: 'menu_lydian',
      context: 'menu', // 'menu' | 'battle' | 'victory_ko' | 'victory_ascension' | 'defeat' | 'draw'
      pendingMode: null,
      manualTrackId: null, // null = Auto (Screen-Matched Hubs + Adaptive Battle); trackId = lock modal theme (still adapts Menu <-> Battle)
      movementIdx: 0,
      movementStep: 0,
      battleStep: 0,
      victoryStep: 0,
      rectSoloUnlocked: false,
      rectSoloStartBar: 0,
      tension: 0.22,     // Smoothed live combat tension [0..1]
      momentum: 0.0,     // Player advantage [-1..+1]
      eventHeat: 0.0,    // Decaying combat impact heat [0..0.35]
      duelHeat: 0.0,     // Decaying Tug-of-War duel focus boost [0..1]
      redProximity: 0.0, // Highest Red Stone count progress toward 8-stone Ascension [0..1]
      highStakes: false, // True when Hero HP <= 35% or either player has 6+ Red Stones
      turnOwner: 1,
      timer: null,
      step: 0,
      nextNoteTime: 0,
      masterGain: null,
      duckGain: null,
      masterFilter: null,
      limiter: null,
      masterCtx: null,
      TRACKS: [
        {
          id: 'menu_lydian',
          roman: 'I',
          title: 'Orbital Drift',
          modeName: 'F Lydian',
          westernMode: 'Lydian',
          rootMidi: 53, // F3
          scale: [0, 2, 4, 6, 7, 9, 11],
          bpm: 82,
          bars: 32,
          energy: 0.24,
          swing: 0.13,
          bossStyle: false,
          contextLabel: 'Title & Hub',
          // 4 x 8-bar evolving modal journeys (Drift, Groove, Breath, Horizon)
          sections: [
            [0, 0, 1, 1, 4, 4, 3, 1],
            [0, 4, 1, 5, 3, 1, 4, 0],
            [5, 5, 4, 4, 1, 1, 0, 4],
            [0, 1, 4, 5, 3, 4, 1, 0]
          ],
          chordProg: [0, 0, 1, 1, 4, 4, 3, 1],
          bassProg: [0, 0, 1, 1, 4, 4, 3, 1],
          arpPat: [0, -1, 4, -1, 6, -1, 4, -1, 2, -1, 4, -1, 7, -1, 4, -1],
          leadPat: [4, -1, -1, -1, 6, -1, 7, -1, 4, -1, -1, -1, 2, -1, -1, -1],
          motifA: [4, -1, -1, -1, -1, -1, 6, -1, 7, -1, -1, -1, -1, -1, -1, -1],
          motifB: [9, -1, -1, -1, 7, -1, 6, -1, 4, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 980
        },
        {
          id: 'tutorial_ionian',
          roman: 'II',
          title: 'First Light Protocol',
          modeName: 'C Ionian',
          westernMode: 'Ionian (Major)',
          rootMidi: 48, // C3
          scale: [0, 2, 4, 5, 7, 9, 11],
          bpm: 86,
          bars: 32,
          energy: 0.32,
          swing: 0.12,
          bossStyle: false,
          contextLabel: 'Tutorial & Manual',
          sections: [
            [0, 0, 4, 4, 5, 5, 3, 4],
            [0, 3, 5, 4, 0, 2, 3, 4],
            [5, 5, 3, 3, 0, 0, 4, 4],
            [0, 4, 5, 3, 1, 3, 4, 0]
          ],
          chordProg: [0, 0, 4, 4, 5, 5, 3, 4],
          bassProg: [0, 0, 4, 4, 5, 5, 3, 4],
          arpPat: [0, -1, 2, -1, 4, -1, 7, -1, 4, -1, 2, -1, 5, -1, 4, -1],
          leadPat: [7, -1, -1, -1, 4, -1, 5, -1, 4, -1, -1, -1, 2, -1, 0, -1],
          motifA: [4, -1, -1, -1, 7, -1, -1, -1, 5, -1, 4, -1, -1, -1, -1, -1],
          motifB: [7, -1, -1, -1, 9, -1, 7, -1, 4, -1, -1, -1, 2, -1, -1, -1],
          filterBase: 1080
        },
        {
          id: 'lab_mixolydian',
          roman: 'III',
          title: 'Blueprint Telemetry',
          modeName: 'G Mixolydian',
          westernMode: 'Mixolydian',
          rootMidi: 55, // G3
          scale: [0, 2, 4, 5, 7, 9, 10],
          bpm: 88,
          bars: 32,
          energy: 0.40,
          swing: 0.13,
          bossStyle: false,
          contextLabel: 'Design Lab',
          sections: [
            [0, 0, 6, 6, 3, 3, 4, 6],
            [0, 6, 3, 0, 5, 6, 3, 4],
            [3, 3, 6, 6, 0, 0, 4, 6],
            [0, 2, 3, 6, 4, 3, 6, 0]
          ],
          chordProg: [0, 0, 6, 6, 3, 3, 4, 6],
          bassProg: [0, 0, 6, 6, 3, 3, 4, 6],
          arpPat: [0, -1, 4, 6, 7, -1, 4, -1, 0, -1, 3, 6, 7, -1, 4, -1],
          leadPat: [6, -1, -1, 4, 2, -1, -1, 0, 6, -1, -1, 7, 4, -1, -1, -1],
          motifA: [6, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, 4, -1, -1, -1, -1],
          motifB: [7, -1, -1, -1, 6, -1, 4, -1, 3, -1, 4, -1, -1, -1, -1, -1],
          filterBase: 1120
        },
        {
          id: 'practice_dorian',
          roman: 'IV',
          title: 'Nebula Grid',
          modeName: 'D Dorian',
          westernMode: 'Dorian',
          rootMidi: 50, // D3
          scale: [0, 2, 3, 5, 7, 9, 10],
          bpm: 86,
          bars: 32,
          energy: 0.48,
          swing: 0.14,
          bossStyle: false,
          contextLabel: 'Standard Duel',
          sections: [
            [0, 0, 3, 3, 5, 5, 6, 3],
            [0, 3, 6, 2, 5, 3, 6, 4],
            [5, 5, 3, 3, 2, 2, 6, 4],
            [0, 2, 3, 5, 6, 3, 4, 0]
          ],
          chordProg: [0, 0, 3, 3, 5, 5, 6, 3],
          bassProg: [0, 0, 3, 3, 5, 5, 6, 3],
          arpPat: [0, -1, 2, 4, 5, -1, 4, -1, 0, -1, 5, 7, 6, -1, 4, -1],
          leadPat: [5, -1, -1, 4, 2, -1, 0, -1, 5, -1, -1, 7, 6, -1, 4, -1],
          motifA: [5, -1, -1, -1, 4, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1],
          motifB: [7, -1, -1, -1, 6, -1, 5, -1, 4, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 1080
        },
        {
          id: 'ladder_hub_lydian_b7',
          roman: 'V',
          title: 'Apex Signal',
          modeName: 'C Lydian Dominant',
          westernMode: 'Lydian Dominant',
          rootMidi: 48, // C3
          scale: [0, 2, 4, 6, 7, 9, 10],
          bpm: 84,
          bars: 32,
          energy: 0.42,
          swing: 0.13,
          bossStyle: false,
          contextLabel: 'Ranked Hub',
          sections: [
            [0, 0, 1, 1, 6, 6, 3, 6],
            [0, 1, 4, 6, 3, 1, 6, 0],
            [6, 6, 4, 4, 1, 1, 0, 6],
            [0, 3, 1, 4, 6, 4, 1, 0]
          ],
          chordProg: [0, 0, 1, 1, 6, 6, 3, 6],
          bassProg: [0, 0, 1, 1, 6, 6, 3, 6],
          arpPat: [0, -1, 3, -1, 4, -1, 6, -1, 7, -1, 6, -1, 4, -1, 3, -1],
          leadPat: [6, -1, -1, -1, 4, -1, 3, -1, 7, -1, -1, -1, 6, -1, 4, -1],
          motifA: [6, -1, -1, -1, 4, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1],
          motifB: [7, -1, -1, -1, 6, -1, 4, -1, 6, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 1040
        },
        {
          id: 'practice_aeolian',
          roman: 'VI',
          title: 'Obsidian Horizon',
          modeName: 'A Aeolian',
          westernMode: 'Aeolian (Minor)',
          rootMidi: 45, // A2
          scale: [0, 2, 3, 5, 7, 8, 10],
          bpm: 88,
          bars: 32,
          energy: 0.56,
          swing: 0.13,
          bossStyle: false,
          contextLabel: 'Hard & Extreme',
          sections: [
            [0, 0, 5, 5, 2, 2, 6, 4],
            [0, 5, 3, 6, 2, 5, 4, 0],
            [5, 5, 3, 3, 6, 6, 4, 4],
            [0, 2, 5, 3, 6, 5, 4, 0]
          ],
          chordProg: [0, 0, 5, 5, 2, 2, 6, 4],
          bassProg: [0, 0, 5, 5, 2, 2, 6, 4],
          arpPat: [0, -1, 4, -1, 7, -1, 5, -1, 4, -1, 2, -1, 0, -1, 4, -1],
          leadPat: [0, -1, -1, -1, 4, -1, 5, -1, 7, -1, -1, 5, 4, -1, 2, -1],
          motifA: [4, -1, -1, -1, 5, -1, 4, -1, 2, -1, -1, -1, -1, -1, -1, -1],
          motifB: [7, -1, -1, -1, 5, -1, -1, -1, 4, -1, 2, -1, 0, -1, -1, -1],
          filterBase: 1020
        },
        {
          id: 'ladder_match_dorian',
          roman: 'VII',
          title: 'Neon Synapse',
          modeName: 'E Dorian',
          westernMode: 'Dorian',
          rootMidi: 52, // E3
          scale: [0, 2, 3, 5, 7, 9, 10],
          bpm: 92,
          bars: 32,
          energy: 0.64,
          swing: 0.12,
          bossStyle: false,
          contextLabel: 'Ranked Match',
          sections: [
            [0, 0, 3, 3, 6, 6, 5, 6],
            [0, 3, 5, 6, 0, 2, 3, 4],
            [6, 6, 5, 5, 3, 3, 4, 6],
            [0, 3, 6, 5, 3, 2, 4, 0]
          ],
          chordProg: [0, 0, 3, 3, 6, 6, 5, 6],
          bassProg: [0, 0, 3, 3, 6, 6, 5, 6],
          arpPat: [0, -1, 4, 6, 7, -1, 5, -1, 4, -1, 2, 5, 4, -1, 0, -1],
          leadPat: [7, -1, -1, 6, 4, -1, -1, 2, 7, -1, -1, 9, 7, -1, 4, -1],
          motifA: [7, -1, -1, -1, 6, -1, 4, -1, -1, -1, 2, -1, -1, -1, -1, -1],
          motifB: [9, -1, -1, -1, 7, -1, 5, -1, 4, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 1160
        },
        {
          id: 'tournament_mixolydian',
          roman: 'VIII',
          title: 'Aegis Citadel',
          modeName: 'D Mixolydian',
          westernMode: 'Mixolydian',
          rootMidi: 50, // D3
          scale: [0, 2, 4, 5, 7, 9, 10],
          bpm: 90,
          bars: 32,
          energy: 0.60,
          swing: 0.12,
          bossStyle: false,
          contextLabel: 'Tournament Cup',
          sections: [
            [0, 0, 6, 6, 3, 3, 4, 6],
            [0, 4, 6, 3, 0, 5, 3, 4],
            [3, 3, 4, 4, 6, 6, 0, 4],
            [0, 6, 3, 4, 5, 6, 4, 0]
          ],
          chordProg: [0, 0, 6, 6, 3, 3, 4, 6],
          bassProg: [0, 0, 6, 6, 3, 3, 4, 6],
          arpPat: [0, -1, 2, 4, 6, -1, 7, -1, 6, -1, 4, 2, 4, -1, 0, -1],
          leadPat: [4, -1, -1, 6, 7, -1, -1, 9, 7, -1, 6, -1, 4, -1, -1, -1],
          motifA: [4, -1, -1, -1, 6, -1, 7, -1, -1, -1, 4, -1, -1, -1, -1, -1],
          motifB: [9, -1, -1, -1, 7, -1, 6, -1, 4, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 1180
        },
        {
          id: 'gatekeeper_phrygian',
          roman: 'IX',
          title: 'Threshold Protocol',
          modeName: 'E Phrygian',
          westernMode: 'Phrygian',
          rootMidi: 52, // E3
          scale: [0, 1, 3, 5, 7, 8, 10],
          bpm: 96,
          bars: 32,
          energy: 0.72,
          swing: 0.03,
          bossStyle: true,
          contextLabel: 'Gatekeeper',
          sections: [
            [0, 0, 1, 1, 0, 0, 6, 1],
            [0, 1, 3, 1, 0, 5, 6, 1],
            [5, 5, 6, 6, 3, 3, 1, 1],
            [0, 1, 5, 6, 3, 1, 6, 0]
          ],
          chordProg: [0, 0, 1, 1, 0, 0, 6, 1],
          bassProg: [0, 0, 1, 1, 0, 0, 6, 1],
          arpPat: [0, -1, 1, 4, 5, -1, 4, -1, 0, -1, 4, 7, 5, -1, 1, -1],
          leadPat: [4, -1, -1, 5, 4, -1, 1, -1, 0, -1, -1, 4, 1, -1, 0, -1],
          motifA: [4, -1, -1, -1, 5, -1, 4, -1, 1, -1, -1, -1, 0, -1, -1, -1],
          motifB: [7, -1, -1, -1, 5, -1, 4, -1, 1, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 1040
        },
        {
          id: 'boss_locrian',
          roman: 'X',
          title: 'Event Horizon',
          modeName: 'B Locrian',
          westernMode: 'Locrian',
          rootMidi: 47, // B2
          scale: [0, 1, 3, 5, 6, 8, 10],
          bpm: 98,
          bars: 32,
          energy: 0.76,
          swing: 0.02,
          bossStyle: true,
          contextLabel: 'Grandmaster Boss',
          sections: [
            [0, 0, 1, 1, 5, 5, 4, 1],
            [0, 1, 3, 5, 6, 5, 1, 0],
            [5, 5, 3, 3, 1, 1, 6, 1],
            [0, 1, 4, 5, 6, 3, 1, 0]
          ],
          chordProg: [0, 0, 1, 1, 5, 5, 4, 1],
          bassProg: [0, 0, 1, 1, 5, 5, 4, 1],
          arpPat: [0, -1, 3, -1, 4, -1, 6, -1, 4, -1, 3, -1, 1, -1, 0, -1],
          leadPat: [4, -1, -1, 6, 4, -1, -1, 1, 3, -1, -1, 4, 1, -1, -1, -1],
          motifA: [3, -1, -1, -1, 4, -1, -1, -1, 1, -1, -1, -1, 0, -1, -1, -1],
          motifB: [6, -1, -1, -1, 4, -1, 3, -1, 1, -1, -1, -1, -1, -1, -1, -1],
          filterBase: 980
        },
        {
          id: 'final_boss_phrygian_dom',
          roman: 'XI',
          title: 'Singularity Core',
          modeName: 'E Phrygian Dominant',
          westernMode: 'Phrygian Dominant',
          rootMidi: 52, // E3
          scale: [0, 1, 4, 5, 7, 8, 10],
          bpm: 100,
          bars: 32,
          energy: 0.84,
          swing: 0.02,
          bossStyle: true,
          contextLabel: 'Final Boss & Gauntlet',
          sections: [
            [0, 0, 1, 1, 2, 2, 5, 1],
            [0, 1, 4, 5, 6, 5, 1, 0],
            [5, 5, 4, 4, 2, 2, 1, 1],
            [0, 1, 2, 4, 5, 6, 1, 0]
          ],
          chordProg: [0, 0, 1, 1, 2, 2, 5, 1],
          bassProg: [0, 0, 1, 1, 2, 2, 5, 1],
          arpPat: [0, -1, 2, 4, 7, -1, 5, -1, 4, -1, 2, 4, 7, -1, 4, -1],
          leadPat: [7, -1, -1, 8, 7, -1, 4, -1, 2, -1, -1, 4, 2, -1, 1, -1],
          motifA: [7, -1, -1, -1, 8, -1, 7, -1, 4, -1, -1, -1, 2, -1, -1, -1],
          motifB: [9, -1, -1, -1, 7, -1, 4, -1, 2, -1, 1, -1, 0, -1, -1, -1],
          filterBase: 1120
        },
        {
          id: 'gameover_harmonic_minor',
          roman: 'XII',
          title: 'Starlight Debrief',
          modeName: 'A Harmonic Minor',
          westernMode: 'Harmonic Minor',
          rootMidi: 45, // A2
          scale: [0, 2, 3, 5, 7, 8, 11],
          bpm: 78,
          bars: 32,
          energy: 0.28,
          swing: 0.13,
          bossStyle: false,
          contextLabel: 'Post-Match Debrief',
          sections: [
            [0, 0, 5, 5, 3, 3, 4, 0],
            [0, 5, 2, 5, 3, 0, 4, 0],
            [5, 5, 3, 3, 0, 0, 4, 4],
            [0, 3, 5, 2, 3, 4, 0, 0]
          ],
          chordProg: [0, 0, 5, 5, 3, 3, 4, 0],
          bassProg: [0, 0, 5, 5, 3, 3, 4, 0],
          arpPat: [0, -1, 2, -1, 4, -1, 7, -1, 6, -1, 4, -1, 2, -1, 0, -1],
          leadPat: [7, -1, -1, -1, 6, -1, 4, -1, 2, -1, -1, -1, 4, -1, 0, -1],
          motifA: [4, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1, -1, -1, -1, -1],
          motifB: [7, -1, -1, -1, 5, -1, 4, -1, 2, -1, -1, -1, 0, -1, -1, -1],
          filterBase: 920
        }
      ],
      getSuiteDurationSeconds() {
        return Math.round(this.TRACKS.reduce((acc, t) => acc + (t.bars * 4 * 60 / t.bpm), 0));
      },
      midiToFreq(m) {
        return 440 * Math.pow(2, (m - 69) / 12);
      },
      scaleFreq(track, deg, octaveShift = 0) {
        const sc = (track && track.scale && track.scale.length) ? track.scale : [0, 2, 3, 5, 7, 9, 10];
        const root = (track && typeof track.rootMidi === 'number') ? track.rootMidi : 50;
        const len = sc.length;
        const oct = Math.floor(deg / len) + octaveShift;
        const idx = ((deg % len) + len) % len;
        return this.midiToFreq(root + sc[idx] + oct * 12);
      },
      // Voice a rich modal chord (triad + 7th/9th/sus color) cleanly inside the warm 185-540 Hz bed
      modalChordFreqs(track, rootDeg, color = 'add9') {
        const intervals = color === 'sus2'
          ? [0, 1, 4, 7]
          : (color === 'maj7' ? [0, 2, 4, 6] : (color === 'quartal' ? [0, 3, 6, 7] : [0, 2, 4, 8]));
        return intervals.map((iv, idx) => {
          let f = this.scaleFreq(track, rootDeg + iv, 0);
          while (f < 185) f *= 2;
          while (f > (idx === 3 ? 620 : 520)) f *= 0.5;
          return f;
        });
      },
      // Anchor bass fundamental cleanly in the 50-118 Hz warm sub/analog pocket
      bassFreq(track, deg) {
        let f = this.scaleFreq(track, deg, -1);
        while (f > 118) f *= 0.5;
        while (f < 48) f *= 2;
        return f;
      },
      getTrack(idOrMode) {
        if (idOrMode) {
          const exact = this.TRACKS.find(t => t.id === idOrMode);
          if (exact) return exact;
        }
        return this.TRACKS[this.movementIdx % this.TRACKS.length] || this.TRACKS[0];
      },
      getCurrentTrack() {
        if (this.manualTrackId) return this.getTrack(this.manualTrackId);
        if (this.context === 'battle') return this.getAdaptiveTrack();
        if (this.context === 'defeat' || this.context === 'draw') return this.getTrack('gameover_harmonic_minor');
        return this.TRACKS[this.movementIdx % this.TRACKS.length] || this.TRACKS[0];
      },
      pickBattleTrackId() {
        return this.getCurrentTrack().id;
      },
      resolveTrackId(modeOrId) {
        if (this.manualTrackId) return this.manualTrackId;
        if (modeOrId && this.TRACKS.some(t => t.id === modeOrId)) return modeOrId;
        return this.getCurrentTrack().id;
      },
      syncBattleTrack() {
        this.syncNowPlayingUI();
      },
      setManualTrack(trackId) {
        if (trackId && this.TRACKS.some(t => t.id === trackId)) {
          const idx = this.TRACKS.findIndex(t => t.id === trackId);
          this.manualTrackId = trackId;
          this.movementIdx = idx >= 0 ? idx : 0;
          this.movementStep = 0;
          this.battleStep = 0;
          this.mode = trackId;
          this.nextNoteTime = 0;
          this.resetOut();
          if (this.playing) this.scheduleAhead(0.85);
        } else {
          this.manualTrackId = null;
          if (this.context === 'menu') {
            this.movementIdx = 0;
            this.mode = 'menu_lydian';
          } else {
            this.mode = this.getCurrentTrack().id;
          }
          this.nextNoteTime = 0;
          this.resetOut();
          if (this.playing) this.scheduleAhead(0.85);
        }
        this.syncNowPlayingUI();
      },
      getOut() {
        if (!SFX.ctx) return null;
        if (!this.masterGain || this.masterCtx !== SFX.ctx) {
          this.masterCtx = SFX.ctx;
          const t = SFX.ctx.currentTime;
          this.masterGain = SFX.ctx.createGain();
          this.masterGain.gain.setValueAtTime(this.volume, t);
          // Dedicated sidechain-style ducking bus so combat SFX breathe cleanly through the mix
          this.duckGain = SFX.ctx.createGain();
          this.duckGain.gain.setValueAtTime(1.0, t);
          // Calibrated headroom trim: default 75% Music sits clearly and richly in the mix
          const busTrim = SFX.ctx.createGain();
          busTrim.gain.setValueAtTime(0.56, t);
          this.busTrim = busTrim;

          // Sub-rumble cleanup (42 Hz)
          const masterHp = SFX.ctx.createBiquadFilter();
          masterHp.type = 'highpass';
          masterHp.frequency.setValueAtTime(42, t);
          masterHp.Q.setValueAtTime(0.7, t);
          this.masterHp = masterHp;

          // Low-mid boxiness relief (185 Hz, -3.2 dB) so warm pads and bass stay clean
          const humNotch = SFX.ctx.createBiquadFilter();
          humNotch.type = 'peaking';
          humNotch.frequency.setValueAtTime(185, t);
          humNotch.Q.setValueAtTime(1.1, t);
          humNotch.gain.setValueAtTime(-2.0, t);
          this.humNotch = humNotch;

          // Upper-mid SFX pocket carve (2850 Hz, -4.2 dB) so UI/combat SFX cut effortlessly on top
          const sfxCarve = SFX.ctx.createBiquadFilter();
          sfxCarve.type = 'peaking';
          sfxCarve.frequency.setValueAtTime(2850, t);
          sfxCarve.Q.setValueAtTime(0.9, t);
          sfxCarve.gain.setValueAtTime(-2.2, t);
          this.sfxCarve = sfxCarve;

          // Silky dynamic master lowpass (smoothly modulated by context, turn owner, tension & duels)
          const warm = SFX.ctx.createBiquadFilter();
          warm.type = 'lowpass';
          warm.frequency.setValueAtTime(3400, t);
          warm.Q.setValueAtTime(0.6, t);
          this.masterFilter = warm;
          try {
            const comp = SFX.ctx.createDynamicsCompressor();
            comp.threshold.setValueAtTime(-16, t);
            comp.knee.setValueAtTime(14, t);
            comp.ratio.setValueAtTime(3.0, t);
            comp.attack.setValueAtTime(0.016, t);
            comp.release.setValueAtTime(0.24, t);
            this.limiter = comp;
            this.masterGain.connect(this.duckGain);
            this.duckGain.connect(busTrim);
            busTrim.connect(masterHp);
            masterHp.connect(humNotch);
            humNotch.connect(sfxCarve);
            sfxCarve.connect(warm);
            warm.connect(comp);
            comp.connect(SFX.getOut() || SFX.ctx.destination);
          } catch (e) {
            this.limiter = null;
            this.masterGain.connect(this.duckGain);
            this.duckGain.connect(busTrim);
            busTrim.connect(masterHp);
            masterHp.connect(humNotch);
            humNotch.connect(sfxCarve);
            sfxCarve.connect(warm);
            warm.connect(SFX.getOut() || SFX.ctx.destination);
          }
        }
        return this.masterGain;
      },
      // Tempo-synced warm stereo tape echo (dotted-8th L / 8th R cross-feedback)
      getEchoOut() {
        const out = this.getOut();
        if (!out || !SFX.ctx) return null;
        const dotted8 = Math.max(0.24, Math.min(0.54, this.getStepDur() * 3));
        if (!this.echoIn || this.echoCtx !== SFX.ctx) {
          this.echoCtx = SFX.ctx;
          const t = SFX.ctx.currentTime;
          const inp = SFX.ctx.createGain();
          const delL = SFX.ctx.createDelay(1.2);
          const delR = SFX.ctx.createDelay(1.2);
          delL.delayTime.setValueAtTime(dotted8, t);
          delR.delayTime.setValueAtTime(dotted8 * 0.75, t);
          const eHp = SFX.ctx.createBiquadFilter();
          eHp.type = 'highpass';
          eHp.frequency.setValueAtTime(340, t);
          eHp.Q.setValueAtTime(0.7, t);
          const filt = SFX.ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(2150, t);
          filt.Q.setValueAtTime(0.7, t);
          const fb = SFX.ctx.createGain();
          fb.gain.setValueAtTime(0.28, t);
          const wet = SFX.ctx.createGain();
          wet.gain.setValueAtTime(0.24, t);
          inp.connect(delL);
          delL.connect(eHp);
          eHp.connect(filt);
          filt.connect(delR);
          delR.connect(fb);
          fb.connect(delL);
          const panL = this.connectWithPan(filt, wet, -0.45);
          const panR = this.connectWithPan(delR, wet, 0.45);
          wet.connect(out);
          this.echoIn = inp;
          this.echoDelay = delL;
          this.echoDelayR = delR;
          this.echoHp = eHp;
          this.echoFilter = filt;
          this.echoFb = fb;
          this.echoWet = wet;
          this.echoPanL = panL;
          this.echoPanR = panR;
        } else if (this.echoDelay && this.echoDelayR) {
          const t = SFX.ctx.currentTime;
          try {
            this.echoDelay.delayTime.setTargetAtTime(dotted8, t, 0.35);
            this.echoDelayR.delayTime.setTargetAtTime(dotted8 * 0.75, t, 0.35);
          } catch (e) {}
        }
        return this.echoIn;
      },
      // Cached algorithmic velvet stereo plate reverb (lush Transistor / FTL ambience, zero metallic ring)
      createSpaceImpulse(ctx, seconds = 2.1, decay = 2.8) {
        const sr = ctx.sampleRate || 44100;
        const len = Math.max(1, Math.floor(sr * seconds));
        const buf = ctx.createBuffer(2, len, sr);
        const preDelaySamples = Math.floor(sr * 0.016);
        for (let ch = 0; ch < 2; ch++) {
          const data = buf.getChannelData(ch);
          let lpState = 0;
          // Deterministic lightweight PRNG so impulse is smooth & identical across sessions
          let seed = ch === 0 ? 13379 : 48271;
          for (let i = 0; i < len; i++) {
            if (i < preDelaySamples) { data[i] = 0; continue; }
            seed = (seed * 16807) % 2147483647;
            const white = (seed / 1073741823.5) - 1.0;
            const env = Math.pow(1 - (i - preDelaySamples) / (len - preDelaySamples), decay);
            // Soft one-pole damping keeps the tail silky and warm
            lpState = lpState * 0.68 + white * 0.32;
            data[i] = lpState * env * 0.42;
          }
        }
        return buf;
      },
      getSpaceOut() {
        const out = this.getOut();
        if (!out || !SFX.ctx) return null;
        if (!this.spaceIn || this.spaceCtx !== SFX.ctx) {
          this.spaceCtx = SFX.ctx;
          const t = SFX.ctx.currentTime;
          const inp = SFX.ctx.createGain();
          const hp = SFX.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(240, t);
          hp.Q.setValueAtTime(0.7, t);
          const lp = SFX.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(3200, t);
          lp.Q.setValueAtTime(0.65, t);
          const wet = SFX.ctx.createGain();
          wet.gain.setValueAtTime(0.32, t);
          this.spaceIn = inp;
          this.spaceHp = hp;
          this.spaceLp = lp;
          this.spaceWet = wet;
          // Lightweight stereo diffused dual-delay space (avoids heavy 2.1s stereo FFT ConvolverNode CPU spikes over Bluetooth)
          const d1 = SFX.ctx.createDelay(1.0);
          const d2 = SFX.ctx.createDelay(1.0);
          d1.delayTime.setValueAtTime(0.17, t);
          d2.delayTime.setValueAtTime(0.29, t);
          const fb = SFX.ctx.createGain();
          fb.gain.setValueAtTime(0.30, t);
          inp.connect(hp); hp.connect(d1); d1.connect(lp); lp.connect(d2);
          d2.connect(fb); fb.connect(d1);
          const spPanL = this.connectWithPan(lp, wet, -0.35);
          const spPanR = this.connectWithPan(d2, wet, 0.35);
          wet.connect(out);
          this.spaceD1 = d1; this.spaceD2 = d2; this.spaceFb = fb;
          this.spacePanL = spPanL; this.spacePanR = spPanR;
        }
        return this.spaceIn;
      },
      // Alias kept for compatibility
      getCathedralOut() {
        return this.getSpaceOut();
      },
      resetOut() {
        const oldMaster = this.masterGain;
        const busNodes = [
          this.echoIn, this.echoDelay, this.echoDelayR, this.echoHp, this.echoFilter, this.echoFb, this.echoWet, this.echoPanL, this.echoPanR,
          this.spaceIn, this.spaceHp, this.spaceLp, this.spaceConv, this.spaceWet, this.spaceD1, this.spaceD2, this.spaceFb, this.spacePanL, this.spacePanR,
          this.masterGain, this.duckGain, this.busTrim, this.masterHp, this.humNotch, this.sfxCarve, this.masterFilter, this.limiter
        ];
        this.echoIn = this.echoDelay = this.echoDelayR = this.echoHp = this.echoFilter = this.echoFb = this.echoWet = this.echoPanL = this.echoPanR = this.echoCtx = null;
        this.spaceIn = this.spaceHp = this.spaceLp = this.spaceConv = this.spaceWet = this.spaceD1 = this.spaceD2 = this.spaceFb = this.spacePanL = this.spacePanR = this.spaceCtx = null;
        this.masterGain = this.duckGain = this.busTrim = this.masterHp = this.humNotch = this.sfxCarve = this.masterFilter = this.limiter = this.masterCtx = null;
        if (oldMaster && SFX.ctx) {
          const t = SFX.ctx.currentTime;
          try {
            oldMaster.gain.cancelScheduledValues(t);
            oldMaster.gain.setValueAtTime(Math.max(0.0001, oldMaster.gain.value), t);
            oldMaster.gain.linearRampToValueAtTime(0.0001, t + 0.025);
          } catch (e) {}
          setTimeout(() => {
            for (const n of busNodes) {
              if (n) { try { n.disconnect(); } catch (e) {} }
            }
          }, 45);
        } else {
          for (const n of busNodes) {
            if (n) { try { n.disconnect(); } catch (e) {} }
          }
        }
      },
      getStepDur() {
        const tr = this.getCurrentTrack();
        if (this.context === 'victory_ko') return 60 / 108 / 4;
        if (this.context === 'victory_ascension') return 60 / 112 / 4;
        if (this.context === 'defeat') return 60 / 84 / 4;
        if (this.context === 'draw') return 60 / 86 / 4;
        if (this.context === 'battle') {
          const roundNum = (typeof G !== 'undefined' && G && G.round) ? G.round : 1;
          // Crisp arcade-groove pocket (90-100 normal, lifting gently to 100-108 in late rounds & Bosses)
          const escLift = roundNum >= 10 ? Math.min(6, 2 + Math.floor((roundNum - 10) * 0.6)) : Math.min(2, Math.floor((roundNum - 1) / 4));
          const capLift = this.rectSoloUnlocked ? 2 : 0;
          const baseBpm = (tr.bpm || 86) + 4;
          const maxBpm = tr.bossStyle ? 108 : 102;
          const bpm = Math.max(84, Math.min(maxBpm, baseBpm + escLift + capLift));
          return 60 / bpm / 4;
        }
        // Crisp arcade select-screen / lobby pocket (84-94 BPM)
        const menuBpm = Math.max(84, Math.min(94, tr.bossStyle ? Math.round((tr.bpm || 96) * 0.92) : ((tr.bpm || 82) + 4)));
        return 60 / menuBpm / 4;
      },
      getDriveCurve(amount = 24) {
        this._driveCurves = this._driveCurves || {};
        const key = String(amount);
        if (this._driveCurves[key]) return this._driveCurves[key];
        const n = 256;
        const curve = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const x = (i * 2) / n - 1;
          curve[i] = Math.tanh((x + 0.05 * x * x) * (1 + amount * 0.11));
        }
        this._driveCurves[key] = curve;
        return curve;
      },
      cleanupOnEnd(osc, nodes) {
        osc.onended = () => {
          for (const n of nodes) {
            try { n.disconnect(); } catch (e) {}
          }
        };
      },
      connectWithPan(node, dest, pan = 0) {
        if (!SFX.ctx || !pan || typeof SFX.ctx.createStereoPanner !== 'function') {
          node.connect(dest);
          return null;
        }
        const panner = SFX.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), SFX.ctx.currentTime);
        node.connect(panner);
        panner.connect(dest);
        return panner;
      },
      // 1. Crisp Arcade-Cabinet Gated Chord Stab (articulated FM/poly comp — zero floating whole-note drone!)
      playArcadeChord(freqs, dur, vol, when, cutoff = 1450, pan = 0) {
        if (!SFX.ctx || !freqs || !freqs.length) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const tightDur = Math.max(0.14, Math.min(dur, 0.72));

        const hp = SFX.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(210, t);
        hp.Q.setValueAtTime(0.7, t);

        const filt = SFX.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.Q.setValueAtTime(1.25, t);
        filt.frequency.setValueAtTime(Math.max(580, cutoff * 1.35), t);
        filt.frequency.exponentialRampToValueAtTime(Math.max(360, cutoff * 0.42), t + tightDur * 0.85);

        const g = SFX.ctx.createGain();
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0005, t + tightDur);

        hp.connect(filt);
        filt.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const echo = this.getEchoOut();
        const echoSend = echo ? SFX.ctx.createGain() : null;
        if (echo && echoSend) {
          echoSend.gain.setValueAtTime(0.24, t);
          (panner || g).connect(echoSend);
          echoSend.connect(echo);
        }

        const nodes = [hp, filt, g];
        if (panner) nodes.push(panner);
        if (echoSend) nodes.push(echoSend);
        let lastOsc = null;
        const count = Math.min(4, freqs.length);
        for (let i = 0; i < count; i++) {
          let f = freqs[i];
          if (f < 185) f *= 2;
          const oTri = SFX.ctx.createOscillator();
          oTri.type = 'triangle';
          oTri.frequency.setValueAtTime(f, t);
          oTri.detune.setValueAtTime(i % 2 === 0 ? -3 : 3, t);

          const oSaw = SFX.ctx.createOscillator();
          const sawG = SFX.ctx.createGain();
          oSaw.type = 'sawtooth';
          oSaw.frequency.setValueAtTime(f, t);
          oSaw.detune.setValueAtTime(i % 2 === 0 ? 5 : -5, t);
          sawG.gain.setValueAtTime(0.30, t);

          oTri.connect(hp);
          oSaw.connect(sawG); sawG.connect(hp);
          oTri.start(t); oSaw.start(t);
          oTri.stop(t + tightDur + 0.03); oSaw.stop(t + tightDur + 0.03);
          nodes.push(oTri, oSaw, sawG);
          lastOsc = oTri;
        }
        if (lastOsc) this.cleanupOnEnd(lastOsc, nodes);
      },
      // Compatibility alias routed cleanly through gated arcade chords (never floats)
      playWarmPad(freqs, dur, vol, when, cutoff = 1250, width = 0) {
        this.playArcadeChord(freqs, Math.min(dur, 0.65), vol, when, cutoff, width ? 0 : 0);
      },
      // 2. Clean Sub + Punchy Arcade Synth Bass ('smooth' for groove, 'pulse' for boss ostinatos, 'heartbeat' for high-stakes)
      playWarmBass(freq, dur, vol, when, cutoff = 480, style = 'smooth') {
        if (!SFX.ctx || !freq) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const isPulse = style === 'pulse';
        const isHeart = style === 'heartbeat';
        const effectiveDur = isPulse ? Math.min(dur, 0.22) : (isHeart ? 0.22 : Math.min(dur, 0.72));

        const sub = SFX.ctx.createOscillator();
        const subG = SFX.ctx.createGain();
        const body = SFX.ctx.createOscillator();
        const bodyG = SFX.ctx.createGain();
        const filt = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();

        sub.type = 'sine';
        sub.frequency.setValueAtTime(freq, t);
        if (isHeart) sub.frequency.exponentialRampToValueAtTime(Math.max(36, freq * 0.72), t + 0.14);
        subG.gain.setValueAtTime(isHeart ? 0.92 : (isPulse ? 0.56 : 0.68), t);

        body.type = isPulse ? 'sawtooth' : 'triangle';
        body.frequency.setValueAtTime(isPulse ? freq : freq * 2, t);
        bodyG.gain.setValueAtTime(isHeart ? 0.08 : (isPulse ? 0.44 : 0.34), t);

        filt.type = 'lowpass';
        filt.Q.setValueAtTime(isPulse ? 2.6 : (isHeart ? 0.7 : 1.25), t);
        const startCut = isHeart ? 160 : Math.max(260, cutoff);
        const endCut = isHeart ? 95 : Math.max(120, cutoff * (isPulse ? 0.28 : 0.35));
        filt.frequency.setValueAtTime(startCut, t);
        filt.frequency.exponentialRampToValueAtTime(endCut, t + effectiveDur * 0.85);

        const att = isPulse ? 0.005 : (isHeart ? 0.012 : 0.009);
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + att);
        if (!isPulse && !isHeart && effectiveDur > 0.32) {
          g.gain.linearRampToValueAtTime(vol * 0.72, t + effectiveDur * 0.50);
        }
        g.gain.exponentialRampToValueAtTime(0.0005, t + effectiveDur);

        sub.connect(subG); subG.connect(filt);
        body.connect(bodyG); bodyG.connect(filt);
        filt.connect(g);
        g.connect(out);
        this.cleanupOnEnd(sub, [sub, subG, body, bodyG, filt, g]);
        sub.start(t); body.start(t);
        sub.stop(t + effectiveDur + 0.025); body.stop(t + effectiveDur + 0.025);
      },
      playDeepBass(freq, dur, vol, when, cutoff = 420) {
        this.playWarmBass(freq, dur, vol, when, cutoff, 'smooth');
      },
      // 3. Warm Rhodes / Arcade FM Electric Piano Pluck (crisp, melodic, non-distracting)
      playRhodesPluck(freq, dur, vol, when, bright = 0.85, pan = 0) {
        if (!SFX.ctx || !freq) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const o1 = SFX.ctx.createOscillator();
        const o2 = SFX.ctx.createOscillator();
        const o3 = SFX.ctx.createOscillator();
        const g2 = SFX.ctx.createGain();
        const g3 = SFX.ctx.createGain();
        const lp = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();

        o1.type = 'sine';
        o2.type = 'triangle';
        o3.type = 'sine';
        o1.frequency.setValueAtTime(freq, t);
        o2.frequency.setValueAtTime(freq * 2, t);
        o3.frequency.setValueAtTime(freq * 3, t);

        g2.gain.setValueAtTime(0.20 * bright, t);
        g2.gain.exponentialRampToValueAtTime(0.0005, t + Math.min(dur * 0.48, 0.36));
        g3.gain.setValueAtTime(0.065 * bright, t);
        g3.gain.exponentialRampToValueAtTime(0.0005, t + 0.065);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2400 + bright * 900, t);
        lp.frequency.exponentialRampToValueAtTime(980, t + Math.min(dur, 1.1));

        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur);

        o1.connect(lp);
        o2.connect(g2); g2.connect(lp);
        o3.connect(g3); g3.connect(lp);
        lp.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const echo = this.getEchoOut();
        const space = this.getSpaceOut();
        if (echo) (panner || g).connect(echo);
        if (space) (panner || g).connect(space);
        const nodes = [o1, o2, o3, g2, g3, lp, g];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(o1, nodes);
        o1.start(t); o2.start(t); o3.start(t);
        o1.stop(t + dur + 0.03); o2.stop(t + dur + 0.03); o3.stop(t + dur + 0.03);
      },
      playNeonBell(freq, dur, vol, when, bright = 1.0, pan = 0) {
        this.playRhodesPluck(freq, dur, vol, when, bright, pan);
      },
      // 4. Interlocking Arcade Synth Arp Pluck
      playSoftArp(freq, dur, vol, when, cutoff = 1450, pan = 0) {
        if (!SFX.ctx || !freq) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const o1 = SFX.ctx.createOscillator();
        const o2 = SFX.ctx.createOscillator();
        const g2 = SFX.ctx.createGain();
        const lp = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();

        o1.type = 'triangle';
        o2.type = 'sawtooth';
        o1.frequency.setValueAtTime(freq, t);
        o2.frequency.setValueAtTime(freq, t);
        o2.detune.setValueAtTime(5, t);
        g2.gain.setValueAtTime(0.42, t);

        lp.type = 'lowpass';
        lp.Q.setValueAtTime(1.6, t);
        lp.frequency.setValueAtTime(Math.max(520, cutoff), t);
        lp.frequency.exponentialRampToValueAtTime(360, t + Math.min(dur * 0.85, 0.36));

        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur);

        o1.connect(lp);
        o2.connect(g2); g2.connect(lp);
        lp.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const echo = this.getEchoOut();
        if (echo) (panner || g).connect(echo);
        const nodes = [o1, o2, g2, lp, g];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(o1, nodes);
        o1.start(t); o2.start(t);
        o1.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
      },
      // 5. Punchy Arcade Synth Brass Hit (short rhythmic fanfare stab for Victory & highlights — never a drone)
      playSynthBrass(freqs, dur, vol, when, cutoff = 1850) {
        if (!SFX.ctx || !freqs || !freqs.length) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const tightDur = Math.max(0.18, Math.min(dur, 0.85));
        const hp = SFX.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(185, t);
        const lp = SFX.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.setValueAtTime(1.3, t);
        lp.frequency.setValueAtTime(Math.max(480, cutoff * 0.45), t);
        lp.frequency.linearRampToValueAtTime(cutoff, t + Math.min(0.06, tightDur * 0.2));
        lp.frequency.exponentialRampToValueAtTime(Math.max(460, cutoff * 0.42), t + tightDur);

        const g = SFX.ctx.createGain();
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0005, t + tightDur);

        hp.connect(lp); lp.connect(g); g.connect(out);
        const space = this.getSpaceOut();
        if (space) g.connect(space);

        const nodes = [hp, lp, g];
        let lastOsc = null;
        for (let i = 0; i < Math.min(3, freqs.length); i++) {
          const oA = SFX.ctx.createOscillator();
          const oB = SFX.ctx.createOscillator();
          oA.type = 'sawtooth';
          oB.type = 'sawtooth';
          oA.frequency.setValueAtTime(freqs[i], t);
          oB.frequency.setValueAtTime(freqs[i], t);
          oA.detune.setValueAtTime(-6, t);
          oB.detune.setValueAtTime(6, t);
          oA.connect(hp); oB.connect(hp);
          oA.start(t); oB.start(t);
          oA.stop(t + tightDur + 0.04); oB.stop(t + tightDur + 0.04);
          nodes.push(oA, oB);
          lastOsc = oA;
        }
        if (lastOsc) this.cleanupOnEnd(lastOsc, nodes);
      },
      // 6. Tight Key-Locked Palm-Muted Guitar Chug (Rectangle summon & Capital Engaged arcade-rock punch)
      playPalmMutedGuitar(freq, dur, vol, when, pan = 0, accented = false) {
        if (!SFX.ctx || !freq) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        let f = freq;
        while (f > 130) f *= 0.5;
        while (f < 65) f *= 2;
        const o1 = SFX.ctx.createOscillator();
        const o2 = SFX.ctx.createOscillator();
        const o3 = SFX.ctx.createOscillator();
        const o3G = SFX.ctx.createGain();
        const shaper = SFX.ctx.createWaveShaper();
        const hp = SFX.ctx.createBiquadFilter();
        const chunk = SFX.ctx.createBiquadFilter();
        const lp = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();

        o1.type = 'sawtooth';
        o2.type = 'sawtooth';
        o3.type = 'sawtooth';
        o1.frequency.setValueAtTime(f, t);
        o2.frequency.setValueAtTime(f * 1.498, t); // tight power-chord 5th
        o3.frequency.setValueAtTime(f * 2.0, t);   // crisp octave body
        o2.detune.setValueAtTime(-4, t);
        o3.detune.setValueAtTime(5, t);
        o3G.gain.setValueAtTime(0.45, t);

        shaper.curve = this.getDriveCurve(accented ? 30 : 26);
        shaper.oversample = 'none';

        hp.type = 'highpass';
        hp.frequency.setValueAtTime(95, t);
        // Classic tight palm-mute bridge resonance
        chunk.type = 'peaking';
        chunk.frequency.setValueAtTime(255, t);
        chunk.Q.setValueAtTime(1.8, t);
        chunk.gain.setValueAtTime(accented ? 3.8 : 5.0, t);

        lp.type = 'lowpass';
        lp.Q.setValueAtTime(2.0, t);
        lp.frequency.setValueAtTime(accented ? 1850 : 1320, t);
        lp.frequency.exponentialRampToValueAtTime(accented ? 440 : 280, t + Math.min(dur * 0.85, accented ? 0.24 : 0.085));

        g.gain.setValueAtTime(0.0006, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur);

        o1.connect(shaper); o2.connect(shaper); o3.connect(o3G); o3G.connect(shaper);
        shaper.connect(hp); hp.connect(chunk); chunk.connect(lp); lp.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const nodes = [o1, o2, o3, o3G, shaper, hp, chunk, lp, g];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(o1, nodes);
        o1.start(t); o2.start(t); o3.start(t);
        o1.stop(t + dur + 0.025); o2.stop(t + dur + 0.025); o3.stop(t + dur + 0.025);
      },
      // 7. Arcade-Cabinet Punchy Kick (crisp chest thump + clean beater click)
      playTripKick(when, vol = 0.12, muted = false) {
        if (!SFX.ctx) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const o = SFX.ctx.createOscillator();
        const lp = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(muted ? 110 : 148, t);
        o.frequency.exponentialRampToValueAtTime(48, t + 0.052);
        o.frequency.exponentialRampToValueAtTime(36, t + 0.18);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(muted ? 340 : 1400, t);
        g.gain.setValueAtTime(0.0008, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0006, t + (muted ? 0.16 : 0.21));
        o.connect(lp); lp.connect(g); g.connect(out);
        this.cleanupOnEnd(o, [o, lp, g]);
        o.start(t);
        o.stop(t + 0.23);
        SFX.playNoise(t, 0.016, muted ? 360 : 720, 1.0, vol * (muted ? 0.12 : 0.22), out);
      },
      playSoftKick(when, vol = 0.09) {
        this.playTripKick(when, vol, true);
      },
      // 8. Crisp Arcade Snare / Tight Clap-Snare (snappy backbeat punch + controlled studio room)
      playTripSnare(when, vol = 0.062, muted = false, pan = 0) {
        if (!SFX.ctx) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const space = this.getSpaceOut();

        // Punchy snare drum shell body
        const body = SFX.ctx.createOscillator();
        const bodyG = SFX.ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(muted ? 240 : 215, t);
        body.frequency.exponentialRampToValueAtTime(muted ? 148 : 126, t + 0.045);
        bodyG.gain.setValueAtTime(0.0005, t);
        bodyG.gain.linearRampToValueAtTime(vol * (muted ? 0.68 : 0.85), t + 0.003);
        bodyG.gain.exponentialRampToValueAtTime(0.0005, t + (muted ? 0.065 : 0.095));
        body.connect(bodyG);
        const panner = this.connectWithPan(bodyG, out, pan);
        const nodes = [body, bodyG];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(body, nodes);
        body.start(t);
        body.stop(t + 0.115);

        // Crisp snare wire crack (controlled reverb so the beat hits tight and clear)
        if (SFX.noiseBuf) {
          const dur = muted ? 0.068 : 0.125;
          const src = SFX.ctx.createBufferSource();
          src.buffer = SFX.noiseBuf;
          const bp = SFX.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(muted ? 1550 : 2100, t);
          bp.Q.setValueAtTime(muted ? 1.4 : 0.92, t);
          const ng = SFX.ctx.createGain();
          ng.gain.setValueAtTime(0.0005, t);
          ng.gain.linearRampToValueAtTime(vol * (muted ? 0.56 : 0.92), t + 0.003);
          ng.gain.exponentialRampToValueAtTime(0.0005, t + dur);
          src.connect(bp); bp.connect(ng);
          const nPan = this.connectWithPan(ng, out, pan);
          if (space) {
            const spG = SFX.ctx.createGain();
            spG.gain.setValueAtTime(muted ? 0.18 : 0.30, t);
            (nPan || ng).connect(spG);
            spG.connect(space);
            src.onended = () => { try { src.disconnect(); bp.disconnect(); ng.disconnect(); spG.disconnect(); if (nPan) nPan.disconnect(); } catch (e) {} };
          } else {
            src.onended = () => { try { src.disconnect(); bp.disconnect(); ng.disconnect(); if (nPan) nPan.disconnect(); } catch (e) {} };
          }
          src.start(t);
          src.stop(t + dur + 0.02);
        }
      },
      // 9. Crisp Arcade Hi-Hat (tight rhythmic drive, zero harshness)
      playTripHat(when, vol = 0.016, open = false, pan = 0.14) {
        if (!SFX.ctx || !SFX.noiseBuf) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const dur = open ? 0.105 : 0.028;
        const src = SFX.ctx.createBufferSource();
        src.buffer = SFX.noiseBuf;
        const bp = SFX.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(open ? 5400 : 6600, t);
        bp.Q.setValueAtTime(open ? 1.3 : 1.9, t);
        const g = SFX.ctx.createGain();
        g.gain.setValueAtTime(0.0004, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.0025);
        g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
        src.connect(bp); bp.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); if (panner) panner.disconnect(); } catch (e) {} };
        src.start(t);
        src.stop(t + dur + 0.015);
      },
      playSoftTick(when, vol = 0.012, open = false) {
        this.playTripHat(when, vol, open, 0.14);
      },
      // 10. Crisp Organic Rimshot / Ghost Tap
      playSoftRim(when, vol = 0.028, pan = -0.18) {
        if (!SFX.ctx) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const o = SFX.ctx.createOscillator();
        const g = SFX.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(420, t);
        o.frequency.exponentialRampToValueAtTime(245, t + 0.028);
        g.gain.setValueAtTime(0.0005, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.0025);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.052);
        o.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const space = this.getSpaceOut();
        if (space) (panner || g).connect(space);
        const nodes = [o, g];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(o, nodes);
        o.start(t);
        o.stop(t + 0.068);
      },
      // 11. Classic Arcade Electronic Tom (exhilarating turnaround drum fills for Battle & Victory)
      playArcadeTom(when, pitch = 165, vol = 0.068, pan = 0) {
        if (!SFX.ctx) return;
        const out = this.getOut();
        if (!out) return;
        const t = Math.max(when, SFX.ctx.currentTime + 0.015);
        const o = SFX.ctx.createOscillator();
        const lp = SFX.ctx.createBiquadFilter();
        const g = SFX.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(pitch, t);
        o.frequency.exponentialRampToValueAtTime(Math.max(52, pitch * 0.56), t + 0.12);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1100, t);
        g.gain.setValueAtTime(0.0006, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.155);
        o.connect(lp); lp.connect(g);
        const panner = this.connectWithPan(g, out, pan);
        const space = this.getSpaceOut();
        if (space) (panner || g).connect(space);
        const nodes = [o, lp, g];
        if (panner) nodes.push(panner);
        this.cleanupOnEnd(o, nodes);
        o.start(t);
        o.stop(t + 0.175);
        SFX.playNoise(t, 0.015, 950, 1.4, vol * 0.18, out);
      },
      // Smooth transparent sidechain-style ducking so SFX always sit cleanly on top
      duck(level = 0.65, releaseSec = 0.24) {
        if (!this.duckGain || !SFX.ctx) return;
        const t = SFX.ctx.currentTime;
        try {
          this.duckGain.gain.cancelScheduledValues(t);
          this.duckGain.gain.setTargetAtTime(Math.max(0.50, Math.min(1.0, level)), t, 0.014);
          this.duckGain.gain.setTargetAtTime(1.0, t + 0.045, Math.max(0.09, releaseSec * 0.52));
        } catch (e) {}
      },
      // Pure ducking + smooth adaptive telemetry (zero jarring reactive anvil bursts over SFX!)
      reactToEvent(type) {
        if (!this.playing || !this.enabled) return;
        if (type === 'destroy' || type === 'shatter') {
          this.duck(0.58, 0.34);
          this.eventHeat = Math.min(0.35, this.eventHeat + 0.18);
        } else if (type === 'player_hit') {
          this.duck(0.62, 0.28);
          this.eventHeat = Math.min(0.35, this.eventHeat + 0.16);
        } else if (type === 'duel' || type === 'duel_lock' || type === 'duel_reveal') {
          this.duck(0.66, 0.26);
          this.eventHeat = Math.min(0.35, this.eventHeat + 0.14);
          this.duelHeat = Math.min(1.0, Math.max(this.duelHeat || 0, type === 'duel_reveal' ? 0.55 : 0.95));
        } else if (type === 'hit') {
          this.duck(0.76, 0.18);
          this.eventHeat = Math.min(0.35, this.eventHeat + 0.08);
        } else if (type === 'summon' || type === 'orbit_gain' || type === 'levelup' || type === 'promote') {
          this.eventHeat = Math.min(0.35, this.eventHeat + 0.06);
          if (type === 'summon' && this.context === 'battle') this.checkRectSoloUnlock();
        } else if (type === 'win' || type === 'defeat' || type === 'draw') {
          this.duck(0.54, 0.45);
          this.eventHeat = 0;
          this.duelHeat = 0;
        }
      },
      // Tight 6-hit key-locked palm-muted guitar chug riff whenever a Rectangle warframe is summoned
      triggerRectSummonChug() {
        if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) return;
        if (!SFX.enabled && !this.enabled) return;
        if (typeof SFX.init === 'function' && !SFX.ctx) { try { SFX.init(); } catch (e) {} }
        if (!SFX.ctx) return;
        if (SFX.ctx.state === 'suspended') { try { SFX.ctx.resume(); } catch (e) {} }
        const tr = this.getCurrentTrack();
        const rootF = this.bassFreq(tr, 0);
        const step16 = Math.max(0.105, Math.min(0.155, this.getStepDur()));
        const startT = SFX.ctx.currentTime + 0.025;
        // 6 tight key-locked palm-muted 16th guitar hits (1-5 crisp palm-mutes, 6 accented power ring-out)
        for (let i = 0; i < 6; i++) {
          const isFinal = (i === 5);
          const hitDur = isFinal ? step16 * 2.2 : step16 * 0.78;
          const hitVol = isFinal ? 0.078 : (0.064 + (i % 2 === 0 ? 0.008 : 0));
          const pan = isFinal ? 0 : (i % 2 === 0 ? -0.28 : 0.28);
          this.playPalmMutedGuitar(rootF, hitDur, hitVol, startT + i * step16, pan, isFinal);
        }
        this.checkRectSoloUnlock();
      },
      // Mark Capital Engaged state when the first Rectangle enters the battlefield
      checkRectSoloUnlock() {
        if (this.rectSoloUnlocked || typeof G === 'undefined' || !G || !Array.isArray(G.platforms)) return;
        const hasRect = G.platforms.some(pl => pl && pl.shape === 'rect');
        if (!hasRect) return;
        this.rectSoloUnlocked = true;
        this.rectSoloStartBar = Math.floor(this.battleStep / 16);
        this.syncNowPlayingUI();
      },
      updateAdaptiveState() {
        this.eventHeat = Math.max(0, this.eventHeat * 0.86);
        this.duelHeat = Math.max(0, (this.duelHeat || 0) * 0.80);
        if (typeof G === 'undefined' || !G || !G.players || !G.players[1] || !G.players[2]) {
          this.tension = this.tension * 0.85 + 0.22 * 0.15;
          this.momentum = 0;
          this.damageRatio = 0;
          this.redProximity = 0;
          this.highStakes = false;
          return;
        }
        const p1 = G.players[1];
        const p2 = G.players[2];
        const p1Max = p1.maxHp || 20;
        const p2Max = p2.maxHp || 20;
        const p1Pct = Math.max(0, Math.min(1, (p1.hp ?? p1Max) / p1Max));
        const p2Pct = Math.max(0, Math.min(1, (p2.hp ?? p2Max) / p2Max));
        const minHpPct = Math.min(p1Pct, p2Pct);
        this.damageRatio = Math.max(0, Math.min(1, 1 - minHpPct));

        // Track 8-Red-Stone Ascension proximity for either player
        const p1Red = Array.isArray(p1.orbit) ? p1.orbit.filter(x => x === 'red').length : 0;
        const p2Red = Array.isArray(p2.orbit) ? p2.orbit.filter(x => x === 'red').length : 0;
        const maxRed = Math.max(p1Red, p2Red);
        this.redProximity = Math.max(0, Math.min(1, maxRed / 8));
        this.highStakes = (minHpPct <= 0.35 || maxRed >= 6);

        const hpDanger = minHpPct <= 0.25 ? 0.56 : (minHpPct <= 0.40 ? 0.34 : (1 - minHpPct) * 0.28);
        const redDanger = maxRed >= 7 ? 0.58 : (maxRed >= 6 ? 0.38 : maxRed * 0.04);
        const stakesDanger = Math.max(hpDanger, redDanger);
        const boardLoad = Math.min(0.20, ((G.platforms && G.platforms.length) || 0) * 0.022);
        const roundNum = G.round || 1;
        const roundHeat = roundNum >= 10 ? 0.24 : Math.min(0.18, Math.max(0, (roundNum - 1) * 0.02));
        const duelBoost = (this.duelHeat || 0) * 0.16;
        const targetTension = Math.max(0.14, Math.min(1.0, stakesDanger + boardLoad + roundHeat + this.eventHeat + duelBoost));
        this.tension = this.tension * 0.74 + targetTension * 0.26;
        this.momentum = Math.max(-1, Math.min(1, (p1Pct - p2Pct) * 1.4));
        this.turnOwner = G.activePlayer || 1;
        if (this.context === 'battle') this.checkRectSoloUnlock();

        // Turn-based breathing & tension filter contour (warmer/calmer on your thinking turn, tighter during opponent/duels)
        if (this.masterFilter && SFX.ctx && this.context === 'battle') {
          const isPlayerTurn = (this.turnOwner === 1) && (this.duelHeat < 0.15);
          const baseCut = isPlayerTurn ? 2150 : 2650;
          const soloLift = this.rectSoloUnlocked ? 420 : 0;
          const duelLift = (this.duelHeat || 0) * 480;
          const targetCut = Math.min(4400, baseCut + this.tension * 1050 + soloLift + duelLift);
          try { this.masterFilter.frequency.setTargetAtTime(targetCut, SFX.ctx.currentTime, 0.32); } catch (e) {}
        }
      },
      getAdaptiveTrack() {
        if (this.manualTrackId) return this.getTrack(this.manualTrackId);
        if (typeof G !== 'undefined' && G) {
          if (G.isTutorial) return this.getTrack('tutorial_ionian');
          const lvl = G.aiLevel || 'easy';
          if (lvl === 'final_boss' || G.gauntlet) return this.getTrack('final_boss_phrygian_dom');
          if (lvl === 'grandmaster') return this.getTrack('boss_locrian');
          if (lvl === 'master' || lvl === 'masochist') return this.getTrack('gatekeeper_phrygian');
          if (G.ladder && (G.ladder.kind === 'tournament' || G.ladder.mode === 'tournament')) return this.getTrack('tournament_mixolydian');
          if (G.rankedLadder || G.rankedSpectate) return this.getTrack('ladder_match_dorian');
          if (lvl === 'hard' || lvl === 'extreme' || lvl === 'very_hard') return this.getTrack('practice_aeolian');
        }
        return this.getTrack('practice_dorian');
      },
      tick(when) {
        if (!this.enabled || !this.playing || !SFX.ctx) return;
        const now = when || SFX.ctx.currentTime;
        const tr = this.getCurrentTrack();
        const sd = this.getStepDur();

        // Subtle 16th-note swing on odd steps (straight & tight on bossStyle tactical thriller tracks)
        const getSwungTime = (stepIdx, customSwing) => {
          if ((stepIdx & 1) === 0) return now;
          const sw = (typeof customSwing === 'number') ? customSwing : (tr.swing || 0.10);
          return now + sd * sw;
        };

        // =====================================================================
        // VICTORY MODE A: INVIGORATING ARCADE KO FANFARE (DRIVING DRUMS + STABS)
        // =====================================================================
        if (this.context === 'victory_ko') {
          const s = this.victoryStep % 16;
          const bar = Math.floor(this.victoryStep / 16);
          const barMod = bar % 8;
          const tSwung = getSwungTime(s, 0.08);
          // Energetic Lydian-Major arcade victory scale anchored to the match root
          const winTrack = { rootMidi: tr.rootMidi || 50, scale: [0, 2, 4, 6, 7, 9, 11] };
          const koProg = [0, 0, 4, 4, 5, 3, 4, 0];
          const rDeg = koProg[barMod];

          // Driving arcade octave bassline
          if (s === 0 || s === 3 || s === 6 || s === 8 || s === 10 || s === 14) {
            const bDeg = (s === 14) ? rDeg + 4 : rDeg;
            this.playWarmBass(this.bassFreq(winTrack, bDeg), sd * (s === 0 || s === 8 ? 3.2 : 2.1), s === 0 || s === 8 ? 0.056 : 0.044, tSwung, 640, 'smooth');
          }
          // Punchy rhythmic arcade chord stabs & brass hits (zero floating drone!)
          if (s === 0 || s === 6 || s === 10 || (barMod % 2 === 1 && s === 14)) {
            const stabF = this.modalChordFreqs(winTrack, rDeg, barMod === 6 ? 'maj7' : 'add9');
            this.playArcadeChord(stabF, sd * (s === 0 ? 3.4 : 2.2), s === 0 ? 0.036 : 0.026, tSwung, 1750, s === 6 ? -0.22 : 0.22);
            if (s === 0 && barMod % 2 === 0) {
              this.playSynthBrass(stabF.slice(0, 3), sd * 4.2, 0.026, now, 1950);
            }
          }
          // Invigorating full arcade victory drums (beats 2 & 4 snare + punchy kicks + tom fills!)
          const isFillBar = (barMod === 3 || barMod === 7);
          if (s === 0 || s === 6 || s === 8 || s === 10 || (!isFillBar && barMod % 2 === 1 && s === 14)) {
            this.playTripKick(tSwung, (s === 0 || s === 8) ? 0.132 : 0.098, false);
          }
          if (s === 4 || s === 12) {
            this.playTripSnare(now, 0.068, false, s === 4 ? -0.08 : 0.08);
          } else if (!isFillBar && (s === 7 || s === 15)) {
            this.playTripSnare(tSwung, 0.028, true, 0.14);
          }
          // Exciting arcade tom-and-snare turnaround fill on bars 4 & 8
          if (isFillBar && s >= 12) {
            const tomPitches = [185, 155, 130, 105];
            this.playArcadeTom(tSwung, tomPitches[s - 12], 0.072, (s - 13.5) * 0.24);
            if (s === 14) this.playTripSnare(now, 0.048, false, 0);
          }
          // Crisp energetic 8th/16th arcade hi-hats
          if (s % 2 === 0 || s === 11 || s === 15) {
            this.playTripHat(tSwung, s % 4 === 2 ? 0.019 : 0.013, s === 14 && !isFillBar, 0.16);
          }
          // Uplifting arcade FM/Rhodes victory melody
          const winPhrase = [
            [4, -1, 6, -1, 7, -1, -1, -1, 9, -1, 7, -1, 6, -1, 4, -1],
            [2, -1, -1, -1, 4, -1, 6, -1, 7, -1, -1, -1, 4, -1, -1, -1],
            [4, -1, 7, -1, 9, -1, 11, -1, 9, -1, 7, -1, 9, -1, -1, -1],
            [11, -1, -1, -1, 9, -1, 7, -1, 7, -1, -1, -1, -1, -1, -1, -1]
          ];
          const fDeg = winPhrase[barMod % 4][s];
          if (fDeg >= 0) {
            this.playRhodesPluck(this.scaleFreq(winTrack, fDeg, 1), sd * 4.2, 0.036, tSwung, 1.15, barMod % 2 === 0 ? -0.20 : 0.20);
          }
          this.step++;
          this.victoryStep++;
          return;
        }

        // =====================================================================
        // VICTORY MODE B: INVIGORATING RED ORBIT ASCENSION (DRIVING DRUMS + ARPS)
        // =====================================================================
        if (this.context === 'victory_ascension') {
          const s = this.victoryStep % 16;
          const bar = Math.floor(this.victoryStep / 16);
          const barMod = bar % 8;
          const tSwung = getSwungTime(s, 0.05);
          const ascTrack = { rootMidi: tr.rootMidi || 53, scale: [0, 2, 4, 6, 7, 9, 11] };
          const ascProg = [0, 1, 4, 5, 3, 4, 1, 0];
          const rDeg = ascProg[barMod];

          // Driving arcade synth bass
          if (s === 0 || s === 4 || s === 6 || s === 8 || s === 10 || s === 14) {
            this.playWarmBass(this.bassFreq(ascTrack, rDeg), sd * 2.4, s === 0 || s === 8 ? 0.052 : 0.038, now, 620, 'smooth');
          }
          // Crisp radiant chord stabs (zero floating drone!)
          if (s === 0 || s === 6 || s === 12) {
            const stabF = this.modalChordFreqs(ascTrack, rDeg, 'maj7');
            this.playArcadeChord(stabF, sd * (s === 0 ? 3.2 : 2.2), s === 0 ? 0.034 : 0.024, now, 1900, s === 6 ? -0.24 : 0.24);
            if (s === 0 && (barMod === 0 || barMod === 4)) {
              this.playSynthBrass(stabF.slice(0, 3), sd * 4.0, 0.024, now, 2000);
            }
          }
          // Sparkling rising 8th-note arpeggio
          if (s % 2 === 0) {
            const ascArp = [0, 2, 4, 6, 7, 9, 11, 7];
            const aDeg = ascArp[(s / 2) % ascArp.length];
            const octLift = (barMod >= 4 && s >= 8) ? 2 : 1;
            const pan = Math.sin(this.victoryStep * 0.34) * 0.48;
            const freq = this.scaleFreq(ascTrack, rDeg + aDeg, octLift);
            this.playSoftArp(freq, sd * 2.8, 0.024 + (s % 4 === 0 ? 0.006 : 0), now, 1950, pan);
            if (s === 0 || s === 6 || s === 12) {
              this.playRhodesPluck(freq, sd * 4.2, 0.026, now, 1.15, -pan * 0.6);
            }
          }
          // Invigorating upbeat arcade drums + tom turnaround fills
          const isFillBar = (barMod === 3 || barMod === 7);
          if (s === 0 || s === 6 || s === 8 || s === 10 || (!isFillBar && s === 14)) {
            this.playTripKick(now, (s === 0 || s === 8) ? 0.128 : 0.092, false);
          }
          if (s === 4 || s === 12) {
            this.playTripSnare(now, 0.064, false, s === 4 ? -0.10 : 0.10);
          }
          if (isFillBar && s >= 12) {
            const tomPitches = [195, 165, 138, 112];
            this.playArcadeTom(now, tomPitches[s - 12], 0.068, (s - 13.5) * 0.24);
          }
          if (s % 2 === 0 || s === 7 || s === 15) {
            this.playTripHat(tSwung, s % 4 === 2 ? 0.018 : 0.012, s === 14 && !isFillBar, -0.16);
          }
          this.step++;
          this.victoryStep++;
          return;
        }

        // =====================================================================
        // DEFEAT / DRAW: GROUNDED ARCADE DEBRIEF (CRISP MELLOW BEAT, ZERO DRONE)
        // =====================================================================
        if (this.context === 'defeat' || this.context === 'draw') {
          const s = this.victoryStep % 16;
          const bar = Math.floor(this.victoryStep / 16);
          const barMod = bar % 8;
          const tSwung = getSwungTime(s, 0.11);
          const isDrawCtx = this.context === 'draw';
          const debriefTrack = isDrawCtx
            ? { rootMidi: 50, scale: [0, 2, 3, 5, 7, 9, 10] }  // D Dorian reflective equilibrium
            : { rootMidi: 45, scale: [0, 2, 3, 5, 7, 8, 10] }; // A Aeolian warm starlight debrief
          const prog = isDrawCtx ? [0, 0, 3, 3, 5, 5, 6, 3] : [0, 0, 5, 5, 3, 3, 6, 4];
          const rDeg = prog[barMod];

          if (s === 0 || s === 10) {
            this.playWarmBass(this.bassFreq(debriefTrack, rDeg), sd * (s === 0 ? 4.2 : 2.6), s === 0 ? 0.044 : 0.032, tSwung, 420, 'smooth');
          }
          // Gentle short-decay arcade electric chord comps (no long floating pad)
          if (s === 0 || (barMod % 2 === 1 && s === 10)) {
            const stabF = this.modalChordFreqs(debriefTrack, rDeg, barMod % 4 === 0 ? 'add9' : 'sus2');
            this.playArcadeChord(stabF, sd * 3.8, 0.026, tSwung, isDrawCtx ? 1280 : 1140, barMod % 2 === 0 ? -0.18 : 0.18);
          }
          // Clean mellow beat that keeps momentum toward "Play Again"
          if (s === 0 || s === 10) {
            this.playTripKick(tSwung, s === 0 ? 0.084 : 0.062, true);
          }
          if (s === 4) {
            this.playSoftRim(now, 0.022, -0.16);
          }
          if (s === 12) {
            this.playTripSnare(now, 0.036, true, 0.14);
          }
          if (s % 2 === 0) {
            this.playTripHat(tSwung, s % 4 === 2 ? 0.011 : 0.008, s === 14 && barMod % 2 === 1, 0.16);
          }
          // Sparse, dignified electric piano phrases on odd bars
          const motif = isDrawCtx
            ? [4, -1, -1, -1, 5, -1, 4, -1, 2, -1, -1, -1, -1, -1, -1, -1]
            : [4, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1, 2, -1, -1, -1];
          const mDeg = motif[s];
          if (mDeg >= 0 && barMod % 2 === 1) {
            this.playRhodesPluck(this.scaleFreq(debriefTrack, rDeg + mDeg, 1), sd * 4.8, 0.028, tSwung, 0.88, barMod % 4 === 1 ? -0.24 : 0.24);
          }
          this.step++;
          this.victoryStep++;
          return;
        }

        // =====================================================================
        // BATTLE MODE: BEAT-FORWARD ARCADE MODAL GROOVE (AUTO & MANUAL TRACKS)
        // Standard tracks = Crisp arcade-cabinet beat + gated chord stabs + groove
        // Boss tracks (IX-XI) = Driving arcade tactical-thriller bass & drums
        // =====================================================================
        if (this.context === 'battle') {
          const s = this.battleStep % 16;
          const totalBar = Math.floor(this.battleStep / 16);
          const bar = totalBar % 32;
          const sec = Math.floor(bar / 8); // 0:Establish, 1:Groove, 2:Breakdown, 3:Climax
          const barInSec = bar % 8;
          if (s === 0) {
            this.updateAdaptiveState();
            if (bar % 2 === 0) this.syncNowPlayingUI();
          }

          const ten = this.tension;
          const roundNum = (typeof G !== 'undefined' && G && G.round) ? G.round : 1;
          const matchStage = roundNum >= 10 ? 3 : Math.min(2, Math.floor((roundNum - 1) / 3));
          const isPlayerTurn = (this.turnOwner === 1) && ((this.duelHeat || 0) < 0.15);
          const focusAtten = isPlayerTurn ? 0.88 : 1.04; // Turn-based breathing while keeping drums crisp
          const tSwung = getSwungTime(s);

          const sections = (tr.sections && tr.sections.length === 4) ? tr.sections : [tr.chordProg, tr.chordProg, tr.chordProg, tr.chordProg];
          const rootDeg = sections[sec][barInSec % sections[sec].length];
          const isTurnaround = (barInSec === 7) || (barInSec === 3 && (sec === 1 || sec === 3));

          // --- LAYER 1: CRISP GATED ARCADE CHORD STABS (ZERO FLOATING WHOLE-NOTE DRONE!) ---
          const stabHit = (s === 0) ||
            (s === 6 && (sec === 1 || sec === 3 || matchStage >= 1)) ||
            (s === 10 && barInSec % 2 === 0 && sec !== 2) ||
            (s === 14 && barInSec % 2 === 1 && sec === 3);
          if (stabHit) {
            const color = tr.bossStyle
              ? (sec === 2 ? 'quartal' : 'sus2')
              : (sec === 0 ? 'add9' : (sec === 1 ? 'maj7' : (sec === 2 ? 'sus2' : 'add9')));
            const stabFreqs = this.modalChordFreqs(tr, rootDeg, color);
            const stabCut = (tr.filterBase || 1120) + ten * 420 + (sec === 3 ? 200 : 0) - (isPlayerTurn ? 120 : 0);
            const stabDur = (s === 0) ? sd * 3.0 : sd * 2.0;
            const stabVol = (s === 0 ? 0.028 : 0.020) * (1 + ten * 0.22) * focusAtten;
            this.playArcadeChord(stabFreqs, stabDur, stabVol, tSwung, stabCut, s === 6 ? -0.24 : (s === 10 ? 0.24 : 0));
          }

          // --- BOSS / HIGH-STAKES TACTICAL THRILLER ENGINE (Tracks IX, X, XI) ---
          if (tr.bossStyle) {
            // Tight 16th-note pulsing analog bass ostinato
            const full16 = (matchStage >= 2 || ten >= 0.50 || sec === 3 || (this.duelHeat || 0) >= 0.25);
            const pulseHit = full16
              ? (s % 2 === 0 || s === 3 || s === 7 || s === 11 || s === 15)
              : (s % 2 === 0 || (sec >= 1 && (s === 7 || s === 15)));
            if (pulseHit) {
              const degShift = (s === 14 && barInSec % 2 === 1) ? 1 : (s === 10 && sec === 3 ? 4 : 0);
              const bf = this.bassFreq(tr, rootDeg + degShift);
              const accent = (s % 4 === 0) ? 1.18 : 0.78;
              const bCut = (380 + ten * 460 + (isPlayerTurn ? -60 : 120)) * (s % 4 === 0 ? 1.18 : 0.85);
              this.playWarmBass(bf, sd * 1.15, (0.044 + ten * 0.012) * accent * focusAtten, now, bCut, 'pulse');
            }

            // Prominent driving arcade boss drums (beats 2 & 4 snare + punchy kicks + tom turnarounds)
            if (s === 0 || s === 6 || (sec !== 2 && s === 10) || (sec === 3 && s === 14 && !isTurnaround)) {
              this.playTripKick(now, (s === 0 ? 0.128 : 0.094) + ten * 0.014, false);
            }
            if (s === 4 || s === 12) {
              this.playTripSnare(now, (0.056 + ten * 0.012) * focusAtten, sec === 2 && ten < 0.5, s === 4 ? -0.08 : 0.08);
            }
            if (isTurnaround && s >= 13) {
              const toms = [175, 145, 118];
              this.playArcadeTom(now, toms[s - 13], 0.062 * focusAtten, (s - 14) * 0.26);
            } else if ((sec >= 1 || matchStage >= 1) && (s === 7 || s === 15)) {
              this.playSoftRim(now, 0.022 * focusAtten, s === 7 ? -0.22 : 0.22);
            }
            if (s % 2 === 0 || (sec === 3 && (s === 3 || s === 11))) {
              this.playTripHat(now, (s % 4 === 2 ? 0.017 : 0.011) * focusAtten, s === 14 && barInSec % 2 === 1 && !isTurnaround, 0.14);
            }

            // Crisp tactical filtered arp entering with momentum
            if ((sec === 1 || sec === 3 || matchStage >= 1 || ten >= 0.40) && tr.arpPat) {
              const aDeg = tr.arpPat[s];
              if (aDeg >= 0 && (sec !== 2 || s % 4 === 0)) {
                const af = this.scaleFreq(tr, rootDeg + aDeg, 1);
                const pan = Math.sin(this.battleStep * 0.35) * 0.38;
                this.playSoftArp(af, sd * 2.0, (0.016 + ten * 0.008) * focusAtten, now, 1220 + ten * 580, pan);
              }
            }

            // Sparse tense Rhodes/glass motif with generous silence
            if (barInSec === 1 || barInSec === 5 || (sec === 3 && barInSec === 3)) {
              const mArr = (barInSec === 5) ? (tr.motifB || tr.motifA) : tr.motifA;
              const mDeg = mArr ? mArr[s] : -1;
              if (mDeg >= 0) {
                this.playRhodesPluck(this.scaleFreq(tr, mDeg, 1), sd * 4.2, 0.024 * focusAtten, now, 0.90, barInSec === 5 ? 0.24 : -0.24);
              }
            }
          } else {
            // --- STANDARD BATTLE TRACKS: BEAT-FORWARD ARCADE CABINET GROOVE ---

            // Layer 2: Punchy Clean Sub + Arcade Synth Bass
            const bassHit = (s === 0) ||
              (s === 6 && (sec !== 2 || matchStage >= 1)) ||
              (s === 10) ||
              (s === 14 && barInSec % 2 === 1 && (sec === 1 || sec === 3 || matchStage >= 1));
            if (bassHit) {
              const pickupDeg = (s === 14) ? rootDeg + 4 : (s === 10 && barInSec % 2 === 1 ? rootDeg + 2 : rootDeg);
              const bf = this.bassFreq(tr, pickupDeg);
              const bDur = (s === 0) ? sd * 3.8 : sd * 2.4;
              const bCut = 420 + ten * 290 + (matchStage * 45) + (isPlayerTurn ? -45 : 75);
              this.playWarmBass(bf, bDur, (s === 0 ? 0.056 : 0.044) + ten * 0.008, tSwung, bCut, 'smooth');
            }

            // Layer 3: Prominent Arcade-Cabinet Drumbeat (beats 2 & 4 snare + punchy kicks + tom fills!)
            const lightDrum = (sec === 2 && ten < 0.52);
            const kickHit = (s === 0) ||
              (s === 10) ||
              (!lightDrum && s === 6 && (sec === 1 || sec === 3 || matchStage >= 1 || ten >= 0.35)) ||
              (!lightDrum && !isTurnaround && barInSec % 2 === 1 && s === 14 && (sec === 3 || matchStage >= 2)) ||
              (sec === 3 && s === 8 && barInSec % 2 === 0);
            if (kickHit) {
              this.playTripKick(tSwung, (s === 0 ? 0.126 : 0.094) + ten * 0.014, lightDrum);
            }

            // Crisp arcade backbeat snare on beats 2 & 4 (steps 4 & 12)
            if (s === 4 || s === 12) {
              const softBeat2 = (s === 4 && matchStage === 0 && sec === 0 && ten < 0.32);
              if (softBeat2) {
                this.playSoftRim(now, 0.028 * focusAtten, -0.14);
              } else {
                this.playTripSnare(now, (0.058 + ten * 0.012) * focusAtten, lightDrum, s === 4 ? -0.09 : 0.09);
              }
            } else if (!isTurnaround && !lightDrum && barInSec % 2 === 1 && (s === 7 || s === 15) && (sec === 1 || sec === 3 || matchStage >= 1)) {
              this.playSoftRim(tSwung, 0.022 * focusAtten, s === 7 ? -0.22 : 0.22);
            }

            // Crisp arcade tom fill on section turnarounds (bar 4 / bar 8)
            if (isTurnaround && s >= 13 && !lightDrum) {
              const toms = [178, 148, 120];
              this.playArcadeTom(tSwung, toms[s - 13], 0.060 * focusAtten, (s - 14) * 0.26);
            }

            // Driving swung arcade hi-hats (8ths always present, 16th ghosts as groove opens)
            const hatStep = (s % 2 === 0) ||
              (!lightDrum && (sec === 1 || sec === 3 || matchStage >= 1) && (s === 3 || s === 11 || s === 15));
            if (hatStep) {
              const isOpen = (s === 14 && barInSec % 2 === 1 && !lightDrum && !isTurnaround);
              const hVol = ((s % 4 === 2) ? 0.017 : (s % 2 === 0 ? 0.012 : 0.008)) * focusAtten * (lightDrum ? 0.75 : 1.0);
              this.playTripHat(tSwung, hVol, isOpen, s % 4 === 2 ? 0.16 : -0.12);
            }

            // Layer 4: Subtle Interlocking Arcade Arp (enters Mid/Late or Expansion)
            if ((matchStage >= 1 || sec === 3 || ten >= 0.44) && sec !== 2 && tr.arpPat) {
              const aDeg = tr.arpPat[s];
              if (aDeg >= 0) {
                const af = this.scaleFreq(tr, rootDeg + aDeg, 1);
                const pan = Math.sin(this.battleStep * 0.30) * 0.40;
                const arpVol = (0.015 + Math.min(0.010, matchStage * 0.003 + ten * 0.006)) * focusAtten;
                this.playSoftArp(af, sd * 2.2, arpVol, tSwung, 1200 + ten * 520, pan);
              }
            }

            // Layer 5: Sparse, Breathing Rhodes / Glass Motifs (generous silence so thinking stays clear)
            const motifBar = (barInSec === 1 || barInSec === 5 || (sec === 3 && barInSec === 3));
            if (motifBar) {
              const mArr = (barInSec === 5) ? (tr.motifB || tr.motifA) : tr.motifA;
              const mDeg = mArr ? mArr[s] : -1;
              if (mDeg >= 0) {
                const mf = this.scaleFreq(tr, mDeg, 1);
                this.playRhodesPluck(mf, sd * 4.4, 0.025 * focusAtten, tSwung, 0.90, barInSec === 5 ? 0.24 : -0.24);
              }
            }
          }

          // --- LAYER 6: HIGH-STAKES THRESHOLD (Low Hero HP <= 35% OR 6-7 Red Stones) ---
          if (this.highStakes) {
            if (barInSec % 2 === 0 && (s === 0 || s === 3)) {
              this.playWarmBass(this.bassFreq(tr, 0), 0.20, s === 0 ? 0.050 : 0.036, now, 155, 'heartbeat');
            }
            if (s === 0 && (barInSec === 0 || barInSec === 4)) {
              this.playRhodesPluck(this.scaleFreq(tr, 4, 2), sd * 5.0, 0.016, now, 0.78, barInSec === 0 ? -0.32 : 0.32);
            }
          }

          // --- LAYER 7: BOARD MILESTONE — CAPITAL ENGAGED (Tight Palm-Muted Guitar Accent!) ---
          if (this.rectSoloUnlocked && sec !== 2) {
            if ((barInSec === 0 || barInSec === 4) && (s === 0 || s === 2 || s === 10)) {
              const gf = this.bassFreq(tr, rootDeg);
              this.playPalmMutedGuitar(gf, sd * (s === 10 ? 1.5 : 0.85), 0.042 * focusAtten, tSwung, s === 0 ? -0.26 : 0.26, s === 10);
            }
            if (s === 0 && barInSec === 4) {
              this.playRhodesPluck(this.scaleFreq(tr, rootDeg + 7, 1), sd * 4.5, 0.019 * focusAtten, now, 0.95, 0.28);
            }
          }

          this.step++;
          this.battleStep++;
          return;
        }

        // =====================================================================
        // MENU & HUB MODE: CRISP ARCADE SELECT-SCREEN / LOBBY GROOVE (ZERO DRONE)
        // =====================================================================
        const s = this.movementStep % 16;
        const totalBar = Math.floor(this.movementStep / 16);
        const bar = totalBar % 32;
        const sec = Math.floor(bar / 8); // 0:Lobby, 1:Groove, 2:Cool Break, 3:Bright Horizon
        const barInSec = bar % 8;
        const tSwung = getSwungTime(s, 0.11);
        const sections = (tr.sections && tr.sections.length === 4) ? tr.sections : [tr.chordProg, tr.chordProg, tr.chordProg, tr.chordProg];
        const rootDeg = sections[sec][barInSec % sections[sec].length];

        // 1. Crisp Gated Arcade Electric Chord Comps (rhythmic, warm, zero tiring whole-note float)
        if (s === 0 || (s === 10 && barInSec % 2 === 0 && sec !== 2) || (s === 6 && sec === 3)) {
          const color = sec === 0 ? 'add9' : (sec === 1 ? 'maj7' : (sec === 2 ? 'sus2' : 'add9'));
          const stabFreqs = this.modalChordFreqs(tr, rootDeg, color);
          const stabCut = (tr.filterBase || 1080) + (sec === 3 ? 220 : (sec === 2 ? -80 : 100));
          this.playArcadeChord(stabFreqs, sd * (s === 0 ? 3.2 : 2.2), s === 0 ? 0.026 : 0.019, tSwung, stabCut, s === 10 ? 0.22 : -0.16);
        }

        // 2. Punchy Clean Sub-Analog Lobby Bass
        if (s === 0 || s === 10 || ((sec === 1 || sec === 3) && s === 6 && barInSec % 2 === 1)) {
          const bf = this.bassFreq(tr, rootDeg);
          this.playWarmBass(bf, sd * (s === 0 ? 4.2 : 2.6), s === 0 ? 0.048 : 0.036, tSwung, 430, 'smooth');
        }

        // 3. Crisp Arcade Select-Screen Drumbeat (beats 2 & 4 pocket + light tom turnarounds)
        const softBreak = (sec === 2);
        if (s === 0 || s === 10 || (!softBreak && (sec === 1 || sec === 3) && s === 6)) {
          this.playTripKick(tSwung, s === 0 ? 0.098 : 0.072, softBreak);
        }
        if (s === 4) {
          if (sec === 0 || softBreak) {
            this.playSoftRim(now, 0.024, -0.16);
          } else {
            this.playTripSnare(now, 0.042, true, -0.10);
          }
        }
        if (s === 12) {
          this.playTripSnare(now, softBreak ? 0.034 : 0.048, softBreak, 0.10);
        }
        if (barInSec === 7 && !softBreak && (s === 14 || s === 15)) {
          this.playArcadeTom(tSwung, s === 14 ? 162 : 128, 0.046, s === 14 ? -0.18 : 0.18);
        }
        if (s % 2 === 0 || (!softBreak && (sec === 1 || sec === 3) && s === 11)) {
          this.playTripHat(tSwung, s % 4 === 2 ? 0.013 : 0.009, s === 14 && sec === 3 && barInSec % 2 === 1, 0.16);
        }

        // 4. Sparse, Breathing Rhodes / Glass Motifs (generous space, never distracting)
        if (barInSec === 1 || barInSec === 5) {
          const mArr = (barInSec === 5) ? (tr.motifB || tr.motifA) : tr.motifA;
          const mDeg = mArr ? mArr[s] : -1;
          if (mDeg >= 0) {
            this.playRhodesPluck(this.scaleFreq(tr, mDeg, 1), sd * 4.6, 0.025, tSwung, 0.90, barInSec === 5 ? 0.24 : -0.24);
          }
        }

        // 5. Crisp Interlocking Arp Accent in Section 3 (Bright Horizon)
        if (sec === 3 && tr.arpPat) {
          const aDeg = tr.arpPat[s];
          if (aDeg >= 0 && (s % 4 === 0 || s % 4 === 2)) {
            const af = this.scaleFreq(tr, rootDeg + aDeg, 1);
            const pan = Math.sin(this.movementStep * 0.28) * 0.38;
            this.playSoftArp(af, sd * 2.4, 0.015, tSwung, 1180, pan);
          }
        }

        this.step++;
        this.movementStep = (this.movementStep + 1) % (32 * 16);
      },
      scheduleAhead(lookaheadSec = 0.85) {
        if (!this.enabled || !this.playing || document.hidden) return;
        if (!SFX.ctx || SFX.ctx.state !== 'running') return;
        const cur = SFX.ctx.currentTime;
        if (this.masterGain && this.volume > 0 && this.masterGain.gain.value < 0.005) {
          try {
            this.masterGain.gain.cancelScheduledValues(cur);
            this.masterGain.gain.setTargetAtTime(this.volume, cur, 0.08);
          } catch (e) {}
        }
        // Keep normal lookahead lean (0.85s) for Bluetooth stability, while allowing explicit AI prebuffer calls up to 3.2s
        const capped = Math.min(3.2, Math.max(0.45, Number(lookaheadSec) || 0.85));
        if (!this.nextNoteTime || this.nextNoteTime < cur + 0.02 || this.nextNoteTime > cur + 3.8) {
          this.nextNoteTime = cur + 0.05;
        }
        const horizon = cur + capped;
        const sd = this.getStepDur();
        const maxSteps = Math.min(40, Math.ceil(capped / sd) + 4);
        let guard = 0;
        while (this.nextNoteTime < horizon && guard < maxSteps) {
          this.tick(this.nextNoteTime);
          this.nextNoteTime += sd;
          guard++;
        }
      },
      prebuffer(seconds = 2.4) {
        if (EngineBridge.headless) return;
        this.scheduleAhead(Math.min(3.2, Number(seconds) || 2.4));
      },
      bindVisibility() {
        if (this._visBound) return;
        this._visBound = true;
        document.addEventListener('visibilitychange', () => {
          if (!this.playing || !this.enabled) return;
          if (document.hidden) {
            this.nextNoteTime = 0;
            this.resetOut();
          } else {
            SFX.init();
            this.nextNoteTime = 0;
            this.scheduleAhead(0.85);
          }
        });
      },
      syncNowPlayingUI() {
        if (typeof document === 'undefined') return;
        const cur = this.getCurrentTrack();
        let label = `${cur.roman}. ${cur.title} • ${cur.modeName}`;
        if (this.context === 'victory_ko') {
          label = `Victory Signal • Radiant Synth Finale`;
        } else if (this.context === 'victory_ascension') {
          label = `Red Orbit Ascension • Luminous Shimmer`;
        } else if (this.context === 'defeat') {
          label = `Starlight Debrief • Reflective Reprise`;
        } else if (this.context === 'draw') {
          label = `Equilibrium Signal • Neutral Debrief`;
        } else if (this.context === 'battle') {
          const pct = Math.round(this.tension * 100);
          const soloTag = this.rectSoloUnlocked ? ' • Capital Engaged' : '';
          const stakesTag = this.highStakes ? ' • High Stakes' : '';
          const lockTag = this.manualTrackId ? 'Locked' : 'Adaptive';
          label = `${lockTag} (${pct}%${stakesTag}${soloTag}) • ${cur.title}`;
        }
        const nowEl = document.getElementById('optNowPlaying');
        if (nowEl) nowEl.textContent = label;
        const startNowEl = document.getElementById('startOptNowPlaying');
        if (startNowEl) startNowEl.textContent = label;
      },
      setMode(newMode) {
        if (EngineBridge.headless) { EngineBridge.emit('bgm', this.getCurrentTrack().id); return; }
        if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onBgmSetMode)) {
          for (const fn of TDHooks.onBgmSetMode) {
            try { if (fn.call(this, newMode) === true) return; } catch (e) {}
          }
        }
        this._setModeCore(newMode);
      },
      _setModeCore(newMode) {
        if (EngineBridge.headless) { EngineBridge.emit('bgm', this.getCurrentTrack().id); return; }
        const normalizedMode = (newMode === 'menu') ? 'menu_lydian' : newMode;
        const trackIdx = (typeof normalizedMode === 'string') ? this.TRACKS.findIndex(t => t.id === normalizedMode) : -1;
        const isNamedTrack = trackIdx >= 0;
        const nextCtx = (normalizedMode === 'battle' || normalizedMode === 'victory_ko' || normalizedMode === 'victory_ascension' || normalizedMode === 'defeat' || normalizedMode === 'draw')
          ? normalizedMode
          : 'menu';
        const trackChanged = isNamedTrack && !this.manualTrackId && this.movementIdx !== trackIdx;
        if (isNamedTrack && !this.manualTrackId) {
          this.movementIdx = trackIdx;
          this.movementStep = 0;
        }
        if (this.context !== nextCtx || trackChanged) {
          this.context = nextCtx;
          if (nextCtx === 'battle') {
            this.battleStep = 0;
            this.rectSoloUnlocked = false;
            this.rectSoloStartBar = 0;
            this.eventHeat = 0.06;
            this.duelHeat = 0;
            this.updateAdaptiveState();
          } else if (nextCtx === 'victory_ko' || nextCtx === 'victory_ascension' || nextCtx === 'defeat' || nextCtx === 'draw') {
            this.victoryStep = 0;
            this.eventHeat = 0;
            this.duelHeat = 0;
            if (this.masterFilter && SFX.ctx) {
              const targetFreq = nextCtx === 'victory_ascension' ? 4800 : (nextCtx === 'victory_ko' ? 4200 : 2400);
              try { this.masterFilter.frequency.setTargetAtTime(targetFreq, SFX.ctx.currentTime, 0.25); } catch (e) {}
            }
          } else if (this.masterFilter && SFX.ctx) {
            // Warm, calm Transistor lounge filter for Menu & Hubs
            try { this.masterFilter.frequency.setTargetAtTime(2750, SFX.ctx.currentTime, 0.28); } catch (e) {}
          }
          // Smoothly retire any already-queued notes from the previous mode so they never collide with the new track
          if (this.playing) {
            this.resetOut();
          }
          this.nextNoteTime = 0;
        }
        this.mode = (nextCtx === 'menu')
          ? (isNamedTrack && !this.manualTrackId ? this.TRACKS[trackIdx].id : (this.manualTrackId || 'menu_lydian'))
          : nextCtx;
        this.syncNowPlayingUI();
      },
      start() {
        if (!this.enabled || this.playing) return;
        this.playing = true;
        this.nextNoteTime = 0;
        this.bindVisibility();
        if (this.timer) clearInterval(this.timer);
        this.scheduleAhead(0.85);
        this.timer = setInterval(() => this.scheduleAhead(0.85), 100);
        this.syncNowPlayingUI();
      },
      stop() {
        this.playing = false;
        this.pendingMode = null;
        this.nextNoteTime = 0;
        if (typeof window !== 'undefined' && window.__tdBgmFadeTimer) {
          clearTimeout(window.__tdBgmFadeTimer);
          window.__tdBgmFadeTimer = null;
        }
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        this.resetOut();
      }
    };

    // =========================================================================
    //  AAA PROCEDURAL WEAPON & COMBAT SOUND ENGINE
    //  Unique signatures per weapon; bigger calibers (Square/Rectangle) sound
    //  progressively heavier, deeper, and more terrifying.
    // =========================================================================
    SFX.getWeaponDrive = function(amount = 26) {
      this._wCurves = this._wCurves || {};
      const k = String(amount);
      if (this._wCurves[k]) return this._wCurves[k];
      const n = 256;
      const c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        c[i] = Math.tanh(x * (1 + amount * 0.16));
      }
      this._wCurves[k] = c;
      return c;
    };

    SFX.playShieldBlockSfx = function(heavy = false) {
      this.runWhenReady(() => {
        const t = this.ctx.currentTime + 0.015;
        const out = this.getSfxOut();
        const freqs = heavy ? [240, 360, 540, 720] : [420, 630, 945];
        freqs.forEach((f, idx) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = idx === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(f * 1.08, t);
          o.frequency.exponentialRampToValueAtTime(f, t + (heavy ? 0.28 : 0.16));
          g.gain.setValueAtTime((heavy ? 0.11 : 0.075) / (idx + 1), t);
          g.gain.exponentialRampToValueAtTime(0.0008, t + (heavy ? 0.34 : 0.20));
          o.connect(g); g.connect(out);
          this.cleanupOnEnd(o, [o, g]);
          o.start(t); o.stop(t + (heavy ? 0.36 : 0.22));
        });
        this.playNoise(t, heavy ? 0.16 : 0.08, heavy ? 1600 : 2800, 2.2, heavy ? 0.09 : 0.05, out);
      });
    };

    SFX.playMortarSfx = function(hit = true) {
      this.runWhenReady(() => {
        const t = this.ctx.currentTime + 0.015;
        const out = this.getSfxOut();
        // 1. Hollow heavy mortar tube THOOMP
        const tube = this.ctx.createOscillator();
        const tubeG = this.ctx.createGain();
        tube.type = 'sine';
        tube.frequency.setValueAtTime(165, t);
        tube.frequency.exponentialRampToValueAtTime(46, t + 0.16);
        tubeG.gain.setValueAtTime(0.24, t);
        tubeG.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
        tube.connect(tubeG); tubeG.connect(out);
        this.cleanupOnEnd(tube, [tube, tubeG]);
        tube.start(t); tube.stop(t + 0.22);
        this.playNoise(t, 0.10, 520, 1.2, 0.14, out);

        // 2. Incoming whistling shell arc (0.06s -> 0.30s)
        const wh = this.ctx.createOscillator();
        const whG = this.ctx.createGain();
        wh.type = 'sine';
        wh.frequency.setValueAtTime(920, t + 0.05);
        wh.frequency.exponentialRampToValueAtTime(340, t + 0.30);
        whG.gain.setValueAtTime(0.001, t + 0.05);
        whG.gain.linearRampToValueAtTime(0.045, t + 0.14);
        whG.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
        wh.connect(whG); whG.connect(out);
        this.cleanupOnEnd(wh, [wh, whG]);
        wh.start(t + 0.05); wh.stop(t + 0.32);

        // 3. Delayed concussive shrapnel impact (at 0.30s)
        const ti = t + 0.30;
        if (hit) {
          const boom = this.ctx.createOscillator();
          const boomG = this.ctx.createGain();
          boom.type = 'sine';
          boom.frequency.setValueAtTime(112, ti);
          boom.frequency.exponentialRampToValueAtTime(24, ti + 0.42);
          boomG.gain.setValueAtTime(0.28, ti);
          boomG.gain.exponentialRampToValueAtTime(0.001, ti + 0.46);
          boom.connect(boomG); boomG.connect(out);
          this.cleanupOnEnd(boom, [boom, boomG]);
          boom.start(ti); boom.stop(ti + 0.48);
          this.playNoise(ti, 0.38, 620, 0.9, 0.20, out);
          this.playNoise(ti + 0.03, 0.24, 3400, 1.8, 0.11, out);
        } else {
          this.playNoise(ti, 0.14, 900, 1.4, 0.07, out);
        }
      });
    };

    SFX.playPdsSfx = function() {
      this.runWhenReady(() => {
        const out = this.getSfxOut();
        [0, 0.055, 0.11].forEach((off, idx) => {
          const t = this.ctx.currentTime + 0.015 + off;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(1350 - idx * 90, t);
          o.frequency.exponentialRampToValueAtTime(320, t + 0.045);
          g.gain.setValueAtTime(0.085, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
          o.connect(g); g.connect(out);
          this.cleanupOnEnd(o, [o, g]);
          o.start(t); o.stop(t + 0.058);
          this.playNoise(t, 0.03, 2900, 2.0, 0.06, out);
        });
      });
    };

    SFX.playWeapon = function(pl, opts = {}) {
      this.runWhenReady(() => {
        const t = this.ctx.currentTime + 0.015;
        const out = this.getSfxOut();
        const bpId = (pl && pl.bpId) || '';
        const shape = (pl && pl.shape) || 'circle';
        const isOblit = !!(opts && opts.obliterationBeam);
        const hasAbil = (key) => !!(pl && typeof hasBpAbility === 'function' && hasBpAbility(pl, key));

        // === SHOWSTOPPER: OBLITERATION BEAM (380ms Charge-Up -> 35ms Vacuum -> Massive Cataclysmic Pulse!) ===
        if (isOblit) {
          if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(0.28, 1.1);
          // Stage 1: Terrifying rising reactor charge (0.00s -> 0.37s)
          const ch1 = this.ctx.createOscillator();
          const ch2 = this.ctx.createOscillator();
          const chG = this.ctx.createGain();
          const chF = this.ctx.createBiquadFilter();
          ch1.type = 'sawtooth';
          ch2.type = 'triangle';
          ch1.frequency.setValueAtTime(48, t);
          ch1.frequency.exponentialRampToValueAtTime(520, t + 0.36);
          ch2.frequency.setValueAtTime(240, t);
          ch2.frequency.exponentialRampToValueAtTime(2400, t + 0.36);
          chF.type = 'bandpass';
          chF.frequency.setValueAtTime(260, t);
          chF.frequency.exponentialRampToValueAtTime(2200, t + 0.36);
          chF.Q.setValueAtTime(2.5, t);
          chG.gain.setValueAtTime(0.008, t);
          chG.gain.exponentialRampToValueAtTime(0.22, t + 0.35);
          chG.gain.linearRampToValueAtTime(0.001, t + 0.38); // 35ms vacuum silence snap!
          ch1.connect(chF); ch2.connect(chF); chF.connect(chG); chG.connect(out);
          this.cleanupOnEnd(ch1, [ch1, ch2, chF, chG]);
          ch1.start(t); ch2.start(t);
          ch1.stop(t + 0.39); ch2.stop(t + 0.39);
          this.playNoise(t + 0.06, 0.30, 1800, 3.0, 0.075, out);

          // Stage 2: Cataclysmic Pulse Detonation (0.40s -> 1.25s)
          const tb = t + 0.40;
          // Sub-bass earth-shaker drop
          const sub = this.ctx.createOscillator();
          const subG = this.ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(125, tb);
          sub.frequency.exponentialRampToValueAtTime(22, tb + 0.72);
          subG.gain.setValueAtTime(0.36, tb);
          subG.gain.exponentialRampToValueAtTime(0.001, tb + 0.78);
          sub.connect(subG); subG.connect(out);
          this.cleanupOnEnd(sub, [sub, subG]);
          sub.start(tb); sub.stop(tb + 0.80);

          // Roaring overdriven plasma beam core (tritone power-blast)
          const shaper = this.ctx.createWaveShaper();
          shaper.curve = this.getWeaponDrive(42);
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(3400, tb);
          lp.frequency.exponentialRampToValueAtTime(280, tb + 0.76);
          const bmG = this.ctx.createGain();
          bmG.gain.setValueAtTime(0.24, tb);
          bmG.gain.setValueAtTime(0.20, tb + 0.28);
          bmG.gain.exponentialRampToValueAtTime(0.0008, tb + 0.80);
          const bOscs = [92, 130.8, 185].map(f => {
            const o = this.ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(f * 1.15, tb);
            o.frequency.exponentialRampToValueAtTime(f * 0.78, tb + 0.76);
            o.connect(shaper);
            o.start(tb); o.stop(tb + 0.82);
            return o;
          });
          shaper.connect(lp); lp.connect(bmG); bmG.connect(out);
          this.cleanupOnEnd(bOscs[0], [...bOscs, shaper, lp, bmG]);
          // Searing plasma torrent roar
          this.playNoise(tb, 0.65, 1100, 0.85, 0.24, out);
          this.playNoise(tb, 0.22, 3800, 1.4, 0.14, out);
          return;
        }

        // === RECTANGLE CAPITAL WEAPONS (Scary, Heavy, Earth-Shaking) ===
        if (shape === 'rect') {
          if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(0.55, 0.45);
          if (bpId === 'tectonic_sovereign') {
            // Gravitational Singularity Cannon: deep phasing warp-tear + seismic boom
            const o1 = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            const shaper = this.ctx.createWaveShaper();
            const lp = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            o1.type = 'sawtooth'; o2.type = 'sine';
            o1.frequency.setValueAtTime(160, t);
            o1.frequency.exponentialRampToValueAtTime(34, t + 0.44);
            o2.frequency.setValueAtTime(118, t);
            o2.frequency.exponentialRampToValueAtTime(26, t + 0.48);
            shaper.curve = this.getWeaponDrive(32);
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(1400, t);
            lp.frequency.exponentialRampToValueAtTime(180, t + 0.46);
            g.gain.setValueAtTime(0.26, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.50);
            o1.connect(shaper); o2.connect(shaper); shaper.connect(lp); lp.connect(g); g.connect(out);
            this.cleanupOnEnd(o1, [o1, o2, shaper, lp, g]);
            o1.start(t); o2.start(t); o1.stop(t + 0.52); o2.stop(t + 0.52);
            this.playNoise(t, 0.34, 720, 1.4, 0.16, out);
            return;
          }
          if (bpId === 'dreadnought') {
            // Dreadnought Naval Rail-Broadside: metallic breach-lock -> massive dual-barrel cannon blast
            this.playNoise(t, 0.04, 2400, 2.2, 0.10, out); // breach clank
            const tFire = t + 0.05;
            const sub = this.ctx.createOscillator();
            const body = this.ctx.createOscillator();
            const shaper = this.ctx.createWaveShaper();
            const g = this.ctx.createGain();
            sub.type = 'sine'; body.type = 'sawtooth';
            sub.frequency.setValueAtTime(98, tFire);
            sub.frequency.exponentialRampToValueAtTime(24, tFire + 0.42);
            body.frequency.setValueAtTime(190, tFire);
            body.frequency.exponentialRampToValueAtTime(42, tFire + 0.36);
            shaper.curve = this.getWeaponDrive(30);
            g.gain.setValueAtTime(0.28, tFire);
            g.gain.exponentialRampToValueAtTime(0.001, tFire + 0.46);
            sub.connect(g); body.connect(shaper); shaper.connect(g); g.connect(out);
            this.cleanupOnEnd(sub, [sub, body, shaper, g]);
            sub.start(tFire); body.start(tFire); sub.stop(tFire + 0.48); body.stop(tFire + 0.48);
            this.playNoise(tFire, 0.36, 480, 0.9, 0.22, out);
            return;
          }
          // Judgement Leviathan & Capital Rectangles: terrifying twin-core heavy lance roar
          const sub = this.ctx.createOscillator();
          const roar = this.ctx.createOscillator();
          const shaper = this.ctx.createWaveShaper();
          const lp = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          sub.type = 'sine'; roar.type = 'sawtooth';
          sub.frequency.setValueAtTime(112, t);
          sub.frequency.exponentialRampToValueAtTime(26, t + 0.44);
          roar.frequency.setValueAtTime(240, t);
          roar.frequency.exponentialRampToValueAtTime(52, t + 0.40);
          shaper.curve = this.getWeaponDrive(36);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2200, t);
          lp.frequency.exponentialRampToValueAtTime(260, t + 0.44);
          g.gain.setValueAtTime(0.26, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
          sub.connect(g); roar.connect(shaper); shaper.connect(lp); lp.connect(g); g.connect(out);
          this.cleanupOnEnd(sub, [sub, roar, shaper, lp, g]);
          sub.start(t); roar.start(t); sub.stop(t + 0.50); roar.stop(t + 0.50);
          this.playNoise(t, 0.34, 960, 1.0, 0.19, out);
          return;
        }

        // === SQUARE HEAVY ASSAULT WEAPONS (Punchy, Menacing, Heavy) ===
        if (shape === 'square') {
          if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(0.68, 0.24);
          if (bpId === 'siege_sentinel' || (pl && pl.explosive) || hasAbil('explosive')) {
            // Heavy Explosive Plasma Howitzer
            const sub = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(132, t);
            sub.frequency.exponentialRampToValueAtTime(30, t + 0.32);
            g.gain.setValueAtTime(0.24, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
            sub.connect(g); g.connect(out);
            this.cleanupOnEnd(sub, [sub, g]);
            sub.start(t); sub.stop(t + 0.38);
            this.playNoise(t, 0.28, 640, 1.0, 0.19, out);
            return;
          }
          if (bpId === 'apex' || hasAbil('terrifying_presence')) {
            // Apex Executioner: menacing industrial guillotine cleaver + dark sub-slam
            const o = this.ctx.createOscillator();
            const shaper = this.ctx.createWaveShaper();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(360, t);
            o.frequency.exponentialRampToValueAtTime(48, t + 0.28);
            shaper.curve = this.getWeaponDrive(30);
            g.gain.setValueAtTime(0.20, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
            o.connect(shaper); shaper.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, shaper, g]);
            o.start(t); o.stop(t + 0.34);
            this.playNoise(t, 0.20, 1450, 1.6, 0.14, out);
            return;
          }
          // Default Square (Shock Vanguard, etc.): heavy kinetic plasma slam
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(210, t);
          o.frequency.exponentialRampToValueAtTime(46, t + 0.24);
          g.gain.setValueAtTime(0.21, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          o.connect(g); g.connect(out);
          this.cleanupOnEnd(o, [o, g]);
          o.start(t); o.stop(t + 0.28);
          this.playNoise(t, 0.16, 1100, 1.3, 0.14, out);
          return;
        }

        // === CIRCLE LIGHT TACTICAL WEAPONS (Unique, Crisp, Punchy & Audible Over BGM) ===
        if (typeof BGM !== 'undefined' && BGM.duck) BGM.duck(0.76, 0.18);
        if (bpId === 'longshot' || hasAbil('longshot') || hasAbil('focal_flare')) {
          // Railgun Sniper: brief 55ms capacitor chirp -> supersonic whip-crack
          const ch = this.ctx.createOscillator();
          const chG = this.ctx.createGain();
          ch.type = 'sine';
          ch.frequency.setValueAtTime(680, t);
          ch.frequency.exponentialRampToValueAtTime(2400, t + 0.055);
          chG.gain.setValueAtTime(0.085, t);
          chG.gain.exponentialRampToValueAtTime(0.001, t + 0.062);
          ch.connect(chG); chG.connect(out);
          this.cleanupOnEnd(ch, [ch, chG]);
          ch.start(t); ch.stop(t + 0.068);
          const tf = t + 0.055;
          const cr = this.ctx.createOscillator();
          const crG = this.ctx.createGain();
          cr.type = 'sawtooth';
          cr.frequency.setValueAtTime(1750, tf);
          cr.frequency.exponentialRampToValueAtTime(130, tf + 0.17);
          crG.gain.setValueAtTime(0.19, tf);
          crG.gain.exponentialRampToValueAtTime(0.001, tf + 0.19);
          cr.connect(crG); crG.connect(out);
          this.cleanupOnEnd(cr, [cr, crG]);
          cr.start(tf); cr.stop(tf + 0.20);
          this.playNoise(tf, 0.14, 3200, 1.4, 0.15, out);
          return;
        }
        if (bpId === 'twin_needle' || hasAbil('twin_needle') || hasAbil('split_focus')) {
          // Twin Needle: razor-fast double flechette zip + crisp metallic dart transient
          [0, 0.055].forEach((off, idx) => {
            const tt = t + off;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(idx === 0 ? 2100 : 2350, tt);
            o.frequency.exponentialRampToValueAtTime(380, tt + 0.095);
            g.gain.setValueAtTime(0.165, tt);
            g.gain.exponentialRampToValueAtTime(0.001, tt + 0.11);
            o.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, g]);
            o.start(tt); o.stop(tt + 0.12);
            this.playNoise(tt, 0.055, 3800, 2.2, 0.10, out);
          });
          return;
        }
        if (bpId === 'prism_weaver' || hasAbil('refracted_lance')) {
          // Prism Weaver: resonant crystalline plasma beam + shimmer overtone
          const o = this.ctx.createOscillator();
          const o2 = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'triangle';
          o2.type = 'sine';
          o.frequency.setValueAtTime(1180, t);
          o.frequency.exponentialRampToValueAtTime(420, t + 0.17);
          o2.frequency.setValueAtTime(2360, t);
          o2.frequency.exponentialRampToValueAtTime(840, t + 0.15);
          g.gain.setValueAtTime(0.17, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
          o.connect(g); o2.connect(g); g.connect(out);
          this.cleanupOnEnd(o, [o, o2, g]);
          o.start(t); o2.start(t); o.stop(t + 0.20); o2.stop(t + 0.20);
          this.playNoise(t, 0.10, 4200, 2.5, 0.09, out);
          return;
        }
        if (bpId === 'vanguard' || bpId === 'arc_harrier' || hasAbil('static_discharge') || hasAbil('chain_spark')) {
          // Vanguard Bolt / Arc Harrier: snappy high-voltage electric arc zap
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(1520, t);
          o.frequency.exponentialRampToValueAtTime(210, t + 0.15);
          g.gain.setValueAtTime(0.18, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
          o.connect(g); g.connect(out);
          this.cleanupOnEnd(o, [o, g]);
          o.start(t); o.stop(t + 0.18);
          this.playNoise(t, 0.11, 3400, 2.0, 0.13, out);
          return;
        }
        // Default Circle (Kinetic Striker / Aegis / Phalanx / Utility Circles): crisp kinetic rail-punch + bright attack crack
        const o = this.ctx.createOscillator();
        const crack = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const crackG = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(520, t);
        o.frequency.exponentialRampToValueAtTime(92, t + 0.17);
        g.gain.setValueAtTime(0.20, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.195);
        crack.type = 'sawtooth';
        crack.frequency.setValueAtTime(1280, t);
        crack.frequency.exponentialRampToValueAtTime(340, t + 0.075);
        crackG.gain.setValueAtTime(0.095, t);
        crackG.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        o.connect(g); g.connect(out);
        crack.connect(crackG); crackG.connect(out);
        this.cleanupOnEnd(o, [o, crack, g, crackG]);
        o.start(t); crack.start(t); o.stop(t + 0.21); crack.stop(t + 0.10);
        this.playNoise(t, 0.11, 2100, 1.6, 0.125, out);
      });
    };

    SFX.loadPrefs();
