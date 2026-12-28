    // =========================================================================
    // COMBAT, DUELS & TELEPACATCH
    // =========================================================================

    const CombatFX = {
      SVG_NS: 'http://www.w3.org/2000/svg',
      getSvg() {
        if (EngineBridge.headless) return null;
        return document.getElementById('combatFxSvg');
      },
      el(tag, attrs = {}) {
        const node = document.createElementNS(this.SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
        return node;
      },
      _tracerMode: null,
      _duelRafIds: new Set(),
      _flightRafIds: new Set(),
      _startRafLoop(tickFn, bucket = 'duel') {
        if (typeof requestAnimationFrame !== 'function' || EngineBridge.headless) return () => {};
        const set = bucket === 'duel' ? this._duelRafIds : this._flightRafIds;
        const capturedEpoch = typeof MatchTimer !== 'undefined' ? MatchTimer.epoch : 0;
        const startTs = performance.now();
        let active = true;
        let rafId = 0;
        const cancel = () => {
          if (!active) return;
          active = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            set.delete(rafId);
            rafId = 0;
          }
        };
        const step = (now) => {
          if (!active) return;
          if (typeof MatchTimer !== 'undefined' && MatchTimer.epoch !== capturedEpoch) {
            cancel();
            return;
          }
          set.delete(rafId);
          rafId = 0;
          let keepGoing = false;
          try {
            keepGoing = tickFn(now - startTs, now) !== false;
          } catch (e) {
            keepGoing = false;
          }
          if (active && keepGoing) {
            rafId = requestAnimationFrame(step);
            set.add(rafId);
          } else {
            active = false;
          }
        };
        rafId = requestAnimationFrame(step);
        set.add(rafId);
        return cancel;
      },
      stopDuelFX(includeFlights = false) {
        if (typeof SFX !== 'undefined' && typeof SFX.stopDuelTugAudio === 'function') {
          SFX.stopDuelTugAudio(0.06);
        }
        for (const id of this._duelRafIds) cancelAnimationFrame(id);
        this._duelRafIds.clear();
        if (includeFlights) {
          for (const id of this._flightRafIds) cancelAnimationFrame(id);
          this._flightRafIds.clear();
        }
        const svg = this.getSvg();
        if (!svg) return;
        const clash = svg.querySelector('#duelClashGroup');
        if (clash) clash.remove();
        const hold = svg.querySelector('#chargedStoneGroup');
        if (hold) hold.remove();
      },
      computeKineticProfile(opts = {}) {
        const mode = opts.sourceMode || 'absorb';
        const force = Math.max(0, Number(opts.force) || 0);
        const payload = Math.max(0, Number(opts.payload) || 0);
        const totalForce = Math.max(force, Number(opts.totalForce) || force);
        const distPx = Math.max(40, Number(opts.distPx) || 200);
        const reduced = (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion());

        if (mode === 'absorb' || (force === 0 && mode !== 'duel')) {
          return {
            tier: 'absorb',
            isRocket: false,
            isHyper: false,
            force,
            payload,
            totalForce,
            intensity: 0.2,
            energyNorm: 0.25,
            chargeMs: 0,
            travelMs: reduced ? 240 : 460,
            arcFactor: 0.13,
            spiralCount: 1
          };
        }

        const isRocket = (force >= 7) || (payload >= 5 && force >= 6);
        const isHyper = (force >= 12) || (payload >= 9);
        const tier = isHyper ? 'hyper' : (isRocket ? 'rocket' : (force >= 4 ? 'medium' : 'low'));
        const intensity = Math.min(1.3, Math.max(0.18, force / 12));
        const energyNorm = Math.min(1.4, Math.max(0.22, totalForce / 14));

        // Velocity in 400x600 SVG units/sec scales directly with kinetic force
        const speedPxPerSec = tier === 'hyper'
          ? (1750 + Math.min(650, (force - 12) * 90))
          : (tier === 'rocket'
            ? (1220 + (force - 7) * 105)
            : (tier === 'medium'
              ? (760 + (force - 4) * 110)
              : (340 + force * 55)));

        const rawTravel = Math.round((distPx / speedPxPerSec) * 1000);
        const travelMs = reduced
          ? Math.max(120, Math.min(280, Math.round(rawTravel * 0.6)))
          : (isRocket
            ? Math.max(145, Math.min(290, rawTravel))
            : (tier === 'medium'
              ? Math.max(260, Math.min(430, rawTravel))
              : Math.max(460, Math.min(680, rawTravel))));

        const chargeMs = reduced
          ? (isRocket ? 175 : 75)
          : (tier === 'hyper' ? 470 : (tier === 'rocket' ? 390 : (tier === 'medium' ? 230 : 110)));

        const arcFactor = isRocket ? 0 : (tier === 'medium' ? 0.028 : 0.085);
        const spiralCount = tier === 'hyper' ? 5 : (tier === 'rocket' ? 4 : (tier === 'medium' ? 3 : 2));

        return {
          tier, isRocket, isHyper, force, payload, totalForce,
          intensity, energyNorm, chargeMs, travelMs, arcFactor, spiralCount
        };
      },
      _buildSpiralPath(cx, cy, rInner, rOuter, baseAngle, turns = 1.15, segs = 14) {
        let d = '';
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const r = rInner + (rOuter - rInner) * frac;
          const a = baseAngle + frac * Math.PI * 2 * turns;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          d += (i === 0 ? 'M ' : ' L ') + `${px.toFixed(1)} ${py.toFixed(1)}`;
        }
        return d;
      },
      clearDuelTracer(onlyMode = null) {
        if (onlyMode && this._tracerMode !== onlyMode) return;
        const svg = this.getSvg();
        if (!svg) return;
        const old = svg.querySelector('#duelTracerGroup');
        if (old) old.remove();
        this._tracerMode = null;
      },
      _drawTracerXY(x1, y1, x2, y2, mode = 'duel', previewForceEP = 0) {
        const svg = this.getSvg();
        if (!svg) return;
        this.clearDuelTracer();
        this._tracerMode = mode;
        const g = this.el('g', { id: 'duelTracerGroup' });
        const boost = Math.max(0, Math.min(4, Number(previewForceEP) || 0));
        const outerW = 10 + boost * 3.5;
        const innerW = 3.5 + boost * 0.85;
        const auraR = 11 + boost * 4.5;
        const hotCol = boost >= 3 ? '#fbbf24' : '#fb7185';
        g.appendChild(this.el('line', {
          x1, y1, x2, y2,
          stroke: boost >= 3 ? 'rgba(251,191,36,0.34)' : 'rgba(244,63,94,0.35)',
          'stroke-width': outerW,
          'stroke-linecap': 'round',
          filter: boost >= 3 ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        }));
        g.appendChild(this.el('line', {
          x1, y1, x2, y2,
          stroke: hotCol,
          'stroke-width': innerW,
          'stroke-dasharray': '10 7',
          'stroke-linecap': 'round'
        }));
        if (boost > 0) {
          g.appendChild(this.el('circle', {
            cx: x1, cy: y1, r: auraR,
            fill: boost >= 3 ? 'rgba(251,191,36,0.20)' : 'rgba(244,63,94,0.18)',
            stroke: hotCol, 'stroke-width': 2.2, 'stroke-dasharray': '7 5',
            filter: 'url(#fxGlow)'
          }));
        }
        g.appendChild(this.el('circle', {
          cx: x1, cy: y1, r: 9 + boost * 1.1,
          fill: 'none', stroke: '#f43f5e', 'stroke-width': 3
        }));
        g.appendChild(this.el('circle', {
          cx: x2, cy: y2, r: 16,
          fill: 'rgba(244,63,94,0.18)', stroke: '#f43f5e', 'stroke-width': 3,
          'stroke-dasharray': '6 4'
        }));
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const ax = x2 - Math.cos(angle) * 20;
        const ay = y2 - Math.sin(angle) * 20;
        const leftX = ax - Math.cos(angle - 0.55) * 16;
        const leftY = ay - Math.sin(angle - 0.55) * 16;
        const rightX = ax - Math.cos(angle + 0.55) * 16;
        const rightY = ay - Math.sin(angle + 0.55) * 16;
        g.appendChild(this.el('polygon', {
          points: `${ax},${ay} ${leftX},${leftY} ${rightX},${rightY}`,
          fill: hotCol
        }));
        svg.appendChild(g);
      },
      setDuelTracer(nr, nc, targetHero, mode = 'duel', previewForceEP = 0) {
        if (!targetHero) return;
        const nXY = this.nodeXY(nr, nc);
        const hXY = this.cellXY(targetHero.row, targetHero.col);
        this._drawTracerXY(nXY.x, nXY.y, hXY.x, hXY.y, mode, previewForceEP);
      },
      setTelepathrowTracer(srcRow, srcCol, fromOrbit, targetRow, targetCol) {
        const x1 = fromOrbit ? (srcCol * 100 + 50) : (srcCol * 100);
        const y1 = fromOrbit ? (srcRow * 100 + 50) : (srcRow * 100);
        const x2 = targetCol * 100 + 50;
        const y2 = targetRow * 100 + 50;
        this._drawTracerXY(x1, y1, x2, y2, 'telepathrow');
      },
      startDuelTugOfWar({ pA, stanceA, rollA, pB, stanceB, rollB, net, nr, nc }) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) return;
        this.stopDuelFX(false);
        this.clearDuelTracer();

        const reduced = (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion());
        const stoneBase = this.nodeXY(nr, nc);
        const heroA = (pA && pA.hero) ? this.cellXY(pA.hero.row, pA.hero.col) : { x: 200, y: 550 };
        const heroB = (pB && pB.hero) ? this.cellXY(pB.hero.row, pB.hero.col) : { x: 200, y: 50 };
        const totalForce = Math.max(0, (rollA || 0) + (rollB || 0));
        const mag = Math.abs(net || 0);
        const energyNorm = Math.min(1.4, Math.max(0.12, totalForce / 14));
        const netNorm = Math.min(1.3, mag / 12);
        if (typeof SFX !== 'undefined' && typeof SFX.startDuelTugAudio === 'function') {
          SFX.startDuelTugAudio({ rollA, rollB, net, totalForce });
        }

        const g = this.el('g', { id: 'duelClashGroup' });

        // Determine net tug direction (toward target hero when net != 0)
        const targetHeroXY = net > 0 ? heroB : (net < 0 ? heroA : heroB);
        const tdx = targetHeroXY.x - stoneBase.x;
        const tdy = targetHeroXY.y - stoneBase.y;
        const tlen = Math.hypot(tdx, tdy) || 1;
        const tugUx = tdx / tlen;
        const tugUy = tdy / tlen;

        // Build per-hero force beam rigs
        const makeBeamRig = (player, heroXY, stance, roll) => {
          const isP1 = player && player.id === 1;
          const mainCol = isP1 ? '#fbbf24' : '#c084fc';
          const brightCol = isP1 ? '#fef08a' : '#f5d0fe';
          const stanceCol = stance === 'pull' ? '#34d399' : (stance === 'push' ? '#fb7185' : '#64748b');
          const rNorm = Math.min(1.35, Math.max(0, (roll || 0) / 10));
          const active = (roll || 0) > 0 && stance !== 'none';

          const bg = this.el('g');
          if (!active) {
            const faint = this.el('line', {
              x1: heroXY.x, y1: heroXY.y, x2: stoneBase.x, y2: stoneBase.y,
              stroke: 'rgba(148,163,184,0.22)', 'stroke-width': '1.6', 'stroke-dasharray': '4 7'
            });
            bg.appendChild(faint);
            g.appendChild(bg);
            return { active: false };
          }

          const heroHalo = this.el('circle', {
            cx: heroXY.x, cy: heroXY.y, r: 22 + rNorm * 14,
            fill: isP1 ? 'rgba(251,191,36,0.16)' : 'rgba(192,132,252,0.18)',
            stroke: mainCol, 'stroke-width': (2 + rNorm * 1.8).toFixed(1),
            filter: 'url(#fxGlow)'
          });
          const outerBeam = this.el('line', {
            x1: heroXY.x, y1: heroXY.y, x2: stoneBase.x, y2: stoneBase.y,
            stroke: mainCol, 'stroke-width': (6 + rNorm * 12).toFixed(1),
            'stroke-linecap': 'round', opacity: (0.28 + rNorm * 0.28).toFixed(2),
            filter: rNorm > 0.7 ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
          });
          const midBeam = this.el('line', {
            x1: heroXY.x, y1: heroXY.y, x2: stoneBase.x, y2: stoneBase.y,
            stroke: stanceCol, 'stroke-width': (2.6 + rNorm * 4.2).toFixed(1),
            'stroke-linecap': 'round', opacity: '0.88',
            filter: 'url(#fxGlow)'
          });
          const coreBeam = this.el('line', {
            x1: heroXY.x, y1: heroXY.y, x2: stoneBase.x, y2: stoneBase.y,
            stroke: '#ffffff', 'stroke-width': (1.2 + rNorm * 2.0).toFixed(1),
            'stroke-linecap': 'round', opacity: '0.92'
          });
          const crackle = this.el('path', {
            d: '', fill: 'none', stroke: brightCol,
            'stroke-width': (1.4 + rNorm * 1.4).toFixed(1),
            'stroke-linecap': 'round', filter: 'url(#fxGlow)', opacity: '0.9'
          });
          bg.appendChild(heroHalo);
          bg.appendChild(outerBeam);
          bg.appendChild(midBeam);
          bg.appendChild(coreBeam);
          bg.appendChild(crackle);

          // Animated directional force chevrons showing push (Hero->Stone) or pull (Stone->Hero)
          const chevCount = Math.min(5, Math.max(2, 1 + Math.ceil((roll || 0) / 3)));
          const chevrons = [];
          for (let i = 0; i < chevCount; i++) {
            const ch = this.el('path', {
              d: '', fill: 'none', stroke: i % 2 === 0 ? '#ffffff' : stanceCol,
              'stroke-width': (2.2 + rNorm * 1.4).toFixed(1),
              'stroke-linecap': 'round', 'stroke-linejoin': 'round',
              filter: 'url(#fxGlow)'
            });
            bg.appendChild(ch);
            chevrons.push(ch);
          }

          // Miniature on-board force pill along the beam near the Hero
          const bdx = stoneBase.x - heroXY.x;
          const bdy = stoneBase.y - heroXY.y;
          const bx = heroXY.x + bdx * 0.34;
          const by = heroXY.y + bdy * 0.34;
          const pillG = this.el('g');
          const pillW = 42, pillH = 18;
          pillG.appendChild(this.el('rect', {
            x: (bx - pillW / 2).toFixed(1), y: (by - pillH / 2).toFixed(1),
            width: pillW, height: pillH, rx: 9,
            fill: 'rgba(6,10,20,0.92)', stroke: mainCol, 'stroke-width': '1.6',
            filter: 'url(#fxGlow)'
          }));
          const arrowChar = stance === 'push' ? '▲' : '▼';
          const pillTxt = this.el('text', {
            x: bx.toFixed(1), y: (by + 4).toFixed(1),
            'text-anchor': 'middle', 'font-size': '10.5', 'font-weight': '900',
            'font-family': 'ui-monospace, monospace', fill: brightCol
          });
          pillTxt.textContent = `${arrowChar}${roll}`;
          pillG.appendChild(pillTxt);
          bg.appendChild(pillG);

          g.appendChild(bg);
          return {
            active: true, heroXY, stance, roll, rNorm,
            heroHalo, outerBeam, midBeam, coreBeam, crackle, chevrons
          };
        };

        const rigA = makeBeamRig(pA, heroA, stanceA, rollA);
        const rigB = makeBeamRig(pB, heroB, stanceB, rollB);

        // Glowing, spiraling contested stone rig
        const stoneG = this.el('g');
        const outerCorona = this.el('circle', {
          cx: stoneBase.x, cy: stoneBase.y, r: (24 + energyNorm * 28).toFixed(1),
          fill: totalForce >= 10 ? 'rgba(251,191,36,0.28)' : 'rgba(244,63,94,0.26)',
          stroke: totalForce >= 12 ? '#fef08a' : '#fb7185',
          'stroke-width': (2 + energyNorm * 2.2).toFixed(1),
          filter: totalForce >= 7 ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const midAura = this.el('circle', {
          cx: stoneBase.x, cy: stoneBase.y, r: (16 + energyNorm * 13).toFixed(1),
          fill: totalForce >= 8 ? 'rgba(254,240,138,0.34)' : 'rgba(251,113,133,0.32)',
          filter: 'url(#fxGlow)'
        });
        stoneG.appendChild(outerCorona);
        stoneG.appendChild(midAura);

        // Procedural spiraling energy arms around the stone
        const spiralCount = Math.min(5, Math.max(2, 1 + Math.ceil(totalForce / 4)));
        const spiralColors = [];
        for (let i = 0; i < spiralCount; i++) {
          if (rollA > 0 && rollB > 0) {
            spiralColors.push(i % 3 === 0 ? '#fef08a' : (i % 3 === 1 ? '#e879f9' : '#fb7185'));
          } else if (rollA > 0) {
            spiralColors.push(i % 2 === 0 ? '#fde047' : '#fb7185');
          } else if (rollB > 0) {
            spiralColors.push(i % 2 === 0 ? '#d8b4fe' : '#fb7185');
          } else {
            spiralColors.push('#fb7185');
          }
        }
        const spiralPaths = [];
        for (let i = 0; i < spiralCount; i++) {
          const sp = this.el('path', {
            d: '', fill: 'none', stroke: spiralColors[i],
            'stroke-width': (1.8 + energyNorm * 1.9).toFixed(1),
            'stroke-linecap': 'round', opacity: '0.92',
            filter: totalForce >= 8 ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
          });
          stoneG.appendChild(sp);
          spiralPaths.push(sp);
        }

        // Orbiting plasma motes spiraling tightly around stone
        const moteCount = Math.min(10, Math.max(3, Math.round(3 + totalForce * 0.45)));
        const motes = [];
        for (let i = 0; i < moteCount; i++) {
          const m = this.el('circle', {
            cx: stoneBase.x, cy: stoneBase.y, r: (1.8 + (i % 2) * 1.3 + energyNorm * 0.8).toFixed(1),
            fill: i % 3 === 0 ? '#ffffff' : spiralColors[i % spiralColors.length],
            filter: 'url(#fxGlow)'
          });
          stoneG.appendChild(m);
          motes.push(m);
        }

        // Stone incandescent core
        const stoneCore = this.el('circle', {
          cx: stoneBase.x, cy: stoneBase.y, r: (11 + energyNorm * 3.2).toFixed(1),
          fill: totalForce >= 6 ? 'url(#fxStoneCoreHot)' : '#e11d48',
          stroke: totalForce >= 10 ? '#ffffff' : '#fecdd3',
          'stroke-width': (2.5 + energyNorm * 1.1).toFixed(1),
          filter: totalForce >= 7 ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const stoneFlashCore = this.el('circle', {
          cx: stoneBase.x, cy: stoneBase.y, r: (4 + energyNorm * 4.5).toFixed(1),
          fill: '#ffffff', opacity: Math.min(0.95, 0.25 + energyNorm * 0.55).toFixed(2)
        });
        stoneG.appendChild(stoneCore);
        stoneG.appendChild(stoneFlashCore);
        g.appendChild(stoneG);
        svg.appendChild(g);

        const updateBeam = (rig, sx, sy, sec) => {
          if (!rig.active) return;
          const x1 = rig.heroXY.x, y1 = rig.heroXY.y;
          const dx = sx - x1, dy = sy - y1;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len, uy = dy / len;
          const px = -uy, py = ux;

          const pulse = 1 + Math.sin(sec * (10 + rig.rNorm * 8)) * 0.14;
          rig.outerBeam.setAttribute('x2', sx.toFixed(1));
          rig.outerBeam.setAttribute('y2', sy.toFixed(1));
          rig.outerBeam.setAttribute('stroke-width', ((6 + rig.rNorm * 12) * pulse).toFixed(1));
          rig.midBeam.setAttribute('x2', sx.toFixed(1));
          rig.midBeam.setAttribute('y2', sy.toFixed(1));
          rig.coreBeam.setAttribute('x2', sx.toFixed(1));
          rig.coreBeam.setAttribute('y2', sy.toFixed(1));
          rig.heroHalo.setAttribute('r', ((22 + rig.rNorm * 13) * (0.94 + Math.sin(sec * 8) * 0.08)).toFixed(1));

          // Crackle lightning filament
          const segs = 7;
          let cd = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
          const amp = reduced ? 2.5 : (4 + rig.rNorm * 11);
          for (let i = 1; i < segs; i++) {
            const frac = i / segs;
            const env = Math.sin(frac * Math.PI);
            const wave = Math.sin(sec * (24 + rig.rNorm * 14) + i * 2.7) * amp * env;
            const cx = x1 + dx * frac + px * wave;
            const cy = y1 + dy * frac + py * wave;
            cd += ` L ${cx.toFixed(1)} ${cy.toFixed(1)}`;
          }
          cd += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
          rig.crackle.setAttribute('d', cd);

          // Directional force chevrons
          const flowSpeed = reduced ? 0.55 : (1.1 + rig.rNorm * 1.45);
          const dirSign = rig.stance === 'push' ? 1 : -1;
          const chevSize = 6.5 + rig.rNorm * 4.5;
          rig.chevrons.forEach((ch, idx) => {
            let phase = (sec * flowSpeed + idx / rig.chevrons.length) % 1;
            if (dirSign < 0) phase = 1 - phase;
            const f = 0.14 + phase * 0.72;
            const cx = x1 + dx * f;
            const cy = y1 + dy * f;
            const tipX = cx + ux * dirSign * chevSize * 0.85;
            const tipY = cy + uy * dirSign * chevSize * 0.85;
            const wingBackX = cx - ux * dirSign * chevSize * 0.55;
            const wingBackY = cy - uy * dirSign * chevSize * 0.55;
            const w1x = wingBackX + px * chevSize;
            const w1y = wingBackY + py * chevSize;
            const w2x = wingBackX - px * chevSize;
            const w2y = wingBackY - py * chevSize;
            ch.setAttribute('d', `M ${w1x.toFixed(1)} ${w1y.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${w2x.toFixed(1)} ${w2y.toFixed(1)}`);
            const alpha = Math.sin(phase * Math.PI) * 0.95;
            ch.setAttribute('opacity', Math.max(0.08, alpha).toFixed(2));
          });
        };

        this._startRafLoop((elapsedMs) => {
          if (!g.parentNode) return false;
          const sec = elapsedMs / 1000;
          // Escalating physical tug-of-war strain + vibration
          const ramp = Math.min(1, sec / 1.15);
          const jitterAmp = reduced ? 0.4 : (0.9 + energyNorm * 3.8 * (0.5 + 0.5 * ramp));
          const jx = Math.sin(sec * 57) * jitterAmp + Math.cos(sec * 83) * jitterAmp * 0.5;
          const jy = Math.cos(sec * 63) * jitterAmp + Math.sin(sec * 91) * jitterAmp * 0.5;
          const strainDist = net === 0
            ? Math.sin(sec * 9.5) * (3 + energyNorm * 4)
            : (Math.sin(sec * 7.5) * 4.5 * (1 - ramp * 0.45) + ramp * Math.min(15, 4 + netNorm * 11));
          const sx = stoneBase.x + tugUx * strainDist + jx;
          const sy = stoneBase.y + tugUy * strainDist + jy;

          updateBeam(rigA, sx, sy, sec);
          updateBeam(rigB, sx, sy, sec);

          const glowPulse = 1 + Math.sin(sec * (8 + energyNorm * 7)) * 0.14;
          outerCorona.setAttribute('cx', sx.toFixed(1));
          outerCorona.setAttribute('cy', sy.toFixed(1));
          outerCorona.setAttribute('r', ((24 + energyNorm * 28) * glowPulse).toFixed(1));
          midAura.setAttribute('cx', sx.toFixed(1));
          midAura.setAttribute('cy', sy.toFixed(1));
          midAura.setAttribute('r', ((16 + energyNorm * 13) * (0.95 + Math.cos(sec * 12) * 0.12)).toFixed(1));
          stoneCore.setAttribute('cx', sx.toFixed(1));
          stoneCore.setAttribute('cy', sy.toFixed(1));
          stoneCore.setAttribute('r', ((11 + energyNorm * 3.2) * (0.96 + Math.sin(sec * 16) * 0.08)).toFixed(1));
          stoneFlashCore.setAttribute('cx', sx.toFixed(1));
          stoneFlashCore.setAttribute('cy', sy.toFixed(1));

          // Rotating procedural spiral arms
          const spinRate = reduced ? 1.6 : (3.4 + energyNorm * 6.4);
          const rOuter = (28 + energyNorm * 26) * (0.94 + Math.sin(sec * 6) * 0.08);
          spiralPaths.forEach((sp, idx) => {
            const baseAng = sec * spinRate + (idx * Math.PI * 2) / spiralCount;
            sp.setAttribute('d', this._buildSpiralPath(sx, sy, 9.5, rOuter, baseAng, 0.95 + energyNorm * 0.3, 12));
          });

          // Orbiting plasma motes
          motes.forEach((m, idx) => {
            const a = sec * (spinRate * 1.25 + (idx % 3) * 0.7) + (idx * Math.PI * 2) / moteCount;
            const rad = 16 + energyNorm * 16 + Math.sin(sec * 5 + idx) * 7;
            m.setAttribute('cx', (sx + Math.cos(a) * rad).toFixed(1));
            m.setAttribute('cy', (sy + Math.sin(a) * rad * 0.88).toFixed(1));
          });
          return true;
        }, 'duel');
      },
      startChargedStoneHold(stoneXY, targetXY, profile) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) return;
        this.stopDuelFX(false);
        this.clearDuelTracer();
        if (typeof SFX !== 'undefined' && typeof SFX.startChargedStoneAudio === 'function') {
          SFX.startChargedStoneAudio(profile);
        }

        const reduced = (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion());
        const energyNorm = Math.min(1.4, (profile && profile.energyNorm) || 0.7);
        const isRocket = !!(profile && profile.isRocket);
        const spiralCount = Math.min(5, Math.max(2, (profile && profile.spiralCount) || 3));

        const g = this.el('g', { id: 'chargedStoneGroup' });
        const dx = targetXY.x - stoneXY.x;
        const dy = targetXY.y - stoneXY.y;
        const angle = Math.atan2(dy, dx);

        // Aimed kinetic vector lock line
        const aimGlow = this.el('line', {
          x1: stoneXY.x, y1: stoneXY.y, x2: targetXY.x, y2: targetXY.y,
          stroke: isRocket ? 'rgba(251,191,36,0.42)' : 'rgba(244,63,94,0.34)',
          'stroke-width': isRocket ? '14' : '10', 'stroke-linecap': 'round',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const aimLine = this.el('line', {
          x1: stoneXY.x, y1: stoneXY.y, x2: targetXY.x, y2: targetXY.y,
          stroke: isRocket ? '#fde047' : '#fb7185',
          'stroke-width': isRocket ? '4' : '3', 'stroke-dasharray': '12 7',
          'stroke-linecap': 'round'
        });
        const targetReticle = this.el('circle', {
          cx: targetXY.x, cy: targetXY.y, r: 22,
          fill: 'rgba(244,63,94,0.16)', stroke: isRocket ? '#fbbf24' : '#fb7185',
          'stroke-width': '3', 'stroke-dasharray': '8 5', filter: 'url(#fxGlow)'
        });
        const ax = targetXY.x - Math.cos(angle) * 24;
        const ay = targetXY.y - Math.sin(angle) * 24;
        const arrow = this.el('polygon', {
          points: `${ax.toFixed(1)},${ay.toFixed(1)} ${(ax - Math.cos(angle - 0.55) * 16).toFixed(1)},${(ay - Math.sin(angle - 0.55) * 16).toFixed(1)} ${(ax - Math.cos(angle + 0.55) * 16).toFixed(1)},${(ay - Math.sin(angle + 0.55) * 16).toFixed(1)}`,
          fill: isRocket ? '#fde047' : '#fb7185', filter: 'url(#fxGlow)'
        });
        g.appendChild(aimGlow);
        g.appendChild(aimLine);
        g.appendChild(targetReticle);
        g.appendChild(arrow);

        const corona = this.el('circle', {
          cx: stoneXY.x, cy: stoneXY.y, r: (24 + energyNorm * 22).toFixed(1),
          fill: isRocket ? 'rgba(251,191,36,0.3)' : 'rgba(244,63,94,0.26)',
          stroke: isRocket ? '#fef08a' : '#fb7185', 'stroke-width': '2.5',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        g.appendChild(corona);

        const spirals = [];
        for (let i = 0; i < spiralCount; i++) {
          const sp = this.el('path', {
            d: '', fill: 'none',
            stroke: i % 2 === 0 ? (isRocket ? '#fef08a' : '#fda4af') : '#fb7185',
            'stroke-width': (2 + energyNorm * 1.6).toFixed(1),
            'stroke-linecap': 'round', filter: 'url(#fxGlow)'
          });
          g.appendChild(sp);
          spirals.push(sp);
        }

        const core = this.el('circle', {
          cx: stoneXY.x, cy: stoneXY.y, r: (12 + energyNorm * 2.5).toFixed(1),
          fill: isRocket ? 'url(#fxStoneCoreHot)' : '#e11d48',
          stroke: '#ffffff', 'stroke-width': '2.8',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        g.appendChild(core);
        svg.appendChild(g);

        this._startRafLoop((elapsedMs) => {
          if (!g.parentNode) return false;
          const sec = elapsedMs / 1000;
          const jitter = reduced ? 0.3 : (1.2 + energyNorm * 3.0);
          const sx = stoneXY.x + Math.sin(sec * 64) * jitter;
          const sy = stoneXY.y + Math.cos(sec * 71) * jitter;
          aimLine.setAttribute('stroke-dashoffset', (-sec * (isRocket ? 120 : 65)).toFixed(1));
          corona.setAttribute('cx', sx.toFixed(1));
          corona.setAttribute('cy', sy.toFixed(1));
          corona.setAttribute('r', ((24 + energyNorm * 22) * (0.92 + Math.sin(sec * 12) * 0.12)).toFixed(1));
          core.setAttribute('cx', sx.toFixed(1));
          core.setAttribute('cy', sy.toFixed(1));
          const spin = reduced ? 2.0 : (5.5 + energyNorm * 6.5);
          spirals.forEach((sp, idx) => {
            sp.setAttribute('d', this._buildSpiralPath(sx, sy, 9, 26 + energyNorm * 20, sec * spin + (idx * Math.PI * 2) / spiralCount, 1.05, 11));
          });
          return true;
        }, 'duel');
      },
      playDuelStalemateBurst(centerXY, totalForce = 4) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) return;
        if (typeof SFX !== 'undefined' && typeof SFX.playDuelStalemate === 'function') {
          SFX.playDuelStalemate(totalForce);
        }
        const g = this.el('g');
        const scale = Math.min(1.5, 0.7 + (totalForce || 0) / 14);
        const r1 = this.el('circle', {
          cx: centerXY.x, cy: centerXY.y, r: (34 * scale).toFixed(1),
          fill: 'rgba(255,255,255,0.22)', stroke: '#fbbf24', 'stroke-width': '3.5',
          filter: 'url(#fxGlow)', class: 'fx-anim-origin',
          style: 'animation: fxStalematePulse 460ms ease-out forwards;'
        });
        const r2 = this.el('circle', {
          cx: centerXY.x, cy: centerXY.y, r: (46 * scale).toFixed(1),
          fill: 'none', stroke: '#c084fc', 'stroke-width': '3',
          'stroke-dasharray': '10 6', filter: 'url(#fxGlow)', class: 'fx-anim-origin',
          style: 'animation: fxStalematePulse 540ms 50ms ease-out forwards;'
        });
        g.appendChild(r1);
        g.appendChild(r2);
        this.spawn(g, 620);
        this.spawnSparks(centerXY.x, centerXY.y, '#fbbf24', Math.round(6 + scale * 4), 40 * scale, 420);
        this.spawnSparks(centerXY.x, centerXY.y, '#c084fc', Math.round(6 + scale * 4), 40 * scale, 420);
      },
      spawn(node, durationMs = 450) {
        const svg = this.getSvg();
        if (!svg) return;
        svg.appendChild(node);
        MatchTimer.after(durationMs, () => { if (node.parentNode) node.remove(); }, { tag: 'fx' });
      },
      cellXY(r, c) {
        const svg = this.getSvg();
        const board = typeof document !== 'undefined' ? document.getElementById('gridBoard') : null;
        if (svg && board && board.children && board.children[r * 4 + c]) {
          const sr = svg.getBoundingClientRect();
          const cr = board.children[r * 4 + c].getBoundingClientRect();
          if (sr.width > 0 && sr.height > 0 && cr.width > 0) {
            return {
              x: ((cr.left + cr.width / 2 - sr.left) / sr.width) * 400,
              y: ((cr.top + cr.height / 2 - sr.top) / sr.height) * 600
            };
          }
        }
        return { x: (c + 0.5) * 100, y: (r + 0.5) * 100 };
      },
      nodeXY(nr, nc) {
        const svg = this.getSvg();
        const dot = typeof document !== 'undefined' ? document.querySelector(`.node-dot[data-node-key="${nr},${nc}"]`) : null;
        if (svg && dot) {
          const sr = svg.getBoundingClientRect();
          const dr = dot.getBoundingClientRect();
          if (sr.width > 0 && sr.height > 0 && dr.width > 0) {
            return {
              x: ((dr.left + dr.width / 2 - sr.left) / sr.width) * 400,
              y: ((dr.top + dr.height / 2 - sr.top) / sr.height) * 600
            };
          }
        }
        return { x: nc * 100, y: nr * 100 };
      },
      playRedStoneCharge(originXY, targetXY, profile, onCharged) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless || !profile || profile.chargeMs <= 0) {
          if (onCharged) onCharged();
          return;
        }
        const dur = profile.chargeMs;
        const reduced = (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion());
        const isRocket = !!profile.isRocket;
        const isHyper = !!profile.isHyper;
        const eNorm = profile.energyNorm || 0.5;
        const spiralCount = Math.max(2, profile.spiralCount || 3);

        if (typeof SFX !== 'undefined' && typeof SFX.playKineticCharge === 'function') {
          SFX.playKineticCharge(profile);
        }

        const g = this.el('g');
        const dx = targetXY.x - originXY.x;
        const dy = targetXY.y - originXY.y;

        // Flickering ballistic lock-on sightline during rocket/medium charge
        let sight = null;
        if (profile.tier !== 'low') {
          sight = this.el('line', {
            x1: originXY.x, y1: originXY.y, x2: targetXY.x, y2: targetXY.y,
            stroke: isRocket ? '#fde047' : '#fb7185',
            'stroke-width': isHyper ? '3.5' : (isRocket ? '2.6' : '1.8'),
            'stroke-dasharray': '10 7', opacity: '0.72',
            filter: 'url(#fxGlow)'
          });
          g.appendChild(sight);
        }

        // Converging containment rings snapping into the stone
        const ringCount = isHyper ? 3 : (isRocket ? 2 : 1);
        for (let i = 0; i < ringCount; i++) {
          const ring = this.el('circle', {
            cx: originXY.x, cy: originXY.y, r: (36 + i * 16 + eNorm * 14).toFixed(1),
            fill: 'none', stroke: i === 0 ? '#fef08a' : (i === 1 ? '#fb7185' : '#c084fc'),
            'stroke-width': isRocket ? '3.2' : '2.2', 'stroke-dasharray': '12 7',
            filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)',
            class: 'fx-anim-origin',
            style: `animation: fxPlatChargeRing ${Math.max(120, Math.round(dur * 0.9))}ms ${i * 55}ms cubic-bezier(0.35,0,0.2,1) forwards;`
          });
          g.appendChild(ring);
        }

        const corona = this.el('circle', {
          cx: originXY.x, cy: originXY.y, r: '22',
          fill: isRocket ? 'rgba(251,191,36,0.34)' : 'rgba(244,63,94,0.28)',
          stroke: isRocket ? '#fef08a' : '#fb7185', 'stroke-width': '2.6',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        g.appendChild(corona);

        const spirals = [];
        for (let i = 0; i < spiralCount; i++) {
          const sp = this.el('path', {
            d: '', fill: 'none',
            stroke: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? '#fde047' : '#fb7185'),
            'stroke-width': (2 + eNorm * 1.8).toFixed(1),
            'stroke-linecap': 'round',
            filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
          });
          g.appendChild(sp);
          spirals.push(sp);
        }

        const core = this.el('circle', {
          cx: originXY.x, cy: originXY.y, r: '12',
          fill: isRocket ? 'url(#fxStoneCoreHot)' : '#e11d48',
          stroke: '#ffffff', 'stroke-width': '3',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        g.appendChild(core);
        svg.appendChild(g);

        let done = false;
        const finishCharge = () => {
          if (done) return;
          done = true;
          if (g.parentNode) g.remove();
          if (onCharged) onCharged();
        };

        this._startRafLoop((elapsedMs) => {
          const p = Math.min(1, elapsedMs / dur);
          // Anticipation compression snap in the final 16% before ignition
          const compress = p > 0.84 ? (1 - ((p - 0.84) / 0.16) * 0.45) : (1 + p * (isRocket ? 0.48 : 0.25));
          const jitter = reduced ? 0.4 : ((1.5 + eNorm * 4.5) * p * (p > 0.86 ? 0.35 : 1));
          const sx = originXY.x + Math.sin(elapsedMs * 0.085) * jitter;
          const sy = originXY.y + Math.cos(elapsedMs * 0.097) * jitter;

          if (sight) {
            sight.setAttribute('stroke-dashoffset', (-elapsedMs * (isRocket ? 0.28 : 0.14)).toFixed(1));
            sight.setAttribute('opacity', (0.35 + p * 0.6).toFixed(2));
          }

          corona.setAttribute('cx', sx.toFixed(1));
          corona.setAttribute('cy', sy.toFixed(1));
          corona.setAttribute('r', ((22 + eNorm * 26 * p) * compress).toFixed(1));
          core.setAttribute('cx', sx.toFixed(1));
          core.setAttribute('cy', sy.toFixed(1));
          core.setAttribute('r', ((11.5 + eNorm * 3.5 * p) * compress).toFixed(1));

          // Tightening, accelerating energy vortex spirals
          const rOuter = Math.max(12, (46 + eNorm * 22) * (1 - p * 0.72));
          const rInner = Math.max(6, 10 * compress);
          const spinAngle = (elapsedMs / 1000) * (6 + p * (isRocket ? 18 : 10));
          spirals.forEach((sp, idx) => {
            const ang = spinAngle + (idx * Math.PI * 2) / spiralCount;
            sp.setAttribute('d', this._buildSpiralPath(sx, sy, rInner, rOuter, ang, 1.05 + p * 0.45, 11));
            sp.setAttribute('opacity', (0.55 + p * 0.45).toFixed(2));
          });

          if (p >= 1) {
            finishCharge();
            return false;
          }
          return true;
        }, 'flight');

        // Safety fallback timer in case rAF is throttled in background tab
        MatchTimer.after(dur + 80, finishCharge, { tag: 'fx' });
      },
      playRedStoneTravel(startXY, endXY, profileOrDuration, onArrive) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) {
          if (onArrive) onArrive();
          return;
        }
        const dx = endXY.x - startXY.x;
        const dy = endXY.y - startXY.y;
        const dist = Math.hypot(dx, dy) || 1;
        const profile = (typeof profileOrDuration === 'object' && profileOrDuration !== null)
          ? profileOrDuration
          : {
            tier: 'absorb', isRocket: false, isHyper: false, force: 0, payload: 0,
            totalForce: 0, intensity: 0.25, energyNorm: 0.25, chargeMs: 0,
            travelMs: Math.max(120, Number(profileOrDuration) || 520), arcFactor: 0.13, spiralCount: 1
          };

        const dur = Math.max(110, profile.travelMs || 460);
        const isRocket = !!profile.isRocket;
        const isHyper = !!profile.isHyper;
        const isMedium = profile.tier === 'medium';
        const intensity = profile.intensity || 0.3;
        const reduced = (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion());

        const ux = dx / dist;
        const uy = dy / dist;
        const pxNorm = -uy;
        const pyNorm = ux;
        const baseAngle = Math.atan2(dy, dx);
        const cx = (startXY.x + endXY.x) / 2 - dy * (profile.arcFactor || 0);
        const cy = (startXY.y + endXY.y) / 2 + dx * (profile.arcFactor || 0);

        // Explosive Rocket Ignition Burst at origin!
        if (isRocket) {
          const ignG = this.el('g');
          const blastRing = this.el('circle', {
            cx: startXY.x, cy: startXY.y, r: isHyper ? 48 : 36,
            fill: 'rgba(254,240,138,0.28)', stroke: '#fde047',
            'stroke-width': isHyper ? '5' : '3.8',
            filter: 'url(#fxGlowIntense)', class: 'fx-anim-origin',
            style: 'animation: fxRocketFlare 360ms cubic-bezier(0.16,1,0.3,1) forwards;'
          });
          ignG.appendChild(blastRing);
          const launchCore = this.el('circle', {
            cx: startXY.x, cy: startXY.y, r: isHyper ? 24 : 18,
            fill: '#ffffff', opacity: '0.96',
            class: 'fx-anim-origin',
            style: 'animation: fxFlashPop 220ms ease-out forwards;'
          });
          ignG.appendChild(launchCore);
          // Backwards exhaust kick sparks opposite the launch direction
          const kickCount = isHyper ? 12 : 8;
          for (let i = 0; i < kickCount; i++) {
            const spreadAng = baseAngle + Math.PI + (Math.random() - 0.5) * 1.15;
            const kickDist = 28 + Math.random() * (isHyper ? 52 : 34);
            const sp = this.el('line', {
              x1: startXY.x, y1: startXY.y,
              x2: (startXY.x + Math.cos(spreadAng) * 10).toFixed(1),
              y2: (startXY.y + Math.sin(spreadAng) * 10).toFixed(1),
              stroke: i % 2 === 0 ? '#fef08a' : '#fb7185',
              'stroke-width': isHyper ? '3' : '2.3', 'stroke-linecap': 'round',
              filter: 'url(#fxGlow)', class: 'fx-anim-origin',
              style: `--sx:${(Math.cos(spreadAng) * kickDist).toFixed(1)}px; --sy:${(Math.sin(spreadAng) * kickDist).toFixed(1)}px; animation: fxSparkFly 280ms cubic-bezier(0.16,1,0.3,1) forwards;`
            });
            ignG.appendChild(sp);
          }
          this.spawn(ignG, 400);
          if (!reduced && typeof window.tdShakeForDamage === 'function') {
            window.tdShakeForDamage(isHyper ? 4 : 2);
          }
        }

        const g = this.el('g');
        // Primary kinetic wake line
        const wakeOuter = this.el('path', {
          d: `M ${startXY.x.toFixed(1)} ${startXY.y.toFixed(1)}`,
          fill: 'none',
          stroke: isRocket ? '#fb923c' : '#f43f5e',
          'stroke-width': isHyper ? '18' : (isRocket ? '13' : (isMedium ? '8' : '5')),
          'stroke-linecap': 'round', opacity: isRocket ? '0.68' : '0.45',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const wakeCore = this.el('path', {
          d: `M ${startXY.x.toFixed(1)} ${startXY.y.toFixed(1)}`,
          fill: 'none',
          stroke: isRocket ? '#fef9c3' : '#fda4af',
          'stroke-width': isHyper ? '6.5' : (isRocket ? '4.5' : (isMedium ? '3' : '2')),
          'stroke-linecap': 'round', opacity: isRocket ? '0.94' : '0.72'
        });
        g.appendChild(wakeOuter);
        g.appendChild(wakeCore);

        // Counter-phased corkscrew spiraling energy trails behind the stone
        const helixA = (isRocket || isMedium || profile.tier === 'low') ? this.el('path', {
          d: '', fill: 'none', stroke: isRocket ? '#fde047' : '#fda4af',
          'stroke-width': isHyper ? '3.4' : (isRocket ? '2.6' : '1.9'),
          'stroke-linecap': 'round', opacity: isRocket ? '0.95' : '0.72',
          filter: 'url(#fxGlow)'
        }) : null;
        const helixB = (isRocket || isMedium) ? this.el('path', {
          d: '', fill: 'none', stroke: isHyper ? '#ffffff' : '#fb7185',
          'stroke-width': isHyper ? '2.6' : '2.0',
          'stroke-linecap': 'round', opacity: '0.88',
          filter: 'url(#fxGlow)'
        }) : null;
        if (helixA) g.appendChild(helixA);
        if (helixB) g.appendChild(helixB);

        // Moving rocket/stone projectile group aligned along velocity vector
        const projG = this.el('g');
        let exhaustOuter = null, exhaustInner = null, bowCone = null;
        if (isRocket) {
          exhaustOuter = this.el('polygon', {
            points: '0,0 -48,-13 -76,0 -48,13',
            fill: 'url(#fxRocketPlumeGrad)', filter: 'url(#fxGlowIntense)', opacity: '0.95'
          });
          exhaustInner = this.el('polygon', {
            points: '4,0 -28,-6 -46,0 -28,6',
            fill: '#ffffff', opacity: '0.96'
          });
          bowCone = this.el('path', {
            d: 'M -8 -20 Q 19 -12 23 0 Q 19 12 -8 20',
            fill: 'none', stroke: isHyper ? '#ffffff' : '#fef08a',
            'stroke-width': isHyper ? '3.5' : '2.6', 'stroke-linecap': 'round',
            filter: 'url(#fxGlowIntense)', opacity: '0.92'
          });
          projG.appendChild(exhaustOuter);
          projG.appendChild(exhaustInner);
          projG.appendChild(bowCone);
        } else if (isMedium) {
          exhaustOuter = this.el('polygon', {
            points: '0,0 -32,-8 -48,0 -32,8',
            fill: 'url(#fxRocketPlumeGrad)', filter: 'url(#fxGlow)', opacity: '0.82'
          });
          projG.appendChild(exhaustOuter);
        }

        const halo = this.el('circle', {
          cx: 0, cy: 0, r: isHyper ? 27 : (isRocket ? 23 : (isMedium ? 19 : 17)),
          fill: isRocket ? 'rgba(251,191,36,0.34)' : 'rgba(244,63,94,0.28)',
          stroke: isRocket ? '#fef08a' : '#fbbf24', 'stroke-width': isRocket ? '2.8' : '2',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const stone = this.el('ellipse', {
          cx: 0, cy: 0,
          rx: isHyper ? 16 : (isRocket ? 14.5 : (isMedium ? 13 : 11.5)),
          ry: isHyper ? 11.5 : (isRocket ? 10.5 : (isMedium ? 11.5 : 11.5)),
          fill: (isRocket || isMedium) ? 'url(#fxStoneCoreHot)' : '#e11d48',
          stroke: isRocket ? '#ffffff' : '#fecdd3',
          'stroke-width': isRocket ? '3' : '2.6',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        projG.appendChild(halo);
        projG.appendChild(stone);
        g.appendChild(projG);
        svg.appendChild(g);

        const machMarks = isHyper ? [0.2, 0.45, 0.72, 0.9] : (isRocket ? [0.24, 0.56, 0.82] : []);
        const machFired = machMarks.map(() => false);

        const samplePoint = (u) => {
          const om = 1 - u;
          return {
            x: om * om * startXY.x + 2 * om * u * cx + u * u * endXY.x,
            y: om * om * startXY.y + 2 * om * u * cy + u * u * endXY.y
          };
        };

        let arrived = false;
        const finishTravel = () => {
          if (arrived) return;
          arrived = true;
          if (projG.parentNode) projG.remove();
          // Let the plasma wake & corkscrew linger briefly and fade cleanly
          const lingerMs = isRocket ? 240 : 140;
          [wakeOuter, wakeCore, helixA, helixB].forEach((n) => {
            if (!n) return;
            try {
              n.animate([{ opacity: Number(n.getAttribute('opacity') || 0.8) }, { opacity: 0 }], { duration: lingerMs, easing: 'ease-out', fill: 'forwards' });
            } catch (e) {}
          });
          MatchTimer.after(lingerMs + 30, () => { if (g.parentNode) g.remove(); }, { tag: 'fx' });
          if (onArrive) onArrive();
        };

        this._startRafLoop((elapsedMs) => {
          if (arrived) return false;
          const t = Math.min(1, elapsedMs / dur);
          // Force-matched kinetic velocity curve
          const e = isRocket
            ? Math.pow(t, 1.32)
            : (isMedium ? Math.pow(t, 1.12) : (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2));

          const cur = samplePoint(e);
          const prev = samplePoint(Math.max(0, e - 0.03));
          const tanAngle = (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.2)
            ? Math.atan2(cur.y - prev.y, cur.x - prev.x)
            : baseAngle;
          const deg = (tanAngle * 180) / Math.PI;
          const popScale = isRocket ? (1.05 + Math.sin(t * Math.PI) * 0.22) : (1.0 + Math.sin(t * Math.PI) * 0.28);
          projG.setAttribute('transform', `translate(${cur.x.toFixed(1)} ${cur.y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${popScale.toFixed(2)})`);

          // Dynamic rocket flame flicker
          if (exhaustOuter && isRocket) {
            const flick = 0.85 + Math.sin(elapsedMs * 0.09) * 0.22 + intensity * 0.28;
            const lenOut = (58 + intensity * 38) * flick;
            const halfW = (11 + intensity * 5) * (0.9 + Math.cos(elapsedMs * 0.11) * 0.12);
            exhaustOuter.setAttribute('points', `0,0 ${(-lenOut * 0.55).toFixed(1)},${(-halfW).toFixed(1)} ${(-lenOut).toFixed(1)},0 ${(-lenOut * 0.55).toFixed(1)},${halfW.toFixed(1)}`);
            if (exhaustInner) {
              const lenIn = lenOut * 0.62;
              exhaustInner.setAttribute('points', `4,0 ${(-lenIn * 0.55).toFixed(1)},${(-halfW * 0.45).toFixed(1)} ${(-lenIn).toFixed(1)},0 ${(-lenIn * 0.55).toFixed(1)},${(halfW * 0.45).toFixed(1)}`);
            }
          }

          // Update wake & corkscrew spiraling trails up to current progress e
          const trailSegs = isRocket ? 14 : 10;
          const tailStart = isRocket ? Math.max(0, e - 0.85) : 0;
          let wd = '';
          let hdA = '';
          let hdB = '';
          const spiralAmp = isHyper ? 15 : (isRocket ? 11.5 : (isMedium ? 7.5 : 5));
          const spiralCycles = isRocket ? 3.4 : 2.2;
          const phaseShift = elapsedMs * (isRocket ? 0.028 : 0.015);
          for (let i = 0; i <= trailSegs; i++) {
            const frac = i / trailSegs;
            const u = tailStart + (e - tailStart) * frac;
            const pt = samplePoint(u);
            wd += (i === 0 ? 'M ' : ' L ') + `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
            if (helixA) {
              const taper = Math.sin(frac * Math.PI) * (0.45 + 0.55 * frac);
              const off = Math.sin(u * Math.PI * 2 * spiralCycles - phaseShift) * spiralAmp * taper;
              const hx = pt.x + pxNorm * off;
              const hy = pt.y + pyNorm * off;
              hdA += (i === 0 ? 'M ' : ' L ') + `${hx.toFixed(1)} ${hy.toFixed(1)}`;
              if (helixB) {
                const hx2 = pt.x - pxNorm * off;
                const hy2 = pt.y - pyNorm * off;
                hdB += (i === 0 ? 'M ' : ' L ') + `${hx2.toFixed(1)} ${hy2.toFixed(1)}`;
              }
            }
          }
          wakeOuter.setAttribute('d', wd);
          wakeCore.setAttribute('d', wd);
          if (helixA) helixA.setAttribute('d', hdA);
          if (helixB) helixB.setAttribute('d', hdB);

          // Spawn Mach shock cones along ballistic path
          for (let m = 0; m < machMarks.length; m++) {
            if (!machFired[m] && e >= machMarks[m]) {
              machFired[m] = true;
              if (typeof SFX !== 'undefined' && typeof SFX.playMachCrack === 'function') {
                SFX.playMachCrack(m, isHyper);
              }
              const mg = this.el('g', { transform: `translate(${cur.x.toFixed(1)} ${cur.y.toFixed(1)}) rotate(${deg.toFixed(1)})` });
              const ring = this.el('ellipse', {
                cx: 0, cy: 0, rx: 6, ry: isHyper ? 26 : 20,
                fill: 'none', stroke: m % 2 === 0 ? '#ffffff' : '#fde047',
                'stroke-width': isHyper ? '3.4' : '2.6',
                filter: 'url(#fxGlow)', class: 'fx-anim-origin',
                style: 'animation: fxMachRing 310ms ease-out forwards;'
              });
              mg.appendChild(ring);
              this.spawn(mg, 350);
            }
          }

          if (t >= 1) {
            finishTravel();
            return false;
          }
          return true;
        }, 'flight');

        MatchTimer.after(dur + 90, finishTravel, { tag: 'fx' });
      },
      playRedStoneCatchSwirl(centerXY, ownerId, onDone, profile = null) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) {
          if (onDone) onDone();
          return;
        }
        const isHighEnergy = !!(profile && (profile.isRocket || profile.tier === 'medium'));
        const isRocket = !!(profile && profile.isRocket);
        const dur = isRocket ? 560 : 620;
        const g = this.el('g');
        const catchColor = ownerId === 1 ? '#22d3ee' : '#34d399';

        // Kinetic braking shock ring on high-speed rocket catches
        if (isHighEnergy) {
          const brakeRing = this.el('circle', {
            cx: centerXY.x, cy: centerXY.y, r: isRocket ? 54 : 42,
            fill: 'rgba(34, 211, 238, 0.22)', stroke: '#ffffff',
            'stroke-width': isRocket ? '4' : '3', filter: 'url(#fxGlowIntense)',
            class: 'fx-anim-origin',
            style: 'animation: fxRingExpand 340ms ease-out forwards;'
          });
          g.appendChild(brakeRing);
          this.spawnSparks(centerXY.x, centerXY.y, catchColor, isRocket ? 14 : 8, isRocket ? 58 : 38, 420);
          if (isRocket && typeof window.tdShakeForDamage === 'function') window.tdShakeForDamage(3);
        }

        const aura = this.el('circle', {
          cx: centerXY.x, cy: centerXY.y, r: isRocket ? 48 : 42,
          fill: 'rgba(16, 185, 129, 0.16)', stroke: catchColor,
          'stroke-width': isRocket ? '4' : '3', 'stroke-dasharray': '12 8',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)',
          class: 'fx-anim-origin'
        });
        aura.animate([
          { transform: 'scale(1.25) rotate(0deg)', opacity: 0.95 },
          { transform: 'scale(0.68) rotate(280deg)', opacity: 0.98 },
          { transform: 'scale(0.15) rotate(420deg)', opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
        g.appendChild(aura);

        const stone = this.el('circle', {
          cx: 0, cy: 0, r: 11, fill: isRocket ? 'url(#fxStoneCoreHot)' : '#e11d48',
          stroke: '#fecdd3', 'stroke-width': '2.8',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)'
        });
        const frames = [];
        const steps = 24;
        const turns = isRocket ? 2.4 : 1.7;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          // Decelerating kinetic brake curve on rocket catches
          const brakeT = isRocket ? (1 - Math.pow(1 - t, 2.2)) : t;
          const ang = brakeT * Math.PI * 2 * turns;
          const rad = (isRocket ? 52 : 46) * (1 - t * 0.88);
          const px = centerXY.x + Math.cos(ang) * rad;
          const py = centerXY.y + Math.sin(ang) * rad;
          const sc = (isRocket ? 1.22 : 1.1) - t * 0.7;
          frames.push({ transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${sc.toFixed(2)})`, opacity: t > 0.88 ? 0 : 1 });
        }
        stone.animate(frames, { duration: dur, easing: 'ease-out', fill: 'forwards' });
        g.appendChild(stone);
        this.spawn(g, dur + 40);
        MatchTimer.after(dur, () => { if (onDone) onDone(); }, { tag: 'fx' });
      },
      playRedStoneShatter(centerXY, onDone, profile = null, flightAngle = null) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) {
          if (onDone) onDone();
          return;
        }
        const isRocket = !!(profile && profile.isRocket);
        const isHyper = !!(profile && profile.isHyper);
        const intensity = (profile && profile.intensity) || 0.45;
        const dur = isHyper ? 640 : (isRocket ? 580 : 500);
        const g = this.el('g');

        const flash = this.el('circle', {
          cx: centerXY.x, cy: centerXY.y, r: isHyper ? 52 : (isRocket ? 44 : 34),
          fill: isRocket ? '#fef08a' : '#fda4af', opacity: '0.96',
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)',
          class: 'fx-anim-origin',
          style: `animation: fxFlashPop ${isRocket ? 340 : 290}ms ease-out forwards;`
        });
        const shock = this.el('circle', {
          cx: centerXY.x, cy: centerXY.y, r: isHyper ? 84 : (isRocket ? 68 : 54),
          fill: isRocket ? 'rgba(251, 146, 60, 0.28)' : 'rgba(225, 29, 72, 0.24)',
          stroke: isRocket ? '#fbbf24' : '#f43f5e',
          'stroke-width': isHyper ? '6' : (isRocket ? '5' : '4.2'),
          filter: isRocket ? 'url(#fxGlowIntense)' : 'url(#fxGlow)',
          class: 'fx-anim-origin',
          style: `animation: fxRingExpand ${isRocket ? 480 : 410}ms ease-out forwards;`
        });
        g.appendChild(shock);
        if (isRocket) {
          const outerShock = this.el('circle', {
            cx: centerXY.x, cy: centerXY.y, r: isHyper ? 116 : 94,
            fill: 'none', stroke: isHyper ? '#ffffff' : '#fb7185',
            'stroke-width': isHyper ? '4' : '3', 'stroke-dasharray': '14 8',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: 'animation: fxRingExpand 560ms 55ms ease-out forwards;'
          });
          g.appendChild(outerShock);
        }
        g.appendChild(flash);

        const shardCount = isHyper ? 26 : (isRocket ? 21 : 14);
        const hasDir = typeof flightAngle === 'number' && !Number.isNaN(flightAngle);
        for (let i = 0; i < shardCount; i++) {
          // Half the shards burst radially, half spray violently forward along kinetic impact vector
          const isCone = hasDir && isRocket && i >= Math.floor(shardCount * 0.45);
          const ang = isCone
            ? (flightAngle + (Math.random() - 0.5) * 1.15)
            : ((Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.28);
          const dist = (isCone ? 72 : 52) + Math.random() * (isHyper ? 78 : (isRocket ? 60 : 42));
          const tx = Math.cos(ang) * dist;
          const ty = Math.sin(ang) * dist;
          const sz = (isRocket ? 8 : 6.5) + Math.random() * (isHyper ? 7 : 5.5);
          const rot = (Math.random() - 0.5) * (isRocket ? 520 : 320);
          const shard = this.el('polygon', {
            points: `${-sz},0 0,${-sz * 0.65} ${sz},${sz * 0.35}`,
            fill: i % 4 === 0 ? '#fef08a' : (i % 3 === 0 ? '#fecdd3' : (i % 2 === 0 ? '#f43f5e' : '#be123c')),
            stroke: '#ffe4e6', 'stroke-width': '1',
            filter: 'url(#fxGlow)'
          });
          shard.animate([
            { transform: `translate(${centerXY.x}px, ${centerXY.y}px) rotate(0deg) scale(1.18)`, opacity: 1 },
            { transform: `translate(${(centerXY.x + tx).toFixed(1)}px, ${(centerXY.y + ty).toFixed(1)}px) rotate(${rot.toFixed(0)}deg) scale(0.32)`, opacity: 0 }
          ], { duration: dur, easing: 'cubic-bezier(0.14, 1, 0.28, 1)', fill: 'forwards' });
          g.appendChild(shard);
        }

        if (isRocket) {
          this.spawnSparks(centerXY.x, centerXY.y, '#fbbf24', isHyper ? 18 : 12, isHyper ? 84 : 64, 480);
          this.flashBoard(isHyper ? 'rgba(251,191,36,0.44)' : 'rgba(244,63,94,0.34)');
          if (typeof window.tdShakeForDamage === 'function') {
            window.tdShakeForDamage(isHyper ? 10 : Math.max(5, Math.round(intensity * 7)));
          }
          if (isHyper && typeof window.tdTriggerHitstop === 'function') {
            window.tdTriggerHitstop(65, true);
          }
        } else if (typeof window.tdShakeForDamage === 'function' && intensity >= 0.3) {
          window.tdShakeForDamage(Math.max(2, Math.round(intensity * 5)));
        }

        this.spawn(g, dur + 40);
        MatchTimer.after(dur, () => { if (onDone) onDone(); }, { tag: 'fx' });
      },
      playRedStoneOrbitLaunch(heroXY, ownerId, onLaunched) {
        const svg = this.getSvg();
        if (!svg || EngineBridge.headless) {
          if (onLaunched) onLaunched();
          return;
        }
        const dur = 340;
        const g = this.el('g');
        const accent = ownerId === 1 ? '#22d3ee' : '#c084fc';

        // Orbit track ring briefly flaring around the Hero
        const ring = this.el('circle', {
          cx: heroXY.x, cy: heroXY.y, r: 42,
          fill: 'none', stroke: accent, 'stroke-width': '2.5',
          'stroke-dasharray': '8 6', opacity: '0.85',
          filter: 'url(#fxGlow)', class: 'fx-anim-origin'
        });
        ring.animate([
          { transform: 'scale(0.82) rotate(0deg)', opacity: 0.9 },
          { transform: 'scale(1.18) rotate(140deg)', opacity: 0.95 },
          { transform: 'scale(1.45) rotate(220deg)', opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
        g.appendChild(ring);

        // Glowing Red Stone peeling off the Hero's Orbit ring to the launch center
        const stone = this.el('circle', {
          cx: 0, cy: 0, r: 11, fill: '#e11d48',
          stroke: '#fde68a', 'stroke-width': '3', filter: 'url(#fxGlow)'
        });
        const frames = [];
        const steps = 16;
        const startAngle = ownerId === 1 ? -Math.PI / 2 : Math.PI / 2;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const ang = startAngle + t * Math.PI * 2.15;
          const rad = 42 * (1 - t * 0.95);
          const px = heroXY.x + Math.cos(ang) * rad;
          const py = heroXY.y + Math.sin(ang) * rad;
          const sc = 0.85 + Math.sin(t * Math.PI) * 0.55;
          frames.push({ transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${sc.toFixed(2)})`, opacity: 1 });
        }
        stone.animate(frames, { duration: dur, easing: 'ease-in', fill: 'forwards' });
        g.appendChild(stone);

        // Release flash at end of spin
        MatchTimer.after(Math.max(0, dur - 60), () => {
          if (!this.getSvg()) return;
          const pop = this.el('circle', {
            cx: heroXY.x, cy: heroXY.y, r: 22,
            fill: 'rgba(251, 191, 36, 0.35)', stroke: '#fecdd3', 'stroke-width': '3',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: 'animation: fxRingExpand 220ms ease-out forwards;'
          });
          this.spawn(pop, 250);
        }, { tag: 'fx' });

        this.spawn(g, dur + 40);
        MatchTimer.after(dur, () => { if (onLaunched) onLaunched(); }, { tag: 'fx' });
      },
      playRedStoneSequence(startXY, endXY, outcome, ownerId, onDone, onImpact = null, opts = {}) {
        if (!this.getSvg() || EngineBridge.headless) {
          if (onImpact) onImpact();
          if (onDone) onDone();
          return;
        }
        this.stopDuelFX(false);
        UIState.fxPaused = true;

        const distPx = Math.hypot(endXY.x - startXY.x, endXY.y - startXY.y);
        const flightAngle = Math.atan2(endXY.y - startXY.y, endXY.x - startXY.x);
        const profile = this.computeKineticProfile({ ...(opts || {}), distPx });

        const finishSeq = (breatheMs) => {
          MatchTimer.after(breatheMs, () => {
            if (Date.now() >= (this.holdUntil || 0)) UIState.fxPaused = false;
            if (onDone) onDone();
          }, { tag: 'fx' });
        };

        const launchTravel = () => {
          if (typeof SFX !== 'undefined' && typeof SFX.playKineticFlight === 'function') {
            SFX.playKineticFlight(profile);
          } else {
            SFX.play('telepathrow_launch');
          }
          this.playRedStoneTravel(startXY, endXY, profile, () => {
            if (outcome === 'hit') {
              if (typeof SFX !== 'undefined' && typeof SFX.playKineticImpact === 'function') {
                SFX.playKineticImpact(profile);
              } else {
                SFX.play('telepathrow_impact');
              }
            }
            if (onImpact) onImpact();
            if (outcome === 'catch') {
              if (typeof SFX !== 'undefined' && typeof SFX.playKineticCatch === 'function') {
                SFX.playKineticCatch(profile);
              } else {
                SFX.play('red_absorb');
              }
              this.playRedStoneCatchSwirl(endXY, ownerId, () => finishSeq(240), profile);
            } else if (outcome === 'hit') {
              this.playRedStoneShatter(endXY, () => finishSeq(profile.isRocket ? 380 : 310), profile, flightAngle);
            } else if (outcome === 'block') {
              const tr = Math.max(0, Math.min(5, Math.floor(endXY.y / 100)));
              const tc = Math.max(0, Math.min(3, Math.floor(endXY.x / 100)));
              this.playShieldBlock(tr, tc, ownerId, profile.isRocket);
              finishSeq(420);
            } else {
              if (profile.isRocket) {
                this.spawnSparks(endXY.x, endXY.y, '#fbbf24', 10, 44, 340);
              }
              finishSeq(220);
            }
          });
        };

        const runChargeThenLaunch = () => {
          if (profile.chargeMs > 0) {
            this.playRedStoneCharge(startXY, endXY, profile, launchTravel);
          } else {
            launchTravel();
          }
        };

        if (opts && opts.fromOrbit) {
          this.playRedStoneOrbitLaunch(startXY, ownerId, runChargeThenLaunch);
        } else {
          runChargeThenLaunch();
        }
      },
      playRedStoneSpawn(nr = 3, nc = 2) {
        if (!this.getSvg() || EngineBridge.headless) return;
        SFX.play('red_spawn');
        const { x, y } = this.nodeXY(nr, nc);
        const g = this.el('g');
        const outer = this.el('circle', {
          cx: x, cy: y, r: 44, fill: 'none', stroke: '#fb7185', 'stroke-width': '3.5',
          class: 'fx-anim-origin', filter: 'url(#fxGlow)',
          style: 'animation: fxPlatChargeRing 680ms cubic-bezier(0.16,1,0.3,1) forwards;'
        });
        g.appendChild(outer);
        const flare = this.el('circle', {
          cx: x, cy: y, r: 22, fill: '#f43f5e', opacity: '0.88',
          class: 'fx-anim-origin', filter: 'url(#fxGlow)',
          style: 'animation: fxPlatDestroyBlast 700ms ease-out forwards;'
        });
        g.appendChild(flare);
        this.spawnSparks(x, y, '#fda4af', 10, 48, 620);
        this.flashBoard('rgba(244,63,94,0.22)');
        this.spawn(g, 760);
        this.holdForFX(780);
      },
      playRedStoneAbsorb(player, nr = null, nc = null) {
        if (!this.getSvg() || EngineBridge.headless || !player || !player.hero) return;
        SFX.play('red_absorb');
        const hXY = this.cellXY(player.hero.row, player.hero.col);
        const g = this.el('g');
        if (nr !== null && nc !== null) {
          const nXY = this.nodeXY(nr, nc);
          const arc = this.el('line', {
            x1: nXY.x, y1: nXY.y, x2: hXY.x, y2: hXY.y,
            stroke: '#fb7185', 'stroke-width': '3.5', 'stroke-linecap': 'round',
            filter: 'url(#fxGlow)'
          });
          arc.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 540, fill: 'forwards' });
          g.appendChild(arc);
        }
        const halo = this.el('circle', {
          cx: hXY.x, cy: hXY.y, r: 38, fill: 'none', stroke: '#f43f5e', 'stroke-width': '3.5',
          class: 'fx-anim-origin', filter: 'url(#fxGlow)',
          style: 'animation: fxPlatChargeRing 680ms ease-out forwards;'
        });
        g.appendChild(halo);
        this.spawnSparks(hXY.x, hXY.y, '#fbbf24', 10, 44, 580);
        this.spawn(g, 720);
        this.holdForFX(760);
      },
      playHeroMount(r, c, ownerId, isMount = true) {
        if (!this.getSvg() || EngineBridge.headless) return;
        SFX.play(isMount ? 'mount' : 'dismount');
        const { x, y } = this.cellXY(r, c);
        const col = ownerId === 1 ? '#fbbf24' : '#c084fc';
        const g = this.el('g');
        const ring = this.el('circle', {
          cx: x, cy: y, r: isMount ? 34 : 26, fill: 'none', stroke: col, 'stroke-width': '3',
          class: 'fx-anim-origin', filter: 'url(#fxGlow)',
          style: isMount
            ? 'animation: fxPlatChargeRing 460ms ease-out forwards;'
            : 'animation: fxPlatDestroyBlast 440ms ease-out forwards;'
        });
        g.appendChild(ring);
        this.spawnSparks(x, y, col, 8, 36, 420);
        this.spawn(g, 480);
        this.holdForFX(480);
      },
      playAscensionBurst(winnerPid) {
        if (!this.getSvg() || EngineBridge.headless) return;
        SFX.play('ascension_burst');
        const wp = (typeof G !== 'undefined' && G && G.players && G.players[winnerPid]) ? G.players[winnerPid] : null;
        const center = (wp && wp.hero) ? this.cellXY(wp.hero.row, wp.hero.col) : { x: 200, y: 300 };
        const g = this.el('g');
        for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
          const ring = this.el('circle', {
            cx: center.x, cy: center.y, r: 58 + ringIdx * 42, fill: 'none',
            stroke: ringIdx % 2 === 0 ? '#fb7185' : '#fbbf24', 'stroke-width': String(5 - ringIdx),
            class: 'fx-anim-origin', filter: 'url(#fxGlow)',
            style: `animation: fxPlatDestroyBlast ${860 + ringIdx * 180}ms ease-out ${ringIdx * 110}ms forwards;`
          });
          g.appendChild(ring);
        }
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8;
          const ray = this.el('line', {
            x1: center.x, y1: center.y,
            x2: center.x + Math.cos(ang) * 180, y2: center.y + Math.sin(ang) * 180,
            stroke: i % 2 === 0 ? '#f43f5e' : '#fcd34d', 'stroke-width': '3.5', 'stroke-linecap': 'round',
            filter: 'url(#fxGlow)'
          });
          ray.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out', fill: 'forwards' });
          g.appendChild(ray);
        }
        this.spawnSparks(center.x, center.y, '#fcd34d', 18, 120, 980);
        this.spawnSparks(center.x, center.y, '#fb7185', 16, 95, 920);
        this.flashBoard('rgba(251,113,133,0.42)');
        this.spawn(g, 1300);
        this.holdForFX(1250);
      },
      platXY(pl) {
        if (!pl) return { x: 200, y: 300 };
        // Always originate from the unit's primary/front cell (pl.row, pl.col)
        return this.cellXY(pl.row, pl.col);
      },
      teamColor(ownerId) {
        return ownerId === 1 ? '#22d3ee' : '#f43f5e';
      },
      playHitImpact(tr, tc, ownerId, isDestroyed = false) {
        if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onCombatHit)) {
          for (const fn of TDHooks.onCombatHit) { try { fn(tr, tc, ownerId, isDestroyed); } catch (e) {} }
        }
        if (isDestroyed && this.getSvg()) {
          const { x: dx, y: dy } = this.cellXY(tr, tc);
          this.spawnSparks(dx, dy, '#fb923c', 12, 58, 460);
          this.flashBoard('rgba(244,63,94,0.34)');
        }
        if (!this.getSvg() || tr === undefined || tc === undefined) return;
        const { x, y } = this.cellXY(tr, tc);
        const color = isDestroyed ? '#fb923c' : '#ffffff';
        const g = this.el('g');
        const flash = this.el('circle', {
          cx: x, cy: y, r: isDestroyed ? 38 : 26,
          fill: color, opacity: '0.85',
          class: 'fx-anim-origin',
          style: 'animation: fxFlashPop 240ms ease-out forwards;'
        });
        g.appendChild(flash);
        const count = isDestroyed ? 8 : 5;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() * 0.35);
          const dist = (isDestroyed ? 54 : 34) + Math.random() * 14;
          const x2 = x + Math.cos(ang) * dist;
          const y2 = y + Math.sin(ang) * dist;
          const spark = this.el('line', {
            x1: x, y1: y, x2: x2, y2: y2,
            stroke: isDestroyed ? (i % 2 === 0 ? '#fbbf24' : '#f43f5e') : this.teamColor(ownerId),
            'stroke-width': isDestroyed ? '4' : '2.8',
            'stroke-linecap': 'round',
            class: 'fx-anim-origin',
            filter: 'url(#fxGlow)'
          });
          spark.animate([
            { transform: 'scale(0.3)', opacity: 1 },
            { transform: 'scale(1)', opacity: 0 }
          ], { duration: isDestroyed ? 380 : 220, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'forwards' });
          g.appendChild(spark);
        }
        this.spawn(g, 420);
      },
      playShieldBlock(tr, tc, ownerId, isOverdrive = false) {
        if (!this.getSvg() || tr === undefined || tc === undefined) return;
        const { x, y } = this.cellXY(tr, tc);
        const color = isOverdrive ? '#fbbf24' : '#38bdf8';
        const g = this.el('g');
        const pts = [];
        const rad = isOverdrive ? 44 : 36;
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          pts.push(`${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`);
        }
        const hex = this.el('polygon', {
          points: pts.join(' '),
          fill: isOverdrive ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.20)',
          stroke: color,
          'stroke-width': isOverdrive ? '4.5' : '3.2',
          filter: 'url(#fxGlow)',
          class: 'fx-anim-origin',
          style: 'animation: fxShieldRipple 360ms ease-out forwards;'
        });
        g.appendChild(hex);
        if (isOverdrive) {
          const ring = this.el('circle', {
            cx: x, cy: y, r: 52, fill: 'rgba(253,230,138,0.12)', stroke: '#fde68a', 'stroke-width': '3',
            'stroke-dasharray': '10 6', filter: 'url(#fxGlow)',
            class: 'fx-anim-origin',
            style: 'animation: fxHexShield 420ms ease-out forwards;'
          });
          g.appendChild(ring);
        }
        if (typeof SFX !== 'undefined' && SFX.playShieldBlockSfx) SFX.playShieldBlockSfx(!!isOverdrive);
        this.spawn(g, 440);
      },
      flashBoard(color = 'rgba(192,132,252,0.42)') {
        if (typeof tdPrefersReducedMotion === 'function' && tdPrefersReducedMotion()) return;
        const wrap = document.querySelector('.board-wrap') || document.getElementById('gridBoard')?.parentElement || document.getElementById('boardWrap');
        if (!wrap) return;
        const fl = document.createElement('div');
        fl.className = 'aaa-board-flash';
        fl.style.background = `radial-gradient(circle at center, ${color}, transparent 76%)`;
        wrap.appendChild(fl);
        MatchTimer.after(380, () => { if (fl.parentNode) fl.remove(); }, { tag: 'fx' });
      },
      spawnSparks(x, y, color, count = 8, spread = 44, dur = 360) {
        if (!this.getSvg()) return;
        const g = this.el('g');
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
          const dist = spread * (0.55 + Math.random() * 0.65);
          const sx = Math.cos(ang) * dist;
          const sy = Math.sin(ang) * dist;
          const sp = this.el('line', {
            x1: x, y1: y, x2: x + Math.cos(ang) * 9, y2: y + Math.sin(ang) * 9,
            stroke: i % 3 === 0 ? '#ffffff' : color,
            'stroke-width': i % 2 === 0 ? '2.6' : '1.8',
            'stroke-linecap': 'round',
            class: 'fx-anim-origin',
            filter: 'url(#fxGlow)',
            style: `--sx:${sx.toFixed(1)}px; --sy:${sy.toFixed(1)}px; animation: fxSparkFly ${dur}ms cubic-bezier(0.16,1,0.3,1) forwards;`
          });
          g.appendChild(sp);
        }
        this.spawn(g, dur + 40);
      },
      // === AAA OBLITERATION BEAM: 380ms Charge-Up -> Massive Cataclysmic Pulse Release ===
      playObliterationBeam(x1, y1, x2, y2) {
        if (!this.getSvg()) return;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const px = -uy, py = ux;

        // STAGE 1 (0..380ms): Reactor Charge-Up, Converging Containment Rings & Target Lock Sight
        const chargeG = this.el('g');
        const sight = this.el('line', {
          x1, y1, x2, y2,
          stroke: '#f472b6', 'stroke-width': '1.6', 'stroke-dasharray': '7 6', opacity: '0.75',
          style: 'animation: fxBeamFade 380ms ease-in forwards;'
        });
        chargeG.appendChild(sight);

        // Two counter-rotating converging containment rings pulling into muzzle
        [0, 120].forEach((delay, idx) => {
          const ring = this.el('circle', {
            cx: x1, cy: y1, r: idx === 0 ? 34 : 26,
            fill: 'none', stroke: idx === 0 ? '#c084fc' : '#f43f5e',
            'stroke-width': '3', 'stroke-dasharray': '14 8',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: `animation: fxOblitRingPull 360ms ${delay}ms cubic-bezier(0.4,0,0.2,1) forwards;`
          });
          chargeG.appendChild(ring);
        });

        // Glowing singularity charge core at muzzle
        const orb = this.el('circle', {
          cx: x1, cy: y1, r: 18,
          fill: '#ffffff', stroke: '#c084fc', 'stroke-width': '5',
          filter: 'url(#fxGlow)', class: 'fx-anim-origin',
          style: 'animation: fxOblitChargeOrb 410ms cubic-bezier(0.3,0,0.2,1) forwards;'
        });
        chargeG.appendChild(orb);

        // Target lock-on reticle at enemy Hero
        const lock = this.el('circle', {
          cx: x2, cy: y2, r: 28,
          fill: 'none', stroke: '#fb7185', 'stroke-width': '2.5', 'stroke-dasharray': '10 6',
          class: 'fx-anim-origin',
          style: 'animation: fxOblitRingPull 370ms ease-in forwards;'
        });
        chargeG.appendChild(lock);
        this.spawn(chargeG, 430);

        // STAGE 2 (385ms): MASSIVE OBLITERATION PULSE RELEASE!
        setTimeout(() => {
          if (!this.getSvg()) return;
          this.flashBoard('rgba(192,132,252,0.52)');
          if (typeof window.tdShakeForDamage === 'function') window.tdShakeForDamage(9);
          const blastG = this.el('g');
          const dur = 640;

          // 3-layer colossal energy beam (outer shock aura + magenta plasma + blinding white core)
          const aura = this.el('line', {
            x1, y1, x2, y2, stroke: '#9333ea', 'stroke-width': '38', 'stroke-linecap': 'round',
            filter: 'url(#fxGlow)', opacity: '0.68',
            style: `animation: fxBeamFade ${dur}ms ease-out forwards;`
          });
          const body = this.el('line', {
            x1, y1, x2, y2, stroke: '#e879f9', 'stroke-width': '20', 'stroke-linecap': 'round',
            filter: 'url(#fxGlow)', opacity: '0.96',
            style: `animation: fxBeamFade ${dur - 60}ms ease-out forwards;`
          });
          const core = this.el('line', {
            x1, y1, x2, y2, stroke: '#ffffff', 'stroke-width': '8.5', 'stroke-linecap': 'round',
            opacity: '1',
            style: `animation: fxBeamFade ${dur - 120}ms ease-out forwards;`
          });
          blastG.appendChild(aura);
          blastG.appendChild(body);
          blastG.appendChild(core);

          // Jagged high-voltage plasma lightning wrapping down the beam
          const segs = 7;
          let zig = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
          for (let i = 1; i < segs; i++) {
            const frac = i / segs;
            const off = (i % 2 === 0 ? 1 : -1) * (12 + Math.random() * 10);
            const zx = x1 + dx * frac + px * off;
            const zy = y1 + dy * frac + py * off;
            zig += ` L ${zx.toFixed(1)} ${zy.toFixed(1)}`;
          }
          zig += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          const arc = this.el('path', {
            d: zig, fill: 'none', stroke: '#fdf4ff', 'stroke-width': '3',
            filter: 'url(#fxGlow)', opacity: '0.95',
            style: `animation: fxBeamFade ${dur - 160}ms ease-out forwards;`
          });
          blastG.appendChild(arc);

          // Traveling pulse shock-rings racing along the beam
          [0.25, 0.55, 0.85].forEach((frac, idx) => {
            const rx = x1 + dx * frac, ry = y1 + dy * frac;
            const pr = this.el('circle', {
              cx: rx, cy: ry, r: 22 + idx * 6,
              fill: 'none', stroke: '#f0abfc', 'stroke-width': '3',
              filter: 'url(#fxGlow)', class: 'fx-anim-origin',
              style: `animation: fxShockPulse 420ms ${idx * 45}ms ease-out forwards;`
            });
            blastG.appendChild(pr);
          });

          // Massive twin impact shockwaves at enemy Hero
          [38, 62].forEach((rad, idx) => {
            const hr = this.el('circle', {
              cx: x2, cy: y2, r: rad,
              fill: idx === 0 ? 'rgba(232,121,249,0.22)' : 'none',
              stroke: idx === 0 ? '#ffffff' : '#c084fc',
              'stroke-width': idx === 0 ? '4.5' : '3',
              filter: 'url(#fxGlow)', class: 'fx-anim-origin',
              style: `animation: fxShockPulse ${480 + idx * 120}ms ease-out forwards;`
            });
            blastG.appendChild(hr);
          });

          this.spawn(blastG, dur + 80);
          this.spawnSparks(x2, y2, '#e879f9', 14, 62, 480);
        }, 385);
      },
      playLaser(x1, y1, x2, y2, color, opts = {}) {
        if (opts.obliteration) {
          this.playObliterationBeam(x1, y1, x2, y2);
          return;
        }
        const g = this.el('g');
        const isCapital = !!opts.capital;
        const isRail = !!opts.railgun;
        const thick = isCapital ? 17 : (opts.pds ? 4.5 : (isRail ? 9 : 8));
        const dur = isCapital ? 420 : (opts.pds ? 180 : 290);

        // Outer plasma glow
        const outer = this.el('line', {
          x1, y1, x2, y2,
          stroke: color, 'stroke-width': thick, 'stroke-linecap': 'round',
          filter: 'url(#fxGlow)', opacity: '0.92',
          style: `animation: fxBeamFade ${dur}ms ease-out forwards;`
        });
        const core = this.el('line', {
          x1, y1, x2, y2,
          stroke: '#ffffff', 'stroke-width': Math.max(2.2, thick * 0.38), 'stroke-linecap': 'round',
          opacity: '0.98',
          style: `animation: fxBeamFade ${dur - 30}ms ease-out forwards;`
        });
        g.appendChild(outer);
        g.appendChild(core);

        // Hypersonic Mach rings for Longshot railgun or Capital cannons
        if (isRail || isCapital) {
          const dx = x2 - x1, dy = y2 - y1;
          [0.28, 0.58, 0.84].forEach((f, idx) => {
            const ring = this.el('circle', {
              cx: x1 + dx * f, cy: y1 + dy * f, r: isCapital ? 18 : 11,
              fill: 'none', stroke: isCapital ? color : '#ffffff',
              'stroke-width': isCapital ? '2.8' : '2',
              class: 'fx-anim-origin',
              style: `animation: fxShockPulse 300ms ${idx * 30}ms ease-out forwards;`
            });
            g.appendChild(ring);
          });
        }

        const muzzle = this.el('circle', {
          cx: x1, cy: y1, r: isCapital ? 24 : 13,
          fill: isCapital ? color : 'none', 'fill-opacity': isCapital ? '0.28' : '0',
          stroke: color, 'stroke-width': isCapital ? '3.5' : '3',
          class: 'fx-anim-origin',
          style: `animation: fxRingExpand ${dur}ms ease-out forwards;`
        });
        const hitRing = this.el('circle', {
          cx: x2, cy: y2, r: isCapital ? 36 : 22,
          fill: 'none', stroke: '#ffffff', 'stroke-width': isCapital ? '3.5' : '2.5',
          filter: 'url(#fxGlow)',
          class: 'fx-anim-origin',
          style: `animation: fxRingExpand ${dur}ms ease-out forwards;`
        });
        g.appendChild(muzzle);
        g.appendChild(hitRing);
        this.spawn(g, dur + 50);
        if (!opts.pds) this.spawnSparks(x2, y2, color, isCapital ? 10 : 6, isCapital ? 48 : 32, 320);
        if (isCapital) this.flashBoard('rgba(251,146,60,0.28)');
      },
      playMeleeSlash(x1, y1, x2, y2, color, isTwin = false) {
        const g = this.el('g');
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const px = -uy, py = ux;

        // Lunge dash streak from attacker toward target
        const lx1 = x1 + ux * 10, ly1 = y1 + uy * 10;
        const lx2 = x2 - ux * 16, ly2 = y2 - uy * 16;
        const lunge = this.el('line', {
          x1: lx1, y1: ly1, x2: lx2, y2: ly2,
          stroke: color, 'stroke-width': '6', 'stroke-linecap': 'round',
          'stroke-dasharray': '180', opacity: '0.85',
          filter: 'url(#fxGlow)',
          style: 'animation: fxLungeStreak 240ms ease-out forwards;'
        });
        g.appendChild(lunge);

        if (isTwin) {
          // Twin parallel needle thrusts
          [-10, 10].forEach((off, idx) => {
            const needle = this.el('line', {
              x1: x1 + px * off + ux * 14, y1: y1 + py * off + uy * 14,
              x2: x2 + px * off, y2: y2 + py * off,
              stroke: idx === 0 ? color : '#ffffff',
              'stroke-width': '4', 'stroke-linecap': 'round',
              filter: 'url(#fxGlow)',
              style: 'animation: fxBeamFade 220ms ease-out forwards;'
            });
            g.appendChild(needle);
          });
        } else {
          // Sweeping crescent energy slash across target cell
          const sx1 = x2 - px * 34 - ux * 10, sy1 = y2 - py * 34 - uy * 10;
          const sx2 = x2 + px * 34 + ux * 10, sy2 = y2 + py * 34 + uy * 10;
          const cx = x2 + ux * 22, cy = y2 + uy * 22;
          const dPath = `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${sx2.toFixed(1)} ${sy2.toFixed(1)}`;
          const slashOuter = this.el('path', {
            d: dPath, fill: 'none', stroke: color,
            'stroke-width': '8', 'stroke-linecap': 'round',
            'stroke-dasharray': '140', filter: 'url(#fxGlow)',
            style: 'animation: fxSlashSweep 250ms cubic-bezier(0.16,1,0.3,1) forwards;'
          });
          const slashCore = this.el('path', {
            d: dPath, fill: 'none', stroke: '#ffffff',
            'stroke-width': '3', 'stroke-linecap': 'round',
            'stroke-dasharray': '140',
            style: 'animation: fxSlashSweep 250ms cubic-bezier(0.16,1,0.3,1) forwards;'
          });
          g.appendChild(slashOuter);
          g.appendChild(slashCore);
        }
        this.spawn(g, 280);
      },
      playMortar(attackerId, pl, tr, tc, hit = true) {
        if (typeof SFX !== 'undefined' && SFX.playMortarSfx) SFX.playMortarSfx(hit);
        this.playAbilityCharge(pl, 'SHRAPNEL MORTAR', '#fb923c', 960);
        if (!this.getSvg()) return;
        const start = this.platXY(pl);
        const end = this.cellXY(tr, tc);
        const color = '#fb923c';
        const g = this.el('g');

        const mx = (start.x + end.x) / 2;
        const my = Math.min(start.y, end.y) - 95;
        const arcPath = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

        // Faint trajectory trail
        const trail = this.el('path', {
          d: arcPath, fill: 'none', stroke: color, 'stroke-width': '2.5',
          'stroke-dasharray': '6 6', opacity: '0.55',
          style: 'animation: fxBeamFade 420ms ease-out forwards;'
        });
        g.appendChild(trail);

        // Ground shadow traveling linearly
        const shadow = this.el('ellipse', {
          cx: 0, cy: 0, rx: 10, ry: 5, fill: 'rgba(0,0,0,0.55)'
        });
        shadow.animate([
          { transform: `translate(${start.x}px, ${start.y}px) scale(0.9)`, opacity: 0.45 },
          { transform: `translate(${(start.x + end.x) / 2}px, ${(start.y + end.y) / 2}px) scale(0.6)`, opacity: 0.25 },
          { transform: `translate(${end.x}px, ${end.y}px) scale(1.0)`, opacity: 0.5 }
        ], { duration: 320, easing: 'ease-in-out', fill: 'forwards' });
        g.appendChild(shadow);

        // Glowing shell following quadratic Bezier via sampled keyframes
        const shell = this.el('circle', {
          cx: 0, cy: 0, r: 8, fill: '#fef08a', stroke: color, 'stroke-width': '3',
          filter: 'url(#fxGlow)'
        });
        const frames = [];
        const steps = 12;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const omt = 1 - t;
          const px = omt * omt * start.x + 2 * omt * t * mx + t * t * end.x;
          const py = omt * omt * start.y + 2 * omt * t * my + t * t * end.y;
          const sc = 1 + Math.sin(t * Math.PI) * 0.45;
          frames.push({ transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scale(${sc.toFixed(2)})` });
        }
        shell.animate(frames, { duration: 320, easing: 'ease-in', fill: 'forwards' });
        g.appendChild(shell);
        this.spawn(g, 360);

        MatchTimer.after(300, () => {
          if (!this.getSvg()) return;
          const ig = this.el('g');
          if (hit) {
            // 1-space splash blast ring
            const splash = this.el('circle', {
              cx: end.x, cy: end.y, r: 108,
              fill: 'rgba(251, 146, 60, 0.14)', stroke: color, 'stroke-width': '3.5',
              'stroke-dasharray': '12 6', filter: 'url(#fxGlow)',
              class: 'fx-anim-origin',
              style: 'animation: fxRingExpand 380ms ease-out forwards;'
            });
            ig.appendChild(splash);
            this.playHitImpact(tr, tc, attackerId, true);
          } else {
            const fizzle = this.el('circle', {
              cx: end.x, cy: end.y, r: 22, fill: 'none', stroke: '#94a3b8', 'stroke-width': '2.5',
              'stroke-dasharray': '4 4', class: 'fx-anim-origin',
              style: 'animation: fxRingExpand 280ms ease-out forwards;'
            });
            ig.appendChild(fizzle);
          }
          this.spawn(ig, 400);
        }, { tag: 'fx' });
      },
      playPds(attackerId, pl, tr, tc) {
        if (typeof SFX !== 'undefined' && SFX.playPdsSfx) SFX.playPdsSfx();
        this.playAbilityCharge(pl, 'POINT-DEFENSE', '#38bdf8', 780);
        if (!this.getSvg()) return;
        const start = this.platXY(pl);
        const end = this.cellXY(tr, tc);
        const color = this.teamColor(attackerId);
        [0, 55, 110].forEach((delay, idx) => {
          MatchTimer.after(delay, () => {
            const jx = (idx - 1) * 10;
            const jy = (idx === 1 ? -8 : 8);
            this.playLaser(start.x + jx, start.y + jy, end.x + jx * 0.5, end.y + jy * 0.5, color, { pds: true });
          }, { tag: 'fx' });
        });
      },
      // Unified gameplay-pause breathing controller for all animations (instant in headless mode)
      holdUntil: 0,
      holdTimer: null,
      holdForFX(ms = 550, onDone = null) {
        if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) {
          if (typeof onDone === 'function') onDone();
          return;
        }
        const reduced = (typeof window !== 'undefined' && typeof window.tdPrefersReducedMotion === 'function' && window.tdPrefersReducedMotion());
        const dur = Math.max(120, Math.round(ms * (reduced ? 0.42 : 1.0)));
        const targetTime = Date.now() + dur;
        if (targetTime > this.holdUntil) this.holdUntil = targetTime;
        UIState.fxPaused = true;
        if (this.holdTimer) MatchTimer.clear(this.holdTimer);
        const scheduleRelease = () => {
          const rem = this.holdUntil - Date.now();
          if (rem > 12) {
            this.holdTimer = MatchTimer.after(rem, scheduleRelease, { tag: 'fx' });
            return;
          }
          this.holdTimer = null;
          const duelOv = typeof document !== 'undefined' ? document.getElementById('duelRevealOverlay') : null;
          const duelOpen = !!(duelOv && !duelOv.classList.contains('hidden'));
          if (!duelOpen) UIState.fxPaused = false;
          if (typeof onDone === 'function') { try { onDone(); } catch (e) {} }
          if (!UIState.fxPaused && typeof maybeTriggerAI === 'function') maybeTriggerAI(false);
        };
        this.holdTimer = MatchTimer.after(Math.max(16, this.holdUntil - Date.now()), scheduleRelease, { tag: 'fx' });
      },
      // Full-platform glowing charge-up & light-up sequence whenever a unit triggers a special ability
      playAbilityCharge(pl, label = 'ABILITY', color = '#38bdf8', holdMs = 880) {
        if (!pl) return;
        this.holdForFX(holdMs);
        if (!this.getSvg()) return;
        const cells = (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined)
          ? [[pl.row, pl.col], [pl.backRow, pl.backCol]]
          : [[pl.row, pl.col]];
        // Light up the actual DOM token(s) for this platform
        if (typeof document !== 'undefined') {
          const toks = document.querySelectorAll(`[data-plat-id="${pl.id}"], [data-id="plat-${pl.id}"]`);
          toks.forEach(tok => {
            tok.style.setProperty('--charge-col', color);
            tok.classList.remove('td-ability-charging');
            void tok.offsetWidth;
            tok.classList.add('td-ability-charging');
            MatchTimer.after(740, () => tok.classList.remove('td-ability-charging'), { tag: 'fx' });
          });
        }
        const g = this.el('g');
        const pts = cells.map(([cr, cc]) => this.cellXY(cr, cc));
        const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
        const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;

        // Luminous full-footprint energy envelope across every tile of the platform
        if (pl.shape === 'rect' && pts.length === 2) {
          const minX = Math.min(pts[0].x, pts[1].x) - 34;
          const minY = Math.min(pts[0].y, pts[1].y) - 34;
          const w = Math.abs(pts[1].x - pts[0].x) + 68;
          const h = Math.abs(pts[1].y - pts[0].y) + 68;
          const auraRect = this.el('rect', {
            x: minX, y: minY, width: w, height: h, rx: 14,
            fill: color, 'fill-opacity': '0.32', stroke: '#ffffff', 'stroke-width': '3.5',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: 'animation: fxPlatChargeAura 720ms cubic-bezier(0.22,1,0.36,1) forwards;'
          });
          g.appendChild(auraRect);
        } else {
          const rAura = pl.shape === 'square' ? 38 : 32;
          const aura = this.el('circle', {
            cx, cy, r: rAura,
            fill: color, 'fill-opacity': '0.34', stroke: '#ffffff', 'stroke-width': '3.5',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: 'animation: fxPlatChargeAura 720ms cubic-bezier(0.22,1,0.36,1) forwards;'
          });
          g.appendChild(aura);
        }

        // Converging energy charge rings pulling into the platform
        [0, 140].forEach((delay, idx) => {
          const ring = this.el('circle', {
            cx, cy, r: idx === 0 ? 48 : 34,
            fill: 'none', stroke: idx === 0 ? color : '#ffffff',
            'stroke-width': idx === 0 ? '3.5' : '2.2', 'stroke-dasharray': '12 7',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: `animation: fxPlatChargeRing 520ms ${delay}ms cubic-bezier(0.3,0,0.2,1) forwards;`
          });
          g.appendChild(ring);
        });

        // 10 converging energy particles spiraling inward
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10;
          const sx = cx + Math.cos(ang) * 52;
          const sy = cy + Math.sin(ang) * 52;
          const dot = this.el('circle', {
            cx: 0, cy: 0, r: i % 2 === 0 ? 3.5 : 2.5,
            fill: i % 2 === 0 ? '#ffffff' : color, filter: 'url(#fxGlow)'
          });
          dot.animate([
            { transform: `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(1.2)`, opacity: 0.95 },
            { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(0.3)`, opacity: 0 }
          ], { duration: 480, delay: i * 18, easing: 'cubic-bezier(0.4,0,0.2,1)', fill: 'forwards' });
          g.appendChild(dot);
        }

        this.spawn(g, 820);
        if (label && typeof spawnCombatFloat === 'function') {
          spawnCombatFloat(pl.row, pl.col, label, 'def', 40);
        }
      },
      // Full-platform multi-stage destruction explosion with hull debris, shockwaves & smoke bloom
      playPlatformDestroy(plat, attackerId = 1) {
        if (!plat) return;
        const isRect = plat.shape === 'rect';
        const isSquare = plat.shape === 'square';
        this.holdForFX(isRect ? 1280 : 1080);
        if (!this.getSvg()) return;
        const cells = (isRect && plat.backRow !== undefined && plat.backCol !== undefined)
          ? [[plat.row, plat.col], [plat.backRow, plat.backCol]]
          : [[plat.row, plat.col]];
        this.flashBoard(isRect ? 'rgba(251,146,60,0.44)' : 'rgba(244,63,94,0.32)');
        if (typeof window.tdShakeForDamage === 'function') window.tdShakeForDamage(isRect ? 10 : (isSquare ? 7 : 5));

        const pts = cells.map(([cr, cc]) => this.cellXY(cr, cc));
        const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
        const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;

        // Stage 1 (0ms): Blinding full-footprint breach flash + expanding shockwave rings
        const g1 = this.el('g');
        pts.forEach((pt, idx) => {
          const core = this.el('circle', {
            cx: pt.x, cy: pt.y, r: isRect ? 42 : (isSquare ? 38 : 30),
            fill: '#ffffff', stroke: '#fbbf24', 'stroke-width': '5',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: `animation: fxPlatDestroyBlast 540ms ${idx * 85}ms cubic-bezier(0.16,1,0.3,1) forwards;`
          });
          g1.appendChild(core);
          const ring = this.el('circle', {
            cx: pt.x, cy: pt.y, r: isRect ? 66 : 54,
            fill: 'none', stroke: '#f97316', 'stroke-width': '4.5',
            filter: 'url(#fxGlow)', class: 'fx-anim-origin',
            style: `animation: fxRingExpand 680ms ${idx * 90}ms ease-out forwards;`
          });
          g1.appendChild(ring);
        });
        this.spawn(g1, 860);

        // Stage 2 (130ms): Staggered secondary plasma fireballs + spinning hull shrapnel across footprint
        const burstCount = isRect ? 5 : (isSquare ? 4 : 3);
        for (let b = 0; b < burstCount; b++) {
          MatchTimer.after(110 + b * 115, () => {
            if (!this.getSvg()) return;
            const anchor = pts[b % pts.length];
            const ox = anchor.x + (Math.random() - 0.5) * 34;
            const oy = anchor.y + (Math.random() - 0.5) * 34;
            const bg = this.el('g');
            const fb = this.el('circle', {
              cx: ox, cy: oy, r: 22 + Math.random() * 14,
              fill: b % 2 === 0 ? '#fb923c' : '#ef4444', stroke: '#fef08a', 'stroke-width': '3',
              filter: 'url(#fxGlow)', class: 'fx-anim-origin',
              style: 'animation: fxPlatDestroyBlast 520ms ease-out forwards;'
            });
            bg.appendChild(fb);
            this.spawn(bg, 560);
            this.spawnSparks(ox, oy, b % 2 === 0 ? '#fbbf24' : '#f97316', isRect ? 10 : 7, isRect ? 78 : 58, 620);
          }, { tag: 'fx' });
        }

        // Flying spinning hull debris fragments
        const debrisG = this.el('g');
        const debrisCount = isRect ? 20 : (isSquare ? 15 : 11);
        const hullCol = plat.owner === 1 ? '#38bdf8' : '#f43f5e';
        for (let i = 0; i < debrisCount; i++) {
          const ang = (Math.PI * 2 * i) / debrisCount + (Math.random() - 0.5) * 0.4;
          const dist = 46 + Math.random() * (isRect ? 74 : 52);
          const tx = cx + Math.cos(ang) * dist;
          const ty = cy + Math.sin(ang) * dist;
          const rot = Math.round((Math.random() - 0.5) * 540);
          const frag = this.el('rect', {
            x: -4, y: -2.5, width: 7 + Math.random() * 5, height: 4 + Math.random() * 3, rx: 1,
            fill: i % 3 === 0 ? '#fde047' : (i % 3 === 1 ? '#fb923c' : hullCol),
            filter: 'url(#fxGlow)'
          });
          frag.animate([
            { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) rotate(0deg) scale(1.1)`, opacity: 1 },
            { transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${rot}deg) scale(0.35)`, opacity: 0 }
          ], { duration: 760 + Math.random() * 240, delay: 40 + (i % 4) * 35, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'forwards' });
          debrisG.appendChild(frag);
        }
        this.spawn(debrisG, 1120);

        // Stage 3 (340ms): Lingering dark scorch/smoke plume so the destruction breathes
        MatchTimer.after(320, () => {
          if (!this.getSvg()) return;
          const sg = this.el('g');
          pts.forEach((pt, idx) => {
            const smoke = this.el('circle', {
              cx: pt.x, cy: pt.y, r: isRect ? 46 : 36,
              fill: 'rgba(15,23,42,0.72)', stroke: 'rgba(251,146,60,0.45)', 'stroke-width': '2',
              class: 'fx-anim-origin',
              style: `animation: fxSmokeBloom 760ms ${idx * 80}ms ease-out forwards;`
            });
            sg.appendChild(smoke);
          });
          this.spawn(sg, 900);
        }, { tag: 'fx' });
      },
      playAttack(attackerId, pl, tr, tc, opts = {}) {
        if (typeof SFX !== 'undefined' && SFX.playWeapon && pl) SFX.playWeapon(pl, opts);
        if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onCombatAttack)) {
          for (const fn of TDHooks.onCombatAttack) { try { fn(attackerId, pl, tr, tc, opts); } catch (e) {} }
        }
        if (opts.obliterationBeam) {
          this.playAbilityCharge(pl, 'OBLITERATION BEAM', '#c084fc', 1150);
        } else {
          this.holdForFX(opts.phaseBarrage ? 880 : 540);
        }
        if (!this.getSvg() || !pl) return;
        const start = this.platXY(pl);
        const end = this.cellXY(tr, tc);
        const color = opts.obliterationBeam ? '#c084fc' : this.teamColor(attackerId);
        const isRect = pl.shape === 'rect';
        const isRail = hasBpAbility(pl, 'longshot');

        if (opts.obliterationBeam) {
          this.playObliterationBeam(start.x, start.y, end.x, end.y);
          return;
        }
        if ((pl.explosive || hasBpAbility(pl, 'explosive')) && !opts.meleeFallback) {
          this.playLaser(start.x, start.y, end.x, end.y, '#fb923c', { capital: true });
          return;
        }
        if ((pl.range || 1) >= 2 || isRect) {
          this.playLaser(start.x, start.y, end.x, end.y, color, { capital: isRect, railgun: isRail });
        } else {
          this.playMeleeSlash(start.x, start.y, end.x, end.y, color, hasBpAbility(pl, 'twin_needle'));
          this.spawnSparks(end.x, end.y, color, pl.shape === 'square' ? 11 : 7, pl.shape === 'square' ? 48 : 34, 420);
        }
      }
    };


;
    function closeResourceSmartMenu() {
      const m = document.getElementById('resourceSmartMenu');
      if (m) m.classList.add('hidden');
    }

    function openResourceSmartMenu(anchorEl, pid, kind) {
      const m = document.getElementById('resourceSmartMenu');
      if (!m || !G || !G.players || !G.players[pid]) return;
      const p = G.players[pid];
      if (G.activePlayer !== pid || p.isAI || G.winner || isPendingHangarLaunch(pid)) return;

      let title = '';
      let actionLabel = '';
      let costLabel = '';
      let disabled = false;
      let reason = '';
      let onActivate = null;

      if (kind === 'red_orb') {
        title = 'Red Telepastone';
        actionLabel = 'Telepathrow';
        costLabel = '2+ EP';
        if (countOrbit(p, 'red') === 0) { disabled = true; reason = 'None in Orbit'; }
        else if (p.energyPool < 2) { disabled = true; reason = 'Need 2 EP'; }
        onActivate = () => {
          closeResourceSmartMenu();
          if (document.body.classList.contains('mobile-mode') && typeof window.closeMobileSmartSheet === 'function') {
            window.closeMobileSmartSheet();
          }
          if (typeof openTelepathrowModal === 'function') openTelepathrowModal(p);
        };
      } else if (kind === 'blue_orb') {
        title = 'Blue Energy Stone';
        actionLabel = 'Cash Blue Orb';
        costLabel = '+1 EP (0-Act)';
        if (p.cashedBlueThisTurn) { disabled = true; reason = '1/turn used'; }
        else if (p.energyPool >= 18) { disabled = true; reason = 'EP Full (18/18)'; }
        else if (countOrbit(p, 'blue') === 0) { disabled = true; reason = 'None in Orbit'; }
        onActivate = () => { closeResourceSmartMenu(); doCashBlueOrbit(); };
      } else {
        const isPool = kind === 'stone_pool';
        title = isPool ? 'Summon Stone (Pool)' : 'Grey Stone (Orbit)';
        actionLabel = 'Place on Arena Node';
        costLabel = '1+ EP';
        let canPlace = false;
        for (let nr = 0; nr <= 6 && !canPlace; nr++) {
          for (let nc = 0; nc <= 4 && !canPlace; nc++) {
            if (!G.nodes[`${nr},${nc}`] && !(nr === 3 && nc === 2) && p.energyPool >= 1 + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc)) canPlace = true;
          }
        }
        if (isPool && p.stonePool <= 0) { disabled = true; reason = 'Pool Empty'; }
        else if (!isPool && countOrbit(p, 'grey') <= 0) { disabled = true; reason = 'None in Orbit'; }
        else if (!canPlace) { disabled = true; reason = 'Need EP / Node'; }
        onActivate = () => {
          closeResourceSmartMenu();
          G.actionMode = { type: 'play_stone', source: isPool ? 'pool' : 'orbit' };
          if (document.body.classList.contains('mobile-mode') && typeof window.closeMobileSmartSheet === 'function') {
            window.closeMobileSmartSheet();
          }
          SFX.play('click');
          render();
        };
      }

      m.innerHTML = `
        <div class="flex items-center justify-between border-b border-slate-800 pb-1">
          <span class="font-extrabold text-cyan-300 text-[11px]">${title}</span>
          
        </div>
        <button id="rsmActBtn" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/50 text-cyan-100 font-bold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed" ${disabled ? 'disabled' : ''}>
          <span>${actionLabel}</span>
          <span class="mono text-[10px] ${disabled ? 'text-rose-300' : 'text-amber-300'}">${disabled ? reason : costLabel}</span>
        </button>
      `;

      const rect = anchorEl.getBoundingClientRect();
      m.classList.remove('hidden');
      const mw = m.offsetWidth || 210, mh = m.offsetHeight || 88;
      const isMobPop = document.body.classList.contains('mobile-mode');
      const safeBot = isMobPop ? 72 : 10;
      const maxY = window.innerHeight - safeBot;
      const left = Math.min(window.innerWidth - mw - 10, Math.max(10, rect.left - mw / 2 + rect.width / 2));
      const top = (rect.bottom + mh + 8 <= maxY)
        ? rect.bottom + 6
        : Math.max(10, Math.min(maxY - mh, rect.top - mh - 6));
      m.style.left = `${left}px`;
      m.style.top = `${top}px`;

      const _rsmC = document.getElementById('rsmCloseBtn'); if (_rsmC) _rsmC.onclick = closeResourceSmartMenu;
      const actBtn = document.getElementById('rsmActBtn');
      if (actBtn && !disabled && onActivate) actBtn.onclick = onActivate;
    }

    function openEndTurnSmartMenu(anchorEl, fromDockModal = false) {
      const m = document.getElementById('resourceSmartMenu');
      if (!m || !G || G.winner || isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (!p || p.isAI) return;

      const renderMain = () => {
        const _tMedStep = G.isTutorial ? getTutorialStepId() : null;
        const tutMeditateOnly = _tMedStep === 'meditate' || _tMedStep === 'cash_blue_meditate';
        const canAutoCashOrb = _tMedStep !== 'cash_blue_meditate' && p.energyPool === 0 && !p.cashedBlueThisTurn && countOrbit(p, 'blue') > 0;
        const canOrb = p.energyPool >= 1 || canAutoCashOrb;
        const canPow = _tMedStep !== 'cash_blue_meditate' && p.energyPool >= 2 && p.regen < 6;
        const canPass = !tutMeditateOnly;
        const orbBtnCls = canAutoCashOrb
          ? 'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/60 text-cyan-100 font-bold text-[11px] text-left'
          : 'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/45 border border-cyan-400/45 text-cyan-100 font-bold text-[11px] text-left disabled:opacity-40 disabled:cursor-not-allowed';
        const orbLabelHtml = canAutoCashOrb
          ? `<span>Orbital Meditate<span class="block text-[9.5px] font-semibold text-sky-300 leading-tight">Auto-cashes 1 Blue Orb (+1 EP)</span></span>`
          : `<span>Orbital Meditate</span>`;
        const orbCostHtml = canAutoCashOrb
          ? `<span class="mono text-[10px] text-sky-300 shrink-0">Blue Orb &rarr; Pass</span>`
          : `<span class="mono text-[10px] ${canOrb ? 'text-amber-300' : 'text-rose-300'} shrink-0">${canOrb ? '1 EP (Pass)' : 'Need 1 EP'}</span>`;
        m.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-800 pb-1">
            <span class="font-extrabold text-amber-300 text-[11px]">End Turn Actions</span>
          </div>
          <div class="space-y-1">
            <button id="etOrbMedBtn" class="${orbBtnCls}" ${canOrb ? '' : 'disabled'}>
              ${orbLabelHtml}
              ${orbCostHtml}
            </button>
            <button id="etPowMedBtn" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/45 border border-emerald-400/45 text-emerald-100 font-bold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed" ${canPow ? '' : 'disabled'}>
              <span>Power Meditate</span>
              <span class="mono text-[10px] ${canPow ? 'text-amber-300' : 'text-rose-300'}">${p.regen >= 5 ? 'Regen Max' : (p.energyPool < 2 ? 'Need 2 EP' : '2–5 EP')}</span>
            </button>
            <button id="etPassBtn" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400/50 text-amber-100 font-bold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed" ${canPass ? '' : 'disabled'}>
              <span>Pass (End Turn)</span>
              <span class="mono text-[10px] text-amber-300">0 EP</span>
            </button>
          </div>
        `;
        const _rsmC = document.getElementById('rsmCloseBtn'); if (_rsmC) _rsmC.onclick = closeResourceSmartMenu;
        const orbBtn = document.getElementById('etOrbMedBtn');
        if (orbBtn && canOrb) orbBtn.onclick = () => {
          closeResourceSmartMenu();
          if (fromDockModal) closeModal();
          if (typeof window.closeMobileSmartSheet === 'function') window.closeMobileSmartSheet();
          if (p.energyPool === 0 && !p.cashedBlueThisTurn && countOrbit(p, 'blue') > 0) {
            doCashBlueOrbit();
            if (typeof showMicroToast === 'function') showMicroToast('Auto-cashed Blue Orb → Orbital Meditate!', 'cyan');
          }
          doOrbitalMeditation();
        };
        const powBtn = document.getElementById('etPowMedBtn');
        if (powBtn && canPow) powBtn.onclick = (ev) => { ev.stopPropagation(); renderPowSub(); };
        document.getElementById('etPassBtn').onclick = () => {
          if (G.isTutorial && (getTutorialStepId() === 'meditate' || getTutorialStepId() === 'cash_blue_meditate')) return;
          closeResourceSmartMenu();
          if (fromDockModal) closeModal();
          if (typeof window.closeMobileSmartSheet === 'function') window.closeMobileSmartSheet();
          doPass();
        };
      };

      const renderPowSub = () => {
        const maxPM = Math.min(5, p.energyPool, 6 - p.regen);
        const btns = Array.from({ length: Math.max(0, maxPM - 1) }, (_, i) => {
          const ep = i + 2;
          return `<button class="et-pm-opt w-full flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/45 border border-emerald-400/45 text-emerald-100 font-bold text-[11px]" data-ep="${ep}"><span>${ep} EP</span><span class="mono text-[10px] text-emerald-300">+${ep} Regen</span></button>`;
        }).join('');
        m.innerHTML = `
          <div class="flex items-center justify-between border-b border-slate-800 pb-1">
            <span class="font-extrabold text-emerald-300 text-[11px]">Power Meditate</span>
            <button id="etPmBackBtn" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">&larr; Back</button>
          </div>
          <div class="space-y-1">${btns}</div>
        `;
        document.getElementById('etPmBackBtn').onclick = (ev) => { ev.stopPropagation(); renderMain(); };
        m.querySelectorAll('.et-pm-opt').forEach(b => {
          b.onclick = () => {
            const ep = Number(b.dataset.ep);
            closeResourceSmartMenu();
            if (fromDockModal) closeModal();
            if (typeof window.closeMobileSmartSheet === 'function') window.closeMobileSmartSheet();
            doPowerMeditate(ep);
          };
        });
      };

      renderMain();
      const rect = anchorEl.getBoundingClientRect();
      m.classList.remove('hidden');
      const mw = m.offsetWidth || 215, mh = m.offsetHeight || 160;
      const isMobPop = document.body.classList.contains('mobile-mode');
      const safeBot = isMobPop ? 72 : 10;
      const maxY = window.innerHeight - safeBot;
      const left = Math.min(window.innerWidth - mw - 10, Math.max(10, rect.left - mw / 2 + rect.width / 2));
      const top = (rect.top - mh - 8 >= 10)
        ? Math.min(maxY - mh, rect.top - mh - 6)
        : Math.max(10, Math.min(maxY - mh, rect.bottom + 6));
      m.style.left = `${left}px`;
      m.style.top = `${top}px`;
    }

    function showBlueprintDetailModal(bp, opts = {}) {
      if (!bp) return;
      const shapeLabel = bp.shape === 'circle' ? 'Circle (●)' : (bp.shape === 'square' ? 'Square (■)' : 'Rectangle (▬)');
      const shapeCost = SHAPE_COST[bp.shape];
      const maxActs = SHAPE_MAX_ACTIONS[bp.shape];
      const reqStones = SHAPE_STONES[bp.shape];
      const reqLv = SHAPE_PILOT_REQ[bp.shape];
      const traits = [];
      if (bp.armor) traits.push(`Armor -${bp.armor} dmg`);
      if (bp.explosive) traits.push('Explosive (4s=2 dmg)');
      if (bp.phase) traits.push('Spatial Phase');
      if (bp.pierce) traits.push('Pierce');

      showModal(`
        <div class="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h2 class="text-base font-extrabold text-white truncate">${bp.name}</h2>
              <span class="mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold shrink-0">${bp.stars}★</span>
            </div>
            <div class="text-[11px] text-cyan-300 font-semibold mt-0.5">${shapeLabel} &bull; Requires Pilot Lv ${reqLv}</div>
          </div>
          <button id="bpDetCloseTop" class="text-slate-400 hover:text-white text-base font-bold px-1">&times;</button>
        </div>

        <div class="grid grid-cols-3 gap-1.5 text-center text-xs">
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">HP</div>
            <div class="mono font-extrabold text-emerald-300 text-sm">${bp.hp}</div>
          </div>
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">Move</div>
            <div class="mono font-extrabold text-cyan-300 text-sm">${bp.move}</div>
          </div>
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">Range</div>
            <div class="mono font-extrabold text-sky-300 text-sm">${bp.range}</div>
          </div>
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">Attack</div>
            <div class="mono font-extrabold text-rose-300 text-sm">${bp.atk}d4${bp.atkBonus ? ` +${bp.atkBonus}` : ''}</div>
          </div>
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">Defend</div>
            <div class="mono font-extrabold text-indigo-300 text-sm">${bp.def}d4</div>
          </div>
          <div class="bg-slate-950 border border-slate-800 rounded-lg p-1.5">
            <div class="text-[9px] uppercase text-slate-400 font-bold">Actions/Rnd</div>
            <div class="mono font-extrabold text-amber-300 text-sm">${maxActs}</div>
          </div>
        </div>

        <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1.5 text-xs">
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Deployment &amp; Action Costs</div>
          <div class="flex justify-between"><span class="text-slate-300">Equip to Dock</span><b class="mono text-cyan-300">${bp.stars} EP</b></div>
          <div class="flex justify-between"><span class="text-slate-300">Summon to Board</span><b class="mono text-emerald-300">${bp.stars} EP + Dist &bull; ${reqStones} Stone${reqStones > 1 ? 's' : ''}</b></div>
          <div class="flex justify-between"><span class="text-slate-300">Move / Attack / Defend</span><b class="mono text-amber-300">${shapeCost} EP each</b></div>
          <div class="flex justify-between"><span class="text-slate-300">Summon Regen Cost</span><b class="mono text-rose-300">-${reqStones} Regen</b></div>
        </div>

        <div class="bg-slate-950/90 border border-cyan-500/25 rounded-lg p-2.5 space-y-1">
          <div class="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">Ability &amp; Traits</div>
          <p class="text-xs text-slate-200 leading-relaxed">${bp.ability}</p>
          ${traits.length ? `<div class="flex flex-wrap gap-1 pt-1">${traits.map(t => `<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-semibold text-amber-200">${t}</span>`).join('')}</div>` : ''}
        </div>

        <div class="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
          ${opts.canEquip ? `<button id="bpDetEquipBtn" class="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white">Equip (${bp.stars} EP)</button>` : ''}
          ${opts.canSummon ? `<button id="bpDetSummonBtn" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">Summon</button>` : ''}
          <button id="bpDetCloseBtn" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200">Close</button>
        </div>
      `);
      document.getElementById('bpDetCloseTop').onclick = closeModal;
      document.getElementById('bpDetCloseBtn').onclick = closeModal;
      const eqBtn = document.getElementById('bpDetEquipBtn');
      if (eqBtn && opts.onEquip) eqBtn.onclick = () => { closeModal(); opts.onEquip(); };
      const sumBtn = document.getElementById('bpDetSummonBtn');
      if (sumBtn && opts.onSummon) sumBtn.onclick = () => { closeModal(); opts.onSummon(); };
    }

    function showDiscardModal(p) {
      const shortName = (n) => n.replace(/\s*\([^)]*\)/, '');
      const shapeIcon = (s) => s === 'circle' ? '●' : (s === 'square' ? '■' : '▬');
      const cardsHtml = p.discard.length
        ? p.discard.slice().reverse().map(bp => `
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-2 flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0">
                <div class="font-bold text-white truncate">${shapeIcon(bp.shape)} ${shortName(bp.name)}</div>
                <div class="text-[10px] text-slate-400">HP${bp.hp} MV${bp.move} R${bp.range} ${bp.atk}/${bp.def}d4</div>
              </div>
              <span class="mono px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px] font-bold shrink-0">${bp.stars}★</span>
            </div>
          `).join('')
        : '<div class="text-xs text-slate-500 italic py-4 text-center">Discard pile is empty.</div>';
      showModal(`
        <div class="flex items-center justify-between">
          <h2 class="text-base font-extrabold text-white">${p.name} — Discard Pile (${p.discard.length})</h2>
          <button id="discCloseTop" class="text-slate-400 hover:text-white text-sm font-bold">&times;</button>
        </div>
        <div class="max-h-72 overflow-y-auto space-y-1.5 pr-1">${cardsHtml}</div>
        <div class="flex justify-end pt-2 border-t border-slate-800">
          <button id="discCloseBtn" data-action="cancel" class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200">Close</button>
        </div>
      `);
      const _dcTop = document.getElementById('discCloseTop');
      const _dcBtn = document.getElementById('discCloseBtn');
      if (_dcTop) _dcTop.onclick = closeModal;
      if (_dcBtn) _dcBtn.onclick = closeModal;
    }

    function renderSidebars() {
      const renderPlayerPanel = (pid, elId) => {
        const el = document.getElementById(elId);
        if (!el || !G || !G.players || !G.players[pid]) return;
        const p = G.players[pid];
        const isActive = G.activePlayer === pid && !G.winner;
        const canAct = isActive && !p.isAI && !G.passDevicePending && !isPendingHangarLaunch(pid);
        const isLocal2P = !G.vsAI && !G.aiVsAI && !G.isTutorial;
        const revealSecret = G.winner
          ? true
          : (isLocal2P
            ? (!G.passDevicePending && !G.pendingReaction && pid === G.activePlayer)
            : (!p.isAI || G.aiVsAI));
        const curLv = getPilotLevel(p);
        const handCap = getHandCap(p);
        const shapeIcon = (s) => s === 'circle' ? '●' : (s === 'square' ? '■' : '▬');
        const shapeLabel = (s) => s === 'circle' ? 'Circle' : (s === 'square' ? 'Square' : 'Rect');
        const shapeColor = (s) => s === 'circle' ? 'text-cyan-300' : (s === 'square' ? 'text-amber-300' : 'text-purple-300');
        const shortName = (n) => n.replace(/\s*\([^)]*\)/, '');
        const escAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        const accentText = pid === 1 ? 'text-amber-300' : 'text-purple-300';
        const accentBadge = pid === 1 ? 'bg-amber-500/20 border-amber-400/40 text-amber-200' : 'bg-purple-500/20 border-purple-400/40 text-purple-200';

        const renderBayCard = (bay) => {
          const reqLv = SHAPE_PILOT_REQ[bay.shape];
          const lvLocked = curLv < reqLv;
          if (bay.status === 'deployed') {
            const plat = G.platforms.find(x => x.dockBayId === bay.id && x.owner === p.id);
            const posText = plat ? `(${plat.row + 1},${plat.col + 1})` : '';
            const hpNow = plat ? plat.hp : 0;
            const hpMax = plat ? plat.maxHp : 1;
            const hpPct = Math.max(0, Math.min(100, (hpNow / Math.max(1, hpMax)) * 100));
            return `
              <div class="sb-bp-card td-bay-card is-deployed cursor-pointer text-[10px]" data-source="dock" data-bay="${bay.id}" title="Click for full Blueprint stats">
                <div class="flex items-center justify-between gap-1 font-bold">
                  <span class="${shapeColor(bay.shape)}">${bay.id} ${shapeIcon(bay.shape)}</span>
                  <span class="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/45 text-cyan-200 text-[8.5px] font-black tracking-wider">ACTIVE</span>
                </div>
                <div class="font-extrabold text-white text-[11px] truncate">${bay.blueprint ? shortName(bay.blueprint.name) : bay.shape}</div>
                <div class="flex items-center justify-between text-[9.5px] mono text-cyan-200">
                  <span>Tile ${posText}</span>
                  <span class="font-bold">${hpNow}/${hpMax} HP</span>
                </div>
                <div class="w-full h-1.5 bg-slate-950/90 rounded-full overflow-hidden">
                  <div class="h-full bg-cyan-400 rounded-full" style="width:${hpPct}%"></div>
                </div>
              </div>
            `;
          }
          if (bay.status === 'equipped' && bay.blueprint) {
            if (!revealSecret) {
              return `
                <div class="td-bay-card is-equipped text-[10px]">
                  <div class="flex items-center justify-between font-bold text-emerald-300">
                    <span>${bay.id} ${shapeIcon(bay.shape)}</span>
                    <span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[8.5px] font-black">EQUIPPED</span>
                  </div>
                  <div class="text-[9.5px] text-slate-400 italic py-1.5 text-center">Face-Down Blueprint</div>
                </div>
              `;
            }
            const bp = bay.blueprint;
            const reqStones = SHAPE_STONES[bp.shape];
            let hasSpot = false;
            for (let rr = 0; rr < 6 && !hasSpot; rr++) {
              for (let cc = 0; cc < 4 && !hasSpot; cc++) {
                if (canSummonAt(p, bp, rr, cc) && p.energyPool >= bp.stars + boardDist(p.hero.row, p.hero.col, rr, cc)) hasSpot = true;
              }
            }
            const canSum = canAct && (!G.isTutorial || isTutorialActionAllowed('summon_dock')) && !lvLocked && p.energyPool >= bp.stars && hasSpot;
            const blk = lvLocked ? `Need Lv ${reqLv}` : (p.energyPool < bp.stars ? `Need ${bp.stars}EP` : (!hasSpot ? `Need ${reqStones}◆` : 'Ready'));
            const atkStr = bp.atkFlat ? `${bp.atk}d4+${bp.atkFlat}` : `${bp.atk}d4`;
            return `
              <div class="sb-bp-card td-bay-card is-equipped cursor-pointer text-[10px]" data-source="dock" data-bay="${bay.id}" title="Click for full Blueprint stats">
                <div class="flex items-center justify-between gap-1 font-bold">
                  <span class="text-emerald-300">${bay.id} ${shapeIcon(bay.shape)}</span>
                  <span class="mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9.5px] font-black">${bp.stars}★</span>
                </div>
                <div class="font-extrabold text-white text-[11px] truncate" title="${escAttr(bp.ability)}">${shortName(bp.name)}</div>
                <div class="td-stat-row">
                  <span class="td-stat-pill text-rose-200">HP ${bp.hp}</span>
                  <span class="td-stat-pill text-cyan-200">MV ${bp.move}</span>
                  <span class="td-stat-pill text-indigo-200">R ${bp.range}</span>
                  <span class="td-stat-pill text-amber-200">${atkStr}/${bp.def}d4</span>
                </div>
                ${canAct ? `
                  <div class="flex gap-1.5 pt-1">
                    <button class="sb-sum-btn flex-1 py-1 rounded-lg bg-emerald-600/40 hover:bg-emerald-500/60 border border-emerald-400/60 text-emerald-50 font-extrabold text-[10px] disabled:opacity-45 transition ${(G.isTutorial || (pid === 1 && typeof getRookieTurn1Cue === 'function' && getRookieTurn1Cue() === 'summon')) && canSum && (!G.actionMode || G.actionMode.type !== 'summon') ? 'tutorial-pulse' : ''}" data-pid="${pid}" data-bay="${bay.id}" ${canSum ? '' : 'disabled'}>${canSum ? 'Summon' : blk}</button>
                    <button class="sb-disc-bay-btn px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-rose-600/45 border border-slate-600 text-slate-300 hover:text-white font-bold text-[10px] transition" data-pid="${pid}" data-bay="${bay.id}" title="Discard from Dock">&times;</button>
                  </div>
                ` : `<div class="text-[9.5px] font-bold ${lvLocked ? 'text-rose-300' : 'text-emerald-300'} pt-0.5">${blk}</div>`}
              </div>
            `;
          }
          return `
            <div class="td-bay-card is-empty ${lvLocked ? 'is-locked' : ''} text-[10px]">
              <div class="flex items-center justify-between text-slate-400 font-bold">
                <span>${bay.id} ${shapeIcon(bay.shape)}</span>
                <span class="text-[8.5px] mono ${lvLocked ? 'text-rose-300/90' : 'text-slate-500'}">${lvLocked ? `Lv${reqLv} Lock` : 'Empty'}</span>
              </div>
            </div>
          `;
        };

        const circleBays = p.dock.filter(b => b.shape === 'circle');
        const squareBays = p.dock.filter(b => b.shape === 'square');
        const rectBays = p.dock.filter(b => b.shape === 'rect');

        const handHtml = p.hand.length
          ? p.hand.map((bp, idx) => {
              if (!revealSecret) {
                return `
                  <div class="aaa-card-back w-full p-2 flex flex-col items-center justify-center min-h-[96px]">
                    <span class="text-purple-300 text-base font-extrabold">TD</span>
                    <span class="text-[9px] text-slate-400 uppercase tracking-wider">Hidden Card</span>
                  </div>
                `;
              }
              const emptyBay = p.dock.find(b => b.shape === bp.shape && b.status === 'empty');
              const tutEqOk = !G.isTutorial || (isTutorialActionAllowed('equip_vanguard') && bp.id === 'vanguard');
              const canEq = canAct && tutEqOk && !!emptyBay && p.energyPool >= bp.stars;
              const atkStr = bp.atkFlat ? `${bp.atk}d4+${bp.atkFlat}` : `${bp.atk}d4`;
              const eqLabel = !emptyBay ? 'Dock Full' : (p.energyPool < bp.stars ? `Need ${bp.stars} EP` : `Equip (${bp.stars} EP)`);
              return `
                <div class="sb-bp-card td-hand-card cursor-pointer w-full min-w-0" data-source="hand" data-idx="${idx}" data-shape="${bp.shape}" title="Tap for full Blueprint details">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-1">
                      <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide ${shapeColor(bp.shape)}">${shapeIcon(bp.shape)} ${shapeLabel(bp.shape)}</span>
                      <span class="mono px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-black">${bp.stars}★</span>
                    </div>
                    <div class="font-extrabold text-white text-[12px] leading-tight truncate">${shortName(bp.name)}</div>
                    <div class="td-stat-row">
                      <span class="td-stat-pill text-rose-200">HP ${bp.hp}</span>
                      <span class="td-stat-pill text-cyan-200">MV ${bp.move}</span>
                      <span class="td-stat-pill text-indigo-200">R ${bp.range}</span>
                      <span class="td-stat-pill text-amber-200">A ${atkStr}</span>
                      <span class="td-stat-pill text-emerald-200">D ${bp.def}d4</span>
                    </div>
                    <div class="td-ability-preview">${escAttr(bp.ability || 'Standard tactical platform.')}</div>
                  </div>
                  ${canAct ? `<button class="sb-eq-btn w-full py-1.5 rounded-lg bg-cyan-600/40 hover:bg-cyan-500/60 border border-cyan-400/60 text-cyan-50 font-extrabold text-[10.5px] disabled:opacity-45 transition ${(G.isTutorial || (pid === 1 && idx === 0 && typeof getRookieTurn1Cue === 'function' && getRookieTurn1Cue() === 'equip')) && canEq ? 'tutorial-pulse' : ''}" data-pid="${pid}" data-idx="${idx}" ${canEq ? '' : 'disabled'}>${eqLabel}</button>` : ''}
                </div>
              `;
            }).join('')
          : '<div class="col-span-2 text-xs text-slate-400 italic py-4 text-center rounded-xl border border-dashed border-slate-700/80 bg-slate-950/40">No cards in hand — draw a Blueprint to equip.</div>';

        const topDisc = p.discard.length ? p.discard[p.discard.length - 1] : null;
        const canDraw = canAct && (!G.isTutorial || isTutorialActionAllowed('draw_bp')) && p.energyPool >= 1 && p.hand.length < handCap && (p.deck.length > 0 || p.discard.length > 0);
        const eqCount = p.dock.filter(b => b.status === 'equipped').length;
        const actCount = p.dock.filter(b => b.status === 'deployed').length;

        const aiScoutFooterHtml = (p.isAI && typeof getDeckSummaryForPersonality === 'function') ? (() => {
          const ds = getDeckSummaryForPersonality(p.deckPersonalityId || null);
          const startCnt = p.deckCardCount || ds.cards;
          return `<div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-950/70 border border-slate-800 text-[9.5px] text-cyan-300/90 mono">
            <span class="truncate">${ds.archLabel} &bull; ${p.deck.length}/${startCnt}</span>
            <button type="button" data-deck-pid="${p.deckPersonalityId || ''}" data-deck-fallback="${escAttr(p.name || 'AI')}" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-cyan-400/45 text-[9px] font-bold text-cyan-200 transition shrink-0" style="font-family:inherit;">Scout Deck</button>
          </div>`;
        })() : '';

        el.innerHTML = `
          <div class="space-y-2">
            <div class="aaa-sb-section-bar">
              <span>Hand <b class="text-white">${p.hand.length}/${handCap}</b></span>
              ${!p.isAI ? `<button class="sb-draw-btn px-3 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/60 text-cyan-100 font-extrabold text-[10.5px] disabled:opacity-40 disabled:cursor-not-allowed transition" data-pid="${pid}" ${(!canAct || !canDraw) ? 'disabled' : ''}>+ Draw Card &bull; 1 EP</button>` : `<span class="mono text-[9.5px] text-purple-300">${p.hand.length} Hidden</span>`}
            </div>
            <div class="td-hand-grid">${handHtml}</div>
          </div>

          <div class="space-y-2.5 pt-1">
            <div class="aaa-sb-section-bar">
              <span>Platform Dock</span>
              <span class="mono text-[9.5px] text-cyan-300">${eqCount} Eq &bull; ${actCount} Active</span>
            </div>

            <div class="td-dock-tier">
              <div class="td-dock-tier-hdr">
                <span class="text-cyan-300/90">● Circles (C1–C6)</span>
                <span class="mono text-[9px]">Lv 1+ &bull; 1◆</span>
              </div>
              <div class="td-dock-grid">${circleBays.map(renderBayCard).join('')}</div>
            </div>

            <div class="td-dock-tier">
              <div class="td-dock-tier-hdr">
                <span class="text-amber-300/90">■ Squares (S1–S3)</span>
                <span class="mono text-[9px]">Lv 2+ &bull; 2◆</span>
              </div>
              <div class="td-dock-grid">${squareBays.map(renderBayCard).join('')}</div>
            </div>

            <div class="td-dock-tier">
              <div class="td-dock-tier-hdr">
                <span class="text-purple-300/90">▬ Rectangle (R1)</span>
                <span class="mono text-[9px]">Lv 3+ &bull; 3◆</span>
              </div>
              <div class="td-dock-grid td-dock-rect">${rectBays.map(renderBayCard).join('')}</div>
            </div>
          </div>

          <div class="space-y-1.5 pt-2 border-t border-slate-800/80">
            <div class="td-vault-strip">
              <div class="td-vault-chip">
                <span class="text-[9.5px] uppercase tracking-wider text-slate-400 font-extrabold">Deck</span>
                <span class="mono text-xs font-black text-cyan-300">${p.deck.length}</span>
              </div>
              <button class="sb-disc-view-btn td-vault-chip text-left cursor-pointer" data-pid="${pid}" title="Click to inspect Discard Pile">
                <span class="text-[9.5px] uppercase tracking-wider text-slate-400 font-extrabold">Discard</span>
                <span class="mono text-xs font-black text-rose-300">${p.discard.length}</span>
              </button>
            </div>
            ${aiScoutFooterHtml}
          </div>
        `;

        el.querySelectorAll('.sb-pass-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            SFX.play('click');
            if (G.activePlayer === pid && !p.isAI && !G.winner) openEndTurnSmartMenu(btn, false);
          };
        });
        el.querySelectorAll('.sb-draw-btn').forEach(btn => {
          btn.onclick = () => { if (G.activePlayer === pid && !p.isAI) doDrawBlueprint(); };
        });
        el.querySelectorAll('.sb-bp-card').forEach(card => {
          card.onclick = () => {
            if (G.isTutorial && getTutorialStepId() !== 'summon_platform' && getTutorialStepId() !== 'place_stones_square') return;
            const src = card.dataset.source;
            if (src === 'hand') {
              const idx = Number(card.dataset.idx);
              const bp = p.hand[idx];
              if (!bp) return;
              const emptyBay = p.dock.find(b => b.shape === bp.shape && b.status === 'empty');
              const tutEqOk = !G.isTutorial || (isTutorialActionAllowed('equip_vanguard') && bp.id === 'vanguard');
              const canEq = canAct && tutEqOk && !!emptyBay && p.energyPool >= bp.stars;
              SFX.play('click');
              showBlueprintDetailModal(bp, {
                canEquip: canEq,
                onEquip: () => { if (G.activePlayer === pid && !p.isAI) doEquipBlueprint(idx); }
              });
            } else if (src === 'dock') {
              const bay = p.dock.find(b => b.id === card.dataset.bay);
              if (!bay || !bay.blueprint) return;
              const bp = bay.blueprint;
              let canSum = false;
              if (bay.status === 'equipped' && canAct && (!G.isTutorial || isTutorialActionAllowed('summon_dock')) && curLv >= SHAPE_PILOT_REQ[bp.shape] && p.energyPool >= bp.stars) {
                for (let rr = 0; rr < 6 && !canSum; rr++) {
                  for (let cc = 0; cc < 4 && !canSum; cc++) {
                    if (canSummonAt(p, bp, rr, cc) && p.energyPool >= bp.stars + boardDist(p.hero.row, p.hero.col, rr, cc)) canSum = true;
                  }
                }
              }
              SFX.play('click');
              showBlueprintDetailModal(bp, {
                canSummon: canSum,
                onSummon: () => {
                  if (G.activePlayer !== pid || p.isAI) return;
                  G.actionMode = { type: 'summon', bp, bayId: bay.id };
                  SFX.play('click');
                  render();
                }
              });
            }
          };
        });
        el.querySelectorAll('.sb-eq-btn').forEach(btn => {
          btn.onclick = (e) => { e.stopPropagation(); if (G.activePlayer === pid && !p.isAI) doEquipBlueprint(Number(btn.dataset.idx)); };
        });
        el.querySelectorAll('.sb-sum-btn').forEach(btn => {
          btn.onclick = (e) => { e.stopPropagation();
            if (G.activePlayer !== pid || p.isAI) return;
            const bay = p.dock.find(b => b.id === btn.dataset.bay);
            if (!bay || !bay.blueprint) return;
            G.actionMode = { type: 'summon', bp: bay.blueprint, bayId: bay.id };
            SFX.play('click');
            if (document.body.classList.contains('mobile-mode') && typeof window.closeMobileSmartSheet === 'function') {
              window.closeMobileSmartSheet();
            }
            render();
          };
        });
        el.querySelectorAll('.sb-disc-bay-btn').forEach(btn => {
          btn.onclick = (e) => { e.stopPropagation();
            if (G.activePlayer !== pid || p.isAI || G.isTutorial) return;
            const bay = p.dock.find(b => b.id === btn.dataset.bay);
            if (!bay || !bay.blueprint) return;
            p.discard.push(bay.blueprint);
            addLog(`${p.name} discarded ${bay.blueprint.name} from ${bay.id}.`, 'text-slate-400');
            bay.status = 'empty'; bay.blueprint = null;
            SFX.play('click');
            render();
          };
        });
        el.querySelectorAll('.sb-disc-view-btn').forEach(btn => {
          btn.onclick = () => { SFX.play('click'); showDiscardModal(p); };
        });
      };

      const renderResourcePanel = (pid, elId) => {
        const el = document.getElementById(elId);
        if (!el || !G || !G.players || !G.players[pid]) return;
        const p = G.players[pid];
        const curLv = getPilotLevel(p);
        const homeBonus = hasHomeBaseAdvantage(p) ? 1 : 0;
        const blueCount = countOrbit(p, 'blue');
        const greyCount = countOrbit(p, 'grey');
        const redCount = countOrbit(p, 'red');
        const nextGain = p.regen + blueCount + redCount * 2 + homeBonus;
        const isActiveHuman = G.activePlayer === pid && !p.isAI && !G.winner;
        const canCashBlue = isActiveHuman && (!G.isTutorial || isTutorialActionAllowed('cash_blue')) && !p.cashedBlueThisTurn && p.energyPool < 18;
        const accentTitle = pid === 1 ? 'text-amber-300' : 'text-purple-300';

        const epPips = Array.from({ length: 18 }, (_, i) =>
          `<span class="h-2 rounded-sm ${i < p.energyPool ? 'bg-cyan-400 shadow-[0_0_5px_rgba(34,211,238,0.6)]' : 'bg-slate-800'}"></span>`
        ).join('');
        const bankPips = Array.from({ length: 18 }, (_, i) =>
          `<span class="h-1.5 rounded-sm ${i < p.energyBank ? 'bg-indigo-400/90' : 'bg-slate-800'}"></span>`
        ).join('');
        const regenPips = Array.from({ length: 6 }, (_, i) =>
          `<span class="h-2 flex-1 rounded-sm ${i < p.regen ? 'bg-emerald-400' : 'bg-slate-800'}"></span>`
        ).join('');

        // Circular Orbs for Stone Pool, Stone Bank, and Orbit
        const poolOrbs = p.stonePool > 0
          ? Array.from({ length: p.stonePool }, () => (isActiveHuman && (!G.isTutorial || isTutorialActionAllowed('play_stone')))
              ? `<button class="res-smart-btn w-3.5 h-3.5 rounded-full bg-slate-300 hover:bg-white border border-slate-100 ring-1 ring-cyan-400/50 shadow cursor-pointer transition transform hover:scale-110" data-pid="${pid}" data-kind="stone_pool" title="Click for Summoning Stone actions"></button>`
              : `<span class="w-3.5 h-3.5 rounded-full bg-slate-300 border border-slate-100 shadow-inner inline-block"></span>`
            ).join('')
          : '<span class="text-[9px] text-slate-500 italic">0</span>';
        const stoneBankOrbs = Array.from({ length: 8 }, (_, i) =>
          `<span class="w-3 h-3 rounded-full ${i < p.stoneBank ? 'bg-slate-400 border border-slate-200' : 'bg-slate-900 border border-slate-700'}"></span>`
        ).join('');

        const orbitSlots = Array.from({ length: 8 }, (_, i) => {
          const st = p.orbit[i];
          if (st === 'red') {
            if (isActiveHuman && (!G.isTutorial || isTutorialActionAllowed('throw'))) {
              return `<button type="button" class="hud-orbit-slot res-smart-btn bg-rose-500 hover:bg-rose-400 border-rose-200 shadow-[0_0_6px_rgba(244,63,94,0.75)] cursor-pointer" data-pid="${pid}" data-kind="red_orb" title="Click for Telepathrow"></button>`;
            }
            return `<span class="hud-orbit-slot bg-rose-500 border-rose-200 shadow-[0_0_6px_rgba(244,63,94,0.7)]" title="Red Telepastone (+2 EP/rnd)"></span>`;
          }
          if (st === 'blue') {
            if (isActiveHuman && (!G.isTutorial || isTutorialActionAllowed('cash_blue'))) {
              const tutBluePulse = (G.isTutorial && getTutorialStepId() === 'cash_blue_meditate' && canCashBlue && p.energyPool === 0) ? 'tutorial-pulse' : '';
              return `<button type="button" class="hud-orbit-slot res-smart-btn bg-sky-400 hover:bg-cyan-300 border-white ${canCashBlue ? 'shadow-[0_0_8px_rgba(56,189,248,0.9)]' : 'opacity-75'} ${tutBluePulse} cursor-pointer" data-pid="${pid}" data-kind="blue_orb" title="Click for Blue Orb actions"></button>`;
            }
            return `<span class="hud-orbit-slot bg-sky-400 border-sky-100 shadow-[0_0_5px_rgba(56,189,248,0.6)]" title="Blue Energy Stone (+1 EP/rnd)"></span>`;
          }
          if (st === 'grey') {
            if (isActiveHuman && (!G.isTutorial || isTutorialActionAllowed('play_stone'))) {
              return `<button type="button" class="hud-orbit-slot res-smart-btn bg-slate-400 hover:bg-slate-200 border-slate-100 shadow-[0_0_5px_rgba(34,211,238,0.45)] cursor-pointer" data-pid="${pid}" data-kind="stone_orbit" title="Click for Grey Summon Stone actions"></button>`;
            }
            return `<span class="hud-orbit-slot bg-slate-400 border-slate-200" title="Grey Summon Stone"></span>`;
          }
          return `<span class="hud-orbit-slot bg-slate-950 border-slate-700"></span>`;
        }).join('');

        const hpPct = Math.max(0, Math.min(100, (p.hp / 20) * 100));
        const pilotPipsHtml = Array.from({ length: 4 }, (_, i) =>
          `<span class="aaa-pilot-pip ${i < curLv ? 'is-on' : ''}"></span>`
        ).join('');

        el.innerHTML = `
          <div class="mob-vitals-close-bar">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="w-2 h-2 rounded-full ${pid === 1 ? 'bg-amber-400' : 'bg-purple-400'} shrink-0"></span>
              <span class="text-xs font-extrabold ${accentTitle} truncate">${p.name} &mdash; Core Vitals</span>
            </div>
            <button type="button" class="mob-vitals-back-btn px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/50 text-cyan-200 text-[11px] font-extrabold shrink-0">&larr; Arena</button>
          </div>
          <div class="hud-hp-wrap relative flex items-center justify-between pb-1.5 border-b border-slate-800/80">
            <span class="text-[10px] font-black uppercase tracking-[0.14em] ${accentTitle}">Vitals &amp; Core</span>
            <span class="hud-hp-text mono text-[11px] font-black text-rose-300 transition-transform">${p.hp}<span class="text-slate-500 font-bold">/20</span> HP</span>
          </div>

          <div class="aaa-res-hp-track">
            <div class="hud-hp-ghost" style="width:${hpPct}%"></div>
            <div class="aaa-res-hp-fill" style="width:${hpPct}%"></div>
          </div>

          ${(() => {
            const rookieOn = typeof isRookieHudEnabled === 'function' && isRookieHudEnabled();
            const detOpen = !!(typeof rookieDetailsOpen !== 'undefined' && rookieDetailsOpen[pid]);
            const epLabel = rookieOn ? 'Energy Now' : 'Energy Pool';
            const stoneLabel = rookieOn ? 'Stones Ready' : 'Stone Pool';
            const bankBlock = `
              <div class="aaa-res-module space-y-1.5">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-extrabold uppercase tracking-wider text-indigo-300">Energy Bank</span>
                  <span class="mono font-black text-indigo-200">${p.energyBank}<span class="text-slate-500">/18</span></span>
                </div>
                <div class="grid grid-cols-9 gap-0.5">${bankPips}</div>
              </div>`;
            const stoneBankInternals = `
              <div class="flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-slate-800/70">
                <span>Bank <b class="text-slate-200">${p.stoneBank}/8</b></span>
                <span class="${p.stoneBuffer > 0 ? 'px-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 font-extrabold' : 'text-slate-500'}">Buf +${p.stoneBuffer}</span>
              </div>
              <div class="flex items-center justify-between gap-0.5">${stoneBankOrbs}</div>`;
            const orbitBlock = `
              <div class="hud-orbit-box aaa-res-orbit-chamber relative space-y-1.5">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-extrabold uppercase tracking-wider text-sky-300">Orbit <b class="text-white">${p.orbit.length}/8</b></span>
                  <span class="mono text-[9px] flex items-center gap-1">
                    <span class="text-rose-300 font-bold">R${redCount}</span>
                    <span class="text-sky-300 font-bold">B${blueCount}</span>
                    <span class="text-slate-400 font-bold">G${greyCount}</span>
                  </span>
                </div>
                <div class="grid grid-cols-4 gap-1.5 justify-items-center py-0.5">${orbitSlots}</div>
                ${canCashBlue && blueCount > 0 ? '<div class="text-[8.5px] font-bold text-sky-200 bg-sky-500/15 border border-sky-400/35 rounded-md py-0.5 text-center">Click Blue Orb (+1 EP)</div>' : ''}
              </div>`;
            if (!rookieOn) {
              return `
                <div class="hud-ep-box aaa-res-module relative space-y-1.5">
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="font-extrabold uppercase tracking-wider text-cyan-300">${epLabel}</span>
                    <span class="mono font-black text-cyan-200">${p.energyPool}<span class="text-slate-500">/18</span></span>
                  </div>
                  <div class="grid grid-cols-9 gap-0.5">${epPips}</div>
                </div>
                ${bankBlock}
                <div class="aaa-res-module space-y-1.5">
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="font-extrabold uppercase tracking-wider text-emerald-300">EP Regen</span>
                    <span class="mono font-black text-emerald-200">${p.regen}/6 <span class="px-1 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] text-emerald-300">+${nextGain}/rnd</span></span>
                  </div>
                  <div class="flex gap-1">${regenPips}</div>
                </div>
                <div class="hud-stone-box aaa-res-module relative space-y-1.5">
                  <div class="flex items-center justify-between text-[10px]">
                    <span class="font-extrabold uppercase tracking-wider text-slate-200">${stoneLabel}</span>
                    <span class="mono font-black text-white">${p.stonePool}</span>
                  </div>
                  <div class="flex flex-wrap gap-1 min-h-[16px] items-center">${poolOrbs}</div>
                  ${stoneBankInternals}
                </div>
                ${orbitBlock}`;
            }
            return `
              <div class="hud-ep-box aaa-res-module relative space-y-1.5">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-extrabold uppercase tracking-wider text-cyan-300">${epLabel}</span>
                  <span class="mono font-black text-cyan-200">${p.energyPool}<span class="text-slate-500">/18</span></span>
                </div>
                <div class="grid grid-cols-9 gap-0.5">${epPips}</div>
              </div>
              <div class="hud-stone-box aaa-res-module relative space-y-1.5">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-extrabold uppercase tracking-wider text-slate-200">${stoneLabel}</span>
                  <span class="mono font-black text-white">${p.stonePool}</span>
                </div>
                <div class="flex flex-wrap gap-1 min-h-[16px] items-center">${poolOrbs}</div>
              </div>
              <div class="aaa-res-module space-y-1.5">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-extrabold uppercase tracking-wider text-emerald-300">EP Regen</span>
                  <span class="mono font-black text-emerald-200">${p.regen}/6 <span class="px-1 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] text-emerald-300">+${nextGain}/rnd</span></span>
                </div>
                <div class="flex gap-1">${regenPips}</div>
              </div>
              <button type="button" class="td-rookie-details-btn" data-rookie-pid="${pid}" aria-expanded="${detOpen ? 'true' : 'false'}">
                <span>Details (Bank / Orbit)</span>
                <span aria-hidden="true">${detOpen ? '&#9652;' : '&#9662;'}</span>
              </button>
              <div class="td-rookie-details-body ${detOpen ? '' : 'hidden'} space-y-2">
                ${bankBlock}
                <div class="aaa-res-module space-y-1">
                  ${stoneBankInternals}
                </div>
                ${orbitBlock}
              </div>`;
          })()}

          <div class="hud-pilot-box aaa-res-module relative space-y-1.5 text-[9.5px] text-slate-300">
            <div class="flex items-center justify-between gap-1">
              <span class="font-bold text-slate-400 uppercase tracking-wider">Pilot Lv</span>
              <div class="flex items-center gap-1.5">
                <span class="aaa-pilot-pips">${pilotPipsHtml}</span>
                <b class="mono text-amber-300">${curLv}/4</b>
              </div>
            </div>
            <div class="flex items-center justify-between pt-1 border-t border-slate-800/70">
              <span class="font-bold text-slate-400 uppercase tracking-wider">Home Adv</span>
              <b class="${homeBonus ? 'px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[9px]' : 'text-slate-500'}">${homeBonus ? '+1 EP/rnd' : 'None'}</b>
            </div>
          </div>
        `;

        el.querySelectorAll('.mob-vitals-back-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            SFX.play('click');
            if (typeof window.setMobileTab === 'function') window.setMobileTab('board');
          };
        });
        el.querySelectorAll('.td-rookie-details-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            SFX.play('click');
            const rPid = Number(btn.dataset.rookiePid) || pid;
            rookieDetailsOpen[rPid] = !rookieDetailsOpen[rPid];
            renderResourcePanel(pid, elId);
          };
        });
        el.querySelectorAll('.res-smart-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            if (G.activePlayer === pid && !p.isAI && !G.winner) {
              SFX.play('click');
              openResourceSmartMenu(btn, pid, btn.dataset.kind);
            }
          };
        });
      };

      renderPlayerPanel(1, 'p1Sidebar');
      renderPlayerPanel(2, 'p2Sidebar');
      renderResourcePanel(1, 'p1Resources');
      renderResourcePanel(2, 'p2Resources');
      HudFX.applyPanelDeltas(1, 'p1Resources');
      HudFX.applyPanelDeltas(2, 'p2Resources');
    }

    const HudFX = {
      prev: {},
      mobPrev: null,
      matchRef: null,
      reset() {
        this.prev = {};
        this.mobPrev = null;
      },
      snapshot(p) {
        return {
          hp: p.hp,
          ep: p.energyPool,
          bankEp: p.energyBank,
          stonePool: p.stonePool,
          orbit: [...p.orbit],
          lv: getPilotLevel(p)
        };
      },
      spawnPill(container, text, cls) {
        if (!container) return;
        container.style.position = 'relative';
        const pill = document.createElement('span');
        pill.className = `hud-delta-pill ${cls}`;
        pill.textContent = text;
        container.appendChild(pill);
        setTimeout(() => { if (pill.parentNode) pill.remove(); }, 1100);
      },
      applyPanelDeltas(pid, elId) {
        if (EngineBridge.headless || !G || !G.players || !G.players[pid]) return;
        const el = document.getElementById(elId);
        if (!el) return;
        const p = G.players[pid];
        if (this.matchRef !== G) {
          this.reset();
          this.matchRef = G;
        }
        const cur = this.snapshot(p);
        const prev = this.prev[pid];
        this.prev[pid] = cur;
        if (!prev) return;

        if (cur.hp < prev.hp) {
          const ghost = el.querySelector('.hud-hp-ghost');
          const hpLabel = el.querySelector('.hud-hp-text');
          if (ghost) {
            const oldPct = Math.max(0, Math.min(100, (prev.hp / 20) * 100));
            const newPct = Math.max(0, Math.min(100, (cur.hp / 20) * 100));
            ghost.style.transition = 'none';
            ghost.style.width = `${oldPct}%`;
            ghost.offsetWidth;
            setTimeout(() => {
              ghost.style.transition = 'width 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
              ghost.style.width = `${newPct}%`;
            }, 220);
          }
          if (hpLabel) {
            hpLabel.classList.add('text-rose-200', 'scale-110');
            setTimeout(() => hpLabel.classList.remove('text-rose-200', 'scale-110'), 420);
          }
          const hpBox = el.querySelector('.hud-hp-wrap');
          this.spawnPill(hpBox, `-${prev.hp - cur.hp} HP`, 'bg-rose-900/95 text-rose-100 border border-rose-400');
        }

        if (cur.ep !== prev.ep) {
          const epBox = el.querySelector('.hud-ep-box');
          const diff = cur.ep - prev.ep;
          if (epBox) {
            epBox.classList.add(diff > 0 ? 'hud-flash-cyan' : 'hud-flash-rose');
            this.spawnPill(epBox, diff > 0 ? `+${diff} EP` : `${diff} EP`, diff > 0 ? 'bg-cyan-900/95 text-cyan-100 border border-cyan-400' : 'bg-slate-800/95 text-rose-200 border border-rose-400/60');
          }
        }

        if (cur.stonePool > prev.stonePool) {
          const stBox = el.querySelector('.hud-stone-box');
          const diff = cur.stonePool - prev.stonePool;
          if (stBox) {
            stBox.classList.add('hud-flash-amber');
            this.spawnPill(stBox, `+${diff} Stone`, 'bg-amber-900/95 text-amber-100 border border-amber-400');
          }
        }

        const orbitBox = el.querySelector('.hud-orbit-box');
        if (orbitBox) {
          const orbs = orbitBox.querySelectorAll('.hud-orbit-slot');
          let added = 0;
          for (let i = 0; i < cur.orbit.length; i++) {
            if (prev.orbit[i] !== cur.orbit[i]) {
              added++;
              if (orbs[i]) orbs[i].classList.add('hud-orb-pop');
            }
          }
          if (added > 0 && cur.orbit.length >= prev.orbit.length) {
            orbitBox.classList.add('hud-flash-amber');
            this.spawnPill(orbitBox, `+${added} Orbit`, 'bg-amber-900/95 text-amber-100 border border-amber-400');
          }
        }

        if (cur.lv > prev.lv) {
          const lvBox = el.querySelector('.hud-pilot-box');
          if (lvBox) {
            lvBox.classList.add('hud-flash-amber');
            this.spawnPill(lvBox, `Lv ${cur.lv}!`, 'bg-amber-500 text-slate-950 border border-amber-200');
          }
        }
      },
      applyMobileDeltas(curP) {
        if (EngineBridge.headless || !curP) return;
        const p1El = document.getElementById('mobileP1Strip');
        if (!p1El) return;
        const cur = this.snapshot(curP);
        if (!this.mobPrev) this.mobPrev = {};
        const prev = this.mobPrev[curP.id];
        this.mobPrev[curP.id] = cur;
        if (!prev) return;
        if (cur.hp < prev.hp) {
          const ghost = p1El.querySelector('.hud-hp-ghost');
          if (ghost) {
            const oldPct = Math.max(0, Math.min(100, (prev.hp / 20) * 100));
            const newPct = Math.max(0, Math.min(100, (cur.hp / 20) * 100));
            ghost.style.transition = 'none';
            ghost.style.width = `${oldPct}%`;
            ghost.offsetWidth;
            setTimeout(() => {
              ghost.style.transition = 'width 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
              ghost.style.width = `${newPct}%`;
            }, 220);
          }
        }
        if (cur.ep > prev.ep) {
          this.spawnPill(p1El.firstElementChild, `+${cur.ep - prev.ep} EP`, 'bg-cyan-900/95 text-cyan-100 border border-cyan-400');
        } else if (cur.orbit.length > prev.orbit.length) {
          this.spawnPill(p1El.firstElementChild, `+Orbit`, 'bg-amber-900/95 text-amber-100 border border-amber-400');
        }
      }
    };


    // =========================================================================
    // GUIDED FIRST MATCH (OVERLAY-ONLY COACH — ZERO BOARD/HUD RESIZING)
    // =========================================================================
    const GUIDED_BEATS = [
      { title: 'Live Coach Active', goal: 'Follow each step to beat Pip Vance!', why: 'The live coach watches the board and recommends your best next move every turn until you win.', check: () => false }
    ];

    function getRookieTurn1Cue() {
      if (!G || !G.isRookieMatch || G.winner || G.activePlayer !== 1 || G.round !== 1) return null;
      const p1 = G.players && G.players[1];
      if (!p1) return null;
      if (G.platforms.some(pl => pl.owner === 1)) return null;
      const eqBays = getEquippedBays(p1);
      if (eqBays.length === 0) {
        const hasAffCircle = p1.hand.some(bp => bp.shape === 'circle' && p1.energyPool >= bp.stars && p1.dock.some(b => b.shape === 'circle' && b.status === 'empty'));
        if (hasAffCircle) return 'equip';
      }
      const hasGrey = Object.values(G.nodes || {}).some(n => n && n.type === 'grey' && n.owner === 1);
      if (eqBays.length > 0 && !hasGrey && (p1.stonePool > 0 || countOrbit(p1, 'grey') > 0) && p1.energyPool >= 2) {
        return 'stone';
      }
      if (eqBays.length > 0 && hasGrey) {
        for (const bay of eqBays) {
          const bp = bay.blueprint;
          if (!bp) continue;
          for (let rr = 1; rr < 6; rr++) {
            for (let cc = 0; cc < 4; cc++) {
              if (canSummonAt(p1, bp, rr, cc) && p1.energyPool >= getSummonCost(p1, bp, rr, cc, G)) {
                return 'summon';
              }
            }
          }
        }
      }
      return null;
    }

    function computeGuidedAdvice() {
      const p1 = G && G.players ? G.players[1] : null;
      const p2 = G && G.players ? G.players[2] : null;
      if (!p1 || !p2) return null;
      const sName = (n) => (n || 'Unit').replace(/\s*\([^)]*\)/, '');
      const redCount = countOrbit(p1, 'red');
      const blueCount = countOrbit(p1, 'blue');
      const curLv = getPilotLevel(p1);
      const myPlats = G.platforms.filter(pl => pl.owner === 1);
      const enemyPlats = G.platforms.filter(pl => pl.owner === 2);
      const hasBlueFallback = !p1.cashedBlueThisTurn && blueCount > 0;
      const wantsMeditate = (p1.regen < 6) || (p1.orbit.length < 8 && blueCount < 2 && p1.energyBank > 0);
      // Reserve 1 EP for Orbital Meditation whenever Regen/Orbit needs building and no Blue Orb safety net exists
      const medReserve = (wantsMeditate && !hasBlueFallback) ? 1 : 0;
      const spendableEP = Math.max(0, p1.energyPool - medReserve);

      // 1. Incoming Defense Reaction
      if (G.pendingReaction && G.pendingReaction.defender && G.pendingReaction.defender.id === 1) {
        const rx = G.pendingReaction;
        return {
          badge: `ROUND ${G.round} • DEFEND!`,
          title: 'Block the Incoming Attack',
          goal: `Tap Defend (${rx.defCost || 1} EP) to roll defense dice and protect ${sName(rx.targetPlat.name)}!`,
          why: 'Spending EP to roll defense dice (3–4 blocks 1 hit) keeps your platform alive and shields your Hero from ejection damage.'
        };
      }

      // 2. Opponent Turn
      if (G.activePlayer !== 1) {
        return {
          badge: `ROUND ${G.round} • PIP'S TURN`,
          title: "Watch Pip's Move",
          goal: G.isRookieMatch
            ? 'Pip is acting. Stay ready to tap Defend if Pip attacks your Circle!'
            : 'Pip is acting. Stay ready to tap Defend or Telepacatch if Pip attacks!',
          why: G.isRookieMatch
            ? 'Keeping 1–2 EP in reserve lets you roll defense dice to protect your platforms.'
            : 'Keeping a couple EP in reserve lets you react to Pip’s attacks or contest Red Telepastones.'
        };
      }

      // 3. Active targeting mode
      if (G.actionMode) {
        const mt = G.actionMode.type;
        if (mt === 'summon') return { badge: `ROUND ${G.round} • DEPLOY`, title: 'Choose Summon Square', goal: 'Tap any glowing square to deploy your platform onto the board.', why: 'Summoning closer to the center saves movement EP later; summoning near your Hero keeps the cost low.' };
        if (mt === 'attack' || mt === 'obliteration_beam' || mt === 'pds') return { badge: `ROUND ${G.round} • ATTACK`, title: 'Pick Your Target', goal: 'Tap a red-highlighted enemy unit or Hero (H2) to fire!', why: 'Attack dice score hits on 3–4. Eliminating enemy units or damaging H2 moves you closer to a KO win.' };
        if (mt === 'move_platform' || mt === 'move_hero') return {
          badge: `ROUND ${G.round} • MOVE`,
          title: 'Pick Destination',
          goal: 'Tap a glowing square closer to the center or enemy side.',
          why: G.isRookieMatch
            ? 'Controlling the middle rows puts your Circles in attack range of Pip’s units and Hero (H2).'
            : 'Controlling the middle rows puts you in range of Red Telepastones and Pip’s Hero.'
        };
        if (mt === 'play_stone') return {
          badge: `ROUND ${G.round} • STONE`,
          title: 'Place Summoning Stone',
          goal: 'Tap a glowing corner dot near your Hero to drop a Grey Stone.',
          why: G.isRookieMatch
            ? 'Circles need 1 touching Grey Stone on any corner of the square to deploy.'
            : 'Circles need 1 touching stone, Squares need 2, and Rectangles need 3.'
        };
        if (mt === 'absorb_telepa') return { badge: `ROUND ${G.round} • ABSORB`, title: 'Absorb Red Stone', goal: 'Tap the glowing Red Telepastone to pull it into your Orbit.', why: 'Each Red Stone grants +2 EP/round, raises your Pilot Level, and 8 Red Stones wins the match immediately!' };
        if (mt === 'telepathrow_target') return { badge: `ROUND ${G.round} • THROW`, title: 'Aim Telepathrow', goal: 'Tap an enemy unit or Hero (H2) to launch your Red Stone!', why: 'Telepathrow deals Force minus Distance damage from afar.' };
      }

      // 3b. Rookie Match Turn-1 Guided Spotlight (Equip -> Grey Stone -> Summon)
      const rookieCue = getRookieTurn1Cue();
      if (rookieCue === 'equip') {
        const eqBp = p1.hand.find(bp => bp.shape === 'circle' && p1.energyPool >= bp.stars) || p1.hand[0];
        const eqBay = p1.dock.find(b => b.shape === 'circle' && b.status === 'empty');
        if (eqBp) {
          return {
            badge: 'TURN 1 • STEP 1/3',
            title: `Equip ${sName(eqBp.name)}`,
            goal: `Tap Equip (${eqBp.stars} EP) on ${sName(eqBp.name)} in your Hand to load it into Dock Bay ${eqBay ? eqBay.id : 'C1'}.`,
            why: 'Every platform starts in your Hand—equipping it into a matching Dock bay readies it for deployment.'
          };
        }
      } else if (rookieCue === 'stone') {
        return {
          badge: 'TURN 1 • STEP 2/3',
          title: 'Place a Grey Summoning Stone',
          goal: 'Tap a glowing corner dot next to your Hero → Place Stone to create a launch pad.',
          why: 'Circles need 1 touching Grey Stone on a corner of the target square before you can summon them.'
        };
      } else if (rookieCue === 'summon') {
        const bay = getEquippedBays(p1)[0];
        if (bay && bay.blueprint) {
          return {
            badge: 'TURN 1 • STEP 3/3',
            title: `Deploy ${sName(bay.blueprint.name)}`,
            goal: `Tap Summon on ${sName(bay.blueprint.name)} (${bay.id}) in your Dock → tap a glowing square touching your Grey Stone!`,
            why: 'Deploying onto the arena lets you attack Pip’s units and Hero (H2) to win by KO.'
          };
        }
      }

      // 4. Immediate Win Opportunities
      if (redCount >= 7) {
        const redEntry = Object.entries(G.nodes).find(([k, v]) => {
          if (v.type !== 'red') return false;
          const [nr, nc] = k.split(',').map(Number);
          return p1.energyPool >= 1 + spaceToNodeDist(p1.hero.row, p1.hero.col, nr, nc);
        });
        if (redEntry) {
          const [nr, nc] = redEntry[0].split(',').map(Number);
          return {
            badge: `ROUND ${G.round} • MATCH POINT`,
            title: 'Win With 8 Red Stones!',
            goal: `Tap the Red Stone at (${nr},${nc}) → Absorb Stone to hit 8 Red Stones and WIN!`,
            why: 'Collecting 8 Red Telepastones in your Orbit wins the match immediately.'
          };
        }
      }
      for (const pl of myPlats) {
        if (!canUsePlatAction(p1, pl)) continue;
        const scost = SHAPE_COST[pl.shape];
        if (p1.energyPool >= scost && platDist(pl, p2.hero.row, p2.hero.col) <= getEffectiveRange(pl, G) && p2.hp <= Math.max(4, pl.atk)) {
          return {
            badge: `ROUND ${G.round} • KNOCKOUT!`,
            title: 'Go for the Knockout!',
            goal: `Tap ${sName(pl.name)} → Attack → tap Pip's Hero (H2, ${p2.hp} HP) to finish the match!`,
            why: 'Dropping Pip’s Hero to 0 HP wins the game right away.'
          };
        }
      }

      // 5. 0 EP Blue Orb Rescue & Low EP Meditate
      if (p1.energyPool === 0) {
        if (!p1.cashedBlueThisTurn && countOrbit(p1, 'blue') > 0) {
          return {
            badge: `ROUND ${G.round} • 0 EP RESCUE`,
            title: 'Auto-Cash Blue → Orbital Meditate',
            goal: 'You’re at 0 EP! Tap End Turn ▾ → Orbital Meditate—it will auto-cash 1 Blue Orb (+1 EP) and meditate in one tap.',
            why: 'Having a Blue Stone in Orbit saves you from passing empty-handed at 0 EP.',
            pulseEndTurn: true
          };
        }
        return {
          badge: `ROUND ${G.round} • END TURN`,
          title: 'Pass to Refill Energy',
          goal: 'You’re out of EP. Tap End Turn ▾ → Pass to recharge for the next round.',
          why: G.isRookieMatch ? 'Once both players pass, Cleanup refills your EP Pool using your Regen so you can act again.' : 'Once both players pass, Cleanup refills your EP Pool using your Regen plus +2 EP per Red Stone.'
        };
      }

      if (p1.energyPool === 1 && wantsMeditate) {
        const nextRegen = Math.min(6, (p1.regen || 0) + 1);
        return {
          badge: `ROUND ${G.round} • ECONOMY`,
          title: p1.cashedBlueThisTurn ? 'Orbital Meditate Now!' : 'Save 1 EP → Orbital Meditate!',
          goal: `Stop at 1 EP! Tap End Turn ▾ → Orbital Meditate (1 EP) to bank a Blue Orb & build Regen (${p1.regen}→${nextRegen}).`,
          why: 'Key habit: never burn your last 1 EP without a Blue Orb in Orbit! Orbital Meditation restores +1 Regen and banks a Blue Stone as your 0-EP safety net.',
          pulseEndTurn: true
        };
      }

      // 6. Absorb an Affordable Unprotected Red Stone
      if (p1.orbit.length < 8) {
        const oppHomeProtected = hasHomeBaseAdvantage(p2);
        const redEntries = Object.entries(G.nodes).filter(([k, v]) => {
          if (v.type !== 'red') return false;
          const [nr] = k.split(',').map(Number);
          return !(oppHomeProtected && (nr === 0 || nr === 1));
        }).map(([k]) => {
          const [nr, nc] = k.split(',').map(Number);
          return { nr, nc, cost: 1 + spaceToNodeDist(p1.hero.row, p1.hero.col, nr, nc) };
        }).filter(x => x.cost <= p1.energyPool).sort((a, b) => a.cost - b.cost);
        if (redEntries.length > 0) {
          const best = redEntries[0];
          return {
            badge: `ROUND ${G.round} • ORBIT ${p1.orbit.length}/8`,
            title: 'Capture a Red Stone',
            goal: `Tap the Red Stone at (${best.nr},${best.nc}) → Absorb Stone (${best.cost} EP).`,
            why: `Red Stones give +2 EP every round, raise your Pilot Level (currently Lv ${curLv}), and 8 Red Stones wins the match.`
          };
        }
      }

      // 7. Attack an Enemy in Range (respecting 1 EP meditation reserve unless lethal)
      for (const pl of myPlats) {
        if (!canUsePlatAction(p1, pl)) continue;
        const scost = SHAPE_COST[pl.shape];
        if (spendableEP < scost) continue;
        const effRange = getEffectiveRange(pl, G);
        const adjEnemy = enemyPlats.find(ep => platDist(pl, ep.row, ep.col) <= effRange);
        if (adjEnemy) {
          return {
            badge: `ROUND ${G.round} • COMBAT`,
            title: `Attack ${sName(adjEnemy.name)}`,
            goal: `Tap ${sName(pl.name)} → Attack (${scost} EP) → tap ${sName(adjEnemy.name)} (${adjEnemy.hp} HP).`,
            why: 'Clearing Pip’s units protects your board control and drains Pip’s EP if they spend energy to defend.'
          };
        }
        if (platDist(pl, p2.hero.row, p2.hero.col) <= effRange) {
          return {
            badge: `ROUND ${G.round} • DIRECT HIT`,
            title: "Strike Pip's Hero!",
            goal: `Tap ${sName(pl.name)} → Attack (${scost} EP) → tap Pip's Hero (H2, ${p2.hp} HP).`,
            why: 'Direct Hero hits pressure Pip toward 0 HP and force defensive reactions.'
          };
        }
      }

      // 8. Summon an Equipped Dock Unit (respecting 1 EP meditation reserve)
      for (const bay of getEquippedBays(p1)) {
        const bp = bay.blueprint;
        if (curLv < SHAPE_PILOT_REQ[bp.shape]) continue;
        for (let rr = 1; rr < 6; rr++) {
          for (let cc = 0; cc < 4; cc++) {
            if (canSummonAt(p1, bp, rr, cc) && spendableEP >= getSummonCost(p1, bp, rr, cc, G)) {
              return {
                badge: `ROUND ${G.round} • DEPLOY`,
                title: `Summon ${sName(bp.name)}`,
                goal: `Tap Summon on ${sName(bp.name)} (${bay.id}) in your Dock → tap a glowing square.`,
                why: 'Putting more platforms on the board gives you extra attacks, shields, and territory control.'
              };
            }
          }
        }
      }

      // 9. Mount an Adjacent Friendly Platform if Hero is Unmounted (only with spare EP beyond meditate reserve)
      const ridingAny = myPlats.some(pl => isHeroRiding(p1, pl));
      if (!ridingAny && spendableEP >= 1) {
        const adjPlat = myPlats.find(pl => platDist(pl, p1.hero.row, p1.hero.col) === 1);
        if (adjPlat) {
          return {
            badge: `ROUND ${G.round} • PILOT`,
            title: `Pilot ${sName(adjPlat.name)}`,
            goal: `Tap ${sName(adjPlat.name)} → Mount Platform (1 EP) to ride inside it.`,
            why: 'Piloting shields your Hero from direct attacks and lets your Hero move safely with the platform.'
          };
        }
      }

      // 10. Equip an Affordable Blueprint from Hand (respecting meditate reserve, max 1 queued if already on board)
      const curEqCount = getEquippedBays(p1).length;
      if (myPlats.length === 0 || curEqCount === 0) {
        for (const bp of p1.hand) {
          const emptyBay = p1.dock.find(b => b.shape === bp.shape && b.status === 'empty');
          if (emptyBay && curLv >= SHAPE_PILOT_REQ[bp.shape] && spendableEP >= bp.stars) {
          return {
            badge: `ROUND ${G.round} • EQUIP`,
            title: `Equip ${sName(bp.name)}`,
            goal: `Tap Equip (${bp.stars} EP) on ${sName(bp.name)} in your Hand to load it into Dock Bay ${emptyBay.id}.`,
            why: 'Blueprints must be equipped into a matching Dock bay before you can summon them onto the board.'
          };
          }
        }
      }

      // 11. Place a Summoning Stone if Equipped Unit Needs Stones (respecting meditate reserve)
      if (getEquippedBays(p1).length > 0 && (p1.stonePool > 0 || countOrbit(p1, 'grey') > 0) && spendableEP >= 2) {
        return {
          badge: `ROUND ${G.round} • STONE`,
          title: 'Place a Summoning Stone',
          goal: 'Tap an empty corner dot near your Hero → Place Stone so you can summon your equipped unit.',
          why: G.isRookieMatch ? 'Circles need 1 touching Grey Stone on any corner of the square to deploy.' : 'Circles need 1 touching stone, Squares need 2, and Rectangles need 3 to deploy.'
        };
      }

      // 12. Advance a Platform Forward (respecting meditate reserve)
      for (const pl of myPlats) {
        if (!canUsePlatAction(p1, pl)) continue;
        const scost = SHAPE_COST[pl.shape];
        if (spendableEP >= scost && pl.row > 1) {
          return {
            badge: `ROUND ${G.round} • ADVANCE`,
            title: `Advance ${sName(pl.name)}`,
            goal: `Tap ${sName(pl.name)} → Move (${scost} EP) forward toward Pip’s side of the board.`,
            why: G.isRookieMatch ? 'Moving forward brings your platforms into attack range of Pip’s units and Hero (H2).' : 'Moving forward brings your platforms into attack range of Pip’s units, center Red Stones, and Hero H2.'
          };
        }
      }

      // 13. Draw a Blueprint if Hand Has Room & Plenty of Spare EP
      if (p1.hand.length < getHandCap(p1) && (p1.deck.length > 0 || p1.discard.length > 0) && spendableEP >= 3) {
        return {
          badge: `ROUND ${G.round} • DRAW`,
          title: 'Draw a Blueprint',
          goal: 'Tap Draw (1 EP) above your Hand to find new platforms to equip.',
          why: `Keeping your Hand stocked (${p1.hand.length}/${getHandCap(p1)}) gives you more options as your Pilot Level rises.`
        };
      }

      // 14. End Turn / Meditate to Recharge
      if (p1.energyPool >= 1) {
        const nextRegen = Math.min(6, (p1.regen || 0) + 1);
        return {
          badge: `ROUND ${G.round} • ECONOMY`,
          title: 'Close Round With Orbital Meditate',
          goal: `Tap End Turn ▾ → Orbital Meditate (1 EP) to boost Regen (${p1.regen}→${nextRegen}) and bank a Blue Orb for Round ${G.round + 1}.`,
          why: 'Closing your round with Orbital Meditation instead of draining to 0 EP keeps your Regen high and builds your Blue Orb safety net.',
          pulseEndTurn: true
        };
      }

      return {
        badge: `ROUND ${G.round} • END TURN`,
        title: 'Wrap Up Your Turn',
        goal: 'Tap End Turn ▾ → Pass to move to the next round.',
        why: 'Passing ends your actions for this round so your EP Pool can refill in Cleanup.'
      };
    }

    function startGuidedMatch() {
      const pip = (typeof AI_PERSONALITIES !== 'undefined' && AI_PERSONALITIES.find(p => p.id === 'pip_vance')) || {
        id: 'pip_vance', name: 'Pip "Spark" Vance', tier: 'easy', archetype: 'swarm_commander', blueOrbPolicy: 'eager', fsmProfileId: 'pip_vance'
      };
      if (typeof document !== 'undefined') {
        const sm = document.getElementById('startMenuOverlay');
        if (sm) sm.classList.add('hidden');
        const qo = document.getElementById('quitOverlay');
        if (qo) qo.classList.add('hidden');
      }
      initGame(true, 'easy', false, 'easy', 'easy', { 2: pip });
      G.initiative = 1;
      G.activePlayer = 1;
      UIState.menuPaused = false;
      G.isGuidedMatch = true;
      G.wasGuidedMatch = true;
      G.guidedBeat = 0;
      G.guidedMinimized = false;
      G.guidedShowWhy = false;

      // Guarantee beginner-friendly Circle opening hand
      const p1 = G.players[1];
      const vanguardBp = BLUEPRINTS.find(b => b.id === 'vanguard');
      if (vanguardBp) {
        p1.hand = [
          { ...vanguardBp, uid: 'guided_vg_1' },
          { ...vanguardBp, uid: 'guided_vg_2' },
          ...p1.hand.filter(c => c.shape === 'circle').slice(0, 1)
        ];
      }
      // Place a reachable Red Telepastone right next to P1 Hero for a strong opening
      G.nodes['5,1'] = { type: 'red', owner: 0 };
      // Place one gentle 1-HP enemy Vanguard so early combat is immediately accessible
      if (vanguardBp) {
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, bpId: vanguardBp.id, name: vanguardBp.name,
          stars: vanguardBp.stars, shape: vanguardBp.shape, hp: 1, maxHp: 1,
          move: vanguardBp.move, range: vanguardBp.range, atk: vanguardBp.atk,
          atkBonus: 0, def: vanguardBp.def, armor: 0, pierce: false, explosive: false,
          row: 2, col: 1, backRow: null, backCol: null,
          actionsLeft: 1, maxActions: 1, usedThisRound: false, actionsUsedThisRound: 0
        });
      }

      addLog('Guided Playthrough started vs. Pip "Spark" Vance! Your live coach will guide you turn-by-turn all the way to victory.', 'text-emerald-300 font-bold');
      render();
    }

    // 10-HP Rookie Match vs. Pip Vance (Circles only, KO victory)
    function startRookieMatch() {
      const pip = (typeof AI_PERSONALITIES !== 'undefined' && AI_PERSONALITIES.find(p => p.id === 'pip_vance')) || {
        id: 'pip_vance', name: 'Pip "Spark" Vance', tier: 'easy', archetype: 'swarm_commander', blueOrbPolicy: 'eager', fsmProfileId: 'pip_vance'
      };
      if (typeof document !== 'undefined') {
        const sm = document.getElementById('startMenuOverlay');
        if (sm) sm.classList.add('hidden');
        const qo = document.getElementById('quitOverlay');
        if (qo) qo.classList.add('hidden');
        const tb = document.getElementById('tutorialBanner');
        if (tb) tb.classList.add('hidden');
      }
      if (typeof closeModal === 'function') closeModal();
      initGame(true, 'easy', false, 'easy', 'easy', { 2: pip });
      G.initiative = 1;
      G.activePlayer = 1;
      UIState.menuPaused = false;
      G.isRookieMatch = true;
      G.isGuidedMatch = true;
      G.wasGuidedMatch = true;
      G.guidedBeat = 0;
      G.guidedMinimized = false;
      G.guidedShowWhy = false;

      const circleBps = (typeof BLUEPRINTS !== 'undefined' ? BLUEPRINTS.filter(b => b.shape === 'circle') : []);
      const vanguardBp = BLUEPRINTS.find(b => b.id === 'vanguard') || circleBps[0];
      [G.players[1], G.players[2]].forEach((pl, idx) => {
        if (!pl) return;
        pl.hp = 10;
        pl.maxHp = 10;
        if (circleBps.length) {
          pl.deck = circleBps.concat(circleBps).map((b, i) => ({ ...b, uid: `rookie_${idx + 1}_${i}` }));
          pl.hand = [
            { ...(vanguardBp || circleBps[0]), uid: `rookie_h_${idx + 1}_0` },
            { ...(circleBps[1] || vanguardBp || circleBps[0]), uid: `rookie_h_${idx + 1}_1` },
            { ...(circleBps[2] || vanguardBp || circleBps[0]), uid: `rookie_h_${idx + 1}_2` }
          ];
        }
      });
      G.nodes = {};
      addLog('10-HP Rookie Match started vs. Pip "Spark" Vance! Circles only — reduce Pip to 0 HP to win!', 'text-emerald-300 font-bold');
      const badge = document.getElementById('activeModeBadge');
      if (badge) badge.textContent = 'Mode: Rookie Match (10 HP)';
      render();
    }
    window.startRookieMatch = startRookieMatch;

    function renderGuidedOverlay() {
      if (typeof document === 'undefined') return;
      const el = document.getElementById('guidedOverlay');
      if (!el) return;
      if (!G || !G.isGuidedMatch || G.winner || (typeof UIState !== 'undefined' && UIState.introPaused)) {
        el.classList.add('hidden');
        return;
      }
      const advice = computeGuidedAdvice();
      if (!advice) { el.classList.add('hidden'); return; }
      el.classList.remove('hidden');
      const badge = document.getElementById('guidedBeatBadge');
      const title = document.getElementById('guidedTitle');
      const goal = document.getElementById('guidedGoal');
      const body = document.getElementById('guidedBody');
      const whyBox = document.getElementById('guidedWhyBox');
      const minBtn = document.getElementById('guidedMinBtn');
      const nextBtn = document.getElementById('guidedNextBtn');
      if (badge) badge.textContent = advice.badge;
      if (title) title.textContent = advice.title;
      if (goal) goal.textContent = advice.goal;
      if (body) body.classList.toggle('hidden', !!G.guidedMinimized);
      if (minBtn) minBtn.textContent = G.guidedMinimized ? '+' : '−';
      if (whyBox) {
        whyBox.textContent = advice.why;
        whyBox.classList.toggle('hidden', !G.guidedShowWhy);
      }
      if (nextBtn) nextBtn.classList.add('hidden');
      const passBtn = document.getElementById('passTurnBtn');
      if (passBtn && !passBtn.disabled) {
        passBtn.classList.toggle('tutorial-pulse', !!advice.pulseEndTurn);
      }
    }

    function render() {
      if (EngineBridge.headless) { EngineBridge.emit('render', null); return; }
      renderDashboards();
      renderSidebars();
      renderBoard();
      renderActions();
      renderLog();
      renderBanner();
      if (typeof renderTutorialBanner === 'function') {
        renderTutorialBanner();
        if (G && G.isTutorial) checkTutorialProgress();
      }
      if (typeof renderGuidedOverlay === 'function') renderGuidedOverlay();
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterRender)) {
        for (const fn of TDHooks.afterRender) { try { fn(); } catch (e) {} }
      }
    }

    function renderBanner() {
      const isNodeMode = G.actionMode && ['play_stone', 'absorb_telepa', 'telepathrow_pick_node', 'kinetic_siphon'].includes(G.actionMode.type);
      if (document.body && document.body.classList) document.body.classList.toggle('node-target-mode', !!isNodeMode);
      document.getElementById('roundBadge').textContent = `ROUND ${G.round}`;
      const initBadgeEl = document.getElementById('initBadge');
      if (initBadgeEl) {
        const initId = G.initiative || 1;
        initBadgeEl.textContent = `1ST: P${initId}`;
        initBadgeEl.title = `Initiative Token: Player ${initId} goes first this round`;
        initBadgeEl.className = initId === 1
          ? 'mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold text-[10px] shrink-0 whitespace-nowrap'
          : 'mono px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-purple-200 font-extrabold text-[10px] shrink-0 whitespace-nowrap';
      }
      const p = G.players[G.activePlayer];
      const ind = document.getElementById('turnIndicator');
      ind.textContent = G.winner ? (G.winner.pid === 0 ? 'Match Draw!' : `${G.players[G.winner.pid].name} Wins!`) : `${p.name}'s Turn`;
      ind.className = p.id === 1 ? 'font-bold text-amber-300' : 'font-bold text-purple-300';
      const p1WingEl = document.getElementById('p1Wing');
      const p2WingEl = document.getElementById('p2Wing');
      if (p1WingEl && p2WingEl) {
        const hasWinner = !!G.winner;
        p1WingEl.classList.toggle('wing-active', !hasWinner && G.activePlayer === 1);
        p1WingEl.classList.toggle('wing-inactive', !hasWinner && G.activePlayer === 2);
        p2WingEl.classList.toggle('wing-active', !hasWinner && G.activePlayer === 2);
        p2WingEl.classList.toggle('wing-inactive', !hasWinner && G.activePlayer === 1);
      }
      const hintEl = document.getElementById('modeHint');
      if (hintEl) {
        if (p.isAI && !G.winner) {
          hintEl.textContent = `${p.name} is thinking...`;
          hintEl.className = 'text-purple-300 text-[11px] hidden sm:inline truncate whitespace-nowrap';
        } else if (G.actionMode && !G.winner) {
          const m = G.actionMode;
          const modePrompts = {
            move_hero: 'Move Hero: Tap an adjacent highlighted tile (1 EP).',
            play_stone: 'Place Stone: Tap an empty corner node.',
            summon: 'Summon: Tap a glowing tile touching enough Stones.',
            summon_orient: 'Rectangle: Rotate or Confirm orientation above.',
            move_platform: isPendingHangarLaunch(p.id) ? 'Hangar Launch (0 EP): Tap a highlighted destination tile to end turn.' : 'Move Platform: Tap a highlighted destination tile.',
            attack: isPendingHangarLaunch(p.id) ? 'Hangar Launch (0 EP): Tap a red-highlighted enemy target to end turn.' : 'Attack: Tap a red-highlighted enemy target in range.',
            hangar_launch: 'Hangar Launch (3 EP): Tap an adjacent friendly Circle or Square with a legal Move or Attack.',
            blitz: m.moved ? 'Blitz (2/2): Tap an enemy target to attack.' : 'Blitz (1/2): Tap a highlighted tile to move (2 EP).',
            mortar: 'Shrapnel Mortar: Tap a tile at distance 2 (3 EP).',
            pds: 'Defense Swarm: Tap an adjacent enemy target (2 EP).',
            obliteration_beam: 'Obliteration Beam: Tap the enemy Hero in range.',
            absorb_telepa: 'Absorb Stone: Tap a highlighted Red Telepastone.',
            telepathrow_pick_node: 'Telepathrow (1/2): Tap a Red Telepastone on the board.',
            telepathrow_target: 'Telepathrow (2/2): Tap an enemy unit or Hero to strike.',
            kinetic_siphon: 'Kinetic Siphon: Tap a Red Telepastone within distance 2.'
          };
          hintEl.textContent = modePrompts[m.type] || 'Select a highlighted target on the board.';
          hintEl.className = 'text-cyan-300 font-semibold text-[11px] hidden sm:inline truncate whitespace-nowrap';
        } else if (isPendingHangarLaunch(p.id) && !G.winner) {
          const lp = G.platforms.find(x => x.id === G.pendingHangarLaunch.platId);
          hintEl.textContent = `Hangar Launch: Choose 0 EP Move or Attack for ${lp ? lp.name.replace(/\s*\([^)]*\)/, '') : 'launched unit'} to end turn.`;
          hintEl.className = 'text-cyan-300 font-semibold text-[11px] hidden sm:inline truncate whitespace-nowrap';
        } else {
          hintEl.textContent = 'Tap a unit, tile, or node to act.';
          hintEl.className = 'text-slate-400 hidden sm:inline text-[11px] truncate whitespace-nowrap';
        }
      }
      const specBar = document.getElementById('spectatorBar');
      if (specBar) {
        specBar.classList.toggle('hidden', !G.aiVsAI);
        if (G.aiVsAI) {
          const lbl = document.getElementById('specMatchLabel');
          if (lbl) {
            if (G.rankedSpectate && window.RankedLadder && typeof window.RankedLadder.getSpectatorBannerText === 'function') {
              lbl.textContent = window.RankedLadder.getSpectatorBannerText(G.rankedSpectate);
            } else {
              lbl.textContent = `${G.players[1].name} vs ${G.players[2].name}`;
            }
          }
          const pBtn = document.getElementById('specPauseBtn');
          const sBtn = document.getElementById('specStepBtn');
          if (pBtn) pBtn.textContent = G.spectatorPaused ? 'Resume' : 'Pause';
          if (sBtn) sBtn.disabled = !G.spectatorPaused || !!G.winner;
        }
      }
      if (typeof syncThreatToggleBtn === 'function') syncThreatToggleBtn();
      if (typeof syncUndoStepBtn === 'function') syncUndoStepBtn();
      const _stepBackEl = document.getElementById('stepBackBtn');
      if (_stepBackEl) {
        const _m = G.actionMode;
        const _canStepBack = !!(_m && (_m.type === 'telepathrow_target' || _m.type === 'summon_orient' || _m.type === 'mortar'));
        _stepBackEl.classList.toggle('hidden', !_canStepBack);
        if (_canStepBack) {
          _stepBackEl.textContent = _m.type === 'telepathrow_target'
            ? (_m.fromOrbit ? '← Change Force' : '← Pick Node')
            : (_m.type === 'summon_orient' ? '← Move Tile' : '← Unit Menu');
        }
      }
      document.getElementById('cancelActionBtn').classList.toggle('hidden', !G.actionMode);
      const mobTabP1 = document.getElementById('mobTabP1');
      if (mobTabP1) {
        const _curMobTab = document.getElementById('desktopMainGrid') ? document.getElementById('desktopMainGrid').dataset.mobileTab : 'board';
        const _tMobStep = G.isTutorial ? getTutorialStepId() : null;
        const _rookieMobCue = typeof getRookieTurn1Cue === 'function' ? getRookieTurn1Cue() : null;
        const _tNeedP1Tab = _tMobStep === 'summon_platform' || (_tMobStep === 'place_stones_square' && hasTutorialSquareSummonSpot(G.players[1])) || (_tMobStep === 'cash_blue_meditate' && G.players[1] && G.players[1].energyPool === 0) || _rookieMobCue === 'equip' || _rookieMobCue === 'summon';
        mobTabP1.classList.toggle('tutorial-pulse', !!(_tNeedP1Tab && document.body.classList.contains('mobile-mode') && _curMobTab !== 'p1' && !(G.actionMode && G.actionMode.type === 'summon')));
      }
      const passBtnEl = document.getElementById('passTurnBtn');
      passBtnEl.disabled = !!G.winner || p.isAI || isPendingHangarLaunch(p.id) || (G.isTutorial && !isTutorialActionAllowed('end_turn'));
      const _tEndStep = G.isTutorial ? getTutorialStepId() : null;
      passBtnEl.classList.toggle('tutorial-pulse', !!((_tEndStep === 'meditate' || (_tEndStep === 'cash_blue_meditate' && p.energyPool >= 1)) && !passBtnEl.disabled));
      const m1 = document.getElementById('mobP1Stats');
      const m2 = document.getElementById('mobP2Stats');
      if (m1 && G.players && G.players[1]) {
        const p1Act = G.players[1].dock.filter(b => b.status === 'deployed').length;
        m1.textContent = `${G.players[1].hand.length}H • ${getEquippedBays(G.players[1]).length}Eq • ${p1Act}Act`;
      }
      if (m2 && G.players && G.players[2]) {
        const p2Act = G.players[2].dock.filter(b => b.status === 'deployed').length;
        m2.textContent = `${G.players[2].hand.length}H • ${getEquippedBays(G.players[2]).length}Eq • ${p2Act}Act`;
      }
      if (G && G.players && G.players[1] && G.players[2] && typeof getPilotLevel === 'function') {
        const _lv1 = getPilotLevel(G.players[1]);
        const _lv2 = getPilotLevel(G.players[2]);
        if (!G._lastPilotLevel) {
          G._lastPilotLevel = { 1: _lv1, 2: _lv2 };
        } else {
          if (_lv1 > G._lastPilotLevel[1]) {
            G._lastPilotLevel[1] = _lv1;
            triggerHeroLevelUpFX(1, _lv1);
          }
          if (_lv2 > G._lastPilotLevel[2]) {
            G._lastPilotLevel[2] = _lv2;
            triggerHeroLevelUpFX(2, _lv2);
          }
        }
      }
      if (typeof renderMobileArenaHud === 'function') renderMobileArenaHud();
    }

    function playLevelUpSFX() {
      try {
        if (typeof SFX === 'undefined' || !SFX.enabled) return;
        if (!SFX.ctx) SFX.init();
        const ctx = SFX.ctx;
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const now = ctx.currentTime + 0.01;
        // Ascending radiant harmonic arpeggio (C5 -> E5 -> G5 -> B5 -> C6) + shimmer
        const notes = [523.25, 659.25, 783.99, 987.77, 1046.50];
        notes.forEach((freq, i) => {
          const t = now + i * 0.075;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(i === notes.length - 1 ? 0.18 : 0.12, t + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.85 : 0.32));
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + (i === notes.length - 1 ? 0.9 : 0.36));
        });
        // Warm celestial fifth shimmer pad (G5 + D6)
        [783.99, 1174.66].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + 0.22);
          gain.gain.setValueAtTime(0.0001, now + 0.22);
          gain.gain.exponentialRampToValueAtTime(0.07, now + 0.36);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + 0.22);
          osc.stop(now + 1.2);
        });
      } catch (e) {}
    }

    function triggerHeroLevelUpFX(pid, newLv) {
      if (typeof document === 'undefined' || !G || !G.players || !G.players[pid]) return;
      playLevelUpSFX();
      const board = document.getElementById('gridBoard');
      if (!board) return;
      const hp = G.players[pid];
      const cell = board.querySelector(`.board-cell[data-r="${hp.hero.row}"][data-c="${hp.hero.col}"]`) || board.querySelector(`[data-id="hero-${pid}"]`);
      const bRect = board.getBoundingClientRect();
      let cx = bRect.width * 0.5;
      let cy = bRect.height * 0.5;
      if (cell) {
        const cRect = cell.getBoundingClientRect();
        cx = (cRect.left - bRect.left) + cRect.width * 0.5;
        cy = (cRect.top - bRect.top) + cRect.height * 0.5;
      }
      const fx = document.createElement('div');
      fx.className = 'td-godray-fx';
      fx.style.left = `${cx}px`;
      fx.style.top = `${cy}px`;
      fx.innerHTML = `
        <div class="td-godray-beam"></div>
        <div class="td-godray-halo"></div>
        <div class="td-godray-label">&#9733; LEVEL UP! LV ${newLv} &#9733;</div>
      `;
      board.appendChild(fx);
      setTimeout(() => { try { fx.remove(); } catch (e) {} }, 1600);
    }
    window.triggerHeroLevelUpFX = triggerHeroLevelUpFX;

    function renderMobileArenaHud() {
      const p1El = document.getElementById('mobileP1Strip');
      if (!p1El || !G || !G.players) return;
      const isMob = document.body.classList.contains('mobile-mode');
      p1El.classList.toggle('hidden', !isMob);
      const hudTier = (() => {
        if (G.isMicroDuel || (G.isTutorial && G.tutorialPart === 0)) return 0;
        if (G.isRookieMatch) return 1;
        const stage = typeof window.getOnboardingStage === 'function' ? window.getOnboardingStage() : 3;
        if (stage <= 1) return 1;
        if (stage === 2) return 2;
        return 3;
      })();
      const isSinglePlayer = !!(G && G.vsAI && !G.aiVsAI && !G.rankedSpectate);
      if (document.body && document.body.dataset) {
        document.body.dataset.hudTier = String(hudTier);
        document.body.dataset.singlePlayer = isSinglePlayer ? '1' : '0';
      }
      if (!isMob) return;

      const curId = G.activePlayer || 1;
      const curP = G.players[curId] || G.players[1];

      // Ultra-slim single-row mobile HUD for Stage 0 (Micro-Duel) & Stage 1 (Rookie Match)
      if (hudTier <= 1) {
        const p1 = G.players[1];
        const p2 = G.players[2];
        const p1MaxHp = (p1 && p1.maxHp) || (G.isRookieMatch ? 10 : 20);
        const p2MaxHp = (p2 && p2.maxHp) || (G.isRookieMatch ? 10 : 20);
        const p1Active = curId === 1 && !G.winner;
        const p2Active = curId === 2 && !G.winner;
        const canActP1 = p1Active && p1 && !p1.isAI;
        const stoneDisabled = !(canActP1 && (!G.isTutorial || isTutorialActionAllowed('play_stone')));
        if (hudTier === 0) {
          const enemyDrone = G.platforms && G.platforms.find(pl => pl.owner === 2);
          p1El.innerHTML = `
            <div class="td-slim-mob-hud">
              <div class="td-slim-pill ${p1Active ? 'is-p1-active' : ''}">
                <span class="font-extrabold text-amber-300 truncate">${p1.name === 'Player 1' ? 'You' : p1.name}</span>
                <span class="mono font-bold text-rose-300">&#9829; ${p1.hp}/${p1MaxHp}</span>
                <span class="mono font-extrabold text-cyan-300">&#9889; ${p1.energyPool} EP</span>
              </div>
              <div class="td-slim-pill is-enemy">
                <span class="font-bold text-purple-300 truncate">${enemyDrone ? 'Target Drone' : 'Drone KO'}</span>
                <span class="mono font-bold text-rose-300">${enemyDrone ? `&#9829; ${enemyDrone.hp} HP` : '&#10003;'}</span>
              </div>
            </div>`;
        } else {
          p1El.innerHTML = `
            <div class="td-slim-mob-hud">
              <div class="td-slim-pill ${p1Active ? 'is-p1-active' : ''}">
                <span class="font-extrabold text-amber-300 truncate">${p1.name === 'Player 1' ? 'You' : p1.name}</span>
                <span class="mono font-bold text-rose-300">&#9829; ${p1.hp}/${p1MaxHp}</span>
                <span class="mono font-extrabold text-cyan-300">&#9889;${p1.energyPool}</span>
                <button type="button" class="mob-res-btn mono font-bold text-slate-200 hover:text-white disabled:opacity-75" data-pid="1" data-kind="stone_pool" ${stoneDisabled ? 'disabled' : ''} title="Grey Summoning Stones">&#9679;${p1.stonePool}</button>
              </div>
              <div class="td-slim-pill is-enemy cursor-pointer ${p2Active ? 'is-p2-active' : ''}" data-enemy-dock-toggle="1" role="button" tabindex="0" title="Tap to inspect enemy Dock">
                <span class="font-bold text-purple-300 truncate">${p2.name === 'Player 2' ? 'Pip' : p2.name.split(' ')[0]}</span>
                <span class="mono font-bold text-rose-300">&#9829; ${p2.hp}/${p2MaxHp}</span>
                <span class="mono font-bold text-cyan-300/90">&#9889;${p2.energyPool}</span>
              </div>
            </div>`;
        }
        const slimEnemyBtn = p1El.querySelector('[data-enemy-dock-toggle="1"]');
        if (slimEnemyBtn) {
          slimEnemyBtn.onclick = () => {
            const gridEl = document.getElementById('desktopMainGrid');
            const curTab = gridEl ? gridEl.dataset.mobileTab : 'board';
            SFX.play('click');
            if (typeof window.setMobileTab === 'function') {
              window.setMobileTab(curTab === 'p2' ? 'board' : 'p2');
            }
          };
        }
        HudFX.applyMobileDeltas(curP);
        return;
      }

      const renderMiniOrbs = (pl, interactive) => Array.from({ length: 8 }, (_, i) => {
        const st = pl.orbit[i];
        if (st === 'red') {
          if (interactive && (!G.isTutorial || isTutorialActionAllowed('throw'))) {
            return `<button type="button" class="mob-res-btn mob-orbit-stone bg-rose-500 border-rose-200 shadow-[0_0_5px_rgba(244,63,94,0.75)]" data-pid="${pl.id}" data-kind="red_orb" title="Tap for Telepathrow"></button>`;
          }
          return `<span class="mob-orbit-stone bg-rose-500 border-rose-200 shadow-[0_0_4px_rgba(244,63,94,0.65)]" title="Red Telepastone"></span>`;
        }
        if (st === 'blue') {
          if (interactive && (!G.isTutorial || isTutorialActionAllowed('cash_blue'))) {
            const tutP = (G.isTutorial && getTutorialStepId() === 'cash_blue_meditate' && !pl.cashedBlueThisTurn && pl.energyPool === 0) ? 'tutorial-pulse' : '';
            return `<button type="button" class="mob-res-btn mob-orbit-stone bg-sky-400 border-white shadow-[0_0_5px_rgba(56,189,248,0.7)] ${tutP}" data-pid="${pl.id}" data-kind="blue_orb" title="Tap to Cash Blue Orb (+1 EP)"></button>`;
          }
          return `<span class="mob-orbit-stone bg-sky-400 border-sky-100" title="Blue Energy Stone"></span>`;
        }
        if (st === 'grey') {
          if (interactive && (!G.isTutorial || isTutorialActionAllowed('play_stone'))) {
            return `<button type="button" class="mob-res-btn mob-orbit-stone bg-slate-400 border-slate-100 shadow-[0_0_4px_rgba(34,211,238,0.45)]" data-pid="${pl.id}" data-kind="stone_orbit" title="Tap to Place Grey Stone"></button>`;
          }
          return `<span class="mob-orbit-stone bg-slate-400 border-slate-200" title="Grey Summon Stone"></span>`;
        }
        return `<span class="mob-orbit-stone border-slate-500/80 bg-transparent"></span>`;
      }).join('');

      const renderCard = (pid) => {
        const pl = G.players[pid];
        if (!pl) return '';
        const isP1 = pid === 1;
        const isActive = curId === pid && !G.winner;
        const canAct = isActive && !pl.isAI;
        const lv = getPilotLevel(pl);
        const maxHpVal = pl.maxHp || 20;
        const hpPct = Math.max(0, Math.min(100, (pl.hp / maxHpVal) * 100));
        const epPct = Math.max(0, Math.min(100, (pl.energyPool / 18) * 100));
        const bankPct = Math.max(0, Math.min(100, ((pl.energyBank || 0) / 18) * 100));
        const regenCount = Math.max(0, Math.min(6, Number(pl.regen) || 0));
        const regenPips = Array.from({ length: 6 }, (_, i) =>
          `<span class="w-1.5 h-1.5 rounded-full ${i < regenCount ? 'bg-emerald-400 shadow-[0_0_4px_rgba(52,211,153,0.7)]' : 'bg-slate-700/80'}"></span>`
        ).join('');
        const borderCls = isActive
          ? (isP1 ? 'border-2 border-amber-400/90 shadow-[0_0_12px_rgba(251,191,36,0.2)]' : 'border-2 border-purple-400 shadow-[0_0_12px_rgba(192,132,252,0.28)]')
          : 'border border-slate-800/90';
        const nameCls = isP1 ? 'text-amber-300' : 'text-purple-300';
        const stoneDisabled = !(canAct && (!G.isTutorial || isTutorialActionAllowed('play_stone')));
        const mobCardState = isActive ? (isP1 ? 'active-p1' : 'active-p2') : '';
        const _curTabNow = document.getElementById('desktopMainGrid') ? document.getElementById('desktopMainGrid').dataset.mobileTab : 'board';
        const enemyOpensDock = isSinglePlayer && !isP1;
        const vitalsOpen = _curTabNow === (enemyOpensDock ? 'p2' : (isP1 ? 'p1-vitals' : 'p2-vitals'));
        return `
          <div class="aaa-mob-card vitals-clickable ${mobCardState} ${vitalsOpen ? 'vitals-open' : ''} ${borderCls} rounded-xl px-2.5 py-1.5 space-y-1 min-w-0" data-vitals-pid="${pid}" role="button" tabindex="0" title="Tap to ${vitalsOpen ? 'return to Arena' : (enemyOpensDock ? 'inspect Enemy Dock' : 'view Core Vitals')}">
            <div class="flex items-center justify-between gap-1 text-[11px] leading-none">
              <div class="flex items-center gap-1 min-w-0">
                <span class="font-extrabold ${nameCls} truncate">${pl.name === `Player ${pid}` ? `P${pid}` : (pl.name.startsWith(`P${pid} `) ? pl.name : `P${pid} ${pl.name}`)}</span>
                <span class="text-slate-300 font-semibold shrink-0 text-[10px]">Lv${lv}</span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <span class="mob-vitals-pill">${vitalsOpen ? 'Close ✕' : (enemyOpensDock ? 'Dock' : 'Vitals')}</span>
                <span class="mono font-bold text-rose-300">${pl.hp}/${maxHpVal}</span>
              </div>
            </div>
            <div class="relative w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div class="hud-hp-ghost" style="width:${hpPct}%"></div>
              <div class="relative h-full bg-rose-500 rounded-full" style="width:${hpPct}%;background-color:#dc2626"></div>
            </div>
            ${(() => {
              const rookieOn = typeof isRookieHudEnabled === 'function' && isRookieHudEnabled();
              const detOpen = !!(typeof rookieDetailsOpen !== 'undefined' && rookieDetailsOpen[pid]);
              if (!rookieOn) {
                return `
                  <div class="flex items-center justify-between gap-1 mono text-[9.5px] font-bold leading-none">
                    <span class="text-cyan-300">EP ${pl.energyPool}/18</span>
                    <span class="text-indigo-300">Bank ${pl.energyBank || 0}/18</span>
                  </div>
                  <div class="flex items-center gap-1 w-full h-1.5">
                    <div class="relative flex-1 h-full bg-slate-950 rounded-full overflow-hidden">
                      <div class="h-full bg-cyan-400 rounded-full" style="width:${epPct}%"></div>
                    </div>
                    <div class="relative flex-1 h-full bg-slate-950 rounded-full overflow-hidden">
                      <div class="h-full bg-indigo-400/90 rounded-full" style="width:${bankPct}%"></div>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-1 leading-none">
                    <span class="inline-flex items-center gap-0.5 shrink-0 min-w-0" title="Regen ${regenCount}/6">
                      <span class="text-[9px] font-bold text-emerald-300">Regen (${regenCount})</span>
                      <span class="inline-flex items-center gap-0.5">${regenPips}</span>
                    </span>
                    <button type="button" class="mob-res-btn mono text-[9.5px] font-bold text-slate-300 hover:text-white disabled:opacity-80 shrink-0" data-pid="${pid}" data-kind="stone_pool" ${stoneDisabled ? 'disabled' : ''}>Stones:${pl.stonePool}</button>
                  </div>
                  <div class="flex items-center gap-1.5 leading-none min-w-0" style="margin-top:1px;padding-top:0;">
                    <span class="text-[9.5px] font-bold text-slate-300 shrink-0">Orbit</span>
                    <div class="mob-orbit-scroll flex items-center gap-1 py-0 px-0.5">
                      ${renderMiniOrbs(pl, canAct)}
                    </div>
                  </div>`;
              }
              return `
                <div class="flex items-center justify-between gap-1 mono text-[9.5px] font-bold leading-none">
                  <span class="text-cyan-300">Energy Now: ${pl.energyPool}</span>
                  <button type="button" class="mob-res-btn mono text-[9.5px] font-bold text-slate-200 hover:text-white disabled:opacity-80 shrink-0" data-pid="${pid}" data-kind="stone_pool" ${stoneDisabled ? 'disabled' : ''}>Stones Ready: ${pl.stonePool}</button>
                </div>
                <div class="relative w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                  <div class="h-full bg-cyan-400 rounded-full" style="width:${epPct}%"></div>
                </div>
                <div class="flex items-center justify-between gap-1 leading-none">
                  <span class="text-[9px] font-bold text-emerald-300">Regen ${regenCount}/6</span>
                  <button type="button" class="td-mob-rookie-details-btn" data-rookie-pid="${pid}" aria-expanded="${detOpen ? 'true' : 'false'}">Details ${detOpen ? '&#9652;' : '&#9662;'}</button>
                </div>
                <div class="td-mob-rookie-drawer ${detOpen ? '' : 'hidden'}">
                  <div class="flex items-center justify-between gap-1 mono text-[9px] text-slate-300 leading-none">
                    <span class="text-indigo-300">Bank ${pl.energyBank || 0}/18</span>
                    <span>Stones B${pl.stoneBank || 0} &bull; Buf +${pl.stoneBuffer || 0}</span>
                  </div>
                  <div class="flex items-center gap-1.5 leading-none min-w-0">
                    <span class="text-[9px] font-bold text-slate-400 shrink-0">Orbit</span>
                    <div class="mob-orbit-scroll flex items-center gap-1 py-0 px-0.5">
                      ${renderMiniOrbs(pl, canAct)}
                    </div>
                  </div>
                </div>`;
            })()}
          </div>
        `;
      };

      p1El.innerHTML = `<div class="grid grid-cols-2 gap-1.5">${renderCard(1)}${renderCard(2)}</div>`;

      HudFX.applyMobileDeltas(curP);
      p1El.querySelectorAll('.td-mob-rookie-details-btn').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          SFX.play('click');
          const rPid = Number(btn.dataset.rookiePid) || 1;
          rookieDetailsOpen[rPid] = !rookieDetailsOpen[rPid];
          renderMobileArenaHud();
        };
      });
      p1El.querySelectorAll('.aaa-mob-card[data-vitals-pid]').forEach(card => {
        card.onclick = () => {
          const vPid = Number(card.dataset.vitalsPid);
          const targetTab = vPid === 1 ? 'p1-vitals' : (isSinglePlayer ? 'p2' : 'p2-vitals');
          const gridEl = document.getElementById('desktopMainGrid');
          const curTab = gridEl ? gridEl.dataset.mobileTab : 'board';
          SFX.play('click');
          if (typeof window.setMobileTab === 'function') {
            window.setMobileTab(curTab === targetTab ? 'board' : targetTab);
          }
          if (typeof renderMobileArenaHud === 'function') renderMobileArenaHud();
        };
      });
      p1El.querySelectorAll('.mob-res-btn').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const pid = Number(btn.dataset.pid);
          const pl = G.players[pid];
          if (pl && curId === pid && !pl.isAI && !G.winner) openResourceSmartMenu(btn, pid, btn.dataset.kind);
        };
      });
    }

    function renderDashboards() { /* Replaced by p1Resources & p2Resources */ }

    function _tdSyncAttrs(target, source) {
      const sAttrs = source.attributes;
      for (let i = target.attributes.length - 1; i >= 0; i--) {
        const name = target.attributes[i].name;
        if (!source.hasAttribute(name)) {
          if (name === 'tabindex' || name === 'aria-label' || name === 'data-coord') continue;
          target.removeAttribute(name);
        }
      }
      for (let i = 0; i < sAttrs.length; i++) {
        const a = sAttrs[i];
        if (target.getAttribute(a.name) !== a.value) target.setAttribute(a.name, a.value);
      }
    }
    function _tdReconcileChildren(target, source) {
      // Preserve live nodes matched by data-dom-key / data-id / data-node-key so CSS transforms, WAAPI recoil & focus persist
      const keyOf = (el) => {
        if (!el || el.nodeType !== 1) return null;
        if (el.dataset && el.dataset.domKey) return el.dataset.domKey;
        if (el.dataset && el.dataset.nodeKey) return 'n:' + el.dataset.nodeKey;
        if (el.classList && el.classList.contains('platform-token') && el.dataset && el.dataset.id) return 'p:' + el.dataset.id;
        if (el.classList && el.classList.contains('rect-unified') && el.dataset && el.dataset.id) return 'r:' + el.dataset.id;
        if (el.classList && el.classList.contains('hero-token')) return 'h:' + (el.dataset && el.dataset.pid ? el.dataset.pid : el.className);
        if (el.classList && el.classList.contains('cell-cost-badge')) return 'cb';
        return null;
      };
      const existingByKey = new Map();
      Array.from(target.children).forEach(ch => {
        const k = keyOf(ch);
        if (k) existingByKey.set(k, ch);
      });
      const nextNodes = [];
      Array.from(source.children).forEach(sc => {
        const k = keyOf(sc);
        let cur = k ? existingByKey.get(k) : null;
        if (cur) {
          existingByKey.delete(k);
          _tdSyncAttrs(cur, sc);
          if (typeof sc.onclick === 'function') cur.onclick = sc.onclick;
          else if (sc.onclick === null) cur.onclick = null;
          if (sc.children.length === 0 && cur.children.length === 0) {
            if (cur.textContent !== sc.textContent) cur.textContent = sc.textContent;
          } else {
            const sig = sc.innerHTML;
            if (cur.dataset.tdMarkup !== sig) {
              cur.innerHTML = sig;
              cur.dataset.tdMarkup = sig;
              delete cur.dataset.tdSvgDone;
            }
          }
          nextNodes.push(cur);
        } else {
          nextNodes.push(sc);
        }
      });
      Array.from(target.children).forEach(ch => {
        if (!nextNodes.includes(ch)) ch.remove();
      });
      let cursor = target.firstElementChild;
      for (let i = 0; i < nextNodes.length; i++) {
        const node = nextNodes[i];
        if (node === cursor) cursor = cursor.nextElementSibling;
        else target.insertBefore(node, cursor);
      }
    }
    function _tdReconcileBoard(realBoard, fragBoard) {
      const cellMap = new Map();
      const rectMap = new Map();
      Array.from(realBoard.children).forEach(ch => {
        if (ch.classList.contains('cell') && ch.dataset.r !== undefined && ch.dataset.c !== undefined) {
          cellMap.set(`${ch.dataset.r},${ch.dataset.c}`, ch);
        } else if (ch.classList.contains('rect-unified') && ch.dataset.id) {
          rectMap.set(ch.dataset.id, ch);
        }
      });
      const keep = [];
      Array.from(fragBoard.children).forEach(sc => {
        if (sc.classList.contains('cell') && sc.dataset.r !== undefined && sc.dataset.c !== undefined) {
          const ck = `${sc.dataset.r},${sc.dataset.c}`;
          const cur = cellMap.get(ck);
          if (cur) {
            cellMap.delete(ck);
            _tdSyncAttrs(cur, sc);
            if (typeof sc.onclick === 'function') cur.onclick = sc.onclick;
            _tdReconcileChildren(cur, sc);
            keep.push(cur);
          } else {
            keep.push(sc);
          }
        } else if (sc.classList.contains('rect-unified') && sc.dataset.id) {
          const cur = rectMap.get(sc.dataset.id);
          if (cur) {
            rectMap.delete(sc.dataset.id);
            _tdSyncAttrs(cur, sc);
            if (typeof sc.onclick === 'function') cur.onclick = sc.onclick;
            const sig = sc.innerHTML;
            if (cur.dataset.tdMarkup !== sig) {
              cur.innerHTML = sig;
              cur.dataset.tdMarkup = sig;
              delete cur.dataset.tdSvgDone;
            }
            keep.push(cur);
          } else {
            keep.push(sc);
          }
        } else {
          keep.push(sc);
        }
      });
      Array.from(realBoard.children).forEach(ch => {
        if (!keep.includes(ch)) ch.remove();
      });
      let cursor = realBoard.firstElementChild;
      for (let i = 0; i < keep.length; i++) {
        const node = keep[i];
        if (node === cursor) cursor = cursor.nextElementSibling;
        else realBoard.insertBefore(node, cursor);
      }
    }

    function renderBoard() {
      const realBoard = document.getElementById('gridBoard');
      const realNodeLayer = document.getElementById('nodeLayer');
      const board = document.createElement('div');
      const nodeLayer = document.createElement('div');

      const p = G.players[G.activePlayer];
      const mode = G.actionMode;

      const UNIT_MICRO_LABELS = {
        vanguard: 'VANGUARD', twin_needle: 'NEEDLE', kinetic_striker: 'STRIKER',
        aegis_battery: 'AEGIS', phalanx: 'PHALANX', longshot: 'LONGSHOT',
        shock_vanguard: 'SHOCK', apex: 'APEX', siege_sentinel: 'SENTINEL',
        dreadnought: 'DREADNOUGHT', tectonic_sovereign: 'SOVEREIGN', leviathan: 'LEVIATHAN',
        // Batch 1
        conduit_wisp: 'WISP', prism_weaver: 'PRISM', chrono_skiff: 'SKIFF',
        arc_harrier: 'SPARK', bastion_pylon: 'PYLON', volt_skirmisher: 'VOLT',
        rift_artillery: 'RIFT', astral_citadel: 'CITADEL',
        // Batch 2
        pulse_relay: 'RELAY', siphon_mote: 'SIPHON', relay_beacon: 'BEACON',
        null_beacon: 'NULL', pulse_medic: 'MEDIC', bastion_breaker: 'SUNDER',
        rampart_carrier: 'CARRY', monolith_carrier: 'LAUNCH',
        // Batch 3
        prism_intercept: 'CATCH', grav_puller: 'GRAV', mag_warden: 'ANCHOR',
        overclock_forge: 'FORGE', orbit_shredder: 'SHRED', vortex_cruiser: 'VORTEX',
        singularity_ark: 'ARK', omega_behemoth: 'OMEGA'
      };
      const UNIT_TRAIT_ICONS = {
        vanguard: { icon: '⚡', title: 'Static Discharge: 1 dmg to adjacent enemies on destruction' },
        twin_needle: { icon: '⑂', title: 'Split Focus: Can split 1d4+1d4 across 2 targets' },
        kinetic_striker: { icon: '↩', title: 'Recoil Slide: Slides 1 space away after attacking' },
        aegis_battery: { icon: '+🛡', title: 'Grid Defense: Adjacent friendly platforms gain +1d4 DEF' },
        phalanx: { icon: '8🛡', title: 'Aegis Overdrive (3 EP): 8d4 DEF & advance 1' },
        longshot: { icon: '◎', title: 'Focal Flare (2 EP): Reroll 1 blank attack die' },
        shock_vanguard: { icon: '»', title: 'Blitz Maneuver (2 EP): Move + Attack in 1 action' },
        apex: { icon: '☠', title: 'Terrifying Presence: Drains 2 enemy EP on kill' },
        siege_sentinel: { icon: '💥', title: 'Explosive (4s=2 dmg) & Shrapnel Mortar (3 EP)' },
        dreadnought: { icon: '⛨-1', title: 'Heavy Plating (-1 dmg) & Reactive Plating (2 EP)' },
        tectonic_sovereign: { icon: '◈', title: 'Spatial Phase & Kinetic Siphon (2 EP)' },
        leviathan: { icon: '⚡B', title: 'Obliteration Beam, Defense Swarm & Retaliatory Judgement' },
        // Batch 1
        conduit_wisp: { icon: '✦-1', title: 'Ley Anchor: Adjacent friendly summons cost 1 less EP (min 1)' },
        prism_weaver: { icon: '◇+1', title: 'Refracted Lance: +1 dmg vs targets adjacent to a Telepastone node' },
        chrono_skiff: { icon: '⏩0', title: 'Slipstream: First move onto an empty tile each round costs 0 EP' },
        arc_harrier: { icon: '⚡⑂', title: 'Chain Spark: On hit, arcs 1 dmg to another adjacent enemy' },
        bastion_pylon: { icon: '⚓1', title: 'Tether Wall: Adjacent allies cannot drop below 1 HP from splash/arc/zone dmg' },
        volt_skirmisher: { icon: '⚡3', title: 'Overcharge Dash (2 EP): Move up to 3 tiles passing through enemies' },
        rift_artillery: { icon: '☄3', title: 'Phase Barrage (3 EP, 1/Rd): Range 3 attack ignoring Armor & blocking' },
        astral_citadel: { icon: '⛨+1', title: 'Aegis Bastion: Adjacent friendly units gain +1 effective Armor (cap 2)' },
        // Batch 2
        pulse_relay: { icon: '📡+1', title: 'Relay Echo: Allies within 2 gain +1 RNG on first attack/round (cap 3)' },
        siphon_mote: { icon: '⚡-1', title: 'Energy Tap (1/Rd): On hit, steals 1 EP from opponent pool' },
        relay_beacon: { icon: '⌖+1', title: 'Psychic Relay: Extends Hero Stone placement & Absorb reach by 1' },
        null_beacon: { icon: '⊘-1', title: 'Signal Dampener: Enemies starting round within 2 lose 1 ATK bonus' },
        pulse_medic: { icon: '✚2', title: 'Nanite Mend (2 EP, 1/Rd): Restores 2 HP to friendly unit within 2' },
        bastion_breaker: { icon: '⚒-1', title: 'Sunder Plating: On hit, strips 1 Armor or applies -1d4 DEF' },
        rampart_carrier: { icon: '⚓B', title: 'Forward Bay: Friendly Circles may summon adjacent to Back tile' },
        monolith_carrier: { icon: '🚀', title: 'Hangar Launch (3 EP, 1/Rd): Adjacent Circle/Square immediately takes a 0 EP Move or Attack to end turn' },
        // Batch 3
        prism_intercept: { icon: '◈-2', title: 'Refraction Catch (1 EP, 1/Rd): Reduces ranged/throw dmg to adjacent ally by 2' },
        grav_puller: { icon: '🧲', title: 'Tractor Surge (2 EP): Pulls enemy within 2 one tile closer' },
        mag_warden: { icon: '⚓', title: 'Gravitic Anchor: Immune to pull/push for self and adjacent allies' },
        overclock_forge: { icon: '⚙+1', title: 'Conduit Boost (2 EP, 0-Act, 1/Rd): Grants adjacent ally +1 action' },
        orbit_shredder: { icon: '☄⇄', title: 'Polarity Eject (3 EP, On Hit): Pushes enemy 1 tile & ejects 1 non-Red Orbit stone (Blue to Energy Bank; Grey to Stone Bank)' },
        vortex_cruiser: { icon: '↻1', title: 'Gyro Sweep (2 EP, Pivot): Pivots 90° and deals 1 dmg around new Back tile' },
        singularity_ark: { icon: '◉', title: 'Event Horizon (4 EP, 0-Act, 1/Rd): Pulls all enemies within 2 closer' },
        omega_behemoth: { icon: '☢2', title: 'Cataclysm Core (4 EP, 1/Rd): 2×2 zone for 2 true dmg & locks Reactions' }
      };
      const getUnitMicroLabel = (u) => UNIT_MICRO_LABELS[u.bpId] || u.name.split(' ')[0].toUpperCase();
      const getUnitTraitIcon = (u) => UNIT_TRAIT_ICONS[u.bpId] || null;
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 4; c++) {
          const cell = document.createElement('div');
          cell.className = 'cell';
          cell.dataset.r = r;
          cell.dataset.c = c;
          if (r === 0) cell.classList.add('home-p2');
          if (r === 5) cell.classList.add('home-p1');

          let cellCostBadge = '';
          if (mode && !p.isAI) {
            if (mode.type === 'move_hero') {
              const dist = boardDist(p.hero.row, p.hero.col, r, c);
              const occ = platformAt(r, c);
              const eh = heroAt(r, c);
              if (dist === 1 && p.energyPool >= 1 && (!occ || occ.owner === p.id) && (!eh || eh.id === p.id)) {
                cell.classList.add('valid-target');
                cellCostBadge = '1 EP';
              }
            } else if (mode.type === 'summon') {
              const tutAllowed = true;
              const cost = getSummonCost(p, mode.bp, r, c, G);
              if (tutAllowed && p.energyPool >= cost && canSummonAt(p, mode.bp, r, c)) {
                cell.classList.add('valid-target');
                cellCostBadge = `${cost} EP`;
              }
            } else if (mode.type === 'summon_orient') {
              const isBackCand = mode.dirs.some(([br, bc]) => br === r && bc === c);
              if (isBackCand) {
                cell.classList.add('valid-target');
                const selBack = mode.dirs[mode.dirIdx];
                if (selBack[0] === r && selBack[1] === c) cellCostBadge = 'BACK';
              }
            } else if (mode.type === 'move_platform' || (mode.type === 'blitz' && !mode.moved)) {
              const pl = G.platforms.find(x => x.id === mode.platId);
              if (pl && boardDist(pl.row, pl.col, r, c) > 0 && boardDist(pl.row, pl.col, r, c) <= pl.move && canMovePlatformTo(p, r, c, pl)) {
                cell.classList.add('valid-target');
                const isFreeMove = mode.type === 'move_platform' && (!!pl.freeBonusAction || (isPendingHangarLaunch(p.id) && G.pendingHangarLaunch.platId === pl.id));
                const isSlip = !isFreeMove && mode.type === 'move_platform' && hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !platformAt(r, c);
                cellCostBadge = mode.type === 'blitz' ? '2 EP' : ((isFreeMove || isSlip) ? '0 EP' : `${SHAPE_COST[pl.shape]} EP`);
              }
            } else if (mode.type === 'overcharge_dash') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const oppHome = p.id === 1 ? 0 : 5;
              let dashOk = !!(pl && boardDist(pl.row, pl.col, r, c) > 0 && boardDist(pl.row, pl.col, r, c) <= 3);
              if (dashOk) {
                const dCells = [[r, c]];
                if (pl.shape === 'rect') {
                  const r2 = r + (pl.backRow - pl.row), c2 = c + (pl.backCol - pl.col);
                  if (r2 < 0 || r2 >= 6 || c2 < 0 || c2 >= 4) dashOk = false;
                  else dCells.push([r2, c2]);
                }
                if (dashOk) {
                  for (const [cr, cc] of dCells) {
                    const occ = platformAt(cr, cc), eh = heroAt(cr, cc);
                    if (cr === oppHome || (occ && occ.id !== pl.id) || (eh && eh.id !== p.id)) { dashOk = false; break; }
                  }
                }
              }
              if (dashOk) {
                cell.classList.add('valid-target');
                cellCostBadge = '2 EP';
              }
            } else if (mode.type === 'phase_barrage') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              const th = heroAt(r, c);
              if (pl && platDist(pl, r, c) >= 1 && platDist(pl, r, c) <= 3 && ((tp && tp.owner !== p.id) || (th && th.id !== p.id))) {
                cell.classList.add('attack-target');
                cellCostBadge = '3 EP';
              }
            } else if (mode.type === 'nanite_mend') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              if (pl && tp && tp.owner === p.id && platDist(pl, r, c) <= 2 && tp.hp < tp.maxHp) {
                cell.classList.add('valid-target');
                cellCostBadge = '+2 HP';
              }
            } else if (mode.type === 'hangar_launch') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              if (canBeHangarLaunched(p, pl, tp, G)) {
                cell.classList.add('valid-target');
                cellCostBadge = 'LAUNCH';
              }
            } else if (mode.type === 'tractor_surge') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              if (pl && tp && tp.owner !== p.id && platDist(pl, r, c) <= 2) {
                cell.classList.add('attack-target');
                cellCostBadge = 'PULL';
              }
            } else if (mode.type === 'conduit_boost') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              if (pl && tp && tp.owner === p.id && tp.id !== pl.id && !tp.bonusActionUsed && platCells(tp).some(([pr, pc]) => platDist(pl, pr, pc) === 1)) {
                cell.classList.add('valid-target');
                cellCostBadge = '+1 ACT';
              }
            } else if (mode.type === 'cataclysm_core') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              if (pl && r >= 0 && r < 5 && c >= 0 && c < 3 && platDist(pl, r, c) <= 3) {
                cell.classList.add('attack-target');
                cellCostBadge = '2×2 ZONE';
              }
            } else if (mode.type === 'obliteration_beam') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const th = heroAt(r, c);
              if (pl && platDist(pl, r, c) >= 1 && platDist(pl, r, c) <= pl.range && th && th.id !== p.id) {
                cell.classList.add('attack-target');
                cellCostBadge = `${SHAPE_COST[pl.shape]} EP`;
              }
            } else if (mode.type === 'attack' || (mode.type === 'blitz' && mode.moved) || mode.type === 'pds') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const tp = platformAt(r, c);
              const th = heroAt(r, c);
              const maxR = mode.type === 'pds' ? 1 : (pl ? getEffectiveRange(pl, G) : 1);
              if (pl && platDist(pl, r, c) <= maxR && ((tp && tp.owner !== p.id) || (th && th.id !== p.id))) {
                cell.classList.add('attack-target');
                const isFreeAtk = mode.type === 'attack' && (!!pl.freeBonusAction || (isPendingHangarLaunch(p.id) && G.pendingHangarLaunch.platId === pl.id));
                cellCostBadge = mode.type === 'pds' ? '2 EP' : (mode.type === 'blitz' ? 'ATK' : (isFreeAtk ? '0 EP' : `${SHAPE_COST[pl.shape]} EP`));
              }
            } else if (mode.type === 'mortar') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              if (pl && platDist(pl, r, c) === 2) {
                cell.classList.add('attack-target');
                cellCostBadge = '3 EP';
              }
            } else if (mode.type === 'telepathrow_target') {
              const tp = platformAt(r, c);
              const th = heroAt(r, c);
              if ((tp && tp.owner !== p.id) || (th && th.id !== p.id)) {
                const dist = mode.fromOrbit
                  ? boardDist(mode.srcRow, mode.srcCol, r, c)
                  : spaceToNodeDist(r, c, mode.srcRow, mode.srcCol);
                cell.classList.add('attack-target');
                cellCostBadge = `${mode.baseCost + mode.forceEP}EP (-${dist}d)`;
                cell.onmouseenter = () => CombatFX.setTelepathrowTracer(mode.srcRow, mode.srcCol, !!mode.fromOrbit, r, c);
                cell.onpointerenter = () => CombatFX.setTelepathrowTracer(mode.srcRow, mode.srcCol, !!mode.fromOrbit, r, c);
              }
            }
          }
          if (G.isTutorial && mode && (cell.classList.contains('valid-target') || cell.classList.contains('attack-target'))) {
            if ((getTutorialStepId() !== 'mount_platform' && getTutorialStepId() !== 'pilot_leviathan') || platformAt(r, c)?.owner === 1) {
              cell.classList.add('tutorial-pulse');
            }
          }
          if (cellCostBadge) {
            const cb = document.createElement('span');
            cb.className = 'target-cost-badge';
            cb.textContent = cellCostBadge;
            cell.appendChild(cb);
          }

          const pl = platformAt(r, c);
          const isSelPlat = pl && ((G.selectedBoardItem && G.selectedBoardItem.type === 'platform' && G.selectedBoardItem.id === pl.id) || G.selectedPlatformId === pl.id);
          const isSelHeroCell = G.selectedBoardItem && (G.selectedBoardItem.type === 'hero' || G.selectedBoardItem.type === 'cell') && G.selectedBoardItem.row === r && G.selectedBoardItem.col === c;
          const isActiveOrigin = mode && !p.isAI && (
            (mode.type === 'move_hero' && p.hero.row === r && p.hero.col === c) ||
            (mode.platId && pl && pl.id === mode.platId)
          );
          if (isSelPlat || isSelHeroCell) {
            cell.classList.add('selected-cell');
            if (!pl || (pl.row === r && pl.col === c)) {
              const badge = document.createElement('span');
              badge.className = 'selected-badge';
              badge.textContent = 'SEL';
              cell.appendChild(badge);
            }
          } else if (isActiveOrigin) {
            cell.classList.add('active-origin');
          }
          // Passive move & attack range preview when a unit/hero is selected before entering a targeting mode
          if (!mode && G.selectedBoardItem) {
            const sbi = G.selectedBoardItem;
            if (sbi.type === 'platform' || G.selectedPlatformId) {
              const selId = sbi.type === 'platform' ? sbi.id : G.selectedPlatformId;
              const selPlat = G.platforms.find(x => x.id === selId);
              if (selPlat) {
                const isOwnCell = (selPlat.row === r && selPlat.col === c) || (selPlat.shape === 'rect' && selPlat.backRow === r && selPlat.backCol === c);
                if (!isOwnCell) {
                  const pDist = platDist(selPlat, r, c);
                  const occP = platformAt(r, c);
                  const occH = heroAt(r, c);
                  if (selPlat.move > 0 && pDist <= selPlat.move && !occP && !(occH && occH.id !== selPlat.owner)) {
                    cell.classList.add('preview-move');
                  }
                  if (selPlat.range > 0 && pDist <= selPlat.range) {
                    cell.classList.add('preview-range');
                    if ((occP && occP.owner !== selPlat.owner) || (occH && occH.id !== selPlat.owner)) {
                      cell.classList.add('preview-attack-enemy');
                    }
                  }
                }
              }
            } else if (sbi.type === 'hero') {
              const selHeroP = G.players[sbi.pid];
              if (selHeroP && selHeroP.hero) {
                const hDist = boardDist(selHeroP.hero.row, selHeroP.hero.col, r, c);
                const occP = platformAt(r, c);
                const occH = heroAt(r, c);
                if (hDist === 1 && (!occP || occP.owner === sbi.pid) && (!occH || occH.id === sbi.pid)) {
                  cell.classList.add('preview-move');
                }
              }
            }
          }
          if (G.lastActionHighlight && (G.lastActionHighlight.round === undefined || G.lastActionHighlight.round >= G.round - 1)) {
            const lah = G.lastActionHighlight;
            if (lah.from && lah.from.r === r && lah.from.c === c) {
              cell.classList.add('fx-last-from');
            }
            if (lah.to && lah.to.r === r && lah.to.c === c) {
              cell.classList.add('fx-last-to');
              if (lah.kind === 'attack') cell.classList.add('fx-last-attack');
              else if (lah.kind === 'summon') cell.classList.add('fx-last-summon');
            }
          }

          const renderUnitPips = (u, ownerP) => {
            if (isHeroRiding(ownerP, u)) {
              const infCls = ownerP.id === 1 ? 'text-amber-200' : 'text-purple-200';
              return `<span class="text-[9px] font-extrabold ${infCls} leading-none" title="Piloted: Unlimited Actions">∞</span>`;
            }
            const maxA = getMaxPlatActions(u);
            const remA = getPlatActionsRemaining(ownerP, u);
            return `<span class="flex items-center gap-0.5">${Array.from({ length: maxA }, (_, i) =>
              `<span class="w-1.5 h-1.5 rounded-full ${i < remA ? 'bg-cyan-300 shadow-[0_0_4px_#22d3ee]' : 'bg-slate-700/90'}"></span>`
            ).join('')}</span>`;
          };
          const renderHpBarHtml = (u) => {
            const pct = Math.max(0, Math.min(100, Math.round((u.hp / u.maxHp) * 100)));
            const barCls = pct > 60 ? 'bg-emerald-400' : (pct > 30 ? 'bg-amber-400' : 'bg-rose-500');
            return `
              <div class="w-full px-1 flex flex-col items-center gap-0.5">
                <div class="mono text-[8px] font-extrabold leading-none text-slate-100">${u.hp}/${u.maxHp}</div>
                <div class="w-full h-1 rounded-full bg-slate-950/90 overflow-hidden border border-white/15">
                  <div class="h-full ${barCls} transition-all" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          };

          if (pl && pl.shape !== 'rect') {
            const tok = document.createElement('div');
            const ownerP = G.players[pl.owner];
            const ridingThis = isHeroRiding(ownerP, pl);
            const remA = getPlatActionsRemaining(ownerP, pl);
            const shapeCls = pl.shape === 'circle' ? 'platform-circle' : 'platform-square';
            const ownerCls = pl.owner === 1 ? 'p1-unit' : 'p2-unit';
            const pilotedCls = ridingThis ? (pl.owner === 1 ? 'platform-piloted-p1' : 'platform-piloted-p2') : '';
            const exhaustedCls = (!ridingThis && remA === 0) ? 'platform-exhausted' : '';
            const selCls = isSelPlat ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.85)]' : '';
            const trait = getUnitTraitIcon(pl);
            const atkTxt = `${pl.atk}${pl.atkBonus ? `+${pl.atkBonus}` : ''}`;
            const rangeTag = pl.range > 1 ? `<span class="text-[7px] text-sky-300 font-bold">R${pl.range}</span>` : '';
            const traitTag = trait ? `<span class="text-[8px] leading-none" title="${trait.title}">${trait.icon}</span>` : '';
            const _tId = G.isTutorial ? getTutorialStepId() : null;
            const tutPlatPulse = (G.isTutorial && (((_tId === 'mount_platform' || _tId === 'pilot_leviathan') && pl.owner === 1 && !isHeroRiding(ownerP, pl)) || ((_tId === 'move_platform' || _tId === 'swarm_defense' || _tId === 'obliteration_beam') && pl.owner === 1 && !mode) || ((_tId === 'micro_attack' || _tId === 'attack' || _tId === 'exhaust_ep') && ((pl.owner === 1 && !mode) || (pl.owner === 2 && (!mode || mode.type === 'attack')))) || (_tId === 'swarm_defense' && pl.owner === 2 && mode && mode.type === 'pds') || (_tId === 'finish_with_square' && pl.owner === 1 && pl.shape === 'square' && !mode) || (_tId === 'telepathrow' && pl.owner === 2 && (!mode || mode.type === 'telepathrow_target')))) ? 'tutorial-pulse' : '';
            const animObj = G.recentAnim && (Date.now() - G.recentAnim.ts < 650) ? G.recentAnim : null;
            const animCls = (animObj && animObj.platId === pl.id) ? (animObj.kind === 'summon' ? 'anim-summon' : 'anim-move') : '';
            tok.className = `platform-token ${shapeCls} ${ownerCls} ${pilotedCls} ${exhaustedCls} ${selCls} ${tutPlatPulse} ${animCls}`;
            tok.setAttribute('data-id', String(pl.id));
            tok.setAttribute('data-owner', String(pl.owner));
            tok.innerHTML = `
              <div class="w-full flex items-center justify-center gap-1 leading-none pt-0.5">
                ${renderUnitPips(pl, ownerP)}
                ${traitTag}
                ${rangeTag}
              </div>
              <div class="text-[8px] font-extrabold tracking-wider uppercase text-slate-200/95 leading-none truncate max-w-full">${getUnitMicroLabel(pl)}</div>
              <div class="flex items-center justify-center gap-1 mono text-[8.5px] font-extrabold leading-none">
                <span class="td-stat-pair text-rose-300">${(window.TDArt && window.TDArt.statSwordSvg) || "ATK"}<span>${atkTxt}</span></span>
                <span class="td-stat-pair text-sky-300">${(window.TDArt && window.TDArt.statShieldSvg) || "DEF"}<span>${pl.def}</span></span>
              </div>
              ${renderHpBarHtml(pl)}
            `;
            tok.title = `${pl.name} (${pl.hp}/${pl.maxHp} HP, Move ${pl.move}, Range ${pl.range}, ATK ${pl.atk}d4, DEF ${pl.def}d4)`;
            cell.appendChild(tok);
          }

          for (const pid of [1, 2]) {
            const hp = G.players[pid];
            if (hp.hero.row === r && hp.hero.col === c) {
              const hEl = document.createElement('div');
              const isSelHero = G.selectedBoardItem && G.selectedBoardItem.type === 'hero' && G.selectedBoardItem.pid === pid;
              const mountedPlat = G.platforms.find(x => x.owner === pid && isHeroRiding(hp, x));
              const _tHeroStep = G.isTutorial ? getTutorialStepId() : null;
              const tutHeroPulse = (G.isTutorial && ((pid === 1 && (_tHeroStep === 'micro_move' || _tHeroStep === 'micro_summon' || _tHeroStep === 'move_hero' || _tHeroStep === 'telepathrow' || ((_tHeroStep === 'mount_platform' || _tHeroStep === 'pilot_leviathan') && !mountedPlat)) && !isSelHero && !mode) || (pid === 2 && ((_tHeroStep === 'finish_with_square' && (!mode || mode.type === 'attack')) || (_tHeroStep === 'obliteration_beam' && (!mode || mode.type === 'obliteration_beam')) || (_tHeroStep === 'telepathrow' && mode && mode.type === 'telepathrow_target'))))) ? 'tutorial-pulse' : '';
              const _hAnim = G.recentAnim && (Date.now() - G.recentAnim.ts < 650) ? G.recentAnim : null;
              const _hAnimCls = (_hAnim && _hAnim.heroPid === pid) ? 'anim-move' : '';
              hEl.className = `hero-badge ${pid === 1 ? 'hero-p1' : 'hero-p2'} ${mountedPlat ? 'mounted' : 'unmounted-ring'} ${isSelHero ? 'selected-hero' : ''} ${tutHeroPulse} ${_hAnimCls}`;
              hEl.setAttribute('data-id', `hero-${pid}`);
              hEl.setAttribute('data-owner', String(pid));
              hEl.setAttribute('data-r', String(r));
              hEl.setAttribute('data-c', String(c));
              const crestSvg = pid === 1
                ? `<svg viewBox="0 0 24 24" class="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L19 7L17 18L12 22L7 18L5 7L12 2Z" fill="currentColor" opacity="0.22"/><path d="M12 2L19 7L17 18L12 22L7 18L5 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 10.5L12 8L15.5 10.5L12 15.5L8.5 10.5Z" fill="currentColor"/></svg>`
                : `<svg viewBox="0 0 24 24" class="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6L9 10L12 3L15 10L20 6L17 18L12 21L7 18L4 6Z" fill="currentColor" opacity="0.22"/><path d="M4 6L9 10L12 3L15 10L20 6L17 18L12 21L7 18L4 6Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="14" r="2.3" fill="currentColor"/></svg>`;
              let hpRingHtml = '';
              if (!mountedPlat) {
                const hpPct = Math.max(0, Math.min(1, hp.hp / 20));
                const circ = 2 * Math.PI * 16;
                const dashOff = (circ * (1 - hpPct)).toFixed(2);
                const ringColor = hpPct > 0.6 ? '#34d399' : (hpPct > 0.3 ? '#fbbf24' : '#f43f5e');
                hpRingHtml = `
                  <svg viewBox="0 0 36 36" class="hero-hp-ring">
                    <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(15,23,42,0.85)" stroke-width="3" />
                    <circle cx="18" cy="18" r="16" fill="none" stroke="${ringColor}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${dashOff}" />
                  </svg>
                  <span class="hero-hp-pill">${hp.hp}</span>
                `;
              }
              const _orbList = Array.isArray(hp.orbit) ? hp.orbit : [];
              let orbitRingHtml = '';
              if (_orbList.length > 0) {
                const _stepDeg = 360 / _orbList.length;
                const _orbSpans = _orbList.map((st, idx) => {
                  const _deg = Math.round(idx * _stepDeg);
                  const _cls = st === 'red' ? 'is-red' : (st === 'blue' ? 'is-blue' : 'is-grey');
                  return `<span class="hero-orbit-stone ${_cls}" style="--orb-deg:${_deg}deg"></span>`;
                }).join('');
                orbitRingHtml = `<div class="hero-orbit-ring" aria-hidden="true">${_orbSpans}</div>`;
              }
              hEl.innerHTML = orbitRingHtml + hpRingHtml + crestSvg;
              hEl.title = `${hp.name} Hero (${hp.hp}/20 HP${mountedPlat ? `, Piloting ${mountedPlat.name}` : ''}) — click to select`;
              hEl.onclick = (e) => {
                if (G.actionMode || p.isAI) return;
                e.stopPropagation();
                if (typeof G !== 'undefined' && G && (G.aiVsAI || G.rankedSpectate || G.winner)) {
                  if (typeof window.tdInspectBoardCell === 'function' && window.tdInspectBoardCell(r, c)) return;
                }
                G.radialSubmenu = null;
                G.selectedPlatformId = null;
                G.selectedBoardItem = isSelHero ? null : { type: 'hero', pid, row: r, col: c };
                SFX.play('click');
                render();
              };
              cell.appendChild(hEl);
            }
          }

          cell.onclick = () => {
            if (typeof G !== 'undefined' && G && (G.aiVsAI || G.rankedSpectate || G.winner)) {
              if (typeof window.tdInspectBoardCell === 'function' && window.tdInspectBoardCell(r, c)) return;
            }
            onCellClick(r, c);
          };
          board.appendChild(cell);
        }
      }

      // Draw each Rectangle as one large unified unit with clear Front & Back
      for (const pl of G.platforms.filter(x => x.shape === 'rect')) {
        const minR = Math.min(pl.row, pl.backRow), maxR = Math.max(pl.row, pl.backRow);
        const minC = Math.min(pl.col, pl.backCol), maxC = Math.max(pl.col, pl.backCol);
        const isVert = pl.row !== pl.backRow;
        const frontFirst = isVert ? (pl.row < pl.backRow) : (pl.col < pl.backCol);
        const isSel = (G.selectedBoardItem && G.selectedBoardItem.type === 'platform' && G.selectedBoardItem.id === pl.id) || G.selectedPlatformId === pl.id;
        const ownerP = G.players[pl.owner];
        const ridingThis = isHeroRiding(ownerP, pl);
        const remA = getPlatActionsRemaining(ownerP, pl);
        const ownerCls = pl.owner === 1 ? 'p1-unit' : 'p2-unit';
        const pilotedCls = ridingThis ? (pl.owner === 1 ? 'platform-piloted-p1' : 'platform-piloted-p2') : '';
        const exhaustedCls = (!ridingThis && remA === 0) ? 'platform-exhausted' : '';
        const selCls = isSel ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.85)]' : '';
        const arrow = pl.row < pl.backRow ? '▲' : (pl.row > pl.backRow ? '▼' : (pl.col < pl.backCol ? '◀' : '▶'));

        const rectEl = document.createElement('div');
        const _tRectStep = G.isTutorial ? getTutorialStepId() : null;
        const rectTutPulse = (pl.owner === 1 && pl.bpId === 'leviathan' && !G.actionMode && (_tRectStep === 'pilot_leviathan' || _tRectStep === 'swarm_defense' || _tRectStep === 'obliteration_beam')) ? 'tutorial-pulse' : '';
        rectEl.className = `rect-unified ${ownerCls} ${pilotedCls} ${exhaustedCls} ${selCls} ${rectTutPulse}`;
        rectEl.setAttribute('data-id', `rect-${pl.id}`);
        rectEl.setAttribute('data-owner', String(pl.owner));
        rectEl.setAttribute('data-r', String(pl.row));
        rectEl.setAttribute('data-c', String(pl.col));
        rectEl.style.left = `calc(${minC * 25}% + 4px)`;
        rectEl.style.top = `calc(${minR * (100 / 6)}% + 4px)`;
        rectEl.style.width = `calc(${(maxC - minC + 1) * 25}% - 8px)`;
        rectEl.style.height = `calc(${(maxR - minR + 1) * (100 / 6)}% - 8px)`;
        rectEl.style.flexDirection = isVert ? (frontFirst ? 'column' : 'column-reverse') : (frontFirst ? 'row' : 'row-reverse');

        const divBorder = isVert
          ? (frontFirst ? 'border-b border-white/25' : 'border-t border-white/25')
          : (frontFirst ? 'border-r border-white/25' : 'border-l border-white/25');
        const rLabel = getUnitMicroLabel(pl);
        const rTrait = getUnitTraitIcon(pl);
        const rPips = ridingThis
          ? `<span class="text-[9px] font-extrabold ${pl.owner === 1 ? 'text-amber-200' : 'text-purple-200'} leading-none" title="Piloted: Unlimited Actions">∞</span>`
          : `<span class="flex items-center gap-0.5">${Array.from({ length: getMaxPlatActions(pl) }, (_, i) =>
              `<span class="w-1.5 h-1.5 rounded-full ${i < remA ? 'bg-cyan-300 shadow-[0_0_4px_#22d3ee]' : 'bg-slate-700/90'}"></span>`
            ).join('')}</span>`;
        const pct = Math.max(0, Math.min(100, Math.round((pl.hp / pl.maxHp) * 100)));
        const barCls = pct > 60 ? 'bg-emerald-400' : (pct > 30 ? 'bg-amber-400' : 'bg-rose-500');

        const _rAnim = G.recentAnim && (Date.now() - G.recentAnim.ts < 650) ? G.recentAnim : null;
        if (_rAnim && _rAnim.platId === pl.id) rectEl.classList.add(_rAnim.kind === 'summon' ? 'anim-summon' : 'anim-move');
        rectEl.innerHTML = `
          <div class="flex-1 flex flex-col items-center justify-between ${divBorder} bg-white/10 p-1">
            <div class="w-full flex items-center justify-between gap-1 leading-none">
              <span class="text-[7.5px] font-extrabold uppercase tracking-wider text-cyan-200">${arrow} FRONT</span>
              ${rPips}
            </div>
            <div class="flex items-center justify-center gap-1.5 mono text-[9px] font-extrabold leading-none">
              <span class="td-stat-pair text-rose-300">${(window.TDArt && window.TDArt.statSwordSvg) || "ATK"}<span>${pl.atk}</span></span>
              <span class="td-stat-pair text-sky-300">${(window.TDArt && window.TDArt.statShieldSvg) || "DEF"}<span>${pl.def}</span></span>
            </div>
            <div class="w-full flex flex-col items-center gap-0.5">
              <span class="mono text-[8.5px] font-extrabold leading-none">${pl.hp}/${pl.maxHp} HP</span>
              <div class="w-full h-1 rounded-full bg-slate-950/90 overflow-hidden border border-white/15">
                <div class="h-full ${barCls} transition-all" style="width:${pct}%"></div>
              </div>
            </div>
          </div>
          <div class="flex-1 flex flex-col items-center justify-center gap-0.5 bg-black/20 px-1">
            <span class="text-[7.5px] font-extrabold tracking-wider uppercase text-slate-100 leading-none">${rLabel}</span>
            <div class="flex items-center gap-1 text-[8px] text-slate-300 leading-none">
              ${rTrait ? `<span title="${rTrait.title}">${rTrait.icon}</span>` : ''}
              <span class="text-sky-300 font-bold">R${pl.range}</span>
            </div>
            <span class="text-[7px] uppercase tracking-wider opacity-60 leading-none">BACK</span>
          </div>
        `;
        board.appendChild(rectEl);
      }

      // Draw adjustable Rectangle outline when in summon_orient mode
      const orientBar = document.getElementById('rectOrientBar');
      if (mode && mode.type === 'summon_orient' && !p.isAI) {
        const [br, bc] = mode.dirs[mode.dirIdx];
        const minR = Math.min(mode.r, br), maxR = Math.max(mode.r, br);
        const minC = Math.min(mode.c, bc), maxC = Math.max(mode.c, bc);
        const isVert = mode.r !== br;
        const frontFirst = isVert ? (mode.r < br) : (mode.c < bc);
        const arrow = mode.r < br ? '▲' : (mode.r > br ? '▼' : (mode.c < bc ? '◀' : '▶'));

        const prevEl = document.createElement('div');
        prevEl.className = 'rect-preview-outline';
        prevEl.style.left = `calc(${minC * 25}% + 3px)`;
        prevEl.style.top = `calc(${minR * (100 / 6)}% + 3px)`;
        prevEl.style.width = `calc(${(maxC - minC + 1) * 25}% - 6px)`;
        prevEl.style.height = `calc(${(maxR - minR + 1) * (100 / 6)}% - 6px)`;
        prevEl.style.flexDirection = isVert ? (frontFirst ? 'column' : 'column-reverse') : (frontFirst ? 'row' : 'row-reverse');
        prevEl.innerHTML = `
          <div class="flex-1 flex flex-col items-center justify-center bg-cyan-400/20 text-[9px] font-extrabold text-cyan-200">${arrow} FRONT</div>
          <div class="flex-1 flex flex-col items-center justify-center bg-slate-900/40 text-[8px] font-bold text-slate-300">BACK</div>
        `;
        board.appendChild(prevEl);

        if (orientBar) {
          orientBar.classList.remove('hidden');
          const cBtn = document.getElementById('rectConfirmBtn');
          if (cBtn) cBtn.textContent = `Confirm (${mode.cost} EP)`;
          const rBtn = document.getElementById('rectRotateBtn');
          if (rBtn) rBtn.disabled = mode.dirs.length <= 1;
        }
      } else if (orientBar) {
        orientBar.classList.add('hidden');
      }

      for (let nr = 0; nr <= 6; nr++) {
        for (let nc = 0; nc <= 4; nc++) {
          const key = `${nr},${nc}`;
          const node = G.nodes[key];
          const dot = document.createElement('div');
          dot.dataset.nodeKey = key;
          dot.style.left = `${(nc / 4) * 100}%`;
          dot.style.top = `${(nr / 6) * 100}%`;

          let cls = 'node-dot ';
          if (nr === 3 && nc === 2) cls += 'aaa-center-node ';
          if (!node) cls += 'empty-node ';
          else if (node.type === 'red') cls += 'stone-telepa ';
          else cls += 'stone-summon ';

          if (G.selectedBoardItem && G.selectedBoardItem.type === 'node' && G.selectedBoardItem.key === key) {
            cls += 'selected-node ';
          }
          const _tNodeStep = G.isTutorial ? getTutorialStepId() : null;
          if ((_tNodeStep === 'level_up' || _tNodeStep === 'duel_contest' || _tNodeStep === 'duel_stances') && node && node.type === 'red') {
            cls += 'tutorial-pulse ';
          } else if (_tNodeStep === 'place_stones_square' && !node && !hasTutorialSquareSummonSpot(G.players[1]) && ((nr === 2 && nc === 1) || (nr === 2 && nc === 2))) {
            cls += 'tutorial-pulse ';
          } else if (typeof getRookieTurn1Cue === 'function' && getRookieTurn1Cue() === 'stone' && !node && !(nr === 3 && nc === 2) && G.players && G.players[1] && spaceToNodeDist(G.players[1].hero.row, G.players[1].hero.col, nr, nc) <= 1) {
            cls += 'tutorial-pulse ';
          }
          let nodeCostLabel = '';
          if (mode && !p.isAI) {
            if (mode.type === 'play_stone' && !node && !(nr === 3 && nc === 2)) {
              const cost = 1 + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
              if (cost <= p.energyPool) {
                cls += 'valid-node ';
                nodeCostLabel = `${cost}EP`;
              }
            } else if ((mode.type === 'absorb_telepa' || mode.type === 'telepathrow_pick_node') && node && node.type === 'red') {
              const opp = G.players[p.id === 1 ? 2 : 1];
              const oppHomeRow = p.id === 1 ? 0 : 5;
              if (!hasHomeBaseAdvantage(opp) || (nr !== oppHomeRow && nr !== oppHomeRow + 1)) {
                const dist = spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
                const cost = mode.type === 'absorb_telepa' ? (1 + dist) : (dist + mode.forceEP);
                if (p.energyPool >= cost) {
                  cls += 'valid-node-target ';
                  nodeCostLabel = `${cost}EP`;
                }
              }
            } else if (mode.type === 'kinetic_siphon' && node && node.type === 'red') {
              const pl = G.platforms.find(x => x.id === mode.platId);
              const opp = G.players[p.id === 1 ? 2 : 1];
              const oppHomeRow = p.id === 1 ? 0 : 5;
              const inOppHome = hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1);
              if (pl && !inOppHome && Math.min(...platCells(pl).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 2) {
                cls += 'valid-node-target ';
                nodeCostLabel = '2EP';
              }
            }
          }
          const isDuelNode = typeof G !== 'undefined' && G.activeDuelNode && G.activeDuelNode.nr === nr && G.activeDuelNode.nc === nc;
          const isThrowSrcNode = mode && mode.type === 'telepathrow_target' && !mode.fromOrbit && mode.srcRow === nr && mode.srcCol === nc;
          if (node && node.type === 'red' && (isDuelNode || isThrowSrcNode || cls.includes('valid-node-target'))) {
            cls += 'telepa-targeted ';
          }
          dot.className = cls;
          if (nodeCostLabel) {
            const nb = document.createElement('span');
            nb.className = 'node-cost-badge';
            nb.textContent = nodeCostLabel;
            dot.appendChild(nb);
          }
          dot.dataset.nodeKey = `${nr},${nc}`;
          dot.setAttribute('tabindex', '0');
          dot.setAttribute('role', 'button');
          dot.setAttribute('aria-label', node ? `${node.type === 'red' ? 'Red' : 'Grey'} stone node at row ${6 - nr}, col ${nc + 1}` : `Node intersection row ${6 - nr}, col ${nc + 1}`);
          dot.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onNodeClick(nr, nc); } };
          dot.onclick = (e) => { e.stopPropagation(); onNodeClick(nr, nc); };
          nodeLayer.appendChild(dot);
        }
      }
      if (mode && mode.type === 'telepathrow_target') {
        const oppP = G.players[p.id === 1 ? 2 : 1];
        const enemyPlat = G.platforms.find(x => x.owner !== p.id);
        if (G.isTutorial && enemyPlat) {
          CombatFX.setTelepathrowTracer(mode.srcRow, mode.srcCol, !!mode.fromOrbit, enemyPlat.row, enemyPlat.col);
        } else if (oppP && oppP.hero) {
          CombatFX.setTelepathrowTracer(mode.srcRow, mode.srcCol, !!mode.fromOrbit, oppP.hero.row, oppP.hero.col);
        } else if (enemyPlat) {
          CombatFX.setTelepathrowTracer(mode.srcRow, mode.srcCol, !!mode.fromOrbit, enemyPlat.row, enemyPlat.col);
        } else {
          CombatFX.clearDuelTracer('telepathrow');
        }
      } else {
        CombatFX.clearDuelTracer('telepathrow');
      }
      _tdReconcileBoard(realBoard, board);
      _tdReconcileChildren(realNodeLayer, nodeLayer);
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterRenderBoard)) {
        for (const fn of TDHooks.afterRenderBoard) { try { fn(realBoard, realNodeLayer); } catch (e) {} }
      }
      renderRadialMenu();
      if (G && G.isTutorial && typeof renderTutorialHudArrows === 'function') {
        requestAnimationFrame(() => renderTutorialHudArrows(getTutorialSteps()[G.tutorialStep]));
      }
    }

    function getNodeContextActions(p, nr, nc) {
      const key = `${nr},${nc}`;
      const node = G.nodes[key];
      const items = [];
      const dist = spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);

      if (!node) {
        if (nr === 3 && nc === 2) {
          return { title: `Center Node (${nr},${nc})`, items, emptyMsg: 'Center Node (3,2) is reserved for Red Telepastones.' };
        }
        const cost = 1 + dist;
        const hasPool = p.stonePool > 0;
        const hasOrbit = countOrbit(p, 'grey') > 0;
        if (G.isTutorial && !isTutorialActionAllowed('play_stone')) {
          return { title: `Empty Node (${nr},${nc})`, items, emptyMsg: 'Follow the tutorial step above.' };
        }
        if (hasPool) {
          items.push({
            id: 'node_stone_pool',
            label: 'Place Stone (Pool)',
            cost: `${cost} EP`,
            dis: p.energyPool < cost,
            reason: p.energyPool < cost ? `Need ${cost} EP` : '',
            run: () => { G.actionMode = { type: 'play_stone', source: 'pool' }; onNodeClick(nr, nc); }
          });
        }
        if (hasOrbit) {
          items.push({
            id: 'node_stone_orbit',
            label: 'Place Stone (Orbit)',
            cost: `${cost} EP`,
            dis: p.energyPool < cost,
            reason: p.energyPool < cost ? `Need ${cost} EP` : '',
            run: () => { G.actionMode = { type: 'play_stone', source: 'orbit' }; onNodeClick(nr, nc); }
          });
        }
        if (!hasPool && !hasOrbit) {
          items.push({
            id: 'node_no_stone',
            label: 'Place Summoning Stone',
            cost: `${cost} EP`,
            dis: true,
            reason: 'No Stones',
            run: null
          });
        }
        return { title: `Empty Node (${nr},${nc})`, items, emptyMsg: 'No stone actions available here.' };
      }

      if (node.type === 'red') {
        const opp = G.players[p.id === 1 ? 2 : 1];
        const oppHomeRow = p.id === 1 ? 0 : 5;
        const inOppHome = hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1);
        if (inOppHome) {
          return { title: `Red Telepastone (${nr},${nc})`, items, emptyMsg: 'Protected inside enemy Home Base.' };
        }
        if (G.isTutorial && !isTutorialActionAllowed('node_absorb')) {
          return { title: `Red Telepastone (${nr},${nc})`, items, emptyMsg: 'Follow the tutorial step above.' };
        }
        const absCost = 1 + dist;
        items.push({
          id: 'node_absorb',
          label: 'Absorb Stone',
          cost: `${absCost} EP`,
          dis: p.energyPool < absCost || p.orbit.length >= 8,
          reason: p.orbit.length >= 8 ? 'Orbit 8/8' : (p.energyPool < absCost ? `Need ${absCost} EP` : ''),
          run: () => { if (p && p.hero) CombatFX.setDuelTracer(nr, nc, p.hero, 'absorb'); G.actionMode = { type: 'absorb_telepa' }; onNodeClick(nr, nc); setTimeout(() => CombatFX.clearDuelTracer('absorb'), 900); }
        });
        if (!G.isTutorial) for (const f of [1, 2, 3, 4]) {
          const tCost = dist + f;
          items.push({
            id: `node_throw_${f}`,
            label: `Throw ${f}d4`,
            cost: `${tCost} EP`,
            dis: p.energyPool < tCost,
            reason: p.energyPool < tCost ? `Need ${tCost} EP` : '',
            run: () => {
              G.actionMode = { type: 'telepathrow_target', fromOrbit: false, nodeKey: key, srcRow: nr, srcCol: nc, baseCost: dist, forceEP: f };
              SFX.play('click');
              render();
            }
          });
        }
        const tsPlats = G.isTutorial ? [] : G.platforms.filter(x => x.owner === p.id && hasBpAbility(x, 'kinetic_siphon') && Math.min(...platCells(x).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 2);
        for (const ts of tsPlats) {
          items.push({
            id: `node_siphon_${ts.id}`,
            label: 'Kinetic Siphon',
            cost: '2 EP',
            dis: p.energyPool < 2 || p.orbit.length >= 8,
            reason: p.orbit.length >= 8 ? 'Orbit 8/8' : (p.energyPool < 2 ? 'Need 2 EP' : ''),
            run: () => { G.actionMode = { type: 'kinetic_siphon', platId: ts.id }; onNodeClick(nr, nc); }
          });
        }
        return { title: `Red Telepastone (${nr},${nc})`, items, emptyMsg: 'No actions available.' };
      }

      const ownerLabel = node.owner === 1 ? 'P1' : (node.owner === 2 ? 'P2' : 'Neutral');
      return { title: `Summon Stone (${ownerLabel})`, items, emptyMsg: 'Enables summoning on adjacent spaces.' };
    }

    function getTileContextActions(p, r, c, hasEnemy) {
      if (G.isTutorial && isTutorialHudTour()) return [];
      const items = [];
      const shortName = (n) => n.replace(/\s*\([^)]*\)/, '');
      if (hasEnemy) {
        if (G.isTutorial && !isTutorialActionAllowed('atk_plat') && !isTutorialActionAllowed('pds') && !isTutorialActionAllowed('obliteration')) return [];
        const myPlats = G.platforms.filter(x => x.owner === p.id);
        const enemyHero = heroAt(r, c);
        for (const pl of myPlats) {
          const dist = platDist(pl, r, c);
          const scost = SHAPE_COST[pl.shape];
          const canPlat = canUsePlatAction(p, pl);
          if (dist >= 1 && dist <= pl.range) {
            if (!G.isTutorial || isTutorialActionAllowed('atk_plat')) {
              const dis = !canPlat || p.energyPool < scost;
              const reason = !canPlat ? 'Used' : (p.energyPool < scost ? `Need ${scost} EP` : '');
              items.push({
                id: `tile_atk_${pl.id}`,
                label: `Attack ${shortName(pl.name)}`,
                wide: true,
                cost: `${scost} EP`,
                dis,
                reason,
                run: () => { G.actionMode = { type: 'attack', platId: pl.id, splitMode: false }; onCellClick(r, c); }
              });
            }
            if (hasBpAbility(pl, 'obliteration_beam') && enemyHero && enemyHero.id !== p.id && (!G.isTutorial || isTutorialActionAllowed('obliteration'))) {
              const oDis = !!pl.obliteratedThisRound || !canPlat || p.energyPool < scost;
              const oReason = pl.obliteratedThisRound ? '1/round' : (!canPlat ? 'Used' : (p.energyPool < scost ? `Need ${scost} EP` : ''));
              items.push({
                id: `tile_oblit_${pl.id}`,
                label: 'Obliteration Beam',
                cost: `${scost} EP`,
                dis: oDis,
                reason: oReason,
                run: () => { G.actionMode = { type: 'obliteration_beam', platId: pl.id }; onCellClick(r, c); }
              });
            }
          }
          if (hasBpAbility(pl, 'point_defense') && dist >= 1 && dist <= 1 && (!G.isTutorial || isTutorialActionAllowed('pds'))) {
            items.push({
              id: `tile_pds_${pl.id}`,
              label: 'Defense Swarm',
              cost: '2 EP',
              dis: p.energyPool < 2,
              reason: p.energyPool < 2 ? 'Need 2 EP' : '',
              run: () => { G.actionMode = { type: 'pds', platId: pl.id }; onCellClick(r, c); }
            });
          }
          if (hasBpAbility(pl, 'shrapnel_mortar') && dist === 2) {
            items.push({
              id: `tile_mortar_${pl.id}`,
              label: 'Shrapnel Mortar',
              cost: '3 EP',
              dis: p.energyPool < 3,
              reason: p.energyPool < 3 ? 'Need 3 EP' : '',
              run: () => { G.actionMode = { type: 'mortar', platId: pl.id }; onCellClick(r, c); }
            });
          }
        }
        return items;
      }

      // Empty tile: Move Hero, Move Platform, Summon Blueprint, or Mortar Splash
      if (boardDist(p.hero.row, p.hero.col, r, c) === 1 && (!G.isTutorial || isTutorialActionAllowed('move_hero'))) {
        items.push({
          id: 'tile_move_hero',
          label: 'Move Hero',
          cost: '1 EP',
          dis: p.energyPool < 1,
          reason: p.energyPool < 1 ? 'Need 1 EP' : '',
          run: () => { G.actionMode = { type: 'move_hero' }; onCellClick(r, c); }
        });
      }
      if (!G.isTutorial || isTutorialActionAllowed('move_plat')) for (const pl of G.platforms.filter(x => x.owner === p.id)) {
        const dist = boardDist(pl.row, pl.col, r, c);
        const scost = SHAPE_COST[pl.shape];
        if (dist > 0 && dist <= pl.move && canMovePlatformTo(p, r, c, pl)) {
          const canPlat = canUsePlatAction(p, pl);
          const dis = !canPlat || p.energyPool < scost;
          items.push({
            id: `tile_move_plat_${pl.id}`,
            label: `Move ${shortName(pl.name)}`,
            wide: true,
            cost: `${scost} EP`,
            dis,
            reason: !canPlat ? 'Used' : (p.energyPool < scost ? `Need ${scost} EP` : ''),
            run: () => { G.actionMode = { type: 'move_platform', platId: pl.id }; onCellClick(r, c); }
          });
        }
        if (hasBpAbility(pl, 'shrapnel_mortar') && platDist(pl, r, c) === 2) {
          items.push({
            id: `tile_mortar_${pl.id}`,
            label: 'Shrapnel Mortar',
            cost: '3 EP',
            dis: p.energyPool < 3,
            reason: p.energyPool < 3 ? 'Need 3 EP' : '',
            run: () => { G.actionMode = { type: 'mortar', platId: pl.id }; onCellClick(r, c); }
          });
        }
      }
      if (!G.isTutorial || isTutorialActionAllowed('summon_dock')) for (const bay of getEquippedBays(p)) {
        const bp = bay.blueprint;
        if (canSummonAt(p, bp, r, c)) {
          const cost = bp.stars + boardDist(p.hero.row, p.hero.col, r, c);
          items.push({
            id: `tile_summon_${bay.id}`,
            label: `Summon ${shortName(bp.name)}`,
            wide: true,
            cost: `${cost} EP`,
            dis: p.energyPool < cost,
            reason: p.energyPool < cost ? `Need ${cost} EP` : '',
            run: () => { G.actionMode = { type: 'summon', bp, bayId: bay.id }; onCellClick(r, c); }
          });
        }
      }
      return items;
    }

    function clampSmartCardInBounds(card, container) {
      if (!card || !container) return;
      const cRect = container.getBoundingClientRect();
      if (!cRect.width || !cRect.height) return;
      const pad = 8;
      // Keep card within both the board container and visible viewport
      const minTop = Math.max(pad, pad - cRect.top);
      const maxBottom = Math.min(cRect.height - pad, window.innerHeight - pad - cRect.top);
      const availH = Math.max(140, maxBottom - minTop);
      card.style.overflowY = 'auto';
      card.style.maxHeight = `${Math.floor(availH)}px`;

      const rect = card.getBoundingClientRect();
      const cardTop = rect.top - cRect.top;
      const cardH = rect.height;
      // Switch to explicit top positioning and clamp vertically inside [minTop, maxBottom]
      if (cardTop < minTop || (cardTop + cardH) > maxBottom) {
        card.style.bottom = 'auto';
        const clampedTop = Math.max(minTop, Math.min(cardTop, maxBottom - cardH));
        card.style.top = `${Math.round(clampedTop)}px`;
      }
      // Keep horizontally inside container/viewport (desktop; mobile stays centered)
      if (!document.body.classList.contains('mobile-mode')) {
        const minLeft = Math.max(pad, pad - cRect.left);
        const maxRight = Math.min(cRect.width - pad, window.innerWidth - pad - cRect.left);
        const r2 = card.getBoundingClientRect();
        const cardLeft = r2.left - cRect.left;
        const cardW = r2.width;
        if (cardLeft < minLeft || (cardLeft + cardW) > maxRight) {
          card.style.right = 'auto';
          const clampedLeft = Math.max(minLeft, Math.min(cardLeft, maxRight - cardW));
          card.style.left = `${Math.round(clampedLeft)}px`;
        }
      }
    }

    function clampCardToViewport(cardEl) {
      if (!cardEl || typeof window === 'undefined') return;
      requestAnimationFrame(() => {
        try {
          const rect = cardEl.getBoundingClientRect();
          const pad = 10;
          let dx = 0, dy = 0;
          if (rect.left < pad) dx = pad - rect.left;
          else if (rect.right > window.innerWidth - pad) dx = (window.innerWidth - pad) - rect.right;
          if (rect.top < pad) dy = pad - rect.top;
          else if (rect.bottom > window.innerHeight - pad) dy = (window.innerHeight - pad) - rect.bottom;
          if (dx !== 0 || dy !== 0) {
            cardEl.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
          }
        } catch (e) {}
      });
    }

    function renderRadialMenu() {
      const rm = document.getElementById('radialMenu');
      if (!rm) return;
      rm.innerHTML = '';
      const p = G.players[G.activePlayer];
      const launchLock = !G.winner && !p.isAI && isPendingHangarLaunch(p.id);
      if (launchLock && !G.actionMode) {
        const lp = G.platforms.find(x => x.id === G.pendingHangarLaunch.platId);
        if (lp) {
          G.selectedPlatformId = lp.id;
          G.selectedBoardItem = { type: 'platform', id: lp.id, row: lp.row, col: lp.col };
        }
      }
      const sel = G.selectedBoardItem;
      if (G.pendingReaction && !G.winner) {
        const rx = G.pendingReaction;
        const tp = rx.targetPlat;
        const defP = rx.defender;
        rm.classList.remove('hidden');
        const card = document.createElement('div');
        card.className = `smart-menu-card ${defP.id === 1 ? 'glow-p1' : 'glow-p2'} space-y-1.5`;
        card.onclick = (e) => e.stopPropagation();
        if (tp.row <= 2) card.style.top = `${Math.min(72, ((tp.row + 1) / 6) * 100 + 1.5)}%`;
        else card.style.bottom = `${Math.min(72, ((6 - tp.row) / 6) * 100 + 1.5)}%`;
        if (tp.col <= 1) card.style.left = `${Math.max(2, (tp.col / 4) * 100 + 1.5)}%`;
        else card.style.right = `${Math.max(2, ((3 - tp.col) / 4) * 100 + 1.5)}%`;
        const titleColor = defP.id === 1 ? 'text-amber-300' : 'text-purple-300';
        if (rx.kind === 'phalanx_advance') {
          const tileBtns = (rx.tiles || []).map((t, idx) =>
            `<button type="button" data-phx-idx="${idx}" class="phx-adv-btn w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-[11px] font-extrabold text-white">${t.arrow} Advance to (${t.r + 1},${t.c + 1})</button>`
          ).join('');
          card.innerHTML = `
            <div class="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-700/70">
              <div class="min-w-0">
                <span class="aaa-rx-badge amber mb-0.5">Counter-Advance</span>
                <div class="text-[11.5px] font-black ${titleColor} truncate tracking-wide">PHALANX ADVANCE</div>
              </div>
              <span class="mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700/80 text-slate-300 shrink-0">${tp.hp}/${tp.maxHp} HP</span>
            </div>
            <div class="text-[10.5px] text-slate-300 leading-snug">Advance <b class="text-white">${tp.name.replace(/\s*\([^)]*\)/, '')}</b> toward the attacker (or click a highlighted tile).</div>
            <div class="flex flex-col gap-1.5 pt-0.5">
              ${tileBtns}
              <button id="phxStayBtn" type="button" class="aaa-rx-btn slate">Stay Put</button>
            </div>
          `;
          rm.appendChild(card); clampCardToViewport(card);
          card.querySelectorAll('.phx-adv-btn').forEach(btn => {
            btn.onclick = () => rx.onSelect(rx.tiles[Number(btn.dataset.phxIdx)]);
          });
          card.querySelector('#phxStayBtn').onclick = () => rx.onSelect(null);
        } else if (rx.kind === 'reactive_plating') {
          const curEP = rx.reactEP || 1;
          const curDice = curEP * 3 + (rx.aegisBonus || 0);
          card.innerHTML = `
            <div class="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-700/70">
              <div class="min-w-0">
                <span class="aaa-rx-badge purple mb-0.5">Armor Surge</span>
                <div class="text-[11.5px] font-black text-purple-200 truncate tracking-wide">REACTIVE PLATING</div>
              </div>
              <span class="mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700/80 text-slate-300 shrink-0">${tp.hp}/${tp.maxHp} HP</span>
            </div>
            <div class="text-[10.5px] text-slate-300 leading-snug">${rx.attackerName} (${rx.atkDesc}) targets <b class="text-white">${tp.name.replace(/\s*\([^)]*\)/, '')}</b>.${rx.aegisBonus ? '<div class="text-emerald-300 font-bold mt-0.5">Grid Defense: +1d4 DEF</div>' : ''}</div>
            <div class="bg-purple-950/55 border border-purple-500/45 rounded-lg p-2 space-y-1.5 shadow-inner">
              <div class="flex items-center justify-between text-[10px] font-bold">
                <span class="text-purple-200 uppercase tracking-wider">Alloc EP (3d4/EP)</span>
                <span id="smartReactReadout" class="mono font-black text-purple-200">${curEP} EP (${curDice}d4)</span>
              </div>
              <input id="smartReactSlider" type="range" min="1" max="${rx.maxReactEP}" value="${curEP}" class="w-full accent-purple-400 cursor-pointer" />
            </div>
            <div class="grid grid-cols-2 gap-1.5 pt-0.5">
              <button id="smartSkipDef" class="aaa-rx-btn slate">Take Hit</button>
              <button id="smartReactDef" class="aaa-rx-btn purple">Defend (${curEP} EP)</button>
            </div>
          `;
          rm.appendChild(card); clampCardToViewport(card);
          const slider = card.querySelector('#smartReactSlider');
          const readout = card.querySelector('#smartReactReadout');
          const reactBtn = card.querySelector('#smartReactDef');
          if (slider) {
            slider.oninput = () => {
              const ep = Math.min(rx.maxReactEP, Math.max(1, Number(slider.value) || 1));
              rx.reactEP = ep;
              const dice = ep * 3 + (rx.aegisBonus || 0);
              if (readout) readout.textContent = `${ep} EP (${dice}d4)`;
              if (reactBtn) reactBtn.textContent = `Defend (${ep} EP)`;
            };
          }
          card.querySelector('#smartSkipDef').onclick = () => rx.onSkip();
          card.querySelector('#smartReactDef').onclick = () => rx.onReact(rx.reactEP || 1);
        } else {
          card.innerHTML = `
            <div class="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-700/70">
              <div class="min-w-0">
                <span class="aaa-rx-badge ${rx.canOverdrive ? 'amber' : ''} mb-0.5">Defense Intercept</span>
                <div class="text-[11.5px] font-black ${titleColor} truncate tracking-wide">DEFEND REACTION</div>
              </div>
              <span class="mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-950/90 border border-slate-700/80 text-slate-300 shrink-0">${tp.hp}/${tp.maxHp} HP</span>
            </div>
            <div class="text-[10.5px] text-slate-300 leading-snug">${rx.attackerName} (${rx.atkDesc}) targets <b class="text-white">${tp.name.replace(/\s*\([^)]*\)/, '')}</b>.${rx.aegisBonus ? '<div class="text-emerald-300 font-bold mt-0.5">Grid Defense: +1d4 DEF</div>' : ''}</div>
            <div class="flex flex-col gap-1.5 pt-0.5">
              ${rx.canStd ? `<button id="smartDoDef" class="aaa-rx-btn cyan ${G.isTutorial && getTutorialStepId() === 'defend' ? 'tutorial-pulse' : ''}">Defend (${rx.defCost} EP &bull; ${rx.baseDefDice}d4)</button>` : ''}
              ${rx.canOverdrive ? `<button id="smartOverdriveDef" class="aaa-rx-btn amber">Aegis Overdrive (3 EP &bull; ${8 + (rx.aegisBonus || 0)}d4)</button>` : ''}
              <button id="smartSkipDef" class="aaa-rx-btn slate">Take Hit (0 EP)</button>
            </div>
          `;
          rm.appendChild(card); clampCardToViewport(card);
          card.querySelector('#smartSkipDef').onclick = () => rx.onSkip();
          if (rx.canStd) card.querySelector('#smartDoDef').onclick = () => rx.onDefend();
          if (rx.canOverdrive) card.querySelector('#smartOverdriveDef').onclick = () => rx.onOverdrive();
        }
        return;
      }
      const isOrientMode = G.actionMode && G.actionMode.type === 'summon_orient';
      if (G.winner || UIState.menuPaused || (G.actionMode && !isOrientMode) || p.isAI || (!sel && !isOrientMode)) {
        G.radialSubmenu = null;
        rm.classList.add('hidden');
        return;
      }
      if (isOrientMode) {
        const m = G.actionMode;
        const [br, bc] = m.dirs[m.dirIdx];
        const dirLabel = m.r < br ? '▲ North' : (m.r > br ? '▼ South' : (m.c < bc ? '◀ West' : '▶ East'));
        const titleTxt = `Summon ${m.bp.name.replace(/\s*\([^)]*\)/, '')}`;
        rm.classList.remove('hidden');
        const card = document.createElement('div');
        card.className = `smart-menu-card ${p.id === 1 ? 'glow-p1' : 'glow-p2'} space-y-1.5`;
        card.onclick = (e) => e.stopPropagation();
        if (m.r <= 2) card.style.top = `${Math.min(72, ((m.r + 1) / 6) * 100 + 1.5)}%`;
        else card.style.bottom = `${Math.min(72, ((6 - m.r) / 6) * 100 + 1.5)}%`;
        if (m.c <= 1) card.style.left = `${Math.max(2, (m.c / 4) * 100 + 1.5)}%`;
        else card.style.right = `${Math.max(2, ((3 - m.c) / 4) * 100 + 1.5)}%`;
        const titleColor = p.id === 1 ? 'text-amber-300' : 'text-purple-300';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-1 pb-1 border-b border-slate-700/80">
            <span class="text-[11px] font-extrabold ${titleColor} truncate">${titleTxt}</span>
            
          </div>
          <div class="text-[10px] text-cyan-200 font-semibold">Facing: <span class="text-white">${dirLabel}</span></div>
          <div class="flex flex-col gap-1">
            <button id="smartOrientRotateBtn" class="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-cyan-200 disabled:opacity-40" ${m.dirs.length <= 1 ? 'disabled' : ''}>Rotate &#8635; (${m.dirIdx + 1}/${m.dirs.length})</button>
            <button id="smartOrientConfirmBtn" class="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white shadow">Summon (${m.cost} EP)</button>
            
          </div>
        `;
        rm.appendChild(card); clampCardToViewport(card);
        card.querySelector('#smartOrientRotateBtn').onclick = () => {
          m.dirIdx = (m.dirIdx + 1) % m.dirs.length;
          SFX.play('click');
          render();
        };
        card.querySelector('#smartOrientConfirmBtn').onclick = () => {
          const bay = p.dock.find(b => b.id === m.bayId && b.status === 'equipped' && b.blueprint);
          if (!bay || p.energyPool < m.cost) return;
          spendEP(p, m.cost);
          summonFromDockBay(p, bay, m.r, m.c, m.dirs[m.dirIdx]);
          SFX.play('stone');
          addLog(`${p.name} summoned ${m.bp.name} at (${m.r + 1},${m.c + 1}) for ${m.cost} EP.`, 'text-emerald-300');
          endActionTurn();
        };
        const _socb = card.querySelector('#smartOrientCancelBtn'); if (_socb) _socb.onclick = () => {
          G.actionMode = { type: 'summon', bp: m.bp, bayId: m.bayId };
          SFX.play('click');
          render();
        };
        const _socfb = card.querySelector('#smartOrientCancelFullBtn'); if (_socfb) _socfb.onclick = () => {
          G.actionMode = null;
          G.selectedBoardItem = null;
          SFX.play('click');
          render();
        };
        return;
      }

      let anchorR = sel.row, anchorC = sel.col;
      let selPlat = null;
      let unitTitle = '';
      let switchBtnHtml = '';
      let ridingAny = false;

      let tileMode = null;
      let cardStatsHtml = '';
      const buildHeroStatsHtml = (hpOwner) => {
        const redC = countOrbit(hpOwner, 'red');
        const orbDots = Array.from({ length: 8 }, (_, i) => {
          const st = hpOwner.orbit[i];
          if (st === 'red') return '<span class="w-2.5 h-2.5 rounded-full bg-rose-500 border border-rose-200"></span>';
          if (st === 'blue') return '<span class="w-2.5 h-2.5 rounded-full bg-sky-400 border border-sky-100"></span>';
          if (st === 'grey') return '<span class="w-2.5 h-2.5 rounded-full bg-slate-400 border border-slate-200"></span>';
          return '<span class="w-2.5 h-2.5 rounded-full bg-slate-950 border border-slate-700/80"></span>';
        }).join('');
        return `
          <div class="bg-slate-950/85 border border-slate-700/80 rounded-lg p-1.5 text-[10px] space-y-1">
            <div class="flex items-center justify-between gap-1 mono font-bold">
              <span class="text-rose-300">HP ${hpOwner.hp}/20</span>
              <span class="text-cyan-300">${hpOwner.energyPool}/18 EP <span class="text-slate-500">(${hpOwner.energyBank}B)</span></span>
              <span class="text-emerald-300">Regen ${hpOwner.regen}</span>
            </div>
            <div class="flex items-center justify-between gap-1">
              <span class="text-[9.5px] text-slate-400 font-semibold">Orbit <span class="mono text-rose-300 font-bold">(${redC}R)</span></span>
              <div class="flex items-center gap-0.5">${orbDots}</div>
            </div>
          </div>
        `;
      };
      if (sel.type === 'hero' && sel.pid === p.id) {
        anchorR = p.hero.row;
        anchorC = p.hero.col;
        ridingAny = G.platforms.some(x => x.owner === p.id && isHeroRiding(p, x));
        const _hLv = typeof getPilotLevel === 'function' ? getPilotLevel(p) : (p.maxPilotLevel || 1);
        const _hName = (p.name && p.name !== 'You (P1)') ? p.name : `Hero P${p.id}`;
        unitTitle = `${_hName} • Lv${_hLv} (${p.energyPool} EP)`;
        cardStatsHtml = '';
        if (ridingAny) {
          switchBtnHtml = `<button id="smartSwitchBtn" class="px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-[10px] font-bold text-cyan-200">Platform</button>`;
        }
      } else if (sel.type === 'hero' && sel.pid !== p.id) {
        const eh = G.players[sel.pid];
        anchorR = eh.hero.row;
        anchorC = eh.hero.col;
        const _ehName = (eh && eh.name && eh.name !== `Player ${sel.pid}`) ? eh.name : `Enemy P${sel.pid}`;
        unitTitle = `${_ehName}`;
        cardStatsHtml = buildHeroStatsHtml(eh);
        switchBtnHtml = `<button id="smartInspectEnemyDockBtn" class="px-2 py-0.5 rounded bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/60 text-[10px] font-bold text-purple-200">Inspect Dock</button>`;
        tileMode = 'enemy';
      } else if (sel.type === 'platform') {
        const anyPlat = G.platforms.find(x => x.id === sel.id);
        if (!anyPlat) { G.radialSubmenu = null; rm.classList.add('hidden'); return; }
        anchorR = anyPlat.row;
        anchorC = anyPlat.col;
        const ownerP = G.players[anyPlat.owner];
        const ridingPlat = isHeroRiding(ownerP, anyPlat);
        const maxActs = getMaxPlatActions(anyPlat);
        const remActs = getPlatActionsRemaining(ownerP, anyPlat);
        const actLabel = ridingPlat ? '∞ (Piloted)' : `${remActs}/${maxActs} left`;
        const shapeName = anyPlat.shape === 'rect' ? 'Rectangle' : (anyPlat.shape === 'square' ? 'Square' : 'Circle');
        const traits = [];
        if (anyPlat.armor) traits.push(`Armor -${anyPlat.armor}`);
        if (anyPlat.explosive) traits.push('Explosive');
        if (anyPlat.phase) traits.push('Phase');
        if (anyPlat.pierce) traits.push('Pierce');
        let abilUsesHtml = '';
        if (hasBpAbility(anyPlat, 'retaliatory_judgement')) {
          abilUsesHtml = `<div class="flex flex-wrap gap-1 mt-1">
            <span class="px-1 py-0.5 rounded ${anyPlat.obliteratedThisRound ? 'bg-slate-800 text-slate-400' : 'bg-rose-500/20 text-rose-200 border border-rose-500/40'}">Obliteration: ${anyPlat.obliteratedThisRound ? '0/1' : '1/1'}</span>
            <span class="px-1 py-0.5 rounded ${anyPlat.retaliatedThisRound ? 'bg-slate-800 text-slate-400' : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'}">Retaliate: ${anyPlat.retaliatedThisRound ? '0/1' : '1/1'}</span>
            <span class="px-1 py-0.5 rounded bg-cyan-500/15 text-cyan-200">Swarm: ∞</span>
          </div>`;
        } else if (hasBpAbility(anyPlat, 'shock_vanguard')) {
          abilUsesHtml = `<div class="mt-0.5 text-cyan-300 font-semibold">Blitz Uses: ${ridingPlat ? '∞ (Piloted)' : `${remActs}/${maxActs} this round`}</div>`;
        } else if (hasBpAbility(anyPlat, 'twin_needle')) {
          abilUsesHtml = `<div class="mt-0.5 text-cyan-300 font-semibold">Split Focus Uses: ${ridingPlat ? '∞ (Piloted)' : `${remActs}/${maxActs} this round`}</div>`;
        } else if (['phalanx', 'dreadnought', 'longshot', 'siege_sentinel', 'tectonic_sovereign'].includes(anyPlat.bpId)) {
          abilUsesHtml = `<div class="mt-0.5 text-cyan-300 font-semibold">Special Uses: Unlimited (EP-based)</div>`;
        } else if (['vanguard', 'apex'].includes(anyPlat.bpId)) {
          abilUsesHtml = `<div class="mt-0.5 text-amber-300 font-semibold">Special: Triggers on Destroy</div>`;
        } else {
          abilUsesHtml = `<div class="mt-0.5 text-emerald-300 font-semibold">Special: Always Active (Passive)</div>`;
        }
        cardStatsHtml = `
          <div class="bg-slate-950/85 border border-slate-700/80 rounded-lg p-1.5 text-[10px] space-y-1">
            <div class="flex items-center justify-between gap-1 text-slate-300">
              <span class="font-bold text-emerald-300">HP ${anyPlat.hp}/${anyPlat.maxHp}</span>
              <span class="text-amber-300 font-bold">${anyPlat.stars}★ ${shapeName}</span>
              <span class="mono text-cyan-300 font-bold">${SHAPE_COST[anyPlat.shape]} EP/Act</span>
            </div>
            <div class="grid grid-cols-4 gap-1 text-center mono bg-slate-900/90 rounded px-1 py-0.5 border border-slate-800">
              <div><span class="text-slate-400">MOV</span> <b class="text-slate-100">${anyPlat.move}</b></div>
              <div><span class="text-slate-400">RNG</span> <b class="text-slate-100">${anyPlat.range}</b></div>
              <div><span class="text-slate-400">ATK</span> <b class="text-rose-300">${anyPlat.atk}d4${anyPlat.atkBonus ? `+${anyPlat.atkBonus}` : ''}</b></div>
              <div><span class="text-slate-400">DEF</span> <b class="text-sky-300">${anyPlat.def}d4</b></div>
            </div>
            <div class="flex items-center justify-between gap-1 text-[10px]">
              <span class="text-slate-400">Actions Left:</span>
              <span class="font-bold ${ridingPlat || remActs > 0 ? 'text-emerald-300' : 'text-rose-400'}">${actLabel}</span>
            </div>
            ${traits.length ? `<div class="text-[9.5px] text-purple-300 font-semibold">Traits: ${traits.join(' • ')}</div>` : ''}
            <div class="text-[9.5px] text-slate-300 leading-snug border-t border-slate-800 pt-1">
              ${anyPlat.ability}
              ${abilUsesHtml}
            </div>
          </div>
        `;
        if (anyPlat.owner === p.id) {
          selPlat = anyPlat;
          unitTitle = selPlat.name.replace(/\s*\([^)]*\)/, '');
          if (ridingPlat) {
            switchBtnHtml = `<button id="smartSwitchBtn" class="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-bold text-amber-200">Hero</button>`;
          }
        } else {
          unitTitle = `Enemy: ${anyPlat.name.replace(/\s*\([^)]*\)/, '')}`;
          tileMode = 'enemy';
        }
      } else if (sel.type === 'cell') {
        anchorR = sel.row;
        anchorC = sel.col;
        unitTitle = `Empty Tile (${anchorR + 1},${anchorC + 1})`;
        tileMode = 'empty';
      } else if (sel.type === 'node') {
        anchorR = sel.nr;
        anchorC = sel.nc;
        unitTitle = getNodeContextActions(p, sel.nr, sel.nc).title;
        tileMode = 'node';
      } else {
        G.radialSubmenu = null;
        rm.classList.add('hidden');
        return;
      }

      rm.classList.remove('hidden');
      const card = document.createElement('div');
      card.className = `smart-menu-card ${p.id === 1 ? 'glow-p1' : 'glow-p2'} space-y-1.5 max-h-[78vh] overflow-y-auto scrollbar-thin`;
      if (cardStatsHtml || (tileMode === 'enemy' && G.radialSubmenu === 'enemy_telepa')) card.style.width = '248px';
      card.onclick = (e) => e.stopPropagation();

      // Auto-Flipping Quadrant Positioning:
      // Top half (rows 0-2) opens below; Bottom half (rows 3-5) opens above.
      // Left cols (0-1) expands right; Right cols (2-3) expands left.
      if (tileMode === 'node') {
        if (anchorR <= 3) {
          card.style.top = `${Math.min(72, (anchorR / 6) * 100 + 2)}%`;
        } else {
          card.style.bottom = `${Math.min(72, ((6 - anchorR) / 6) * 100 + 2)}%`;
        }
        if (anchorC <= 2) {
          card.style.left = `${Math.max(2, Math.min(48, (anchorC / 4) * 100 + 1.5))}%`;
        } else {
          card.style.right = `${Math.max(2, Math.min(48, ((4 - anchorC) / 4) * 100 + 1.5))}%`;
        }
      } else {
        if (anchorR <= 2) {
          card.style.top = `${((anchorR + 1) / 6) * 100 + 1.5}%`;
        } else {
          card.style.bottom = `${((6 - anchorR) / 6) * 100 + 1.5}%`;
        }
        if (anchorC <= 1) {
          card.style.left = `${Math.max(2, (anchorC / 4) * 100 + 1.5)}%`;
        } else {
          card.style.right = `${Math.max(2, ((3 - anchorC) / 4) * 100 + 1.5)}%`;
        }
      }

      const titleColor = p.id === 1 ? 'text-amber-300' : 'text-purple-300';
      const headerHtml = `
        <div class="flex items-center justify-between gap-1 pb-1 border-b border-slate-700/80">
          <span class="text-[11px] font-extrabold ${titleColor} truncate">${unitTitle}</span>
          <div class="flex items-center gap-1 shrink-0">
            ${launchLock
              ? `<span class="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 text-[9.5px] font-extrabold uppercase tracking-wider">Launch • 0 EP</span>`
              : `${switchBtnHtml}`}
          </div>
        </div>
      `;

      // Render contextual sub-menus inside the same Smart Card
      if (sel.type === 'hero' && G.radialSubmenu === 'throw') {
        const hasRedOrbit = countOrbit(p, 'red') > 0;
        const maxF = Math.min(4, p.energyPool);
        if (!G.radialThrowForce || G.radialThrowForce > maxF) G.radialThrowForce = Math.min(2, maxF);
        card.innerHTML = `
          ${headerHtml}
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-rose-300">Telepathrow Force</span>
            <button id="smartBackBtn" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">&larr; Back</button>
          </div>
          <div class="grid grid-cols-4 gap-1">
            ${Array.from({ length: maxF }, (_, i) => i + 1).map(n => `
              <button class="rf-btn py-1 rounded text-[10px] font-bold border ${G.radialThrowForce === n ? 'bg-rose-600/45 border-rose-400 text-white' : 'bg-slate-800/90 border-slate-700 text-slate-300'}" data-f="${n}">${n}d4</button>
            `).join('')}
          </div>
          ${(() => {
            const oppP = G.players[p.id === 1 ? 2 : 1];
            const oppHomeRow = p.id === 1 ? 0 : 5;
            const oppHomeProtected = hasHomeBaseAdvantage(oppP);
            const hasBoardRed = Object.entries(G.nodes).some(([k, v]) => {
              if (v.type !== 'red') return false;
              const [nr, nc] = k.split(',').map(Number);
              if (oppHomeProtected && (nr === oppHomeRow || nr === oppHomeRow + 1)) return false;
              return p.energyPool >= (G.radialThrowForce || 1) + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
            });
            return `<div class="flex flex-col gap-1">
              ${hasRedOrbit ? `<button id="smartThrowOrbBtn" class="w-full py-1.5 rounded-lg bg-rose-600/30 hover:bg-rose-600/45 border border-rose-400 text-[11px] font-bold text-rose-100">Throw from Orbit (1 + ${G.radialThrowForce} EP)</button>` : ''}
              ${hasBoardRed ? `<button id="smartThrowBoardBtn" class="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-slate-200">Pick Board Telepastone</button>` : ''}
            </div>`;
          })()}
        `;
        rm.appendChild(card); clampCardToViewport(card);
        card.querySelector('#smartBackBtn').onclick = () => { G.radialSubmenu = null; render(); };
        card.querySelectorAll('.rf-btn').forEach(btn => {
          btn.onclick = () => { G.radialThrowForce = Number(btn.dataset.f); renderRadialMenu(); };
        });
        if (hasRedOrbit) {
          card.querySelector('#smartThrowOrbBtn').onclick = () => {
            const f = G.radialThrowForce || Math.min(2, maxF);
            G.radialSubmenu = null;
            G.actionMode = { type: 'telepathrow_target', fromOrbit: true, srcRow: p.hero.row, srcCol: p.hero.col, baseCost: 1, forceEP: f };
            render();
          };
        }
        const boardBtn = card.querySelector('#smartThrowBoardBtn');
        if (boardBtn) boardBtn.onclick = () => {
          const f = G.radialThrowForce || Math.min(2, maxF);
          G.radialSubmenu = null;
          G.actionMode = { type: 'telepathrow_pick_node', forceEP: f };
          render();
        };
      } else {
        let items = [];
        let subTitle = '';
        let nodeEmptyMsg = '';
        if (tileMode === 'empty') {
          items = getTileContextActions(p, anchorR, anchorC, false);
        } else if (tileMode === 'enemy') {
          items = getTileContextActions(p, anchorR, anchorC, true);
        } else if (tileMode === 'node') {
          const nInfo = getNodeContextActions(p, anchorR, anchorC);
          items = nInfo.items;
          nodeEmptyMsg = nInfo.emptyMsg;
        } else if (sel.type === 'hero') {
          if (G.radialSubmenu === 'play_stone') {
            subTitle = 'Place Stone From:';
            items = [
              { id: 'stone_pool', label: 'Pool', cost: `${p.stonePool} left`, dis: false, reason: '' },
              { id: 'stone_orbit', label: 'Orbit', cost: `${countOrbit(p, 'grey')} left`, dis: false, reason: '' }
            ];
          } else if (G.radialSubmenu === 'hero_end_turn') {
            subTitle = 'End Turn Actions:';
            const _tHMed = G.isTutorial ? getTutorialStepId() : null;
            const _canAutoOrb = _tHMed !== 'cash_blue_meditate' && p.energyPool === 0 && !p.cashedBlueThisTurn && countOrbit(p, 'blue') > 0;
            items = [
              {
                id: 'orb_med',
                label: _canAutoOrb ? 'Orbital Meditate (Auto-Cash Blue)' : 'Orbital Meditate',
                cost: _canAutoOrb ? 'Blue Orb → Pass' : '1 EP (Pass)',
                dis: p.energyPool < 1 && !_canAutoOrb,
                reason: 'Need 1 EP'
              },
              { id: 'pow_med', label: 'Power Meditate', cost: '2–5 EP', dis: p.energyPool < 2 || p.regen >= 5, reason: p.regen >= 5 ? 'Regen Max' : 'Need 2 EP' },
              { id: 'pass_turn', label: 'Pass (End Turn)', cost: '0 EP', dis: false, reason: '' }
            ];
          } else if (G.radialSubmenu === 'pow_med') {
            subTitle = 'Power Meditate (+Regen):';
            const maxPM = Math.min(5, p.energyPool, 6 - p.regen);
            items = Array.from({ length: Math.max(0, maxPM - 1) }, (_, i) => ({
              id: `pm_${i + 2}`, label: `${i + 2} EP`, cost: `+${i + 2} Regen`, dis: false, reason: ''
            }));
          } else if (G.radialSubmenu === 'hero_summon') {
            subTitle = 'Summon Equipped Bay:';
            items = getEquippedBays(p).map(bay => {
              const bp = bay.blueprint;
              let canSpot = false;
              for (let sr = 0; sr < 6 && !canSpot; sr++) {
                for (let sc = 0; sc < 4 && !canSpot; sc++) {
                  if (canSummonAt(p, bp, sr, sc) && p.energyPool >= getSummonCost(p, bp, sr, sc, G)) canSpot = true;
                }
              }
              return {
                id: `hs_${bay.id}`,
                label: `${bay.id}: ${bp.name.replace(/\s*\([^)]*\)/, '')}`,
                cost: `${bp.stars}+ EP`,
                dis: !canSpot,
                reason: !canSpot ? 'No space/EP' : ''
              };
            });
          } else {
            const handCap = getHandCap(p);
            const oppP = G.players[p.id === 1 ? 2 : 1];
            const oppHomeRow = p.id === 1 ? 0 : 5;
            const oppHomeProtected = hasHomeBaseAdvantage(oppP);
            const redNodes = Object.entries(G.nodes).filter(([k, v]) => {
              if (v.type !== 'red') return false;
              const [nr] = k.split(',').map(Number);
              return !(oppHomeProtected && (nr === oppHomeRow || nr === oppHomeRow + 1));
            });
            const canAbsorbRed = p.orbit.length < 8 && redNodes.some(([k]) => {
              const [nr, nc] = k.split(',').map(Number);
              return p.energyPool >= 1 + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
            });
            const canThrowRed = p.energyPool >= 2 && (
              countOrbit(p, 'red') > 0 ||
              redNodes.some(([k]) => {
                const [nr, nc] = k.split(',').map(Number);
                return p.energyPool >= 1 + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
              })
            );
            const canPlaceStone = (p.stonePool > 0 || countOrbit(p, 'grey') > 0) && (() => {
              for (let nr = 0; nr <= 6; nr++) {
                for (let nc = 0; nc <= 4; nc++) {
                  if (!G.nodes[`${nr},${nc}`] && !(nr === 3 && nc === 2) && p.energyPool >= 1 + spaceToNodeDist(p.hero.row, p.hero.col, nr, nc)) return true;
                }
              }
              return false;
            })();
            const summonableBays = getEquippedBays(p).filter(bay => {
              const bp = bay.blueprint;
              for (let sr = 0; sr < 6; sr++) {
                for (let sc = 0; sc < 4; sc++) {
                  if (canSummonAt(p, bp, sr, sc) && p.energyPool >= getSummonCost(p, bp, sr, sc, G)) return true;
                }
              }
              return false;
            });
            const allHeroItems = [
              { id: 'move_hero', label: ridingAny ? 'Dismount' : 'Move Hero', cost: '1 EP', dis: p.energyPool < 1 },
              { id: 'play_stone', label: 'Place Stone', cost: '1+ EP', dis: !canPlaceStone },
              { id: 'hero_summon', label: 'Summon', cost: `${summonableBays.length} Ready`, dis: summonableBays.length === 0 },
              { id: 'absorb', label: 'Absorb Stone', cost: '1+ EP', dis: !canAbsorbRed },
              { id: 'throw', label: 'Telepathrow', cost: '2–5 EP', dis: !canThrowRed },
              { id: 'draw_bp', label: 'Draw Blueprint', cost: '1 EP', dis: p.energyPool < 1 || p.hand.length >= handCap || (p.deck.length === 0 && p.discard.length === 0) },
              { id: 'cash_blue', label: 'Cash Blue Orb', cost: '+1 EP', dis: p.cashedBlueThisTurn || p.energyPool >= 18 || countOrbit(p, 'blue') === 0 },
              { id: 'hero_end_turn', label: 'End Turn', cost: 'Meditate / Pass', dis: false }
            ];
            items = allHeroItems.filter(it => !it.dis && (!G.isTutorial || isTutorialActionAllowed(it.id)));
          }
        } else if (sel.type === 'platform') {
          if (G.radialSubmenu === 'twin_needle_atk' && hasBpAbility(selPlat, 'twin_needle')) {
            subTitle = launchLock ? 'Hangar Launch Attack (0 EP):' : 'Twin Needle Attack:';
            items = [
              { id: 'atk_focused', label: 'Focused', cost: launchLock ? '2d4 • 0 EP' : '2d4', dis: false, reason: '' },
              { id: 'atk_split', label: 'Split Focus', cost: launchLock ? '1+1 • 0 EP' : '1d4 + 1d4', dis: false, reason: '' }
            ];
          } else if (launchLock && G.pendingHangarLaunch.platId === selPlat.id) {
            const canLaunchMove = hasLegalLaunchMove(p, selPlat, G);
            const canLaunchAtk = hasLegalLaunchAttack(p, selPlat, G);
            subTitle = 'Hangar Launch — Choose Immediate Action:';
            items = [
              { id: 'move_plat', label: 'Move (Launch)', cost: '0 EP', dis: !canLaunchMove, reason: !canLaunchMove ? 'No legal move' : '' },
              { id: 'atk_plat', label: `Attack ${selPlat.atk}d4`, cost: '0 EP', dis: !canLaunchAtk, reason: !canLaunchAtk ? 'No target in range' : '' }
            ];
          } else {
            const canPlat = canUsePlatAction(p, selPlat);
            const maxActs = getMaxPlatActions(selPlat);
            const scost = SHAPE_COST[selPlat.shape];
            const isFreeBonus = !!selPlat.freeBonusAction;
            const moveFree = isFreeBonus || (hasBpAbility(selPlat, 'slipstream') && !selPlat.slipstreamUsed);
            const moveCost = moveFree ? 0 : scost;
            const atkCost = isFreeBonus ? 0 : scost;
            const reason = !canPlat ? `Used ${maxActs}/${maxActs}` : (p.energyPool < atkCost ? `Need ${atkCost} EP` : '');
            const moveReason = !canPlat ? `Used ${maxActs}/${maxActs}` : (p.energyPool < moveCost ? `Need ${moveCost} EP` : '');
            items = [
              { id: 'move_plat', label: isFreeBonus ? 'Move (Launch)' : (moveFree ? 'Move (Slipstream)' : 'Move'), cost: `${moveCost} EP`, dis: !canPlat || p.energyPool < moveCost, reason: moveReason },
              { id: 'atk_plat', label: `Attack ${selPlat.atk}d4`, cost: `${atkCost} EP`, dis: !canPlat || p.energyPool < atkCost, reason }
            ];
            if (selPlat.owner === p.id && !isHeroRiding(p, selPlat)) {
              const hDist = platDist(selPlat, p.hero.row, p.hero.col);
              const mountDis = hDist !== 1 || p.energyPool < 1;
              const mountReason = hDist !== 1 ? 'Hero Not Adj.' : (p.energyPool < 1 ? 'Need 1 EP' : '');
              items.push({ id: 'mount_plat', label: 'Mount Platform', cost: '1 EP', dis: mountDis, reason: mountReason });
            }
            if (selPlat.shape === 'rect') {
              if (hasBpAbility(selPlat, 'gyro_sweep')) {
                items.push({ id: 'gyro_sweep', label: 'Gyro Sweep (Pivot)', cost: '2 EP', dis: !canPlat || p.energyPool < 2, reason: !canPlat ? `Used ${maxActs}/${maxActs}` : 'Need 2 EP' });
              } else {
                items.push({ id: 'pivot_rect', label: 'Pivot 90°', cost: '1 EP', dis: !canPlat || p.energyPool < 1, reason: !canPlat ? `Used ${maxActs}/${maxActs}` : 'Need 1 EP' });
              }
            }
            // Data-driven active ability buttons (Trap 5)
            for (const ab of PLATFORM_ACTIVE_ABILITIES) {
              if (!hasBpAbility(selPlat, ab.abilityKey)) continue;
              const epCost = ab.epCost === 'shape' ? scost : ab.epCost;
              const limitHit = !!(ab.limitFlag && selPlat[ab.limitFlag]);
              const actBlock = ab.requiresAction && !canPlat;
              const epBlock = p.energyPool < epCost;
              const extraBlock = ab.extraCheck ? !ab.extraCheck(p, selPlat) : false;
              const dis = limitHit || actBlock || epBlock || extraBlock;
              const abReason = limitHit ? '1/round' : (actBlock ? `Used ${maxActs}/${maxActs}` : (epBlock ? `Need ${epCost} EP` : (extraBlock ? (ab.extraReason || 'Unavailable') : '')));
              items.push({ id: ab.id, label: ab.label, cost: `${epCost} EP${ab.zeroAction ? ' (0-Act)' : ''}`, dis, reason: abReason });
            }
            if (G.isTutorial) {
              items = items.filter(it => isTutorialActionAllowed(it.id));
            }
          }
        }

        const subHeader = subTitle ? `
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold text-cyan-300">${subTitle}</span>
            ${(launchLock && !G.radialSubmenu) ? '' : '<button id="smartBackBtn" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">&larr; Back</button>'}
          </div>
        ` : '';

        let enemyTelepaHtml = '';
        let telepaSources = [];
        if (tileMode === 'enemy' && (!G.isTutorial || isTutorialActionAllowed('enemy_telepa'))) {
          if (countOrbit(p, 'red') > 0) {
            telepaSources.push({
              id: 'orbit',
              label: 'Orbit Red Stone',
              fromOrbit: true,
              nodeKey: null,
              srcRow: p.hero.row,
              srcCol: p.hero.col,
              baseCost: 1,
              throwDist: boardDist(p.hero.row, p.hero.col, anchorR, anchorC)
            });
          }
          const oppP = G.players[p.id === 1 ? 2 : 1];
          const oppHomeRow = p.id === 1 ? 0 : 5;
          const oppHomeProtected = hasHomeBaseAdvantage(oppP);
          for (const [k, v] of Object.entries(G.nodes)) {
            if (v.type !== 'red') continue;
            const [nr, nc] = k.split(',').map(Number);
            if (oppHomeProtected && (nr === oppHomeRow || nr === oppHomeRow + 1)) continue;
            const pickupDist = spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
            telepaSources.push({
              id: `node_${k}`,
              label: `Board (${nr},${nc})`,
              fromOrbit: false,
              nodeKey: k,
              srcRow: nr,
              srcCol: nc,
              baseCost: pickupDist,
              throwDist: boardDist(nr, nc, anchorR, anchorC)
            });
          }
          if (telepaSources.length > 0) {
            if (!G.radialEnemyTelepaSrc || !telepaSources.some(s => s.id === G.radialEnemyTelepaSrc)) {
              G.radialEnemyTelepaSrc = telepaSources[0].id;
            }
            const srcObj = telepaSources.find(s => s.id === G.radialEnemyTelepaSrc) || telepaSources[0];
            if (!G.radialEnemyThrowForce || G.radialEnemyThrowForce < 1 || G.radialEnemyThrowForce > 4) {
              G.radialEnemyThrowForce = 2;
            }
            const f = G.radialEnemyThrowForce;
            const totalCost = srcObj.baseCost + f;
            const canAfford = p.energyPool >= totalCost;
            const maxDmg = Math.max(0, f * 4 - srcObj.throwDist);
            const avgDmg = Math.max(0, (f * 2.5 - srcObj.throwDist)).toFixed(1);
            card.style.width = '248px';
            enemyTelepaHtml = `
              <div class="bg-rose-950/35 border border-rose-500/45 rounded-lg p-1.5 space-y-1.5">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-extrabold text-rose-300">Telepathrow Calculator</span>
                  <span class="mono text-[9.5px] text-slate-300">Dist: <b class="text-amber-300">${srcObj.throwDist}</b></span>
                </div>
                ${telepaSources.length > 1 ? `
                  <div class="flex flex-wrap gap-1">
                    ${telepaSources.map(s => `
                      <button class="et-src-btn px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${s.id === srcObj.id ? 'bg-rose-600/45 border-rose-400 text-white' : 'bg-slate-900/90 border-slate-700 text-slate-300'}" data-src="${s.id}">${s.label} (${s.baseCost}EP)</button>
                    `).join('')}
                  </div>
                ` : `<div class="text-[9.5px] text-slate-300">Source: <b class="text-rose-200">${srcObj.label}</b> (${srcObj.baseCost} EP)</div>`}
                <div class="grid grid-cols-4 gap-1">
                  ${[1, 2, 3, 4].map(n => {
                    const c = srcObj.baseCost + n;
                    return `<button class="et-force-btn py-1 rounded text-[10px] font-bold border ${f === n ? 'bg-rose-600/50 border-rose-400 text-white' : 'bg-slate-900/90 border-slate-700 text-slate-300'} ${p.energyPool < c ? 'opacity-50' : ''}" data-f="${n}">${n}d4</button>`;
                  }).join('')}
                </div>
                <div class="bg-slate-950/80 rounded px-1.5 py-1 text-[9.5px] mono space-y-0.5 border border-slate-800">
                  <div class="flex justify-between text-slate-300">
                    <span>${srcObj.fromOrbit ? 'Orbit' : 'Pickup'} ${srcObj.baseCost} + Force ${f}</span>
                    <span class="font-bold ${canAfford ? 'text-cyan-300' : 'text-rose-400'}">Total: ${totalCost} EP</span>
                  </div>
                  <div class="flex justify-between text-slate-400">
                    <span>${f}d4 − ${srcObj.throwDist} dist decay</span>
                    <span class="text-amber-200">Avg ${avgDmg} (Max ${maxDmg})</span>
                  </div>
                </div>
                <button id="enemyTelepaGoBtn" class="w-full py-1.5 rounded-lg text-[10.5px] font-bold border ${canAfford ? 'bg-rose-600/35 hover:bg-rose-600/55 border-rose-400 text-rose-100' : 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'}" ${canAfford ? '' : 'disabled'}>
                  ${canAfford ? `Throw Telepastone (${totalCost} EP)` : `Need ${totalCost} EP (Have ${p.energyPool})`}
                </button>
              </div>
            `;
          }
        }

        const inEnemyTelepaSub = tileMode === 'enemy' && G.radialSubmenu === 'enemy_telepa' && !!enemyTelepaHtml;
        if (tileMode === 'enemy' && !inEnemyTelepaSub && telepaSources.length > 0) {
          const minTP = Math.min(...telepaSources.map(s => s.baseCost)) + 1;
          items.push({ id: 'enemy_telepa', label: 'Telepathrow', cost: `${minTP}+ EP`, dis: p.energyPool < minTP, reason: p.energyPool < minTP ? `Need ${minTP} EP` : '' });
        }
        const effectiveSubHeader = inEnemyTelepaSub
          ? `<div class="flex items-center justify-between"><span class="text-[10px] font-bold text-rose-300">Telepathrow Calculator</span><button id="smartBackBtn" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">&larr; Back</button></div>`
          : subHeader;
        const emptyMsgHtml = (tileMode && items.length === 0 && !inEnemyTelepaSub)
          ? `<div class="text-[10px] text-slate-400 py-1 text-center">${tileMode === 'node' ? nodeEmptyMsg : (tileMode === 'enemy' ? 'No friendly units in range to attack.' : 'No moves or summons available here.')}</div>`
          : (tileMode === 'node' || tileMode === 'empty' || tileMode === 'enemy' ? '' : (items.length === 0 ? `<div class="text-[10px] text-slate-400 py-1 text-center">No actions available right now.</div>` : ''));
        card.innerHTML = inEnemyTelepaSub
          ? `${headerHtml}${effectiveSubHeader}${enemyTelepaHtml}`
          : `${headerHtml}${cardStatsHtml}${effectiveSubHeader}${emptyMsgHtml}<div id="smartActionGrid" class="grid grid-cols-2 gap-1.5"></div>`;
        rm.appendChild(card); clampCardToViewport(card);

        if (inEnemyTelepaSub) {
          card.querySelectorAll('.et-src-btn').forEach(btn => {
            btn.onclick = (e) => { e.stopPropagation(); G.radialEnemyTelepaSrc = btn.dataset.src; renderRadialMenu(); };
          });
          card.querySelectorAll('.et-force-btn').forEach(btn => {
            btn.onclick = (e) => { e.stopPropagation(); G.radialEnemyThrowForce = Number(btn.dataset.f); renderRadialMenu(); };
          });
          const goBtn = card.querySelector('#enemyTelepaGoBtn');
          if (goBtn) {
            goBtn.onclick = (e) => {
              e.stopPropagation();
              const srcObj = telepaSources.find(s => s.id === G.radialEnemyTelepaSrc) || telepaSources[0];
              const f = G.radialEnemyThrowForce || 2;
              const totalCost = srcObj.baseCost + f;
              if (p.energyPool < totalCost) return;
              SFX.play('click');
              CombatFX.clearDuelTracer('telepathrow');
              G.radialEnemyTelepaSrc = null;
              G.radialEnemyThrowForce = null;
              G.radialSubmenu = null;
              G.selectedBoardItem = null;
              const targetPlat = platformAt(anchorR, anchorC);
              const targetHero = heroAt(anchorR, anchorC);
              const tp = targetPlat && targetPlat.owner !== p.id ? targetPlat : null;
              const th = targetHero && targetHero.id !== p.id ? targetHero : null;
              if (srcObj.fromOrbit) {
                spendEP(p, totalCost);
                const idx = p.orbit.indexOf('red');
                if (idx !== -1) p.orbit.splice(idx, 1);
                resolveTelepathrow(p, f, srcObj.throwDist, anchorR, anchorC, tp, th, { fromOrbit: true });
              } else {
                spendEP(p, 1 + srcObj.baseCost);
                initiateAbsorbOrDuel(p, srcObj.nodeKey, srcObj.srcRow, srcObj.srcCol, () => {
                  if (f > 1) spendEP(p, f - 1);
                  delete G.nodes[srcObj.nodeKey];
                  resolveTelepathrow(p, f, srcObj.throwDist, anchorR, anchorC, tp, th, { fromOrbit: false, srcNode: { nr: srcObj.srcRow, nc: srcObj.srcCol } });
                }, 'Telepathrow');
              }
            };
          }
        }

        if (subTitle || inEnemyTelepaSub) {
          const bk = card.querySelector('#smartBackBtn');
          if (bk) bk.onclick = (e) => { e.stopPropagation(); G.radialSubmenu = null; renderRadialMenu(); };
        }
        const gridEl = card.querySelector('#smartActionGrid');
        if (gridEl) items.forEach(item => {
          const btn = document.createElement('button');
          const _isTutActBtn = !!(G && G.isTutorial && !item.dis);
          btn.className = (item.wide ? 'smart-action-btn col-span-2' : 'smart-action-btn') + (_isTutActBtn ? ' tutorial-pulse' : '');
          btn.disabled = item.dis;
          if (item.dis && item.reason) btn.title = item.reason;
          btn.innerHTML = `<span class="w-full break-words">${item.label}</span><span class="scost">${item.dis && item.reason ? item.reason : item.cost}</span>`;
          btn.onclick = (e) => {
            e.stopPropagation();
            SFX.play('click');
            if (item.run) {
              G.radialSubmenu = null;
              item.run();
              return;
            }
            if (item.id === 'stone_pool') {
              G.radialSubmenu = null;
              G.actionMode = { type: 'play_stone', source: 'pool' };
              render();
              return;
            }
            if (item.id === 'stone_orbit') {
              G.radialSubmenu = null;
              G.actionMode = { type: 'play_stone', source: 'orbit' };
              render();
              return;
            }
            if (item.id === 'atk_focused' && selPlat) {
              G.radialSubmenu = null;
              G.actionMode = { type: 'attack', platId: selPlat.id, splitMode: false };
              render();
              return;
            }
            if (item.id === 'atk_split' && selPlat) {
              G.radialSubmenu = null;
              G.actionMode = { type: 'attack', platId: selPlat.id, splitMode: true };
              render();
              return;
            }
            if (item.id === 'play_stone' && p.stonePool > 0 && countOrbit(p, 'grey') > 0) {
              G.radialSubmenu = 'play_stone';
              render();
              return;
            }
            if (item.id === 'throw') {
              G.radialSubmenu = null;
              openTelepathrowModal(p, null, null);
              return;
            }
            if (item.id === 'enemy_telepa') {
              G.radialSubmenu = null;
              openTelepathrowModal(p, anchorR, anchorC);
              return;
            }
            if (item.id === 'hero_end_turn') {
              G.radialSubmenu = 'hero_end_turn';
              render();
              return;
            }
            if (item.id === 'pow_med') {
              G.radialSubmenu = 'pow_med';
              render();
              return;
            }
            if (item.id === 'hero_summon') {
              const readyBays = getEquippedBays(p).filter(bay => {
                const bp = bay.blueprint;
                for (let sr = 0; sr < 6; sr++) {
                  for (let sc = 0; sc < 4; sc++) {
                    if (canSummonAt(p, bp, sr, sc) && p.energyPool >= getSummonCost(p, bp, sr, sc, G)) return true;
                  }
                }
                return false;
              });
              if (readyBays.length === 1) {
                G.radialSubmenu = null;
                G.actionMode = { type: 'summon', bp: readyBays[0].blueprint, bayId: readyBays[0].id };
                render();
                return;
              }
              G.radialSubmenu = 'hero_summon';
              render();
              return;
            }
            if (item.id.startsWith('hs_')) {
              const bayId = item.id.slice(3);
              const bay = p.dock.find(b => b.id === bayId && b.status === 'equipped' && b.blueprint);
              if (bay) {
                G.radialSubmenu = null;
                G.actionMode = { type: 'summon', bp: bay.blueprint, bayId: bay.id };
                render();
              }
              return;
            }
            if (item.id.startsWith('pm_')) {
              G.radialSubmenu = null;
              doPowerMeditate(Number(item.id.slice(3)));
              return;
            }
            if (item.id === 'atk_plat' && selPlat && hasBpAbility(selPlat, 'twin_needle')) {
              G.radialSubmenu = 'twin_needle_atk';
              renderRadialMenu();
              return;
            }
            G.radialSubmenu = null;
            rm.classList.add('hidden');
            handleActionClick(item.id, selPlat);
          };
          gridEl.appendChild(btn);
        });
      }

      clampSmartCardInBounds(card, rm);

      const closeBtn = card.querySelector('#smartCloseBtn');
      if (closeBtn) {
        closeBtn.onclick = () => {
          SFX.play('click');
          G.radialSubmenu = null;
          G.selectedPlatformId = null;
          G.selectedBoardItem = null;
          render();
        };
      }
      const inspectEnemyDockBtn = card.querySelector('#smartInspectEnemyDockBtn');
      if (inspectEnemyDockBtn) {
        inspectEnemyDockBtn.onclick = () => {
          SFX.play('click');
          G.radialSubmenu = null;
          G.selectedPlatformId = null;
          G.selectedBoardItem = null;
          if (document.body.classList.contains('mobile-mode') && typeof window.setMobileTab === 'function') {
            window.setMobileTab('p2');
          } else {
            const p2Sb = document.getElementById('p2Sidebar');
            if (p2Sb && typeof p2Sb.scrollIntoView === 'function') p2Sb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          render();
        };
      }
      const switchBtn = card.querySelector('#smartSwitchBtn');
      if (switchBtn) {
        switchBtn.onclick = () => {
          SFX.play('click');
          G.radialSubmenu = null;
          if (sel.type === 'hero') {
            const rp = G.platforms.find(x => x.owner === p.id && isHeroRiding(p, x));
            if (rp) {
              G.selectedPlatformId = rp.id;
              G.selectedBoardItem = { type: 'platform', id: rp.id, row: rp.row, col: rp.col };
              render();
            }
          } else {
            G.selectedPlatformId = null;
            G.selectedBoardItem = { type: 'hero', pid: p.id, row: p.hero.row, col: p.hero.col };
            render();
          }
        };
      }
    }

    function renderActions() {
      // Tactical Actions are integrated into the Hero Smart Menu & Selection Bar
    }

    function handleActionClick(id, selPlat) {
      const p = G.players[G.activePlayer];
      if (isPendingHangarLaunch(p.id)) {
        const launchPlatId = G.pendingHangarLaunch.platId;
        if (!selPlat || selPlat.id !== launchPlatId || (id !== 'move_plat' && id !== 'atk_plat')) return;
      }
      const sub = document.getElementById('actionSubmenu') || (() => {
        const el = document.createElement('div');
        el.id = 'actionSubmenu';
        el.className = 'hidden fixed left-1/2 bottom-20 -translate-x-1/2 z-50 w-[min(320px,calc(100vw-24px))] rounded-xl bg-slate-900/95 border border-cyan-400/50 p-3 shadow-2xl space-y-2';
        document.body.appendChild(el);
        return el;
      })();
      SFX.play('click');

      if (id === 'move_hero') {
        const ridingAny = G.platforms.some(x => x.owner === p.id && isHeroRiding(p, x));
        G.actionMode = { type: 'move_hero', dismount: ridingAny };
        render();
      } else if (id === 'orb_med') {
        if (p && p.energyPool === 0 && !p.cashedBlueThisTurn && countOrbit(p, 'blue') > 0) {
          doCashBlueOrbit();
          if (typeof showMicroToast === 'function') showMicroToast('Auto-cashed Blue Orb → Orbital Meditate!', 'cyan');
        }
        doOrbitalMeditation();
      } else if (id === 'pow_med') {
        const max = Math.min(5, p.energyPool, 6 - p.regen);
        if (max < 2) return;
        if (sub) sub.classList.remove('hidden');
        sub.innerHTML = `
          <div class="text-xs font-semibold text-cyan-300">Power Meditate: Spend 2–${max} EP for +Regen</div>
          <div class="flex gap-1.5 flex-wrap">
            ${Array.from({ length: Math.max(0, max - 1) }, (_, i) => i + 2).map(n => `<button class="pm-btn px-2.5 py-1 rounded bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-xs font-bold" data-ep="${n}">${n} EP (+${n})</button>`).join('')}
          </div>
        `;
        sub.querySelectorAll('.pm-btn').forEach(btn => { btn.onclick = () => doPowerMeditate(Number(btn.dataset.ep)); });
      } else if (id === 'draw_bp') {
        doDrawBlueprint();
      } else if (id === 'play_stone') {
        if (p.stonePool > 0 && countOrbit(p, 'grey') > 0) {
          if (sub) sub.classList.remove('hidden');
          sub.innerHTML = `
            <div class="text-xs font-semibold text-slate-200">Place Summoning Stone from:</div>
            <div class="flex gap-2">
              <button id="srcPoolBtn" class="px-2.5 py-1 rounded bg-slate-800 border border-cyan-400 text-xs font-bold">Pool (${p.stonePool})</button>
              <button id="srcOrbBtn" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-xs font-bold">Orbit (${countOrbit(p, 'grey')})</button>
            </div>
          `;
          document.getElementById('srcPoolBtn').onclick = () => { G.actionMode = { type: 'play_stone', source: 'pool' }; render(); };
          document.getElementById('srcOrbBtn').onclick = () => { G.actionMode = { type: 'play_stone', source: 'orbit' }; render(); };
        } else {
          G.actionMode = { type: 'play_stone', source: p.stonePool > 0 ? 'pool' : 'orbit' };
          render();
        }
      } else if (id === 'absorb') {
        G.actionMode = { type: 'absorb_telepa' };
        render();
      } else if (id === 'throw') {
        const hasRedOrbit = countOrbit(p, 'red') > 0;
        const maxF = Math.min(4, p.energyPool);
        if (sub) sub.classList.remove('hidden');
        sub.innerHTML = `
          <div class="text-xs font-semibold text-rose-300">Telepathrow Force Dice (1d4 per EP):</div>
          <div class="flex items-center gap-2">
            <input id="throwForceR" type="range" min="1" max="${maxF}" value="${Math.min(2, maxF)}" class="flex-1 accent-rose-500" />
            <span id="throwForceV" class="mono text-xs font-bold text-rose-300">${Math.min(2, maxF)}d4</span>
          </div>
          <div class="flex gap-2">
            ${hasRedOrbit ? `<button id="throwOrbBtn" class="px-2.5 py-1 rounded bg-rose-600/30 border border-rose-400 text-xs font-bold">Throw from Orbit</button>` : ''}
            <button id="throwBoardBtn" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-xs font-bold">Pick Board Telepastone</button>
          </div>
        `;
        const tr = document.getElementById('throwForceR');
        tr.oninput = () => { document.getElementById('throwForceV').textContent = `${tr.value}d4`; };
        if (hasRedOrbit) {
          document.getElementById('throwOrbBtn').onclick = () => {
            G.actionMode = { type: 'telepathrow_target', fromOrbit: true, srcRow: p.hero.row, srcCol: p.hero.col, baseCost: 1, forceEP: Number(tr.value) };
            render();
          };
        }
        document.getElementById('throwBoardBtn').onclick = () => {
          G.actionMode = { type: 'telepathrow_pick_node', forceEP: Number(tr.value) };
          render();
        };
      } else if (id === 'mount_plat' && selPlat) {
        if (selPlat.owner !== p.id || isHeroRiding(p, selPlat) || p.energyPool < 1) return;
        const adjCells = platCells(selPlat).filter(([cr, cc]) => boardDist(p.hero.row, p.hero.col, cr, cc) === 1);
        if (!adjCells.length) return;
        const [destR, destC] = adjCells[0];
        spendEP(p, 1);
        p.hero.row = destR;
        p.hero.col = destC;
        G.recentAnim = { kind: 'move_hero', heroPid: p.id, ts: Date.now() };
        G.selectedBoardItem = null;
        G.selectedPlatformId = null;
        SFX.play('click');
        addLog(`${p.name} mounted ${selPlat.name} at (${destR + 1},${destC + 1}) for 1 EP.`, 'text-amber-300');
        triggerRetaliatoryJudgement(p, destR, destC, null);
        endActionTurn();
      } else if (id === 'move_plat' && selPlat) {
        G.actionMode = { type: 'move_platform', platId: selPlat.id };
        render();
      } else if (id === 'atk_plat' && selPlat) {
        if (hasBpAbility(selPlat, 'twin_needle')) {
          if (sub) sub.classList.remove('hidden');
          sub.innerHTML = `
            <div class="text-xs font-semibold text-rose-300">Twin Needle Attack Mode:</div>
            <div class="flex gap-2">
              <button id="atkSingleBtn" class="px-2.5 py-1 rounded bg-rose-600/30 border border-rose-400 text-xs font-bold">Focused (2d4)</button>
              <button id="atkSplitBtn" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-xs font-bold">Split Focus (1d4 + 1d4)</button>
            </div>
          `;
          document.getElementById('atkSingleBtn').onclick = () => { G.actionMode = { type: 'attack', platId: selPlat.id, splitMode: false }; render(); };
          document.getElementById('atkSplitBtn').onclick = () => { G.actionMode = { type: 'attack', platId: selPlat.id, splitMode: true }; render(); };
        } else {
          G.actionMode = { type: 'attack', platId: selPlat.id };
          render();
        }
      } else if (id === 'pivot_rect' && selPlat) {
        doPivotRectangle(selPlat);
      } else if (id === 'blitz' && selPlat) {
        G.actionMode = { type: 'blitz', platId: selPlat.id, moved: false };
        render();
      } else if (id === 'mortar' && selPlat) {
        G.actionMode = { type: 'mortar', platId: selPlat.id };
        render();
      } else if (id === 'siphon' && selPlat) {
        G.actionMode = { type: 'kinetic_siphon', platId: selPlat.id };
        render();
      } else if (id === 'obliteration' && selPlat) {
        G.actionMode = { type: 'obliteration_beam', platId: selPlat.id };
        render();
      } else if (id === 'pds' && selPlat) {
        G.actionMode = { type: 'pds', platId: selPlat.id };
        render();
      } else if (id === 'overcharge_dash' && selPlat) {
        G.actionMode = { type: 'overcharge_dash', platId: selPlat.id };
        render();
      } else if (id === 'phase_barrage' && selPlat) {
        G.actionMode = { type: 'phase_barrage', platId: selPlat.id };
        render();
      } else if (id === 'nanite_mend' && selPlat) {
        G.actionMode = { type: 'nanite_mend', platId: selPlat.id };
        render();
      } else if (id === 'hangar_launch' && selPlat) {
        G.actionMode = { type: 'hangar_launch', platId: selPlat.id };
        render();
      } else if (id === 'gyro_sweep' && selPlat) {
        doPivotRectangle(selPlat, { gyroSweep: true });
      } else if (id === 'tractor_surge' && selPlat) {
        G.actionMode = { type: 'tractor_surge', platId: selPlat.id };
        render();
      } else if (id === 'conduit_boost' && selPlat) {
        G.actionMode = { type: 'conduit_boost', platId: selPlat.id };
        render();
      } else if (id === 'event_horizon' && selPlat) {
        if (selPlat.eventHorizonUsed || p.energyPool < 4) return;
        selPlat.eventHorizonUsed = true;
        spendEP(p, 4);
        CombatFX.playAbilityCharge(selPlat, 'EVENT HORIZON', '#a855f7', 960);
        const targets = G.platforms
          .filter(en => en.owner !== p.id && platCells(en).some(([er, ec]) => platDist(selPlat, er, ec) <= 2))
          .map(en => ({ en, d: Math.min(...platCells(en).map(([er, ec]) => platDist(selPlat, er, ec))) }))
          .sort((a, b) => a.d - b.d);
        let pulledCount = 0;
        const arkCells = platCells(selPlat);
        for (const { en } of targets) {
          let srcR = selPlat.row, srcC = selPlat.col, bestSrcD = 99;
          for (const [ar, ac] of arkCells) {
            const dVal = _unitDist(en, ar, ac);
            if (dVal < bestSrcD) { bestSrcD = dVal; srcR = ar; srcC = ac; }
          }
          const res = displacePlatform(en, srcR, srcC, 'pull', G);
          if (res.moved) {
            pulledCount++;
            spawnCombatFloat(res.r, res.c, 'HORIZON PULL', 'dmg');
          } else if (res.reason === 'gravitic_anchor') {
            spawnCombatFloat(en.row, en.col, 'ANCHORED', 'blk');
          }
        }
        SFX.play('duel');
        addLog(`${selPlat.name} activates Event Horizon (4 EP, 0-Action) — pulled ${pulledCount} enemy platform(s)!`, 'text-purple-300 font-bold');
        render();
      } else if (id === 'cataclysm_core' && selPlat) {
        G.actionMode = { type: 'cataclysm_core', platId: selPlat.id };
        render();
      } else if (id === 'cash_blue') {
        doCashBlueOrbit();
      } else if (id === 'pass_turn') {
        doPass();
      }
    }

    function renderLog() {
      const el = document.getElementById('modalBattleLog');
      if (!el || !G) return;
      el.innerHTML = G.log.length === 0
        ? '<div class="text-xs text-slate-500 italic">No arena events recorded yet.</div>'
        : G.log.map(entry => `<div class="${entry.cls}"><span class="mono text-[10px] text-slate-500 mr-1">[R${entry.round}]</span>${entry.msg}</div>`).join('');
    }

    function showArenaLogModal() {
      const count = (G && G.log) ? G.log.length : 0;
      showModal(`
        <div class="aaa-modal-header">
          <div>
            <div class="aaa-duel-badge cyan mb-1">Live Telemetry Feed</div>
            <h2 class="text-lg font-black text-white tracking-wide">COMBAT LOG</h2>
            <p class="text-[11px] text-slate-400 mono">${count} event${count === 1 ? '' : 's'} recorded</p>
          </div>
          <button id="logCloseTop" class="w-8 h-8 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-base font-bold leading-none flex items-center justify-center cursor-pointer">&times;</button>
        </div>
        <div id="modalBattleLog" class="aaa-log-viewport h-72 overflow-y-auto scrollbar-thin space-y-1.5 text-xs p-3"></div>
        <div class="flex justify-between items-center pt-2.5 border-t border-slate-800/80">
          <button id="logBackOptBtn" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-extrabold uppercase tracking-wider text-cyan-300 border border-slate-700 cursor-pointer">&larr; Options</button>
          <button id="logCloseBtn" data-action="cancel" class="px-4 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 border border-cyan-400/60 text-xs font-extrabold uppercase tracking-wider text-white cursor-pointer">Close</button>
        </div>
      `);
      renderLog();
      const _lgTop = document.getElementById('logCloseTop');
      const _lgBtn = document.getElementById('logCloseBtn');
      const _lgBack = document.getElementById('logBackOptBtn');
      if (_lgTop) _lgTop.onclick = closeModal;
      if (_lgBtn) _lgBtn.onclick = closeModal;
      if (_lgBack) _lgBack.onclick = () => {
        closeModal();
        showOptionsModal();
      };
    }

    function clearRideCycleTip() {
      const old = document.getElementById('rideCycleTipOverlay');
      if (old) old.remove();
    }

    function showRideCycleTip(r, c) {
      clearRideCycleTip();
      const overlay = document.createElement('div');
      overlay.id = 'rideCycleTipOverlay';
      overlay.className = 'fixed inset-0 z-[60] pointer-events-none flex items-center justify-center p-4';
      const svg = document.getElementById('combatFxSvg');
      let arrowSvg = '';
      if (svg) {
        const rect = svg.getBoundingClientRect();
        const tx = rect.left + ((c + 0.5) / 4) * rect.width;
        const ty = rect.top + ((r + 0.5) / 6) * rect.height;
        const startX = tx;
        const endX = tx;
        const above = ty > 120;
        const endY = above ? (ty - 40) : (ty + 40);
        const startY = above ? (endY - 36) : (endY + 36);
        const ang = Math.atan2(endY - startY, endX - startX);
        const lx = endX - Math.cos(ang - 0.55) * 16;
        const ly = endY - Math.sin(ang - 0.55) * 16;
        const rx = endX - Math.cos(ang + 0.55) * 16;
        const ry = endY - Math.sin(ang + 0.55) * 16;
        arrowSvg = `<svg class="fixed inset-0 w-full h-full pointer-events-none" viewBox="0 0 ${window.innerWidth} ${window.innerHeight}">
          <line x1="${startX}" y1="${startY}" x2="${endX - Math.cos(ang) * 10}" y2="${endY - Math.sin(ang) * 10}" stroke="rgba(250,204,21,0.35)" stroke-width="12" stroke-linecap="round" />
          <line x1="${startX}" y1="${startY}" x2="${endX - Math.cos(ang) * 10}" y2="${endY - Math.sin(ang) * 10}" stroke="#facc15" stroke-width="6" stroke-linecap="round" />
          <polygon points="${endX},${endY} ${lx},${ly} ${rx},${ry}" fill="#facc15" />
          <circle cx="${tx}" cy="${ty}" r="36" fill="rgba(250,204,21,0.12)" stroke="#facc15" stroke-width="3.5" />
        </svg>`;
      }
      overlay.innerHTML = `
        ${arrowSvg}
        <div id="rideCycleTipCard" class="relative pointer-events-auto cursor-pointer max-w-xs w-full bg-slate-900/95 border-2 border-amber-400 rounded-2xl p-4 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_24px_rgba(250,204,21,0.35)] text-center space-y-2.5">
          <div class="text-base sm:text-lg font-extrabold text-amber-300">Riding Your Platform!</div>
          <p class="text-sm text-slate-100 leading-snug">Tap this tile multiple times to cycle between the <b>Platform</b> and the <b>Hero</b> riding it.</p>
          <button id="rideCycleTipCloseBtn" type="button" class="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold">Got It</button>
        </div>
      `;
      document.body.appendChild(overlay);
      const dismiss = () => { SFX.play('click'); clearRideCycleTip(); };
      const card = document.getElementById('rideCycleTipCard');
      if (card) card.onclick = dismiss;
      const closeBtn = document.getElementById('rideCycleTipCloseBtn');
      if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); dismiss(); };
    }

    function showModal(html, opts = {}) {
      if (typeof closeResourceSmartMenu === 'function') closeResourceSmartMenu();
      const bd = document.getElementById('modalBackdrop');
      const card = document.getElementById('modalCard');
      if (bd.dataset.reactionLock === '1' && !opts.reactionLock && !opts.forceOverride) {
        if (typeof showToast === 'function') showToast('Resolve the active reaction first!', 'info');
        return false;
      }
      if (typeof window.__tdModalOnClose === 'function') {
        const prevCb = window.__tdModalOnClose;
        window.__tdModalOnClose = null;
        try { prevCb('replaced'); } catch (e) {}
      }
      window.__tdModalOnClose = typeof opts.onClose === 'function' ? opts.onClose : null;
      if (opts.reactionLock) bd.dataset.reactionLock = '1';
      else if (opts.forceOverride) delete bd.dataset.reactionLock;
      card.style.transform = '';
      if (opts.fullscreen) {
        bd.className = 'fixed inset-0 bg-slate-950/95 z-[110] flex items-stretch justify-center p-0';
        card.className = 'bg-slate-900 w-full h-dvh max-w-none max-h-none rounded-none border-0 p-5 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-none flex flex-col gap-4 overflow-hidden';
      } else if (opts.compactDuel) {
        bd.className = 'fixed inset-0 bg-transparent z-50 flex items-start justify-center modal-duel-compact';
        card.className = 'bg-slate-900 border border-rose-500/50 rounded-xl w-full p-2 shadow-2xl overflow-y-auto scrollbar-thin';
      } else {
        bd.className = 'fixed inset-0 bg-black/45 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
        card.className = 'bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-2xl max-w-lg w-full p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 max-h-[88dvh] overflow-y-auto scrollbar-thin';
      }
      if (opts.nonBlocking && !opts.compactDuel) bd.classList.add('modal-nonblocking');
      card.innerHTML = html;
      if (typeof enhanceTelepaduelBidModal === 'function') {
        enhanceTelepaduelBidModal(card);
      }
      bd.classList.remove('hidden');
      if (window.tdFocusTrap) window.tdFocusTrap.activate(bd);
      const _tutArr = document.getElementById('tutorialHudArrowsSvg');
      if (_tutArr) _tutArr.remove();
      return true;
    }

    const DUEL_HINT_PREF_KEY = 'telepaduells_duel_coach_hint_v1';
    function getDuelCoachHintPref() {
      try {
        const v = localStorage.getItem(DUEL_HINT_PREF_KEY);
        if (v === 'on' || v === 'off' || v === 'auto') return v;
      } catch (e) {}
      return 'auto';
    }
    function setDuelCoachHintPref(val) {
      const clean = (val === 'on' || val === 'off') ? val : 'auto';
      try {
        if (typeof window.tdSafeStorageSet === 'function') window.tdSafeStorageSet(DUEL_HINT_PREF_KEY, clean);
        else localStorage.setItem(DUEL_HINT_PREF_KEY, clean);
      } catch (e) {}
      return clean;
    }
    function cycleDuelCoachHintPref() {
      const cur = getDuelCoachHintPref();
      const next = cur === 'auto' ? 'on' : (cur === 'on' ? 'off' : 'auto');
      return setDuelCoachHintPref(next);
    }
    function getDuelCoachHintLabel(pref = getDuelCoachHintPref()) {
      if (pref === 'on') return 'Always ON';
      if (pref === 'off') return 'OFF';
      return 'Auto (Beginner)';
    }
    function shouldShowDuelCoachHint() {
      const pref = getDuelCoachHintPref();
      if (pref === 'on') return true;
      if (pref === 'off') return false;
      if (typeof G === 'undefined' || !G) return false;
      if (G.isGuidedMatch || G.wasGuidedMatch || G.isTutorial) return true;
      if (G.vsAI && !G.aiVsAI && !G.rankedLadder && !G.gauntlet && G.aiLevel === 'easy') return true;
      return false;
    }
    function evaluateDuelCoachHint(card) {
      if (typeof G === 'undefined' || !G || !G.players) {
        return { rec: 'Pull (1 EP)', reason: 'Contests the Red Stone at low cost while keeping Energy in reserve.' };
      }
      const p1 = G.players[1];
      const p2 = G.players[2];
      const titleEl = card ? card.querySelector('h3') : null;
      const titleTxt = titleEl ? titleEl.textContent : '';
      let me = p1, opp = p2;
      if (p2 && titleTxt && p2.name && titleTxt.includes(p2.name) && !(p1 && p1.name && titleTxt.includes(p1.name))) {
        me = p2; opp = p1;
      }
      const myPool = Number(me && me.energyPool) || 0;
      const oppPool = Number(opp && opp.energyPool) || 0;
      const myMax = Math.min(4, myPool);
      const oppMax = Math.min(4, oppPool);
      const myRed = (typeof countOrbit === 'function' && me) ? countOrbit(me, 'red') : 0;
      const oppRed = (typeof countOrbit === 'function' && opp) ? countOrbit(opp, 'red') : 0;
      const oppHp = Number(opp && opp.hp) || 20;

      if (myMax < 1) {
        return {
          rec: 'Hold (0 EP)',
          reason: 'You have 0 EP to bid right now—Hold to yield cleanly and rebuild Energy next turn.'
        };
      }
      if (oppRed >= 6) {
        const bid = Math.min(myMax, Math.max(1, oppMax));
        return {
          rec: `Pull (${bid} EP)`,
          reason: `Opponent has ${oppRed}/8 Red Stones—contest with Pull to deny Ascension and win ties if you match or beat their ${oppPool} EP.`
        };
      }
      if (myRed >= 6) {
        const bid = Math.min(myMax, Math.max(2, Math.min(myMax, oppMax + 1)));
        return {
          rec: `Pull (${bid} EP)`,
          reason: `You are at ${myRed}/8 Red Stones—Pull to steal this stone toward Ascension${myMax > oppMax ? ' using your EP edge on ties' : ''}.`
        };
      }
      if (oppHp <= 6 && myMax >= 2) {
        const bid = Math.min(myMax, Math.max(2, Math.min(3, oppMax + 1)));
        return {
          rec: `Push (${bid} EP)`,
          reason: `Opponent is down to ${oppHp} HP—Push beats Hold and threatens immediate KO damage.`
        };
      }
      if (myMax > oppMax) {
        const bid = Math.min(myMax, oppMax + 1);
        return {
          rec: `Push (${bid} EP)`,
          reason: `You have an EP advantage (${myPool} vs ${oppPool})—Push beats Hold and leverages your higher EP to win ties.`
        };
      }
      if (myMax < oppMax) {
        return {
          rec: 'Hold (0 EP)',
          reason: `You are behind on EP (${myPool} vs ${oppPool})—Hold to conserve Energy rather than losing a tiebreak.`
        };
      }
      const evenBid = Math.min(myMax, 2);
      return {
        rec: `Pull (${evenBid} EP)`,
        reason: `EP is tied (${myPool} vs ${oppPool})—a moderate Pull contests the stone steal without draining your Energy pool.`
      };
    }
    function enhanceTelepaduelBidModal(card) {
      if (!card) return;
      const shell = card.querySelector('.aaa-duel-shell');
      const confirmBtn = card.querySelector('#duelBidConfirm');
      const header = card.querySelector('#duelBidDragHandle');
      if (!shell || !confirmBtn || !header) return;
      // Clear any stale legend/hint elements on fresh bid
      const oldLegend = card.querySelector('#duelCheatLegendRow');
      if (oldLegend) oldLegend.remove();
      const oldPanel = card.querySelector('#duelCoachHintPanel');
      if (oldPanel) oldPanel.remove();

      const showHint = shouldShowDuelCoachHint();
      const row = document.createElement('div');
      row.id = 'duelCheatLegendRow';
      row.className = 'td-duel-legend-row';
      row.innerHTML = `<span id="duelCheatLegend" class="td-duel-legend-text">Push beats Hold &bull; Pull steals &bull; Higher EP wins ties</span>`
        + (showHint ? `<button id="duelCoachHintBtn" type="button" class="td-duel-hint-btn" aria-expanded="false" aria-controls="duelCoachHintPanel">Why this bid?</button>` : '');
      header.insertAdjacentElement('afterend', row);

      if (showHint) {
        const panel = document.createElement('div');
        panel.id = 'duelCoachHintPanel';
        panel.className = 'td-duel-hint-panel hidden';
        row.insertAdjacentElement('afterend', panel);
        const hintBtn = row.querySelector('#duelCoachHintBtn');
        if (hintBtn) {
          hintBtn.onclick = () => {
            if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click');
            const opening = panel.classList.contains('hidden');
            if (opening) {
              const tip = evaluateDuelCoachHint(card);
              panel.innerHTML = `<span class="td-hint-rec">Coach Tip &mdash; ${tip.rec}:</span> ${tip.reason}`;
              panel.classList.remove('hidden');
              hintBtn.setAttribute('aria-expanded', 'true');
            } else {
              panel.classList.add('hidden');
              panel.innerHTML = '';
              hintBtn.setAttribute('aria-expanded', 'false');
            }
          };
        }
      }
    }
    window.__getDuelCoachHintPref = getDuelCoachHintPref;
    window.__setDuelCoachHintPref = setDuelCoachHintPref;
    window.__shouldShowDuelCoachHint = shouldShowDuelCoachHint;

    const ROOKIE_HUD_PREF_KEY = 'telepaduells_rookie_hud_v1';
    const rookieDetailsOpen = { 1: false, 2: false };
    function isRookieHudEnabled() {
      try {
        const stored = localStorage.getItem(ROOKIE_HUD_PREF_KEY);
        if (stored === '1') return true;
        if (stored === '0') return false;
      } catch (e) {}
      if (typeof window.__isFreshProfileMenu === 'function') {
        return !!window.__isFreshProfileMenu();
      }
      return true;
    }
    function setRookieHudEnabled(val) {
      const flag = val ? '1' : '0';
      try {
        if (typeof window.tdSafeStorageSet === 'function') window.tdSafeStorageSet(ROOKIE_HUD_PREF_KEY, flag);
        else localStorage.setItem(ROOKIE_HUD_PREF_KEY, flag);
      } catch (e) {}
      return !!val;
    }
    function toggleRookieHud() {
      const next = setRookieHudEnabled(!isRookieHudEnabled());
      if (typeof G !== 'undefined' && G && typeof render === 'function') {
        try { render(); } catch (e) {}
      }
      return next;
    }
    window.__isRookieHudEnabled = isRookieHudEnabled;
    window.__setRookieHudEnabled = setRookieHudEnabled;
    window.__toggleRookieHud = toggleRookieHud;

    function hideHudDeltaPill() {
      const pill = document.getElementById('hudDeltaPill');
      if (!pill) return;
      pill.classList.remove('is-visible');
      pill.setAttribute('aria-hidden', 'true');
      pill.innerHTML = '';
    }
    function computeActionDeltaChips(r, c) {
      if (typeof G === 'undefined' || !G || !G.actionMode || G.winner) return [];
      const p = G.players && G.players[G.activePlayer];
      if (!p || p.isAI) return [];
      const mode = G.actionMode;
      const chips = [];
      let epCost = 0;
      let nextRegen = p.regen;
      let dmgMin = null, dmgMax = null;
      let buffLabel = null;

      if (mode.type === 'hero_move' || mode.type === 'move_hero') {
        epCost = 1;
      } else if (mode.type === 'summon' && mode.bp) {
        epCost = typeof getSummonCost === 'function' ? getSummonCost(p, mode.bp, r, c, G) : (mode.bp.stars || 0);
        const stoneDrop = (typeof SHAPE_STONES !== 'undefined' && SHAPE_STONES[mode.bp.shape]) ? SHAPE_STONES[mode.bp.shape] : 0;
        nextRegen = Math.max(1, (p.regen || 1) - stoneDrop);
      } else if (mode.type === 'move_platform') {
        const pl = G.platforms && G.platforms.find(x => x.id === mode.platId);
        if (pl) {
          const isFreeMove = !!pl.freeBonusAction || (typeof isPendingHangarLaunch === 'function' && isPendingHangarLaunch(p.id) && G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id);
          const isSlip = !isFreeMove && typeof hasBpAbility === 'function' && hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !(typeof platformAt === 'function' && platformAt(r, c));
          epCost = (isFreeMove || isSlip) ? 0 : ((typeof SHAPE_COST !== 'undefined' && SHAPE_COST[pl.shape]) || 1);
        }
      } else if (mode.type === 'blitz') {
        epCost = mode.moved ? 0 : 2;
        if (mode.moved) {
          const pl = G.platforms && G.platforms.find(x => x.id === mode.platId);
          const tp = typeof platformAt === 'function' ? platformAt(r, c) : null;
          if (pl) {
            const atkDice = Math.max(1, (pl.atk || 1) + (pl.atkBonus || 0));
            const armor = tp ? (typeof getEffectiveArmor === 'function' ? getEffectiveArmor(tp, G) : (tp.armor || 0)) : 0;
            const pierce = !!(pl.pierce || (typeof hasBpAbility === 'function' && hasBpAbility(pl, 'pierce')));
            const effArm = pierce ? 0 : armor;
            const expMax = pl.explosive ? atkDice * 2 : atkDice;
            dmgMin = Math.max(0, 0 - effArm);
            dmgMax = Math.max(0, expMax - effArm);
          }
        }
      } else if (mode.type === 'overcharge_dash') {
        epCost = 2;
      } else if (mode.type === 'attack' || mode.type === 'pds') {
        const pl = G.platforms && G.platforms.find(x => x.id === mode.platId);
        const tp = typeof platformAt === 'function' ? platformAt(r, c) : null;
        if (pl) {
          const isFreeAtk = mode.type === 'attack' && (!!pl.freeBonusAction || (typeof isPendingHangarLaunch === 'function' && isPendingHangarLaunch(p.id) && G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id));
          epCost = mode.type === 'pds' ? 2 : (isFreeAtk ? 0 : ((typeof SHAPE_COST !== 'undefined' && SHAPE_COST[pl.shape]) || 1));
          const atkDice = mode.type === 'pds' ? 2 : Math.max(1, (pl.atk || 1) + (pl.atkBonus || 0));
          const armor = tp ? (typeof getEffectiveArmor === 'function' ? getEffectiveArmor(tp, G) : (tp.armor || 0)) : 0;
          const pierce = !!(pl.pierce || (typeof hasBpAbility === 'function' && hasBpAbility(pl, 'pierce')));
          const effArm = pierce ? 0 : armor;
          const maxRaw = pl.explosive ? atkDice * 2 : atkDice;
          dmgMin = Math.max(0, Math.min(1, maxRaw) - effArm);
          dmgMax = Math.max(0, maxRaw - effArm);
        }
      } else if (mode.type === 'phase_barrage') {
        epCost = 3;
        dmgMin = 1; dmgMax = 3;
      } else if (mode.type === 'obliteration_beam') {
        const pl = G.platforms && G.platforms.find(x => x.id === mode.platId);
        epCost = pl && typeof SHAPE_COST !== 'undefined' ? (SHAPE_COST[pl.shape] || 3) : 3;
        const atkDice = pl ? Math.max(1, (pl.atk || 3) + (pl.atkBonus || 0)) : 3;
        dmgMin = 1; dmgMax = pl && pl.explosive ? atkDice * 2 : atkDice;
      } else if (mode.type === 'mortar') {
        epCost = 3;
        dmgMin = 1; dmgMax = 2;
      } else if (mode.type === 'cataclysm_core') {
        epCost = 3;
        dmgMin = 2; dmgMax = 2;
      } else if (mode.type === 'telepathrow_target') {
        epCost = (mode.baseCost || 0) + (mode.forceEP || 0);
        const dist = mode.fromOrbit
          ? Math.abs(mode.srcRow - r) + Math.abs(mode.srcCol - c)
          : (typeof spaceToNodeDist === 'function' ? spaceToNodeDist(r, c, mode.srcRow, mode.srcCol) : 1);
        const dice = mode.forceEP || 1;
        const tp = typeof platformAt === 'function' ? platformAt(r, c) : null;
        const armor = tp ? (typeof getEffectiveArmor === 'function' ? getEffectiveArmor(tp, G) : (tp.armor || 0)) : 0;
        dmgMin = Math.max(0, dice - Math.ceil(dist) - armor);
        dmgMax = Math.max(0, dice * 4 - Math.floor(dist) - armor);
      } else if (mode.type === 'nanite_mend') {
        epCost = 2;
        buffLabel = 'Heal +2 HP';
      } else if (mode.type === 'conduit_boost') {
        epCost = 2;
        buffLabel = '+1 Action';
      } else if (mode.type === 'tractor_surge') {
        epCost = 2;
        buffLabel = 'Pull Target';
      } else if (mode.type === 'hangar_launch') {
        epCost = 0;
        buffLabel = 'Free Launch';
      }

      if (epCost > 0) {
        const curEp = Number(p.energyPool) || 0;
        const nextEp = Math.max(0, curEp - epCost);
        if (nextEp !== curEp) {
          chips.push(`<span class="td-delta-chip is-ep">EP ${curEp} &rarr; ${nextEp}</span>`);
        }
      }
      if (nextRegen !== p.regen) {
        chips.push(`<span class="td-delta-chip is-regen">Regen ${p.regen} &rarr; ${nextRegen}</span>`);
      }
      if (dmgMax !== null && dmgMax > 0) {
        const rangeTxt = dmgMin === dmgMax ? `${dmgMax}` : `${dmgMin}&ndash;${dmgMax}`;
        chips.push(`<span class="td-delta-chip is-dmg">Est. Dmg: ${rangeTxt}</span>`);
      }
      if (buffLabel) {
        chips.push(`<span class="td-delta-chip is-buff">${buffLabel}</span>`);
      }
      return chips;
    }
    function showHudDeltaPill(r, c) {
      const pill = document.getElementById('hudDeltaPill');
      if (!pill) return;
      const chips = computeActionDeltaChips(r, c);
      if (!chips.length) {
        hideHudDeltaPill();
        return;
      }
      pill.innerHTML = chips.join('');
      pill.classList.add('is-visible');
      pill.setAttribute('aria-hidden', 'false');
    }
    window.tdShowHudDeltaPill = showHudDeltaPill;
    window.tdHideHudDeltaPill = hideHudDeltaPill;

    // =========================================================================
    // ENEMY THREAT OVERLAY, 1-LINE AI ACTION RECAPS & PRACTICE/GUIDED 1-STEP UNDO
    // =========================================================================
    const THREAT_OVERLAY_PREF_KEY = 'telepaduells_threat_overlay_v1';
    function isThreatOverlayEnabled() {
      try {
        return localStorage.getItem(THREAT_OVERLAY_PREF_KEY) === '1';
      } catch (e) {
        return false;
      }
    }
    function syncThreatToggleBtn() {
      const btn = document.getElementById('threatOverlayBtn');
      if (!btn) return;
      const on = isThreatOverlayEnabled();
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    function setThreatOverlayEnabled(val) {
      try {
        localStorage.setItem(THREAT_OVERLAY_PREF_KEY, val ? '1' : '0');
      } catch (e) {}
      syncThreatToggleBtn();
      applyEnemyThreatOverlay();
    }
    function toggleThreatOverlay() {
      if (typeof SFX !== 'undefined' && SFX && typeof SFX.play === 'function') SFX.play('click');
      setThreatOverlayEnabled(!isThreatOverlayEnabled());
    }
    function computeEnemyThreatMap() {
      const map = new Map();
      if (!isThreatOverlayEnabled() || typeof G === 'undefined' || !G || !Array.isArray(G.platforms) || G.winner) {
        return map;
      }
      const enemyOwner = (G.vsAI && !G.aiVsAI) ? 2 : (G.activePlayer === 1 ? 2 : 1);
      for (const pl of G.platforms) {
        if (!pl || pl.owner !== enemyOwner || pl.destroyed || (typeof pl.hp === 'number' && pl.hp <= 0)) continue;
        const effRange = typeof getEffectiveRange === 'function' ? getEffectiveRange(pl, G) : Number(pl.range || 1);
        if (!Number.isFinite(effRange) || effRange <= 0) continue;
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 4; c++) {
            const d = typeof platDist === 'function'
              ? platDist(pl, r, c)
              : (Math.abs(pl.row - r) + Math.abs(pl.col - c));
            if (d > 0 && d <= effRange) {
              const key = `${r},${c}`;
              map.set(key, (map.get(key) || 0) + 1);
            }
          }
        }
      }
      return map;
    }
    function applyEnemyThreatOverlay(boardEl) {
      syncThreatToggleBtn();
      const board = boardEl || document.getElementById('gridBoard');
      if (!board || !board.children) return;
      const threatMap = computeEnemyThreatMap();
      Array.from(board.children).forEach(cell => {
        if (!cell || !cell.classList) return;
        const r = Number(cell.dataset.r);
        const c = Number(cell.dataset.c);
        if (Number.isNaN(r) || Number.isNaN(c)) return;
        const count = threatMap.get(`${r},${c}`) || 0;
        cell.classList.toggle('td-threat-cell', count > 0);
        cell.classList.toggle('td-threat-multi', count >= 2);
        if (count > 0) cell.dataset.threatCount = String(count);
        else delete cell.dataset.threatCount;
      });
    }
    window.isThreatOverlayEnabled = isThreatOverlayEnabled;
    window.setThreatOverlayEnabled = setThreatOverlayEnabled;
    window.toggleThreatOverlay = toggleThreatOverlay;
    window.computeEnemyThreatMap = computeEnemyThreatMap;
    window.applyEnemyThreatOverlay = applyEnemyThreatOverlay;

    // 1-Line AI Action Recaps (Human vs AI only; spectator/headless unaffected)
    let _aiRecapTimer = null;
    function formatAiRecapMessage(rawMsg) {
      if (!rawMsg || typeof rawMsg !== 'string') return '';
      const trimmed = rawMsg.trim();
      if (!trimmed) return '';
      // Skip internal FSM state-shift or passive flavor noise
      if (/\bshifts to\b/i.test(trimmed)) return '';
      // Keep crisp 1-line plain-language recap (trim trailing period and redundant dice roll noise if long)
      let clean = trimmed.replace(/\s+/g, ' ').replace(/\.$/, '');
      if (clean.length > 92) {
        clean = clean.replace(/\s*\(d\d+=\d+[^)]*\)/g, '').trim();
      }
      if (clean.length > 96) clean = clean.slice(0, 93).trimEnd() + '...';
      return clean;
    }
    function hideAiActionRecap() {
      if (_aiRecapTimer) {
        clearTimeout(_aiRecapTimer);
        _aiRecapTimer = null;
      }
      const el = document.getElementById('aiActionRecapToast');
      if (!el) return;
      el.classList.remove('is-visible', 'is-combat', 'is-econ');
      el.setAttribute('aria-hidden', 'true');
    }
    function showAiActionRecap(rawMsg, cls) {
      if (typeof G === 'undefined' || !G || !G.vsAI || G.aiVsAI || G.rankedSpectate || G.winner) return;
      const text = formatAiRecapMessage(rawMsg);
      if (!text) return;
      const el = document.getElementById('aiActionRecapToast');
      if (!el) return;
      if (_aiRecapTimer) {
        clearTimeout(_aiRecapTimer);
        _aiRecapTimer = null;
      }
      const isCombat = /attack|dmg|damage|destroyed|mortar|beam|swarm|throw|strike|hit/i.test(text);
      const isEcon = !isCombat && /meditat|pass|cash|blue|bank|orbit/i.test(text);
      el.classList.remove('is-combat', 'is-econ');
      if (isCombat) el.classList.add('is-combat');
      else if (isEcon) el.classList.add('is-econ');
      el.textContent = '';
      const dot = document.createElement('span');
      dot.className = 'td-ai-recap-dot';
      dot.setAttribute('aria-hidden', 'true');
      const txtSpan = document.createElement('span');
      txtSpan.className = 'td-ai-recap-text';
      txtSpan.textContent = text;
      el.appendChild(dot);
      el.appendChild(txtSpan);
      el.classList.add('is-visible');
      el.setAttribute('aria-hidden', 'false');
      _aiRecapTimer = setTimeout(() => {
        hideAiActionRecap();
      }, 3000);
    }
    window.tdShowAiActionRecap = showAiActionRecap;
    window.tdHideAiActionRecap = hideAiActionRecap;

    // 1-Step Undo helper for Practice & Guided modes
    function isPracticeOrGuidedUndoAllowed() {
      return !!(
        typeof G !== 'undefined' && G &&
        G.vsAI && !G.aiVsAI && !G.rankedSpectate &&
        !G.isTutorial && !G.rankedLadder && !G.ladder && !G.gauntlet &&
        !G.winner
      );
    }
    function syncUndoStepBtn() {
      const btn = document.getElementById('undoStepBtn');
      if (!btn) return;
      const canShow = isPracticeOrGuidedUndoAllowed() && !!window.__tdUndoSnapshot && G.activePlayer === 1;
      btn.classList.toggle('hidden', !canShow);
      btn.disabled = !canShow;
    }
    function capturePracticeUndoSnapshot() {
      if (!isPracticeOrGuidedUndoAllowed()) {
        window.__tdUndoSnapshot = null;
        return;
      }
      if (typeof SaveManager !== 'undefined' && SaveManager && typeof SaveManager.snapshotState === 'function') {
        const snap = SaveManager.snapshotState(G);
        if (snap) window.__tdUndoSnapshot = snap;
      }
    }
    function performPracticeUndo() {
      if (!isPracticeOrGuidedUndoAllowed() || !window.__tdUndoSnapshot) return false;
      if (typeof SaveManager === 'undefined' || !SaveManager || typeof SaveManager.restoreState !== 'function') return false;
      const snap = window.__tdUndoSnapshot;
      window.__tdUndoSnapshot = null;
      hideAiActionRecap();
      if (typeof SFX !== 'undefined' && SFX && typeof SFX.play === 'function') SFX.play('click');
      const restored = SaveManager.restoreState(snap);
      if (restored) {
        window.__tdTurnStartSnap = SaveManager.snapshotState(G);
        addLog('Rewound 1 step.', 'text-amber-300');
        render();
        syncUndoStepBtn();
        return true;
      }
      return false;
    }
    window.tdCapturePracticeUndo = capturePracticeUndoSnapshot;
    window.tdPerformPracticeUndo = performPracticeUndo;
    window.tdSyncUndoStepBtn = syncUndoStepBtn;

    function closeModal() {
      const tdLab = document.getElementById('tdLabOverlay');
      if (typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(false);
      const bd = document.getElementById('modalBackdrop');
      const card = document.getElementById('modalCard');
      const hintPanel = card ? card.querySelector('#duelCoachHintPanel') : null;
      if (hintPanel) { hintPanel.classList.add('hidden'); hintPanel.innerHTML = ''; }
      delete bd.dataset.reactionLock;
      card.style.transform = '';
      bd.className = 'hidden fixed inset-0 bg-black/45 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
      if (window.tdFocusTrap) window.tdFocusTrap.restore();
      card.className = 'bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-2xl max-w-lg w-full p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 max-h-[88dvh] overflow-y-auto scrollbar-thin';
      if (typeof window.__tdModalOnClose === 'function') {
        const cb = window.__tdModalOnClose;
        window.__tdModalOnClose = null;
        try { cb('closed'); } catch (e) {}
      }
    }

    function hideReturnToResultsBar() {
      const bar = document.getElementById('tdReturnToResultsBar');
      if (bar) bar.classList.add('hidden');
    }
    window.tdHideReturnToResultsBar = hideReturnToResultsBar;

    function showReturnToResultsBar() {
      if (typeof G === 'undefined' || !G || !G.winner) return;
      let bar = document.getElementById('tdReturnToResultsBar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'tdReturnToResultsBar';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', 'Post-Match Actions');
        document.body.appendChild(bar);
      }
      const isDraw = G.winner.pid === 0;
      const wName = isDraw ? 'Match Draw' : `${(G.players && G.players[G.winner.pid] && G.players[G.winner.pid].name) || 'Winner'} Wins`;
      const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      bar.innerHTML = `
        <span class="td-rtr-badge">🏆 ${esc(wName)}</span>
        <button type="button" id="tdRtrResultsBtn" class="td-rtr-btn">Return to Results</button>
        <button type="button" id="tdRtrMenuBtn" class="td-rtr-menu-btn">Main Menu</button>
      `;
      bar.classList.remove('hidden');
      const rBtn = document.getElementById('tdRtrResultsBtn');
      const mBtn = document.getElementById('tdRtrMenuBtn');
      if (rBtn) {
        rBtn.onclick = () => {
          try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('vault_tap'); } catch (e) {}
          hideReturnToResultsBar();
          showWinModal(true);
        };
      }
      if (mBtn) {
        mBtn.onclick = () => {
          try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('menu_back'); } catch (e) {}
          hideReturnToResultsBar();
          showStartMenu();
        };
      }
    }
    window.tdShowReturnToResultsBar = showReturnToResultsBar;

    function showWinModal(isReopen = false) {
      hideReturnToResultsBar();
      const __winKey = G ? `${G.matchId || G.startTime || ''}_${G.round || 0}_${G.winner ? G.winner.pid : ''}_${G.winner ? G.winner.reason : ''}` : '';
      const __alreadyRecorded = isReopen || (window.__tdLastWinRecordedKey && window.__tdLastWinRecordedKey === __winKey);
      if (!__alreadyRecorded && __winKey) window.__tdLastWinRecordedKey = __winKey;
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.beforeShowWin)) {
        for (const fn of TDHooks.beforeShowWin) { try { fn(); } catch (e) {} }
      }
      const isDraw = !!(G && G.winner && G.winner.pid === 0);
      const ladderResult = (!__alreadyRecorded && !isDraw && G && G.ladder && G.winner) ? LadderManager.recordMatchOutcome(G.winner.pid, G) : (window.__tdLastWinResults && __alreadyRecorded ? window.__tdLastWinResults.ladderResult : null);
      const gauntletResult = (!__alreadyRecorded && !isDraw && G && G.gauntlet && G.winner && window.GauntletMode) ? window.GauntletMode.recordOutcome(G.winner.pid === 1, G.gauntlet.stageIdx, G.round, G.players && G.players[1] ? G.players[1].hp : 0) : (window.__tdLastWinResults && __alreadyRecorded ? window.__tdLastWinResults.gauntletResult : null);
      const rankedResult = (!__alreadyRecorded && G && G.rankedLadder && G.winner && window.RankedLadder) ? window.RankedLadder.recordPlayerMatch(G.rankedLadder, G.winner.pid, G.round) : (window.__tdLastWinResults && __alreadyRecorded ? window.__tdLastWinResults.rankedResult : null);
      const rankedSpecResult = (!__alreadyRecorded && G && G.rankedSpectate && G.winner && window.RankedLadder) ? window.RankedLadder.recordSpectatorMatch(G.rankedSpectate, G.winner.pid, G.round) : (window.__tdLastWinResults && __alreadyRecorded ? window.__tdLastWinResults.rankedSpecResult : null);
      if (!ladderResult && !gauntletResult && !rankedResult && !EngineBridge.headless && G && G.winner && !G.isTutorial && !G.aiVsAI && !G.rankedSpectate) {
        SaveManager.deleteMatchSave(SaveManager.getActiveSlot(), SaveManager.getModeKey(G));
      }
      if (!__alreadyRecorded && !EngineBridge.headless && G && G.winner && (G.isGuidedMatch || G.wasGuidedMatch)) {
        if (G.winner.pid === 1 && typeof window.__markGuidedFirstMatchDone === 'function') {
          window.__markGuidedFirstMatchDone();
        }
      }
      if (!__alreadyRecorded && !EngineBridge.headless && ladderResult && ladderResult.kind === 'campaign' && ladderResult.unlockedNextRank) {
        if (typeof window.__syncProgressiveMainMenu === 'function') window.__syncProgressiveMainMenu();
        if (typeof showToast === 'function') showToast('Stage 3 Unlocked! Full Arena, Ranked, Gauntlet, Tournaments & Design Lab unlocked!', 'ok');
      }
      if (EngineBridge.headless) { EngineBridge.emit('win', G && G.winner ? G.winner : null, ladderResult); return; }
      const wP = isDraw ? G.players[1] : G.players[G.winner.pid];
      const lP = isDraw ? G.players[2] : G.players[G.winner.pid === 1 ? 2 : 1];
      const isForfeit = !!(G && G.winner && (G.winner.winType === 'forfeit' || /forfeit/i.test(G.winner.reason || '')));
      const wRed = isDraw ? 0 : countOrbit(wP, 'red');
      const winBadge = isDraw ? 'Draw' : (isForfeit ? 'Forfeit' : ((wRed >= 8 || /8 Red/i.test(G.winner.reason || '')) ? '8 Red Telepastones' : 'Hero KO'));
      let ladderHtml = '';
      let gauntletHtml = '';
      let vsUnlockBanner = '';
      let rankedHtml = '';
      if (!__alreadyRecorded) window.__tdLastWinResults = { ladderResult, gauntletResult, rankedResult, rankedSpecResult };
      const phase1Reward = (!__alreadyRecorded && !isDraw && !EngineBridge.headless && typeof RewardEngine !== 'undefined')
        ? RewardEngine.processMatchOutcome(G, { ladderResult, gauntletResult, rankedResult })
        : null;
      const rewardHtml = (phase1Reward && typeof RewardEngine !== 'undefined') ? RewardEngine.renderRewardBanner(phase1Reward) : '';
      if (rankedResult && window.RankedLadder) {
        rankedHtml = window.RankedLadder.renderResultCard(rankedResult);
      } else if (rankedSpecResult && window.RankedLadder) {
        rankedHtml = window.RankedLadder.renderSpectatorResultCard(rankedSpecResult);
      }
      if (gauntletResult) {
        const gTitle = gauntletResult.crowned
          ? 'ELITE GAUNTLET CROWNED — All 4 Gatekeepers Defeated!'
          : (gauntletResult.playerWon
            ? `Stage ${gauntletResult.stageIdx + 1}/4 Cleared! Next Boss: ${gauntletResult.nextBossName}`
            : `Stage ${gauntletResult.stageIdx + 1}/4 Failed — ${gauntletResult.bossName} Holds the Gate`);
        const gClass = gauntletResult.crowned
          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
          : (gauntletResult.playerWon
            ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
            : 'border-rose-400/50 bg-rose-500/10 text-rose-200');
        const gBestHtml = gauntletResult.playerWon && gauntletResult.bestRecord
          ? `<div class="mt-1 text-[11px] font-bold ${gauntletResult.isNewBest ? 'text-cyan-300' : 'text-slate-300'}">${gauntletResult.isNewBest ? 'NEW BEST! ' : 'Best: '}${gauntletResult.bestRecord.rounds}R &bull; ${gauntletResult.bestRecord.hp} HP</div>`
          : '';
        gauntletHtml = `<div class="p-2.5 rounded-xl border ${gClass} text-xs font-extrabold">${gTitle}${gBestHtml}${gauntletResult.crowned ? '<div class="text-amber-300 mt-1">Progress saved to your Elite Gauntlet badge.</div>' : ''}</div>`;
      }
      if (!ladderResult && !gauntletResult && G && G.vsAI && !G.aiVsAI && !G.isTutorial && G.winner && G.winner.pid === 1 && typeof window.__recordVsCompWin === 'function') {
        const uRes = window.__recordVsCompWin(G.aiLevel);
        if (uRes && uRes.unlockedNext) {
          if (uRes.unlockedNext === 'final_boss') {
            vsUnlockBanner = `<div class="p-2.5 rounded-xl border border-rose-400 bg-rose-500/15 text-rose-200 text-xs font-extrabold">SECRET TIER REVEALED: Final Boss Unlocked!</div>`;
          } else {
            vsUnlockBanner = `<div class="p-2.5 rounded-xl border border-emerald-400/60 bg-emerald-500/15 text-emerald-200 text-xs font-extrabold">Unlocked Next Difficulty: ${uRes.unlockedLabel}!</div>`;
          }
        }
      }
      if (ladderResult) {
        if (ladderResult.kind === 'campaign') {
          const campStatus = ladderResult.playerWonGame
            ? (ladderResult.isGatekeeper ? 'Gatekeeper Defeated — Rank Cleared!' : `Opponent Defeated!${ladderResult.nextOpponentName ? ` Next up: ${ladderResult.nextOpponentName}` : ''}`)
            : 'Defeated — Try Again';
          ladderHtml = `<div class="p-2.5 rounded-xl border ${ladderResult.playerWonGame ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'} text-xs font-bold">
            ${campStatus}
            ${ladderResult.unlockedNextRank ? '<div class="text-amber-300 mt-1">NEW CAMPAIGN RANK UNLOCKED!</div>' : ''}
          </div>`;
        } else if (ladderResult.kind === 'tournament') {
          const nextName = ladderResult.unlockedTier && LadderManager.TOURNAMENT_REGISTRY[ladderResult.unlockedTier] ? LadderManager.TOURNAMENT_REGISTRY[ladderResult.unlockedTier].name : '';
          const tournStatus = ladderResult.tournamentWon
            ? 'Final Won — Bracket Complete!'
            : (ladderResult.playerWonGame ? 'Match Won — Advanced to Next Round!' : 'Eliminated from Tournament');
          ladderHtml = `<div class="p-2.5 rounded-xl border ${ladderResult.tournamentWon ? 'border-amber-400 bg-amber-500/15 text-amber-200' : (ladderResult.playerWonGame ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200' : 'border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200')} text-xs font-bold">
            ${tournStatus}
            ${ladderResult.tournamentWon ? '<div class="text-amber-300 mt-1">TOURNAMENT CHAMPION!</div>' : ''}
            ${nextName ? `<div class="text-emerald-300 mt-0.5">Unlocked: ${nextName}!</div>` : ''}
          </div>`;
        }
      }
      const isSoloPlayerMatch = !!(G && G.vsAI && !G.aiVsAI && !G.rankedSpectate);
      const isDefeat = !isDraw && isSoloPlayerMatch && G.winner.pid !== 1;
      const heroOutcomeCls = isDraw ? 'is-draw' : (isDefeat ? 'is-defeat' : '');
      const heroHeadline = isDraw ? 'Stalemate' : (isDefeat ? 'Defeat' : (isSoloPlayerMatch ? 'Victory' : `${wP.name} Wins`));
      const heroSubline = isDraw
        ? 'Both combatants fought to a dead heat.'
        : (isDefeat ? `${wP.name} claimed the arena.` : `${wP.name} claims the arena!`);
      const p1RedCount = G && G.players && G.players[1] ? countOrbit(G.players[1], 'red') : 0;
      const p2RedCount = G && G.players && G.players[2] ? countOrbit(G.players[2], 'red') : 0;
      const p1HpEnd = G && G.players && G.players[1] ? G.players[1].hp : 0;
      const p2HpEnd = G && G.players && G.players[2] ? G.players[2].hp : 0;
      const starsEarnedVal = (phase1Reward && Number(phase1Reward.stars) > 0) ? Number(phase1Reward.stars) : 0;
      const heroIconSvg = isDraw
        ? '<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h8M8 17h8M4 12h16"/></svg>'
        : (isDefeat
          ? '<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4zm-3 7l6 6m0-6l-6 6"/></svg>'
          : '<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-17h10v4a5 5 0 01-10 0V4zM7 6H4v2a3 3 0 003 3m10-5h3v2a3 3 0 01-3 3"/></svg>');
      const isRookieWin = !!(G && G.isRookieMatch && !isDraw && !isDefeat);
      const primaryReplayLabel = isRookieWin
        ? 'Start Campaign: Rank 1 &rsaquo;'
        : (gauntletResult
          ? (!gauntletResult.playerWon ? 'Retry Stage &rsaquo;' : (gauntletResult.nextStageIdx !== null ? 'Next Boss &rsaquo;' : 'Run Gauntlet Again &rsaquo;'))
          : (ladderResult
            ? (ladderResult.kind === 'campaign'
              ? (!ladderResult.playerWonGame ? 'Rematch &rsaquo;' : (ladderResult.nextOpponentName ? 'Next Mission &rsaquo;' : 'Campaign Hub &rsaquo;'))
              : 'Tournament Bracket &rsaquo;')
            : (rankedResult ? 'Next Ranked Match &rsaquo;' : (rankedSpecResult ? 'Live Matches &rsaquo;' : 'Play Again &rsaquo;'))));

      showModal(`
        <div class="aaa-debrief-hero ${heroOutcomeCls}">
          <div class="aaa-debrief-emblem" aria-hidden="true">${heroIconSvg}</div>
          <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-slate-700/80 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-200 mb-2">
            <span>${winBadge}</span>
          </div>
          <h2 class="aaa-debrief-title">${heroHeadline}</h2>
          <p class="text-xs sm:text-sm font-semibold text-slate-200 mt-1">${heroSubline}</p>
          <p class="text-[11px] text-slate-400 mt-0.5">${G.winner.reason}</p>
        </div>

        <div class="aaa-debrief-stats">
          <div class="aaa-debrief-stat-tile">
            <div class="aaa-debrief-stat-label">Rounds</div>
            <div class="aaa-debrief-stat-val text-cyan-300">${G.round}</div>
          </div>
          <div class="aaa-debrief-stat-tile">
            <div class="aaa-debrief-stat-label">Final HP</div>
            <div class="aaa-debrief-stat-val text-emerald-300">${p1HpEnd} &ndash; ${p2HpEnd}</div>
          </div>
          <div class="aaa-debrief-stat-tile">
            <div class="aaa-debrief-stat-label">Red Stones</div>
            <div class="aaa-debrief-stat-val text-rose-300">${p1RedCount} &ndash; ${p2RedCount}</div>
          </div>
          <div class="aaa-debrief-stat-tile">
            <div class="aaa-debrief-stat-label">Stars Earned</div>
            <div class="aaa-debrief-stat-val text-amber-300">${starsEarnedVal > 0 ? `+${starsEarnedVal}★` : '0★'}</div>
          </div>
        </div>

        ${(ladderHtml || gauntletHtml || rankedHtml || vsUnlockBanner || rewardHtml) ? `<div class="space-y-2">${ladderHtml}${gauntletHtml}${rankedHtml}${vsUnlockBanner}${rewardHtml}</div>` : ''}

        <!-- Primary & Context CTA Hierarchy -->
        <div class="space-y-2.5 pt-1">
          <div class="flex flex-wrap items-center justify-end gap-2">
            ${gauntletResult ? `<button id="winGauntletHubBtn" class="aaa-debrief-cta-secondary">Gauntlet Hub</button>` : ''}
            ${rankedResult ? `<button id="winLadderHubBtn" class="aaa-debrief-cta-secondary">Ladder Hub</button><button id="winLadderQueueBtn" class="aaa-debrief-cta-secondary">Queue Again</button>` : ''}
            ${rankedSpecResult ? `<button id="winLadderLiveBtn" class="aaa-debrief-cta-secondary">Live Matches</button><button id="winLadderHubBtn" class="aaa-debrief-cta-secondary">Ladder Hub</button>` : ''}
            ${!ladderResult && !gauntletResult && G.vsAI && !G.aiVsAI && !G.isTutorial ? `<button id="winDiffSelectBtn" class="aaa-debrief-cta-secondary">Difficulty Select</button>` : ''}
            ${ladderResult && ladderResult.kind === 'campaign' && ladderResult.playerWonGame ? `<button id="winBackCampBtn" class="aaa-debrief-cta-secondary">Back to Campaign</button>` : ''}
            <button id="winReplayBtn" class="aaa-debrief-cta-primary ${isDefeat ? 'is-defeat' : ''} flex-1 sm:flex-none">${primaryReplayLabel}</button>
          </div>
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
            <button id="winCloseBtn" class="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-semibold transition">Inspect Board</button>
            <button id="winMenuBtn" class="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-semibold transition">Main Menu</button>
          </div>
        </div>
      `, { forceOverride: true });
      if (ladderResult && ladderResult.kind === 'tournament') syncLadderBanner();
      const winLadderHubBtn = document.getElementById('winLadderHubBtn');
      if (winLadderHubBtn) winLadderHubBtn.onclick = () => { closeModal(); if (window.RankedLadder) window.RankedLadder.openHub('standings'); };
      const winLadderLiveBtn = document.getElementById('winLadderLiveBtn');
      if (winLadderLiveBtn) winLadderLiveBtn.onclick = () => { closeModal(); if (window.RankedLadder) window.RankedLadder.openHub('live'); };
      const winLadderQueueBtn = document.getElementById('winLadderQueueBtn');
      if (winLadderQueueBtn) winLadderQueueBtn.onclick = () => { closeModal(); if (window.RankedLadder) window.RankedLadder.startQueue(); };
      const winGauntletHubBtn = document.getElementById('winGauntletHubBtn');
      if (winGauntletHubBtn) winGauntletHubBtn.onclick = () => { closeModal(); if (window.GauntletMode) window.GauntletMode.openHub(); };
      const winDiffSelectBtn = document.getElementById('winDiffSelectBtn');
      if (winDiffSelectBtn) {
        winDiffSelectBtn.onclick = () => {
          closeModal();
          showStartMenu('practice');
        };
      }
      const winBackCampBtn = document.getElementById('winBackCampBtn');
      if (winBackCampBtn) winBackCampBtn.onclick = () => { closeModal(); showStartMenu('campaign'); };
      document.getElementById('winMenuBtn').onclick = () => { hideReturnToResultsBar(); closeModal(); showStartMenu(); };
      document.getElementById('winCloseBtn').onclick = () => {
        closeModal();
        if (G && G.ladder && G.ladder.kind === 'tournament') syncLadderBanner();
        showReturnToResultsBar();
      };
      document.getElementById('winReplayBtn').onclick = () => {
        closeModal();
        if (isRookieWin) {
          showStartMenu('campaign');
          return;
        }
        if (rankedResult && window.RankedLadder) {
          window.RankedLadder.startQueue();
          return;
        }
        if (rankedSpecResult && window.RankedLadder) {
          window.RankedLadder.openHub('live');
          return;
        }
        if (gauntletResult && window.GauntletMode) {
          if (!gauntletResult.playerWon) window.GauntletMode.startStage(gauntletResult.stageIdx);
          else if (gauntletResult.nextStageIdx !== null) window.GauntletMode.startStage(gauntletResult.nextStageIdx);
          else window.GauntletMode.startStage(0);
          return;
        }
        if (ladderResult) {
          if (ladderResult.kind === 'campaign') {
            if (!ladderResult.playerWonGame) {
              LadderManager.startCampaignMatch(G.ladder.slotId, G.ladder.tierIdx, G.ladder.personalityId, G.ladder.difficulty);
            } else if (ladderResult.nextOpponentName) {
              LadderManager.startCampaignMatch(G.ladder.slotId, G.ladder.tierIdx, null, G.ladder.difficulty);
            } else {
              showStartMenu('campaign');
            }
          } else if (ladderResult.kind === 'tournament') {
            showStartMenu('tournament');
          }
          return;
        }
        if (G.aiVsAI) initGame(true, G.aiLevel, true, G.aiLevels && G.aiLevels[1] ? G.aiLevels[1] : 'hard', G.aiLevels && G.aiLevels[2] ? G.aiLevels[2] : 'grandmaster', G.aiPersonalities || null);
        else initGame(G.vsAI, G.aiLevel, false, 'hard', G.aiLevel, G.aiPersonalities || null);
      };
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterShowWin)) {
        const _winCtx = {
          winner: G ? G.winner : null,
          isDraw,
          isDefeat,
          isForfeit,
          ladderResult,
          gauntletResult,
          rankedResult,
          rankedSpecResult,
          reward: phase1Reward
        };
        for (const fn of TDHooks.afterShowWin) { try { fn(_winCtx); } catch (e) {} }
      }
    }


    // =========================================================================
    // INTERACTIVE TUTORIAL ENGINE (Parts 1, 2, 3, 4 -> Guided Playthrough)
    // =========================================================================
    function getTutorialSteps() {
      if (!G) return TUTORIAL_STEPS;
      if (G.tutorialPart === 0) return TUTORIAL_MICRO_STEPS;
      if (G.tutorialPart === 2) return TUTORIAL_PART2_STEPS;
      if (G.tutorialPart === 3) return TUTORIAL_PART3_STEPS;
      if (G.tutorialPart === 4) return TUTORIAL_PART4_STEPS;
      return TUTORIAL_STEPS;
    }

    function getTutorialStepId() {
      if (!G || !G.isTutorial || typeof TUTORIAL_STEPS === 'undefined') return null;
      const steps = getTutorialSteps();
      const step = steps[G.tutorialStep || 0];
      return step ? step.id : null;
    }

    function isTutorialHudTour() {
      return false;
    }

    function getTutorialSquareBp() {
      return (typeof BLUEPRINTS !== 'undefined' && BLUEPRINTS.find(b => b.id === 'siege_sentinel'))
        || (typeof BLUEPRINTS !== 'undefined' && BLUEPRINTS.find(b => b.shape === 'square'))
        || BLUEPRINTS[0];
    }

    function getTutorialLeviathanBp() {
      return (typeof BLUEPRINTS !== 'undefined' && BLUEPRINTS.find(b => b.id === 'leviathan'))
        || (typeof BLUEPRINTS !== 'undefined' && BLUEPRINTS.find(b => b.shape === 'rect'))
        || BLUEPRINTS[0];
    }

    function hasTutorialSquareSummonSpot(p) {
      if (!p || !G) return false;
      const sqBp = getTutorialSquareBp();
      if (!sqBp) return false;
      for (let rr = 1; rr < 6; rr++) {
        for (let cc = 0; cc < 4; cc++) {
          if (canSummonAt(p, sqBp, rr, cc)) return true;
        }
      }
      return false;
    }

    function getTutorialSummonTarget(p, bp) {
      if (!p || !bp) return '4,0';
      for (let rr = 0; rr < 6; rr++) {
        for (let cc = 0; cc < 4; cc++) {
          if (boardDist(p.hero.row, p.hero.col, rr, cc) === 1 && canSummonAt(p, bp, rr, cc)) return `${rr},${cc}`;
        }
      }
      for (let rr = 0; rr < 6; rr++) {
        for (let cc = 0; cc < 4; cc++) {
          if (canSummonAt(p, bp, rr, cc)) return `${rr},${cc}`;
        }
      }
      return '4,0';
    }

    function isTutorialActionAllowed(actionId) {
      if (!G || !G.isTutorial) return true;
      const stepId = getTutorialStepId();
      if (stepId === 'cash_blue_meditate') {
        const p1 = G.players && G.players[1];
        const needBlue = p1 && !p1.cashedBlueThisTurn && p1.energyPool === 0;
        return needBlue
          ? actionId === 'cash_blue'
          : ['end_turn', 'meditate', 'hero_end_turn', 'orb_med'].includes(actionId);
      }
      const map = {
        // 60-Second Micro-Duel (Part 0)
        micro_move: ['move_hero'],
        micro_summon: ['summon_dock', 'hero_summon'],
        micro_attack: ['atk_plat'],
        // Part 1 (5 Core Steps)
        move_hero: ['move_hero'],
        summon_platform: ['summon_dock', 'hero_summon'],
        mount_platform: ['mount_plat', 'move_hero'],
        move_platform: ['move_plat'],
        attack: ['atk_plat'],
        defend: [],
        meditate: ['end_turn', 'meditate', 'hero_end_turn', 'orb_med', 'pow_med'],
        level_up: ['node_absorb', 'absorb'],
        // Part 2
        exhaust_ep: ['atk_plat'],
        place_stones_square: ['play_stone', 'summon_dock', 'hero_summon'],
        finish_with_square: ['atk_plat', 'move_plat'],
        // Part 3
        pilot_leviathan: ['mount_plat', 'move_hero'],
        swarm_defense: ['pds'],
        obliteration_beam: ['obliteration'],
        // Part 4
        duel_contest: ['node_absorb', 'absorb'],
        duel_stances: ['node_absorb', 'absorb'],
        telepacatch: [],
        telepathrow: ['throw', 'enemy_telepa']
      };
      const allowed = map[stepId];
      return Array.isArray(allowed) && allowed.includes(actionId);
    }

    const TUTORIAL_MICRO_STEPS = [
      {
        id: 'micro_move',
        title: 'Beat 1 of 3 • Move Your Hero',
        desc: 'Tap your Hero or any adjacent tile to open the Smart Menu.',
        goal: () => {
          if (G && G.actionMode && G.actionMode.type === 'move_hero') {
            return 'Now tap any glowing square to move your Hero.';
          }
          if (G && G.selectedBoardItem && (G.selectedBoardItem.type === 'hero' || G.selectedBoardItem.type === 'cell')) {
            return 'Tap Move Hero in the Smart Menu.';
          }
          return 'Tap your pulsing Hero (or an adjacent square) → Move Hero.';
        },
        focus: [],
        mobileTab: 'board'
      },
      {
        id: 'micro_summon',
        title: 'Beat 2 of 3 • Summon a Platform',
        desc: 'Use the Smart Menu to deploy a Circle platform next to your Grey Stone.',
        goal: () => {
          if (G && G.actionMode && G.actionMode.type === 'summon') {
            return 'Tap any glowing square next to your Grey Stone to deploy.';
          }
          if (G && G.radialSubmenu === 'hero_summon') {
            return 'Pick your equipped Circle blueprint from the Smart Menu.';
          }
          if (G && G.selectedBoardItem && (G.selectedBoardItem.type === 'hero' || G.selectedBoardItem.type === 'cell')) {
            return 'Tap Summon in the Smart Menu.';
          }
          return 'Tap your pulsing Hero (or an empty tile by your Grey Stone) → Summon.';
        },
        focus: [],
        mobileTab: 'board'
      },
      {
        id: 'micro_attack',
        title: 'Beat 3 of 3 • Strike & Score the KO',
        desc: 'Open the Smart Menu on your Circle or the Weakened Drone to fire!',
        goal: () => {
          if (G && G.actionMode && G.actionMode.type === 'attack') {
            return 'Tap the highlighted Weakened Drone to fire and score the KO!';
          }
          if (G && G.selectedBoardItem && G.selectedBoardItem.type === 'platform') {
            return 'Tap Attack in the Smart Menu.';
          }
          return 'Tap your Circle (or the Weakened Drone) → Attack.';
        },
        focus: [],
        mobileTab: 'board'
      }
    ];

    const TUTORIAL_STEPS = [
      {
        id: 'move_hero',
        title: '1. Move Your Hero',
        desc: 'Your Hero (H1) is you on the board. Moving 1 square costs 1 EP.',
        goal: 'Tap Hero (H1) → Move Hero → tap any glowing square.',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'summon_platform',
        title: '2. Summon a Circle',
        desc: 'Deploy a Circle platform from your Dock onto a square next to your Grey Stone.',
        goal: () => (G && G.actionMode && G.actionMode.type === 'summon')
          ? 'Tap any glowing square on the board to deploy Vanguard Bolt.'
          : 'Tap Summon on Vanguard Bolt in your Dock (or tap a glowing square).',
        focus: ['#p1Sidebar', '#mobTabP1'],
        mobileTab: 'p1'
      },
      {
        id: 'mount_platform',
        title: '3. Pilot Your Platform',
        desc: 'Ride a friendly platform to shield your Hero from damage and operate it at full strength.',
        goal: 'Tap Vanguard Bolt → Mount Platform (or move H1 onto it).',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'attack',
        title: '4. Attack an Enemy',
        desc: 'Platforms roll attack dice (d4). Each roll of 3 or 4 scores 1 hit.',
        goal: 'Tap Vanguard Bolt → Attack → tap the Training Drone.',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'meditate',
        title: '5. Pass & Refill (Meditate)',
        desc: 'Meditating ends your turn, refills Energy next round, and pulls stones into Orbit.',
        goal: 'Tap End Turn ▾ → choose Orbital Meditate or Power Meditate.',
        focus: ['#passTurnBtn', '#p1Sidebar'],
        mobileTab: 'board'
      }
    ];

    const TUTORIAL_PART2_STEPS = [
      {
        id: 'exhaust_ep',
        title: 'Attack Until 0 EP',
        desc: 'Keep pressing your attack! Every attack spends EP until your Energy Pool hits 0.',
        goal: () => {
          const ep = G && G.players && G.players[1] ? G.players[1].energyPool : 0;
          return `Tap Vanguard Bolt → Attack the Target Dummy until you hit 0 EP (${ep} EP left).`;
        },
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'cash_blue_meditate',
        title: '0 EP Rescue: Blue Orb + Meditate',
        desc: 'At 0 EP you can’t Meditate—cash a Blue Orbit stone for +1 free EP, then Orbital Meditate to end your turn.',
        goal: () => {
          const p1 = G && G.players ? G.players[1] : null;
          if (p1 && !p1.cashedBlueThisTurn && p1.energyPool === 0) {
            return 'Step A: Tap your glowing Blue Orbit stone (or Hero → Cash Blue Orb) for +1 EP.';
          }
          return 'Step B: Now tap End Turn ▾ → Orbital Meditate (1 EP) to recharge!';
        },
        focus: ['#p1Resources', '#passTurnBtn', '#mobTabP1'],
        mobileTab: 'board'
      },
      {
        id: 'place_stones_square',
        title: 'Place Stones & Summon a Square',
        desc: 'Square platforms need Pilot Lv 2 and 2 Summoning Stones touching the same square.',
        goal: () => {
          const p1 = G && G.players ? G.players[1] : null;
          if (p1 && hasTutorialSquareSummonSpot(p1)) {
            if (G.actionMode && G.actionMode.type === 'summon') {
              return 'Tap any glowing square to deploy Siege Sentinel!';
            }
            return '2 stones ready! Tap Summon on Siege Sentinel (S1) in your Dock.';
          }
          const cnt = G ? Object.values(G.nodes).filter(n => n.type === 'grey' && n.owner === 1).length : 0;
          return `Place 2 Grey Stones on corners of the same square (${Math.min(2, cnt)}/2). Tap a glowing corner dot → Place Stone.`;
        },
        focus: ['#gridBoard', '#p1Sidebar', '#mobTabP1'],
        mobileTab: 'board'
      },
      {
        id: 'finish_with_square',
        title: 'Finish Off the Opponent',
        desc: 'Siege Sentinel attacks from Range 2 with 5 explosive dice. Knock out the enemy Hero (H2) to win!',
        goal: () => {
          const sq = G && G.platforms ? G.platforms.find(pl => pl.owner === 1 && pl.shape === 'square') : null;
          const p2 = G && G.players ? G.players[2] : null;
          if (sq && p2 && platDist(sq, p2.hero.row, p2.hero.col) > sq.range) {
            return 'Move Siege Sentinel closer to H2, then Attack to finish them off!';
          }
          return 'Tap Siege Sentinel → Attack → tap enemy Hero (H2) for the knockout!';
        },
        focus: ['#gridBoard'],
        mobileTab: 'board'
      }
    ];

    const TUTORIAL_PART3_STEPS = [
      {
        id: 'pilot_leviathan',
        title: 'Pilot the Judgement Leviathan',
        desc: 'Judgement Leviathan is a massive 1×2 Rectangle (Pilot Lv 3) with 8 HP, 8 ATK/DEF, and 3 signature abilities.',
        goal: 'Tap Judgement Leviathan → Mount Platform (or move H1 onto it) to pilot it!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'swarm_defense',
        title: 'Defense Swarm While Surrounded',
        desc: 'Point-Defense Swarm (2 EP, 0-Action) zaps an adjacent enemy for 1d4 without spending your main platform action.',
        goal: 'You’re surrounded! Tap Judgement Leviathan → Defense Swarm (2 EP) → tap any adjacent Drone.',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'obliteration_beam',
        title: 'Fire Obliteration Beam',
        desc: 'Obliteration Beam (3 EP, 1/Round) fires 8d4 straight at the enemy Hero—completely bypassing their platform shield!',
        goal: 'Tap Judgement Leviathan → Obliteration Beam (3 EP) → tap the shielded enemy Hero (H2)!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      }
    ];

    const TUTORIAL_PART4_STEPS = [
      {
        id: 'duel_contest',
        title: 'Contest a Red Stone',
        desc: 'When you try to absorb a Red Stone and the opponent has EP, they can Contest it—starting a Telepastone Duel!',
        goal: 'Tap the glowing Red Stone → Absorb Stone to trigger a Contested Duel!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'duel_stances',
        title: 'Push, Pull & Hold Stances',
        desc: 'In a Duel, both players secretly pick Push (blast for damage), Pull (yank to Orbit), or Hold / Do Nothing (0 EP mind-game).',
        goal: 'Tap the Red Stone → Absorb Stone and test a Push, Pull, or Hold stance!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'telepacatch',
        title: 'Telepacatch an Incoming Throw',
        desc: 'When an enemy throws a Red Stone at you, spend EP to Telepacatch—reducing damage or catching it into your Orbit!',
        goal: 'Tap Telepacatch in the incoming throw popup to intercept the Red Stone!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      },
      {
        id: 'telepathrow',
        title: 'Telepathrow a Red Stone',
        desc: 'Hurl a Red Stone from your Orbit at an enemy! Force dice minus distance equals payload damage.',
        goal: 'Tap Hero (H1) → Telepathrow (or tap Target Beacon → Telepathrow) to launch your stone!',
        focus: ['#gridBoard'],
        mobileTab: 'board'
      }
    ];

    function clearTutorialHudFocus() {
      if (typeof document === 'undefined') return;
      document.querySelectorAll('.tutorial-hud-focus').forEach(el => el.classList.remove('tutorial-hud-focus'));
      const oldSvg = document.getElementById('tutorialHudArrowsSvg');
      if (oldSvg) oldSvg.remove();
    }

    function renderTutorialHudArrows(step) {
      if (typeof document === 'undefined') return;
      const oldSvg = document.getElementById('tutorialHudArrowsSvg');
      if (oldSvg) oldSvg.remove();
      if (!G || !G.isTutorial || !step) return;
      const banner = document.getElementById('tutorialBanner');
      if (!banner || banner.classList.contains('hidden')) return;
      const modalBd = document.getElementById('modalBackdrop');
      if (modalBd && !modalBd.classList.contains('hidden')) return;

      const isTabBtn = (el) => el && el.classList && el.classList.contains('mob-tab-btn');
      const bRect = banner.getBoundingClientRect();
      const mobHud = document.getElementById('mobileHudBar');
      const bottomLimit = (mobHud && window.getComputedStyle(mobHud).display !== 'none')
        ? mobHud.getBoundingClientRect().top
        : window.innerHeight;

      const isVisible = (el) => {
        if (!el || banner.contains(el)) return false;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) return false;
        if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return false;
        return true;
      };

      const rmEl = document.getElementById('radialMenu');
      const rmOpen = !!(rmEl && !rmEl.classList.contains('hidden'));
      const isVisibleInBand = (el) => {
        if (!isVisible(el)) return false;
        if (isTabBtn(el)) return true;
        if (rmOpen && rmEl.contains(el)) return true;
        const rr = el.getBoundingClientRect();
        if (rr.top >= bottomLimit - 4) return false;
        const overlapsBanner = !(rr.right < bRect.left + 4 || rr.left > bRect.right - 4 || rr.bottom < bRect.top + 4 || rr.top > bRect.bottom - 4);
        if (overlapsBanner) return false;
        return true;
      };

      const pulsed = Array.from(document.querySelectorAll('.tutorial-pulse')).filter(isVisibleInBand);
      const specificPulsed = pulsed.filter(el => !isTabBtn(el));
      let chosenEl = null;

      const defBtn = document.querySelector('#smartDoDef.tutorial-pulse');
      if (defBtn && isVisibleInBand(defBtn)) {
        chosenEl = defBtn;
      }
      if (!chosenEl && rmOpen) {
        const radialCand = rmEl.querySelector('.smart-action-btn.tutorial-pulse:not([disabled]), #smartThrowOrbBtn:not([disabled]), #enemyTelepaGoBtn:not([disabled]), .smart-action-btn:not([disabled])');
        if (radialCand && isVisible(radialCand)) {
          chosenEl = radialCand;
        }
      }
      if (!chosenEl && (step.id === 'summon_platform' || step.id === 'place_stones_square') && !(G.actionMode && G.actionMode.type === 'summon')) {
        const sumBtn = document.querySelector('.sb-sum-btn.tutorial-pulse');
        if (sumBtn && isVisibleInBand(sumBtn)) chosenEl = sumBtn;
      }
      if (!chosenEl) {
        if (specificPulsed.length) {
          specificPulsed.sort((a, b) => {
            const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
            return (ra.width * ra.height) - (rb.width * rb.height);
          });
          chosenEl = specificPulsed[0];
        } else if (pulsed.length) {
          chosenEl = pulsed[0];
        } else if (Array.isArray(step.focus)) {
          for (const sel of step.focus) {
            const el = document.querySelector(sel);
            if (isVisible(el)) { chosenEl = el; break; }
          }
        }
      }
      if (!chosenEl) return;

      const r = chosenEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const arrowLen = 34;
      const gap = 8;

      let sx, sy, ex, ey;
      if (r.top >= arrowLen + gap + 12) {
        sx = cx; ex = cx;
        ey = r.top - gap;
        sy = ey - arrowLen;
      } else if (bottomLimit - r.bottom >= arrowLen + gap + 12) {
        sx = cx; ex = cx;
        ey = r.bottom + gap;
        sy = ey + arrowLen;
      } else if (r.left >= arrowLen + gap + 12) {
        sy = cy; ey = cy;
        ex = r.left - gap;
        sx = ex - arrowLen;
      } else {
        sy = cy; ey = cy;
        ex = r.right + gap;
        sx = ex + arrowLen;
      }

      const ang = Math.atan2(ey - sy, ex - sx);
      const lx = ex - Math.cos(ang - 0.55) * 15;
      const ly = ey - Math.sin(ang - 0.55) * 15;
      const rx = ex - Math.cos(ang + 0.55) * 15;
      const ry = ey - Math.sin(ang + 0.55) * 15;

      const pad = 6;
      const rx0 = Math.max(2, r.left - pad);
      const ry0 = Math.max(2, r.top - pad);
      const rw = Math.min(vw - rx0 - 2, r.width + pad * 2);
      const rh = Math.min(vh - ry0 - 2, r.height + pad * 2);
      const cLen = Math.min(12, Math.max(6, Math.min(rw, rh) * 0.28));
      const x2 = rx0 + rw;
      const y2 = ry0 + rh;

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'tutorialHudArrowsSvg';
      svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      svg.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;pointer-events:none;z-index:76;';
      svg.innerHTML = `
        <defs>
          <filter id="aaaSpotGlow" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${vw + 120}" height="${vh + 120}">
            <feGaussianBlur stdDeviation="3" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>
        <g class="aaa-spot-reticle" filter="url(#aaaSpotGlow)">
          <rect x="${rx0}" y="${ry0}" width="${rw}" height="${rh}" rx="8" fill="rgba(34,211,238,0.06)" stroke="rgba(34,211,238,0.55)" stroke-width="1.5" stroke-dasharray="6 4" />
          <path d="M ${rx0} ${ry0 + cLen} L ${rx0} ${ry0} L ${rx0 + cLen} ${ry0}" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M ${x2 - cLen} ${ry0} L ${x2} ${ry0} L ${x2} ${ry0 + cLen}" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M ${rx0} ${y2 - cLen} L ${rx0} ${y2} L ${rx0 + cLen} ${y2}" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M ${x2 - cLen} ${y2} L ${x2} ${y2} L ${x2} ${y2 - cLen}" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>
        </g>
        <g class="aaa-spot-arrow" filter="url(#aaaSpotGlow)">
          <line x1="${sx}" y1="${sy}" x2="${ex - Math.cos(ang) * 11}" y2="${ey - Math.sin(ang) * 11}" stroke="rgba(34,211,238,0.45)" stroke-width="10" stroke-linecap="round" />
          <line x1="${sx}" y1="${sy}" x2="${ex - Math.cos(ang) * 11}" y2="${ey - Math.sin(ang) * 11}" stroke="#facc15" stroke-width="4.5" stroke-linecap="round" />
          <polygon points="${ex},${ey} ${lx},${ly} ${rx},${ry}" fill="#facc15" stroke="#fffbeb" stroke-width="1" />
        </g>
      `;
      document.body.appendChild(svg);
    }

    if (typeof window !== 'undefined' && !window.__tutArrowScrollBound) {
      window.__tutArrowScrollBound = true;
      let _tutArrowRaf = null;
      const _repositionTutArrow = () => {
        if (_tutArrowRaf) return;
        _tutArrowRaf = requestAnimationFrame(() => {
          _tutArrowRaf = null;
          if (typeof G !== 'undefined' && G && G.isTutorial && typeof getTutorialSteps === 'function') {
            renderTutorialHudArrows(getTutorialSteps()[G.tutorialStep]);
          }
        });
      };
      if (typeof document !== 'undefined') document.addEventListener('scroll', _repositionTutArrow, { passive: true, capture: true });
      window.addEventListener('resize', _repositionTutArrow, { passive: true });
    }

    function applyTutorialHudFocus(step) {
      if (typeof document === 'undefined') return;
      clearTutorialHudFocus();
      if (!G || !G.isTutorial || !step) return;
      requestAnimationFrame(() => renderTutorialHudArrows(step));
      setTimeout(() => {
        if (G && G.isTutorial && getTutorialSteps()[G.tutorialStep] === step) renderTutorialHudArrows(step);
      }, 70);
    }

    function findTutorialAdjacentSpot(r, c, avoidHero = true) {
      const dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 1 && nr <= 5 && nc >= 0 && nc <= 3 && !platformAt(nr, nc) && (!avoidHero || !heroAt(nr, nc))) {
          return [nr, nc];
        }
      }
      return [Math.max(1, r - 1), c];
    }

    function ensureTutorialFriendlyPlatform(mounted = false) {
      const p1 = G.players[1];
      let myPlat = G.platforms.find(pl => pl.owner === 1);
      if (!myPlat) {
        const [sr, sc] = mounted ? [p1.hero.row, p1.hero.col] : findTutorialAdjacentSpot(p1.hero.row, p1.hero.col, true);
        const bp = { ...BLUEPRINTS[0] };
        const bay = p1.dock.find(b => b.shape === 'circle' && b.status !== 'deployed') || p1.dock[0];
        if (bay) { bay.blueprint = bp; bay.status = 'deployed'; }
        myPlat = {
          id: G.nextPlatId++, owner: 1, dockBayId: bay ? bay.id : 'C1', bpId: bp.id,
          name: bp.name, shape: bp.shape, stars: bp.stars,
          hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range,
          atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def,
          ability: bp.ability || '', explosive: !!bp.explosive, armor: bp.armor || 0, pierce: bp.pierce || 0,
          row: sr, col: sc,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        };
        G.platforms.push(myPlat);
      }
      if (mounted) {
        p1.hero.row = myPlat.row;
        p1.hero.col = myPlat.col;
      } else if (!isHeroRiding(p1, myPlat) && boardDist(p1.hero.row, p1.hero.col, myPlat.row, myPlat.col) !== 1) {
        const [sr, sc] = findTutorialAdjacentSpot(p1.hero.row, p1.hero.col, true);
        myPlat.row = sr;
        myPlat.col = sc;
      }
      myPlat.actionsUsedThisRound = 0;
      myPlat.usedThisRound = false;
      return myPlat;
    }

    function ensureTutorialLeviathan(mounted = false) {
      const p1 = G.players[1];
      let lev = G.platforms.find(pl => pl.owner === 1 && pl.bpId === 'leviathan');
      if (!lev) {
        const bp = { ...getTutorialLeviathanBp() };
        const bay = p1.dock.find(b => b.shape === 'rect') || p1.dock[0];
        if (bay) { bay.blueprint = bp; bay.status = 'deployed'; }
        lev = {
          id: G.nextPlatId++, owner: 1, dockBayId: bay ? bay.id : 'R1', bpId: bp.id,
          name: bp.name, shape: 'rect', stars: bp.stars,
          hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range,
          atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def,
          abilityIds: bp.abilityIds ? [...bp.abilityIds] : ['obliteration_beam', 'point_defense', 'retaliatory_judgement'],
          ability: bp.ability || '', explosive: !!bp.explosive, armor: bp.armor || 0, pierce: !!bp.pierce,
          row: 3, col: 1, backRow: 4, backCol: 1,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false, obliteratedThisRound: false
        };
        G.platforms.push(lev);
      }
      if (mounted) {
        p1.hero.row = lev.row;
        p1.hero.col = lev.col;
      } else {
        p1.hero.row = 4;
        p1.hero.col = 0;
      }
      lev.actionsUsedThisRound = 0;
      lev.usedThisRound = false;
      lev.obliteratedThisRound = false;
      return lev;
    }

    function triggerTutorialEnemyAttack() {
      if (!G || !G.isTutorial || getTutorialStepId() !== 'defend' || G.tutorialStepComplete) return;
      const p1 = G.players[1];
      const p2 = G.players[2];
      const myPlat = ensureTutorialFriendlyPlatform(true);
      myPlat.hp = Math.max(myPlat.hp, myPlat.maxHp, 3);
      if (p1.energyPool < 6) p1.energyPool = 10;
      let enemyPlat = G.platforms.find(pl => pl.owner === 2);
      if (!enemyPlat || platDist(enemyPlat, myPlat.row, myPlat.col) !== 1) {
        G.platforms = G.platforms.filter(pl => pl.owner !== 2);
        const [tr, tc] = findTutorialAdjacentSpot(myPlat.row, myPlat.col, true);
        enemyPlat = {
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
          name: 'Training Striker (Circle)', shape: 'circle', stars: 1,
          hp: 2, maxHp: 2, move: 1, range: 1, atk: 2, atkBonus: 0, def: 1,
          ability: 'Tutorial sparring drone.', row: tr, col: tc,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        };
        G.platforms.push(enemyPlat);
      }
      G.pendingReaction = null;
      G.actionMode = null;
      G.selectedBoardItem = null;
      G.selectedPlatformId = null;
      render();
      resolveCombatAttack(p2, enemyPlat, myPlat.row, myPlat.col, myPlat, null);
      renderTutorialBanner();
    }

    function triggerTutorialEnemyTelepathrow() {
      if (!G || !G.isTutorial || getTutorialStepId() !== 'telepacatch' || G.tutorialStepComplete) return;
      const p1 = G.players[1];
      const p2 = G.players[2];
      p1.energyPool = Math.max(p1.energyPool, 14);
      p1.hp = Math.max(p1.hp, 15);
      p1.hero.row = 4; p1.hero.col = 1;
      p2.hero.row = 2; p2.hero.col = 1;
      G.actionMode = null;
      G.selectedBoardItem = null;
      G.selectedPlatformId = null;
      render();
      const dist = boardDist(p2.hero.row, p2.hero.col, p1.hero.row, p1.hero.col);
      resolveTelepathrow(p2, 3, dist, p1.hero.row, p1.hero.col, null, p1, { fromOrbit: true });
      renderTutorialBanner();
    }

    const MICRO_DUEL_DONE_KEY = 'td_micro_duel_done_v1';
    const JIT_PROMPTS_SEEN_KEY = 'td_jit_prompts_seen_v1';

    function hasCompletedMicroDuel() {
      try { return localStorage.getItem(MICRO_DUEL_DONE_KEY) === '1'; } catch (e) { return false; }
    }
    function markMicroDuelDone() {
      try {
        localStorage.setItem(MICRO_DUEL_DONE_KEY, '1');
        localStorage.setItem('td_intro_brief_seen', '1');
      } catch (e) {}
    }
    function getSeenJitPrompts() {
      try {
        const raw = localStorage.getItem(JIT_PROMPTS_SEEN_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (e) { return {}; }
    }
    function markJitPromptSeen(actKey) {
      try {
        const map = getSeenJitPrompts();
        map[actKey] = true;
        localStorage.setItem(JIT_PROMPTS_SEEN_KEY, JSON.stringify(map));
      } catch (e) {}
    }
    function resetTutorialHintsPref() {
      try {
        localStorage.removeItem(JIT_PROMPTS_SEEN_KEY);
        localStorage.removeItem('telepaduells_duel_coach_hint_v1');
      } catch (e) {}
      if (typeof showToast === 'function') showToast('Tutorial hints & just-in-time prompts reset.', 'ok');
    }
    function resetOnboardingProgressPref() {
      try {
        localStorage.removeItem(MICRO_DUEL_DONE_KEY);
        localStorage.removeItem('td_intro_brief_seen');
        localStorage.removeItem(JIT_PROMPTS_SEEN_KEY);
        localStorage.removeItem('telepaduells_guided_match_done_v1');
        localStorage.removeItem('telepaduells_show_all_modes_v1');
        localStorage.removeItem('telepaduells_rookie_hud_v1');
        localStorage.removeItem('telepaduells_duel_coach_hint_v1');
        localStorage.removeItem('telepaduells_threat_overlay_v1');
      } catch (e) {}
      if (typeof showToast === 'function') showToast('Onboarding progress reset! Return to title or reload to replay the 60s micro-duel.', 'ok');
    }
    window.hasCompletedMicroDuel = hasCompletedMicroDuel;
    window.markMicroDuelDone = markMicroDuelDone;
    window.resetTutorialHintsPref = resetTutorialHintsPref;
    window.resetOnboardingProgressPref = resetOnboardingProgressPref;

    // Just-in-Time Tutorial Pop-In Controller (Act 2, Act 3, Act 4 — each prompts once)
    const JIT_ACT_META = {
      act2: {
        part: 2,
        badge: 'Campaign Rank 2 Unlock',
        title: 'Quick Tip: 0 EP Rescue & Squares',
        bullets: [
          '<strong>0 EP Rescue:</strong> Tap a Blue Orbit stone (or Hero &rarr; Cash Blue Orb) for +1 free EP so you can still Orbital Meditate.',
          '<strong>2 Grey Stones for Squares:</strong> Place 2 Grey Stones touching the same square to unlock heavy Square platforms.',
          '<strong>Pilot Level 2:</strong> Absorb Red Stones to raise your Pilot Level and unlock Square &amp; Rectangle Dock bays.'
        ],
        footer: 'Full interactive Act 2 lesson is available anytime in Tutorials from the Main Menu.'
      },
      act3: {
        part: 3,
        badge: 'Rectangle Platform Unlocked',
        title: 'Quick Tip: Rectangles & Heavy Firepower',
        bullets: [
          '<strong>2-Tile Footprint:</strong> Rectangles occupy two adjacent squares&mdash;pick the front square, then choose its orientation.',
          '<strong>3 Grey Stones Required:</strong> At least 3 Grey Summoning Stones must touch the deployment footprint.',
          '<strong>Heavy Weapons:</strong> Unlock devastating flagship abilities like Point-Defense Swarm and Obliteration Beam.'
        ],
        footer: 'Full interactive Act 3 lesson is available anytime in Tutorials from the Main Menu.'
      },
      act4: {
        part: 4,
        badge: 'Red Telepastones Active',
        title: 'Quick Tip: Red Stones & Telepaduels',
        bullets: [
          '<strong>+2 EP &amp; Pilot Level:</strong> Each Red Stone you absorb grants +2 EP per round and raises your Pilot Level.',
          '<strong>Contested Telepaduels:</strong> Trying to absorb a Red Stone near the enemy triggers a Push / Pull / Hold mind-game.',
          '<strong>Instant Victory:</strong> Collect 8 Red Telepastones in your Orbit to win the match immediately.'
        ],
        footer: 'Full interactive Act 4 lesson is available anytime in Tutorials from the Main Menu.'
      }
    };
    function maybePromptJitTutorial(actKey, onContinue) {
      if ((typeof EngineBridge !== 'undefined' && EngineBridge.headless) || (typeof G !== 'undefined' && G && (G.aiVsAI || G.rankedSpectate))) {
        if (typeof onContinue === 'function') onContinue();
        return false;
      }
      const meta = JIT_ACT_META[actKey];
      if (!meta) { if (typeof onContinue === 'function') onContinue(); return false; }
      const seen = getSeenJitPrompts();
      if (seen[actKey]) { if (typeof onContinue === 'function') onContinue(); return false; }
      if (typeof showModal !== 'function') { if (typeof onContinue === 'function') onContinue(); return false; }
      const bulletsHtml = (meta.bullets || []).map(b => `<li class="flex items-start gap-2"><span class="text-cyan-400 font-black mt-0.5">&bull;</span><span>${b}</span></li>`).join('');
      let handled = false;
      const finishJit = (shouldMarkSeen) => {
        if (handled) return;
        handled = true;
        if (shouldMarkSeen) markJitPromptSeen(actKey);
        if (typeof UIState !== 'undefined') {
          const duelOv = typeof document !== 'undefined' ? document.getElementById('duelRevealOverlay') : null;
          const duelOpen = !!(duelOv && !duelOv.classList.contains('hidden'));
          const stillHoldingFx = (typeof CombatFX !== 'undefined' && CombatFX.holdUntil && Date.now() < CombatFX.holdUntil);
          UIState.fxPaused = !!(duelOpen || stillHoldingFx);
        }
        if (typeof onContinue === 'function') onContinue();
        if (typeof maybeTriggerAI === 'function') maybeTriggerAI(false);
      };
      if (typeof UIState !== 'undefined') UIState.fxPaused = true;
      const shown = showModal(`
        <div class="td-jit-card">
          <span class="td-jit-badge">${meta.badge}</span>
          <h3 class="text-lg font-extrabold text-white tracking-tight">${meta.title}</h3>
          <ul class="space-y-1.5 text-xs sm:text-sm text-slate-200 leading-relaxed pt-1">${bulletsHtml}</ul>
          <p class="text-[11px] text-slate-400 pt-1">${meta.footer}</p>
          <div class="flex items-center justify-end gap-2 pt-2">
            <button id="jitConfirmBtn" type="button" class="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-xs font-extrabold text-slate-950 shadow-lg transition">Got It &mdash; Back to Match</button>
          </div>
        </div>
      `, {
        onClose: (reason) => finishJit(reason !== 'replaced')
      });
      if (shown === false) {
        finishJit(false);
        return false;
      }
      const contBtn = document.getElementById('jitConfirmBtn');
      if (contBtn) contBtn.onclick = () => {
        if (typeof SFX !== 'undefined') SFX.play('click');
        closeModal();
        finishJit(true);
      };
      return true;
    }
    window.tdMaybePromptJitTutorial = maybePromptJitTutorial;

    // First-Launch Title Screen (shown before Step 1 of Welcome Flow)
    function showFirstLaunchTitleScreen() {
      if (typeof showModal !== 'function') {
        showOnboardingWelcomeFlow(0);
        return;
      }
      const sm = document.getElementById('startMenuOverlay');
      if (sm) sm.classList.add('hidden');
      showModal(`
        <div class="flex-1 flex flex-col items-center justify-center text-center w-full max-w-md mx-auto px-4 py-6 gap-6">
          <div class="flex flex-col items-center gap-4">
            <div class="w-20 h-20 rounded-2xl bg-slate-900 border-2 border-cyan-400/70 flex items-center justify-center shadow-[0_0_32px_rgba(34,211,238,0.35)]">
              <span class="text-3xl font-extrabold tracking-tight text-white">T<span class="text-cyan-300">D</span></span>
            </div>
            <div class="space-y-2">
              <h1 class="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">Telepa<span class="text-cyan-300">DUELS</span></h1>
              <p class="mono text-xs sm:text-sm font-bold uppercase tracking-widest text-cyan-200">Telekinetic Arena Tactics</p>
            </div>
          </div>
          <div class="w-full max-w-xs pt-2">
            <button id="titleScreenStartBtn" type="button" class="w-full min-h-[56px] px-8 py-3.5 rounded-2xl bg-emerald-500 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-lg font-extrabold tracking-wider uppercase text-slate-950 shadow-lg transition">Start</button>
          </div>
        </div>
      `, { fullscreen: true });
      const btn = document.getElementById('titleScreenStartBtn');
      if (btn) {
        btn.onclick = () => {
          if (typeof SFX !== 'undefined') SFX.play('stone');
          showOnboardingWelcomeFlow(0);
        };
      }
    }
    window.showFirstLaunchTitleScreen = showFirstLaunchTitleScreen;

    // 3-Step Click-Through Welcome (WHAT -> WHY -> Callsign & Enter) before the Micro-Duel
    function showOnboardingWelcomeFlow(startStep = 0) {
      if (typeof showModal !== 'function') {
        startMicroDuel();
        return;
      }
      const sm = document.getElementById('startMenuOverlay');
      if (sm) sm.classList.add('hidden');
      let step = Math.max(0, Math.min(2, Number(startStep) || 0));
      let draftName = (typeof SaveManager !== 'undefined' && SaveManager.hasCreatedProfile && SaveManager.hasCreatedProfile())
        ? (SaveManager.getProfileName() || '')
        : '';

      const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      const renderStep = () => {
        const dots = [0, 1, 2].map(i => {
          const active = i === step;
          const done = i < step;
          const cls = active
            ? 'w-7 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]'
            : (done ? 'w-2.5 h-2 rounded-full bg-emerald-400' : 'w-2.5 h-2 rounded-full bg-slate-700');
          return `<span class="${cls} transition-all duration-200"></span>`;
        }).join('');

        let bodyHtml = '';

        if (step === 0) {
          bodyHtml = `
            <div class="space-y-4 text-left">
              <div class="text-center space-y-1.5">
                <span class="inline-block mono text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/45 text-cyan-200">What Is TelepaDUELS &bull; Step 1 of 3</span>
                <h2 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Welcome to Telepa<span class="text-cyan-300">DUELS</span></h2>
                <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">A fast, head-to-head arena duel of telekinetic combat and modular war machines.</p>
              </div>
              <div class="space-y-2.5">
                <div class="flex items-start gap-3 bg-slate-900/90 border border-cyan-400/45 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-extrabold text-xs flex items-center justify-center">01</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-cyan-200">Command as a Telepath:</strong> You aren&rsquo;t watching from the sidelines&mdash;your Hero steps directly onto the arena grid to bend stones and pilot machines.</div>
                </div>
                <div class="flex items-start gap-3 bg-slate-900/90 border border-emerald-500/35 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-extrabold text-xs flex items-center justify-center">02</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-emerald-200">Shape the Battlefield:</strong> Deploy modular platforms right onto the grid, seize key ground, and force rivals out of position.</div>
                </div>
                <div class="flex items-start gap-3 bg-slate-900/90 border border-amber-500/35 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold text-xs flex items-center justify-center">03</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-amber-200">Sharp, Tense Showdowns:</strong> Every duel is compact and decisive&mdash;no filler, just positioning, timing, and knockout plays.</div>
                </div>
              </div>
              <div class="flex flex-col gap-2.5 pt-1">
                <button id="onboardNextBtn" type="button" class="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-emerald-500 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-sm sm:text-base font-extrabold text-slate-950 shadow-lg transition">Next: Why You Duel &rarr;</button>
              </div>
            </div>
          `;
        } else if (step === 1) {
          bodyHtml = `
            <div class="space-y-4 text-left">
              <div class="text-center space-y-1.5">
                <span class="inline-block mono text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/45 text-amber-200">Why You Duel &bull; Step 2 of 3</span>
                <h2 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Climb the Arena Ranks</h2>
                <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">Start as an unproven rookie and earn your way to the top of the circuit.</p>
              </div>
              <div class="space-y-2.5">
                <div class="flex items-start gap-3 bg-slate-900/90 border border-amber-500/35 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-extrabold text-xs flex items-center justify-center">&#9733;</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-amber-200">Defeat Signature Rivals:</strong> Begin against Pip Vance and climb through increasingly cunning commanders, each with their own fighting style.</div>
                </div>
                <div class="flex items-start gap-3 bg-slate-900/90 border border-cyan-400/45 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-extrabold text-xs flex items-center justify-center">&#9670;</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-cyan-200">Unlock Deeper Power:</strong> Winning matches unlocks stronger blueprints, advanced tactical tools, and new arena modes as you prove yourself.</div>
                </div>
                <div class="flex items-start gap-3 bg-slate-900/90 border border-rose-500/35 rounded-xl p-3">
                  <span class="shrink-0 w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-extrabold text-xs flex items-center justify-center">&#9889;</span>
                  <div class="text-xs sm:text-sm text-slate-200 leading-snug"><strong class="text-rose-200">Learn by Playing:</strong> No rulebook walls&mdash;you&rsquo;ll pick up the controls hands-on right inside your first warm-up duel.</div>
                </div>
              </div>
              <div class="flex items-center gap-2.5 pt-1">
                <button id="onboardBackBtn" type="button" class="px-4 min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-bold border border-slate-700 transition">&larr; Back</button>
                <button id="onboardNextBtn" type="button" class="flex-1 min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-500 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-sm sm:text-base font-extrabold text-slate-950 shadow-lg transition">Next: Claim Your Callsign &rarr;</button>
              </div>
            </div>
          `;
        } else {
          bodyHtml = `
            <div class="space-y-4 text-left">
              <div class="text-center space-y-1.5">
                <span class="inline-block mono text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-200">Commander Profile &bull; Step 3 of 3</span>
                <h2 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Name Your Hero</h2>
                <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">Claim your callsign, then step straight onto the grid for a quick hands-on warm-up.</p>
              </div>
              <div class="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4 space-y-2">
                <label for="onboardHeroNameInput" class="block text-xs font-extrabold uppercase tracking-wider text-cyan-300">Hero Callsign</label>
                <input id="onboardHeroNameInput" type="text" maxlength="20" autocomplete="off" placeholder="Enter your Hero's name (e.g. Nova)" value="${escHtml(draftName)}" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-600 focus:border-cyan-400 focus:outline-none text-sm sm:text-base font-bold text-white placeholder-slate-500" />
                <p id="onboardHeroNameHint" class="text-[11px] text-slate-400">This name appears on your Hero token, match HUD, and campaign profile.</p>
              </div>
              <div class="flex items-center gap-2.5 pt-1">
                <button id="onboardBackBtn" type="button" class="px-4 min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-bold border border-slate-700 transition">&larr; Back</button>
                <button id="onboardStartBtn" type="button" class="flex-1 min-h-[50px] px-5 py-3 rounded-xl bg-emerald-500 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-sm sm:text-base font-extrabold text-slate-950 shadow-lg transition">Enter the Arena &rarr;</button>
              </div>
            </div>
          `;
        }

        showModal(`
          <div class="flex-1 flex flex-col items-center justify-center w-full max-w-lg mx-auto px-3 py-2 gap-4">
            <div class="flex items-center justify-center gap-2">${dots}</div>
            <div class="w-full">${bodyHtml}</div>
          </div>
        `, { fullscreen: true });

        if (step === 0) {
          const nBtn = document.getElementById('onboardNextBtn');
          if (nBtn) nBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); step = 1; renderStep(); };
        } else if (step === 1) {
          const bBtn = document.getElementById('onboardBackBtn');
          if (bBtn) bBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); step = 0; renderStep(); };
          const nBtn = document.getElementById('onboardNextBtn');
          if (nBtn) nBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); step = 2; renderStep(); };
        } else {
          const inp = document.getElementById('onboardHeroNameInput');
          const hint = document.getElementById('onboardHeroNameHint');
          const startArena = () => {
            const val = String((inp && inp.value) || '').trim();
            if (!val) {
              if (hint) {
                hint.textContent = 'Please enter a name for your Hero before entering the Arena.';
                hint.className = 'text-[11px] font-bold text-rose-300';
              }
              if (inp) inp.focus();
              return;
            }
            draftName = val;
            if (typeof SaveManager !== 'undefined' && typeof SaveManager.createProfile === 'function' && !SaveManager.hasCreatedProfile()) {
              SaveManager.createProfile(draftName);
            }
            if (typeof SFX !== 'undefined') SFX.play('stone');
            closeModal();
            startMicroDuel();
          };
          if (inp) {
            setTimeout(() => { try { inp.focus(); } catch (e) {} }, 40);
            inp.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') { e.preventDefault(); startArena(); }
            });
          }
          const bBtn = document.getElementById('onboardBackBtn');
          if (bBtn) bBtn.onclick = () => {
            if (inp && inp.value.trim()) draftName = inp.value.trim();
            if (typeof SFX !== 'undefined') SFX.play('click');
            step = 1;
            renderStep();
          };
          const sBtn = document.getElementById('onboardStartBtn');
          if (sBtn) sBtn.onclick = startArena;
        }
      };

      renderStep();
    }
    window.showOnboardingWelcomeFlow = showOnboardingWelcomeFlow;

    // 60-Second "Play First, Name Later" 3-Turn Micro-Duel
    function startMicroDuel() {
      clearAITimer();
      if (typeof clearMatchFX === 'function') clearMatchFX();
      if (typeof closeModal === 'function') closeModal();
      if (typeof UIState !== 'undefined') {
        UIState.menuPaused = false;
        UIState.introPaused = false;
        UIState.fxPaused = false;
      }
      const sm = document.getElementById('startMenuOverlay');
      if (sm) sm.classList.add('hidden');
      const qo = document.getElementById('quitOverlay');
      if (qo) qo.classList.add('hidden');

      const heroDisplayName = (typeof window.__getActiveProfileName === 'function' && window.__getActiveProfileName()) || 'You (P1)';
      const p1 = createPlayer(1, heroDisplayName, false);
      const p2 = createPlayer(2, 'Training Drone', true);
      p1.hero.row = 5;
      p1.hero.col = 1;
      p1.energyPool = 10;
      p1.energyBank = 4;
      p1.regen = 6;
      p1.stonePool = 2;
      p1.orbit = ['blue', 'grey'];
      p1.maxPilotLevel = 1;
      p1.hp = 10;
      p1.maxHp = 10;
      p2.energyPool = 0;
      p2.hp = 10;
      p2.maxHp = 10;

      const vgBp = BLUEPRINTS.find(b => b.id === 'vanguard') || BLUEPRINTS[0];
      const c2Bp = BLUEPRINTS.find(b => b.shape === 'circle' && b.id !== vgBp.id) || vgBp;
      p1.hand = [{ ...vgBp }, { ...c2Bp }];
      p1.dock.forEach(b => { b.status = 'empty'; b.blueprint = null; });
      const cBay = p1.dock.find(b => b.shape === 'circle');
      if (cBay) {
        cBay.blueprint = { ...c2Bp };
        cBay.status = 'equipped';
      }

      G = {
        vsAI: true,
        aiLevel: 'easy',
        isTutorial: true,
        isMicroDuel: true,
        tutorialPart: 0,
        tutorialStep: 0,
        tutorialAdvancing: false,
        tutorialStepComplete: false,
        tutorialCompletedSteps: {},
        tutorialFlags: {
          heroMoved: false,
          platMoved: false,
          attacked: false,
          defended: false,
          meditated: false,
          absorbed: false,
          cashedBlue: false,
          pdsUsed: false,
          beamUsed: false,
          duelDone: false,
          duelStanceDone: false,
          telepacatchUsed: false,
          telepaUsed: false
        },
        round: 1,
        initiative: 1,
        activePlayer: 1,
        players: { 1: p1, 2: p2 },
        nodes: { '5,2': { type: 'grey', owner: 1 } },
        platforms: [
          {
            id: 1, owner: 1, dockBayId: 'C1', bpId: vgBp.id,
            name: vgBp.name, shape: 'circle', stars: vgBp.stars || 1,
            hp: Math.max(2, vgBp.hp || 2), maxHp: Math.max(2, vgBp.hp || 2), move: vgBp.move || 2,
            range: Math.max(2, vgBp.range || 2), atk: Math.max(2, vgBp.atk || 2),
            atkBonus: 0, def: vgBp.def || 1, ability: vgBp.ability || '',
            row: 4, col: 1, actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
          },
          {
            id: 2, owner: 2, dockBayId: 'C1', bpId: vgBp.id,
            name: 'Weakened Drone (Circle)', shape: 'circle', stars: 1,
            hp: 1, maxHp: 2, move: 1, range: 1, atk: 1, atkBonus: 0, def: 0, armor: 0,
            ability: 'Weakened target drone.', row: 2, col: 1,
            actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
          }
        ],
        nextPlatId: 3,
        actionMode: null,
        pendingReaction: null,
        selectedPlatformId: null,
        selectedBoardItem: null,
        radialSubmenu: null,
        lastActionHighlight: null,
        lastActionNote: '',
        aiMoveHistory: [],
        oppModel: { 1: createOppModel(), 2: createOppModel() },
        winner: null,
        log: []
      };
      const badge = document.getElementById('activeModeBadge');
      if (badge) badge.textContent = 'Mode: 60s Micro-Duel';
      addLog('Welcome to TelepaDUELS! Complete 3 quick beats to score your first KO.', 'text-emerald-300 font-bold');
      setTutorialStep(0);
    }
    window.startMicroDuel = startMicroDuel;

    function startTutorial(part = 1) {
      const tutPart = [1, 2, 3, 4].includes(Number(part)) ? Number(part) : 1;
      clearAITimer();
      if (typeof clearMatchFX === 'function') clearMatchFX();
      if (typeof closeModal === 'function') closeModal();
      if (typeof UIState !== 'undefined') {
        UIState.menuPaused = false;
        UIState.introPaused = false;
        UIState.fxPaused = false;
      }
      document.getElementById('startMenuOverlay').classList.add('hidden');
      document.getElementById('quitOverlay').classList.add('hidden');
      const p1 = createPlayer(1, 'You (P1)', false);
      const p2 = createPlayer(2, 'Training Bot', true);
      p1.hero.row = 5;
      p1.hero.col = 0;
      p1.energyPool = 14;
      p1.energyBank = 4;
      p1.regen = 6;
      p1.stonePool = 4;
      p1.orbit = tutPart === 3 ? ['blue', 'grey', 'red', 'red', 'red', 'red'] : (tutPart >= 2 ? ['blue', 'grey', 'red'] : ['blue', 'grey']);
      p1.maxPilotLevel = tutPart === 3 ? 3 : (tutPart >= 2 ? 2 : 1);
      p1.hand = [{ ...BLUEPRINTS[0] }, { ...BLUEPRINTS[1] }];
      p2.energyPool = 0;
      p2.hp = 20;

      G = {
        vsAI: true,
        aiLevel: 'easy',
        isTutorial: true,
        tutorialPart: tutPart,
        tutorialStep: 0,
        tutorialAdvancing: false,
        tutorialStepComplete: false,
        tutorialCompletedSteps: {},
        tutorialFlags: {
          heroMoved: false,
          platMoved: false,
          attacked: false,
          defended: false,
          meditated: false,
          absorbed: false,
          cashedBlue: false,
          pdsUsed: false,
          beamUsed: false,
          duelDone: false,
          duelStanceDone: false,
          telepacatchUsed: false,
          telepaUsed: false
        },
        round: tutPart >= 2 ? 3 : 1,
        initiative: 1,
        activePlayer: 1,
        players: { 1: p1, 2: p2 },
        nodes: {},
        platforms: [],
        nextPlatId: 1,
        actionMode: null,
        pendingReaction: null,
        selectedPlatformId: null,
        selectedBoardItem: null,
        radialSubmenu: null,
        lastActionHighlight: null,
        lastActionNote: '',
        aiMoveHistory: [],
        oppModel: { 1: createOppModel(), 2: createOppModel() },
        winner: null,
        log: []
      };
      const badge = document.getElementById('activeModeBadge');
      if (badge) badge.textContent = `Mode: Tutorial Part ${tutPart}`;
      if (document.body.classList.contains('mobile-mode') && typeof window.closeMobileSmartSheet === 'function') window.closeMobileSmartSheet();
      if (typeof syncLadderBanner === 'function') syncLadderBanner();
      if (window.GauntletMode && typeof window.GauntletMode.syncStageBadge === 'function') window.GauntletMode.syncStageBadge();
      if (typeof BGM !== 'undefined' && typeof BGM.setMode === 'function') BGM.setMode('battle');
      addLog(`Tutorial Part ${tutPart} started! Follow each quick hands-on step.`, 'text-cyan-300 font-bold');
      setTutorialStep(0);
    }

    function setTutorialStep(stepIdx) {
      if (!G || !G.isTutorial) return;
      if (G.tutorialAdvanceTimer) { clearTimeout(G.tutorialAdvanceTimer); G.tutorialAdvanceTimer = null; }
      if (G.tutorialDefendTimer) { clearTimeout(G.tutorialDefendTimer); G.tutorialDefendTimer = null; }
      const steps = getTutorialSteps();
      G.tutorialStep = Math.max(0, Math.min(steps.length - 1, stepIdx));
      G.tutorialStepComplete = false;
      G.tutorialAdvancing = false;
      if (typeof UIState !== 'undefined') UIState.fxPaused = false;
      G.activeDuelNode = null;
      G.actionMode = null;
      G.pendingReaction = null;
      G.selectedBoardItem = null;
      G.selectedPlatformId = null;
      G.radialSubmenu = null;
      if (typeof closeModal === 'function') closeModal();
      if (typeof CombatFX !== 'undefined' && CombatFX.clearDuelTracer) CombatFX.clearDuelTracer();
      G.activePlayer = 1;
      if (!G.tutorialCompletedSteps) G.tutorialCompletedSteps = {};

      const stepObj = steps[G.tutorialStep];
      const stepId = stepObj.id;
      if (document.body.classList.contains('mobile-mode')) {
        if (stepObj.mobileTab && typeof window.setTutorialMobileTab === 'function') {
          window.setTutorialMobileTab(stepObj.mobileTab);
        } else if (typeof window.closeMobileSmartSheet === 'function') {
          window.closeMobileSmartSheet();
        }
      }

      const p1 = G.players[1];
      const p2 = G.players[2];
      p1.passed = false;
      if (stepId !== 'exhaust_ep' && stepId !== 'cash_blue_meditate' && p1.energyPool < 12) {
        p1.energyPool = 14;
      }
      G.platforms.forEach(pl => { pl.actionsUsedThisRound = 0; pl.usedThisRound = false; });

      // 60-Second Micro-Duel Steps (Part 0) — uses real Smart Menu actions (no auto-completing)
      if (stepId === 'micro_move') {
        G.tutorialFlags.heroMoved = false;
        G.tutorialFlags.platMoved = false;
      } else if (stepId === 'micro_summon') {
        const stoneKey = `${p1.hero.row},${p1.hero.col < 3 ? p1.hero.col + 1 : p1.hero.col - 1}`;
        G.nodes[stoneKey] = { type: 'grey', owner: 1 };
        let eqBay = p1.dock.find(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'circle');
        if (!eqBay) {
          const emptyC = p1.dock.find(b => b.shape === 'circle' && b.status === 'empty') || p1.dock.find(b => b.shape === 'circle') || p1.dock[0];
          const cBp = BLUEPRINTS.find(b => b.shape === 'circle') || BLUEPRINTS[0];
          if (emptyC) { emptyC.blueprint = { ...cBp }; emptyC.status = 'equipped'; eqBay = emptyC; }
        }
      } else if (stepId === 'micro_attack') {
        G.tutorialFlags.attacked = false;
        p2.energyPool = 0;
        const myP = G.platforms.find(pl => pl.owner === 1) || ensureTutorialFriendlyPlatform(false);
        let enemyP = G.platforms.find(pl => pl.owner === 2);
        if (!enemyP) {
          const [tr, tc] = findTutorialAdjacentSpot(myP.row, myP.col, true);
          enemyP = {
            id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
            name: 'Weakened Drone (Circle)', shape: 'circle', stars: 1,
            hp: 1, maxHp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 0, armor: 0,
            ability: 'Weakened target drone.', row: tr, col: tc,
            actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
          };
          G.platforms.push(enemyP);
        } else {
          const effR = typeof getEffectiveRange === 'function' ? getEffectiveRange(myP, G) : Math.max(2, myP.range || 2);
          if (platDist(myP, enemyP.row, enemyP.col) > effR) {
            const [tr, tc] = findTutorialAdjacentSpot(myP.row, myP.col, true);
            enemyP.row = tr;
            enemyP.col = tc;
          }
          enemyP.hp = 1;
          enemyP.def = 0;
          enemyP.armor = 0;
        }
      } else if (stepId === 'move_hero') {
        G.tutorialFlags.heroMoved = false;
        G.platforms = [];
        G.nodes = {};
        p1.hero.row = 5;
        p1.hero.col = 0;
      } else if (stepId === 'summon_platform') {
        const stoneKey = `${p1.hero.row},${p1.hero.col + (p1.hero.col < 3 ? 1 : 0)}`;
        G.nodes = { [stoneKey]: { type: 'grey', owner: 1 } };
        G.platforms = [];
        p1.dock.forEach(b => { b.status = 'empty'; b.blueprint = null; });
        const c1 = p1.dock.find(b => b.shape === 'circle');
        if (c1) {
          c1.blueprint = { ...BLUEPRINTS[0] };
          c1.status = 'equipped';
        }
      } else if (stepId === 'mount_platform') {
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        const myPlat = ensureTutorialFriendlyPlatform(false);
        if (isHeroRiding(p1, myPlat)) {
          const [hr, hc] = findTutorialAdjacentSpot(myPlat.row, myPlat.col, false);
          p1.hero.row = hr;
          p1.hero.col = hc;
        }
      } else if (stepId === 'move_platform') {
        G.tutorialFlags.platMoved = false;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        ensureTutorialFriendlyPlatform(true);
      } else if (stepId === 'attack') {
        G.tutorialFlags.attacked = false;
        p2.energyPool = 0;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        const myPlat = ensureTutorialFriendlyPlatform(true);
        const [tr, tc] = findTutorialAdjacentSpot(myPlat.row, myPlat.col, true);
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
          name: 'Training Drone (Circle)', shape: 'circle', stars: 1,
          hp: 2, maxHp: 2, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1,
          ability: 'Tutorial target dummy.', row: tr, col: tc,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        });
      } else if (stepId === 'defend') {
        G.tutorialFlags.defended = false;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        const myPlat = ensureTutorialFriendlyPlatform(true);
        myPlat.hp = Math.max(myPlat.maxHp, 3);
        const [tr, tc] = findTutorialAdjacentSpot(myPlat.row, myPlat.col, true);
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
          name: 'Training Striker (Circle)', shape: 'circle', stars: 1,
          hp: 2, maxHp: 2, move: 1, range: 1, atk: 2, atkBonus: 0, def: 1,
          ability: 'Tutorial sparring drone.', row: tr, col: tc,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        });
        G.tutorialDefendTimer = setTimeout(() => {
          if (G) G.tutorialDefendTimer = null;
          triggerTutorialEnemyAttack();
        }, 450);
      } else if (stepId === 'meditate') {
        G.tutorialFlags.meditated = false;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        p1.regen = 3;
        p1.energyBank = Math.max(p1.energyBank, 3);
        p1.stonePool = Math.max(p1.stonePool, 1);
      } else if (stepId === 'level_up') {
        G.tutorialFlags.absorbed = false;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        p1.orbit = ['blue', 'grey'];
        p1.maxPilotLevel = 1;
        p1.energyPool = 14;
        p2.energyPool = 0;
        G.nodes['3,2'] = { type: 'red', owner: 0 };
      }

      // Part 2 Steps
      if (stepId === 'exhaust_ep') {
        G.tutorialFlags.attacked = false;
        p1.orbit = ['blue', 'grey', 'red'];
        p1.maxPilotLevel = 2;
        p1.energyPool = 3;
        p1.cashedBlueThisTurn = false;
        p1.hero.row = 3; p1.hero.col = 1;
        p2.energyPool = 0; p2.hp = 10;
        G.nodes = {}; G.platforms = [];
        const myPlat = ensureTutorialFriendlyPlatform(true);
        myPlat.row = 3; myPlat.col = 1;
        p1.hero.row = 3; p1.hero.col = 1;
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
          name: 'Armored Dummy (Circle)', shape: 'circle', stars: 1,
          hp: 10, maxHp: 10, move: 1, range: 1, atk: 0, atkBonus: 0, def: 1,
          ability: 'Sturdy target dummy for EP practice.', row: 2, col: 1,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        });
      } else if (stepId === 'cash_blue_meditate') {
        G.tutorialFlags.cashedBlue = false;
        G.tutorialFlags.meditated = false;
        p1.energyPool = 0;
        p1.cashedBlueThisTurn = false;
        p1.regen = 3;
        p1.energyBank = Math.max(p1.energyBank, 4);
        p1.stonePool = Math.max(p1.stonePool, 2);
        if (!p1.orbit.includes('blue')) p1.orbit.unshift('blue');
        p1.maxPilotLevel = Math.max(p1.maxPilotLevel || 1, 2);
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        ensureTutorialFriendlyPlatform(true);
      } else if (stepId === 'place_stones_square') {
        p1.energyPool = 16; p1.stonePool = 4;
        p1.orbit = ['blue', 'grey', 'red'];
        p1.maxPilotLevel = 2;
        p1.hero.row = 2; p1.hero.col = 1;
        p2.hero.row = 0; p2.hero.col = 1;
        p2.hp = 2; p2.energyPool = 0;
        G.nodes = {}; G.platforms = [];
        p1.dock.forEach(b => { b.status = 'empty'; b.blueprint = null; });
        const sqBay = p1.dock.find(b => b.shape === 'square');
        if (sqBay) { sqBay.blueprint = { ...getTutorialSquareBp() }; sqBay.status = 'equipped'; }
      } else if (stepId === 'finish_with_square') {
        p1.energyPool = 14;
        p1.maxPilotLevel = Math.max(p1.maxPilotLevel || 1, 2);
        p2.energyPool = 0; p2.hp = 2;
        G.platforms = G.platforms.filter(pl => pl.owner === 1);
        let sq = G.platforms.find(pl => pl.owner === 1 && pl.shape === 'square');
        if (!sq) {
          const bp = { ...getTutorialSquareBp() };
          const bay = p1.dock.find(b => b.shape === 'square') || p1.dock[0];
          if (bay) { bay.blueprint = bp; bay.status = 'deployed'; }
          sq = {
            id: G.nextPlatId++, owner: 1, dockBayId: bay ? bay.id : 'S1', bpId: bp.id,
            name: bp.name, shape: bp.shape, stars: bp.stars,
            hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range,
            atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def,
            ability: bp.ability || '', explosive: !!bp.explosive, armor: bp.armor || 0, pierce: bp.pierce || 0,
            row: 2, col: 1,
            actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
          };
          G.platforms.push(sq);
        }
        sq.actionsUsedThisRound = 0; sq.usedThisRound = false;
        p2.hero.row = 0; p2.hero.col = sq.col;
      }

      // Part 3 Steps: Judgement Leviathan
      if (stepId === 'pilot_leviathan') {
        p1.orbit = ['blue', 'grey', 'red', 'red', 'red', 'red'];
        p1.maxPilotLevel = 3;
        p1.energyPool = 16;
        p2.energyPool = 0; p2.hp = 10;
        p2.hero.row = 0; p2.hero.col = 1;
        G.nodes = {}; G.platforms = [];
        ensureTutorialLeviathan(false);
      } else if (stepId === 'swarm_defense') {
        G.tutorialFlags.pdsUsed = false;
        p1.maxPilotLevel = 3;
        p1.energyPool = 16;
        p2.energyPool = 0;
        G.nodes = {}; G.platforms = G.platforms.filter(pl => pl.owner === 1 && pl.bpId === 'leviathan');
        ensureTutorialLeviathan(true);
        const surroundSpots = [[3, 0], [3, 2], [2, 1]];
        surroundSpots.forEach(([sr, sc], i) => {
          G.platforms.push({
            id: G.nextPlatId++, owner: 2, dockBayId: `C${i + 1}`, bpId: 'vanguard',
            name: `Swarm Drone ${i + 1} (Circle)`, shape: 'circle', stars: 1,
            hp: 1, maxHp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1,
            ability: 'Surrounding enemy drone.', row: sr, col: sc,
            actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
          });
        });
      } else if (stepId === 'obliteration_beam') {
        G.tutorialFlags.beamUsed = false;
        p1.maxPilotLevel = 3;
        p1.energyPool = 16;
        p2.energyPool = 0; p2.hp = 5;
        p2.hero.row = 0; p2.hero.col = 1;
        G.nodes = {}; G.platforms = G.platforms.filter(pl => pl.owner === 1 && pl.bpId === 'leviathan');
        ensureTutorialLeviathan(true);
        // Shield enemy Hero H2 with a tough Phalanx so Obliteration Beam's shield-bypass is obvious
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'phalanx',
          name: 'Phalanx Shield (Circle)', shape: 'circle', stars: 3,
          hp: 5, maxHp: 5, move: 1, range: 1, atk: 1, atkBonus: 0, def: 5,
          ability: 'Shielding enemy Hero — bypassed by Obliteration Beam!', row: 0, col: 1,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        });
      }

      // Part 4 Steps: Duels, Telepacatch & Telepathrow
      if (stepId === 'duel_contest') {
        G.tutorialFlags.duelDone = false;
        p1.hero.row = 4; p1.hero.col = 1;
        p1.energyPool = 14; p1.hp = 20;
        p2.hero.row = 1; p2.hero.col = 2;
        p2.energyPool = 12; p2.hp = 20;
        G.platforms = [];
        G.nodes = { '3,2': { type: 'red', owner: 0 } };
      } else if (stepId === 'duel_stances') {
        G.tutorialFlags.duelDone = false;
        G.tutorialFlags.duelStanceDone = false;
        p1.hero.row = 4; p1.hero.col = 1;
        p1.energyPool = 14; p1.hp = 20;
        p2.hero.row = 1; p2.hero.col = 2;
        p2.energyPool = 12; p2.hp = 20;
        G.platforms = [];
        G.nodes = { '3,2': { type: 'red', owner: 0 } };
      } else if (stepId === 'telepacatch') {
        G.tutorialFlags.telepacatchUsed = false;
        p1.hero.row = 4; p1.hero.col = 1;
        p1.energyPool = 14; p1.hp = 20;
        p2.hero.row = 2; p2.hero.col = 1;
        p2.energyPool = 6; p2.hp = 20;
        p2.orbit = ['red'];
        G.platforms = []; G.nodes = {};
        G.tutorialDefendTimer = setTimeout(() => {
          if (G) G.tutorialDefendTimer = null;
          triggerTutorialEnemyTelepathrow();
        }, 450);
      } else if (stepId === 'telepathrow') {
        G.tutorialFlags.telepaUsed = false;
        p1.hero.row = 4; p1.hero.col = 1;
        p1.energyPool = 14;
        if (!p1.orbit.includes('red')) p1.orbit.push('red');
        p2.hero.row = 0; p2.hero.col = 1;
        p2.energyPool = 0; p2.hp = 10;
        G.nodes = {}; G.platforms = [];
        G.platforms.push({
          id: G.nextPlatId++, owner: 2, dockBayId: 'C1', bpId: 'vanguard',
          name: 'Target Beacon (Circle)', shape: 'circle', stars: 1,
          hp: 2, maxHp: 2, move: 1, range: 1, atk: 0, atkBonus: 0, def: 1,
          ability: 'Telepathrow target dummy.', row: 2, col: 1,
          actionsUsedThisRound: 0, usedThisRound: false, retaliatedThisRound: false
        });
      }
      render();
    }

    function renderTutorialBanner() {
      const banner = document.getElementById('tutorialBanner');
      if (!banner) return;
      if (!G || !G.isTutorial) {
        banner.classList.add('hidden');
        clearTutorialHudFocus();
        return;
      }
      banner.classList.remove('hidden');
      const steps = getTutorialSteps();
      const idx = G.tutorialStep || 0;
      const step = steps[idx];
      const isDone = !!G.tutorialStepComplete;
      const wasCompleted = !!(G.tutorialCompletedSteps && G.tutorialCompletedSteps[idx]);
      const partNum = typeof G.tutorialPart === 'number' ? G.tutorialPart : 1;

      banner.dataset.tutAct = String(partNum);
      banner.dataset.tutDone = isDone ? '1' : '0';
      banner.classList.toggle('border-emerald-400', isDone);
      banner.classList.toggle('border-cyan-400/80', !isDone);

      const actStrip = document.getElementById('tutActStrip');
      if (actStrip) {
        if (partNum === 0) {
          actStrip.classList.add('hidden');
          actStrip.innerHTML = '';
        } else {
          actStrip.classList.remove('hidden');
          const romans = ['I', 'II', 'III', 'IV'];
          actStrip.innerHTML = romans.map((rom, i) => {
            const act = i + 1;
            const cls = act < partNum ? 'aaa-tut-act-pill done' : (act === partNum ? `aaa-tut-act-pill active-${act}` : 'aaa-tut-act-pill');
            const prefix = act < partNum ? '&#10003; ' : '';
            return `<span class="${cls}">${prefix}Act ${rom}</span>`;
          }).join('');
        }
      }

      const badge = document.getElementById('tutStepBadge');
      if (badge) {
        badge.textContent = isDone
          ? '✓ DONE'
          : (partNum === 0 ? `MICRO-DUEL • ${idx + 1}/${steps.length}` : `ACT ${partNum} • ${idx + 1}/${steps.length}`);
        const badgeColors = {
          0: 'bg-emerald-500/25 border-emerald-400/55 text-emerald-200',
          1: 'bg-cyan-500/25 border-cyan-400/50 text-cyan-200',
          2: 'bg-amber-500/25 border-amber-400/50 text-amber-200',
          3: 'bg-rose-500/25 border-rose-400/50 text-rose-200',
          4: 'bg-fuchsia-500/25 border-fuchsia-400/50 text-fuchsia-200'
        };
        badge.className = isDone
          ? 'mono px-2 py-0.5 rounded-md bg-emerald-500/30 border border-emerald-400/70 text-emerald-200 text-[11px] font-extrabold shrink-0'
          : `mono px-2 py-0.5 rounded-md border text-[11px] font-extrabold shrink-0 ${badgeColors[partNum] || badgeColors[1]}`;
      }

      document.getElementById('tutTitle').textContent = step.title;
      document.getElementById('tutDesc').textContent = step.desc;

      const goalEl = document.getElementById('tutGoal');
      if (isDone) {
        const doneMsg = idx >= steps.length - 1
          ? (partNum === 0 ? 'Micro-Duel Complete!' : `Act ${partNum} Complete!`)
          : 'Objective cleared — advancing...';
        goalEl.innerHTML = `<span class="aaa-tut-goal-label done">&#10003; Cleared</span>${doneMsg}`;
        goalEl.className = 'text-xs sm:text-sm font-extrabold text-emerald-200 bg-emerald-500/18 border border-emerald-400/55 rounded-xl px-3 py-2 mt-2';
      } else {
        const rawGoal = String(typeof step.goal === 'function' ? step.goal() : step.goal)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        goalEl.innerHTML = `<span class="aaa-tut-goal-label">Objective</span>${rawGoal}`;
        goalEl.className = 'text-xs sm:text-sm font-extrabold text-amber-100 bg-amber-500/14 border border-amber-400/45 rounded-xl px-3 py-2 mt-2';
      }

      const extraEl = document.getElementById('tutExtraAction');
      if (extraEl) {
        if (step.id === 'defend' && !isDone && !G.pendingReaction) {
          extraEl.classList.remove('hidden');
          extraEl.innerHTML = `<button id="tutReplayAtkBtn" type="button" class="w-full py-1.5 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 text-xs font-extrabold">Trigger Enemy Attack</button>`;
          const rBtn = document.getElementById('tutReplayAtkBtn');
          if (rBtn) rBtn.onclick = () => { SFX.play('click'); triggerTutorialEnemyAttack(); };
        } else if (step.id === 'telepacatch' && !isDone) {
          const modalOpen = document.getElementById('modalBackdrop') && !document.getElementById('modalBackdrop').classList.contains('hidden');
          if (!modalOpen) {
            extraEl.classList.remove('hidden');
            extraEl.innerHTML = `<button id="tutReplayThrowBtn" type="button" class="w-full py-1.5 rounded-xl bg-fuchsia-500/25 hover:bg-fuchsia-500/40 border border-fuchsia-400/60 text-fuchsia-100 text-xs font-extrabold">Trigger Enemy Telepathrow</button>`;
            const tBtn = document.getElementById('tutReplayThrowBtn');
            if (tBtn) tBtn.onclick = () => { SFX.play('click'); triggerTutorialEnemyTelepathrow(); };
          } else {
            extraEl.classList.add('hidden');
            extraEl.innerHTML = '';
          }
        } else {
          extraEl.classList.add('hidden');
          extraEl.innerHTML = '';
        }
      }

      document.getElementById('tutProgressBar').style.width = `${Math.round(((idx + 1) / steps.length) * 100)}%`;
      document.getElementById('tutPrevBtn').disabled = idx === 0;

      const nextBtn = document.getElementById('tutNextBtn');
      if (nextBtn) {
        nextBtn.disabled = false;
        if (isDone || wasCompleted) {
          nextBtn.textContent = idx === steps.length - 1 ? 'Finish ✓' : 'Next →';
          nextBtn.className = 'px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-extrabold text-slate-950 border border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.4)]';
        } else {
          nextBtn.textContent = idx === steps.length - 1 ? 'Finish' : 'Skip →';
          nextBtn.className = 'px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 border border-slate-600';
        }
      }

      const pipsEl = document.getElementById('tutStepPips');
      if (pipsEl) {
        pipsEl.innerHTML = steps.map((st, i) => {
          const completed = !!(G.tutorialCompletedSteps && G.tutorialCompletedSteps[i]);
          const isCur = i === idx;
          const cls = isCur
            ? 'w-4 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
            : (completed
              ? 'w-2 h-2 rounded-full bg-emerald-400 hover:scale-125 transition'
              : 'w-2 h-2 rounded-full bg-slate-600 hover:bg-cyan-300 transition');
          return `<button type="button" data-tut-pip="${i}" class="${cls}" title="Step ${i + 1}: ${st.title}"></button>`;
        }).join('');
        pipsEl.querySelectorAll('button[data-tut-pip]').forEach(btn => {
          btn.onclick = () => {
            SFX.play('click');
            setTutorialStep(Number(btn.dataset.tutPip));
          };
        });
      }

      applyTutorialHudFocus(step);
    }

    function checkTutorialProgress() {
      if (!G || !G.isTutorial || G.tutorialAdvancing) return;
      const _duelOv = typeof document !== 'undefined' ? document.getElementById('duelRevealOverlay') : null;
      if (_duelOv && !_duelOv.classList.contains('hidden')) return;
      const p1 = G.players[1];
      const p2 = G.players[2];
      const flags = G.tutorialFlags || (G.tutorialFlags = {});
      const step = G.tutorialStep;
      const steps = getTutorialSteps();
      const stepId = getTutorialStepId();
      let done = false;
      if (stepId === 'micro_move') done = !!(flags.heroMoved || flags.platMoved);
      else if (stepId === 'micro_summon') done = G.platforms.filter(pl => pl.owner === 1).length >= 2;
      else if (stepId === 'micro_attack') done = !G.platforms.some(pl => pl.owner === 2);
      else if (stepId === 'move_hero') done = !!flags.heroMoved;
      else if (stepId === 'summon_platform') done = G.platforms.some(pl => pl.owner === 1);
      else if (stepId === 'mount_platform') done = G.platforms.some(pl => pl.owner === 1 && isHeroRiding(p1, pl));
      else if (stepId === 'move_platform') done = !!flags.platMoved;
      else if (stepId === 'attack') done = !!(flags.attacked || !G.platforms.some(pl => pl.owner === 2));
      else if (stepId === 'defend') done = !!flags.defended;
      else if (stepId === 'meditate') done = !!flags.meditated;
      else if (stepId === 'level_up') done = !!(flags.absorbed || getPilotLevel(p1) >= 2);
      else if (stepId === 'exhaust_ep') done = !!(flags.attacked && p1.energyPool === 0);
      else if (stepId === 'cash_blue_meditate') done = !!(flags.cashedBlue && flags.meditated);
      else if (stepId === 'place_stones_square') done = G.platforms.some(pl => pl.owner === 1 && pl.shape === 'square');
      else if (stepId === 'finish_with_square') done = p2.hp <= 0;
      else if (stepId === 'pilot_leviathan') done = G.platforms.some(pl => pl.owner === 1 && pl.bpId === 'leviathan' && isHeroRiding(p1, pl));
      else if (stepId === 'swarm_defense') done = !!flags.pdsUsed;
      else if (stepId === 'obliteration_beam') done = !!flags.beamUsed;
      else if (stepId === 'duel_contest') done = !!flags.duelDone;
      else if (stepId === 'duel_stances') done = !!flags.duelStanceDone;
      else if (stepId === 'telepacatch') done = !!flags.telepacatchUsed;
      else if (stepId === 'telepathrow') done = !!flags.telepaUsed;

      if (done) {
        if (!G.tutorialCompletedSteps) G.tutorialCompletedSteps = {};
        G.tutorialCompletedSteps[step] = true;
        G.tutorialAdvancing = true;
        G.tutorialStepComplete = true;
        if (stepId === 'level_up' && typeof spawnCombatFloat === 'function') {
          spawnCombatFloat(p1.hero.row, p1.hero.col, 'LEVEL UP! LV 2', 'heal', 120);
        }
        if (stepId === 'finish_with_square' && typeof spawnCombatFloat === 'function') {
          spawnCombatFloat(p2.hero.row, p2.hero.col, 'KO! VICTORY', 'destroy', 120);
        }
        renderTutorialBanner();
        if (G.tutorialAdvanceTimer) clearTimeout(G.tutorialAdvanceTimer);
        G.tutorialAdvanceTimer = setTimeout(() => {
          if (G) G.tutorialAdvanceTimer = null;
          if (!G || !G.isTutorial) return;
          G.tutorialAdvancing = false;
          G.tutorialStepComplete = false;
          if (step >= steps.length - 1) {
            finishTutorialModal();
          } else {
            setTutorialStep(step + 1);
          }
        }, 950);
      }
    }

    function finishTutorialModal() {
      if (G && G.tutorialAdvanceTimer) { clearTimeout(G.tutorialAdvanceTimer); G.tutorialAdvanceTimer = null; }
      if (G && G.tutorialDefendTimer) { clearTimeout(G.tutorialDefendTimer); G.tutorialDefendTimer = null; }
      const partNum = (G && typeof G.tutorialPart === 'number') ? G.tutorialPart : 1;
      if (partNum === 0) {
        markMicroDuelDone();
        clearTutorialHudFocus();
        CombatFX.clearDuelTracer();
        showModal(`
          <div class="flex-1 flex flex-col items-center justify-center text-center gap-6 max-w-lg mx-auto px-4">
            <div class="space-y-3">
              <div class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300 text-4xl font-extrabold shadow-[0_0_32px_rgba(16,185,129,0.35)]">&#10003;</div>
              <h2 class="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">You&rsquo;ve got the basics!</h2>
              <p class="text-sm sm:text-base text-cyan-200 font-semibold">Move, summon, and strike — you&rsquo;re ready for your first real duel.</p>
              <div class="text-left bg-slate-900/90 border border-slate-700/80 rounded-2xl p-3.5 space-y-1.5 text-xs sm:text-sm text-slate-200">
                <div class="font-extrabold text-emerald-300 text-xs uppercase tracking-wider">Your 10-HP Rookie Match Plan vs. Pip Vance</div>
                <div><strong class="text-white">1. Equip:</strong> Click <em>Equip</em> on a Circle in your Hand to load it into Bay C1.</div>
                <div><strong class="text-white">2. Place &amp; Summon:</strong> Drop a Grey Stone on the grid, then summon your Circle next to it.</div>
                <div><strong class="text-white">3. Attack:</strong> Strike Pip&rsquo;s units and Hero to reach 0 HP and win!</div>
              </div>
            </div>
            <div class="w-full flex flex-col gap-3 pt-1">
              <button id="microMainMenuBtn" type="button" class="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-base sm:text-lg font-extrabold text-slate-950 shadow-lg transition">Stage 1 Unlocked &bull; Open Command Hub &rarr;</button>
              <button id="microStartRookieBtn" type="button" class="w-full min-h-[46px] px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-emerald-300 text-sm font-bold border border-emerald-500/45 transition">Jump Straight into Rookie Match &rarr;</button>
            </div>
          </div>
        `, { fullscreen: true });
        const exitMicro = (fn) => {
          closeModal();
          if (G) { G.isTutorial = false; G.isMicroDuel = false; G.actionMode = null; }
          const tb = document.getElementById('tutorialBanner');
          if (tb) tb.classList.add('hidden');
          fn();
        };
        const rBtn = document.getElementById('microStartRookieBtn');
        if (rBtn) rBtn.onclick = () => exitMicro(() => { SFX.play('stone'); startRookieMatch(); });
        const mBtn = document.getElementById('microMainMenuBtn');
        if (mBtn) mBtn.onclick = () => exitMicro(() => { SFX.play('click'); showStartMenu('root'); });
        return;
      }
      clearTutorialHudFocus();
      CombatFX.clearDuelTracer();

      const tutSave = (typeof SaveManager !== 'undefined' && typeof SaveManager.recordTutorialComplete === 'function')
        ? SaveManager.recordTutorialComplete(partNum)
        : null;
      if (tutSave && typeof showToast === 'function') {
        if (tutSave.graduatedNow) {
          showToast('Academy Graduate! All 4 Tutorial Acts Cleared (+3★ Banked)!', 'ok');
        } else if (tutSave.newlyCompleted) {
          showToast(`Tutorial Act ${partNum} Cleared! (${tutSave.completed.length}/4 Acts Complete)`, 'ok');
        }
      }
      const milestoneBadgeHtml = tutSave && tutSave.graduatedNow
        ? `<div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-200 text-xs font-extrabold uppercase tracking-wider">★ Academy Graduate Badge Unlocked &bull; +3★ Banked</div>`
        : (tutSave && tutSave.newlyCompleted
          ? `<div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-extrabold uppercase tracking-wider">✓ Act ${partNum} Mastery Recorded (${tutSave.completed.length}/4)</div>`
          : '');

      const nextMeta = {
        1: { sub: 'You&rsquo;ve mastered the 5 core basics!', desc: 'Put them to work right now in a fast 10-HP Rookie Match vs. Pip &ldquo;Spark&rdquo; Vance (Circles only, KO victory).', btnLabel: 'Start 10-HP Rookie Match vs. Pip Vance &rarr;', btnCls: 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.4)]' },
        2: { sub: 'You&rsquo;ve mastered EP flow &amp; Square platforms!', desc: 'Next up: Pilot the Judgement Leviathan, fire Defense Swarm &amp; Obliteration Beam!', btnLabel: 'Continue to Tutorial Part 3 &rarr;', btnCls: 'bg-rose-500 hover:bg-rose-400 text-white shadow-[0_0_24px_rgba(244,63,94,0.4)]' },
        3: { sub: 'You&rsquo;ve mastered the Judgement Leviathan!', desc: 'Next up: Contested Duels, Push/Pull/Hold stances, Telepacatch &amp; Telepathrow!', btnLabel: 'Continue to Tutorial Part 4 &rarr;', btnCls: 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white shadow-[0_0_24px_rgba(217,70,239,0.4)]' },
        4: { sub: 'All 4 Tutorials Complete!', desc: 'Put everything together in a Guided Playthrough with live turn-by-turn coaching!', btnLabel: 'Start Guided Playthrough &rarr;', btnCls: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.45)]' }
      }[partNum] || { sub: 'You&rsquo;re ready to play!', desc: 'Drop the enemy Hero to 0 HP or collect 8 Red Stones to win.', btnLabel: 'Start Guided Playthrough &rarr;', btnCls: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' };

      showModal(`
        <div class="flex-1 flex flex-col items-center justify-center text-center gap-6 sm:gap-8 max-w-lg mx-auto px-4">
          <div class="space-y-3">
            <div class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300 text-4xl font-extrabold shadow-[0_0_32px_rgba(16,185,129,0.35)]">✓</div>
            <h2 class="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">Tutorial Part ${partNum} Complete!</h2>
            ${milestoneBadgeHtml}
            <p class="text-xl sm:text-2xl font-semibold text-cyan-200">${nextMeta.sub}</p>
            <p class="text-base sm:text-lg text-slate-300">${nextMeta.desc}</p>
          </div>
          <div class="w-full flex flex-col gap-3.5 pt-2">
            <button id="tutNextStageBtn" type="button" class="w-full min-h-[64px] px-6 py-4 rounded-2xl ${nextMeta.btnCls} text-lg sm:text-xl font-extrabold transition">${nextMeta.btnLabel}</button>
            <button id="tutDonePlayBtn" type="button" class="w-full min-h-[58px] px-6 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-base sm:text-lg font-extrabold border border-emerald-500/40 transition">Start Game vs Easy AI</button>
            <button id="tutDoneExitBtn" type="button" class="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-base font-bold border border-slate-700 transition">Back to Menu</button>
          </div>
        </div>
      `, { fullscreen: true });
      const exitTo = (fn) => {
        if (G && G.tutorialAdvanceTimer) { clearTimeout(G.tutorialAdvanceTimer); G.tutorialAdvanceTimer = null; }
        if (G && G.tutorialDefendTimer) { clearTimeout(G.tutorialDefendTimer); G.tutorialDefendTimer = null; }
        clearAITimer();
        if (typeof UIState !== 'undefined') UIState.fxPaused = false;
        if (G) G.activeDuelNode = null;
        CombatFX.clearDuelTracer();
        closeModal();
        if (G) {
          G.isTutorial = false;
          G.tutorialAdvancing = false;
          G.tutorialStepComplete = false;
          G.actionMode = null;
          G.pendingReaction = null;
          G.selectedBoardItem = null;
          G.selectedPlatformId = null;
          G.radialSubmenu = null;
        }
        clearTutorialHudFocus();
        const tb = document.getElementById('tutorialBanner');
        if (tb) tb.classList.add('hidden');
        fn();
      };
      const _tdNext = document.getElementById('tutNextStageBtn');
      if (_tdNext) _tdNext.onclick = () => exitTo(() => {
        SFX.play('click');
        if (partNum === 1) startRookieMatch();
        else if (partNum < 4) startTutorial(partNum + 1);
        else startGuidedMatch();
      });
      const _tdPlay = document.getElementById('tutDonePlayBtn');
      if (_tdPlay) _tdPlay.onclick = () => exitTo(() => {
        SFX.play('click');
        const sm = document.getElementById('startMenuOverlay');
        if (sm) sm.classList.add('hidden');
        initGame(true, 'easy');
      });
      document.getElementById('tutDoneExitBtn').onclick = () => exitTo(() => {
        SFX.play('click');
        showStartMenu('root');
      });
    }

    let selectedMenuMode = 'easy';
    let selectedMenuVsAI = true;

    let _userDisabledFullscreen = false;

    function getFullscreenElement() {
      return document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null;
    }

    function isDisplayModeFullscreen() {
      return !!(window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches);
    }

    function isStandalonePWA() {
      return !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
    }

    function canUseFullscreenApi() {
      const el = document.documentElement;
      const supported = !!(el && (el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen));
      if (!supported) return false;
      if (typeof document.fullscreenEnabled === 'boolean') return document.fullscreenEnabled;
      if (typeof document.webkitFullscreenEnabled === 'boolean') return document.webkitFullscreenEnabled;
      if (typeof document.mozFullScreenEnabled === 'boolean') return document.mozFullScreenEnabled;
      return true;
    }

    function isNativeFullscreen() {
      return !!(getFullscreenElement() || isDisplayModeFullscreen());
    }

    function isAppFullscreen() {
      if (isNativeFullscreen()) return true;
      // Only treat standalone PWA mode as fullscreen when the platform exposes no Fullscreen API (e.g. iOS Safari)
      if (!canUseFullscreenApi() && isStandalonePWA()) return true;
      return false;
    }

    function getFullscreenLabel() {
      if (isAppFullscreen()) return 'ON';
      if (!canUseFullscreenApi()) return 'ADD APP';
      return 'OFF';
    }

    function isIOSDevice() {
      const ua = navigator.userAgent || '';
      return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function showIosFullscreenGuide() {
      if (typeof showModal !== 'function') {
        if (typeof showToast === 'function') {
          showToast('On iPhone, tap Share → Add to Home Screen, then launch TelepaDUELS from your Home Screen for fullscreen.', 'info');
        }
        return;
      }
      const isSafari = /Safari/i.test(navigator.userAgent || '') && !/CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent || '');
      showModal(`
        <div class="space-y-3 text-slate-200">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-base font-extrabold text-cyan-300">iPhone Fullscreen Setup</h3>
            <button id="iosFsGuideClose" type="button" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300">Close</button>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed">
            iOS browsers block webpages from hiding the top and bottom browser bars directly. To run TelepaDUELS edge-to-edge without browser bars on iPhone:
          </p>
          <ol class="space-y-2 text-xs text-slate-200 list-decimal pl-4">
            ${isSafari ? '' : '<li>Open this live page in <strong>Safari</strong> (iOS only enables fullscreen Home Screen apps from Safari).</li>'}
            <li>Tap the <strong>Share</strong> icon (square with upward arrow) in Safari's toolbar.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
            <li>Launch <strong>TelepaDUELS</strong> from your Home Screen icon for true fullscreen without Safari bars.</li>
          </ol>
        </div>
      `);
      const closeBtn = document.getElementById('iosFsGuideClose');
      if (closeBtn) closeBtn.onclick = closeModal;
    }

    async function enterAppFullscreen(opts = {}) {
      const silent = !!(opts && opts.silent);
      try {
        if (isNativeFullscreen()) {
          if (!silent && typeof showToast === 'function') showToast('Already in Fullscreen.', 'info');
          return true;
        }
        if (!canUseFullscreenApi()) {
          if (!silent) {
            if (isStandalonePWA()) {
              if (typeof showToast === 'function') showToast('Running in iOS Home Screen Fullscreen Mode.', 'info');
            } else if (isIOSDevice()) {
              showIosFullscreenGuide();
            } else if (typeof showToast === 'function') {
              showToast('Fullscreen is unavailable in this browser — add to Home Screen for fullscreen.', 'info');
            }
          }
          return false;
        }
        if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.isActive) {
          return false;
        }
        const el = document.documentElement;
        if (el.requestFullscreen) {
          try {
            await el.requestFullscreen({ navigationUI: 'hide' });
          } catch (optErr) {
            if (optErr && optErr.name === 'TypeError') {
              await el.requestFullscreen();
            } else {
              throw optErr;
            }
          }
        } else if (el.webkitRequestFullscreen) {
          await Promise.resolve(el.webkitRequestFullscreen());
        } else if (el.mozRequestFullScreen) {
          await Promise.resolve(el.mozRequestFullScreen());
        } else if (el.msRequestFullscreen) {
          await Promise.resolve(el.msRequestFullscreen());
        }
        return !!getFullscreenElement();
      } catch (e) {
        if (!silent) {
          if (isIOSDevice()) showIosFullscreenGuide();
          else if (typeof showToast === 'function') showToast('Fullscreen blocked by browser — tap Fullscreen again or add to Home Screen.', 'info');
        }
        return false;
      }
    }

    async function toggleAppFullscreen() {
      try {
        const fsEl = getFullscreenElement();
        if (fsEl) {
          _userDisabledFullscreen = true;
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
          else if (document.msExitFullscreen) document.msExitFullscreen();
          return;
        }
        if (isDisplayModeFullscreen()) {
          if (typeof showToast === 'function') showToast('Already running in true Fullscreen App Mode.', 'info');
          return;
        }
        _userDisabledFullscreen = false;
        await enterAppFullscreen({ silent: false });
      } catch (e) {}
    }


    function showToast(msg, tone = 'info') {
      if (EngineBridge.headless || typeof document === 'undefined') return;
      if (tone === 'err' && typeof SFX !== 'undefined' && typeof SFX.play === 'function') {
        try { SFX.play('error'); } catch (e) {}
      }
      if (typeof window.showMicroToast === 'function') {
        const mapped = tone === 'ok' ? 'emerald' : (tone === 'err' ? 'rose' : 'cyan');
        window.showMicroToast(msg, mapped);
        return;
      }
      let el = document.getElementById('tdToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'tdToast';
        el.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-xl border text-xs font-bold shadow-2xl transition-opacity duration-300 pointer-events-none';
        document.body.appendChild(el);
      }
      const cls = tone === 'ok'
        ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-200'
        : (tone === 'err' ? 'bg-rose-950/95 border-rose-400/70 text-rose-200' : 'bg-slate-900/95 border-cyan-400/70 text-cyan-200');
      el.className = `fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-xl border text-xs font-bold shadow-2xl transition-opacity duration-300 pointer-events-none ${cls}`;
      el.textContent = msg;
      el.style.opacity = '1';
      if (el._timer) clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.style.opacity = '0'; }, 2800);
    }

;
    function syncLadderBanner() {
      if (G && G.rankedLadder && window.RankedLadder && typeof window.RankedLadder.syncMatchBanner === 'function') {
        window.RankedLadder.syncMatchBanner();
        return;
      }
      if (EngineBridge.headless || typeof document === 'undefined') return;
      const banner = document.getElementById('ladderMatchBanner');
      if (!banner) return;
      if (!G || !G.ladder || !(G.winner && G.ladder.kind === 'tournament')) {
        banner.classList.add('hidden');
        return;
      }
      const ld = G.ladder;
      const arch = AI_ARCHETYPES[ld.archetype];
      const modeEl = document.getElementById('ladderBannerMode');
      const titleEl = document.getElementById('ladderBannerTitle');
      const scoreEl = document.getElementById('ladderBannerScore');
      if (modeEl) modeEl.textContent = ld.kind === 'campaign' ? 'CAMPAIGN' : ld.tierName.toUpperCase();
      if (titleEl) {
        titleEl.textContent = ld.kind === 'campaign'
          ? `${ld.tierName} • vs ${ld.oppName} (${arch ? arch.name : ld.archetype})`
          : `${ld.roundName} • vs ${ld.oppName} (${arch ? arch.name : ld.archetype})`;
      }
      if (scoreEl) {
        scoreEl.textContent = ld.kind === 'tournament' ? 'Single Elimination' : 'Single Match';
      }
      const returnBtn = document.getElementById('ladderReturnBtn');
      if (returnBtn) {
        const showReturn = !!(G && G.winner && ld.kind === 'tournament');
        returnBtn.classList.toggle('hidden', !showReturn);
        returnBtn.onclick = () => showStartMenu('tournament');
      }
      banner.classList.remove('hidden');
    }

    function showStartMenu(targetView = 'root') {
      clearAITimer();
      clearMatchFX();
      BGM.setMode('menu');
      if (typeof G !== 'undefined' && G) {
        UIState.menuPaused = true;
      }
      document.getElementById('quitOverlay').classList.add('hidden');
      document.getElementById('startMenuOverlay').classList.remove('hidden');
      if (typeof window.__setStartMenuView === 'function') {
        window.__setStartMenuView(targetView);
      }
    }

    function showOptionsModal() {
      if (typeof _activePassDeviceState !== 'undefined' && _activePassDeviceState && !_activePassDeviceState.suspended) {
        clearActivePassDevice(true);
      }
      const onStartMenu = !document.getElementById('startMenuOverlay').classList.contains('hidden');
      const logCount = (typeof G !== 'undefined' && G && G.log) ? G.log.length : 0;
      const modeLabel = (typeof G !== 'undefined' && G)
        ? (G.isTutorial ? 'Tutorial' : (!G.vsAI ? '2P Local' : G.players[2].name))
        : 'Easy AI';
      const activeSlot = SaveManager.getActiveSlot();
      const activeProfileName = SaveManager.getProfileName() || 'Player';
      showModal(`
        <div class="aaa-sub-header">
          <div class="flex items-center gap-2.5 flex-wrap">
            <h2 class="text-base font-extrabold uppercase tracking-wider text-white">System Options</h2>
            ${onStartMenu ? '' : `<span id="activeModeBadge" class="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-bold text-cyan-200">${modeLabel}</span>`}
          </div>
          <button id="optCloseTop" data-action="cancel" class="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-sm font-bold flex items-center justify-center transition">&times;</button>
        </div>
        <div class="space-y-3 pt-1">
          <!-- Display & Audio Toggles -->
          <div class="aaa-opt-group">
            <div class="aaa-opt-group-label"><span>Audio &amp; Display</span></div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button id="optFullscreenBtn" class="aaa-opt-tile flex-col items-center justify-center gap-0.5 py-2.5 text-[11px]">
                <span>Fullscreen</span>
                <span id="optFullscreenState" class="text-[10px] text-cyan-300">${getFullscreenLabel()}</span>
              </button>
              <button id="optSoundBtn" class="aaa-opt-tile flex-col items-center justify-center gap-0.5 py-2.5 text-[11px]">
                <span>Sound Effects</span>
                <span id="optSoundState" class="text-[10px] ${SFX.enabled ? 'text-emerald-300' : 'text-rose-300'}">${SFX.enabled ? 'ON' : 'OFF'}</span>
              </button>
              <button id="optMusicBtn" class="aaa-opt-tile flex-col items-center justify-center gap-0.5 py-2.5 text-[11px]">
                <span>Music</span>
                <span id="optMusicState" class="text-[10px] ${BGM.enabled ? 'text-emerald-300' : 'text-rose-300'}">${BGM.enabled ? 'ON' : 'OFF'}</span>
              </button>
              <button id="optUiModeBtn" class="aaa-opt-tile flex-col items-center justify-center gap-0.5 py-2.5 text-[11px]">
                <span>Layout</span>
                <span id="optUiModeState" class="text-[10px] text-cyan-300">${document.body.classList.contains('mobile-mode') ? 'Mobile' : 'Desktop'}</span>
              </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
              <button id="optDuelHintBtn" type="button" class="aaa-opt-tile py-2 text-[11px]">
                <span>Duel Coach Hints</span>
                <span id="optDuelHintState" class="text-[10px] ${getDuelCoachHintPref() === 'off' ? 'text-slate-400' : 'text-emerald-300'}">${getDuelCoachHintLabel()}</span>
              </button>
              <button id="optRookieHudBtn" type="button" class="aaa-opt-tile py-2 text-[11px]">
                <span>Rookie HUD</span>
                <span id="optRookieHudState" class="text-[10px] ${isRookieHudEnabled() ? 'text-emerald-300' : 'text-slate-400'}">${isRookieHudEnabled() ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <!-- Audio Mixer & Soundtrack -->
          <div class="aaa-opt-group space-y-2.5 text-[11px]">
            <div class="aaa-opt-group-label"><span>Audio Mixer &amp; Soundtrack</span></div>
            <div class="flex items-center justify-between gap-3">
              <span class="font-bold text-slate-200 w-16">Master</span>
              <input id="optMasterVol" type="range" min="0" max="100" value="${Math.round(SFX.masterVol * 100)}" class="flex-1 accent-cyan-400 cursor-pointer" />
              <span id="optMasterVolVal" class="mono text-[10px] text-cyan-300 w-9 text-right">${Math.round(SFX.masterVol * 100)}%</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="font-bold text-slate-300 w-16">Music</span>
              <input id="optBgmVol" type="range" min="0" max="100" value="${Math.round(BGM.volume * 100)}" class="flex-1 accent-amber-400 cursor-pointer" />
              <span id="optBgmVolVal" class="mono text-[10px] text-amber-300 w-9 text-right">${Math.round(BGM.volume * 100)}%</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="font-bold text-slate-300 w-16">SFX</span>
              <input id="optSfxVol" type="range" min="0" max="100" value="${Math.round(SFX.sfxVol * 100)}" class="flex-1 accent-emerald-400 cursor-pointer" />
              <span id="optSfxVolVal" class="mono text-[10px] text-emerald-300 w-9 text-right">${Math.round(SFX.sfxVol * 100)}%</span>
            </div>
            <div class="pt-2 border-t border-slate-800/80 space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-[10px]">
                <span class="font-bold text-slate-400 uppercase tracking-wider">Now Playing</span>
                <span id="optNowPlaying" class="text-cyan-300 font-bold truncate">${BGM.getCurrentTrack().roman}. ${BGM.getCurrentTrack().title} &bull; ${BGM.getCurrentTrack().modeName}</span>
              </div>
              <select id="optTrackSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200 font-semibold focus:border-cyan-400 outline-none">
                <option value="" ${!BGM.manualTrackId ? 'selected' : ''}>Auto — Screen-Matched Hubs + Adaptive Battle Score</option>
                ${BGM.TRACKS.map((t, i) => `<option value="${t.id}" ${BGM.manualTrackId === t.id ? 'selected' : ''}>${i + 1}. ${t.title} — ${t.modeName} (${t.bpm} BPM • ${t.contextLabel})</option>`).join('')}
              </select>
            </div>
          </div>

          <!-- Reference & Data -->
          <div class="aaa-opt-group">
            <div class="aaa-opt-group-label"><span>Reference &amp; Data</span></div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button id="optArenaLogBtn" class="aaa-opt-tile">
                <span>Arena Log</span>
                <span class="mono text-[11px] text-cyan-300">${logCount}</span>
              </button>
              <button id="optRulesBtn" class="aaa-opt-tile justify-center text-cyan-200">
                <span>Field Manual</span>
              </button>
              <button id="optBackupBtn" class="aaa-opt-tile justify-center text-sky-200">
                <span>Save Backup</span>
              </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
              <button id="optResetHintsBtn" type="button" class="aaa-opt-tile justify-center text-amber-200 text-[11px]">
                <span>Reset Tutorial Hints</span>
              </button>
              <button id="optResetOnboardingBtn" type="button" class="aaa-opt-tile justify-center text-cyan-200 text-[11px]">
                <span>Reset Onboarding Progress</span>
              </button>
            </div>
          </div>

          <!-- Session & Exit -->
          <div class="aaa-opt-group space-y-2">
            <div class="aaa-opt-group-label"><span>Session</span></div>
            <button id="optSaveQuitBtn" type="button" data-save-quit="1" class="aaa-save-quit-btn">
              <span>Save &amp; Quit</span>
              <span class="text-[11px] text-emerald-200/85">${onStartMenu ? 'Save Progress &amp; Exit' : 'Save Match &amp; Exit'}</span>
            </button>
            ${onStartMenu ? '' : `<div class="grid ${G && !G.winner ? 'grid-cols-2' : 'grid-cols-1'} gap-2">
              ${G && !G.winner ? `<button id="optForfeitBtn" class="aaa-danger-btn justify-center">Forfeit Match</button>` : ''}
              <button id="optMainMenuBtn" class="aaa-opt-tile justify-center">Return to Main Menu</button>
            </div>`}
          </div>
        </div>
        <div class="flex justify-end pt-3 border-t border-slate-800/80">
          <button id="optCloseBtn" class="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-xs font-extrabold text-white shadow transition">Resume</button>
        </div>
      `, { forceOverride: true });
      const resumeFromOptions = () => {
        closeModal();
        if (typeof _activePassDeviceState !== 'undefined' && _activePassDeviceState && _activePassDeviceState.suspended && G && !G.winner && !UIState.menuPaused) {
          const st = _activePassDeviceState;
          showPassDevicePrivacyModal(st.nextPid, st.subtitle, st.onReady);
        }
      };
      document.getElementById('optCloseTop').onclick = resumeFromOptions;
      document.getElementById('optCloseBtn').onclick = resumeFromOptions;
      const optResetHintsBtn = document.getElementById('optResetHintsBtn');
      if (optResetHintsBtn) optResetHintsBtn.onclick = () => { SFX.play('click'); resetTutorialHintsPref(); };
      const optResetOnboardingBtn = document.getElementById('optResetOnboardingBtn');
      if (optResetOnboardingBtn) optResetOnboardingBtn.onclick = () => { SFX.play('click'); resetOnboardingProgressPref(); };
      const optBackupBtn = document.getElementById('optBackupBtn');
      if (optBackupBtn) {
        optBackupBtn.onclick = () => {
          SFX.play('click');
          if (window.SaveBackup && typeof window.SaveBackup.openModal === 'function') {
            window.SaveBackup.openModal();
          }
        };
      }
      const fsBtn = document.getElementById('optFullscreenBtn');
      if (fsBtn) {
        fsBtn.onclick = () => {
          SFX.play('click');
          toggleAppFullscreen().then(() => {
            const st = document.getElementById('optFullscreenState');
            if (st) st.textContent = getFullscreenLabel();
          });
        };
      }
      const uiModeBtn = document.getElementById('optUiModeBtn');
      if (uiModeBtn) {
        uiModeBtn.onclick = () => {
          SFX.play('click');
          const next = document.body.classList.contains('mobile-mode') ? 'desktop' : 'mobile';
          if (typeof window.__applyUiMode === 'function') window.__applyUiMode(next);
          else document.body.classList.toggle('mobile-mode', next === 'mobile');
          const st = document.getElementById('optUiModeState');
          if (st) st.textContent = document.body.classList.contains('mobile-mode') ? 'Mobile' : 'Desktop';
        };
      }
      const duelHintBtn = document.getElementById('optDuelHintBtn');
      if (duelHintBtn) {
        duelHintBtn.onclick = () => {
          SFX.play('click');
          const next = cycleDuelCoachHintPref();
          const st = document.getElementById('optDuelHintState');
          if (st) {
            st.textContent = getDuelCoachHintLabel(next);
            st.className = `text-[10px] ${next === 'off' ? 'text-slate-400' : 'text-emerald-300'}`;
          }
        };
      }
      const rookieHudBtn = document.getElementById('optRookieHudBtn');
      if (rookieHudBtn) {
        rookieHudBtn.onclick = () => {
          SFX.play('click');
          const on = toggleRookieHud();
          const st = document.getElementById('optRookieHudState');
          if (st) {
            st.textContent = on ? 'ON' : 'OFF';
            st.className = `text-[10px] ${on ? 'text-emerald-300' : 'text-slate-400'}`;
          }
        };
      }
      document.getElementById('optSoundBtn').onclick = () => {
        SFX.enabled = !SFX.enabled;
        SFX.savePrefs();
        const stEl = document.getElementById('optSoundState');
        if (stEl) {
          stEl.textContent = SFX.enabled ? 'ON' : 'OFF';
          stEl.className = SFX.enabled ? 'text-emerald-300' : 'text-rose-300';
        }
        SFX.play('click');
      };
      document.getElementById('optMusicBtn').onclick = () => {
        BGM.enabled = !BGM.enabled;
        SFX.savePrefs();
        if (BGM.enabled) BGM.start(); else BGM.stop();
        const mEl = document.getElementById('optMusicState');
        if (mEl) {
          mEl.textContent = BGM.enabled ? 'ON' : 'OFF';
          mEl.className = BGM.enabled ? 'text-emerald-300' : 'text-rose-300';
        }
        SFX.play('click');
      };
      const mVol = document.getElementById('optMasterVol');
      const bVol = document.getElementById('optBgmVol');
      const sVol = document.getElementById('optSfxVol');
      if (mVol) mVol.oninput = () => {
        SFX.masterVol = Number(mVol.value) / 100;
        const lbl = document.getElementById('optMasterVolVal');
        if (lbl) lbl.textContent = `${mVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      if (bVol) bVol.oninput = () => {
        BGM.volume = Number(bVol.value) / 100;
        const lbl = document.getElementById('optBgmVolVal');
        if (lbl) lbl.textContent = `${bVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      if (sVol) sVol.oninput = () => {
        SFX.sfxVol = Number(sVol.value) / 100;
        const lbl = document.getElementById('optSfxVolVal');
        if (lbl) lbl.textContent = `${sVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      const trSel = document.getElementById('optTrackSelect');
      const nowEl = document.getElementById('optNowPlaying');
      if (trSel) trSel.onchange = () => {
        BGM.setManualTrack(trSel.value || null);
        if (BGM.enabled && !BGM.playing) BGM.start();
        if (nowEl) {
          const cur = BGM.getCurrentTrack();
          nowEl.textContent = `${cur.title} • ${cur.modeName}`;
        }
      };
      document.getElementById('optArenaLogBtn').onclick = () => {
        SFX.play('click');
        showArenaLogModal();
      };
      const rulesBtn = document.getElementById('optRulesBtn');
      if (rulesBtn) {
        rulesBtn.onclick = () => {
          SFX.play('click');
          showRulesModal();
        };
      }
      const mainMenuBtn = document.getElementById('optMainMenuBtn');
      if (mainMenuBtn) {
        mainMenuBtn.onclick = () => {
          SFX.play('click');
          closeModal();
          clearAITimer();
          if (typeof showStartMenu === 'function') showStartMenu('root');
        };
      }
      // Handled exclusively by delegated [data-save-quit] confirmation listener below
      const forfeitBtn = document.getElementById('optForfeitBtn');
      if (forfeitBtn) {
        forfeitBtn.onclick = () => {
          SFX.play('click');
          if (!G || G.winner) { closeModal(); return; }
          if (G.isTutorial) {
            closeModal();
            G.isTutorial = false;
            clearTutorialHudFocus();
            const tb = document.getElementById('tutorialBanner');
            if (tb) tb.classList.add('hidden');
            showStartMenu('root');
            return;
          }
          const forfeiterPid = !G.vsAI ? G.activePlayer : 1;
          const winnerPid = forfeiterPid === 1 ? 2 : 1;
          const forfeiterName = G.players[forfeiterPid].name;
          const stakesNote = G.rankedLadder
            ? 'This will count as a Ranked loss and adjust your Elo rating.'
            : (G.gauntlet
              ? 'This will end your current Elite Gauntlet stage attempt.'
              : (G.ladder && G.ladder.kind === 'tournament'
                ? 'This will eliminate you from the active tournament bracket.'
                : 'This will immediately concede the match as a defeat.'));
          showModal(`
            <div class="space-y-4">
              <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <h3 class="text-base font-extrabold uppercase tracking-wider text-rose-300">Forfeit Match?</h3>
                <button id="forfeitCancelTop" type="button" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-sm font-bold">&times;</button>
              </div>
              <p class="text-xs text-slate-300 leading-relaxed">
                Confirm surrender for <b class="text-white">${forfeiterName}</b>? ${stakesNote}
              </p>
              <div class="grid grid-cols-2 gap-2.5 pt-1">
                <button id="forfeitCancelBtn" type="button" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition">Keep Playing</button>
                <button id="forfeitConfirmBtn" type="button" class="aaa-danger-btn justify-center py-2.5 text-xs font-extrabold">Confirm Forfeit</button>
              </div>
            </div>
          `, { forceOverride: true });
          const cancelForfeit = () => { SFX.play('click'); showOptionsModal(); };
          const cTop = document.getElementById('forfeitCancelTop');
          const cBtn = document.getElementById('forfeitCancelBtn');
          const okBtn = document.getElementById('forfeitConfirmBtn');
          if (cTop) cTop.onclick = cancelForfeit;
          if (cBtn) cBtn.onclick = cancelForfeit;
          if (okBtn) okBtn.onclick = () => {
            if (typeof clearActivePassDevice === 'function') clearActivePassDevice(false);
            closeModal();
            if (!G || G.winner) return;
            clearAITimer();
            G.winner = { pid: winnerPid, reason: `${forfeiterName} forfeited the match.`, winType: 'forfeit' };
            playOutcomeAudio(G.winner);
            addLog(`FORFEIT! ${forfeiterName} forfeited. ${G.players[winnerPid].name} wins!`, 'text-rose-300 font-bold');
            showWinModal();
          };
        };
      }
    }

    window.tdSaveAndQuit = function tdSaveAndQuit() {
      try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('stone'); } catch (e) {}
      try { if (typeof SFX !== 'undefined' && SFX.savePrefs) SFX.savePrefs(); } catch (e) {}
      let savedMatch = false;
      let slotLabel = 'Player Profile';
      try {
        const smEl = document.getElementById('startMenuOverlay');
        const onStartMenu = !!(smEl && !smEl.classList.contains('hidden'));
        const canSaveMatch = !onStartMenu && typeof G !== 'undefined' && G && !G.winner && !G.isTutorial && !G.aiVsAI && !G.rankedSpectate;
        if (canSaveMatch && typeof SaveManager !== 'undefined' && typeof SaveManager.saveToSlot === 'function') {
          const res = SaveManager.saveToSlot(SaveManager.getActiveSlot(), null, null, G);
          if (res && res.ok) {
            savedMatch = true;
            slotLabel = res.slotName || slotLabel;
          }
        }
        if (!savedMatch && typeof SaveManager !== 'undefined' && typeof SaveManager.flushProfile === 'function') {
          const pRes = SaveManager.flushProfile();
          if (pRes && pRes.slotName) slotLabel = pRes.slotName;
        }
      } catch (e) {}
      try { if (typeof closeModal === 'function') closeModal(); } catch (e) {}
      try { if (typeof clearAITimer === 'function') clearAITimer(); } catch (e) {}
      try { if (typeof clearMatchFX === 'function') clearMatchFX(); } catch (e) {}
      try { if (typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(false); } catch (e) {}
      try {
        const sm = document.getElementById('startMenuOverlay');
        if (sm) sm.classList.add('hidden');
      } catch (e) {}
      try { if (typeof UIState !== 'undefined') UIState.menuPaused = true; } catch (e) {}
      try { if (typeof BGM !== 'undefined' && BGM.setMode) BGM.setMode('menu'); } catch (e) {}
      const qStatus = document.getElementById('quitSaveStatus');
      if (qStatus) {
        qStatus.textContent = savedMatch
          ? `Match & progress saved to ${slotLabel}.`
          : `All progress and settings saved to ${slotLabel}.`;
        qStatus.classList.remove('hidden');
      }
      const qOverlay = document.getElementById('quitOverlay');
      if (qOverlay) qOverlay.classList.remove('hidden');
    };
    window.tdConfirmSaveAndQuit = function tdConfirmSaveAndQuit(fromInGameOptions) {
      try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
      const smEl = document.getElementById('startMenuOverlay');
      const onStartMenu = !!(smEl && !smEl.classList.contains('hidden'));
      const canSaveMatch = !onStartMenu && typeof G !== 'undefined' && G && !G.winner && !G.isTutorial && !G.aiVsAI && !G.rankedSpectate;
      const bodyCopy = canSaveMatch
        ? 'Your active match and profile progress will be saved so you can resume anytime from the Main Menu.'
        : 'All your profile progress, unlocks, and settings will be saved before ending this session.';
      if (typeof showModal === 'function') {
        showModal(`
          <div class="space-y-4 text-center">
            <div class="aaa-brand-mark mx-auto" style="width:42px;height:42px;font-size:1rem;">TD</div>
            <div class="space-y-1">
              <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-300/85">Confirm Exit</div>
              <h3 class="text-xl font-extrabold text-white">Save &amp; Quit?</h3>
            </div>
            <p class="text-sm text-slate-200 leading-relaxed">Are you sure you want to save and quit?</p>
            <p class="text-xs text-slate-400 leading-relaxed">${bodyCopy}</p>
            <div class="grid grid-cols-2 gap-3 pt-2">
              <button id="cancelSaveQuitBtn" type="button" data-action="cancel" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs sm:text-sm font-bold text-slate-200 transition">Cancel</button>
              <button id="confirmSaveQuitBtn" type="button" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-xs sm:text-sm font-extrabold text-white shadow-lg transition">Yes, Save &amp; Quit</button>
            </div>
          </div>
        `, { forceOverride: true });
        const cancelBtn = document.getElementById('cancelSaveQuitBtn');
        const confirmBtn = document.getElementById('confirmSaveQuitBtn');
        if (cancelBtn) {
          cancelBtn.onclick = () => {
            try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
            if (fromInGameOptions && typeof showOptionsModal === 'function') {
              showOptionsModal();
            } else if (typeof closeModal === 'function') {
              closeModal();
            }
          };
        }
        if (confirmBtn) {
          confirmBtn.onclick = () => {
            if (typeof window.tdSaveAndQuit === 'function') window.tdSaveAndQuit();
          };
        }
      } else if (typeof window.tdSaveAndQuit === 'function') {
        window.tdSaveAndQuit();
      }
    };

    if (!window.__tdSaveQuitDelegated) {
      window.__tdSaveQuitDelegated = true;
      document.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-save-quit]') : null;
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        const fromInGameOptions = btn.id === 'optSaveQuitBtn';
        if (typeof window.tdConfirmSaveAndQuit === 'function') {
          window.tdConfirmSaveAndQuit(fromInGameOptions);
        }
      });
    }

    function showRulesModal() {
      showModal(`
        <div class="aaa-modal-header shrink-0">
          <div>
            <div class="aaa-duel-badge cyan mb-1">Tactical Operations Codex</div>
            <h3 class="text-2xl sm:text-4xl font-black text-white tracking-tight">TelepaDUELS Field Manual</h3>
            <p class="text-sm sm:text-base text-slate-400 mt-0.5">Complete tactical reference for summoning, combat, and victory</p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button id="rulesCloseTop" type="button" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white text-2xl font-bold leading-none cursor-pointer">&times;</button>
          </div>
        </div>
        <div class="aaa-rules-tabbar grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 p-1.5 rounded-2xl">
          <button class="rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40" data-rtab="core">Basics &amp; Energy</button>
          <button class="rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold text-slate-400 hover:text-white" data-rtab="summon">Summoning</button>
          <button class="rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold text-slate-400 hover:text-white" data-rtab="combat">Combat</button>
          <button class="rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold text-slate-400 hover:text-white" data-rtab="blueprints">Blueprints</button>
        </div>
        <div class="flex-1 overflow-y-auto scrollbar-thin pr-2">
          <div id="rulesBodyCore" class="max-w-5xl mx-auto text-base sm:text-xl text-slate-200 space-y-4 leading-relaxed py-2">
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-900/85 border border-cyan-400/35 space-y-2 text-sm sm:text-base">
              <div class="text-base sm:text-lg font-extrabold text-cyan-300">Arena Briefing &amp; Quick Lessons</div>
              <p class="text-slate-300">Command a <b>Hero</b> piloting modular combat platforms across a tactical grid. Manage <b>Energy Points (EP)</b> to summon units, fight for positioning, and bend psychic <b>Telepastones</b> to your will. Every duel earns <b>Stars</b> to unlock stronger Blueprints and forge custom 99&#9733; decks.</p>
              <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" data-rules-tut="1" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-xs font-bold">Replay Act 1 (Basics)</button>
                <button type="button" data-rules-tut="2" class="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-bold">Replay Act 2 (0 EP &amp; Squares)</button>
                <button type="button" data-rules-tut="3" class="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-xs font-bold">Replay Act 3 (Rectangles)</button>
                <button type="button" data-rules-tut="4" class="px-3 py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/50 text-fuchsia-200 text-xs font-bold">Replay Act 4 (Red Stones)</button>
              </div>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-400/40">
              <div class="text-lg sm:text-2xl font-extrabold text-amber-300 mb-1">Two Ways to Win</div>
              <p>Knock out the enemy Hero (drop their health to zero), <b>or</b> collect <b>8 Red stones</b> in your Orbit.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-cyan-500/10 border border-cyan-400/40 space-y-2 text-sm sm:text-base">
              <div class="text-lg sm:text-xl font-extrabold text-cyan-300">36-Blueprint Overhaul &amp; Advanced Rules</div>
              <p><b>Campaign Difficulties &amp; Unlocks:</b> Clear <b>Normal</b> Rank 1–8 Gatekeepers to unlock the <b>Aether Vanguard</b> set (8 cards) &amp; <b>Hard</b> Campaign (1.5× ★). Clear <b>Hard</b> Rank 1–8 to unlock the <b>Psionic Conduit</b> set (8 cards) &amp; <b>Extreme</b> Campaign (2.25× ★). Clear <b>Extreme</b> Rank 1–8 to unlock the <b>Event Horizon</b> set (8 cards) &amp; the Extreme Conqueror badge. All 24 new cards are also available in the <b>Star Vault</b> and unlock their atomic abilities in the <b>Design Lab</b>.</p>
              <p><b>Effective Armor Aura Cap &amp; Sunder:</b> Armor auras like <i>Aegis Bastion</i> grant +1 effective Armor without mutating base stats and cap at <b>2 total Armor</b>. <i>Sunder Plating</i> strips 1 effective Armor (or −1d4 DEF, min 1, if target has 0 Armor) for the rest of the round.</p>
              <p><b>Displacement &amp; Gravitic Anchor:</b> Pulls (<i>Tractor Surge</i>, <i>Event Horizon</i>) and pushes (<i>Polarity Eject</i>) move platforms 1 tile along the shortest legal axis (moving a mounted Hero along with them). <i>Gravitic Anchor</i> makes its bearer and adjacent allies immune to enemy displacement. Ejected Blue Stones from <i>Polarity Eject</i> return to the opponent's <b>Energy Bank</b> (preserving the 18-token closed loop); ejected Grey Stones return to their Stone Bank.</p>
              <p><b>Reactions, Reaction Locks, 0-Action &amp; Bonus Action Cap:</b> <i>Cataclysm Core</i> deals 2 true damage in a 2×2 zone and sets a <b>Reaction Lock</b> for the turn (disabling Defend, Reactive Plating, Aegis Overdrive, and <i>Refraction Catch</i>). <b>0-Action</b> abilities (<i>Conduit Boost</i>, <i>Event Horizon</i>) do not spend a platform action. Every platform is strictly capped at <b>1 bonus action per round</b> (shared between <i>Hangar Launch</i> and <i>Conduit Boost</i>). <i>Hangar Launch</i> requires an adjacent Circle or Square with at least one legal Move or Attack, which must immediately execute a <b>0 EP</b> Move or Attack to end the turn.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-cyan-300 mb-1">Energy (EP)</div>
              <p>Every action uses energy. Your energy refills each round (up to a hard cap of <b>18 EP</b>)—and the more stones you hold in your Orbit, the more energy you get. Take turns making moves until you are ready to rest for the round.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-sky-300 mb-1">Resting (Ends Your Round)</div>
              <p><b>Orbital Meditation</b> boosts your steady energy and pulls a Blue and Grey stone into your Orbit. <b>Power Meditation</b> refills your energy regeneration when it starts running low. Picking either one finishes your round.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-white mb-2">Your Orbit Stones (Up to 8)</div>
              <ul class="space-y-2 list-disc list-inside">
                <li><b class="text-sky-300">Blue stones</b> give you extra energy every round, or spend one for a quick energy boost.</li>
                <li><b class="text-slate-300">Grey stones</b> can be placed on the board to help you summon units.</li>
                <li><b class="text-rose-300">Red stones</b> give bigger energy boosts, count toward winning, and can be thrown at the enemy.</li>
              </ul>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div class="text-lg sm:text-xl font-extrabold text-rose-300 mb-1">New Red Stones (Round 3+)</div>
                <p>No Red stones spawn in Rounds 1–2. From Round 3 onward, during the Opening Phase, if Center Nexus (3,2) is empty and fewer than <b>18 Red stones</b> are in play (board + both Orbits), roll <b>1d4</b>: on 3–4, a new Red stone spawns at (3,2). Shattered stones return to the supply.</p>
              </div>
              <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div class="text-lg sm:text-xl font-extrabold text-purple-300 mb-1">Home Row Protection</div>
                <p>Keep your Hero or a unit on your back row to earn bonus energy and keep nearby Red stones safe from being stolen.</p>
              </div>
            </div>
          </div>
          <div id="rulesBodySummon" class="hidden max-w-5xl mx-auto text-base sm:text-xl text-slate-200 space-y-4 leading-relaxed py-2">
            <div class="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-400/40">
              <div class="text-lg sm:text-2xl font-extrabold text-emerald-300 mb-1">How to Summon a Unit</div>
              <p><b>1.</b> Draw a Blueprint card. <b>2.</b> Equip it into an open matching Dock Bay. <b>3.</b> Make sure stones sit on the corners around your target spot (any stone counts—yours, your opponent's, or Red stones). <b>4.</b> Summon it onto the board! (You cannot place Grey stones in the center or summon onto the enemy's back row.)</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-white mb-2">Three Unit Sizes</div>
              <ul class="space-y-2 list-disc list-inside">
                <li><b class="text-cyan-300">Circle units</b> are small, easy to call early, and need 1 nearby stone.</li>
                <li><b class="text-amber-300">Square units</b> are tougher medium units that need 2 nearby stones.</li>
                <li><b class="text-fuchsia-300">Rectangle units</b> are big two-space units that need 3 nearby stones and can turn sideways.</li>
              </ul>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div class="text-lg sm:text-xl font-extrabold text-cyan-300 mb-1">Pilot Level &amp; Hand Size</div>
                <p>Collecting more stones in your Orbit raises your Pilot Level. Higher levels let you hold more cards in your hand and unlock bigger unit sizes.</p>
              </div>
              <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div class="text-lg sm:text-xl font-extrabold text-amber-300 mb-1">Piloting Your Hero</div>
                <p>Move your Hero onto a friendly unit to pilot it. Piloted units can act over and over as long as you have energy, and they take hits for your Hero first. If destroyed, your Hero takes a small hit when ejected.</p>
              </div>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-purple-300 mb-1">Reading Unit Stats</div>
              <p><b>Stars (★)</b> show cost. <b>HP</b> is health. <b>MOV</b> is how far it moves. <b>RNG</b> is attack reach. <b>ATK</b> and <b>DEF</b> are how many dice it rolls when attacking or blocking.</p>
            </div>
          </div>
          <div id="rulesBodyCombat" class="hidden max-w-5xl mx-auto text-base sm:text-xl text-slate-200 space-y-4 leading-relaxed py-2">
            <div class="p-4 sm:p-5 rounded-2xl bg-rose-500/10 border border-rose-400/40">
              <div class="text-lg sm:text-2xl font-extrabold text-rose-300 mb-1">Attacking &amp; Blocking</div>
              <p>Get within range of an enemy and roll your attack dice to land hits (high rolls score hits). The defender can spend a little energy to roll defense dice and block some of those hits. Bigger units get more actions each round, and a unit piloted by your Hero can keep acting while you have energy.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-amber-300 mb-1">Throwing Red Stones (Telepathrow)</div>
              <p>Hurl a Red stone from your Orbit—or from an unprotected spot on the board—at your enemy. Put more energy into the throw to make it hit harder. Longer throws lose a bit of power along the way.</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-cyan-300 mb-1">Catching a Throw (Telepacatch)</div>
              <p>When a Red stone flies at you, spend energy to try catching it and soften the blow. If you stop all the damage, you keep the stone in your own Orbit!</p>
            </div>
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div class="text-lg sm:text-2xl font-extrabold text-purple-300 mb-1">Tug-of-War Duels</div>
              <p>When both players fight over the same Red stone, each secretly chooses to <b>Push</b>, <b>Pull</b>, or <b>Do Nothing</b>. Whoever puts up the stronger effort pushes the stone toward the other player's side.</p>
            </div>
          </div>
          <div id="rulesBodyBlueprints" class="hidden max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 py-2">
            ${BLUEPRINTS.map(bp => `
              <div class="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-lg sm:text-xl font-extrabold text-white">${bp.name} <span class="text-amber-300">${bp.stars}★</span></span>
                  <span class="text-xs sm:text-sm px-2.5 py-1 rounded-lg bg-slate-800 text-cyan-300 uppercase font-bold">${bp.shape === 'rect' ? 'Rect 1×2' : bp.shape} &bull; Lv ${SHAPE_PILOT_REQ[bp.shape]}+</span>
                </div>
                <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm sm:text-base mono text-slate-200">
                  <span>HP <b class="text-emerald-300">${bp.hp}</b></span>
                  <span>MOV <b class="text-cyan-300">${bp.move}</b></span>
                  <span>RNG <b class="text-purple-300">${bp.range}</b></span>
                  <span>ATK <b class="text-rose-300">${bp.atk}d4${bp.atkBonus ? '+' + bp.atkBonus : ''}</b></span>
                  <span>DEF <b class="text-amber-300">${bp.def}d4</b></span>
                </div>
                <p class="text-sm sm:text-base text-slate-300 leading-relaxed">${bp.ability}</p>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="flex justify-end shrink-0 pt-3 border-t border-slate-800">
          <button id="rulesCloseBtn" type="button" data-action="cancel" class="px-8 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-lg font-extrabold shadow-lg">Got It</button>
        </div>
      `, { fullscreen: true });
      document.querySelectorAll('.rules-tab').forEach(btn => {
        btn.onclick = () => {
          const tab = btn.dataset.rtab;
          document.querySelectorAll('.rules-tab').forEach(b => {
            b.className = b === btn
              ? 'rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
              : 'rules-tab py-2.5 sm:py-3 px-2 rounded-xl text-base sm:text-lg font-bold text-slate-400 hover:text-white';
          });
          document.getElementById('rulesBodyCore').classList.toggle('hidden', tab !== 'core');
          document.getElementById('rulesBodySummon').classList.toggle('hidden', tab !== 'summon');
          document.getElementById('rulesBodyCombat').classList.toggle('hidden', tab !== 'combat');
          document.getElementById('rulesBodyBlueprints').classList.toggle('hidden', tab !== 'blueprints');
        };
      });
      const _rcTop = document.getElementById('rulesCloseTop');
      const _rcBtn = document.getElementById('rulesCloseBtn');
      if (_rcTop) _rcTop.onclick = closeModal;
      if (_rcBtn) _rcBtn.onclick = closeModal;
    }



    function initApp() {
      const unlockIOSAudio = () => {
        try { SFX.init(); if (SFX.ctx && SFX.ctx.state === 'suspended') SFX.ctx.resume().catch(() => {}); } catch (e) {}
      };
      ['touchstart', 'touchend', 'mousedown', 'click'].forEach(ev => {
        document.addEventListener(ev, unlockIOSAudio, { once: true, capture: true, passive: true });
      });
      // All HUD panels remain visible in fixed bottom HUD

      const modeNames = { easy: 'Easy AI', medium: 'Medium AI', hard: 'Hard AI', extreme: 'Extreme AI', master: 'Master AI', grandmaster: 'Grandmaster AI', masochist: 'Masochist AI', final_boss: 'Final Boss', pvp: '2P Local', aivsai: 'AI vs. AI' };
      const practiceAiCards = document.querySelectorAll('.practice-ai-card');
      const detectInitialUiMode = () => {
        const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        const narrow = window.innerWidth < 1024;
        const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '');
        return (mobileUA || (coarse && narrow) || window.innerWidth < 768) ? 'mobile' : 'desktop';
      };
      let uiMode = detectInitialUiMode();

      const passBtnDeskParent = (() => {
        const pb = document.getElementById('passTurnBtn');
        return pb ? pb.parentElement : null;
      })();

      const setMobileTab = (tab) => {
        const normalizedTab = tab === 'dock' ? 'p1' : (tab === 'stats' ? 'p1-vitals' : tab);
        const gridEl = document.getElementById('desktopMainGrid');
        if (gridEl) gridEl.dataset.mobileTab = normalizedTab;
        document.querySelectorAll('.mob-tab-btn').forEach(btn => {
          const t = btn.dataset.mobTab;
          const active = t === normalizedTab;
          btn.classList.toggle('bg-cyan-500/25', active && (t === 'board' || t === 'p1'));
          btn.classList.toggle('border-cyan-400/70', active && (t === 'board' || t === 'p1'));
          btn.classList.toggle('bg-amber-500/25', false);
          btn.classList.toggle('border-amber-400', false);
          btn.classList.toggle('bg-purple-500/25', active && t === 'p2');
          btn.classList.toggle('border-purple-400', active && t === 'p2');
          btn.classList.toggle('bg-slate-900', !active);
        });
        const isSpMob = document.body && document.body.dataset && document.body.dataset.singlePlayer === '1';
        const p1Btn = document.getElementById('mobTabP1');
        if (p1Btn && p1Btn.firstElementChild) {
          const showingReturn = normalizedTab === 'p1' || (isSpMob && normalizedTab === 'p2');
          p1Btn.firstElementChild.textContent = showingReturn ? '↩ Back to Arena' : 'Hand & Dock';
          if (isSpMob && normalizedTab === 'p2') {
            p1Btn.classList.add('bg-cyan-500/25', 'border-cyan-400/70');
            p1Btn.classList.remove('bg-slate-900');
          }
        }
        const p2Btn = document.getElementById('mobTabP2');
        if (p2Btn && p2Btn.firstElementChild) {
          p2Btn.firstElementChild.textContent = normalizedTab === 'p2' ? '↩ Back to Arena' : 'P2 Hand & Dock';
        }
        if (typeof renderMobileArenaHud === 'function') renderMobileArenaHud();
      };
      window.setMobileTab = setMobileTab;
      window.closeMobileSmartSheet = () => {
        if (uiMode === 'mobile') setMobileTab('board');
      };
      window.setTutorialMobileTab = (tab) => {
        if ((uiMode === 'mobile' || document.body.classList.contains('mobile-mode')) && tab) setMobileTab(tab);
      };
      document.querySelectorAll('.mob-tab-btn').forEach(btn => {
        btn.onclick = () => {
          SFX.play('click');
          const target = btn.dataset.mobTab;
          const gridEl = document.getElementById('desktopMainGrid');
          const curTab = (gridEl && gridEl.dataset.mobileTab) || 'board';
          const isSpMob = document.body && document.body.dataset && document.body.dataset.singlePlayer === '1';
          if (target === 'p1' && isSpMob && curTab === 'p2') {
            setMobileTab('board');
          } else if (target === 'p1' || target === 'p2') {
            setMobileTab(curTab === target ? 'board' : target);
          } else {
            setMobileTab(target);
          }
        };
      });

      const resolveSpectatorPick = (val) => {
        if (typeof val === 'string' && val.startsWith('p:')) {
          const pers = getPersonalityById(val.slice(2));
          if (pers) return { tier: pers.tier, personality: pers, label: pers.name };
        }
        return { tier: val || 'easy', personality: null, label: AI_DISPLAY_NAMES[val] || val || 'AI' };
      };
      const syncStartSelectionUI = () => {
        if (typeof window.__applyVsCompProgressionUI === 'function') window.__applyVsCompProgressionUI();
        const practiceLvl = (selectedMenuMode && selectedMenuMode !== 'pvp' && selectedMenuMode !== 'aivsai') ? selectedMenuMode : 'easy';
        const lbl = document.getElementById('startSelectedLabel');
        if (lbl) lbl.innerHTML = `Selected: <b class="text-cyan-300">${modeNames[practiceLvl] || 'Easy AI'}</b>`;
        const specLbl = document.getElementById('spectatorSelectedLabel');
        const p1Sel = document.getElementById('aiVsAiP1');
        const p2Sel = document.getElementById('aiVsAiP2');
        if (specLbl && p1Sel && p2Sel && typeof resolveSpectatorPick === 'function') {
          const p1 = resolveSpectatorPick(p1Sel.value);
          const p2 = resolveSpectatorPick(p2Sel.value);
          const d1 = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(p1.personality) : null;
          const d2 = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(p2.personality) : null;
          const p1Tag = d1 ? ` <span class="text-[10px] text-slate-400 mono">(${d1.cards} • ${d1.archLabel})</span> <button type="button" data-deck-pid="${p1.personality ? p1.personality.id : ''}" data-deck-fallback="${String(p1.label || 'AI').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}" class="text-[10px] underline text-cyan-300 hover:text-cyan-200">Deck</button>` : '';
          const p2Tag = d2 ? ` <span class="text-[10px] text-slate-400 mono">(${d2.cards} • ${d2.archLabel})</span> <button type="button" data-deck-pid="${p2.personality ? p2.personality.id : ''}" data-deck-fallback="${String(p2.label || 'AI').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}" class="text-[10px] underline text-cyan-300 hover:text-cyan-200">Deck</button>` : '';
          specLbl.innerHTML = `Matchup: <b class="text-sky-300">${p1.label}</b>${p1Tag} <span class="text-slate-500">vs</span> <b class="text-sky-300">${p2.label}</b>${p2Tag}`;
        }
        practiceAiCards.forEach(c => {
          const act = c.dataset.aiLevel === practiceLvl;
          c.classList.toggle('border-cyan-400', act);
          c.classList.toggle('bg-cyan-500/15', act);
          c.classList.toggle('ring-1', act);
          c.classList.toggle('ring-cyan-400/50', act);
          c.classList.toggle('border-slate-700', !act && c.id !== 'secretBossCard');
          c.classList.toggle('bg-slate-800/70', !act && c.dataset.aiLevel !== 'masochist' && c.dataset.aiLevel !== 'grandmaster' && c.id !== 'secretBossCard');
        });
      };

      const applyUiMode = (mode) => {
        uiMode = mode === 'mobile' ? 'mobile' : 'desktop';
        const isMob = uiMode === 'mobile';
        document.body.classList.toggle('mobile-mode', isMob);
        const deskBtn = document.getElementById('uiModeDeskBtn');
        const mobBtn = document.getElementById('uiModeMobBtn');
        if (deskBtn && mobBtn) {
          deskBtn.className = !isMob
            ? 'px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 transition'
            : 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-200 border border-transparent transition';
          mobBtn.className = isMob
            ? 'px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 transition'
            : 'px-2.5 py-1 rounded-lg text-xs font-bold text-slate-400 hover:text-slate-200 border border-transparent transition';
        }
        const edBadge = document.getElementById('startEditionBadge');
        if (edBadge) edBadge.textContent = isMob ? 'Mobile' : 'Desktop';
        const passBtn = document.getElementById('passTurnBtn');
        const mobHudBar = document.getElementById('mobileHudBar');
        if (passBtn && mobHudBar && passBtnDeskParent) {
          if (isMob && passBtn.parentElement !== mobHudBar) {
            mobHudBar.appendChild(passBtn);
          } else if (!isMob && passBtn.parentElement !== passBtnDeskParent) {
            passBtnDeskParent.appendChild(passBtn);
          }
        }
        setMobileTab('board');
        syncStartSelectionUI();
        if (typeof renderMobileArenaHud === 'function') renderMobileArenaHud();
        const su = document.getElementById('startOptUiModeState');
        if (su) su.textContent = isMob ? 'Mobile' : 'Desktop';
        const ou = document.getElementById('optUiModeState');
        if (ou) ou.textContent = isMob ? 'Mobile' : 'Desktop';
      };
      window.__applyUiMode = applyUiMode;
      applyUiMode(uiMode);
      const _syncFsLabels = () => {
        const label = getFullscreenLabel();
        const s1 = document.getElementById('startOptFullscreenState');
        if (s1) s1.textContent = label;
        const s2 = document.getElementById('optFullscreenState');
        if (s2) s2.textContent = label;
      };
      if (typeof document !== 'undefined') {
        ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'].forEach(evt => {
          document.addEventListener(evt, _syncFsLabels);
        });
        // On mobile devices, automatically enter true immersive fullscreen (hiding top/bottom bars)
        // on the first user gesture after launch, unless the user explicitly exited via Options.
        const _isMobileLaunch = () => (
          !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) &&
          (document.body.classList.contains('mobile-mode') || window.innerWidth <= 1023)
        );
        let _autoFsInFlight = false;
        let _autoFsFailedOnce = false;
        const _tryAutoMobileFullscreen = (ev) => {
          if (_autoFsInFlight || _autoFsFailedOnce || _userDisabledFullscreen) return;
          if (!ev || !ev.isTrusted) return;
          if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.isActive) return;
          if (!_isMobileLaunch() || !canUseFullscreenApi() || isNativeFullscreen()) return;
          // Don't hijack an explicit click on the Options Fullscreen toggle itself
          const target = ev && ev.target;
          if (target && target.closest && target.closest('#optFullscreenBtn, #startOptFullscreenBtn')) return;
          _autoFsInFlight = true;
          enterAppFullscreen({ silent: true }).then((ok) => {
            if (!ok) _autoFsFailedOnce = true;
            _syncFsLabels();
          }).finally(() => {
            setTimeout(() => { _autoFsInFlight = false; }, 150);
          });
        };
        // Use click (guaranteed user-activation gesture in Chrome/Edge/Samsung Internet on Android)
        window.addEventListener('click', _tryAutoMobileFullscreen, { capture: true });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            _autoFsInFlight = false;
            _syncFsLabels();
          }
        });
        _syncFsLabels();
      }

      document.getElementById('uiModeDeskBtn').onclick = () => { SFX.play('click'); applyUiMode('desktop'); };
      document.getElementById('uiModeMobBtn').onclick = () => { SFX.play('click'); applyUiMode('mobile'); };

      const VS_COMP_ORDER = ['easy', 'medium', 'hard', 'extreme', 'master', 'masochist', 'grandmaster', 'final_boss'];
      const getVsCompUnlockedIdx = () => {
        const slotId = SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        return (prog.vsComputer && Number.isInteger(prog.vsComputer.unlockedIdx)) ? Math.max(0, Math.min(VS_COMP_ORDER.length - 1, prog.vsComputer.unlockedIdx)) : 0;
      };
      const isVsCompUnlocked = (lvl) => {
        const idx = VS_COMP_ORDER.indexOf(lvl);
        return idx !== -1 && idx <= getVsCompUnlockedIdx();
      };
      let secretBossUnlocked = isVsCompUnlocked('final_boss');

      const applySecretBossVisuals = () => {
        const unlocked = isVsCompUnlocked('final_boss');
        secretBossUnlocked = unlocked;
        const card = document.getElementById('secretBossCard');
        if (card) {
          card.classList.remove('hidden');
          card.disabled = !unlocked;
          card.classList.toggle('opacity-55', !unlocked);
          card.classList.toggle('cursor-not-allowed', !unlocked);
        }
        ['aiVsAiP1', 'aiVsAiP2'].forEach(selId => {
          const sel = document.getElementById(selId);
          if (!sel) return;
          const opt = sel.querySelector('option[value="final_boss"]');
          if (opt) {
            opt.hidden = !unlocked;
            opt.disabled = !unlocked;
            if (!unlocked && sel.value === 'final_boss') sel.value = 'grandmaster';
          }
        });
        const t = document.getElementById('secretBossTitle');
        const b = document.getElementById('secretBossBadge');
        const d = document.getElementById('secretBossDesc');
        if (t && b && d) {
          if (unlocked) {
            t.textContent = 'Tier VIII • Final Boss';
            b.textContent = 'SECRET BOSS TIER';
            b.className = 'px-2 py-0.5 rounded bg-rose-600/35 border border-rose-400 text-[10px] font-extrabold uppercase tracking-wider text-rose-100';
            d.textContent = 'Grandmaster Slayer — 20-ply Transposition-Cached ISMCTS, anti-meta Tempo/Orbit/EP-denial evaluator, and deceptive mixed-equilibrium Duels.';
          } else {
            t.textContent = 'Tier VIII • ??? (Secret Final Boss)';
            b.textContent = 'LOCKED • BEAT GRANDMASTER';
            b.className = 'px-2 py-0.5 rounded bg-slate-800/90 border border-slate-600 text-[10px] font-extrabold uppercase tracking-wider text-slate-300';
            d.textContent = 'Defeat Grandmaster AI (Tier VII) to unseal the hidden 8th AI threat tier.';
          }
        }
      };

      const applyVsCompProgressionUI = () => {
        const unlockedIdx = getVsCompUnlockedIdx();
        const prog = SaveManager.getSlotProgression(SaveManager.getActiveSlot());
        const defeated = new Set((prog.vsComputer && Array.isArray(prog.vsComputer.defeated)) ? prog.vsComputer.defeated : []);
        const updateCard = (card, lvl) => {
          const idx = VS_COMP_ORDER.indexOf(lvl);
          if (idx === -1) return;
          const isUnlocked = idx <= unlockedIdx;
          const isBeaten = defeated.has(lvl);
          card.disabled = !isUnlocked;
          card.classList.toggle('opacity-45', !isUnlocked);
          card.classList.toggle('cursor-not-allowed', !isUnlocked);
          let badge = card.querySelector('.vs-prog-badge');
          if (!badge) {
            badge = document.createElement('div');
            badge.className = 'vs-prog-badge mt-1.5 text-[10px] font-extrabold uppercase tracking-wider';
            card.appendChild(badge);
          }
          if (!isUnlocked) {
            const prevName = modeNames[VS_COMP_ORDER[idx - 1]] || 'previous AI';
            badge.textContent = `LOCKED • Beat ${prevName}`;
            badge.className = 'vs-prog-badge mt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400';
          } else if (isBeaten) {
            badge.textContent = '✓ Cleared';
            badge.className = 'vs-prog-badge mt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300';
          } else {
            badge.textContent = '';
          }
        };
        practiceAiCards.forEach(c => updateCard(c, c.dataset.aiLevel));
        const pCountEl = document.getElementById('practiceProgCount');
        const pFillEl = document.getElementById('practiceProgFill');
        const pHintEl = document.getElementById('practiceProgHint');
        const totalTiers = VS_COMP_ORDER.length;
        const beatenCount = VS_COMP_ORDER.filter(l => defeated.has(l)).length;
        if (pCountEl) pCountEl.textContent = `${beatenCount}/${totalTiers} Defeated`;
        if (pFillEl) pFillEl.style.width = `${Math.round((beatenCount / totalTiers) * 100)}%`;
        if (pHintEl) {
          if (beatenCount >= totalTiers) pHintEl.textContent = 'All AI Threat Tiers Conquered!';
          else if (defeated.has('grandmaster')) pHintEl.textContent = 'Secret Final Boss Unsealed!';
          else pHintEl.textContent = `Next Unlock Target: ${modeNames[VS_COMP_ORDER[Math.min(unlockedIdx, totalTiers - 1)]] || 'Next Tier'}`;
        }
        if (selectedMenuVsAI && selectedMenuMode !== 'aivsai' && selectedMenuMode !== 'pvp' && !isVsCompUnlocked(selectedMenuMode)) {
          selectedMenuMode = 'easy';
        }
        applySecretBossVisuals();
      };
      window.__applyVsCompProgressionUI = applyVsCompProgressionUI;

      const recordVsCompWin = (lvl) => {
        const idx = VS_COMP_ORDER.indexOf(lvl);
        if (idx === -1) return null;
        const slotId = SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        if (!prog.vsComputer) prog.vsComputer = { unlockedIdx: 0, defeated: [] };
        if (!prog.vsComputer.defeated.includes(lvl)) prog.vsComputer.defeated.push(lvl);
        let unlockedNext = null;
        if (idx === prog.vsComputer.unlockedIdx && idx < VS_COMP_ORDER.length - 1) {
          prog.vsComputer.unlockedIdx = idx + 1;
          unlockedNext = VS_COMP_ORDER[idx + 1];
        }
        SaveManager.saveSlotProgression(slotId, prog);
        if (lvl === 'grandmaster') {
          secretBossUnlocked = true;
        }
        applyVsCompProgressionUI();
        return { unlockedNext, unlockedLabel: unlockedNext ? (modeNames[unlockedNext] || unlockedNext) : null };
      };
      window.__recordVsCompWin = recordVsCompWin;
      applyVsCompProgressionUI();

      practiceAiCards.forEach(card => {
        card.onclick = () => {
          const lvl = card.dataset.aiLevel;
          if (!isVsCompUnlocked(lvl)) return;
          SFX.play('click');
          selectedMenuMode = lvl;
          selectedMenuVsAI = true;
          syncStartSelectionUI();
        };
      });
      const populateSpectatorSelects = () => {
        const tierOrder = [
          { id: 'easy', label: 'Rank 1 • Easy Agents' },
          { id: 'medium', label: 'Rank 2 • Medium Agents' },
          { id: 'hard', label: 'Rank 3 • Hard Agents' },
          { id: 'extreme', label: 'Rank 4 • Extreme Agents' },
          { id: 'master', label: 'Rank 5 • Master Agents' },
          { id: 'masochist', label: 'Rank 6 • Masochist Agents' },
          { id: 'grandmaster', label: 'Rank 7 • Grandmaster Agents' },
          { id: 'final_boss', label: ELITE_32_ENABLED ? 'Rank 8 • Apex Bosses & Elites' : 'Rank 8 • Secret Apex Boss' }
        ];
        ['aiVsAiP1', 'aiVsAiP2'].forEach(selId => {
          const sel = document.getElementById(selId);
          if (!sel || sel.dataset.rosterPopulated === '1') return;
          const prevVal = sel.value;
          const baseGroup = document.createElement('optgroup');
          baseGroup.label = 'Generic AI Tiers';
          while (sel.firstChild) baseGroup.appendChild(sel.firstChild);
          sel.appendChild(baseGroup);
          const allRoster = typeof getAllAvailablePersonalities === 'function' ? getAllAvailablePersonalities() : AI_PERSONALITIES;
          tierOrder.forEach(t => {
            const members = allRoster.filter(p => p.tier === t.id);
            if (!members.length) return;
            const grp = document.createElement('optgroup');
            grp.label = t.label;
            members.forEach(pers => {
              const opt = document.createElement('option');
              opt.value = `p:${pers.id}`;
              const eliteMark = (typeof isElitePersonality === 'function' && isElitePersonality(pers.id)) ? ' ✦' : '';
              opt.textContent = `${pers.name}${pers.isGatekeeper ? ' ★' : ''}${eliteMark}`;
              grp.appendChild(opt);
            });
            sel.appendChild(grp);
          });
          if (prevVal) sel.value = prevVal;
          sel.dataset.rosterPopulated = '1';
        });
      };
      populateSpectatorSelects();
      ['aiVsAiP1', 'aiVsAiP2'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        sel.onchange = () => syncStartSelectionUI();
      });

      const startMatchBtn = document.getElementById('startMatchBtn');
      if (startMatchBtn) {
        startMatchBtn.onclick = () => {
          document.getElementById('startMenuOverlay')?.classList.add('hidden');
          document.getElementById('quitOverlay')?.classList.add('hidden');
          const picked = (selectedMenuMode && selectedMenuMode !== 'pvp' && selectedMenuMode !== 'aivsai') ? selectedMenuMode : 'easy';
          const safeLevel = isVsCompUnlocked(picked) ? picked : 'easy';
          selectedMenuMode = safeLevel;
          selectedMenuVsAI = true;
          initGame(true, safeLevel, false);
        };
      }

      const startSpectatorMatchBtn = document.getElementById('startSpectatorMatchBtn');
      if (startSpectatorMatchBtn) {
        startSpectatorMatchBtn.onclick = () => {
          document.getElementById('startMenuOverlay')?.classList.add('hidden');
          document.getElementById('quitOverlay')?.classList.add('hidden');
          const p1 = resolveSpectatorPick(document.getElementById('aiVsAiP1').value);
          const p2 = resolveSpectatorPick(document.getElementById('aiVsAiP2').value);
          const personalities = (p1.personality || p2.personality) ? { 1: p1.personality || null, 2: p2.personality || null } : null;
          initGame(true, p2.tier, true, p1.tier, p2.tier, personalities);
        };
      }

      const specPauseBtn = document.getElementById('specPauseBtn');
      const specStepBtn = document.getElementById('specStepBtn');
      const specSpeedSelect = document.getElementById('specSpeedSelect');
      if (specPauseBtn) {
        specPauseBtn.onclick = () => {
          if (!G || !G.aiVsAI) return;
          G.spectatorPaused = !G.spectatorPaused;
          if (G.spectatorPaused) clearAITimer();
          else {
            const ov = document.getElementById('duelRevealOverlay');
            if (ov && !ov.classList.contains('hidden')) {
              MatchTimer.after(320, () => {
                if (G && !G.spectatorPaused && !ov.classList.contains('hidden')) ov.click();
              }, { tag: 'fx' });
            } else {
              maybeTriggerAI();
            }
          }
          render();
        };
      }
      if (specStepBtn) {
        specStepBtn.onclick = () => {
          if (!G || !G.aiVsAI || !G.spectatorPaused || G.winner) return;
          maybeTriggerAI(true);
        };
      }
      if (specSpeedSelect) {
        specSpeedSelect.onchange = () => {
          if (!G) return;
          G.aiSpeedMs = Number(specSpeedSelect.value) || 1500;
          if (G.aiVsAI && !G.spectatorPaused) maybeTriggerAI();
        };
      }
      const fmtSaveTime = (iso) => iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Empty';
      const syncStartOptionsView = () => {
        const ss = document.getElementById('startOptSoundState');
        if (ss) { ss.textContent = SFX.enabled ? 'ON' : 'OFF'; ss.className = SFX.enabled ? 'text-emerald-300' : 'text-rose-300'; }
        const ms = document.getElementById('startOptMusicState');
        if (ms) { ms.textContent = BGM.enabled ? 'ON' : 'OFF'; ms.className = BGM.enabled ? 'text-emerald-300' : 'text-rose-300'; }
        const fs = document.getElementById('startOptFullscreenState');
        if (fs) fs.textContent = getFullscreenLabel();
        const sum = document.getElementById('startOptUiModeState');
        if (sum) sum.textContent = document.body.classList.contains('mobile-mode') ? 'Mobile' : 'Desktop';
        const sdh = document.getElementById('startOptDuelHintState');
        if (sdh) {
          const pref = getDuelCoachHintPref();
          sdh.textContent = getDuelCoachHintLabel(pref);
          sdh.className = pref === 'off' ? 'text-slate-400' : 'text-emerald-300';
        }
        const srh = document.getElementById('startOptRookieHudState');
        if (srh) {
          const on = isRookieHudEnabled();
          srh.textContent = on ? 'ON' : 'OFF';
          srh.className = on ? 'text-emerald-300' : 'text-slate-400';
        }
        const smv = document.getElementById('startOptMasterVol');
        const smvv = document.getElementById('startOptMasterVolVal');
        if (smv) smv.value = Math.round(SFX.masterVol * 100);
        if (smvv) smvv.textContent = `${Math.round(SFX.masterVol * 100)}%`;
        const sbv = document.getElementById('startOptBgmVol');
        const sbvv = document.getElementById('startOptBgmVolVal');
        if (sbv) sbv.value = Math.round(BGM.volume * 100);
        if (sbvv) sbvv.textContent = `${Math.round(BGM.volume * 100)}%`;
        const ssv = document.getElementById('startOptSfxVol');
        const ssvv = document.getElementById('startOptSfxVolVal');
        if (ssv) ssv.value = Math.round(SFX.sfxVol * 100);
        if (ssvv) ssvv.textContent = `${Math.round(SFX.sfxVol * 100)}%`;
      };
      const syncRootMenuStatus = () => {
        const activeId = SaveManager.getActiveSlot();
        const profName = SaveManager.getProfileName();
        const pill = document.getElementById('startActiveSlotPill');
        if (pill) pill.textContent = profName ? `Player: ${profName}` : 'Player';
        const latest = SaveManager.getLatestSave(true);
        const hasUnfinished = !!(latest && latest.entry && latest.entry.gameState && !latest.entry.gameState.winner);
        const prog = SaveManager.getSlotProgression(activeId);
        const activeBracket = (prog && prog.tournaments && prog.tournaments.activeBracket && prog.tournaments.activeBracket.status === 'active')
          ? prog.tournaments.activeBracket
          : null;
        const campTierIdx = (prog && prog.campaign && Number.isInteger(prog.campaign.unlockedTierIdx))
          ? prog.campaign.unlockedTierIdx
          : 0;
        const contBtn = document.getElementById('menuContinueBtn');
        const contTitle = document.getElementById('menuContinueTitle');
        const contSub = document.getElementById('menuContinueSubtitle');
        if (hasUnfinished) {
          if (contTitle) contTitle.textContent = 'Resume Match';
          if (contSub) contSub.textContent = `${latest.entry.summary.modeLabel} • R${latest.entry.summary.round} (${latest.entry.summary.p1Hp} vs ${latest.entry.summary.p2Hp} HP)`;
        } else if (activeBracket) {
          if (contTitle) contTitle.textContent = 'Continue Tournament';
          if (contSub) contSub.textContent = `${activeBracket.tierName || 'Tournament'} • Round ${(activeBracket.roundIdx || 0) + 1}`;
        } else {
          if (contTitle) contTitle.textContent = 'Continue Campaign';
          if (contSub) contSub.textContent = `Rank ${campTierIdx + 1} • Campaign Ladder`;
        }
        if (contBtn) {
          contBtn.classList.remove('opacity-60');
        }
        if (typeof syncProgressiveMainMenu === 'function') {
          syncProgressiveMainMenu();
        }
      };

      const PROGRESSIVE_SHOW_ALL_KEY = 'telepaduells_show_all_modes_v1';
      const GUIDED_MATCH_DONE_KEY = 'telepaduells_guided_match_done_v1';
      let advancedDrawerExpanded = false;

      const safeReadFlag = (key) => {
        try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
      };
      const safeWriteFlag = (key, val) => {
        try {
          if (val) {
            if (typeof window.tdSafeStorageSet === 'function') window.tdSafeStorageSet(key, '1');
            else localStorage.setItem(key, '1');
          } else {
            localStorage.removeItem(key);
          }
        } catch (e) {}
      };

      const getOnboardingStage = () => {
        if (safeReadFlag(PROGRESSIVE_SHOW_ALL_KEY)) return 3;
        const prog = (typeof SaveManager !== 'undefined' && SaveManager.getSlotProgression)
          ? SaveManager.getSlotProgression(SaveManager.getActiveSlot())
          : null;
        const camp = prog && prog.campaign ? prog.campaign : null;
        const clearedRank1 = !!(camp && ((Array.isArray(camp.completedTiers) && camp.completedTiers.includes('easy')) || (Number(camp.unlockedTierIdx) || 0) >= 1));
        const allTutsDone = !!(prog && Array.isArray(prog.tutorialsCompleted) && prog.tutorialsCompleted.length >= 4);
        if (clearedRank1 || allTutsDone) return 3;
        if (safeReadFlag(GUIDED_MATCH_DONE_KEY)) return 2;
        if (typeof hasCompletedMicroDuel === 'function' && hasCompletedMicroDuel()) return 1;
        return 0;
      };
      window.getOnboardingStage = getOnboardingStage;

      const isFreshProfileMenu = () => getOnboardingStage() < 3;

      const renderProgressiveStarterSection = (stage) => {
        const starterSec = document.getElementById('startFreshStarterSection');
        if (!starterSec) return;
        const stepCls = (n) => stage > n ? 'is-done' : (stage === n ? 'is-active' : 'is-locked');
        const roadmapHtml = `
          <div class="td-prog-stepper" aria-label="Arena Unlock Progress">
            <span class="td-prog-step ${stepCls(0)}">${stage > 0 ? '&#10003;' : '1'} Micro-Duel</span>
            <span class="td-prog-sep">&rsaquo;</span>
            <span class="td-prog-step ${stepCls(1)}">${stage > 1 ? '&#10003;' : '2'} Rookie Match</span>
            <span class="td-prog-sep">&rsaquo;</span>
            <span class="td-prog-step ${stepCls(2)}">${stage > 2 ? '&#10003;' : '3'} Rank 1</span>
            <span class="td-prog-sep">&rsaquo;</span>
            <span class="td-prog-step is-locked">Full Arena</span>
          </div>`;

        let cardsHtml = '';
        let subtitle = '';
        if (stage <= 1) {
          subtitle = stage === 0
            ? 'Finish the 60-second Micro-Duel to unlock your first real match.'
            : 'Defeat Pip Vance in your 10-HP Rookie Match to unlock Campaign, Practice & Academy.';
          cardsHtml = `
            <div class="td-starter-grid">
              ${stage === 0 ? `
                <button id="progStageMicroBtn" type="button" class="aaa-card aaa-card-cyan td-starter-card td-railroad-primary">
                  <div class="td-starter-card-top">
                    <span class="td-starter-badge is-cyan">Next Mission &bull; 60s</span>
                  </div>
                  <div class="min-w-0">
                    <div class="font-extrabold text-base text-cyan-200 tracking-tight">60-Second Micro-Duel</div>
                    <div class="text-[11.5px] text-slate-300 mt-1 leading-snug">Move, summon, and score your first KO in 3 quick taps.</div>
                  </div>
                  <div class="td-starter-cta text-cyan-300">Launch Micro-Duel &rsaquo;</div>
                </button>
              ` : `
                <button id="starterGuidedMatchBtn" type="button" class="aaa-card aaa-card-emerald td-starter-card td-railroad-primary">
                  <div class="td-starter-card-top">
                    <span class="td-starter-badge is-emerald">Next Mission &bull; 10 HP</span>
                  </div>
                  <div class="min-w-0">
                    <div class="font-extrabold text-base text-emerald-200 tracking-tight">Rookie Match vs. Pip Vance</div>
                    <div class="text-[11.5px] text-slate-300 mt-1 leading-snug">Circles only, coached Turn 1, reduced HUD. Win to unlock Campaign &amp; Practice!</div>
                  </div>
                  <div class="td-starter-cta text-emerald-300">Start Rookie Match &rsaquo;</div>
                </button>
              `}
              <div class="td-locked-mode-card">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-extrabold text-sm text-slate-400">&#128274; Campaign: Rank 1</span>
                  <span class="td-lock-pill">Win Rookie Match</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-0.5">Unlocks Red Telepastones, Regen &amp; Orbit HUD, plus Practice &amp; Academy.</div>
              </div>
              <div class="td-locked-mode-card">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-extrabold text-sm text-slate-400">&#128274; Ranked, Gauntlet, Tournaments &amp; Lab</span>
                  <span class="td-lock-pill">Clear Rank 1</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-0.5">Unlocks full competitive arena, 99&#9733; Deck Builder &amp; full tactical HUD.</div>
              </div>
            </div>`;
        } else {
          subtitle = 'Clear Campaign Rank 1 to unlock Ranked Ladder, Gauntlet, Tournaments & Design Lab.';
          cardsHtml = `
            <div class="td-starter-grid">
              <button id="progStageCampaignBtn" type="button" class="aaa-card aaa-card-amber td-starter-card td-railroad-primary">
                <div class="td-starter-card-top">
                  <span class="td-starter-badge is-amber">Next Mission &bull; Stage 2</span>
                </div>
                <div class="min-w-0">
                  <div class="font-extrabold text-base text-amber-200 tracking-tight">Campaign: Rank 1</div>
                  <div class="text-[11.5px] text-slate-300 mt-1 leading-snug">Full 20-HP rules with Red Stones, Regen &amp; Orbit unlocked. Clear Rank 1 to unlock all modes!</div>
                </div>
                <div class="td-starter-cta text-amber-300">Enter Campaign &rsaquo;</div>
              </button>
              <button id="starterPracticeMatchBtn" type="button" class="aaa-card aaa-card-cyan td-starter-card">
                <div class="td-starter-card-top">
                  <span class="td-starter-badge is-cyan">Unlocked</span>
                </div>
                <div class="min-w-0">
                  <div class="font-extrabold text-sm text-cyan-200 tracking-tight">Practice vs. AI</div>
                  <div class="text-[11px] text-slate-300 mt-0.5">Skirmish any AI difficulty at your own pace.</div>
                </div>
              </button>
              <button id="starterQuickTutorialBtn" type="button" class="aaa-card aaa-card-indigo td-starter-card">
                <div class="td-starter-card-top">
                  <span class="td-starter-badge is-indigo">Unlocked</span>
                </div>
                <div class="min-w-0">
                  <div class="font-extrabold text-sm text-indigo-200 tracking-tight">Academy Tutorials</div>
                  <div class="text-[11px] text-slate-300 mt-0.5">Master Squares, Rectangles &amp; Telepaduels.</div>
                </div>
              </button>
              <div class="td-locked-mode-card">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-extrabold text-sm text-slate-400">&#128274; Ranked, Gauntlet, Tournaments &amp; Lab</span>
                  <span class="td-lock-pill">Clear Rank 1</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-0.5">Unlocks full competitive arena, 99&#9733; Deck Builder &amp; full tactical HUD.</div>
              </div>
            </div>`;
        }

        starterSec.innerHTML = `
          <div class="td-starter-header">
            <div>
              <div class="aaa-section-heading !mb-0">Pilot Progression &bull; Stage ${stage + 1} of 4</div>
              <div class="text-[11px] text-slate-400 mt-0.5">${subtitle}</div>
            </div>
            <button id="progressiveShowAllBtn" type="button" class="td-show-all-btn" title="Veteran shortcut: unlock all modes and full HUD immediately">
              <span>Unlock All</span>
              <span aria-hidden="true">&rsaquo;</span>
            </button>
          </div>
          ${roadmapHtml}
          ${cardsHtml}`;

        const microBtn = document.getElementById('progStageMicroBtn');
        if (microBtn) microBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('stone'); startMicroDuel(); };
        const rookieBtn = document.getElementById('starterGuidedMatchBtn');
        if (rookieBtn) rookieBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('stone'); startRookieMatch(); };
        const campBtn = document.getElementById('progStageCampaignBtn');
        if (campBtn) campBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('stone'); setStartMenuView('campaign'); };
        const pracBtn = document.getElementById('starterPracticeMatchBtn');
        if (pracBtn) pracBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); setStartMenuView('practice'); };
        const tutBtn = document.getElementById('starterQuickTutorialBtn');
        if (tutBtn) tutBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); setStartMenuView('tutorial'); };
        const showAllBtn = document.getElementById('progressiveShowAllBtn');
        if (showAllBtn) showAllBtn.onclick = () => {
          if (typeof SFX !== 'undefined') SFX.play('stone');
          safeWriteFlag(PROGRESSIVE_SHOW_ALL_KEY, true);
          syncProgressiveMainMenu();
          if (typeof showToast === 'function') showToast('All arena modes & full HUD unlocked!', 'ok');
        };
      };

      const syncProgressiveMainMenu = () => {
        const rootEl = document.getElementById('startRootMenu');
        const starterSec = document.getElementById('startFreshStarterSection');
        const drawerToggle = document.getElementById('advancedDrawerToggleBtn');
        const drawerBody = document.getElementById('startAdvancedDrawerBody');
        const pilotRibbon = document.getElementById('aaaPilotRibbon');
        if (!rootEl || !starterSec || !drawerToggle || !drawerBody) return;
        const stage = getOnboardingStage();
        const fresh = stage < 3;
        rootEl.classList.toggle('is-fresh-profile', fresh);
        rootEl.dataset.onboardingStage = String(stage);
        starterSec.classList.toggle('hidden', !fresh);
        if (pilotRibbon) pilotRibbon.classList.toggle('hidden', stage < 2);
        if (fresh) {
          renderProgressiveStarterSection(stage);
          // Railroaded: hide advanced drawer entirely during Stages 0-1; allow collapsed peek in Stage 2
          drawerToggle.classList.toggle('hidden', stage < 2);
          drawerToggle.setAttribute('aria-expanded', (stage >= 2 && advancedDrawerExpanded) ? 'true' : 'false');
          drawerBody.classList.toggle('hidden', stage < 2 || !advancedDrawerExpanded);
        } else {
          drawerToggle.classList.add('hidden');
          drawerToggle.setAttribute('aria-expanded', 'true');
          drawerBody.classList.remove('hidden');
        }
      };

      const markGuidedFirstMatchDone = () => {
        const prevStage = getOnboardingStage();
        safeWriteFlag(GUIDED_MATCH_DONE_KEY, true);
        syncProgressiveMainMenu();
        if (prevStage < 2 && typeof showToast === 'function') {
          showToast('Stage 2 Unlocked! Campaign Rank 1, Practice, Academy & Orbit HUD unlocked!', 'ok');
        }
      };
      window.__markGuidedFirstMatchDone = markGuidedFirstMatchDone;
      window.__syncProgressiveMainMenu = syncProgressiveMainMenu;
      window.__isFreshProfileMenu = isFreshProfileMenu;

      const syncCreateProfileForm = () => {
        const inp = document.getElementById('createProfileNameInput');
        const btn = document.getElementById('createProfileConfirmBtn');
        if (!inp || !btn) return;
        const ok = String(inp.value || '').trim().length > 0;
        btn.disabled = !ok;
        btn.style.opacity = ok ? '1' : '0.45';
        btn.style.cursor = ok ? 'pointer' : 'not-allowed';
      };

      const renderCreateProfileView = () => {
        const inp = document.getElementById('createProfileNameInput');
        if (inp) {
          inp.value = '';
          setTimeout(() => inp.focus(), 40);
        }
        syncCreateProfileForm();
      };

      const CAMPAIGN_TIER_DEFS = [
        { idx: 0, id: 'easy', name: 'Rank 1: Initiate', baseTier: 'Easy AI', color: 'cyan', rivalsNeeded: 3, gateFormat: '1 Win', desc: 'Entry-level arena circuit. Defeat each opponent once to advance.' },
        { idx: 1, id: 'medium', name: 'Rank 2: Adept', baseTier: 'Medium AI', color: 'amber', rivalsNeeded: 3, gateFormat: '1 Win', desc: 'Balanced tacticians who contest Pilot Levels and center control.' },
        { idx: 2, id: 'hard', name: 'Rank 3: Vanguard', baseTier: 'Hard AI', color: 'fuchsia', rivalsNeeded: 4, gateFormat: '1 Win', desc: 'Aggressive specialists with sharp Duel timing and platform pressure.' },
        { idx: 3, id: 'extreme', name: 'Rank 4: Tactician', baseTier: 'Extreme AI', color: 'emerald', rivalsNeeded: 4, gateFormat: '1 Win', desc: 'Relentless planners who punish exposed Heroes and weak lanes.' },
        { idx: 4, id: 'master', name: 'Rank 5: Master', baseTier: 'Master AI', color: 'rose', rivalsNeeded: 4, gateFormat: '1 Win', desc: 'Elite deep-search strategists with disciplined EP management.' },
        { idx: 5, id: 'masochist', name: 'Rank 6: Overlord', baseTier: 'Masochist AI', color: 'fuchsia', rivalsNeeded: 3, gateFormat: '1 Win', desc: 'Experimental 20-ply ISMCTS specialists with deceptive mixed Duels.' },
        { idx: 6, id: 'grandmaster', name: 'Rank 7: Grandmaster', baseTier: 'Grandmaster AI', color: 'amber', rivalsNeeded: 3, gateFormat: '1 Win', desc: 'Apex circuit. Defeat each challenger and the Gatekeeper once for the crown.' },
        { idx: 7, id: 'final_boss', name: 'Rank 8: Secret Apex', baseTier: 'Final Boss', color: 'rose', rivalsNeeded: 0, gateFormat: '1 Win', desc: 'Hidden championship showdown unlocked after conquering Grandmaster Rank.' }
      ];

      const TOURNAMENT_TIER_DEFS = [
        { id: 'tier1', name: 'Classic Cup', tierLabel: 'Bracket 1 (Core + Aether)', poolDesc: 'Easy & Medium Rivals (Core / Aether Vanguard Meta)', format: '8-Bot Single Elimination', unlockReq: 'Unlocked by default', nextTier: 'tier2', color: 'cyan' },
        { id: 'tier2', name: 'Vanguard Relay Circuit', tierLabel: 'Bracket 2 (Aether + Conduit)', poolDesc: 'Hard & Extreme Rivals (Psionic Conduit Meta)', format: '8-Bot Single Elimination', unlockReq: 'Win Classic Cup to unlock', nextTier: 'tier3', color: 'amber' },
        { id: 'tier3', name: 'Apex Grandmaster Championship', tierLabel: 'Bracket 3 (Event Horizon • Full 36)', poolDesc: 'Master, Overlord & Grandmaster (Full 36-Card Event Horizon Meta)', format: '8-Bot Single Elimination', unlockReq: 'Win Vanguard Relay Circuit to unlock', nextTier: null, color: 'fuchsia' }
      ];

      const renderCampaignView = () => {
        const slotId = SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        const activeDiff = (prog.campaign && prog.campaign.difficulty) || 'normal';
        const hardUnlocked = (prog.campaign.completedTiers || []).includes('final_boss');
        const extremeUnlocked = ((prog.campaign.hard && prog.campaign.hard.completedTiers) || []).includes('final_boss');
        const camp = activeDiff === 'hard'
          ? (prog.campaign.hard || { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} })
          : (activeDiff === 'extreme'
              ? (prog.campaign.extreme || { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} })
              : prog.campaign);
        const badge = document.getElementById('campaignSlotBadge');
        if (badge) badge.classList.add('hidden');

        const listEl = document.getElementById('campaignTierList');
        const detailEl = document.getElementById('campaignTierDetail');
        if (!listEl || !detailEl) return;

        const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const missionStars = (camp.missionStars && typeof camp.missionStars === 'object') ? camp.missionStars : {};
        const starStr = (n) => '★'.repeat(Math.max(0, Math.min(3, n))) + '☆'.repeat(Math.max(0, 3 - Math.max(0, Math.min(3, n))));
        const diffMultLabel = activeDiff === 'extreme' ? '2.25× ★' : (activeDiff === 'hard' ? '1.5× ★' : '1× ★');

        // Compute total campaign mastery & cleared ranks for the active difficulty
        let totalRanksCleared = 0;
        let totalStarsEarned = 0;
        let totalStarsMax = 0;
        CAMPAIGN_TIER_DEFS.forEach(t => {
          if (camp.completedTiers.includes(t.id)) totalRanksCleared++;
          const rs = getRivalsForTier(t.id);
          const gk = getGatekeeperForTier(t.id);
          rs.forEach(r => { totalStarsMax += 3; totalStarsEarned += Math.min(3, Number(missionStars[r.id] || 0)); });
          if (gk) { totalStarsMax += 3; totalStarsEarned += Math.min(3, Number(missionStars[gk.id] || 0)); }
        });
        const pctCleared = Math.round((totalRanksCleared / CAMPAIGN_TIER_DEFS.length) * 100);

        const diffBarHtml = `
          <div class="aaa-camp-diff-bar" role="tablist" aria-label="Campaign Difficulty">
            <button type="button" data-camp-diff="normal" class="td-camp-diff aaa-camp-diff-btn ${activeDiff === 'normal' ? 'is-active-normal' : ''}">Normal &bull; 1×</button>
            <button type="button" data-camp-diff="hard" ${hardUnlocked ? '' : 'disabled'} title="${hardUnlocked ? 'Hard Campaign (1.5× Stars)' : 'Clear Normal Rank 8 to unlock Hard'}" class="td-camp-diff aaa-camp-diff-btn ${activeDiff === 'hard' ? 'is-active-hard' : ''}">${hardUnlocked ? 'Hard &bull; 1.5×' : '🔒 Hard'}</button>
            <button type="button" data-camp-diff="extreme" ${extremeUnlocked ? '' : 'disabled'} title="${extremeUnlocked ? 'Extreme Campaign (2.25× Stars)' : 'Clear Hard Rank 8 to unlock Extreme'}" class="td-camp-diff aaa-camp-diff-btn ${activeDiff === 'extreme' ? 'is-active-extreme' : ''}">${extremeUnlocked ? 'Extreme &bull; 2.25×' : '🔒 Extreme'}</button>
          </div>
          <div class="aaa-camp-summary-strip space-y-1.5">
            <div class="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
              <span class="text-slate-300">Circuit Progress: <b class="text-cyan-300">${totalRanksCleared}/${CAMPAIGN_TIER_DEFS.length} Ranks</b></span>
              <span class="mono text-amber-300">★ ${totalStarsEarned}/${totalStarsMax}</span>
            </div>
            <div class="aaa-camp-prog-track"><div class="aaa-camp-prog-fill" style="width:${pctCleared}%;"></div></div>
            <div class="aaa-camp-set-banner ${activeDiff === 'extreme' ? 'tier-horizon' : (activeDiff === 'hard' ? 'tier-conduit' : 'tier-vanguard')}">
              <span>${activeDiff === 'extreme' ? 'Set III Reward: Event Horizon (8 Cards)' : (activeDiff === 'hard' ? 'Set II Reward: Psionic Conduit (8 Cards)' : 'Set I Reward: Aether Vanguard (8 Cards)')}</span>
              <span class="mono">${diffMultLabel}</span>
            </div>
          </div>`;

        listEl.innerHTML = diffBarHtml + CAMPAIGN_TIER_DEFS.map(t => {
          const unlocked = t.idx <= camp.unlockedTierIdx;
          const completed = camp.completedTiers.includes(t.id);
          const selected = t.idx === camp.selectedTierIdx;
          const tRivals = getRivalsForTier(t.id);
          const tGk = getGatekeeperForTier(t.id);
          const tDefList = (camp.defeatedRivals && camp.defeatedRivals[t.id]) || [];
          const tTotal = tRivals.length + (tGk ? 1 : 0);
          const tDone = completed ? tTotal : Math.min(tRivals.length, tRivals.filter(r => tDefList.includes(r.id)).length);
          let tStars = tRivals.reduce((acc, r) => acc + Math.min(3, Number(missionStars[r.id] || 0)), 0);
          if (tGk) tStars += Math.min(3, Number(missionStars[tGk.id] || 0));
          const tStarsMax = tTotal * 3;
          const cardCls = [
            'td-camp-tier aaa-camp-rank-card',
            selected ? 'is-selected' : '',
            completed ? 'is-cleared' : (unlocked ? 'is-open' : 'is-locked')
          ].filter(Boolean).join(' ');
          const shortTitle = t.name.replace(/^Rank\s+\d+:\s*/i, '');
          return `<button type="button" data-camp-idx="${t.idx}" class="${cardCls}">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="aaa-rank-num-pill">R${t.idx + 1}</span>
              <div class="min-w-0">
                <div class="text-xs font-extrabold ${unlocked ? 'text-white' : 'text-slate-500'} truncate">${escHtml(shortTitle)}</div>
                <div class="text-[10px] text-slate-400 flex items-center gap-1.5">
                  <span>${escHtml(t.baseTier)}</span>
                  <span>&bull;</span>
                  <span class="${completed ? 'text-emerald-300 font-semibold' : ''}">${tDone}/${tTotal}</span>
                  ${tStars > 0 ? `<span class="mono text-amber-300 font-bold">★${tStars}/${tStarsMax}</span>` : ''}
                </div>
              </div>
            </div>
            <span class="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider shrink-0 ${completed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : (unlocked ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40' : 'bg-slate-900 text-slate-500 border border-slate-800')}">
              ${completed ? '✓ Cleared' : (unlocked ? 'Open' : 'Locked')}
            </span>
          </button>`;
        }).join('');

        const cur = CAMPAIGN_TIER_DEFS[camp.selectedTierIdx] || CAMPAIGN_TIER_DEFS[0];
        const isUnlocked = cur.idx <= camp.unlockedTierIdx;
        const curCompleted = camp.completedTiers.includes(cur.id);
        const tierRivals = getRivalsForTier(cur.id);
        const gatekeeper = getGatekeeperForTier(cur.id);
        const defeatedList = (camp.defeatedRivals && camp.defeatedRivals[cur.id]) || [];
        const nextOpp = LadderManager.getCampaignNextOpponent(prog, cur.idx, activeDiff);
        const totalOpps = tierRivals.length + (gatekeeper ? 1 : 0);
        const defeatedCount = curCompleted ? totalOpps : tierRivals.filter(r => defeatedList.includes(r.id)).length;
        const rankPct = totalOpps > 0 ? Math.round((defeatedCount / totalOpps) * 100) : 0;
        const actDef = getCampaignActForTier(cur.id);

        const rivalSlots = tierRivals.map((r, rIdx) => {
          const arch = AI_ARCHETYPES[r.archetype];
          const sc = getCampaignScenario(r.id, activeDiff);
          const earned = Number(missionStars[r.id] || 0);
          const dSum = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(r) : null;
          const isDef = curCompleted || defeatedList.includes(r.id);
          const isNext = isUnlocked && !isDef && nextOpp.opp && nextOpp.opp.id === r.id;
          const canFight = isUnlocked && (isDef || isNext);
          const mCls = ['aaa-mission-card', isDef ? 'is-cleared' : (isNext ? 'is-next' : 'opacity-65')].filter(Boolean).join(' ');
          return `<div class="${mCls}">
            <div class="min-w-0 space-y-1 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="mono text-[9px] font-bold text-slate-500">M${rIdx + 1}</span>
                <span class="text-xs text-white font-extrabold">${escHtml(sc.title)}: ${escHtml(r.name)}</span>
                <span class="mono text-[10px] font-bold ${earned > 0 ? 'text-amber-300' : 'text-slate-600'}" title="Mission Mastery">${starStr(earned)}</span>
                ${isDef ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-extrabold text-[9px] uppercase">Cleared</span>' : (isNext ? '<span class="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 text-[9px] font-extrabold text-cyan-200 uppercase">Up Next</span>' : '<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-extrabold text-slate-400 uppercase">Locked</span>')}
              </div>
              <div class="flex items-center gap-1.5 flex-wrap text-[10px]">
                <span class="px-1.5 py-0.5 rounded bg-slate-900 border border-cyan-400/30 text-cyan-200 font-semibold">${escHtml(sc.mutator.label)}</span>
                <span class="px-1.5 py-0.5 rounded bg-slate-900 border border-emerald-400/30 text-emerald-300 font-semibold">${escHtml(sc.objective.label)}</span>
                <span class="mono text-slate-400">Par ≤${sc.parRounds}R</span>
              </div>
              <div class="text-[10px] text-slate-400 italic truncate">"${escHtml(sc.quotes.start)}"</div>
              ${dSum ? `<div class="text-[9px] text-cyan-300/85 mono font-semibold">${dSum.cards} cards &bull; ${escHtml(dSum.archLabel)} &bull; ${escHtml(arch ? arch.name : r.archetype)}</div>` : ''}
            </div>
            <div class="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
              <button type="button" data-deck-pid="${escHtml(r.id)}" data-deck-fallback="${escHtml(r.name)}" class="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200 transition">Scout</button>
              <button type="button" data-camp-fight-id="${escHtml(r.id)}" ${canFight ? '' : 'disabled'} class="px-3 py-1.5 rounded-lg ${canFight ? (isNext ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-white shadow' : 'bg-cyan-600/85 hover:bg-cyan-500 text-white') : 'bg-slate-800 text-slate-500 cursor-not-allowed'} text-[10px] font-extrabold transition">${isDef ? 'Replay' : (isNext ? 'Fight' : 'Locked')}</button>
            </div>
          </div>`;
        }).join('');

        const gkIsNext = isUnlocked && !curCompleted && nextOpp.isGatekeeper;
        const gkCanFight = isUnlocked && (curCompleted || gkIsNext);
        const gkSc = gatekeeper ? getCampaignScenario(gatekeeper.id, activeDiff) : null;
        const gkEarned = gatekeeper ? Number(missionStars[gatekeeper.id] || 0) : 0;
        const gkDeck = gatekeeper && typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(gatekeeper) : null;
        const bossCls = ['aaa-boss-card', curCompleted ? 'is-cleared' : (gkIsNext ? 'is-boss-ready' : 'opacity-65')].filter(Boolean).join(' ');

        detailEl.innerHTML = `
          <div class="space-y-3">
            <div class="aaa-camp-act-banner space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cyan-300">${escHtml(actDef.label)} &bull; ${diffMultLabel}</div>
                  <div class="text-base font-extrabold text-amber-300 leading-tight mt-0.5">${escHtml(cur.name)}</div>
                  <div class="text-[11px] text-slate-300 mt-0.5">${escHtml(actDef.focus)}</div>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-400/35 text-[10px] font-extrabold text-amber-200 shrink-0">${escHtml(cur.baseTier)}</span>
              </div>
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[10px] font-bold">
                  <span class="text-slate-400 uppercase tracking-wider">Rank Progress</span>
                  <span class="mono text-cyan-300">${defeatedCount}/${totalOpps} Defeated</span>
                </div>
                <div class="aaa-camp-prog-track"><div class="aaa-camp-prog-fill" style="width:${rankPct}%;"></div></div>
              </div>
            </div>

            <div class="space-y-2">
              <div class="aaa-section-heading" style="margin-bottom:4px;">Rank Missions</div>
              ${rivalSlots}

              <!-- Gatekeeper Boss Showcase -->
              <div class="${bossCls}">
                <div class="min-w-0 space-y-1 flex-1">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-[9px] font-extrabold uppercase tracking-wider text-rose-200">Gatekeeper Boss</span>
                    <span class="text-xs sm:text-sm font-extrabold text-amber-200">${escHtml(gatekeeper ? gatekeeper.name : 'Champion')}</span>
                    <span class="mono text-[10px] font-bold ${gkEarned > 0 ? 'text-amber-300' : 'text-slate-500'}">${starStr(gkEarned)}</span>
                    ${curCompleted ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-extrabold text-[9px] uppercase">Defeated</span>' : (gkIsNext ? '<span class="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300 text-[9px] font-extrabold text-amber-100 uppercase">Boss Ready</span>' : '<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-extrabold text-slate-400 uppercase">Locked</span>')}
                  </div>
                  ${gkSc ? `<div class="flex items-center gap-1.5 flex-wrap text-[10px]">
                    <span class="px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/40 text-amber-200 font-semibold">${escHtml(gkSc.mutator.label)}</span>
                    <span class="px-1.5 py-0.5 rounded bg-slate-950/90 border border-emerald-400/35 text-emerald-300 font-semibold">${escHtml(gkSc.objective.label)}</span>
                    <span class="mono text-amber-200/75">Par ≤${gkSc.parRounds}R</span>
                  </div>` : ''}
                  ${gkSc ? `<div class="text-[10px] text-amber-100/75 italic truncate">"${escHtml(gkSc.quotes.start)}"</div>` : ''}
                  ${gkDeck ? `<div class="text-[9px] text-amber-300 mono font-bold">${gkDeck.cards} cards &bull; ${escHtml(gkDeck.archLabel)} &bull; Reward: 9★ + Blank Blueprint</div>` : ''}
                </div>
                <div class="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                  ${gatekeeper ? `<button type="button" data-deck-pid="${escHtml(gatekeeper.id)}" data-deck-fallback="${escHtml(gatekeeper.name)}" class="px-2 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-amber-400/50 text-[10px] font-bold text-amber-200 transition">Scout</button>` : ''}
                  ${gatekeeper ? `<button type="button" data-camp-fight-id="${escHtml(gatekeeper.id)}" ${gkCanFight ? '' : 'disabled'} class="px-3 py-1.5 rounded-lg ${gkCanFight ? 'bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 shadow' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} text-[10px] font-extrabold transition">${curCompleted ? 'Replay' : (gkIsNext ? 'Challenge' : 'Locked')}</button>` : ''}
                </div>
              </div>
            </div>
          </div>

          <div class="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">${isUnlocked ? (curCompleted ? 'Rank conquered! Replay any mission for 3★ mastery.' : (nextOpp.opp ? `Up next: ${escHtml(nextOpp.opp.name)} (1 win to advance)` : 'Ready')) : 'Defeat the previous Rank Gatekeeper to unlock this circuit.'}</span>
            <button id="campaignStartMatchBtn" type="button" class="px-4 py-2 rounded-xl ${isUnlocked ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white shadow-lg' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} text-xs font-extrabold transition">
              ${isUnlocked ? (curCompleted ? 'Replay Gatekeeper &rsaquo;' : (nextOpp.opp ? `Fight ${escHtml(nextOpp.opp.name.split(' ')[0])} &rsaquo;` : 'Launch Next Match &rsaquo;')) : 'Locked'}
            </button>
          </div>
        `;

        listEl.querySelectorAll('.td-camp-diff').forEach(btn => {
          btn.onclick = () => {
            const d = btn.dataset.campDiff;
            if (!d || btn.disabled) return;
            prog.campaign.difficulty = d;
            SaveManager.saveSlotProgression(slotId, prog);
            SFX.play('click');
            renderCampaignView();
          };
        });
        listEl.querySelectorAll('.td-camp-tier').forEach(btn => {
          btn.onclick = () => {
            const idx = Number(btn.dataset.campIdx);
            if (activeDiff === 'hard') {
              if (!prog.campaign.hard) prog.campaign.hard = { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {} };
              prog.campaign.hard.selectedTierIdx = idx;
            } else if (activeDiff === 'extreme') {
              if (!prog.campaign.extreme) prog.campaign.extreme = { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {} };
              prog.campaign.extreme.selectedTierIdx = idx;
            } else {
              prog.campaign.selectedTierIdx = idx;
            }
            SaveManager.saveSlotProgression(slotId, prog);
            SFX.play('click');
            renderCampaignView();
          };
        });
        detailEl.querySelectorAll('[data-camp-fight-id]').forEach(btn => {
          btn.onclick = () => {
            if (btn.disabled) return;
            if (!isUnlocked) { showToast('Clear the previous rank Gatekeeper first.', 'err'); return; }
            const fid = btn.getAttribute('data-camp-fight-id');
            SFX.play('stone');
            const launchFight = () => {
              const res = LadderManager.startCampaignMatch(slotId, cur.idx, fid, activeDiff);
              if (!res.ok) showToast(res.error || 'Could not start match.', 'err');
            };
            if (cur.idx === 1 && typeof window.tdMaybePromptJitTutorial === 'function') {
              window.tdMaybePromptJitTutorial('act2', launchFight);
            } else {
              launchFight();
            }
          };
        });
        const startBtn = document.getElementById('campaignStartMatchBtn');
        if (startBtn) {
          startBtn.onclick = () => {
            if (!isUnlocked) { showToast('Clear the previous rank Gatekeeper first.', 'err'); return; }
            SFX.play('stone');
            const launchNext = () => {
              const res = LadderManager.startCampaignMatch(slotId, cur.idx, null, activeDiff);
              if (!res.ok) showToast(res.error || 'Could not start match.', 'err');
            };
            if (cur.idx === 1 && typeof window.tdMaybePromptJitTutorial === 'function') {
              window.tdMaybePromptJitTutorial('act2', launchNext);
            } else {
              launchNext();
            }
          };
        }
      };

      const renderTournamentView = () => {
        const slotId = SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        const tourn = prog.tournaments;
        const badge = document.getElementById('tournamentSlotBadge');
        if (badge) badge.classList.add('hidden');

        const cardsEl = document.getElementById('tournamentTierCards');
        const bracketEl = document.getElementById('tournamentBracketPanel');
        if (!cardsEl || !bracketEl) return;

        const CUP_META = {
          tier1: { firstStars: 10, repeatStars: 5, blanks: '1 Std Blank', abilities: ['Focal Flare'], theme: 'aaa-cup-cyan', accentText: 'text-cyan-300', badgeCls: 'text-cyan-200 bg-cyan-500/15 border-cyan-400/40' },
          tier2: { firstStars: 18, repeatStars: 9, blanks: '2 Std Blanks', abilities: ['Aegis Overdrive', 'Shrapnel Mortar'], theme: 'aaa-cup-amber', accentText: 'text-amber-300', badgeCls: 'text-amber-200 bg-amber-500/15 border-amber-400/40' },
          tier3: { firstStars: 30, repeatStars: 15, blanks: '3 Std Blanks', abilities: ['Reactive Plating', 'Kinetic Siphon'], theme: 'aaa-cup-fuchsia', accentText: 'text-fuchsia-300', badgeCls: 'text-fuchsia-200 bg-fuchsia-500/15 border-fuchsia-400/40' }
        };

        const trophySvg = (cls = 'w-4 h-4') => `<svg class="${cls}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-17h10v4a5 5 0 01-10 0V4zM7 6H4v2a3 3 0 003 3m10-5h3v2a3 3 0 01-3 3"/></svg>`;

        cardsEl.innerHTML = TOURNAMENT_TIER_DEFS.map(t => {
          const unlocked = tourn.unlockedTiers.includes(t.id);
          const selected = tourn.selectedTierId === t.id;
          const wins = (tourn.trophies && tourn.trophies[t.id]) || 0;
          const meta = CUP_META[t.id] || CUP_META.tier1;
          const hasLiveBracket = !!(tourn.activeBracket && tourn.activeBracket.tierId === t.id && tourn.activeBracket.status === 'active');
          return `<button type="button" data-tourn-id="${t.id}" class="td-tourn-card aaa-tourn-tier-card ${meta.theme} ${selected ? 'is-selected' : ''} ${!unlocked ? 'is-locked' : ''}">
            <div class="flex items-center justify-between gap-1.5">
              <span class="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider ${unlocked ? meta.accentText : 'text-slate-500'}">
                ${trophySvg('w-3.5 h-3.5')}
                <span>${t.tierLabel}</span>
              </span>
              ${hasLiveBracket
                ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-extrabold uppercase tracking-wider text-emerald-200">Live Run</span>`
                : `<span class="text-[10px] font-extrabold ${unlocked ? (wins > 0 ? 'text-amber-300' : 'text-emerald-300') : 'text-slate-500'}">${unlocked ? (wins > 0 ? `★ ${wins}× Champ` : 'OPEN') : 'LOCKED'}</span>`}
            </div>
            <div class="text-sm font-extrabold text-white leading-tight">${t.name}</div>
            <div class="text-[10px] text-slate-400 leading-snug">${t.poolDesc}</div>
            <div class="flex items-center gap-1.5 pt-1 mt-auto">
              <span class="aaa-prize-chip aaa-prize-chip-gold">${wins > 0 ? `${meta.repeatStars}★ Repeat` : `${meta.firstStars}★ 1st Win`}</span>
              <span class="aaa-prize-chip aaa-prize-chip-cyan">+${meta.blanks}</span>
            </div>
          </button>`;
        }).join('');

        const cur = TOURNAMENT_TIER_DEFS.find(x => x.id === tourn.selectedTierId) || TOURNAMENT_TIER_DEFS[0];
        const curMeta = CUP_META[cur.id] || CUP_META.tier1;
        const unlocked = tourn.unlockedTiers.includes(cur.id);
        const curWins = (tourn.trophies && tourn.trophies[cur.id]) || 0;
        const ab = tourn.activeBracket && tourn.activeBracket.tierId === cur.id ? tourn.activeBracket : null;
        const playerCallsign = (SaveManager && typeof SaveManager.getProfileName === 'function' ? SaveManager.getProfileName() : '') || 'You';
        const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        // Determine active player matchup for the Spotlight Banner
        const activeMatchInfo = (() => {
          if (!ab || ab.status !== 'active') return null;
          if (ab.roundIdx === 0) return { roundLabel: 'Quarterfinal', stageIdx: 1, match: ab.qf[0] };
          if (ab.roundIdx === 1) return { roundLabel: 'Semifinal', stageIdx: 2, match: ab.sf[0] };
          if (ab.roundIdx === 2) return { roundLabel: 'Championship Final', stageIdx: 3, match: ab.final };
          return null;
        })();

        let spotlightHtml = '';
        if (ab && ab.status === 'champion') {
          spotlightHtml = `
            <div class="aaa-tourn-spotlight is-champion">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 shrink-0">${trophySvg('w-5 h-5')}</div>
                <div class="min-w-0">
                  <div class="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-200">Championship Crowned</div>
                  <div class="text-sm sm:text-base font-extrabold text-white">${escHtml(playerCallsign)} won the ${escHtml(cur.name)}!</div>
                  <div class="text-[11px] text-amber-100/80">Total Titles in this Cup: <b>${curWins}</b> &bull; Re-enter anytime to farm ${curMeta.repeatStars}★ + ${curMeta.blanks}.</div>
                </div>
              </div>
              <button id="tournamentSpotlightEnterBtn" type="button" class="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-xs font-extrabold text-slate-950 shadow-lg shrink-0 transition">Defend Title &rsaquo;</button>
            </div>`;
        } else if (ab && ab.status === 'eliminated') {
          const elimRound = ab.roundIdx === 0 ? 'Quarterfinals' : (ab.roundIdx === 1 ? 'Semifinals' : 'Championship Final');
          spotlightHtml = `
            <div class="aaa-tourn-spotlight is-eliminated">
              <div class="min-w-0">
                <div class="text-[10px] font-extrabold uppercase tracking-[0.18em] text-rose-300">Eliminated &bull; ${elimRound}</div>
                <div class="text-sm font-extrabold text-white">Bracket Run Ended</div>
                <div class="text-[11px] text-slate-300">Redraft a fresh 8-bot bracket from the ${escHtml(cur.name)} pool to make another run.</div>
              </div>
              <button id="tournamentSpotlightEnterBtn" type="button" class="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-fuchsia-600 hover:from-rose-500 hover:to-fuchsia-500 text-xs font-extrabold text-white shadow-lg shrink-0 transition">Redraft &amp; Re-Enter &rsaquo;</button>
            </div>`;
        } else if (activeMatchInfo && activeMatchInfo.match) {
          const oppId = activeMatchInfo.match.p1 === 'PLAYER' ? activeMatchInfo.match.p2 : activeMatchInfo.match.p1;
          const opp = getPersonalityById(oppId);
          const oppName = opp ? opp.name : (oppId || 'Opponent');
          const oppArch = opp && opp.archetype ? String(opp.archetype).replace(/_/g, ' ') : 'Tactician';
          const oppTier = opp && opp.tier ? String(opp.tier).toUpperCase() : '';
          const ds = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(opp || oppId) : null;
          spotlightHtml = `
            <div class="aaa-tourn-spotlight">
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-extrabold uppercase tracking-widest text-cyan-200">Up Next &bull; ${activeMatchInfo.roundLabel} (${activeMatchInfo.stageIdx}/3)</span>
                  ${oppTier ? `<span class="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[9px] font-bold text-amber-300">${escHtml(oppTier)} AI</span>` : ''}
                </div>
                <div class="text-sm sm:text-base font-extrabold text-white flex items-center gap-2 flex-wrap">
                  <span class="text-cyan-300">${escHtml(playerCallsign)}</span>
                  <span class="text-xs font-black text-slate-400">VS</span>
                  <span>${escHtml(oppName)}</span>
                </div>
                <div class="text-[11px] text-slate-300 flex items-center gap-2 flex-wrap">
                  <span class="capitalize">${escHtml(oppArch)}</span>
                  ${ds ? `<span class="mono text-[10px] text-cyan-300">&bull; ${ds.cards} cards</span>` : ''}
                  ${oppId ? `<button type="button" data-deck-pid="${escHtml(oppId)}" data-deck-fallback="${escHtml(oppName)}" class="px-2 py-0.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 transition">Scout Deck</button>` : ''}
                </div>
              </div>
              <button id="tournamentSpotlightEnterBtn" type="button" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-xs font-extrabold text-white shadow-lg shrink-0 transition">Play ${activeMatchInfo.roundLabel} &rsaquo;</button>
            </div>`;
        }

        const renderSlot = (pid, winsCount, winnerId, seedNum) => {
          const isPlayer = pid === 'PLAYER';
          const isWinner = !!(winnerId && pid && winnerId === pid);
          const isLoser = !!(winnerId && pid && winnerId !== pid);
          const slotCls = [
            'aaa-match-slot',
            isPlayer ? 'is-player' : '',
            isWinner ? 'is-winner' : '',
            isLoser ? 'is-loser' : ''
          ].filter(Boolean).join(' ');

          if (!pid) {
            return `<div class="${slotCls}">
              <span class="text-slate-500 italic">TBD</span>
              <span class="aaa-match-score">-</span>
            </div>`;
          }

          if (isPlayer) {
            return `<div class="${slotCls}">
              <span class="inline-flex items-center gap-1.5 min-w-0">
                ${seedNum ? `<span class="mono text-[9px] text-cyan-400/80 font-bold">#${seedNum}</span>` : ''}
                <span class="font-extrabold text-cyan-200 truncate">${escHtml(playerCallsign)}</span>
                <span class="px-1 py-0.2 rounded bg-cyan-500/20 border border-cyan-400/40 text-[8px] font-extrabold uppercase text-cyan-200 shrink-0">YOU</span>
              </span>
              <span class="aaa-match-score">${winsCount}</span>
            </div>`;
          }

          const p = getPersonalityById(pid);
          const ds = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(p || pid) : null;
          const nm = p ? p.name : pid;
          return `<div class="${slotCls}">
            <span class="inline-flex items-center gap-1 min-w-0">
              ${seedNum ? `<span class="mono text-[9px] text-slate-500 font-bold">#${seedNum}</span>` : ''}
              <span class="truncate text-slate-200 font-semibold">${escHtml(nm)}</span>
              ${ds ? `<span class="mono text-[8px] px-1 rounded bg-slate-800/90 border border-slate-700 text-cyan-300 shrink-0">${ds.cards}c</span>` : ''}
              <button type="button" data-deck-pid="${escHtml(pid)}" data-deck-fallback="${escHtml(nm)}" class="text-[8px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 shrink-0" title="Scout Opponent Deck">Deck</button>
            </span>
            <span class="aaa-match-score">${winsCount}</span>
          </div>`;
        };

        const renderMatchNode = (m, label, isActive = false, isFinal = false, seeds = [null, null]) => {
          if (!m) {
            return `<div class="aaa-match-node ${isFinal ? 'is-final' : ''}">
              <div class="aaa-match-node-tag"><span>${label}</span><span>BO1</span></div>
              ${renderSlot(null, 0, null, seeds[0])}
              ${renderSlot(null, 0, null, seeds[1])}
            </div>`;
          }
          const statusTag = m.winner ? 'FINAL' : (isActive ? 'NEXT MATCH' : 'PENDING');
          return `<div class="aaa-match-node ${isActive ? 'is-active' : ''} ${isFinal ? 'is-final' : ''}">
            <div class="aaa-match-node-tag">
              <span>${label}</span>
              <span>${statusTag}</span>
            </div>
            ${renderSlot(m.p1, m.p1Wins, m.winner, seeds[0])}
            ${renderSlot(m.p2, m.p2Wins, m.winner, seeds[1])}
          </div>`;
        };

        const previewSlot = (a, b, label, isFinal = false) => `
          <div class="aaa-match-node ${isFinal ? 'is-final' : ''}">
            <div class="aaa-match-node-tag"><span>${label}</span><span>8-BOT</span></div>
            <div class="aaa-match-slot ${a.includes('You') ? 'is-player' : ''}"><span class="${a.includes('You') ? 'font-bold text-cyan-200' : 'text-slate-400'}">${a}</span><span class="aaa-match-score">-</span></div>
            <div class="aaa-match-slot"><span class="text-slate-400">${b}</span><span class="aaa-match-score">-</span></div>
          </div>`;

        bracketEl.innerHTML = `
          <div class="aaa-tourn-header-bar">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-base font-extrabold ${curMeta.accentText}">${escHtml(cur.name)}</span>
                <span class="px-2 py-0.5 rounded-md border ${unlocked ? curMeta.badgeCls : 'border-slate-700 bg-slate-900 text-slate-400'} text-[10px] font-extrabold uppercase tracking-wider">
                  ${ab ? (ab.status === 'champion' ? 'CHAMPION' : (ab.status === 'eliminated' ? 'ELIMINATED' : `ROUND ${ab.roundIdx + 1} / 3`)) : (unlocked ? 'READY TO DRAFT' : 'LOCKED')}
                </span>
              </div>
              <div class="text-[11px] text-slate-400">${escHtml(cur.format)} &bull; ${escHtml(cur.poolDesc)}</div>
            </div>
            <div class="aaa-prize-strip">
              <span class="aaa-prize-chip aaa-prize-chip-gold">${curWins > 0 ? `★ ${curMeta.repeatStars} Repeat` : `★ ${curMeta.firstStars} 1st Win`}</span>
              <span class="aaa-prize-chip aaa-prize-chip-cyan">+${curMeta.blanks}</span>
              ${curMeta.abilities.map(a => `<span class="aaa-prize-chip aaa-prize-chip-fuchsia">${escHtml(a)}</span>`).join('')}
            </div>
          </div>

          ${spotlightHtml}

          <div class="aaa-bracket-scroll">
            <div class="aaa-bracket-grid">
              <div class="aaa-bracket-col aaa-bracket-col-qf">
                <div class="aaa-bracket-col-title"><span>Quarterfinals</span><span>4 Matches</span></div>
                <div class="aaa-bracket-col-body">
                  ${ab ? ab.qf.map((m, idx) => renderMatchNode(m, `QF ${idx + 1}`, ab.status === 'active' && idx === 0 && ab.roundIdx === 0, false, [idx * 2 + 1, idx * 2 + 2])).join('') : `
                    ${previewSlot('#1 You', '#8 Drafted Rival', 'QF 1')}
                    ${previewSlot('#4 Drafted Rival', '#5 Drafted Rival', 'QF 2')}
                    ${previewSlot('#2 Drafted Rival', '#7 Drafted Rival', 'QF 3')}
                    ${previewSlot('#3 Drafted Rival', '#6 Drafted Rival', 'QF 4')}
                  `}
                </div>
              </div>

              <div class="aaa-bracket-col aaa-bracket-col-sf">
                <div class="aaa-bracket-col-title"><span>Semifinals</span><span>2 Matches</span></div>
                <div class="aaa-bracket-col-body">
                  ${ab ? ab.sf.map((m, idx) => renderMatchNode(m, `SF ${idx + 1}`, ab.status === 'active' && idx === 0 && ab.roundIdx === 1, false)).join('') : `
                    ${previewSlot('QF 1 Winner', 'QF 2 Winner', 'SF 1')}
                    ${previewSlot('QF 3 Winner', 'QF 4 Winner', 'SF 2')}
                  `}
                </div>
              </div>

              <div class="aaa-bracket-col aaa-bracket-col-final">
                <div class="aaa-bracket-col-title"><span class="text-amber-300">Championship Final</span><span class="text-amber-300/80">Trophy</span></div>
                <div class="aaa-bracket-col-body">
                  ${ab ? renderMatchNode(ab.final, 'GRAND FINAL', ab.status === 'active' && ab.roundIdx === 2, true) : previewSlot('SF 1 Winner', 'SF 2 Winner', 'GRAND FINAL', true)}
                </div>
              </div>
            </div>
          </div>

          <div class="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] text-slate-400">
              ${!unlocked ? escHtml(cur.unlockReq) : (ab && ab.status === 'active' ? 'Win 3 consecutive matches to claim the Cup Trophy &amp; Star Payout.' : 'Draft 7 seeded rivals from this tier pool and fight for the Cup.')}
            </span>
            <div class="flex items-center gap-2">
              ${ab ? `<button id="tournamentRedraftBtn" type="button" class="px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition">New Bracket</button>` : ''}
              <button id="tournamentEnterBtn" type="button" class="px-4 py-2 rounded-xl ${unlocked ? 'bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} text-xs font-extrabold shadow transition">
                ${!unlocked ? 'Locked' : (ab && ab.status === 'active' ? 'Play Next Match &rsaquo;' : 'Draft &amp; Enter Cup &rsaquo;')}
              </button>
            </div>
          </div>
        `;

        cardsEl.querySelectorAll('.td-tourn-card').forEach(btn => {
          btn.onclick = () => {
            SFX.play('click');
            prog.tournaments.selectedTierId = btn.dataset.tournId;
            SaveManager.saveSlotProgression(slotId, prog);
            renderTournamentView();
          };
        });

        const triggerEnterOrNext = () => {
          if (!unlocked) { showToast(cur.unlockReq, 'err'); return; }
          SFX.play('stone');
          if (!ab || ab.status !== 'active') {
            LadderManager.draftTournament(slotId, cur.id);
          }
          const res = LadderManager.startNextTournamentMatch(slotId);
          if (!res.ok) showToast(res.error || 'Could not start tournament match.', 'err');
        };

        const redraftBtn = document.getElementById('tournamentRedraftBtn');
        if (redraftBtn) {
          redraftBtn.onclick = () => {
            SFX.play('click');
            if (ab && ab.status === 'active' && ab.roundIdx > 0 && typeof showModal === 'function') {
              showModal(`
                <div class="space-y-4 text-center">
                  <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-300">Active Cup Run</div>
                  <h3 class="text-lg font-extrabold text-white">Abandon Current Bracket?</h3>
                  <p class="text-xs text-slate-300 leading-relaxed">You've already advanced past the Quarterfinals in <b>${escHtml(cur.name)}</b>. Starting a new bracket will reset this run to Round 1.</p>
                  <div class="grid grid-cols-2 gap-3 pt-1">
                    <button id="cancelRedraftBtn" type="button" data-action="cancel" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200">Keep Bracket</button>
                    <button id="confirmRedraftBtn" type="button" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white">Draft New Bracket</button>
                  </div>
                </div>
              `, { forceOverride: true });
              const cBtn = document.getElementById('cancelRedraftBtn');
              const okBtn = document.getElementById('confirmRedraftBtn');
              if (cBtn) cBtn.onclick = () => { SFX.play('click'); closeModal(); };
              if (okBtn) okBtn.onclick = () => {
                SFX.play('click');
                closeModal();
                LadderManager.draftTournament(slotId, cur.id);
                renderTournamentView();
              };
              return;
            }
            LadderManager.draftTournament(slotId, cur.id);
            renderTournamentView();
          };
        }

        const enterBtn = document.getElementById('tournamentEnterBtn');
        if (enterBtn) enterBtn.onclick = triggerEnterOrNext;
        const spotBtn = document.getElementById('tournamentSpotlightEnterBtn');
        if (spotBtn) spotBtn.onclick = triggerEnterOrNext;
      };

      window.__getActiveProfileName = () => SaveManager.getProfileName();
      window.__hasCreatedProfile = () => SaveManager.hasCreatedProfile();

      const setStartMenuView = (view) => {
        const views = {
          title: document.getElementById('startTitleView'),
          root: document.getElementById('startRootMenu'),
          practice: document.getElementById('startPracticeView'),
          spectator: document.getElementById('startSpectatorView'),
          campaign: document.getElementById('startCampaignView'),
          tournament: document.getElementById('startTournamentView'),
          continue: document.getElementById('startContinueView'),
          tutorial: document.getElementById('startTutorialView'),
          options: document.getElementById('startOptionsView'),
          createprofile: document.getElementById('startCreateProfileView'),
          introbrief: document.getElementById('startIntroBriefView')
        };
        let target = views[view] ? view : 'root';
        const hasProf = SaveManager.hasCreatedProfile();
        if (!hasProf && target !== 'title' && target !== 'createprofile') {
          target = 'createprofile';
        } else if (hasProf && target === 'createprofile') {
          target = 'root';
        }
        Object.entries(views).forEach(([k, el]) => {
          if (el) el.classList.toggle('hidden', k !== target);
        });
        const topHeader = document.getElementById('startTopHeader');
        if (topHeader) topHeader.classList.toggle('hidden', target === 'title');
        const profRow = document.getElementById('startProfileHeaderRow');
        if (profRow) profRow.classList.toggle('hidden', target !== 'root' || !hasProf);

        const syncTutorialCompletionUI = () => {
          const prog = SaveManager.getSlotProgression(SaveManager.getActiveSlot());
          const done = new Set(Array.isArray(prog.tutorialsCompleted) ? prog.tutorialsCompleted : []);
          const map = [
            { act: 1, id: 'menuTutorialBtn' },
            { act: 2, id: 'menuTutorialPart2Btn' },
            { act: 3, id: 'menuTutorialPart3Btn' },
            { act: 4, id: 'menuTutorialPart4Btn' }
          ];
          map.forEach(({ act, id }) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            const isDone = done.has(act);
            let tag = btn.querySelector('.tut-complete-pill');
            if (isDone) {
              if (!tag) {
                tag = document.createElement('span');
                tag.className = 'tut-complete-pill inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider mt-1';
                tag.textContent = '✓ Completed';
                btn.appendChild(tag);
              }
            } else if (tag) {
              tag.remove();
            }
          });
          const tutView = document.getElementById('startTutorialView');
          if (tutView) {
            const hdr = tutView.querySelector('.aaa-sub-header');
            if (hdr) {
              let summary = hdr.querySelector('#tutMasteryBadge');
              if (done.size > 0) {
                if (!summary) {
                  summary = document.createElement('span');
                  summary.id = 'tutMasteryBadge';
                  hdr.appendChild(summary);
                }
                const allDone = done.size >= 4;
                summary.className = allDone
                  ? 'px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-200 text-[10px] font-extrabold uppercase tracking-wider'
                  : 'px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider';
                summary.textContent = allDone ? '★ Academy Graduate (4/4)' : `✓ ${done.size}/4 Acts Cleared`;
              } else if (summary) {
                summary.remove();
              }
            }
          }
        };

        syncRootMenuStatus();
        if (target === 'tutorial' || target === 'root') syncTutorialCompletionUI();
        if (target === 'practice' || target === 'spectator') syncStartSelectionUI();
        if (target === 'createprofile') renderCreateProfileView();
        if (target === 'options') syncStartOptionsView();
        if (target === 'continue' && typeof window.__renderResumeModeSubmenu === 'function') window.__renderResumeModeSubmenu();
        if (target === 'campaign') renderCampaignView();
        if (target === 'tournament') renderTournamentView();
        if (typeof BGM !== 'undefined' && typeof BGM.setMode === 'function') {
          if (target === 'tutorial') {
            BGM.setMode('tutorial_ionian');
          } else if (BGM.context === 'menu' && BGM.mode === 'tutorial_ionian') {
            BGM.setMode('menu_lydian');
          }
        }
      };
      window.__setStartMenuView = setStartMenuView;

      const INTRO_BRIEF_KEY = 'td_intro_brief_seen';
      const hasSeenIntroBrief = () => {
        try { return localStorage.getItem(INTRO_BRIEF_KEY) === '1'; } catch (e) { return false; }
      };
      const markIntroBriefSeen = () => {
        try {
          if (typeof window.tdSafeStorageSet === 'function') window.tdSafeStorageSet(INTRO_BRIEF_KEY, '1');
          else localStorage.setItem(INTRO_BRIEF_KEY, '1');
        } catch (e) {}
      };

      document.getElementById('titleStartBtn').onclick = () => {
        SFX.play('stone');
        if (!SaveManager.hasCreatedProfile()) {
          setStartMenuView('createprofile');
          return;
        }
        if (!hasCompletedMicroDuel() && !hasSeenIntroBrief()) {
          showOnboardingWelcomeFlow(0);
          return;
        }
        setStartMenuView('root');
      };

      const introStartTutBtn = document.getElementById('introStartTutorialBtn');
      if (introStartTutBtn) {
        introStartTutBtn.onclick = () => {
          SFX.play('stone');
          markIntroBriefSeen();
          startTutorial(1);
        };
      }
      const introSkipBtn = document.getElementById('introSkipToMenuBtn');
      if (introSkipBtn) {
        introSkipBtn.onclick = () => {
          SFX.play('click');
          markIntroBriefSeen();
          setStartMenuView('root');
        };
      }

      const submitCreateProfile = () => {
        const inp = document.getElementById('createProfileNameInput');
        const nameVal = inp ? inp.value : '';
        if (!String(nameVal || '').trim()) {
          syncCreateProfileForm();
          return;
        }
        SFX.play('stone');
        const res = SaveManager.createProfile(nameVal);
        if (res.ok) {
          markIntroBriefSeen();
          setStartMenuView('root');
          showToast(res.alreadyCreated ? `Welcome back, ${res.profile.name}!` : `Welcome, ${res.profile.name}!`, 'ok');
        } else {
          showToast(res.error || 'Please enter a player name.', 'err');
        }
      };

      const createInp = document.getElementById('createProfileNameInput');
      if (createInp) {
        createInp.addEventListener('input', syncCreateProfileForm);
        createInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitCreateProfile();
          }
        });
      }
      document.getElementById('createProfileConfirmBtn').onclick = submitCreateProfile;

      const renderResumeModeSubmenu = () => {
        const cont = document.getElementById('continueListContainer');
        if (!cont) return;
        const slotId = SaveManager.getActiveSlot();
        const slot = SaveManager.getSlotSummaries()[0] || {};
        const byMode = { ...(slot.savedByMode || {}) };
        const prog = SaveManager.getSlotProgression(slotId);
        const activeBracket = (prog && prog.tournaments && prog.tournaments.activeBracket && prog.tournaments.activeBracket.status === 'active');
        const modes = [
          { key: 'vscomp', title: 'Practice', color: 'cyan', desc: 'Single-player AI match' },
          { key: 'pvp', title: '2P Local', color: 'purple', desc: 'Pass-and-play local match' },
          { key: 'campaign', title: 'Campaign', color: 'amber', desc: 'Ranked ladder progression', fallbackView: 'campaign' },
          { key: 'tournament', title: 'Tournament', color: 'fuchsia', desc: activeBracket ? 'Active bracket ready' : 'Single-elimination Cups', fallbackView: 'tournament' }
        ];
        if (byMode.gauntlet && SaveManager.isValidSavedMatch(byMode.gauntlet.gameState) && !byMode.gauntlet.gameState.winner) {
          modes.push({ key: 'gauntlet', title: 'Elite Gauntlet', color: 'amber', desc: 'Solo boss rush' });
        }
        if (byMode.ranked_ladder && SaveManager.isValidSavedMatch(byMode.ranked_ladder.gameState) && !byMode.ranked_ladder.gameState.winner) {
          modes.push({ key: 'ranked_ladder', title: 'Ranked Ladder', color: 'emerald', desc: 'Live Elo match' });
        }
        cont.innerHTML = modes.map(m => {
          const entry = byMode[m.key];
          const hasMatch = !!(entry && SaveManager.isValidSavedMatch(entry.gameState) && !entry.gameState.winner);
          const sub = hasMatch
            ? `Round ${entry.gameState.round || 1} &bull; Saved match`
            : (m.fallbackView ? (m.key === 'tournament' && activeBracket ? 'Active bracket in progress' : 'Open ladder hub') : 'No saved match');
          const dis = !hasMatch && !m.fallbackView;
          return `<button type="button" data-resume-mode="${m.key}" class="resume-mode-card text-left p-4 rounded-xl border border-${m.color}-400/${dis ? '20' : '50'} bg-${m.color}-500/${dis ? '5' : '10'} hover:bg-${m.color}-500/20 transition flex items-center justify-between gap-2 ${dis ? 'opacity-45 cursor-not-allowed' : ''}" ${dis ? 'disabled' : ''}>
            <div class="min-w-0">
              <div class="font-extrabold text-sm text-${m.color}-300">${m.title}</div>
              <div class="text-[11px] text-slate-300 mt-0.5 truncate">${sub}</div>
            </div>
            <span class="text-${m.color}-300 text-lg font-bold shrink-0">&rsaquo;</span>
          </button>`;
        }).join('');
        cont.querySelectorAll('.resume-mode-card').forEach(btn => {
          btn.onclick = () => {
            const mk = btn.dataset.resumeMode;
            const entry = byMode[mk];
            if (entry && SaveManager.isValidSavedMatch(entry.gameState) && !entry.gameState.winner) {
              SFX.play('stone');
              const res = SaveManager.loadFromSlot(slotId, mk);
              if (res.ok) showToast(`Resumed ${modes.find(x => x.key === mk).title}`, 'ok');
              else showToast(res.error || 'Could not load saved match.', 'err');
              return;
            }
            if (mk === 'campaign') { SFX.play('click'); setStartMenuView('campaign'); }
            else if (mk === 'tournament') { SFX.play('click'); setStartMenuView('tournament'); }
          };
        });
      };
      window.__renderResumeModeSubmenu = renderResumeModeSubmenu;

      const rootVsBtn = document.getElementById('rootVsComputerBtn');
      if (rootVsBtn) rootVsBtn.onclick = () => {
        SFX.play('click');
        setStartMenuView('practice');
      };
      const rootPvpBtn = document.getElementById('rootPvpBtn');
      if (rootPvpBtn) rootPvpBtn.onclick = () => {
        SFX.play('stone');
        document.getElementById('startMenuOverlay')?.classList.add('hidden');
        document.getElementById('quitOverlay')?.classList.add('hidden');
        initGame(false, 'easy');
      };
      const rootCampBtn = document.getElementById('rootCampaignBtn');
      if (rootCampBtn) rootCampBtn.onclick = () => { SFX.play('click'); setStartMenuView('campaign'); };
      const rootTournBtn = document.getElementById('rootTournamentBtn');
      if (rootTournBtn) rootTournBtn.onclick = () => { SFX.play('click'); setStartMenuView('tournament'); };
      const rootAiBtn = document.getElementById('rootAiVsAiBtn');
      if (rootAiBtn) rootAiBtn.onclick = () => {
        SFX.play('click');
        setStartMenuView('spectator');
      };
      const tutSubBtn = document.getElementById('menuTutorialSubBtn');
      if (tutSubBtn) tutSubBtn.onclick = () => { SFX.play('click'); setStartMenuView('tutorial'); };
      const tutBackBtn = document.getElementById('tutorialBackBtn');
      if (tutBackBtn) tutBackBtn.onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      const fieldManualMenuBtn = document.getElementById('menuFieldManualBtn');
      if (fieldManualMenuBtn) fieldManualMenuBtn.onclick = () => { SFX.play('click'); if (typeof showRulesModal === 'function') showRulesModal(); };
      document.getElementById('menuContinueBtn').onclick = () => { SFX.play('click'); setStartMenuView('continue'); };
      const contBackBtn = document.getElementById('continueBackBtn');
      if (contBackBtn) contBackBtn.onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      const gmBtn = document.getElementById('menuGuidedMatchBtn');
      if (gmBtn) gmBtn.onclick = () => {
        if (typeof SFX !== 'undefined') SFX.play('click');
        if (!safeReadFlag(GUIDED_MATCH_DONE_KEY)) startRookieMatch();
        else startGuidedMatch();
      };
      const starterGuidedBtn = document.getElementById('starterGuidedMatchBtn');
      if (starterGuidedBtn) starterGuidedBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('stone'); startRookieMatch(); };
      const starterQuickTutBtn = document.getElementById('starterQuickTutorialBtn');
      if (starterQuickTutBtn) starterQuickTutBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('stone'); startTutorial(1); };
      const starterPracticeBtn = document.getElementById('starterPracticeMatchBtn');
      if (starterPracticeBtn) starterPracticeBtn.onclick = () => { if (typeof SFX !== 'undefined') SFX.play('click'); setStartMenuView('practice'); };
      const advDrawerToggleBtn = document.getElementById('advancedDrawerToggleBtn');
      if (advDrawerToggleBtn) {
        advDrawerToggleBtn.onclick = () => {
          if (typeof SFX !== 'undefined') SFX.play('click');
          advancedDrawerExpanded = !advancedDrawerExpanded;
          syncProgressiveMainMenu();
        };
      }
      const progShowAllBtn = document.getElementById('progressiveShowAllBtn');
      if (progShowAllBtn) {
        progShowAllBtn.onclick = () => {
          if (typeof SFX !== 'undefined') SFX.play('stone');
          safeWriteFlag(PROGRESSIVE_SHOW_ALL_KEY, true);
          syncProgressiveMainMenu();
          if (typeof showToast === 'function') showToast('All arena modes unlocked in Main Menu.', 'ok');
        };
      }
      const gMin = document.getElementById('guidedMinBtn');
      if (gMin) gMin.onclick = () => { if (G) { G.guidedMinimized = !G.guidedMinimized; renderGuidedOverlay(); } };
      const gWhy = document.getElementById('guidedWhyBtn');
      if (gWhy) gWhy.onclick = () => { if (G) { G.guidedShowWhy = !G.guidedShowWhy; renderGuidedOverlay(); } };
      const gSkip = document.getElementById('guidedSkipBtn');
      if (gSkip) gSkip.onclick = () => { if (G) { G.isGuidedMatch = false; renderGuidedOverlay(); } };
      const gNext = document.getElementById('guidedNextBtn');
      if (gNext) gNext.onclick = () => {
        if (!G) return;
        if ((G.guidedBeat || 0) >= GUIDED_BEATS.length - 1) G.isGuidedMatch = false;
        else { G.guidedBeat = (G.guidedBeat || 0) + 1; G.guidedShowWhy = false; }
        renderGuidedOverlay();
      };
      document.getElementById('menuTutorialBtn').onclick = () => startTutorial(1);
      const _tutP2Btn = document.getElementById('menuTutorialPart2Btn');
      if (_tutP2Btn) _tutP2Btn.onclick = () => startTutorial(2);
      const _tutP3Btn = document.getElementById('menuTutorialPart3Btn');
      if (_tutP3Btn) _tutP3Btn.onclick = () => startTutorial(3);
      const _tutP4Btn = document.getElementById('menuTutorialPart4Btn');
      if (_tutP4Btn) _tutP4Btn.onclick = () => startTutorial(4);
      document.getElementById('menuOptionsBtn').onclick = () => {
        SFX.play('click');
        setStartMenuView('options');
      };
      document.getElementById('practiceBackBtn').onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      document.getElementById('spectatorBackBtn').onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      document.getElementById('optionsBackBtn').onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      document.getElementById('campaignBackBtn').onclick = () => { SFX.play('click'); setStartMenuView('root'); };
      document.getElementById('tournamentBackBtn').onclick = () => { SFX.play('click'); setStartMenuView('root'); };

      document.getElementById('startOptSoundBtn').onclick = () => {
        SFX.enabled = !SFX.enabled;
        SFX.savePrefs();
        syncStartOptionsView();
        SFX.play('click');
      };
      document.getElementById('startOptMusicBtn').onclick = () => {
        BGM.enabled = !BGM.enabled;
        SFX.savePrefs();
        if (BGM.enabled) BGM.start(); else BGM.stop();
        syncStartOptionsView();
        SFX.play('click');
      };
      const smVol = document.getElementById('startOptMasterVol');
      const sbVol = document.getElementById('startOptBgmVol');
      const ssVol = document.getElementById('startOptSfxVol');
      if (smVol) smVol.oninput = () => {
        SFX.masterVol = Number(smVol.value) / 100;
        const lbl = document.getElementById('startOptMasterVolVal');
        if (lbl) lbl.textContent = `${smVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      if (sbVol) sbVol.oninput = () => {
        BGM.volume = Number(sbVol.value) / 100;
        const lbl = document.getElementById('startOptBgmVolVal');
        if (lbl) lbl.textContent = `${sbVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      if (ssVol) ssVol.oninput = () => {
        SFX.sfxVol = Number(ssVol.value) / 100;
        const lbl = document.getElementById('startOptSfxVolVal');
        if (lbl) lbl.textContent = `${ssVol.value}%`;
        SFX.init(); SFX.applyGains(); SFX.savePrefs();
      };
      document.getElementById('startOptFullscreenBtn').onclick = () => {
        SFX.play('click');
        toggleAppFullscreen().then(syncStartOptionsView);
      };
      const startUiModeBtn = document.getElementById('startOptUiModeBtn');
      if (startUiModeBtn) {
        startUiModeBtn.onclick = () => {
          SFX.play('click');
          applyUiMode(document.body.classList.contains('mobile-mode') ? 'desktop' : 'mobile');
          syncStartOptionsView();
        };
      }
      const startDuelHintBtn = document.getElementById('startOptDuelHintBtn');
      if (startDuelHintBtn) {
        startDuelHintBtn.onclick = () => {
          SFX.play('click');
          cycleDuelCoachHintPref();
          syncStartOptionsView();
        };
      }
      const startRookieHudBtn = document.getElementById('startOptRookieHudBtn');
      if (startRookieHudBtn) {
        startRookieHudBtn.onclick = () => {
          SFX.play('click');
          toggleRookieHud();
          syncStartOptionsView();
        };
      }

      document.getElementById('startRulesBtn').onclick = showRulesModal;
      const startOptBackupBtn = document.getElementById('startOptBackupBtn');
      if (startOptBackupBtn) {
        startOptBackupBtn.onclick = () => {
          SFX.play('click');
          if (window.SaveBackup && typeof window.SaveBackup.openModal === 'function') {
            window.SaveBackup.openModal();
          }
        };
      }
      const startOptResetProgressBtn = document.getElementById('startOptResetProgressBtn');
      if (startOptResetProgressBtn) {
        startOptResetProgressBtn.onclick = () => {
          SFX.play('click');
          showModal(`
            <div class="space-y-4 text-center">
              <h3 class="text-xl font-extrabold text-rose-300">Restart Progress?</h3>
              <p class="text-sm sm:text-base text-slate-200 leading-relaxed">Are you sure you want to delete all saved progress?</p>
              <p class="text-xs text-slate-400">This clears your profile, Campaign rank, Tournament trophies, Gauntlet, Ranked Ladder, unlocked opponents, and all saved matches.</p>
              <div class="grid grid-cols-2 gap-3 pt-2">
                <button id="cancelResetProgressBtn" type="button" data-action="cancel" class="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-slate-200">Cancel</button>
                <button id="confirmResetProgressBtn" type="button" class="px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-extrabold text-white shadow">Delete Progress</button>
              </div>
            </div>
          `, { forceOverride: true });
          const cancelResetBtn = document.getElementById('cancelResetProgressBtn');
          const confirmResetBtn = document.getElementById('confirmResetProgressBtn');
          if (cancelResetBtn) cancelResetBtn.onclick = () => {
            SFX.play('click');
            closeModal();
          };
          if (confirmResetBtn) confirmResetBtn.onclick = () => {
            if (SaveManager && typeof SaveManager.clearAllData === 'function') {
              SaveManager.clearAllData();
            }
            safeWriteFlag(PROGRESSIVE_SHOW_ALL_KEY, false);
            safeWriteFlag(GUIDED_MATCH_DONE_KEY, false);
            try { localStorage.removeItem(ROOKIE_HUD_PREF_KEY); localStorage.removeItem(THREAT_OVERLAY_PREF_KEY); } catch (e) {}
            try { localStorage.removeItem(INTRO_BRIEF_KEY); } catch (e) {}
            advancedDrawerExpanded = false;
            secretBossUnlocked = false;
            if (typeof selectedMenuMode !== 'undefined' && selectedMenuVsAI && selectedMenuMode !== 'aivsai' && selectedMenuMode !== 'pvp') {
              selectedMenuMode = 'easy';
            }
            if (typeof window.__applyVsCompProgressionUI === 'function') window.__applyVsCompProgressionUI();
            if (typeof syncStartSelectionUI === 'function') {
              try { syncStartSelectionUI(); } catch (e) {}
            }
            if (typeof renderCampaignView === 'function') {
              try { renderCampaignView(); } catch (e) {}
            }
            if (typeof renderTournamentView === 'function') {
              try { renderTournamentView(); } catch (e) {}
            }
            if (window.GauntletMode && typeof window.GauntletMode.syncBadge === 'function') {
              try { window.GauntletMode.syncBadge(); } catch (e) {}
            }
            if (window.RankedLadder && typeof window.RankedLadder.syncRootBadge === 'function') {
              try { window.RankedLadder.syncRootBadge(); } catch (e) {}
            }
            const _labStarsEl = document.getElementById('tdMenuLabStars');
            if (_labStarsEl) _labStarsEl.textContent = '0★';
            syncRootMenuStatus();
            closeModal();
            setStartMenuView('createprofile');
            SFX.play('stone');
            showToast('All saved data deleted.', 'ok');
          };
        };
      }
      document.getElementById('quitReturnBtn').onclick = () => showStartMenu('root');
      setStartMenuView('title');
      document.getElementById('tutPrevBtn').onclick = () => {
        if (!G || !G.isTutorial || G.tutorialStep <= 0) return;
        SFX.play('click');
        setTutorialStep(G.tutorialStep - 1);
      };
      document.getElementById('tutNextBtn').onclick = () => {
        if (!G || !G.isTutorial) return;
        SFX.play('click');
        if (G.tutorialStep >= getTutorialSteps().length - 1) {
          finishTutorialModal();
        } else {
          setTutorialStep(G.tutorialStep + 1);
        }
      };
      document.getElementById('tutExitBtn').onclick = () => {
        SFX.play('click');
        if (G && G.tutorialAdvanceTimer) { clearTimeout(G.tutorialAdvanceTimer); G.tutorialAdvanceTimer = null; }
        if (G && G.tutorialDefendTimer) { clearTimeout(G.tutorialDefendTimer); G.tutorialDefendTimer = null; }
        clearAITimer();
        CombatFX.clearDuelTracer();
        if (G) {
          G.isTutorial = false;
          G.tutorialAdvancing = false;
          G.tutorialStepComplete = false;
          G.actionMode = null;
          G.selectedBoardItem = null;
          G.selectedPlatformId = null;
          G.radialSubmenu = null;
        }
        clearTutorialHudFocus();
        const tb = document.getElementById('tutorialBanner');
        if (tb) tb.classList.add('hidden');
        showStartMenu('root');
      };

      const fmBtn = document.getElementById('floatingMenuBtn');
      if (fmBtn) {
        fmBtn.onclick = (e) => {
          e.stopPropagation();
          SFX.play('click');
          showOptionsModal();
        };
      }
      const _startResetHints = document.getElementById('startOptResetHintsBtn');
      if (_startResetHints) _startResetHints.onclick = () => { SFX.play('click'); resetTutorialHintsPref(); };
      const _startResetOnb = document.getElementById('startOptResetOnboardingBtn');
      if (_startResetOnb) _startResetOnb.onclick = () => { SFX.play('click'); resetOnboardingProgressPref(); };
      const _threatBtn = document.getElementById('threatOverlayBtn');
      if (_threatBtn) {
        _threatBtn.onclick = (e) => {
          e.stopPropagation();
          toggleThreatOverlay();
        };
        syncThreatToggleBtn();
      }
      const _undoBtn = document.getElementById('undoStepBtn');
      if (_undoBtn) {
        _undoBtn.onclick = (e) => {
          e.stopPropagation();
          performPracticeUndo();
        };
      }
      const _sbBtn = document.getElementById('stepBackBtn');
      if (_sbBtn) _sbBtn.onclick = () => {
        if (!G || !G.actionMode) return;
        const m = G.actionMode;
        SFX.play('click');
        if (m.type === 'telepathrow_target') {
          CombatFX.clearDuelTracer('telepathrow');
          if (!m.fromOrbit) {
            G.actionMode = { type: 'telepathrow_pick_node', forceEP: m.forceEP };
            render();
          } else {
            G.actionMode = null;
            render();
            const ap = G.players && G.players[G.activePlayer];
            if (ap && typeof openTelepathrowModal === 'function') openTelepathrowModal(ap);
          }
          return;
        }
        if (m.type === 'summon_orient') {
          G.actionMode = { type: 'summon', bp: m.bp, bayId: m.bayId };
          render();
          return;
        }
        if (m.type === 'mortar' || m.type === 'attack' || m.type === 'move_platform' || m.type === 'obliteration_beam' || m.type === 'pds' || (m.type === 'blitz' && !m.moved)) {
          G.actionMode = null;
          G.selectedPlatformId = m.platId || null;
          if (m.platId) G.selectedBoardItem = { type: 'platform', id: m.platId };
          render();
          return;
        }
        if (m.type === 'move_hero') {
          const ap = G.players && G.players[G.activePlayer];
          G.actionMode = null;
          if (ap && ap.hero) G.selectedBoardItem = { type: 'hero', pid: ap.id, row: ap.hero.row, col: ap.hero.col };
          render();
          return;
        }
        if (m.type === 'summon' || m.type === 'telepathrow_pick_node') {
          G.actionMode = null;
          render();
        }
      };
      document.getElementById('cancelActionBtn').onclick = () => {
        if (G && G.actionMode && G.actionMode.type === 'blitz' && G.actionMode.moved) {
          addLog('Blitz follow-up attack cancelled.', 'text-slate-400');
          endActionTurn();
          return;
        }
        G.actionMode = null;
        if (G && isPendingHangarLaunch(G.activePlayer)) {
          const lp = G.platforms.find(x => x.id === G.pendingHangarLaunch.platId);
          if (lp) {
            G.radialSubmenu = null;
            G.selectedPlatformId = lp.id;
            G.selectedBoardItem = { type: 'platform', id: lp.id, row: lp.row, col: lp.col };
          }
        }
        CombatFX.clearDuelTracer('telepathrow');
        render();
      };
      const rRot = document.getElementById('rectRotateBtn');
      const rConf = document.getElementById('rectConfirmBtn');
      const rCanc = document.getElementById('rectCancelBtn');
      if (rRot) rRot.onclick = () => {
        if (!G || !G.actionMode || G.actionMode.type !== 'summon_orient') return;
        G.actionMode.dirIdx = (G.actionMode.dirIdx + 1) % G.actionMode.dirs.length;
        SFX.play('click');
        render();
      };
      if (rConf) rConf.onclick = () => {
        if (!G || !G.actionMode || G.actionMode.type !== 'summon_orient') return;
        const m = G.actionMode;
        const p = G.players[G.activePlayer];
        const bay = p.dock.find(b => b.id === m.bayId && b.status === 'equipped' && b.blueprint);
        if (!bay || p.energyPool < m.cost) return;
        spendEP(p, m.cost);
        summonFromDockBay(p, bay, m.r, m.c, m.dirs[m.dirIdx]);
        SFX.play('stone');
        addLog(`${p.name} summoned ${m.bp.name} at (${m.r + 1},${m.c + 1}) for ${m.cost} EP.`, 'text-emerald-300');
        endActionTurn();
      };
      if (rCanc) rCanc.onclick = () => {
        if (!G || !G.actionMode || G.actionMode.type !== 'summon_orient') return;
        G.actionMode = { type: 'summon', bp: G.actionMode.bp, bayId: G.actionMode.bayId };
        SFX.play('click');
        render();
      };
      document.getElementById('passTurnBtn').onclick = (e) => { e.stopPropagation(); SFX.play('click'); openEndTurnSmartMenu(e.currentTarget, false); };

      G = {
        vsAI: true, aiLevel: 'easy', round: 1, initiative: 1, activePlayer: 1,
        players: { 1: createPlayer(1, 'Player 1', false), 2: createPlayer(2, 'Easy AI', true) },
        nodes: {}, platforms: [], nextPlatId: 1,
        actionMode: null, selectedUnitId: null, selectedBoardItem: null, log: [], winner: null
      };
      BGM.setMode('menu');
      BGM.start();
      const unlockEvents = ['mousedown', 'mouseup', 'click', 'touchend', 'touchstart', 'keydown'];
      const unlockAudio = () => {
        if (SFX.ctx && SFX.ctx.state === 'running') {
          if (BGM.enabled && !BGM.playing) BGM.start();
          return;
        }
        SFX.init();
        if (SFX.ctx && SFX.ctx.state === 'suspended') {
          SFX.ctx.resume().then(() => {
            if (SFX.ctx && SFX.ctx.state === 'running') {
              if (BGM.enabled) {
                if (!BGM.playing) BGM.start();
                else BGM.scheduleAhead(1.6);
              }
            }
          }).catch(() => {});
        } else if (SFX.ctx && SFX.ctx.state === 'running') {
          if (BGM.enabled) {
            if (!BGM.playing) BGM.start();
            else BGM.scheduleAhead(1.6);
          }
        }
      };
      unlockEvents.forEach(ev => document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));
      document.addEventListener('pointerdown', (e) => {
        const m = document.getElementById('resourceSmartMenu');
        if (m && !m.classList.contains('hidden') && !m.contains(e.target) && !e.target.closest('.res-smart-btn') && !e.target.closest('.mob-res-btn') && !e.target.closest('.end-turn-smart-btn')) {
          closeResourceSmartMenu();
        }
        if (G && !G.winner && !G.pendingReaction && !isPendingHangarLaunch(G.activePlayer)) {
          const hasOpen = !!(G.selectedBoardItem || G.radialSubmenu || G.actionMode);
          if (hasOpen && !e.target.closest('#modalBackdrop') && !e.target.closest('#radialMenu') && !e.target.closest('.smart-menu-card') && !e.target.closest('#gridBoard') && !e.target.closest('#resourceSmartMenu') && !e.target.closest('.sb-sum-btn') && !e.target.closest('.sb-eq-btn') && !e.target.closest('#stepBackBtn')) {
            if (G.actionMode && G.actionMode.type === 'blitz' && G.actionMode.moved) return;
            G.selectedBoardItem = null;
            G.selectedPlatformId = null;
            G.radialSubmenu = null;
            G.actionMode = null;
            if (typeof CombatFX !== 'undefined' && CombatFX.clearDuelTracer) CombatFX.clearDuelTracer('telepathrow');
            render();
          }
        }
      });
      render();
      if (!EngineBridge.headless && typeof SaveManager !== 'undefined' && !hasCompletedMicroDuel()) {
        showFirstLaunchTitleScreen();
      }
    }
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
      } else {
        initApp();
      }
    }

;
  (function applyPolishPass() {
    // -----------------------------------------------------------------
    // A. Floating Micro-Toasts (non-blocking HUD feedback)
    // -----------------------------------------------------------------
    function ensureToastHost() {
      let host = document.getElementById('microToastHost');
      if (!host && document.body) {
        host = document.createElement('div');
        host.id = 'microToastHost';
        document.body.appendChild(host);
      }
      return host;
    }

    const _recentMicroToasts = new Map();
    function showMicroToast(message, tone = 'cyan') {
      try {
        if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) return;
        const sm = document.getElementById('startMenuOverlay');
        const cine = document.getElementById('aaaCinematicOverlay');
        const msg = String(message || '').trim();
        if (!msg) return;
        const isTurnPill = /^Round \d+\s+[—-]\s+/i.test(msg);
        const isAmbientGain = /^(\+1 EP|Orbit \+1)/i.test(msg);
        if ((isTurnPill || isAmbientGain) && ((sm && !sm.classList.contains('hidden')) || (cine && !cine.classList.contains('hidden')))) {
          return;
        }
        const host = ensureToastHost();
        if (!host) return;
        const now = Date.now();
        const prevTs = _recentMicroToasts.get(msg) || 0;
        if (now - prevTs < 900) return;
        _recentMicroToasts.set(msg, now);
        if (_recentMicroToasts.size > 24) {
          for (const [k, ts] of _recentMicroToasts.entries()) {
            if (now - ts > 2500) _recentMicroToasts.delete(k);
          }
        }
        if (isTurnPill) {
          const existingTurn = host.querySelector('.micro-toast[data-toast-kind="turn"]');
          if (existingTurn) {
            existingTurn.className = `micro-toast toast-${tone}`;
            existingTurn.textContent = msg;
            clearTimeout(existingTurn._tdTimer);
            existingTurn._tdTimer = setTimeout(() => { if (existingTurn.parentNode) existingTurn.parentNode.removeChild(existingTurn); }, 1650);
            return;
          }
        }
        // Cap visible stack strictly to 2 pills so turn transitions never pile onto the board
        while (host.children.length >= 2) host.removeChild(host.firstChild);
        const el = document.createElement('div');
        el.className = `micro-toast toast-${tone}`;
        if (isTurnPill) el.dataset.toastKind = 'turn';
        el.textContent = msg;
        host.appendChild(el);
        el._tdTimer = setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1650);
      } catch (e) {}
    }
    window.showMicroToast = showMicroToast;

    // -----------------------------------------------------------------
    // A2. Global Last-Action Highlight Helper
    // -----------------------------------------------------------------
    function setLastActionHighlight(kind, fromCell, toCell, owner) {
      try {
        if (typeof G === 'undefined' || !G) return;
        G.lastActionHighlight = {
          kind: kind || 'move',
          from: fromCell && typeof fromCell.r === 'number' ? { r: fromCell.r, c: fromCell.c } : null,
          to: toCell && typeof toCell.r === 'number' ? { r: toCell.r, c: toCell.c } : null,
          owner: owner || G.activePlayer || 1,
          round: G.round || 1,
          ts: Date.now()
        };
      } catch (e) {}
    }
    window.setLastActionHighlight = setLastActionHighlight;

    // -----------------------------------------------------------------
    // B. Spawn / Move CSS Ghost Trails
    // -----------------------------------------------------------------
    const _prevTokenPositions = new Map(); // id -> { r, c, owner, rect }
    function spawnGhostAtRect(rect, owner) {
      if (!rect || !document.body) return;
      if (rect.width === 0 || rect.height === 0) return;
      const ghost = document.createElement('div');
      ghost.className = `fx-ghost-trail owner-${owner || 1}`;
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      document.body.appendChild(ghost);
      setTimeout(() => { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 440);
    }

    function trackTokenTrails() {
      try {
        const tokens = document.querySelectorAll('.platform-token[data-id], .platform-token[data-uid], .rect-unified[data-id], .hero-badge[data-id]');
        const currentIds = new Set();
        tokens.forEach((el) => {
          const id = el.getAttribute('data-id') || el.getAttribute('data-uid');
          if (!id) return;
          currentIds.add(id);
          const cell = el.closest('.cell');
          const r = el.getAttribute('data-r') ?? (cell ? cell.getAttribute('data-r') : '');
          const c = el.getAttribute('data-c') ?? (cell ? cell.getAttribute('data-c') : '');
          const owner = el.classList.contains('p2-unit') || el.classList.contains('hero-p2') || el.classList.contains('p2') || el.getAttribute('data-owner') === '2' ? 2 : 1;
          const rect = el.getBoundingClientRect();
          const prev = _prevTokenPositions.get(id);
          if (!prev) {
            // Newly spawned unit pop-in (skip if core engine already applied anim-summon/anim-move)
            if (!el.classList.contains('anim-summon') && !el.classList.contains('anim-move')) {
              el.classList.add('fx-spawn-pop');
              setTimeout(() => el.classList.remove('fx-spawn-pop'), 260);
            }
          } else if ((r !== '' && c !== '') && (prev.r !== r || prev.c !== c)) {
            // Unit moved across cells -> leave fading ghost at old spot
            spawnGhostAtRect(prev.rect, owner);
          }
          _prevTokenPositions.set(id, { r, c, owner, rect });
        });
        for (const oldId of Array.from(_prevTokenPositions.keys())) {
          if (!currentIds.has(oldId)) _prevTokenPositions.delete(oldId);
        }
      } catch (e) {}
    }

    // -----------------------------------------------------------------
    // B2. Exact Board Viewport Fit (prevents top/bottom edge crowding)
    // -----------------------------------------------------------------
    let _lastBoardFitW = 0;
    function syncBoardViewportFit(force) {
      try {
        if (typeof document === 'undefined') return;
        const scrollArea = document.getElementById('boardScrollArea');
        const wrap = scrollArea ? scrollArea.querySelector('.board-wrap') : null;
        if (!scrollArea || !wrap) return;
        const isMob = document.body.classList.contains('mobile-mode');
        const areaH = scrollArea.clientHeight;
        if (!areaH || areaH < 120) return;
        // On ultra-short landscape phones (<264px height), keep scroll fallback so cells stay >= 54px
        if (isMob && window.innerHeight <= 540 && window.innerWidth > window.innerHeight) {
          wrap.style.maxWidth = '';
          _lastBoardFitW = 0;
          return;
        }
        const reserve = isMob ? 34 : 28;
        const availH = Math.max(180, areaH - reserve);
        const maxW = isMob ? Math.min(Math.max(180, scrollArea.clientWidth - 12), 368) : 316;
        const targetW = Math.floor(Math.min(maxW, availH * (4 / 6)));
        if (targetW >= 140 && (force || !_lastBoardFitW || Math.abs(targetW - _lastBoardFitW) >= 4)) {
          _lastBoardFitW = targetW;
          wrap.style.maxWidth = `${targetW}px`;
        }
      } catch (e) {}
    }
    window.syncBoardViewportFit = syncBoardViewportFit;
    window.addEventListener('resize', () => {
      try { syncBoardViewportFit(true); } catch (e) {}
    });
    if (typeof ResizeObserver !== 'undefined') {
      const _roInit = () => {
        const area = document.getElementById('boardScrollArea');
        if (area) {
          const ro = new ResizeObserver(() => syncBoardViewportFit());
          ro.observe(area);
        }
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _roInit);
      else _roInit();
    }

    // -----------------------------------------------------------------
    // C. Subtle Keyboard Shortcut Legend
    // -----------------------------------------------------------------
    const UI_MODE_PREF_KEY = 'telepaduells_ui_mode_pref';

    function ensureHotkeyHint() {
      if (document.getElementById('hotkeyHintBar') || !document.body) return;
      const bar = document.createElement('div');
      bar.id = 'hotkeyHintBar';
      bar.className = 'hidden';
      bar.innerHTML = '<span><kbd>Space</kbd> End Turn</span><span><kbd>Esc</kbd> Cancel</span><span><kbd>M</kbd> Mute</span>';
      document.body.appendChild(bar);
    }

    function isAnyBlockingOverlayOpen() {
      const ids = [
        'startMenuOverlay',
        'modalBackdrop',
        'quitOverlay',
        'aaaCinematicOverlay',
        'duelRevealOverlay',
        'guidedOverlay',
        'tutorialBanner',
        'spectatorBar'
      ];
      for (let i = 0; i < ids.length; i++) {
        const el = document.getElementById(ids[i]);
        if (el && !el.classList.contains('hidden')) return true;
      }
      const tdLab = document.getElementById('tdLabOverlay');
      if (tdLab && tdLab.classList.contains('is-open')) return true;
      return false;
    }

    function syncHotkeyBarVisibility() {
      try {
        ensureHotkeyHint();
        const bar = document.getElementById('hotkeyHintBar');
        const hasActiveMatch = (
          typeof G !== 'undefined' && G && !G.winner &&
          !G.isTutorial && !G.isGuidedMatch && !G.aiVsAI && !G.rankedSpectate &&
          !(typeof UIState !== 'undefined' && (UIState.menuPaused || UIState.introPaused)) &&
          !isAnyBlockingOverlayOpen() &&
          !document.body.classList.contains('mobile-mode') &&
          window.innerWidth >= 720
        );
        document.body.classList.toggle('td-match-active', !!hasActiveMatch);
        if (bar) bar.classList.toggle('hidden', !hasActiveMatch);
      } catch (e) {}
    }
    window.tdSyncHotkeyBarVisibility = syncHotkeyBarVisibility;

    function clampResourceSmartMenu() {
      try {
        const m = document.getElementById('resourceSmartMenu');
        if (!m || m.classList.contains('hidden')) return;
        const rect = m.getBoundingClientRect();
        const mw = rect.width || m.offsetWidth || 210;
        const mh = rect.height || m.offsetHeight || 110;
        const isMob = document.body.classList.contains('mobile-mode');
        const safeBot = isMob ? 74 : 12;
        const maxLeft = Math.max(10, window.innerWidth - mw - 10);
        const maxTop = Math.max(10, window.innerHeight - safeBot - mh);
        const curLeft = Number.isFinite(parseFloat(m.style.left)) ? parseFloat(m.style.left) : rect.left;
        const curTop = Number.isFinite(parseFloat(m.style.top)) ? parseFloat(m.style.top) : rect.top;
        const clampedLeft = Math.max(10, Math.min(maxLeft, curLeft));
        const clampedTop = Math.max(10, Math.min(maxTop, curTop));
        if (Math.abs(clampedLeft - curLeft) > 0.5) m.style.left = `${Math.round(clampedLeft)}px`;
        if (Math.abs(clampedTop - curTop) > 0.5) m.style.top = `${Math.round(clampedTop)}px`;
      } catch (e) {}
    }
    window.tdClampResourceSmartMenu = clampResourceSmartMenu;

    function closeSmartMenuIfOverlayOpen() {
      try {
        const m = document.getElementById('resourceSmartMenu');
        if (!m || m.classList.contains('hidden')) return;
        const modalIds = ['modalBackdrop', 'startMenuOverlay', 'quitOverlay', 'aaaCinematicOverlay', 'duelRevealOverlay'];
        const shouldClose = modalIds.some(id => {
          const el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        }) || !!document.querySelector('#tdLabOverlay.is-open');
        if (shouldClose) {
          if (typeof closeResourceSmartMenu === 'function') closeResourceSmartMenu();
          else m.classList.add('hidden');
        }
      } catch (e) {}
    }

    function readSavedUiModePref() {
      try {
        const v = localStorage.getItem(UI_MODE_PREF_KEY);
        return (v === 'mobile' || v === 'desktop') ? v : null;
      } catch (e) { return null; }
    }

    function applyResponsiveUiMode(isInitial) {
      try {
        const savedPref = readSavedUiModePref();
        let targetMode = null;
        if (savedPref) {
          if (!isInitial) return;
          targetMode = savedPref;
        } else {
          targetMode = window.innerWidth < 900 ? 'mobile' : 'desktop';
        }
        const curIsMob = document.body.classList.contains('mobile-mode');
        const wantMob = targetMode === 'mobile';
        if (curIsMob !== wantMob) {
          if (typeof window.__applyUiMode === 'function') window.__applyUiMode(targetMode);
          else document.body.classList.toggle('mobile-mode', wantMob);
          syncBoardViewportFit(true);
          syncHotkeyBarVisibility();
        }
      } catch (e) {}
    }
    window.tdApplyResponsiveUiMode = applyResponsiveUiMode;

    // Record explicit manual layout toggle choices so auto-switch respects user intent
    document.addEventListener('click', (ev) => {
      try {
        const btn = ev.target && ev.target.closest ? ev.target.closest('#uiModeDeskBtn, #uiModeMobBtn, #startOptUiModeBtn, #optUiModeBtn') : null;
        if (!btn) return;
        let nextPref = null;
        if (btn.id === 'uiModeDeskBtn') nextPref = 'desktop';
        else if (btn.id === 'uiModeMobBtn') nextPref = 'mobile';
        else nextPref = document.body.classList.contains('mobile-mode') ? 'desktop' : 'mobile';
        if (nextPref && typeof window.tdSafeStorageSet === 'function') {
          window.tdSafeStorageSet(UI_MODE_PREF_KEY, nextPref);
        } else if (nextPref) {
          try { localStorage.setItem(UI_MODE_PREF_KEY, nextPref); } catch (e) {}
        }
        setTimeout(() => { syncBoardViewportFit(true); syncHotkeyBarVisibility(); }, 20);
      } catch (e) {}
    }, true);

    let _tdRespResizeTimer = null;
    const _onViewportResize = () => {
      clearTimeout(_tdRespResizeTimer);
      _tdRespResizeTimer = setTimeout(() => {
        applyResponsiveUiMode(false);
        clampResourceSmartMenu();
        syncHotkeyBarVisibility();
      }, 90);
    };
    window.addEventListener('resize', _onViewportResize);
    window.addEventListener('orientationchange', _onViewportResize);

    function wireOverlayObservers() {
      if (typeof MutationObserver === 'undefined') return;
      const ovObserver = new MutationObserver(() => {
        closeSmartMenuIfOverlayOpen();
        syncHotkeyBarVisibility();
      });
      ['startMenuOverlay', 'modalBackdrop', 'quitOverlay', 'tdLabOverlay', 'aaaCinematicOverlay', 'duelRevealOverlay', 'guidedOverlay', 'tutorialBanner', 'spectatorBar'].forEach((id) => {
        const el = document.getElementById(id);
        if (el && !el.__tdOvObs) {
          el.__tdOvObs = true;
          ovObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
        }
      });
      const rsm = document.getElementById('resourceSmartMenu');
      if (rsm && !rsm.__tdClampObs) {
        rsm.__tdClampObs = true;
        const rsmObserver = new MutationObserver(() => {
          if (!rsm.classList.contains('hidden')) {
            requestAnimationFrame(clampResourceSmartMenu);
          }
        });
        rsmObserver.observe(rsm, { attributes: true, attributeFilter: ['class'], childList: true });
      }
    }

    // -----------------------------------------------------------------
    // 1. Extend existing Web Audio SFX with crisp tactical cues
    // -----------------------------------------------------------------
    if (typeof SFX !== 'undefined' && typeof SFX.play === 'function') {
      TDHooks.onSfxPlay.push(function (type) {
        if (type === 'equip' || type === 'summon' || type === 'turn' || type === 'orbit_gain' || type === 'shield' || type === 'error') {
          if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) {
            EngineBridge.emit('sfx', type);
            return true;
          }
          if (type === 'orbit_gain') showMicroToast('Orbit +1', 'purple');
          this.runWhenReady(() => {
            const now = this.ctx.currentTime + 0.002;
            const out = this.getSfxOut();
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.connect(g);
            g.connect(out);
            this.cleanupOnEnd(o, [o, g]);

            if (type === 'equip') {
              o.type = 'triangle';
              o.frequency.setValueAtTime(290, now);
              o.frequency.exponentialRampToValueAtTime(520, now + 0.08);
              g.gain.setValueAtTime(0.09, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
              o.start(now); o.stop(now + 0.12);
            } else if (type === 'summon') {
              o.type = 'sawtooth';
              o.frequency.setValueAtTime(160, now);
              o.frequency.exponentialRampToValueAtTime(420, now + 0.14);
              g.gain.setValueAtTime(0.08, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
              o.start(now); o.stop(now + 0.19);
              this.playNoise(now, 0.09, 1200, 1.2, 0.05, out);
            } else if (type === 'turn') {
              o.type = 'sine';
              o.frequency.setValueAtTime(523.25, now);
              o.frequency.setValueAtTime(659.25, now + 0.06);
              g.gain.setValueAtTime(0.055, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
              o.start(now); o.stop(now + 0.17);
            } else if (type === 'orbit_gain') {
              o.type = 'triangle';
              o.frequency.setValueAtTime(587.33, now);
              o.frequency.exponentialRampToValueAtTime(880, now + 0.16);
              g.gain.setValueAtTime(0.085, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
              o.start(now); o.stop(now + 0.23);
            } else if (type === 'shield') {
              o.type = 'sine';
              o.frequency.setValueAtTime(340, now);
              o.frequency.exponentialRampToValueAtTime(720, now + 0.09);
              g.gain.setValueAtTime(0.075, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
              o.start(now); o.stop(now + 0.15);
            } else if (type === 'error') {
              o.type = 'square';
              o.frequency.setValueAtTime(180, now);
              o.frequency.setValueAtTime(140, now + 0.055);
              g.gain.setValueAtTime(0.045, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
              o.start(now); o.stop(now + 0.13);
            }
          });
          return true;
        }
        return false;
      });
    }

    // -----------------------------------------------------------------
    // 2. Add crisp board shake on combat impacts & destructions
    // -----------------------------------------------------------------
    if (typeof CombatFX !== 'undefined' && typeof CombatFX.playHitImpact === 'function') {
      const _origHit = CombatFX.playHitImpact.bind(CombatFX);
      CombatFX.playHitImpact = function (tr, tc, ownerId, isDestroyed) {
        _origHit(tr, tc, ownerId, isDestroyed);
        try {
          const wrap = document.querySelector('.board-wrap');
          if (!wrap) return;
          wrap.classList.remove('fx-shake');
          void wrap.offsetWidth; // restart animation cleanly
          wrap.classList.add('fx-shake');
          setTimeout(() => wrap.classList.remove('fx-shake'), 300);
          if (isDestroyed) {
            showMicroToast('Platform Destroyed!', 'rose');
          }
        } catch (e) {}
      };
    }

    // -----------------------------------------------------------------
    // 3. Sync turn-owner ambient glow, turn-change chime & micro-toasts
    // -----------------------------------------------------------------
    let _lastMatchRef = null;
    let _lastTurnKey = null;
    let _lastEp = {};
    let _lastDeck = {};
    const syncTurnGlow = () => {
      if (window.GauntletMode && typeof window.GauntletMode.syncStageBadge === 'function') window.GauntletMode.syncStageBadge();
      try {
        ensureHotkeyHint();
        if (typeof G === 'undefined' || !G) return;
        if (_lastMatchRef !== G) {
          _lastMatchRef = G;
          _lastTurnKey = null;
          _lastEp = {};
          _lastDeck = {};
          _prevTokenPositions.clear();
        }
        const shell = document.getElementById('arenaShell');
        if (shell) shell.setAttribute('data-turn-owner', String(G.activePlayer || 1));

        const pid = G.activePlayer || 1;
        const key = `${G.round}:${pid}`;
        if (_lastTurnKey && key !== _lastTurnKey && !G.winner) {
          if (typeof SFX !== 'undefined') SFX.play('turn');
          showMicroToast(`Round ${G.round} — P${pid} Turn`, pid === 1 ? 'amber' : 'purple');
        }
        _lastTurnKey = key;

        // Detect EP / Deck reshuffle micro-toasts cleanly if player state exists
        const players = G.players || G.p || null;
        if (players) {
          [1, 2].forEach((id) => {
            const pl = players[id] || players[id - 1];
            if (!pl) return;
            const ep = typeof pl.energyPool === 'number' ? pl.energyPool : (typeof pl.ep === 'number' ? pl.ep : (typeof pl.energy === 'number' ? pl.energy : null));
            if (ep !== null && _lastEp[id] !== undefined && ep > _lastEp[id] && ep - _lastEp[id] === 1 && id === pid) {
              showMicroToast(`+1 EP (P${id})`, id === 1 ? 'amber' : 'cyan');
            }
            if (ep !== null) _lastEp[id] = ep;

            const deckLen = Array.isArray(pl.deck) ? pl.deck.length : null;
            if (deckLen !== null && _lastDeck[id] === 0 && deckLen > 0) {
              showMicroToast(`P${id} Reshuffled Deck`, 'emerald');
            }
            if (deckLen !== null) _lastDeck[id] = deckLen;
          });
        }
      } catch (e) {}
    };

    if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterRender)) {
      TDHooks.afterRender.push(() => {
        syncTurnGlow();
        trackTokenTrails();
        syncBoardViewportFit();
        syncHotkeyBarVisibility();
      });
    }

    // -----------------------------------------------------------------
    // 4. Keyboard Shortcuts: Space (End Turn), Esc (Cancel), M (Mute)
    // -----------------------------------------------------------------
    document.addEventListener('keydown', function (ev) {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) {
        return;
      }

      const key = ev.key;
      if (key === ' ' || ev.code === 'Space') {
        const overlayOpen = ['startMenuOverlay', 'modalBackdrop', 'quitOverlay', 'aaaCinematicOverlay', 'duelRevealOverlay'].some((id) => {
          const el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        }) || !!document.querySelector('#tdLabOverlay.is-open');
        if (overlayOpen) return;
        const activeBtn = document.querySelector('.end-turn-smart-btn:not(:disabled)');
        if (activeBtn) {
          ev.preventDefault();
          activeBtn.click();
        }
      } else if (key === 'Escape') {
        // Centralized modal/menu close stack (single Escape handler)
        // 0. Close inner Design Lab dialog first, then Design Lab / Deck Builder overlay
        const tdLabDialog = document.getElementById('tdLabDialogBackdrop');
        if (tdLabDialog && !tdLabDialog.classList.contains('hidden')) {
          ev.preventDefault();
          if (typeof window.tdCloseLabDialog === 'function') window.tdCloseLabDialog();
          else tdLabDialog.classList.add('hidden');
          return;
        }
        const tdLab = document.getElementById('tdLabOverlay');
        if (tdLab && tdLab.classList.contains('is-open')) {
          ev.preventDefault();
          window.tdSetLabOpen(false);
          if (typeof window.tdHideCombatPreviewPill === 'function') window.tdHideCombatPreviewPill();
          return;
        }
        // 1. Hide combat preview pill if visible
        const previewPill = document.getElementById('combatPreviewPill');
        const pillWasVisible = !!(previewPill && !previewPill.classList.contains('hidden'));
        if (typeof window.tdHideCombatPreviewPill === 'function') {
          window.tdHideCombatPreviewPill();
        } else if (previewPill) {
          previewPill.classList.add('hidden');
        }
        if (pillWasVisible) {
          ev.preventDefault();
          return;
        }
        // 2. Close resource smart menu if open
        const rsm = document.getElementById('resourceSmartMenu');
        if (rsm && !rsm.classList.contains('hidden') && typeof closeResourceSmartMenu === 'function') {
          try { closeResourceSmartMenu(); } catch (e) {}
          ev.preventDefault();
          return;
        }
        // 3. Close non-locked modal backdrop cleanly, or clear orphaned reactionLock if already hidden
        const bd = document.getElementById('modalBackdrop');
        if (bd) {
          if (!bd.classList.contains('hidden')) {
            if (bd.dataset.reactionLock !== '1' && typeof closeModal === 'function') {
              ev.preventDefault();
              closeModal();
              showMicroToast('Closed', 'cyan');
            }
            return;
          } else if (bd.dataset && bd.dataset.reactionLock) {
            delete bd.dataset.reactionLock;
          }
        }
        // 4. Step back / cancel multi-step targeting or clear selection
        const stepBtn = document.querySelector('#stepBackBtn:not(.hidden)');
        if (stepBtn) {
          ev.preventDefault();
          stepBtn.click();
          return;
        }
        const cancelCandidates = Array.from(document.querySelectorAll('#cancelActionBtn:not(.hidden), [data-action="cancel"], .cancel-btn, .modal-close-btn'));
        const cancelBtn = cancelCandidates.find(el => !el.closest('.hidden') && el.offsetParent !== null);
        if (cancelBtn) {
          ev.preventDefault();
          cancelBtn.click();
        } else if (typeof G !== 'undefined' && G) {
          const hadSelection = !!(G.selectedBoardItem || G.selectedPlatformId || G.radialSubmenu || G.actionMode);
          G.selectedBoardItem = null;
          G.selectedPlatformId = null;
          G.radialSubmenu = null;
          G.actionMode = null;
          if (typeof window.render === 'function') window.render();
          else if (typeof render === 'function') render();
          if (hadSelection) showMicroToast('Selection Cancelled', 'cyan');
        }
      } else if (/^[1-8]$/.test(key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        const idx = Number(key) - 1;
        // Quick-pick inside open smart menu action grid first
        const rm = document.getElementById('radialMenu');
        const smartGrid = rm && !rm.classList.contains('hidden') ? rm.querySelector('#smartActionGrid') : null;
        if (smartGrid) {
          const btns = smartGrid.querySelectorAll('.smart-action-btn');
          const target = btns[idx];
          if (target && !target.disabled) {
            ev.preventDefault();
            target.click();
          }
          return;
        }
        // Otherwise quick-pick dock bay / summon button for active human player
        const overlayOpen = ['startMenuOverlay', 'modalBackdrop', 'quitOverlay', 'aaaCinematicOverlay', 'duelRevealOverlay'].some((id) => {
          const el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        }) || !!document.querySelector('#tdLabOverlay.is-open');
        if (overlayOpen || typeof G === 'undefined' || !G || G.winner) return;
        const ap = G.players && G.players[G.activePlayer];
        if (!ap || ap.isAI) return;
        const sbId = ap.id === 1 ? 'p1Sidebar' : 'p2Sidebar';
        const sb = document.getElementById(sbId);
        if (!sb) return;
        const dockBtns = sb.querySelectorAll('.sb-sum-btn, .sb-eq-btn');
        const target = dockBtns[idx];
        if (target && !target.disabled) {
          ev.preventDefault();
          target.click();
          showMicroToast(`Quick-Pick [${key}]`, 'cyan');
        }
      } else if (key === 'm' || key === 'M') {
        if (typeof SFX !== 'undefined') {
          const nextEnabled = !(SFX.enabled || (typeof BGM !== 'undefined' && BGM.enabled));
          SFX.enabled = nextEnabled;
          if (typeof BGM !== 'undefined') {
            BGM.enabled = nextEnabled;
            if (nextEnabled && typeof BGM.start === 'function') BGM.start();
            else if (!nextEnabled && typeof BGM.stop === 'function') BGM.stop();
          }
          if (typeof SFX.savePrefs === 'function') SFX.savePrefs();
          ['optSoundState', 'startOptSoundState'].forEach((id) => {
            const stEl = document.getElementById(id);
            if (stEl) {
              stEl.textContent = SFX.enabled ? 'ON' : 'OFF';
              stEl.className = SFX.enabled ? 'text-emerald-300' : 'text-rose-300';
            }
          });
          ['optMusicState', 'startOptMusicState'].forEach((id) => {
            const mEl = document.getElementById(id);
            if (mEl && typeof BGM !== 'undefined') {
              mEl.textContent = BGM.enabled ? 'ON' : 'OFF';
              mEl.className = BGM.enabled ? 'text-emerald-300' : 'text-rose-300';
            }
          });
          showMicroToast(nextEnabled ? 'Audio Unmuted' : 'Audio Muted', nextEnabled ? 'emerald' : 'rose');
        }
      }
    });


    // -------------------------------------------------------------------------
    // ELITE GAUNTLET MODE (4-Stage Solo Boss Rush)
    // Stored separately from Campaign/Tournament saves under telepaduells_gauntlet_v1
    // -------------------------------------------------------------------------
    const GAUNTLET_KEY = 'telepaduells_gauntlet_v1';
    const GAUNTLET_BOSSES = [
      { id: 'master_orion', name: 'High Arbiter Orion', shortName: 'Orion', tier: 'master', title: 'Master Gatekeeper', bio: 'Converts every spacing error into lethal reach.' },
      { id: 'warden_erebus', name: 'Warden Erebus', shortName: 'Erebus', tier: 'masochist', title: 'Masochist Gatekeeper', bio: 'Punishes impatience with crushing counter-hits.' },
      { id: 'gm_celestia', name: 'Grandmaster Celestia', shortName: 'Celestia', tier: 'grandmaster', title: 'Grandmaster Gatekeeper', bio: 'Master of high-stakes Telepathrow finishers.' },
      { id: 'omega_architect', name: 'Omega Telepa-Architect', shortName: 'Omega', tier: 'final_boss', title: 'Apex Gatekeeper', bio: 'Combines deep search mastery with ruthless economy.' }
    ];

    function loadGauntletProgress() {
      try {
        const raw = localStorage.getItem(GAUNTLET_KEY);
        if (!raw) return { clearedCount: 0, champion: false, records: {} };
        const parsed = JSON.parse(raw);
        const cleared = Math.max(0, Math.min(GAUNTLET_BOSSES.length, Number(parsed.clearedCount) || 0));
        const rawRec = (parsed && parsed.records && typeof parsed.records === 'object') ? parsed.records : {};
        const records = {};
        for (const [k, v] of Object.entries(rawRec)) {
          if (v && typeof v === 'object' && Number.isFinite(Number(v.rounds)) && Number.isFinite(Number(v.hp))) {
            records[k] = { rounds: Math.max(1, Math.round(Number(v.rounds))), hp: Math.max(0, Math.round(Number(v.hp))) };
          }
        }
        return { clearedCount: cleared, champion: !!parsed.champion || cleared >= GAUNTLET_BOSSES.length, records };
      } catch (e) {
        return { clearedCount: 0, champion: false, records: {} };
      }
    }

    function saveGauntletProgress(prog) {
      window.tdSafeStorageSet(GAUNTLET_KEY, JSON.stringify(prog));
    }

    function syncGauntletBadge() {
      const badge = document.getElementById('gauntletRootBadge');
      if (!badge) return;
      const p = loadGauntletProgress();
      if (p.champion) {
        badge.textContent = 'CROWNED';
        badge.className = 'px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300 text-[10px] font-extrabold uppercase tracking-wider text-amber-200';
      } else {
        badge.textContent = `${p.clearedCount}/${GAUNTLET_BOSSES.length}`;
        badge.className = 'px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-wider text-amber-200';
      }
    }

    function syncGauntletStageBadge() {
      const badge = document.getElementById('gauntletStageBadge');
      if (!badge) return;
      if (typeof G === 'object' && G && G.gauntlet && Number.isInteger(G.gauntlet.stageIdx)) {
        const sNum = G.gauntlet.stageIdx + 1;
        badge.textContent = `STAGE ${sNum}/${GAUNTLET_BOSSES.length}`;
        badge.title = `Elite Gauntlet — Stage ${sNum}/${GAUNTLET_BOSSES.length}: ${G.gauntlet.bossName || ''}`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    function resolveGauntletBossObj(meta) {
      if (typeof getPersonalityById === 'function') {
        const found = getPersonalityById(meta.id);
        if (found) return found;
      }
      return { id: meta.id, name: meta.name, tier: meta.tier, archetype: 'pattern_weaver', blueOrbPolicy: 'none', isGatekeeper: true, bio: meta.bio };
    }

    function startGauntletStage(stageIdx) {
      const idx = Math.max(0, Math.min(GAUNTLET_BOSSES.length - 1, Number(stageIdx) || 0));
      const meta = GAUNTLET_BOSSES[idx];
      const bossObj = resolveGauntletBossObj(meta);
      if (typeof closeModal === 'function') closeModal();
      const startOverlay = document.getElementById('startMenuOverlay');
      if (startOverlay) startOverlay.classList.add('hidden');
      if (typeof initGame === 'function') {
        initGame(true, bossObj.tier, false, 'hard', bossObj.tier, { 2: bossObj });
        if (typeof G === 'object' && G) {
          G.gauntlet = {
            stageIdx: idx,
            bossId: bossObj.id,
            bossName: bossObj.name,
            bossTier: bossObj.tier
          };
          syncGauntletStageBadge();
          if (typeof addLog === 'function') {
            addLog(`Elite Gauntlet — Stage ${idx + 1}/4: ${bossObj.name} (${meta.title})!`, 'text-amber-300 font-bold');
          }
        }
      }
    }

    function recordGauntletOutcome(playerWon, stageIdx, rounds, remainingHp) {
      const idx = Math.max(0, Math.min(GAUNTLET_BOSSES.length - 1, Number(stageIdx) || 0));
      const meta = GAUNTLET_BOSSES[idx];
      const prog = loadGauntletProgress();
      if (!prog.records || typeof prog.records !== 'object') prog.records = {};
      let crowned = false;
      let isNewBest = false;
      let bestRecord = prog.records[meta.id] || null;
      if (playerWon) {
        if (idx + 1 > prog.clearedCount) prog.clearedCount = idx + 1;
        if (idx === GAUNTLET_BOSSES.length - 1) {
          prog.champion = true;
          crowned = true;
        }
        const rNum = Math.max(1, Math.round(Number(rounds) || (typeof G === 'object' && G ? G.round : 1) || 1));
        const hNum = Math.max(0, Math.round(Number(remainingHp) || 0));
        if (!bestRecord || rNum < bestRecord.rounds || (rNum === bestRecord.rounds && hNum > bestRecord.hp)) {
          bestRecord = { rounds: rNum, hp: hNum };
          prog.records[meta.id] = bestRecord;
          isNewBest = true;
        }
        saveGauntletProgress(prog);
        syncGauntletBadge();
      }
      const nextStageIdx = (playerWon && idx + 1 < GAUNTLET_BOSSES.length) ? idx + 1 : null;
      return {
        playerWon: !!playerWon,
        stageIdx: idx,
        bossName: meta.name,
        nextStageIdx,
        nextBossName: nextStageIdx !== null ? GAUNTLET_BOSSES[nextStageIdx].name : null,
        crowned,
        clearedCount: prog.clearedCount,
        isNewBest,
        bestRecord
      };
    }

    function openGauntletHub() {
      const prog = loadGauntletProgress();
      const escG = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const stageMeta = [
        { threat: 'THREAT IV • MASTER', threatCls: 'bg-amber-500/15 border-amber-400/45 text-amber-200', reward: '6★ • Obliteration Beam' },
        { threat: 'THREAT V • OVERLORD', threatCls: 'bg-rose-500/15 border-rose-400/45 text-rose-200', reward: '8★ • Point-Defense Swarm' },
        { threat: 'THREAT VI • GRANDMASTER', threatCls: 'bg-fuchsia-500/15 border-fuchsia-400/45 text-fuchsia-200', reward: '10★ • Retaliatory Judgement' },
        { threat: 'APEX THREAT • FINAL BOSS', threatCls: 'bg-cyan-500/15 border-cyan-400/55 text-cyan-200', reward: '20★ • +2 Apex Blanks' }
      ];

      const railHtml = GAUNTLET_BOSSES.map((b, i) => {
        const cleared = i < prog.clearedCount || prog.champion;
        const isCurrent = !prog.champion && i === prog.clearedCount;
        const shortName = b.shortName || String(b.name || '').split(' ').slice(-1)[0];
        return `<div class="aaa-gauntlet-pip ${cleared ? 'is-cleared' : (isCurrent ? 'is-current' : '')}" title="Stage 0${i + 1}: ${escG(b.name)}">
          <div>0${i + 1} ${escG(shortName)}</div>
        </div>`;
      }).join('');

      const rowsHtml = GAUNTLET_BOSSES.map((b, i) => {
        const cleared = i < prog.clearedCount || prog.champion;
        const unlocked = i <= prog.clearedCount || prog.champion;
        const isCurrent = !prog.champion && i === prog.clearedCount;
        const sm = stageMeta[i] || stageMeta[0];
        const statusBadge = cleared
          ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-extrabold uppercase text-emerald-200">✓ Cleared</span>'
          : (isCurrent
            ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-300/70 text-[9px] font-extrabold uppercase text-amber-100">Active Target</span>'
            : '<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] font-extrabold uppercase text-slate-500">Locked</span>');
        const ds = typeof getDeckSummaryForPersonality === 'function' ? getDeckSummaryForPersonality(b.id) : null;
        const rec = prog.records && prog.records[b.id] ? prog.records[b.id] : null;
        const stageCls = [
          'aaa-gauntlet-stage',
          cleared ? 'is-cleared' : (isCurrent ? 'is-current' : (!unlocked ? 'is-locked' : ''))
        ].filter(Boolean).join(' ');

        return `
          <div class="${stageCls}">
            <div class="min-w-0 space-y-1 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="mono text-[10px] font-black text-slate-400">STAGE 0${i + 1}</span>
                <span class="font-extrabold text-sm ${unlocked ? 'text-white' : 'text-slate-400'}">${escG(b.name)}</span>
                ${statusBadge}
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase tracking-wider ${sm.threatCls}">${sm.threat}</span>
                <span class="aaa-prize-chip aaa-prize-chip-gold">${sm.reward}</span>
                ${rec ? `<span class="aaa-pb-pill">PB: ${rec.rounds}R &bull; ${rec.hp} HP</span>` : ''}
              </div>
              <div class="text-[11px] text-slate-300 leading-snug">${escG(b.title)} &bull; ${escG(b.bio)}</div>
              ${ds ? `<div class="mono text-[9px] font-semibold text-amber-300/85">${ds.cards} cards &bull; ${escG(ds.archLabel)}</div>` : ''}
            </div>
            <div class="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
              <button type="button" data-deck-pid="${escG(b.id)}" data-deck-fallback="${escG(b.name)}" class="px-2 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200 transition">Scout</button>
              <button type="button" data-gauntlet-stage="${i}" ${unlocked ? '' : 'disabled'} class="px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition ${unlocked ? (isCurrent ? 'bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 shadow' : 'bg-amber-500/90 hover:bg-amber-400 text-slate-950') : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">${cleared ? 'Replay' : 'Challenge'}</button>
            </div>
          </div>
        `;
      }).join('');

      if (typeof showModal === 'function') {
        showModal(`
          <div class="aaa-gauntlet-header">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-300">4-Stage Solo Boss Rush</div>
                <h2 class="text-xl font-extrabold text-amber-200 leading-tight mt-0.5">Elite Gauntlet</h2>
                <p class="text-[11px] text-slate-300 mt-0.5">Defeat Orion, Erebus, Celestia, and Omega in sequence to claim the Gauntlet Crown.</p>
              </div>
              <span class="px-2.5 py-1 rounded-lg ${prog.champion ? 'bg-amber-400/20 border border-amber-300 text-amber-200' : 'bg-slate-950/90 border border-slate-700 text-slate-200'} text-[10px] font-extrabold uppercase tracking-wider shrink-0">${prog.champion ? '★ CROWNED' : `${prog.clearedCount}/4 Cleared`}</span>
            </div>
            <div class="aaa-gauntlet-rail">${railHtml}</div>
          </div>

          <div class="aaa-gauntlet-ladder mt-3">${rowsHtml}</div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 mt-1 border-t border-slate-800/80">
            <button id="gauntletResetBtn" type="button" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-400 hover:text-rose-300 transition">Reset Progress</button>
            <div class="flex items-center gap-2">
              <button id="gauntletBackBtn" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition">Back</button>
              <button id="gauntletNextBtn" type="button" class="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-xs font-extrabold shadow-lg transition">${prog.champion ? 'Run Again (Stage 01) &rsaquo;' : `Challenge Stage 0${Math.min(4, prog.clearedCount + 1)} &rsaquo;`}</button>
            </div>
          </div>
        `, { forceOverride: true });

        document.querySelectorAll('[data-gauntlet-stage]').forEach(btn => {
          btn.onclick = () => {
            if (btn.disabled) return;
            startGauntletStage(Number(btn.getAttribute('data-gauntlet-stage')));
          };
        });
        const backBtn = document.getElementById('gauntletBackBtn');
        if (backBtn) backBtn.onclick = () => { closeModal(); if (typeof showStartMenu === 'function') showStartMenu(); };
        const nextBtn = document.getElementById('gauntletNextBtn');
        if (nextBtn) nextBtn.onclick = () => startGauntletStage(prog.champion ? 0 : Math.min(3, prog.clearedCount));
        const resetBtn = document.getElementById('gauntletResetBtn');
        if (resetBtn) {
          resetBtn.onclick = () => {
            try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
            showModal(`
              <div class="space-y-4 text-center">
                <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-300">Confirm Reset</div>
                <h3 class="text-lg font-extrabold text-white">Reset Elite Gauntlet?</h3>
                <p class="text-sm text-slate-200 leading-relaxed">Are you sure you want to reset your Elite Gauntlet progress?</p>
                <p class="text-xs text-slate-400 leading-relaxed">This clears your 4-stage Boss Rush progress and personal-best records for Orion, Erebus, Celestia, and Omega.</p>
                <div class="grid grid-cols-2 gap-3 pt-1">
                  <button id="cancelGauntletResetBtn" type="button" data-action="cancel" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition">Cancel</button>
                  <button id="confirmGauntletResetBtn" type="button" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white shadow transition">Yes, Reset</button>
                </div>
              </div>
            `, { forceOverride: true });
            const cBtn = document.getElementById('cancelGauntletResetBtn');
            const okBtn = document.getElementById('confirmGauntletResetBtn');
            if (cBtn) cBtn.onclick = () => {
              try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
              openGauntletHub();
            };
            if (okBtn) okBtn.onclick = () => {
              try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
              saveGauntletProgress({ clearedCount: 0, champion: false, records: {} });
              syncGauntletBadge();
              openGauntletHub();
            };
          };
        }
      }
    }

    window.GauntletMode = {
      startStage: startGauntletStage,
      recordOutcome: recordGauntletOutcome,
      openHub: openGauntletHub,
      getProgress: loadGauntletProgress,
      getBosses: () => GAUNTLET_BOSSES.slice(),
      syncBadge: syncGauntletBadge,
      syncStageBadge: syncGauntletStageBadge
    };

    const _gauntletRootBtn = document.getElementById('rootGauntletBtn');
    if (_gauntletRootBtn) {
      _gauntletRootBtn.addEventListener('click', () => openGauntletHub());
    }
    syncGauntletBadge();

    // Run once on load so glow, responsive mobile mode, observers & hotkey state stay in sync
    const _initPolishRuntime = () => {
      ensureHotkeyHint();
      wireOverlayObservers();
      applyResponsiveUiMode(true);
      setTimeout(() => applyResponsiveUiMode(true), 50);
      syncTurnGlow();
      syncBoardViewportFit();
      syncHotkeyBarVisibility();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _initPolishRuntime);
    } else {
      _initPolishRuntime();
    }
  })();

;
  (function () {
    const STORAGE_KEY = 'telepaduells_ranked_ladder_v1';

    const DIVISIONS = [
      { id: 'apex', name: 'Apex', min: 1550, color: 'text-rose-300 border-rose-400/60 bg-rose-500/15', bar: 'bg-rose-400', dot: 'bg-rose-400' },
      { id: 'master', name: 'Master', min: 1400, color: 'text-amber-300 border-amber-400/60 bg-amber-500/15', bar: 'bg-amber-400', dot: 'bg-amber-400' },
      { id: 'diamond', name: 'Diamond', min: 1250, color: 'text-fuchsia-300 border-fuchsia-400/60 bg-fuchsia-500/15', bar: 'bg-fuchsia-400', dot: 'bg-fuchsia-400' },
      { id: 'platinum', name: 'Platinum', min: 1150, color: 'text-cyan-300 border-cyan-400/60 bg-cyan-500/15', bar: 'bg-cyan-400', dot: 'bg-cyan-400' },
      { id: 'gold', name: 'Gold', min: 1050, color: 'text-yellow-300 border-yellow-400/60 bg-yellow-500/15', bar: 'bg-yellow-400', dot: 'bg-yellow-400' },
      { id: 'silver', name: 'Silver', min: 950, color: 'text-slate-200 border-slate-400/60 bg-slate-400/15', bar: 'bg-slate-300', dot: 'bg-slate-300' },
      { id: 'bronze', name: 'Bronze', min: 0, color: 'text-orange-300 border-orange-400/60 bg-orange-500/15', bar: 'bg-orange-400', dot: 'bg-orange-400' }
    ];

    const BASELINE_SEED_ELO = {
      easy: 860,
      medium: 960,
      hard: 1060,
      extreme: 1180,
      master: 1290,
      masochist: 1380,
      grandmaster: 1475,
      final_boss: 1580
    };

    const TIER_CENTER_ELO = {
      easy: 870,
      medium: 970,
      hard: 1070,
      extreme: 1190,
      master: 1300,
      masochist: 1390,
      grandmaster: 1485,
      final_boss: 1590
    };

    const BOT_SEED_OVERRIDES = {
      // Gatekeepers & standout signature builds calibrated from tournament benchmarks
      sgt_rook: 910,
      warden_vale: 1010,
      vex_kael: 1095,
      cmdr_vance: 1115,
      helena_cross: 1215,
      gen_malakor: 1235,
      gt_lyra: 1335,
      master_orion: 1345,
      marshal_kaine: 1425,
      warden_erebus: 1435,
      bastion_omega: 1510,
      sovereign_zero: 1525,
      gm_celestia: 1535,
      apex_colossus: 1610,
      telepa_architect: 1625,
      omega_architect: 1640
    };

    let _hubInterval = null;
    let _activeTab = 'play';
    let _filterDiv = 'all';
    let _searchQuery = '';
    let _queueTimer = null;

    function getDivision(elo) {
      const val = Number(elo) || 0;
      for (let i = 0; i < DIVISIONS.length; i++) {
        if (val >= DIVISIONS[i].min) return DIVISIONS[i];
      }
      return DIVISIONS[DIVISIONS.length - 1];
    }

    function getNextDivision(elo) {
      const val = Number(elo) || 0;
      for (let i = DIVISIONS.length - 1; i >= 0; i--) {
        if (DIVISIONS[i].min > val) return DIVISIONS[i];
      }
      return null;
    }

    function expectedScore(eloA, eloB) {
      return 1 / (1 + Math.pow(10, (eloB - eloA) / 400));
    }

    function computeEloDelta(eloA, eloB, scoreA, kFactor) {
      const exp = expectedScore(eloA, eloB);
      return Math.round(kFactor * (scoreA - exp));
    }

    function kFactorForElo(elo, gamesPlayed) {
      if (gamesPlayed < 5) return 40;
      if (elo >= 1450) return 16;
      return 24;
    }

    function esc(str) {
      return String(str == null ? '' : str).replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    function getRosterCatalog() {
      const out = [];
      const disp = (typeof AI_DISPLAY_NAMES !== 'undefined' && AI_DISPLAY_NAMES) ? AI_DISPLAY_NAMES : {};
      const core = (typeof AI_PERSONALITIES !== 'undefined' && Array.isArray(AI_PERSONALITIES)) ? AI_PERSONALITIES : [];
      const elite = (typeof ELITE_32_PERSONALITIES !== 'undefined' && Array.isArray(ELITE_32_PERSONALITIES)) ? ELITE_32_PERSONALITIES : [];

      Object.keys(BASELINE_SEED_ELO).forEach((tier) => {
        out.push({
          id: `base_${tier}`,
          name: disp[tier] || `${tier.toUpperCase()} AI`,
          tier,
          archetype: 'baseline',
          group: 'baseline',
          personality: null,
          seedElo: BASELINE_SEED_ELO[tier]
        });
      });

      const addGroup = (arr, groupName) => {
        arr.forEach((p, idx) => {
          const base = TIER_CENTER_ELO[p.tier] || 1100;
          const deterministicJitter = ((idx * 17) % 37) - 18;
          const seed = BOT_SEED_OVERRIDES[p.id] != null ? BOT_SEED_OVERRIDES[p.id] : (base + deterministicJitter);
          out.push({
            id: p.id,
            name: p.name || p.id,
            tier: p.tier || 'hard',
            archetype: p.archetype || 'balanced',
            group: groupName,
            personality: p,
            seedElo: seed
          });
        });
      };

      addGroup(core, 'core');
      addGroup(elite, 'elite');
      return out;
    }

    function createFreshState(seasonNumber = 1) {
      const catalog = getRosterCatalog();
      const bots = {};
      catalog.forEach((c) => {
        bots[c.id] = {
          id: c.id,
          name: c.name,
          tier: c.tier,
          archetype: c.archetype,
          group: c.group,
          elo: c.seedElo,
          wins: 0,
          losses: 0,
          draws: 0,
          streak: 0,
          lastDelta: 0,
          h2hW: 0,
          h2hL: 0,
          h2hD: 0
        };
      });
      const state = {
        version: 1,
        season: seasonNumber,
        day: 1,
        player: {
          elo: 1000,
          peakElo: 1000,
          wins: 0,
          losses: 0,
          draws: 0,
          streak: 0,
          lastDelta: 0,
          placementsLeft: 5,
          recentOpponents: [],
          trackedIds: []
        },
        bots,
        ticker: [],
        liveMatches: [],
        playerHistory: []
      };
      simulateLadderTickInState(state, 10);
      ensureLiveMatchesInState(state, 4);
      return state;
    }

    function loadState() {
      let state = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) state = JSON.parse(raw);
      } catch (e) {}
      if (!state || typeof state !== 'object' || !state.bots || !state.player) {
        state = createFreshState(1);
        saveState(state);
        return state;
      }
      const catalog = getRosterCatalog();
      let dirty = false;
      catalog.forEach((c) => {
        if (!state.bots[c.id]) {
          state.bots[c.id] = {
            id: c.id, name: c.name, tier: c.tier, archetype: c.archetype, group: c.group,
            elo: c.seedElo, wins: 0, losses: 0, draws: 0, streak: 0, lastDelta: 0, h2hW: 0, h2hL: 0, h2hD: 0
          };
          dirty = true;
        } else {
          state.bots[c.id].name = c.name;
          state.bots[c.id].tier = c.tier;
          state.bots[c.id].archetype = c.archetype;
          state.bots[c.id].group = c.group;
        }
      });
      if (!Array.isArray(state.player.recentOpponents)) state.player.recentOpponents = [];
      if (!Array.isArray(state.player.trackedIds)) state.player.trackedIds = [];
      if (!Array.isArray(state.ticker)) state.ticker = [];
      if (!Array.isArray(state.liveMatches)) state.liveMatches = [];
      if (!Array.isArray(state.playerHistory)) state.playerHistory = [];
      if (state.liveMatches.length < 4) {
        ensureLiveMatchesInState(state, 4);
        dirty = true;
      }
      if (dirty) saveState(state);
      return state;
    }

    function saveState(state) {
      window.tdSafeStorageSet(STORAGE_KEY, JSON.stringify(state));
    }

    function getBotPersonality(botId) {
      const cat = getRosterCatalog();
      const hit = cat.find((c) => c.id === botId);
      return hit ? hit.personality : null;
    }

    function applyBotMatchResult(state, idA, idB, scoreA, sourceTag) {
      const a = state.bots[idA];
      const b = state.bots[idB];
      if (!a || !b) return null;
      const gA = a.wins + a.losses + a.draws;
      const gB = b.wins + b.losses + b.draws;
      const kA = kFactorForElo(a.elo, gA + 5);
      const kB = kFactorForElo(b.elo, gB + 5);
      const dA = computeEloDelta(a.elo, b.elo, scoreA, kA);
      const dB = computeEloDelta(b.elo, a.elo, 1 - scoreA, kB);
      const oldDivA = getDivision(a.elo).id;
      const oldDivB = getDivision(b.elo).id;

      a.elo = Math.max(600, a.elo + dA);
      b.elo = Math.max(600, b.elo + dB);
      a.lastDelta = dA;
      b.lastDelta = dB;

      if (scoreA === 1) {
        a.wins++; b.losses++;
        a.streak = a.streak > 0 ? a.streak + 1 : 1;
        b.streak = b.streak < 0 ? b.streak - 1 : -1;
      } else if (scoreA === 0) {
        b.wins++; a.losses++;
        b.streak = b.streak > 0 ? b.streak + 1 : 1;
        a.streak = a.streak < 0 ? a.streak - 1 : -1;
      } else {
        a.draws++; b.draws++;
        a.streak = 0; b.streak = 0;
      }

      const newDivA = getDivision(a.elo);
      const newDivB = getDivision(b.elo);
      const promoNote = oldDivA !== newDivA.id ? `${a.name} → ${newDivA.name}` : (oldDivB !== newDivB.id ? `${b.name} → ${newDivB.name}` : '');

      const entry = {
        id: `t_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        day: state.day,
        source: sourceTag || 'sim',
        aId: a.id, aName: a.name, aElo: a.elo, aDelta: dA,
        bId: b.id, bName: b.name, bElo: b.elo, bDelta: dB,
        scoreA,
        note: promoNote
      };
      state.ticker.unshift(entry);
      if (state.ticker.length > 35) state.ticker.length = 35;
      return entry;
    }

    function simulateLadderTickInState(state, matchCount) {
      const botArr = Object.values(state.bots);
      if (botArr.length < 2) return;
      const count = Math.max(1, Number(matchCount) || 4);
      for (let i = 0; i < count; i++) {
        const a = botArr[Math.floor(Math.random() * botArr.length)];
        let candidates = botArr.filter((b) => b.id !== a.id && Math.abs(b.elo - a.elo) <= 130);
        if (!candidates.length) candidates = botArr.filter((b) => b.id !== a.id && Math.abs(b.elo - a.elo) <= 240);
        if (!candidates.length) candidates = botArr.filter((b) => b.id !== a.id);
        const b = candidates[Math.floor(Math.random() * candidates.length)];
        let pA = expectedScore(a.elo, b.elo);
        pA += Math.max(-0.04, Math.min(0.04, ((a.streak || 0) - (b.streak || 0)) * 0.012));
        pA = Math.max(0.08, Math.min(0.92, pA));
        const r = Math.random();
        let scoreA = 0.5;
        if (r < 0.04) scoreA = 0.5;
        else scoreA = Math.random() < pA ? 1 : 0;
        applyBotMatchResult(state, a.id, b.id, scoreA, 'sim');
      }
      state.day = (state.day || 1) + 1;
    }

    function pickLivePair(state, usedSet, kind) {
      const all = Object.values(state.bots).filter((b) => !usedSet.has(b.id));
      if (all.length < 2) return null;
      const sorted = all.slice().sort((x, y) => y.elo - x.elo);
      let a = null, b = null;

      if (kind === 'near') {
        const pElo = state.player.elo;
        const near = all.slice().sort((x, y) => Math.abs(x.elo - pElo) - Math.abs(y.elo - pElo));
        a = near[0];
        b = near[1];
      } else if (kind === 'apex') {
        const top = sorted.slice(0, Math.min(10, sorted.length));
        a = top[Math.floor(Math.random() * Math.min(4, top.length))];
        const rest = top.filter((x) => x.id !== a.id);
        b = rest[Math.floor(Math.random() * rest.length)];
      } else if (kind === 'promo') {
        const promo = all.filter((x) => {
          const next = getNextDivision(x.elo);
          return next && (next.min - x.elo) <= 30;
        });
        a = promo.length ? promo[Math.floor(Math.random() * promo.length)] : sorted[Math.floor(Math.random() * sorted.length)];
        const foes = all.filter((x) => x.id !== a.id).sort((x, y) => Math.abs(x.elo - a.elo) - Math.abs(y.elo - a.elo));
        b = foes[0];
      } else {
        let bestPair = [sorted[0], sorted[1]];
        let bestDiff = Infinity;
        for (let i = 0; i < sorted.length - 1; i++) {
          const d = Math.abs(sorted[i].elo - sorted[i + 1].elo);
          if (d < bestDiff && Math.random() < 0.65) {
            bestDiff = d;
            bestPair = [sorted[i], sorted[i + 1]];
          }
        }
        a = bestPair[0]; b = bestPair[1];
      }
      if (!a || !b) return null;
      usedSet.add(a.id);
      usedSet.add(b.id);
      const labelMap = {
        near: 'Near Your Elo',
        promo: 'Promotion Watch',
        rivalry: 'Close Rivalry',
        apex: 'Apex Clash'
      };
      const pWinA = computeEloDelta(a.elo, b.elo, 1, kFactorForElo(a.elo, 10));
      const pWinB = computeEloDelta(b.elo, a.elo, 1, kFactorForElo(b.elo, 10));
      return {
        id: `live_${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        tag: labelMap[kind] || 'Featured',
        kind,
        aId: a.id,
        bId: b.id,
        aElo: a.elo,
        bElo: b.elo,
        stakeWinA: pWinA,
        stakeWinB: pWinB
      };
    }

    function ensureLiveMatchesInState(state, target = 4) {
      const used = new Set();
      state.liveMatches = (state.liveMatches || []).filter((m) => state.bots[m.aId] && state.bots[m.bId]);
      state.liveMatches.forEach((m) => { used.add(m.aId); used.add(m.bId); });
      const kinds = ['near', 'promo', 'rivalry', 'apex'];
      let idx = 0;
      while (state.liveMatches.length < target && idx < kinds.length * 2) {
        const k = kinds[idx % kinds.length];
        const exists = state.liveMatches.some((m) => m.kind === k);
        if (!exists || idx >= kinds.length) {
          const p = pickLivePair(state, used, k);
          if (p) state.liveMatches.push(p);
        }
        idx++;
      }
    }

    function getStandings(state) {
      const rows = Object.values(state.bots).map((b) => ({
        id: b.id,
        name: b.name,
        isPlayer: false,
        tier: b.tier,
        archetype: b.archetype,
        group: b.group,
        elo: b.elo,
        wins: b.wins,
        losses: b.losses,
        draws: b.draws,
        streak: b.streak,
        lastDelta: b.lastDelta,
        tracked: state.player.trackedIds.includes(b.id)
      }));
      rows.push({
        id: '__player__',
        name: 'YOU',
        isPlayer: true,
        tier: 'player',
        archetype: 'human',
        group: 'player',
        elo: state.player.elo,
        wins: state.player.wins,
        losses: state.player.losses,
        draws: state.player.draws,
        streak: state.player.streak,
        lastDelta: state.player.lastDelta,
        tracked: false
      });
      rows.sort((a, b) => b.elo - a.elo || b.wins - a.wins);
      rows.forEach((r, i) => { r.rank = i + 1; });
      return rows;
    }

    function getPlayerRank(state) {
      const standings = getStandings(state);
      const hit = standings.find((r) => r.isPlayer);
      return hit ? hit.rank : standings.length;
    }

    function findMatchOpponent(state) {
      const pElo = state.player.elo;
      const recent = new Set((state.player.recentOpponents || []).slice(0, 5));
      const all = Object.values(state.bots);
      let pool = all.filter((b) => !recent.has(b.id) && Math.abs(b.elo - pElo) <= 100);
      if (!pool.length) pool = all.filter((b) => !recent.has(b.id) && Math.abs(b.elo - pElo) <= 185);
      if (!pool.length) pool = all.filter((b) => Math.abs(b.elo - pElo) <= 220);
      if (!pool.length) pool = all;
      pool.sort((a, b) => Math.abs(a.elo - pElo) - Math.abs(b.elo - pElo));
      const topSlice = pool.slice(0, Math.min(5, pool.length));
      return topSlice[Math.floor(Math.random() * topSlice.length)];
    }

    function syncRootBadge() {
      const el = document.getElementById('ladderRootBadge');
      if (!el) return;
      const state = loadState();
      if (state.player.placementsLeft > 0) {
        el.textContent = `Placement ${5 - state.player.placementsLeft}/5`;
        el.className = 'px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[10px] font-extrabold uppercase tracking-wider text-cyan-200';
      } else {
        const div = getDivision(state.player.elo);
        el.textContent = `${div.name} • ${state.player.elo}`;
        el.className = `px-1.5 py-0.5 rounded border text-[10px] font-extrabold uppercase tracking-wider ${div.color}`;
      }
    }

    function syncMatchBanner() {
      const banner = document.getElementById('ladderMatchBanner');
      if (!banner || !G || !G.rankedLadder) return;
      const rl = G.rankedLadder;
      const state = loadState();
      const div = getDivision(state.player.elo);
      banner.classList.remove('hidden');
      const modeEl = document.getElementById('ladderBannerMode');
      const titleEl = document.getElementById('ladderBannerTitle');
      const scoreEl = document.getElementById('ladderBannerScore');
      const retBtn = document.getElementById('ladderReturnBtn');
      if (modeEl) modeEl.textContent = `LADDER • ${div.name.toUpperCase()}`;
      if (titleEl) titleEl.textContent = `YOU (${rl.playerElo}) vs ${rl.oppName} (${rl.oppElo})`;
      if (scoreEl) scoreEl.textContent = `Win +${rl.stakeWin} / Loss ${rl.stakeLoss}`;
      if (retBtn) retBtn.classList.add('hidden');
    }

    function getSpectatorBannerText(rs) {
      if (!rs) return '';
      const divA = getDivision(rs.aElo);
      const divB = getDivision(rs.bElo);
      return `LADDER [${rs.tag}] ${rs.aName} (${divA.name} ${rs.aElo}) vs ${rs.bName} (${divB.name} ${rs.bElo}) • ±${Math.abs(rs.stakeWinA)}/${Math.abs(rs.stakeWinB)}`;
    }

    function launchRankedMatch(oppId) {
      const state = loadState();
      const opp = state.bots[oppId];
      if (!opp) return;
      const gPlayed = state.player.wins + state.player.losses + state.player.draws;
      const kP = kFactorForElo(state.player.elo, gPlayed);
      const stakeWin = computeEloDelta(state.player.elo, opp.elo, 1, kP);
      const stakeLoss = computeEloDelta(state.player.elo, opp.elo, 0, kP);
      const pers = getBotPersonality(opp.id);

      stopHubTicker();
      if (typeof closeModal === 'function') closeModal();
      const startOverlay = document.getElementById('startMenuOverlay');
      if (startOverlay) startOverlay.classList.add('hidden');
      const quitOverlay = document.getElementById('quitOverlay');
      if (quitOverlay) quitOverlay.classList.add('hidden');

      initGame(true, opp.tier, false, opp.tier, opp.tier, pers ? { 2: pers } : null);
      if (typeof G === 'object' && G) {
        G.rankedLadder = {
          oppId: opp.id,
          oppName: opp.name,
          oppTier: opp.tier,
          oppElo: opp.elo,
          playerElo: state.player.elo,
          stakeWin,
          stakeLoss
        };
        if (typeof BGM !== 'undefined' && BGM.syncBattleTrack) BGM.syncBattleTrack();
        syncMatchBanner();
        if (typeof addLog === 'function') {
          addLog(`Ranked Ladder Match: YOU (${state.player.elo}) vs ${opp.name} (${opp.elo}) • Win +${stakeWin} / Loss ${stakeLoss}`, 'text-cyan-300 font-bold');
        }
      }
    }

    function watchLiveMatch(liveMatchId) {
      const state = loadState();
      const lm = (state.liveMatches || []).find((m) => m.id === liveMatchId);
      if (!lm) return;
      const botA = state.bots[lm.aId];
      const botB = state.bots[lm.bId];
      if (!botA || !botB) return;
      const persA = getBotPersonality(botA.id);
      const persB = getBotPersonality(botB.id);
      const persMap = (persA || persB) ? { 1: persA || null, 2: persB || null } : null;

      stopHubTicker();
      if (typeof closeModal === 'function') closeModal();
      const startOverlay = document.getElementById('startMenuOverlay');
      if (startOverlay) startOverlay.classList.add('hidden');
      const quitOverlay = document.getElementById('quitOverlay');
      if (quitOverlay) quitOverlay.classList.add('hidden');

      UIState.menuPaused = false;
      UIState.fxPaused = false;
      initGame(true, botB.tier, true, botA.tier, botB.tier, persMap);
      if (typeof G === 'object' && G) {
        G.spectatorPaused = false;
        G.rankedSpectate = {
          liveId: lm.id,
          tag: lm.tag,
          aId: botA.id, aName: botA.name, aElo: botA.elo,
          bId: botB.id, bName: botB.name, bElo: botB.elo,
          stakeWinA: lm.stakeWinA,
          stakeWinB: lm.stakeWinB
        };
        if (typeof BGM !== 'undefined' && BGM.syncBattleTrack) BGM.syncBattleTrack();
        if (typeof addLog === 'function') {
          addLog(`Live Ladder Broadcast [${lm.tag}]: ${botA.name} (${botA.elo}) vs ${botB.name} (${botB.elo})`, 'text-sky-300 font-bold');
        }
        if (typeof render === 'function') render();
        if (typeof maybeTriggerAI === 'function' && !aiTurnTimer) maybeTriggerAI();
      }
    }

    function watchBotMatchById(botId) {
      const state = loadState();
      const a = state.bots[botId];
      if (!a) return;
      const foes = Object.values(state.bots).filter((b) => b.id !== a.id).sort((x, y) => Math.abs(x.elo - a.elo) - Math.abs(y.elo - a.elo));
      const b = foes[Math.floor(Math.random() * Math.min(3, foes.length))];
      if (!b) return;
      const tmp = {
        id: `live_scout_${Date.now()}`,
        tag: 'Scout Match',
        kind: 'scout',
        aId: a.id,
        bId: b.id,
        aElo: a.elo,
        bElo: b.elo,
        stakeWinA: computeEloDelta(a.elo, b.elo, 1, kFactorForElo(a.elo, 10)),
        stakeWinB: computeEloDelta(b.elo, a.elo, 1, kFactorForElo(b.elo, 10))
      };
      state.liveMatches.unshift(tmp);
      saveState(state);
      watchLiveMatch(tmp.id);
    }

    function recordPlayerMatch(rl, winnerPid, rounds) {
      if (!rl) return null;
      if (rl._recordedResult) return rl._recordedResult;
      const state = loadState();
      const opp = state.bots[rl.oppId];
      if (!opp) return null;
      const scoreP = winnerPid === 0 ? 0.5 : (winnerPid === 1 ? 1 : 0);
      const gPlayed = state.player.wins + state.player.losses + state.player.draws;
      const oldElo = state.player.elo;
      const oldDiv = getDivision(oldElo);
      const kP = kFactorForElo(oldElo, gPlayed);
      const deltaP = computeEloDelta(oldElo, opp.elo, scoreP, kP);
      const kO = kFactorForElo(opp.elo, opp.wins + opp.losses + opp.draws + 5);
      const deltaO = computeEloDelta(opp.elo, oldElo, 1 - scoreP, kO);

      state.player.elo = Math.max(600, oldElo + deltaP);
      state.player.peakElo = Math.max(state.player.peakElo || state.player.elo, state.player.elo);
      state.player.lastDelta = deltaP;
      if (state.player.placementsLeft > 0) state.player.placementsLeft--;

      opp.elo = Math.max(600, opp.elo + deltaO);
      opp.lastDelta = deltaO;

      if (scoreP === 1) {
        state.player.wins++; opp.losses++; opp.h2hL++;
        state.player.streak = state.player.streak > 0 ? state.player.streak + 1 : 1;
        opp.streak = opp.streak < 0 ? opp.streak - 1 : -1;
      } else if (scoreP === 0) {
        state.player.losses++; opp.wins++; opp.h2hW++;
        state.player.streak = state.player.streak < 0 ? state.player.streak - 1 : -1;
        opp.streak = opp.streak > 0 ? opp.streak + 1 : 1;
      } else {
        state.player.draws++; opp.draws++; opp.h2hD++;
        state.player.streak = 0; opp.streak = 0;
      }

      state.player.recentOpponents = [opp.id, ...(state.player.recentOpponents || []).filter((x) => x !== opp.id)].slice(0, 6);
      state.playerHistory.unshift({
        oppId: opp.id, oppName: opp.name, oppElo: opp.elo, scoreP, deltaP, rounds: rounds || 0, day: state.day
      });
      if (state.playerHistory.length > 25) state.playerHistory.length = 25;

      simulateLadderTickInState(state, 4);
      ensureLiveMatchesInState(state, 4);
      saveState(state);
      syncRootBadge();

      const newDiv = getDivision(state.player.elo);
      const rank = getPlayerRank(state);
      const _res = {
        outcome: scoreP === 1 ? 'win' : (scoreP === 0 ? 'loss' : 'draw'),
        oppName: opp.name,
        oldElo,
        newElo: state.player.elo,
        deltaP,
        oldDiv,
        newDiv,
        promoted: newDiv.min > oldDiv.min,
        demoted: newDiv.min < oldDiv.min,
        placementsLeft: state.player.placementsLeft,
        rank
      };
      rl._recordedResult = _res;
      return _res;
    }

    function recordSpectatorMatch(rs, winnerPid) {
      if (!rs) return null;
      if (rs._recordedResult) return rs._recordedResult;
      const state = loadState();
      const scoreA = winnerPid === 0 ? 0.5 : (winnerPid === 1 ? 1 : 0);
      const entry = applyBotMatchResult(state, rs.aId, rs.bId, scoreA, 'spectated');
      state.liveMatches = (state.liveMatches || []).filter((m) => m.id !== rs.liveId);
      simulateLadderTickInState(state, 2);
      ensureLiveMatchesInState(state, 4);
      saveState(state);
      rs._recordedResult = entry;
      return entry;
    }

    function renderResultCard(res) {
      const tone = res.outcome === 'win'
        ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
        : (res.outcome === 'loss'
          ? 'border-rose-400/50 bg-rose-500/10 text-rose-200'
          : 'border-amber-400/50 bg-amber-500/10 text-amber-200');
      const dStr = res.deltaP >= 0 ? `+${res.deltaP}` : `${res.deltaP}`;
      const badge = res.promoted
        ? `<div class="mt-1 text-amber-300 font-extrabold text-xs">PROMOTED TO ${esc(res.newDiv.name.toUpperCase())}!</div>`
        : (res.demoted ? `<div class="mt-1 text-rose-300 font-bold text-xs">Demoted to ${esc(res.newDiv.name)}</div>` : '');
      const placeTxt = res.placementsLeft > 0 ? `${5 - res.placementsLeft}/5 Placements Complete` : `Global Rank #${res.rank}`;
      return `<div class="p-3 rounded-xl border ${tone} text-xs space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-extrabold uppercase tracking-wider">Ladder ${esc(res.outcome.toUpperCase())}</span>
          <span class="mono font-extrabold text-sm">${res.oldElo} &rarr; ${res.newElo} (${dStr})</span>
        </div>
        <div class="flex items-center justify-between text-[11px] opacity-90">
          <span>vs ${esc(res.oppName)}</span>
          <span>${esc(placeTxt)}</span>
        </div>
        ${badge}
      </div>`;
    }

    function renderSpectatorResultCard(entry) {
      if (!entry) return '';
      const dA = entry.aDelta >= 0 ? `+${entry.aDelta}` : `${entry.aDelta}`;
      const dB = entry.bDelta >= 0 ? `+${entry.bDelta}` : `${entry.bDelta}`;
      return `<div class="p-3 rounded-xl border border-sky-400/60 bg-sky-500/10 text-sky-100 text-xs space-y-1">
        <div class="font-extrabold uppercase tracking-wider text-sky-300">Live Ladder Ratings Updated</div>
        <div class="flex items-center justify-between mono text-[11px]">
          <span>${esc(entry.aName)}: ${entry.aElo} (${dA})</span>
          <span>${esc(entry.bName)}: ${entry.bElo} (${dB})</span>
        </div>
        ${entry.note ? `<div class="text-amber-300 font-bold text-[11px]">Division Shift: ${esc(entry.note)}</div>` : ''}
      </div>`;
    }

    function stopHubTicker() {
      if (_hubInterval) { clearInterval(_hubInterval); _hubInterval = null; }
      if (_queueTimer) { clearTimeout(_queueTimer); _queueTimer = null; }
    }

    function startQueue() {
      const state = loadState();
      const opp = findMatchOpponent(state);
      if (!opp) return;
      const gPlayed = state.player.wins + state.player.losses + state.player.draws;
      const kP = kFactorForElo(state.player.elo, gPlayed);
      const sWin = computeEloDelta(state.player.elo, opp.elo, 1, kP);
      const sLoss = computeEloDelta(state.player.elo, opp.elo, 0, kP);
      const oppDiv = getDivision(opp.elo);
      const pDiv = getDivision(state.player.elo);
      const oppRank = (getStandings(state).find((r) => r.id === opp.id) || {}).rank || '?';

      stopHubTicker();
      showModal(`
        <div class="space-y-3 text-center">
          <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">Ranked Ladder Matchmaking</div>
          <div id="ladderQueueStatus" class="text-lg font-extrabold text-white">Searching Ladder&hellip;</div>
          <div id="ladderQueueCard" class="hidden text-left p-3 rounded-xl border border-cyan-400/50 bg-slate-950/90 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Opponent Found &bull; Rank #${oppRank}</div>
                <div class="text-base font-extrabold text-white">${esc(opp.name)}</div>
                <div class="text-[11px] text-slate-300 capitalize">${esc(opp.tier)} &bull; ${esc(String(opp.archetype || '').replace(/_/g, ' '))}${typeof getDeckSummaryForPersonality === 'function' ? (() => { const ds = getDeckSummaryForPersonality(opp.id); return ` &bull; <span class="mono text-cyan-300">${ds.cards} cards (${ds.archLabel})</span> <button type="button" data-deck-pid="${opp.id}" data-deck-fallback="${esc(opp.name)}" class="underline text-cyan-200 text-[10px]">Deck</button>`; })() : ''}</div>
              </div>
              <div class="text-right">
                <span class="inline-block px-2 py-0.5 rounded border text-[10px] font-extrabold uppercase ${oppDiv.color}">${oppDiv.name}</span>
                <div class="mono text-base font-extrabold text-cyan-300 mt-0.5">${opp.elo} Elo</div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-center text-[11px]">
              <div><div class="text-slate-400">Your Rank</div><div class="font-bold text-white">${pDiv.name} ${state.player.elo}</div></div>
              <div><div class="text-slate-400">Stakes</div><div class="mono font-bold text-emerald-300">+${sWin} / ${sLoss}</div></div>
              <div><div class="text-slate-400">H2H vs Bot</div><div class="mono font-bold text-slate-200">${opp.h2hL}-${opp.h2hW}-${opp.h2hD}</div></div>
            </div>
          </div>
          <div class="flex items-center justify-center gap-2 pt-1">
            <button id="ladderQueueCancelBtn" class="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold">Cancel</button>
            <button id="ladderQueueAcceptBtn" class="hidden px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold">Accept Match</button>
          </div>
        </div>
      `, { fullscreen: true, forceOverride: true });

      const cancelBtn = document.getElementById('ladderQueueCancelBtn');
      if (cancelBtn) cancelBtn.onclick = () => { stopHubTicker(); openHub(_activeTab); };

      _queueTimer = setTimeout(() => {
        const st = document.getElementById('ladderQueueStatus');
        const card = document.getElementById('ladderQueueCard');
        const acc = document.getElementById('ladderQueueAcceptBtn');
        if (st) st.textContent = 'Match Found!';
        if (card) card.classList.remove('hidden');
        if (acc) {
          acc.classList.remove('hidden');
          acc.onclick = () => launchRankedMatch(opp.id);
        }
      }, 1100);
    }

    function renderHubHtml(state) {
      const pDiv = getDivision(state.player.elo);
      const nextDiv = getNextDivision(state.player.elo);
      const pRank = getPlayerRank(state);
      const pct = nextDiv
        ? Math.max(4, Math.min(100, Math.round(((state.player.elo - pDiv.min) / Math.max(1, nextDiv.min - pDiv.min)) * 100)))
        : 100;
      const tabCls = (t) => _activeTab === t
        ? 'px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 text-xs font-extrabold'
        : 'px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:bg-slate-700 text-xs font-semibold';

      let bodyHtml = '';

      if (_activeTab === 'play') {
        const tickerRows = state.ticker.slice(0, 8).map((t) => {
          const wA = t.scoreA === 1, wB = t.scoreA === 0;
          const dA = t.aDelta >= 0 ? `+${t.aDelta}` : `${t.aDelta}`;
          const dB = t.bDelta >= 0 ? `+${t.bDelta}` : `${t.bDelta}`;
          const srcTag = t.source === 'spectated' ? '<span class="px-1 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold uppercase mr-1">Live</span>' : '';
          return `<div class="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-0 text-[11px]">
            <div class="truncate">${srcTag}<span class="${wA ? 'text-emerald-300 font-bold' : 'text-slate-300'}">${esc(t.aName)}</span> <span class="text-slate-500">vs</span> <span class="${wB ? 'text-emerald-300 font-bold' : 'text-slate-300'}">${esc(t.bName)}</span></div>
            <div class="mono text-[10px] shrink-0 ${wA ? 'text-emerald-300' : (wB ? 'text-sky-300' : 'text-slate-400')}">${dA} / ${dB}</div>
          </div>`;
        }).join('');

        bodyHtml = `
          <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto pr-1">
          <div class="lg:col-span-7 p-5 rounded-2xl border border-slate-700/80 bg-slate-950/90 space-y-4 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Season ${state.season} &bull; Day ${state.day} &bull; Rank #${pRank} / 73</div>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="mono text-2xl font-extrabold text-white">${state.player.elo}</span>
                  <span class="px-2 py-0.5 rounded border text-[10px] font-extrabold uppercase ${pDiv.color}">${pDiv.name}</span>
                </div>
              </div>
              <button id="ladderFindMatchBtn" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 text-xs font-extrabold shadow">Find Ranked Match</button>
            </div>
            <div>
              <div class="flex justify-between text-[10px] text-slate-400 mb-1">
                <span>${state.player.placementsLeft > 0 ? `Placement Matches Remaining: ${state.player.placementsLeft}` : `Progress to ${nextDiv ? nextDiv.name : 'Apex Peak'}`}</span>
                <span class="mono">${nextDiv ? `${state.player.elo} / ${nextDiv.min}` : 'MAX DIVISION'}</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div class="h-full ${pDiv.bar} transition-all" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-slate-400 text-[10px]">Record</div><div class="mono font-bold text-white">${state.player.wins}-${state.player.losses}-${state.player.draws}</div></div>
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-slate-400 text-[10px]">Peak Elo</div><div class="mono font-bold text-amber-300">${state.player.peakElo}</div></div>
              <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-slate-400 text-[10px]">Streak</div><div class="mono font-bold ${state.player.streak > 0 ? 'text-emerald-300' : (state.player.streak < 0 ? 'text-rose-300' : 'text-slate-300')}">${state.player.streak > 0 ? `+${state.player.streak}W` : (state.player.streak < 0 ? `${Math.abs(state.player.streak)}L` : '—')}</div></div>
            </div>
          </div>
          <div class="lg:col-span-5 p-5 rounded-2xl border border-slate-800 bg-slate-950/75 flex flex-col min-h-0">
            <div class="flex items-center justify-between mb-2 shrink-0">
              <span class="text-xs font-extrabold uppercase tracking-wider text-slate-300">Live Ladder Ticker</span>
              <button id="ladderSimTickBtn" class="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[11px] font-bold text-cyan-300">Simulate Round</button>
            </div>
            <div class="flex-1 min-h-0 overflow-y-auto pr-1">${tickerRows || '<div class="text-xs text-slate-500">No recent matches yet.</div>'}</div>
          </div>
          </div>
        `;
      } else if (_activeTab === 'live') {
        const cards = state.liveMatches.map((m) => {
          const a = state.bots[m.aId], b = state.bots[m.bId];
          if (!a || !b) return '';
          const divA = getDivision(a.elo), divB = getDivision(b.elo);
          return `<div class="p-3 rounded-xl border border-slate-700/80 bg-slate-950/85 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-[9px] font-extrabold uppercase tracking-wider text-sky-200">${esc(m.tag)}</span>
              <span class="mono text-[10px] text-slate-400">Stakes: +${m.stakeWinA} / +${m.stakeWinB}</span>
            </div>
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0 flex-1">
                <div class="font-extrabold text-white truncate">${esc(a.name)}</div>
                <div class="text-[10px] text-slate-400"><span class="font-bold">${divA.name}</span> &bull; <span class="mono text-cyan-300">${a.elo}</span> &bull; ${esc(a.tier)}${typeof getDeckSummaryForPersonality === 'function' ? (() => { const ds = getDeckSummaryForPersonality(a.id); return ` &bull; <span class="mono text-slate-300">${ds.cards}c ${ds.archLabel}</span>`; })() : ''}</div>
              </div>
              <div class="text-[10px] font-extrabold text-slate-500 px-1">VS</div>
              <div class="min-w-0 flex-1 text-right">
                <div class="font-extrabold text-white truncate">${esc(b.name)}</div>
                <div class="text-[10px] text-slate-400"><span class="mono text-cyan-300">${b.elo}</span> &bull; <span class="font-bold">${divB.name}</span> &bull; ${esc(b.tier)}${typeof getDeckSummaryForPersonality === 'function' ? (() => { const ds = getDeckSummaryForPersonality(b.id); return ` &bull; <span class="mono text-slate-300">${ds.cards}c ${ds.archLabel}</span>`; })() : ''}</div>
              </div>
            </div>
            <div class="flex justify-end">
              <button data-watch-live="${esc(m.id)}" class="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold">Watch Live</button>
            </div>
          </div>`;
        }).join('');

        bodyHtml = `
          <div class="flex items-center justify-between text-[11px] text-slate-300">
            <span>Spectating a live match updates both bots' real Ladder Elo on completion.</span>
            <button id="ladderRefreshLiveBtn" class="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] font-bold text-slate-200">New Slate</button>
          </div>
          <div class="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto pr-1 content-start">${cards}</div>
        `;
      } else {
        const q = _searchQuery.trim().toLowerCase();
        const rows = getStandings(state).filter((r) => {
          if (_filterDiv === 'tracked') return r.tracked || r.isPlayer;
          if (_filterDiv !== 'all' && getDivision(r.elo).id !== _filterDiv) return false;
          if (q && !r.name.toLowerCase().includes(q) && !String(r.archetype).toLowerCase().includes(q) && !String(r.tier).toLowerCase().includes(q)) return false;
          return true;
        });
        const pills = ['all', 'apex', 'master', 'diamond', 'platinum', 'gold', 'silver', 'bronze', 'tracked'].map((id) => {
          const active = _filterDiv === id;
          return `<button data-div-filter="${id}" class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${active ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200' : 'bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200'}">${id}</button>`;
        }).join('');
        const tableRows = rows.map((r) => {
          const d = getDivision(r.elo);
          const dStr = r.lastDelta > 0 ? `<span class="text-emerald-300">+${r.lastDelta}</span>` : (r.lastDelta < 0 ? `<span class="text-rose-300">${r.lastDelta}</span>` : '<span class="text-slate-500">0</span>');
          const rowBg = r.isPlayer ? 'bg-cyan-500/15 border-cyan-400/50' : 'bg-slate-950/70 border-slate-800/80';
          const actions = r.isPlayer
            ? `<span class="text-[9px] font-extrabold uppercase text-cyan-300">YOU</span>`
            : `<button data-track-bot="${esc(r.id)}" class="px-1.5 py-0.5 rounded text-[9px] font-bold ${r.tracked ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50' : 'bg-slate-800 text-slate-400 hover:text-white'}" title="Track Rival">${r.tracked ? '★' : '☆'}</button>
               <button type="button" data-deck-pid="${esc(r.id)}" data-deck-fallback="${esc(r.name)}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[9px] font-bold" title="View Decklist">Deck</button>
               <button data-watch-bot="${esc(r.id)}" class="px-1.5 py-0.5 rounded bg-sky-600/80 hover:bg-sky-500 text-white text-[9px] font-bold">Watch</button>`;
          return `<div class="flex items-center gap-2 px-2 py-1.5 rounded-lg border ${rowBg} text-[11px]">
            <span class="mono w-6 text-slate-400 font-bold">#${r.rank}</span>
            <div class="min-w-0 flex-1">
              <div class="font-bold text-white truncate">${esc(r.name)} ${r.streak >= 3 ? '<span class="text-amber-300" title="Hot Streak">🔥</span>' : ''}</div>
              <div class="text-[9px] text-slate-400 truncate capitalize">${esc(r.tier)} &bull; ${esc(String(r.archetype || '').replace(/_/g, ' '))}${!r.isPlayer && typeof getDeckSummaryForPersonality === 'function' ? (() => { const ds = getDeckSummaryForPersonality(r.id); return ` &bull; <span class="mono text-cyan-300/90">${ds.cards} cards</span>`; })() : ''}</div>
            </div>
            <span class="hidden sm:inline-block px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${d.color}">${d.name}</span>
            <div class="text-right mono w-16 shrink-0">
              <div class="font-extrabold text-white">${r.elo}</div>
              <div class="text-[9px]">${dStr} &bull; ${r.wins}-${r.losses}</div>
            </div>
            <div class="flex items-center gap-1 shrink-0">${actions}</div>
          </div>`;
        }).join('');

        bodyHtml = `
          <div class="flex flex-wrap items-center gap-1.5">
            <input id="ladderSearchInput" type="text" value="${esc(_searchQuery)}" placeholder="Search bot, tier, or style..." class="flex-1 min-w-[140px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-500" />
            <div class="flex flex-wrap gap-1">${pills}</div>
          </div>
          <div class="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1">${tableRows || '<div class="text-xs text-slate-400 py-4 text-center">No matching competitors.</div>'}</div>
        `;
      }

      return `
        <div id="rankedLadderHubRoot" class="w-full max-w-6xl mx-auto h-full flex flex-col gap-4 min-h-0">
          <div class="aaa-ladder-header flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div class="flex items-center gap-3">
              <div class="aaa-brand-mark" style="width:40px;height:40px;font-size:0.95rem;">RL</div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Ranked <span class="text-cyan-300">Ladder</span></h2>
                  <span class="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">Season ${state.season} &bull; Day ${state.day}</span>
                </div>
                <div class="text-[11px] uppercase tracking-wider text-slate-400 font-bold mt-0.5">72-Bot Live Elo Ecosystem &bull; Matchmaking &amp; Spectator Stakes</div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="aaa-ladder-tabs" role="tablist" aria-label="Ranked Ladder Views">
                <button data-hub-tab="play" class="${tabCls('play')}">Play</button>
                <button data-hub-tab="live" class="${tabCls('live')}">Live</button>
                <button data-hub-tab="standings" class="${tabCls('standings')}">Standings</button>
              </div>
              <button id="ladderHubCloseTopBtn" class="aaa-back-btn">Close &times;</button>
            </div>
          </div>
          ${bodyHtml}
          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80 shrink-0">
            <button id="ladderResetSeasonBtn" class="px-3 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/35 text-xs font-bold text-rose-200 transition">Restart Ladder</button>
            <button id="ladderHubCloseBtn" class="aaa-back-btn">Close Ladder</button>
          </div>
        </div>
      `;
    }

    function bindHubEvents(state) {
      document.querySelectorAll('[data-hub-tab]').forEach((btn) => {
        btn.onclick = () => { _activeTab = btn.getAttribute('data-hub-tab') || 'play'; openHub(_activeTab); };
      });
      const findBtn = document.getElementById('ladderFindMatchBtn');
      if (findBtn) findBtn.onclick = () => startQueue();
      const simBtn = document.getElementById('ladderSimTickBtn');
      if (simBtn) simBtn.onclick = () => {
        const s = loadState();
        simulateLadderTickInState(s, 5);
        ensureLiveMatchesInState(s, 4);
        saveState(s);
        openHub('play');
      };
      const refLive = document.getElementById('ladderRefreshLiveBtn');
      if (refLive) refLive.onclick = () => {
        const s = loadState();
        s.liveMatches = [];
        ensureLiveMatchesInState(s, 4);
        saveState(s);
        openHub('live');
      };
      document.querySelectorAll('[data-watch-live]').forEach((btn) => {
        btn.onclick = () => watchLiveMatch(btn.getAttribute('data-watch-live'));
      });
      document.querySelectorAll('[data-watch-bot]').forEach((btn) => {
        btn.onclick = () => watchBotMatchById(btn.getAttribute('data-watch-bot'));
      });
      document.querySelectorAll('[data-track-bot]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.getAttribute('data-track-bot');
          const s = loadState();
          const idx = s.player.trackedIds.indexOf(id);
          if (idx >= 0) s.player.trackedIds.splice(idx, 1);
          else s.player.trackedIds.push(id);
          saveState(s);
          openHub('standings');
        };
      });
      document.querySelectorAll('[data-div-filter]').forEach((btn) => {
        btn.onclick = () => { _filterDiv = btn.getAttribute('data-div-filter') || 'all'; openHub('standings'); };
      });
      const searchEl = document.getElementById('ladderSearchInput');
      if (searchEl) {
        searchEl.oninput = () => {
          _searchQuery = searchEl.value;
          const pos = searchEl.selectionStart;
          openHub('standings');
          const next = document.getElementById('ladderSearchInput');
          if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (e) {} }
        };
      }
      const resetBtn = document.getElementById('ladderResetSeasonBtn');
      if (resetBtn) resetBtn.onclick = () => {
        try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
        if (typeof showModal === 'function') {
          stopHubTicker();
          showModal(`
            <div class="space-y-4 text-center">
              <div class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-300">Confirm Ladder Restart</div>
              <h3 class="text-xl font-extrabold text-white">Restart Ranked Ladder?</h3>
              <p class="text-sm text-slate-200 leading-relaxed">Are you sure you want to restart the Ranked Ladder?</p>
              <p class="text-xs text-slate-400 leading-relaxed">This resets your current Elo rating, division standing, match history, and all 72 bot rankings to start Season ${(state.season || 1) + 1} fresh.</p>
              <div class="grid grid-cols-2 gap-3 pt-2">
                <button id="cancelLadderResetBtn" type="button" data-action="cancel" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs sm:text-sm font-bold text-slate-200 transition">Cancel</button>
                <button id="confirmLadderResetBtn" type="button" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-extrabold text-white shadow-lg transition">Yes, Restart Ladder</button>
              </div>
            </div>
          `, { forceOverride: true });
          const cBtn = document.getElementById('cancelLadderResetBtn');
          const okBtn = document.getElementById('confirmLadderResetBtn');
          if (cBtn) cBtn.onclick = () => {
            try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
            openHub(_activeTab);
          };
          if (okBtn) okBtn.onclick = () => {
            try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('click'); } catch (e) {}
            const fresh = createFreshState((state.season || 1) + 1);
            saveState(fresh);
            syncRootBadge();
            openHub(_activeTab);
          };
          return;
        }
        const fresh = createFreshState((state.season || 1) + 1);
        saveState(fresh);
        syncRootBadge();
        openHub(_activeTab);
      };
      const doCloseHub = () => {
        stopHubTicker();
        if (typeof closeModal === 'function') closeModal();
        if (typeof BGM !== 'undefined' && BGM.setMode) {
          const sm = document.getElementById('startMenuOverlay');
          BGM.setMode(sm && !sm.classList.contains('hidden') ? 'menu' : 'battle');
        }
      };
      const closeBtn = document.getElementById('ladderHubCloseBtn');
      if (closeBtn) closeBtn.onclick = doCloseHub;
      const closeTopBtn = document.getElementById('ladderHubCloseTopBtn');
      if (closeTopBtn) closeTopBtn.onclick = doCloseHub;
    }

    function openHub(tab) {
      if (tab) _activeTab = tab;
      const state = loadState();
      if (typeof BGM !== 'undefined' && BGM.setMode) BGM.setMode('ladder_hub_lydian_b7');
      if (typeof showModal === 'function') {
        showModal(renderHubHtml(state), { fullscreen: true, forceOverride: true });
      }
      bindHubEvents(state);
      if (!_hubInterval) {
        _hubInterval = setInterval(() => {
          const bd = document.getElementById('modalBackdrop');
          if (!bd || bd.classList.contains('hidden') || !bd.querySelector('#rankedLadderHubRoot')) { stopHubTicker(); return; }
          if (_activeTab === 'play') {
            if (document.activeElement && document.activeElement.id === 'ladderSearchInput') return;
            const s = loadState();
            simulateLadderTickInState(s, 2);
            saveState(s);
            showModal(renderHubHtml(s), { fullscreen: true, forceOverride: true });
            bindHubEvents(s);
          }
        }, 45000);
      }
    }

    window.RankedLadder = {
      openHub,
      startQueue,
      launchRankedMatch,
      watchLiveMatch,
      recordPlayerMatch,
      recordSpectatorMatch,
      renderResultCard,
      renderSpectatorResultCard,
      syncMatchBanner,
      getSpectatorBannerText,
      syncRootBadge,
      getState: loadState,
      getDivision,
      getStandings: () => getStandings(loadState()),
      simulateTick: (n) => {
        const s = loadState();
        simulateLadderTickInState(s, n || 4);
        ensureLiveMatchesInState(s, 4);
        saveState(s);
        syncRootBadge();
      }
    };

    const _ladderRootBtn = document.getElementById('rootLadderBtn');
    if (_ladderRootBtn) {
      _ladderRootBtn.addEventListener('click', () => openHub('play'));
    }
    syncRootBadge();
  })();

;
    (() => {
      if (typeof document === 'undefined' || typeof SaveManager === 'undefined') return;
      const SHAPES = {
        circle: { id: 'circle', label: 'Circle', floor: 0, ep: 1, maxAct: 1, minStar: 1, maxStar: 5, bays: '6 Bays' },
        square: { id: 'square', label: 'Square', floor: 1, ep: 2, maxAct: 2, minStar: 3, maxStar: 7, bays: '3 Bays' },
        rect:   { id: 'rect',   label: 'Rectangle', floor: 2, ep: 3, maxAct: 3, minStar: 5, maxStar: 9, bays: '1 Bay' }
      };
      const STAT_BLOCKS = [
        { id: 'c_scout', shape: 'circle', name: 'Scout Frame', hp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1, val: 1, req: 'Starter' },
        { id: 'c_balanced', shape: 'circle', name: 'Harmonic Core', hp: 2, move: 1, range: 1, atk: 2, atkBonus: 0, def: 2, val: 2, req: 'Starter' },
        { id: 'c_vanguard', shape: 'circle', name: 'Vanguard Core', hp: 2, move: 1, range: 1, atk: 1, atkBonus: 1, def: 2, val: 2, req: 'Starter' },
        { id: 'c_bulwark', shape: 'circle', name: 'Iron Guard', hp: 3, move: 1, range: 1, atk: 2, atkBonus: 0, def: 4, val: 3 },
        { id: 'c_optic', shape: 'circle', name: 'Vector Optic', hp: 2, move: 2, range: 2, atk: 4, atkBonus: 0, def: 1, val: 3 },
        { id: 'c_phalanx', shape: 'circle', name: 'Phalanx Core', hp: 4, move: 1, range: 1, atk: 2, atkBonus: 0, def: 4, val: 3 },
        { id: 's_blitz', shape: 'square', name: 'Volt Frame', hp: 4, move: 2, range: 1, atk: 4, atkBonus: 0, def: 3, val: 3 },
        { id: 's_bulwark', shape: 'square', name: 'Bulwark Core', hp: 5, move: 1, range: 1, atk: 2, atkBonus: 0, def: 5, val: 3 },
        { id: 's_executioner', shape: 'square', name: 'Apex Core', hp: 5, move: 2, range: 1, atk: 4, atkBonus: 1, def: 4, val: 4 },
        { id: 's_siege', shape: 'square', name: 'Siege Core', hp: 6, move: 2, range: 2, atk: 5, atkBonus: 0, def: 4, val: 4 },
        { id: 'r_bastion', shape: 'rect', name: 'Titan Hull', hp: 8, move: 1, range: 2, atk: 5, atkBonus: 0, def: 8, val: 4 },
        { id: 'r_dread', shape: 'rect', name: 'Dread Hull', hp: 6, move: 2, range: 3, atk: 6, atkBonus: 0, def: 6, val: 4 },
        { id: 'r_sovereign', shape: 'rect', name: 'Rift Hull', hp: 7, move: 2, range: 3, atk: 7, atkBonus: 0, def: 7, val: 5 },
        { id: 'r_apex', shape: 'rect', name: 'Omega Hull', hp: 8, move: 2, range: 3, atk: 8, atkBonus: 0, def: 8, val: 5 }
      ];
      const ABILITIES = [
        { id: 'none', name: 'No Special Ability', mod: 0, apex: false, cat: 'vanilla', desc: 'Pure stat platform — keeps Star cost low for extra copies.' },
        { id: 'static_discharge', bpMap: 'vanguard', req: 'Starter', name: 'Static Discharge', mod: 0, apex: false, cat: 'burn', desc: 'On destruction, deals 1 dmg to adjacent enemies & unmounted Heroes.' },
        { id: 'split_focus', bpMap: 'twin_needle', req: 'VS Comp Easy', name: 'Split Focus', mod: 0, apex: false, cat: 'precision', desc: '2d4 vs 1 target OR 1d4 each vs 2 targets in range.' },
        { id: 'recoil_slide', bpMap: 'kinetic_striker', req: 'VS Comp Medium', name: 'Recoil Slide', mod: 0, apex: false, cat: 'mobility', desc: 'After attacking, slides 1 space directly away if unobstructed.' },
        { id: 'focal_flare', bpMap: 'longshot', req: 'Tournament T1', name: 'Focal Flare', mod: 1, apex: false, cat: 'precision', desc: 'Auto-Attack (2 EP): Reroll 1 blank die (1–2) if rolled.' },
        { id: 'grid_defense', bpMap: 'aegis_battery', req: 'VS Comp Hard', name: 'Grid Defense', mod: 1, apex: false, cat: 'defense', desc: 'Adjacent friendly platforms gain +1d4 DEF when defending.' },
        { id: 'blitz_maneuver', bpMap: 'shock_vanguard', req: 'VS Comp Extreme', name: 'Blitz Maneuver', mod: 1, apex: false, cat: 'mobility', desc: 'Active (2 EP): Move up to Move stat & immediately attack.' },
        { id: 'terrifying_presence', bpMap: 'apex', req: 'VS Comp Master', name: 'Terrifying Presence', mod: 1, apex: false, cat: 'burn', desc: 'On enemy platform kill, opponent loses 2 EP.' },
        { id: 'aegis_overdrive', bpMap: 'phalanx', req: 'Tournament T2', name: 'Aegis Overdrive', mod: 1, apex: false, cat: 'defense', desc: 'Reaction (3 EP): Roll 8d4 DEF instead of 4d4.' },
        { id: 'explosive', bpMap: 'siege_sentinel', req: 'VS Comp Masochist', name: 'Explosive', mod: 1, apex: false, cat: 'burn', flag: 'explosive', desc: 'Attack rolls of 4 deal 2 damage.' },
        { id: 'heavy_plating', bpMap: 'dreadnought', req: 'VS Comp Grandmaster', name: 'Heavy Plating', mod: 2, apex: false, cat: 'defense', flag: 'armor', desc: 'Reduces incoming damage by 1 (min 0).' },
        { id: 'spatial_phase', bpMap: 'tectonic_sovereign', req: 'VS Comp Final Boss', name: 'Spatial Phase', mod: 2, apex: false, cat: 'mobility', flag: 'phase', desc: 'Pass through enemy units when moving.' },
        { id: 'shrapnel_mortar', bpMap: 'siege_sentinel', req: 'Tournament T2', name: 'Shrapnel Mortar', mod: 2, apex: false, cat: 'burn', desc: 'Active (3 EP): Dist 2 tile splash (3–4 on 1d4 = 1 dmg).' },
        { id: 'reactive_plating', bpMap: 'dreadnought', req: 'Tournament T3', name: 'Reactive Plating', mod: 2, apex: false, cat: 'defense', desc: 'Reaction (1–3 EP): Roll 3d4 DEF per EP spent (max 9d4).' },
        { id: 'kinetic_siphon', bpMap: 'tectonic_sovereign', req: 'Tournament T3', name: 'Kinetic Siphon', mod: 2, apex: false, cat: 'mobility', desc: 'Active (2 EP): Pull unprotected Red Telepastone within dist 2.' },
        { id: 'obliteration_beam', bpMap: 'leviathan', req: 'Gauntlet Orion', name: 'Obliteration Beam', mod: 2, apex: true, cat: 'apex', flag: 'pierce', desc: 'Active (3 EP, 1/Rd): 8d4 attack bypassing shields.' },
        { id: 'point_defense', bpMap: 'leviathan', req: 'Gauntlet Erebus', name: 'Point-Defense Swarm', mod: 2, apex: true, cat: 'apex', desc: 'Active (2 EP): 1d4 vs adjacent enemy (3–4 = 1 dmg).' },
        { id: 'retaliatory_judgement', bpMap: 'leviathan', req: 'Gauntlet Celestia', name: 'Retaliatory Judgement', mod: 3, apex: true, cat: 'apex', desc: 'Auto-Reaction (4 EP): 8d4 at any enemy moving adjacent.' },
        // Batch 1 Atomic Abilities (Normal Campaign Unlocks)
        { id: 'ley_anchor', bpMap: 'conduit_wisp', req: 'Unlock Conduit Wisp', name: 'Ley Anchor', mod: 0, apex: false, cat: 'mobility', desc: 'Friendly units summoned adjacent cost 1 less EP (min 1).' },
        { id: 'refracted_lance', bpMap: 'prism_weaver', req: 'Unlock Prism Weaver', name: 'Refracted Lance', mod: 1, apex: false, cat: 'precision', desc: '+1 bonus dmg if target is adjacent to any Telepastone node.' },
        { id: 'slipstream', bpMap: 'chrono_skiff', req: 'Unlock Chrono Skiff', name: 'Slipstream', mod: 1, apex: false, cat: 'mobility', desc: 'First move onto an empty tile each round costs 0 EP.' },
        { id: 'chain_spark', bpMap: 'arc_harrier', req: 'Unlock Arc Harrier', name: 'Chain Spark', mod: 1, apex: false, cat: 'burn', desc: 'On hit, arcs 1 dmg to one other enemy platform within 1 tile.' },
        { id: 'tether_wall', bpMap: 'bastion_pylon', req: 'Unlock Bastion Pylon', name: 'Tether Wall', mod: 1, apex: false, cat: 'defense', desc: 'Adjacent allies cannot drop below 1 HP from splash/arc/zone dmg.' },
        { id: 'overcharge_dash', bpMap: 'volt_skirmisher', req: 'Unlock Volt Skirmisher', name: 'Overcharge Dash', mod: 1, apex: false, cat: 'mobility', desc: 'Active (2 EP): Move up to 3 tiles passing through enemies.' },
        { id: 'phase_barrage', bpMap: 'rift_artillery', req: 'Unlock Rift Artillery', name: 'Phase Barrage', mod: 2, apex: false, cat: 'precision', desc: 'Active (3 EP, 1/Rd): Range 3 attack ignoring Armor & blocking.' },
        { id: 'aegis_bastion', bpMap: 'astral_citadel', req: 'Unlock Astral Citadel', name: 'Aegis Bastion', mod: 2, apex: false, cat: 'defense', desc: 'Aura: Adjacent friendly platforms gain +1 effective Armor (cap 2).' },
        // Batch 2 Atomic Abilities (Hard Campaign Unlocks)
        { id: 'relay_echo', bpMap: 'pulse_relay', req: 'Unlock Pulse Relay', name: 'Relay Echo', mod: 0, apex: false, cat: 'precision', desc: 'Aura: Allies within 2 gain +1 range on first attack/round (cap 3).' },
        { id: 'energy_tap', bpMap: 'siphon_mote', req: 'Unlock Siphon Mote', name: 'Energy Tap', mod: 1, apex: false, cat: 'burn', desc: 'On Hit (1/Rd): Steals 1 EP from opponent pool if ≥ 1.' },
        { id: 'psychic_relay', bpMap: 'relay_beacon', req: 'Unlock Relay Beacon', name: 'Psychic Relay', mod: 1, apex: false, cat: 'mobility', desc: 'Extends Hero Stone placement & Absorb distance reach by 1.' },
        { id: 'signal_dampener', bpMap: 'null_beacon', req: 'Unlock Null Beacon', name: 'Signal Dampener', mod: 1, apex: false, cat: 'defense', desc: 'Aura: Enemies starting round within 2 lose 1 ATK bonus.' },
        { id: 'nanite_mend', bpMap: 'pulse_medic', req: 'Unlock Pulse Medic', name: 'Nanite Mend', mod: 1, apex: false, cat: 'defense', desc: 'Active (2 EP, 1/Rd): Restores 2 HP to friendly unit within 2.' },
        { id: 'sunder_plating', bpMap: 'bastion_breaker', req: 'Unlock Bastion Breaker', name: 'Sunder Plating', mod: 1, apex: false, cat: 'burn', desc: 'On Hit: Strips 1 Armor or applies -1d4 DEF rest of round.' },
        { id: 'forward_bay', bpMap: 'rampart_carrier', req: 'Unlock Rampart Carrier', name: 'Forward Bay', mod: 1, apex: false, rectOnly: true, cat: 'mobility', desc: 'Friendly Circles may summon adjacent to this unit Back tile.' },
        { id: 'hangar_launch', bpMap: 'monolith_carrier', req: 'Unlock Monolith Carrier', name: 'Hangar Launch', mod: 2, apex: false, cat: 'mobility', desc: 'Active (3 EP, 1/Rd): Adjacent Circle/Square immediately takes a 0 EP Move or Attack to end turn.' },
        // Batch 3 Atomic Abilities (Extreme Campaign Unlocks)
        { id: 'refraction_catch', bpMap: 'prism_intercept', req: 'Unlock Prism Intercept', name: 'Refraction Catch', mod: 1, apex: false, cat: 'defense', desc: 'Reaction (1 EP, 1/Rd): Reduces ranged/throw dmg to adjacent ally by 2.' },
        { id: 'tractor_surge', bpMap: 'grav_puller', req: 'Unlock Grav-Puller', name: 'Tractor Surge', mod: 1, apex: false, cat: 'mobility', desc: 'Active (2 EP): Pulls enemy platform within 2 one tile closer.' },
        { id: 'gravitic_anchor', bpMap: 'mag_warden', req: 'Unlock Mag Warden', name: 'Gravitic Anchor', mod: 1, apex: false, cat: 'defense', desc: 'Self & adjacent allies are immune to enemy pull/push displacement.' },
        { id: 'conduit_boost', bpMap: 'overclock_forge', req: 'Unlock Overclock Forge', name: 'Conduit Boost', mod: 2, apex: false, cat: 'mobility', desc: '0-Action (2 EP, 1/Rd): Grants adjacent ally +1 action this round.' },
        { id: 'polarity_eject', bpMap: 'orbit_shredder', req: 'Unlock Orbit Shredder', name: 'Polarity Eject', mod: 2, apex: false, cat: 'burn', desc: 'On Hit (3 EP): Pushes hit enemy 1 tile & ejects 1 non-Red Orbit stone (Blue to Energy Bank; Grey to Stone Bank).' },
        { id: 'gyro_sweep', bpMap: 'vortex_cruiser', req: 'Unlock Vortex Cruiser', name: 'Gyro Sweep', mod: 2, apex: false, rectOnly: true, cat: 'burn', desc: 'Replaces Pivot (2 EP): Pivots 90° and deals 1 dmg around new Back tile.' },
        { id: 'event_horizon', bpMap: 'singularity_ark', req: 'Unlock Singularity Ark', name: 'Event Horizon', mod: 3, apex: true, cat: 'apex', desc: '0-Action (4 EP, 1/Rd): Pulls all enemies within 2 closer (closest first).' },
        { id: 'cataclysm_core', bpMap: 'omega_behemoth', req: 'Unlock Omega Behemoth', name: 'Cataclysm Core', mod: 3, apex: true, cat: 'apex', desc: 'Active (4 EP, 1/Rd): 2×2 zone for 2 true dmg & locks Reactions this turn.' }
      ];
      const VAULT_CONFIRM_THRESHOLD = 6; // Purchases strictly over 6★ require confirmation
      const VAULT_SETS = {
        1: { name: 'Aether Vanguard', short: 'Aether Vanguard', tier: 'tier-vanguard', subtitle: 'Set I • Kinetic & Phase Assault' },
        2: { name: 'Psionic Conduit', short: 'Psionic Conduit', tier: 'tier-conduit', subtitle: 'Set II • Relay & Carrier Command' },
        3: { name: 'Event Horizon', short: 'Event Horizon', tier: 'tier-horizon', subtitle: 'Set III • Gravity & Apex Singularity' }
      };

      const VAULT_ITEMS = [
        // Featured Expansion Arsenals (Sets I–III)
        {
          id: 'bundle_b1_vanguard', name: 'Aether Vanguard Arsenal', cost: 28, tag: 'Set I Arsenal', category: 'packs', tier: 'tier-vanguard', featured: true,
          bpIds: ['conduit_wisp','prism_weaver','chrono_skiff','arc_harrier','bastion_pylon','volt_skirmisher','rift_artillery','astral_citadel'],
          dupRefundPerOwned: 2,
          desc: 'Unlocks all 8 Aether Vanguard blueprints + starter copies. Refunds 2★ per already-owned blueprint.',
          apply: p => unlockVaultBundle(p, ['conduit_wisp','prism_weaver','chrono_skiff','arc_harrier','bastion_pylon','volt_skirmisher','rift_artillery','astral_citadel'], 2)
        },
        {
          id: 'bundle_b2_relay', name: 'Psionic Conduit Command Pack', cost: 40, tag: 'Set II Arsenal', category: 'packs', tier: 'tier-conduit', featured: true,
          bpIds: ['pulse_relay','siphon_mote','relay_beacon','null_beacon','pulse_medic','bastion_breaker','rampart_carrier','monolith_carrier'],
          dupRefundPerOwned: 3,
          desc: 'Unlocks all 8 Psionic Conduit blueprints + starter copies. Refunds 3★ per already-owned blueprint.',
          apply: p => unlockVaultBundle(p, ['pulse_relay','siphon_mote','relay_beacon','null_beacon','pulse_medic','bastion_breaker','rampart_carrier','monolith_carrier'], 3)
        },
        {
          id: 'bundle_b3_apex', name: 'Event Horizon Singularity Pack', cost: 56, tag: 'Set III Arsenal', category: 'packs', tier: 'tier-horizon', featured: true,
          bpIds: ['prism_intercept','grav_puller','mag_warden','overclock_forge','orbit_shredder','vortex_cruiser','singularity_ark','omega_behemoth'],
          dupRefundPerOwned: 4,
          desc: 'Unlocks all 8 Event Horizon blueprints + starter copies. Refunds 4★ per already-owned blueprint.',
          apply: p => unlockVaultBundle(p, ['prism_intercept','grav_puller','mag_warden','overclock_forge','orbit_shredder','vortex_cruiser','singularity_ark','omega_behemoth'], 4)
        },
        // Lab Chassis & Blank Cards
        {
          id: 'std_blank', name: 'Standard Blank Card', cost: 6, tag: 'Lab Chassis', category: 'chassis', tier: 'tier-chassis', chassisKind: 'standard', qtyGrant: 1,
          desc: 'Forge 1 custom blueprint in the Design Lab (Tier 0–3 abilities).',
          apply: p => { p.unlocks.blankCards.standard += 1; return { kind: 'chassis', summary: '+1 Standard Blank Card added to your Design Lab', detail: `You now hold ${p.unlocks.blankCards.standard} Standard Blank Card${p.unlocks.blankCards.standard === 1 ? '' : 's'}.`, refund: 0, ctaTab: 'lab', ctaLabel: 'Open Design Lab →' }; }
        },
        {
          id: 'bundle_3', name: 'Architect 3-Pack', cost: 15, tag: 'Chassis Bundle', category: 'chassis', tier: 'tier-chassis', chassisKind: 'bundle3', qtyGrant: 3,
          desc: '3× Standard Blank Cards for the Design Lab (save 3★ vs. buying individually).',
          apply: p => { p.unlocks.blankCards.standard += 3; return { kind: 'chassis', summary: '+3 Standard Blank Cards added to your Design Lab', detail: `Saved 3★! You now hold ${p.unlocks.blankCards.standard} Standard Blank Cards.`, refund: 0, ctaTab: 'lab', ctaLabel: 'Open Design Lab →' }; }
        },
        {
          id: 'apex_blank', name: 'Apex Blank Card', cost: 20, tag: 'Apex Chassis', category: 'chassis', tier: 'tier-horizon', chassisKind: 'apex', qtyGrant: 1,
          desc: 'Forge 1 custom blueprint equipped with Tier 4 Boss & Singularity abilities.',
          apply: p => { p.unlocks.blankCards.apex += 1; return { kind: 'chassis', summary: '+1 Apex Blank Card added to your Design Lab', detail: `Ready for Tier 4 Boss forging (${p.unlocks.blankCards.apex} Apex Blank held).`, refund: 0, ctaTab: 'lab', ctaLabel: 'Forge Apex Unit →' }; }
        },
        // Pre-Built Combat Units
        {
          id: 'pb_vector', name: 'Vector Optic (4★)', cost: 8, tag: 'Pre-Built Circle', category: 'prebuilt', tier: 'tier-prebuilt',
          preBuilt: { id: 'vault_vector_optic', abilityId: 'longshot', abilityIds: ['focal_flare'], name: 'Vector Optic (Circle)', stars: 4, shape: 'circle', hp: 2, move: 2, range: 2, atk: 4, atkBonus: 0, def: 1, ability: 'Focal Flare (2 EP, Auto-Attack): Reroll 1 blank die (1–2) if rolled.' },
          desc: 'Ranged Circle sniper with Focal Flare precision rerolls. Grants +1 playable copy.',
          apply: p => addCustomUnique(p, { id: 'vault_vector_optic', abilityId: 'longshot', abilityIds: ['focal_flare'], name: 'Vector Optic (Circle)', stars: 4, shape: 'circle', hp: 2, move: 2, range: 2, atk: 4, atkBonus: 0, def: 1, ability: 'Focal Flare (2 EP, Auto-Attack): Reroll 1 blank die (1–2) if rolled.' })
        },
        {
          id: 'pb_volt', name: 'Volt Striker (5★)', cost: 10, tag: 'Pre-Built Square', category: 'prebuilt', tier: 'tier-prebuilt',
          preBuilt: { id: 'vault_volt_striker', abilityId: 'shock_vanguard', abilityIds: ['blitz_maneuver'], name: 'Volt Striker (Square)', stars: 5, shape: 'square', hp: 4, move: 2, range: 1, atk: 4, atkBonus: 0, def: 3, ability: 'Blitz Maneuver (Active 2 EP): Move up to Move stat and immediately attack.' },
          desc: 'Ready-made blitz Square with Blitz Maneuver strike-on-move. Grants +1 playable copy.',
          apply: p => addCustomUnique(p, { id: 'vault_volt_striker', abilityId: 'shock_vanguard', abilityIds: ['blitz_maneuver'], name: 'Volt Striker (Square)', stars: 5, shape: 'square', hp: 4, move: 2, range: 1, atk: 4, atkBonus: 0, def: 3, ability: 'Blitz Maneuver (Active 2 EP): Move up to Move stat and immediately attack.' })
        },
        {
          id: 'pb_titan', name: 'Titan Bastion (8★)', cost: 16, tag: 'Pre-Built Rect', category: 'prebuilt', tier: 'tier-prebuilt',
          preBuilt: { id: 'vault_titan_bastion', abilityId: 'dreadnought', abilityIds: ['heavy_plating'], name: 'Titan Bastion (Rectangle)', stars: 8, shape: 'rect', hp: 8, move: 1, range: 2, atk: 5, atkBonus: 0, def: 8, armor: 1, ability: 'Heavy Plating (Passive): Reduces incoming damage by 1 (min 0).' },
          desc: 'Armored juggernaut Rectangle with Heavy Plating (Armor 1). Grants +1 playable copy.',
          apply: p => addCustomUnique(p, { id: 'vault_titan_bastion', abilityId: null, abilityIds: ['heavy_plating'], name: 'Titan Bastion (Rectangle)', stars: 8, shape: 'rect', hp: 8, move: 1, range: 2, atk: 5, atkBonus: 0, def: 8, armor: 1, ability: 'Heavy Plating (Passive): Reduces incoming damage by 1 (min 0).' })
        },
        // Direct Star Vault Blueprint Unlocks (Aether Vanguard, Psionic Conduit, Event Horizon)
        { id: 'unlock_conduit_wisp', name: 'Conduit Wisp (1★)', cost: 4, tag: 'Aether Vanguard', category: 'blueprints', tier: 'tier-vanguard', bpId: 'conduit_wisp', copies: 2, dupRefund: 2, desc: 'Unlocks Conduit Wisp + 2 starter copies (2★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'conduit_wisp', 2, 2) },
        { id: 'unlock_volt_skirmisher', name: 'Volt Skirmisher (5★)', cost: 9, tag: 'Aether Vanguard', category: 'blueprints', tier: 'tier-vanguard', bpId: 'volt_skirmisher', copies: 2, dupRefund: 4, desc: 'Unlocks Volt Skirmisher + 2 starter copies (4★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'volt_skirmisher', 2, 4) },
        { id: 'unlock_astral_citadel', name: 'Astral Citadel (8★)', cost: 14, tag: 'Aether Vanguard', category: 'blueprints', tier: 'tier-vanguard', bpId: 'astral_citadel', copies: 1, dupRefund: 6, desc: 'Unlocks Astral Citadel + 1 starter copy (6★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'astral_citadel', 1, 6) },
        { id: 'unlock_pulse_medic', name: 'Pulse Medic (4★)', cost: 9, tag: 'Psionic Conduit', category: 'blueprints', tier: 'tier-conduit', bpId: 'pulse_medic', copies: 2, dupRefund: 4, desc: 'Unlocks Pulse Medic + 2 starter copies (4★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'pulse_medic', 2, 4) },
        { id: 'unlock_monolith_carrier', name: 'Monolith Carrier (6★)', cost: 13, tag: 'Psionic Conduit', category: 'blueprints', tier: 'tier-conduit', bpId: 'monolith_carrier', copies: 1, dupRefund: 5, desc: 'Unlocks Monolith Carrier + 1 starter copy (5★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'monolith_carrier', 1, 5) },
        { id: 'unlock_overclock_forge', name: 'Overclock Forge (6★)', cost: 14, tag: 'Event Horizon', category: 'blueprints', tier: 'tier-horizon', bpId: 'overclock_forge', copies: 2, dupRefund: 6, desc: 'Unlocks Overclock Forge + 2 starter copies (6★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'overclock_forge', 2, 6) },
        { id: 'unlock_singularity_ark', name: 'Singularity Ark (9★)', cost: 18, tag: 'Event Horizon', category: 'blueprints', tier: 'tier-horizon', bpId: 'singularity_ark', copies: 1, dupRefund: 8, desc: 'Unlocks Singularity Ark + 1 starter copy (8★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'singularity_ark', 1, 8) },
        { id: 'unlock_omega_behemoth', name: 'Omega Behemoth (9★)', cost: 18, tag: 'Event Horizon', category: 'blueprints', tier: 'tier-horizon', bpId: 'omega_behemoth', copies: 1, dupRefund: 8, desc: 'Unlocks Omega Behemoth + 1 starter copy (8★ refund + 1 copy if already owned).', apply: p => unlockVaultBlueprint(p, 'omega_behemoth', 1, 8) }
      ];

      function playVaultSfx(kind) {
        try {
          if (typeof SFX !== 'undefined' && SFX && typeof SFX.play === 'function') SFX.play(kind);
        } catch (e) {}
      }

      function spawnFloatPop(anchorEl, text, tone = 'gold') {
        try {
          const pop = document.createElement('div');
          pop.className = `td-float-pop ${tone}`;
          pop.textContent = text;
          let x = window.innerWidth / 2;
          let y = window.innerHeight / 2;
          if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
            const r = anchorEl.getBoundingClientRect();
            x = r.left + r.width / 2;
            y = r.top + 4;
          }
          pop.style.left = `${Math.round(x)}px`;
          pop.style.top = `${Math.round(y)}px`;
          document.body.appendChild(pop);
          setTimeout(() => pop.remove(), 900);
        } catch (e) {}
      }

      function animateStarBank(fromVal, toVal) {
        const navEl = document.getElementById('tdLabBanked');
        const heroEl = document.getElementById('tdVaultHeroStars');
        const targets = [navEl, heroEl].filter(Boolean);
        targets.forEach(el => {
          const box = el.closest('.td-lab-pill, .aaa-vault-stat-box') || el;
          box.classList.remove('td-star-bump');
          void box.offsetWidth;
          box.classList.add('td-star-bump');
        });
        const start = Number(fromVal) || 0;
        const end = Number(toVal) || 0;
        if (start === end) return;
        const dur = 360;
        const t0 = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - t0) / dur);
          const ease = 1 - Math.pow(1 - t, 3);
          const cur = Math.round(start + (end - start) * ease);
          if (navEl) navEl.textContent = String(cur);
          if (heroEl) heroEl.textContent = `★ ${cur}`;
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }

      function getVaultItemSvg(it, bpMap) {
        if (it.bpId && typeof window.tdGetBlueprintSVG === 'function') {
          const bp = bpMap.get(it.bpId);
          if (bp) return window.tdGetBlueprintSVG({ bpId: bp.id, shape: bp.shape, abilityId: bp.id, abilityIds: bp.abilityIds }, it.tier === 'tier-horizon' ? 2 : 1);
        }
        if (it.preBuilt && typeof window.tdGetBlueprintSVG === 'function') {
          const pb = it.preBuilt;
          return window.tdGetBlueprintSVG({ bpId: pb.abilityId || pb.id, shape: pb.shape, abilityId: pb.abilityId, abilityIds: pb.abilityIds }, 1);
        }
        if (it.chassisKind === 'apex') {
          return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="rgba(217,70,239,0.22)" stroke="#e879f9" stroke-width="1.8"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="#f0abfc" fill-opacity="0.85"/></svg>`;
        }
        if (it.chassisKind === 'bundle3') {
          return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="11" height="14" rx="2" fill="rgba(34,211,238,0.14)" stroke="#38bdf8" stroke-width="1.4"/><rect x="6.5" y="4.5" width="11" height="14" rx="2" fill="rgba(34,211,238,0.22)" stroke="#67e8f9" stroke-width="1.5"/><rect x="10" y="3" width="11" height="14" rx="2" fill="rgba(15,23,42,0.95)" stroke="#fde68a" stroke-width="1.7"/><path d="M15.5 7.5V12.5M13 10H18" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round"/></svg>`;
        }
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5" fill="rgba(34,211,238,0.16)" stroke="#67e8f9" stroke-width="1.8"/><path d="M12 8.5V15.5M8.5 12H15.5" stroke="#fde68a" stroke-width="1.9" stroke-linecap="round"/></svg>`;
      }

      function unlockVaultBlueprint(prog, bpId, copies = 1, dupRefund = 2) {
        if (!prog.unlocks) prog.unlocks = {};
        if (!Array.isArray(prog.unlocks.ownedBlueprints)) prog.unlocks.ownedBlueprints = [...(SaveManager.BASE_BLUEPRINT_IDS || [])];
        if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...SaveManager.STARTER_COLLECTION };
        const bp = BLUEPRINTS.find(x => x.id === bpId);
        const alreadyOwned = prog.unlocks.ownedBlueprints.includes(bpId);
        if (alreadyOwned) {
          prog.economy.bankedStars += dupRefund;
          prog.collection[bpId] = Math.max(0, Math.floor(prog.collection[bpId] || 0)) + 1;
          return {
            kind: 'duplicate',
            bp,
            copiesAdded: 1,
            totalOwned: prog.collection[bpId],
            refund: dupRefund,
            summary: `+1 Copy of ${bp ? bp.name : bpId} + ${dupRefund}★ Duplicate Refund`,
            detail: `You already unlocked this blueprint, so you received +1 extra copy (${prog.collection[bpId]} owned) and ${dupRefund}★ back!`,
            ctaTab: 'deck',
            ctaLabel: 'Open Deck Builder →'
          };
        }
        prog.unlocks.ownedBlueprints.push(bpId);
        prog.collection[bpId] = Math.max(copies, Math.floor(prog.collection[bpId] || 0));
        return {
          kind: 'blueprint',
          bp,
          copiesAdded: copies,
          totalOwned: prog.collection[bpId],
          refund: 0,
          summary: `Blueprint Unlocked + ${copies} Starter ${copies === 1 ? 'Copy' : 'Copies'}`,
          detail: `${bp ? bp.name : bpId} is now unlocked for Deck Building and its ability is unlocked in the Design Lab!`,
          ctaTab: 'deck',
          ctaLabel: 'Add to Deck →'
        };
      }

      function unlockVaultBundle(prog, bpIds, dupRefundPerOwned = 2) {
        if (!prog.unlocks) prog.unlocks = {};
        if (!Array.isArray(prog.unlocks.ownedBlueprints)) prog.unlocks.ownedBlueprints = [...(SaveManager.BASE_BLUEPRINT_IDS || [])];
        if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...SaveManager.STARTER_COLLECTION };
        const bpMap = new Map(BLUEPRINTS.map(x => [x.id, x]));
        let refund = 0, newlyUnlocked = 0, dupCount = 0;
        const revealed = [];
        for (const bpId of bpIds) {
          const bp = bpMap.get(bpId);
          const copies = bp && bp.shape === 'rect' ? 1 : 2;
          if (prog.unlocks.ownedBlueprints.includes(bpId)) {
            refund += dupRefundPerOwned;
            dupCount++;
            prog.collection[bpId] = Math.max(0, Math.floor(prog.collection[bpId] || 0)) + 1;
            revealed.push({ bp, isNew: false, copiesAdded: 1, refund: dupRefundPerOwned, totalOwned: prog.collection[bpId] });
          } else {
            prog.unlocks.ownedBlueprints.push(bpId);
            prog.collection[bpId] = Math.max(copies, Math.floor(prog.collection[bpId] || 0));
            newlyUnlocked++;
            revealed.push({ bp, isNew: true, copiesAdded: copies, refund: 0, totalOwned: prog.collection[bpId] });
          }
        }
        if (refund > 0) prog.economy.bankedStars += refund;
        return {
          kind: 'pack',
          revealed,
          newlyUnlocked,
          dupCount,
          refund,
          summary: `${newlyUnlocked} New Blueprint${newlyUnlocked === 1 ? '' : 's'} Unlocked${dupCount > 0 ? ` • ${dupCount} Duplicate Cop${dupCount === 1 ? 'y' : 'ies'}` : ''}`,
          detail: refund > 0 ? `Duplicate protection refunded +${refund}★ directly back to your Star Bank!` : 'All 8 set blueprints and their atomic Design Lab abilities are now unlocked!',
          ctaTab: 'deck',
          ctaLabel: 'Build with New Set →'
        };
      }

      function addCustomUnique(prog, bp) {
        if (!Array.isArray(prog.customBlueprints)) prog.customBlueprints = [];
        const existed = prog.customBlueprints.some(x => x.id === bp.id);
        if (!existed) prog.customBlueprints.unshift(bp);
        if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...SaveManager.STARTER_COLLECTION };
        prog.collection[bp.id] = Math.max(0, Math.floor(prog.collection[bp.id] || 0)) + 1;
        return {
          kind: 'prebuilt',
          bp,
          copiesAdded: 1,
          totalOwned: prog.collection[bp.id],
          refund: 0,
          summary: existed ? `+1 Extra Copy Added (${prog.collection[bp.id]} Owned)` : `Pre-Built Unit Acquired (+1 Copy)`,
          detail: `${bp.name} is ready for immediate deployment in your 99★ Deck Builder.`,
          ctaTab: 'deck',
          ctaLabel: 'Equip in Deck Builder →'
        };
      }

      const STAT_PREFIX_POOLS = {
        c_scout:       ['Whisper', 'Glimmer', 'Mote'],
        c_balanced:    ['Helios', 'Equinox', 'Lumen'],
        c_vanguard:    ['Astra', 'Strider', 'Polaris'],
        c_bulwark:     ['Cobalt', 'Ferrite', 'Cairn'],
        c_optic:       ['Parallax', 'Quasar', 'Zenith'],
        c_phalanx:     ['Obsidian', 'Basalt', 'Kestrel'],
        s_blitz:       ['Ion', 'Tempest', 'Surge'],
        s_bulwark:     ['Citadel', 'Granite', 'Rampart'],
        s_executioner: ['Valkyrie', 'Crimson', 'Scythe'],
        s_siege:       ['Solstice', 'Caldera', 'Vulcan'],
        r_bastion:     ['Monolith', 'Fortress', 'Colossus'],
        r_dread:       ['Eclipse', 'Umbra', 'Abyssal'],
        r_sovereign:   ['Nebula', 'Astral', 'Celestia'],
        r_apex:        ['Hyperion', 'Supernova', 'Kronos']
      };
      const VANILLA_SUFFIX_POOLS = {
        circle: ['Probe', 'Scout', 'Orbiter'],
        square: ['Chassis', 'Frame', 'Rig'],
        rect:   ['Cruiser', 'Dreadhull', 'Galleon']
      };
      const ABIL_SUFFIX_POOLS = {
        static_discharge:      ['Capacitor', 'Arc-Cell'],
        split_focus:           ['Bifurcator', 'Twin-Lance'],
        recoil_slide:          ['Skimmer', 'Glider'],
        focal_flare:           ['Heliostat', 'Sightline'],
        grid_defense:          ['Aegis', 'Shieldgrid'],
        blitz_maneuver:        ['Lancer', 'Charger'],
        terrifying_presence:   ['Reaper', 'Dreadblade'],
        aegis_overdrive:       ['Ward', 'Barricade'],
        explosive:             ['Detonator', 'Payload'],
        heavy_plating:         ['Juggernaut', 'Ironclad'],
        spatial_phase:         ['Wraith', 'Phantasm'],
        shrapnel_mortar:       ['Howitzer', 'Bombard'],
        reactive_plating:      ['Parapet', 'Defiance'],
        kinetic_siphon:        ['Harvester', 'Siphon'],
        obliteration_beam:     ['Sovereign', 'Annihilator'],
        point_defense:         ['Interdictor', 'Flak-Swarm'],
        retaliatory_judgement: ['Arbiter', 'Nemesis'],
        ley_anchor:            ['Conduit', 'Waystone'],
        refracted_lance:       ['Prism', 'Refractor'],
        slipstream:            ['Corsair', 'Zephyr'],
        chain_spark:           ['Arcblade', 'Tesla-Coil'],
        tether_wall:           ['Pylon', 'Tether'],
        overcharge_dash:       ['Interceptor', 'Comet'],
        phase_barrage:         ['Artillery', 'Railgun'],
        aegis_bastion:         ['Bulwark', 'Sanctuary'],
        relay_echo:            ['Resonator', 'Amplifier'],
        energy_tap:            ['Leech', 'Drainer'],
        psychic_relay:         ['Oracle', 'Uplink'],
        signal_dampener:       ['Nullifier', 'Jammer'],
        nanite_mend:           ['Apothecary', 'Mender'],
        sunder_plating:        ['Breacher', 'Rupturer'],
        forward_bay:           ['Tender', 'Drop-Bay'],
        hangar_launch:         ['Carrier', 'Launchpad'],
        refraction_catch:      ['Deflector', 'Mirror'],
        tractor_surge:         ['Grappler', 'Trawler'],
        gravitic_anchor:       ['Stabilizer', 'Anchor'],
        conduit_boost:         ['Catalyst', 'Overclocker'],
        polarity_eject:        ['Disruptor', 'Ejector'],
        gyro_sweep:            ['Vortex', 'Cyclone'],
        event_horizon:         ['Singularity', 'Maelstrom'],
        cataclysm_core:        ['Cataclysm', 'Supercell']
      };
      function getExistingNameSet(prog) {
        const set = new Set();
        const norm = (s) => String(s || '').replace(/\s*\([^)]*\)\s*$/g, '').trim().toLowerCase();
        (BLUEPRINTS || []).forEach(b => set.add(norm(b.name)));
        ((prog && prog.customBlueprints) || []).forEach(b => set.add(norm(b.name)));
        return set;
      }
      function autoName(shapeId, block, abil, variantIdx = 0, usedNames = null) {
        const pPool = (block && STAT_PREFIX_POOLS[block.id]) || ['Helios', 'Astra', 'Ion'];
        const sPool = (abil && abil.id && abil.id !== 'none' && ABIL_SUFFIX_POOLS[abil.id])
          || VANILLA_SUFFIX_POOLS[shapeId]
          || ['Probe', 'Frame', 'Cruiser'];
        const totalCombos = pPool.length * sPool.length;
        const start = ((variantIdx % totalCombos) + totalCombos) % totalCombos;
        const pickAt = (idx) => {
          const prefix = pPool[idx % pPool.length];
          const suffix = sPool[Math.floor(idx / pPool.length) % sPool.length];
          return { prefix, suffix, full: `${prefix} ${suffix}` };
        };
        if (!usedNames) return pickAt(start);
        for (let step = 0; step < totalCombos; step++) {
          const cand = pickAt((start + step) % totalCombos);
          if (!usedNames.has(cand.full.toLowerCase())) return cand;
        }
        const base = pickAt(start);
        const romans = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
        for (let m = 0; m < romans.length; m++) {
          const full = `${base.full} Mk ${romans[m]}`;
          if (!usedNames.has(full.toLowerCase())) return { prefix: base.prefix, suffix: base.suffix, full };
        }
        return { prefix: base.prefix, suffix: base.suffix, full: `${base.full} Mk ${Date.now() % 90 + 11}` };
      }

      const ui = { tab: 'lab', cardType: 'standard', shape: 'circle', blockId: 'c_balanced', abilId: 'none', nameVariant: 0, draftQty: {}, sandboxAll: false, filterShape: 'all', filterOwn: 'all', sortBy: 'star_asc' };
      const getProg = () => SaveManager.getSlotProgression(SaveManager.getActiveSlot());
      const saveProg = (p) => SaveManager.saveSlotProgression(SaveManager.getActiveSlot(), p);
      const getAllBPs = (p) => [...BLUEPRINTS, ...(p.customBlueprints || [])];

      function initDraftFromActive() {
        const p = getProg();
        const act = (p.decks || []).find(d => d.id === p.activeDeckId) || (p.decks || [])[0];
        ui.draftQty = {};
        if (act && Array.isArray(act.entries)) {
          act.entries.forEach(e => { ui.draftQty[e.blueprintId] = e.qty; });
        }
      }

      let toastT = null;
      function toast(msg) {
        const el = document.getElementById('tdLabToast');
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(toastT);
        toastT = setTimeout(() => { el.style.display = 'none'; }, 2800);
      }

      function closeLabDialog() {
        const bd = document.getElementById('tdLabDialogBackdrop');
        if (bd) {
          bd.classList.add('hidden');
          bd.style.display = 'none';
          bd.innerHTML = '';
        }
      }
      window.tdCloseLabDialog = closeLabDialog;

      function ensureLabDialogBackdrop() {
        let bd = document.getElementById('tdLabDialogBackdrop');
        if (!bd) {
          const host = document.getElementById('tdLabOverlay') || document.body;
          bd = document.createElement('div');
          bd.id = 'tdLabDialogBackdrop';
          bd.className = 'hidden';
          bd.setAttribute('role', 'dialog');
          bd.setAttribute('aria-modal', 'true');
          bd.style.cssText = 'position:fixed;inset:0;z-index:125;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,0.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);';
          bd.addEventListener('click', (ev) => {
            if (ev.target === bd) closeLabDialog();
          });
          host.appendChild(bd);
        }
        return bd;
      }

      function openLabConfirm({ badge = 'Confirm Action', title = 'Are you sure?', message = '', detail = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm }) {
        const bd = ensureLabDialogBackdrop();
        const btnBg = danger ? 'linear-gradient(135deg,#e11d48,#be123c)' : 'linear-gradient(135deg,#0891b2,#0284c7)';
        const badgeCol = danger ? '#fda4af' : '#67e8f9';
        bd.innerHTML = `
          <div style="width:min(92vw,420px);border-radius:16px;background:linear-gradient(180deg,#0f172a,#020617);border:1.5px solid ${danger ? 'rgba(244,63,94,0.45)' : 'rgba(56,189,248,0.45)'};box-shadow:0 24px 64px rgba(0,0,0,0.85);padding:20px;color:#f1f5f9;">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:${badgeCol};">${escHtml(badge)}</div>
            <h3 style="font-size:17px;font-weight:900;color:#fff;margin:4px 0 8px;">${escHtml(title)}</h3>
            <p style="font-size:13px;color:#e2e8f0;line-height:1.45;margin:0;">${escHtml(message)}</p>
            ${detail ? `<p style="font-size:11px;color:#94a3b8;line-height:1.45;margin:8px 0 0;">${escHtml(detail)}</p>` : ''}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
              <button type="button" id="tdLabDlgCancel" style="padding:9px 12px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer;">${escHtml(cancelLabel)}</button>
              <button type="button" id="tdLabDlgOk" style="padding:9px 12px;border-radius:10px;border:none;background:${btnBg};color:#fff;font-size:12px;font-weight:800;cursor:pointer;">${escHtml(confirmLabel)}</button>
            </div>
          </div>
        `;
        bd.classList.remove('hidden');
        bd.style.display = 'flex';
        const cBtn = document.getElementById('tdLabDlgCancel');
        const okBtn = document.getElementById('tdLabDlgOk');
        if (cBtn) cBtn.onclick = closeLabDialog;
        if (okBtn) {
          okBtn.onclick = () => {
            closeLabDialog();
            if (typeof onConfirm === 'function') onConfirm();
          };
          okBtn.focus();
        }
      }

      function openLabPrompt({ badge = 'Input', title = 'Enter Value', message = '', placeholder = '', initialValue = '', maxLength = 48, multiline = false, confirmLabel = 'Save', cancelLabel = 'Cancel', onSubmit }) {
        const bd = ensureLabDialogBackdrop();
        const fieldHtml = multiline
          ? `<textarea id="tdLabDlgInput" rows="4" placeholder="${escHtml(placeholder)}" style="width:100%;margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid #334155;background:#020617;color:#f8fafc;font-family:ui-monospace,monospace;font-size:11.5px;resize:vertical;outline:none;">${escHtml(initialValue)}</textarea>`
          : `<input id="tdLabDlgInput" type="text" maxlength="${Number(maxLength) || 48}" value="${escHtml(initialValue)}" placeholder="${escHtml(placeholder)}" style="width:100%;margin-top:10px;padding:9px 12px;border-radius:10px;border:1px solid #334155;background:#020617;color:#f8fafc;font-size:13px;outline:none;" />`;
        bd.innerHTML = `
          <div style="width:min(92vw,460px);border-radius:16px;background:linear-gradient(180deg,#0f172a,#020617);border:1.5px solid rgba(56,189,248,0.45);box-shadow:0 24px 64px rgba(0,0,0,0.85);padding:20px;color:#f1f5f9;">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#67e8f9;">${escHtml(badge)}</div>
            <h3 style="font-size:17px;font-weight:900;color:#fff;margin:4px 0 6px;">${escHtml(title)}</h3>
            ${message ? `<p style="font-size:12px;color:#cbd5e1;line-height:1.4;margin:0;">${escHtml(message)}</p>` : ''}
            ${fieldHtml}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
              <button type="button" id="tdLabDlgCancel" style="padding:9px 12px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer;">${escHtml(cancelLabel)}</button>
              <button type="button" id="tdLabDlgOk" style="padding:9px 12px;border-radius:10px;border:none;background:linear-gradient(135deg,#0891b2,#0284c7);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">${escHtml(confirmLabel)}</button>
            </div>
          </div>
        `;
        bd.classList.remove('hidden');
        bd.style.display = 'flex';
        const inp = document.getElementById('tdLabDlgInput');
        const cBtn = document.getElementById('tdLabDlgCancel');
        const okBtn = document.getElementById('tdLabDlgOk');
        const submit = () => {
          const val = inp ? inp.value : '';
          closeLabDialog();
          if (typeof onSubmit === 'function') onSubmit(val);
        };
        if (cBtn) cBtn.onclick = closeLabDialog;
        if (okBtn) okBtn.onclick = submit;
        if (inp) {
          inp.focus();
          if (!multiline && typeof inp.select === 'function') inp.select();
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { e.preventDefault(); closeLabDialog(); }
            else if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
          });
        }
      }

      function deckTotals(p) {
        let stars = 0, cards = 0;
        const bySh = { circle: [0, 0], square: [0, 0], rect: [0, 0] };
        getAllBPs(p).forEach(bp => {
          const q = Math.max(0, ui.draftQty[bp.id] || 0);
          const sc = Number(bp.stars ?? bp.star ?? 1);
          if (q > 0) {
            cards += q; stars += q * sc;
            if (bySh[bp.shape]) { bySh[bp.shape][0] += q; bySh[bp.shape][1] += q * sc; }
          }
        });
        return { stars, cards, bySh };
      }

      function renderAll() {
        const p = getProg();
        const dt = deckTotals(p);
        const _ms = document.getElementById('tdMenuLabStars'); if (_ms) _ms.textContent = `${p.economy.bankedStars}★`; if (typeof window.tdSyncPilotRibbon === 'function') window.tdSyncPilotRibbon();
        document.getElementById('tdLabBanked').textContent = p.economy.bankedStars;
        document.getElementById('tdLabStd').textContent = p.unlocks.blankCards.standard;
        document.getElementById('tdLabApex').textContent = p.unlocks.blankCards.apex;
        document.getElementById('tdLabNavDeckStars').textContent = dt.stars;
        document.getElementById('tdLabProfileName').textContent = SaveManager.getProfileName() || 'Player';
        const actDeck = (p.decks || []).find(d => d.id === p.activeDeckId);
        document.getElementById('tdLabActiveDeckName').textContent = actDeck ? actDeck.name : 'Original Starter 99★';

        document.querySelectorAll('.td-lab-tab').forEach(b => {
          const on = b.dataset.tab === ui.tab;
          b.style.background = on ? '#0891b2' : '#0f172a';
          b.style.color = on ? '#fff' : '#cbd5e1';
          b.style.border = on ? 'none' : '1px solid #334155';
        });
        document.getElementById('tdLabViewLab').style.display = ui.tab === 'lab' ? 'grid' : 'none';
        document.getElementById('tdLabViewVault').style.display = ui.tab === 'vault' ? 'block' : 'none';
        document.getElementById('tdLabViewDeck').style.display = ui.tab === 'deck' ? 'block' : 'none';

        if (ui.tab === 'lab') renderLab(p);
        if (ui.tab === 'vault') renderVault(p);
        if (ui.tab === 'deck') renderDeck(p, dt);
      }

      function btnStyle(active, disabled) {
        return `text-align:left;padding:8px 10px;border-radius:10px;cursor:${disabled ? 'not-allowed' : 'pointer'};opacity:${disabled ? '0.42' : '1'};background:${active ? '#164e63' : '#020617'};border:1px solid ${active ? '#22d3ee' : '#1e293b'};color:#e2e8f0;font-size:11px;`;
      }

      function renderLab(p) {
        document.getElementById('tdLabSlotCard').innerHTML = [
          ['standard', 'Standard Blank', `${p.unlocks.blankCards.standard} left (Tier 0–3)`],
          ['apex', 'Apex Blank', `${p.unlocks.blankCards.apex} left (Tier 4 Boss)`]
        ].map(([id, lbl, sub]) => `<button type="button" class="td-card-opt" data-v="${id}" style="${btnStyle(ui.cardType === id, false)}"><div style="font-weight:800;color:#fff;">${lbl}</div><div style="font-size:10px;color:#94a3b8;margin-top:2px;">${sub}</div></button>`).join('');

        const unlockedShapes = new Set(p.unlocks.shapes || ['circle']);
        if (!ui.sandboxAll && !unlockedShapes.has(ui.shape)) ui.shape = 'circle';
        const shapeReq = { circle: 'Unlocked', square: 'VS Comp Medium', rect: 'VS Comp Extreme' };
        document.getElementById('tdLabSlotShape').innerHTML = Object.values(SHAPES).map(s => {
          const locked = !ui.sandboxAll && !unlockedShapes.has(s.id);
          return `<button type="button" class="td-shape-opt" data-v="${s.id}" ${locked ? 'disabled' : ''} style="${btnStyle(ui.shape === s.id, locked)}"><div style="font-weight:800;color:#fff;">${s.label}${locked ? ' 🔒' : ''}</div><div style="font-size:10px;color:${locked ? '#94a3b8' : '#67e8f9'};">${locked ? shapeReq[s.id] : `${s.ep} EP • ${s.minStar}–${s.maxStar}★`}</div></button>`;
        }).join('');

        const unlockedBlocks = new Set(['c_scout', 'c_balanced', 'c_vanguard', ...(p.unlocks.statBlocks || [])]);
        const blocks = STAT_BLOCKS.filter(b => b.shape === ui.shape);
        const firstOpenBlk = blocks.find(b => ui.sandboxAll || unlockedBlocks.has(b.id)) || blocks[0];
        if (!blocks.some(b => b.id === ui.blockId && (ui.sandboxAll || unlockedBlocks.has(b.id)))) ui.blockId = firstOpenBlk.id;
        document.getElementById('tdLabSlotBlock').innerHTML = blocks.map(b => {
          const locked = !ui.sandboxAll && !unlockedBlocks.has(b.id);
          return `<button type="button" class="td-blk-opt" data-v="${b.id}" ${locked ? 'disabled' : ''} style="${btnStyle(ui.blockId === b.id, locked)}"><div style="display:flex;justify-content:space-between;font-weight:800;color:#fff;"><span>${b.name}${locked ? ' 🔒' : ''}</span><span style="color:#fcd34d;">+${b.val}★</span></div><div style="font-size:10px;color:#94a3b8;margin-top:2px;">HP:${b.hp} MV:${b.move} RNG:${b.range} ATK:${b.atk}+${b.atkBonus ?? 0} DEF:${b.def}</div></button>`;
        }).join('');

        const isApex = ui.cardType === 'apex';
        const unlockedAbils = new Set((p.unlocks.abilities || []).map(x => String(x).toLowerCase()));
        if (!isApex && ABILITIES.find(a => a.id === ui.abilId)?.apex) ui.abilId = 'none';
        if (ui.shape !== 'rect' && ABILITIES.find(a => a.id === ui.abilId)?.rectOnly) ui.abilId = 'none';
        document.getElementById('tdLabSlotAbil').innerHTML = ABILITIES.map(a => {
          const apexLock = a.apex && !isApex;
          const shapeLock = !!a.rectOnly && ui.shape !== 'rect';
          const ownedBpsSet = new Set(p.unlocks.ownedBlueprints || []);
          const baseBpIds = SaveManager.BASE_BLUEPRINT_IDS || [];
          const unlockedByBp = !!(a.bpMap && ownedBpsSet.has(a.bpMap) && !baseBpIds.includes(a.bpMap));
          const progLock = !ui.sandboxAll && a.id !== 'none' && a.id !== 'static_discharge' && !unlockedAbils.has(a.name.toLowerCase()) && !unlockedByBp;
          const locked = apexLock || shapeLock || progLock;
          const sub = apexLock ? 'APEX CARD ONLY' : (shapeLock ? 'RECTANGLE ONLY' : (progLock ? `🔒 ${a.req || 'Progression Unlock'}` : a.cat.toUpperCase()));
          return `<button type="button" class="td-abil-opt" data-v="${a.id}" ${locked ? 'disabled' : ''} style="${btnStyle(ui.abilId === a.id, locked)}"><div style="display:flex;justify-content:space-between;font-weight:700;color:#fff;"><span>${a.name}</span><span style="color:${a.apex ? '#f0abfc' : '#fcd34d'};">+${a.mod}★</span></div><div style="font-size:9px;color:#94a3b8;">${sub}</div></button>`;
        }).join('');

        const sh = SHAPES[ui.shape];
        const blk = STAT_BLOCKS.find(b => b.id === ui.blockId);
        const ab = ABILITIES.find(a => a.id === ui.abilId);
        const usedNames = getExistingNameSet(p);
        const nm = autoName(ui.shape, blk, ab, ui.nameVariant, usedNames);
        const cost = sh.floor + blk.val + ab.mod;
        const okRange = cost >= sh.minStar && cost <= sh.maxStar;
        const hasBlank = (isApex ? p.unlocks.blankCards.apex : p.unlocks.blankCards.standard) > 0;

        document.getElementById('tdPrevName').textContent = nm.full;
        document.getElementById('tdPrevParts').textContent = `Chassis: ${nm.prefix} • Role: ${nm.suffix} • ${sh.label} (${sh.bays})`;
        document.getElementById('tdPrevStar').textContent = `${cost}★`;
        document.getElementById('tdPrevValid').textContent = okRange ? `VALID (${sh.minStar}–${sh.maxStar}★)` : `OUT OF RANGE (${sh.minStar}–${sh.maxStar}★)`;
        document.getElementById('tdPrevValid').style.color = okRange ? '#34d399' : '#fb7185';
        document.getElementById('tdPrevFormula').innerHTML = `<div><div style="color:#94a3b8;">Floor</div><strong style="color:#fff;">${sh.floor}★</strong></div><div><div style="color:#94a3b8;">Stats</div><strong style="color:#67e8f9;">+${blk.val}★</strong></div><div><div style="color:#94a3b8;">Ability</div><strong style="color:#f0abfc;">+${ab.mod}★</strong></div>`;
        const baseSameShape = BLUEPRINTS.filter(b => b.shape === ui.shape);
        const closestBase = baseSameShape.slice().sort((a, b) => Math.abs(a.stars - cost) - Math.abs(b.stars - cost))[0];
        const fmtDelta = (d) => d === 0 ? '' : ` <span style="font-size:9px;color:${d > 0 ? '#34d399' : '#fb7185'};">(${d > 0 ? '+' : ''}${d})</span>`;
        const deltaRow = (l, v, bv) => closestBase ? fmtDelta(v - bv) : '';
        document.getElementById('tdPrevStats').innerHTML = [['HP', blk.hp, 8, '#10b981', closestBase?.hp ?? blk.hp], ['MV', blk.move, 3, '#0ea5e9', closestBase?.move ?? blk.move], ['RNG', blk.range, 3, '#f59e0b', closestBase?.range ?? blk.range], ['ATK', blk.atk + (blk.atkBonus ?? 0), 9, '#f43f5e', (closestBase?.atk ?? blk.atk) + (closestBase?.atkBonus ?? 0)], ['DEF', blk.def, 8, '#6366f1', closestBase?.def ?? blk.def]]
          .map(([l, v, m, c, bv]) => `<div style="display:flex;align-items:center;gap:8px;"><span style="width:30px;font-weight:700;color:#94a3b8;">${l}</span><div style="flex:1;height:6px;border-radius:99px;background:#020617;overflow:hidden;"><div style="height:100%;width:${Math.min(100, Math.round(v/m*100))}%;background:${c};"></div></div><span style="width:54px;text-align:right;font-weight:800;color:#fff;">${v}${deltaRow(l, v, bv)}</span></div>`).join('')
          + (closestBase ? `<div style="font-size:9px;color:#64748b;text-align:right;margin-top:2px;">vs. ${escHtml(closestBase.name)} (${closestBase.stars}★)</div>` : '');
        document.getElementById('tdPrevAbilBox').innerHTML = `<strong style="color:${ab.apex ? '#f0abfc' : '#67e8f9'};">${ab.name}</strong><div style="color:#cbd5e1;margin-top:3px;">${ab.desc}</div>`;
        window.__tdLabPreviewState = { shape: ui.shape, abilId: ab.id, abilityId: ab.bpMap || null, isApex, name: nm.full, stars: cost, blk };
        if (typeof window.tdRefreshLabTokenPreview === 'function') window.tdRefreshLabTokenPreview();

        const mb = document.getElementById('tdMintBtn');
        mb.disabled = !(okRange && hasBlank);
        mb.style.opacity = mb.disabled ? '0.45' : '1';
        mb.textContent = !hasBlank ? `Need 1 ${isApex ? 'Apex' : 'Standard'} Blank Card (Visit Star Vault)` : !okRange ? `Adjust pieces to fit ${sh.minStar}–${sh.maxStar}★` : `Forge "${nm.full}" (${cost}★)`;

        const list = p.customBlueprints || [];
        document.getElementById('tdCustomCount').textContent = list.length;
        document.getElementById('tdCustomList').innerHTML = list.length
          ? list.map(bp => {
              const owned = (p.collection && p.collection[bp.id]) || 0;
              return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:9px;background:#020617;border:1px solid #1e293b;">
                <div style="min-width:0;flex:1;"><strong style="color:#fff;">${escHtml(bp.name)}</strong><div style="font-size:10px;color:#94a3b8;">${bp.shape.toUpperCase()} • HP:${bp.hp} ATK:${bp.atk}+${bp.atkBonus ?? 0} DEF:${bp.def} • Owned: <strong style="color:#fcd34d;">${owned}</strong></div></div>
                <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                  <strong style="color:#fcd34d;margin-right:4px;">${bp.stars}★</strong>
                  <button type="button" class="td-bp-rename" data-id="${bp.id}" title="Rename" style="padding:3px 6px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;font-size:10px;cursor:pointer;">✎</button>
                  <button type="button" class="td-bp-dup" data-id="${bp.id}" title="Duplicate as Draft (0 owned)" style="padding:3px 6px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;font-size:10px;cursor:pointer;">⧉</button>
                  <button type="button" class="td-bp-del" data-id="${bp.id}" title="Delete" style="padding:3px 6px;border-radius:6px;border:1px solid #7f1d1d;background:#1f0a0a;color:#fda4af;font-size:10px;cursor:pointer;">✕</button>
                </div>
              </div>`;
            }).join('')
          : 'None forged yet.';
        document.querySelectorAll('.td-bp-rename').forEach(b => b.onclick = () => {
          const prog = getProg();
          const bp = (prog.customBlueprints || []).find(x => x.id === b.dataset.id);
          if (!bp) return;
          openLabPrompt({
            badge: 'Design Lab',
            title: 'Rename Custom Blueprint',
            message: 'Choose a new display name for this custom blueprint.',
            initialValue: bp.name,
            maxLength: 48,
            confirmLabel: 'Save Name',
            onSubmit: (next) => {
              if (!next || !next.trim()) return;
              const fresh = getProg();
              const target = (fresh.customBlueprints || []).find(x => x.id === b.dataset.id);
              if (!target) return;
              target.name = next.trim().slice(0, 48);
              saveProg(fresh);
              toast('Blueprint renamed.');
              renderAll();
            }
          });
        });
        document.querySelectorAll('.td-bp-dup').forEach(b => b.onclick = () => {
          const prog = getProg();
          const bp = (prog.customBlueprints || []).find(x => x.id === b.dataset.id);
          if (!bp) return;
          const copy = {
            ...bp,
            abilityIds: Array.isArray(bp.abilityIds) ? [...bp.abilityIds] : [],
            id: `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            name: `${bp.name} (Copy)`
          };
          prog.customBlueprints.unshift(copy);
          if (!prog.collection || typeof prog.collection !== 'object') prog.collection = {};
          // Clone as a 0-owned draft blueprint so duplicating cannot grant free salvageable stars
          prog.collection[copy.id] = 0;
          saveProg(prog);
          toast(`Duplicated "${bp.name}" as draft blueprint (0 owned — craft copies in Deck Builder).`);
          renderAll();
        });
        document.querySelectorAll('.td-bp-del').forEach(b => b.onclick = () => {
          const prog = getProg();
          const bp = (prog.customBlueprints || []).find(x => x.id === b.dataset.id);
          if (!bp) return;
          openLabConfirm({
            badge: 'Delete Blueprint',
            title: `Delete "${bp.name}"?`,
            message: 'This custom blueprint will be permanently deleted and removed from all saved decks.',
            detail: 'Any owned copies of this custom blueprint will also be cleared.',
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: () => {
              const fresh = getProg();
              fresh.customBlueprints = (fresh.customBlueprints || []).filter(x => x.id !== b.dataset.id);
              delete ui.draftQty[b.dataset.id];
              if (fresh.collection) delete fresh.collection[b.dataset.id];
              (fresh.decks || []).forEach(d => { d.entries = (d.entries || []).filter(e => e.blueprintId !== b.dataset.id); });
              saveProg(fresh);
              toast(`Deleted "${bp.name}".`);
              renderAll();
            }
          });
        });

        const pulseTokenPreview = () => {
          const stg = document.getElementById('tdLabTokenPreview');
          if (!stg) return;
          stg.classList.remove('td-token-pulse');
          void stg.offsetWidth;
          stg.classList.add('td-token-pulse');
        };
        document.querySelectorAll('.td-card-opt').forEach(el => el.onclick = () => { playVaultSfx('vault_tap'); ui.cardType = el.dataset.v; renderAll(); pulseTokenPreview(); });
        document.querySelectorAll('.td-shape-opt').forEach(el => el.onclick = () => { playVaultSfx('vault_tap'); ui.shape = el.dataset.v; ui.nameVariant = 0; renderAll(); pulseTokenPreview(); });
        document.querySelectorAll('.td-blk-opt').forEach(el => el.onclick = () => { playVaultSfx('vault_tap'); ui.blockId = el.dataset.v; ui.nameVariant = 0; renderAll(); pulseTokenPreview(); });
        document.querySelectorAll('.td-abil-opt').forEach(el => el.onclick = () => { playVaultSfx('vault_tap'); ui.abilId = el.dataset.v; ui.nameVariant = 0; renderAll(); pulseTokenPreview(); });
        const rrBtn = document.getElementById('tdRerollNameBtn');
        if (rrBtn) rrBtn.onclick = () => { playVaultSfx('vault_tap'); ui.nameVariant = (ui.nameVariant || 0) + 1; renderAll(); pulseTokenPreview(); };
      }

      function buildSparksHtml(tier) {
        const palette = tier === 'tier-horizon'
          ? ['#f0abfc', '#e879f9', '#fde68a', '#67e8f9']
          : tier === 'tier-vanguard'
            ? ['#6ee7b7', '#34d399', '#fde68a', '#67e8f9']
            : ['#fde68a', '#fbbf24', '#67e8f9', '#f8fafc'];
        let html = '';
        for (let i = 0; i < 14; i++) {
          const ang = Math.round((360 / 14) * i + (i % 2 ? 9 : -6));
          const dist = 62 + (i % 3) * 26;
          const col = palette[i % palette.length];
          html += `<span class="aaa-reveal-spark" style="--ang:${ang}deg;--dist:-${dist}px;--spark-col:${col};"></span>`;
        }
        return html;
      }

      function openVaultConfirmModal(it, p, bpMap, onConfirm) {
        playVaultSfx('vault_confirm');
        const bd = ensureLabDialogBackdrop();
        const ownedSet = new Set((p.unlocks && p.unlocks.ownedBlueprints) || []);
        const curStars = p.economy.bankedStars;
        let estRefund = 0;
        let previewHtml = '';

        if (it.bpIds) {
          const ownedInPack = it.bpIds.filter(id => ownedSet.has(id)).length;
          estRefund = ownedInPack * (it.dupRefundPerOwned || 2);
          const chips = it.bpIds.map(id => {
            const bp = bpMap.get(id);
            const isOwned = ownedSet.has(id);
            const nm = bp ? bp.name.replace(/\s*\([^)]*\)/, '') : id;
            return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:7px;font-size:10px;font-weight:800;background:${isOwned ? 'rgba(16,185,129,0.14)' : 'rgba(15,23,42,0.92)'};border:1px solid ${isOwned ? 'rgba(52,211,153,0.48)' : 'rgba(71,85,105,0.65)'};color:${isOwned ? '#6ee7b7' : '#e2e8f0'};">${escHtml(nm)} ${isOwned ? '✓' : 'NEW'}</span>`;
          }).join('');
          previewHtml = `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:10px;">${chips}</div>`;
        } else if (it.bpId) {
          const bp = bpMap.get(it.bpId);
          const isOwned = ownedSet.has(it.bpId);
          if (isOwned) estRefund = it.dupRefund || 0;
          if (bp) {
            previewHtml = `
              <div class="aaa-vault-stat-row" style="margin-top:10px;">
                <span class="aaa-vault-stat-chip">HP ${bp.hp}</span>
                <span class="aaa-vault-stat-chip">MV ${bp.move}</span>
                <span class="aaa-vault-stat-chip">RNG ${bp.range}</span>
                <span class="aaa-vault-stat-chip">ATK ${bp.atk}${bp.atkBonus ? `+${bp.atkBonus}` : ''}</span>
                <span class="aaa-vault-stat-chip">DEF ${bp.def}</span>
              </div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(2,6,23,0.75);border:1px solid rgba(51,65,85,0.6);line-height:1.4;">${escHtml(bp.ability)}</div>`;
          }
        } else if (it.preBuilt) {
          const pb = it.preBuilt;
          previewHtml = `
            <div class="aaa-vault-stat-row" style="margin-top:10px;">
              <span class="aaa-vault-stat-chip">HP ${pb.hp}</span>
              <span class="aaa-vault-stat-chip">MV ${pb.move}</span>
              <span class="aaa-vault-stat-chip">RNG ${pb.range}</span>
              <span class="aaa-vault-stat-chip">ATK ${pb.atk}</span>
              <span class="aaa-vault-stat-chip">DEF ${pb.def}</span>
              ${pb.armor ? `<span class="aaa-vault-stat-chip">ARMOR ${pb.armor}</span>` : ''}
            </div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(2,6,23,0.75);border:1px solid rgba(51,65,85,0.6);line-height:1.4;">${escHtml(pb.ability)}</div>`;
        }

        const afterStars = curStars - it.cost + estRefund;
        bd.innerHTML = `
          <div class="aaa-vault-modal ${it.tier || 'tier-chassis'}">
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="aaa-vault-emblem-box" style="width:54px;height:54px;">${getVaultItemSvg(it, bpMap)}</div>
              <div style="min-width:0;flex:1;">
                <div style="font-size:9.5px;font-weight:900;letter-spacing:0.18em;text-transform:uppercase;color:var(--tier-tag-text,#fde68a);">Confirm Star Vault Purchase</div>
                <h3 style="font-size:18px;font-weight:900;color:#fff;margin:2px 0 0;">${escHtml(it.name)}</h3>
                <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${escHtml(it.tag)} &bull; Cost: <strong style="color:#fde68a;">${it.cost}★</strong></div>
              </div>
            </div>
            <p style="font-size:12px;color:#cbd5e1;line-height:1.45;margin:10px 0 0;">${escHtml(it.desc)}</p>
            ${previewHtml}
            <div class="aaa-vault-ledger">
              <div class="aaa-vault-ledger-col">
                <div class="aaa-vault-ledger-lbl">Current Balance</div>
                <div class="aaa-vault-ledger-num" style="color:#fde68a;">★ ${curStars}</div>
              </div>
              <div style="font-size:18px;font-weight:900;color:#64748b;">→</div>
              <div class="aaa-vault-ledger-col">
                <div class="aaa-vault-ledger-lbl">After Purchase</div>
                <div class="aaa-vault-ledger-num" style="color:#6ee7b7;">★ ${afterStars}</div>
                ${estRefund > 0 ? `<div style="font-size:10px;font-weight:800;color:#67e8f9;margin-top:2px;">Includes +${estRefund}★ Refund</div>` : ''}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1.35fr;gap:10px;">
              <button type="button" id="tdLabDlgCancel" class="td-tactile-btn" style="padding:10px 12px;border-radius:11px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;font-weight:800;cursor:pointer;">Cancel</button>
              <button type="button" id="tdLabDlgOk" class="td-tactile-btn aaa-vault-buy ready" style="padding:10px 14px;font-size:12px;">Confirm Unlock (${it.cost}★)</button>
            </div>
          </div>
        `;
        bd.classList.remove('hidden');
        bd.style.display = 'flex';
        const cBtn = document.getElementById('tdLabDlgCancel');
        const okBtn = document.getElementById('tdLabDlgOk');
        if (cBtn) cBtn.onclick = () => { playVaultSfx('vault_tap'); closeLabDialog(); };
        if (okBtn) {
          okBtn.onclick = () => {
            closeLabDialog();
            if (typeof onConfirm === 'function') onConfirm();
          };
          okBtn.focus();
        }
      }

      function openVaultRevealModal(it, receipt, bpMap, newBalance) {
        const bd = ensureLabDialogBackdrop();
        const isPack = receipt && receipt.kind === 'pack';
        const tier = it.tier || 'tier-chassis';
        const sparks = buildSparksHtml(tier);

        let stageBody = '';
        if (isPack) {
          const cardsHtml = (receipt.revealed || []).map((entry, idx) => {
            const bp = entry.bp;
            const svg = bp && typeof window.tdGetBlueprintSVG === 'function'
              ? window.tdGetBlueprintSVG({ bpId: bp.id, shape: bp.shape, abilityId: bp.id, abilityIds: bp.abilityIds }, tier === 'tier-horizon' ? 2 : 1)
              : '';
            const shortName = bp ? bp.name.replace(/\s*\([^)]*\)/, '') : 'Blueprint';
            return `<div class="aaa-reveal-pack-item ${entry.isNew ? 'is-new' : 'is-dup'}" style="--stagger:${idx * 65}ms;">
              <div style="width:40px;height:40px;">${svg}</div>
              <div style="font-size:11px;font-weight:900;color:#f8fafc;line-height:1.2;">${escHtml(shortName)}</div>
              <div style="font-size:9.5px;font-weight:900;color:${entry.isNew ? '#fde68a' : '#67e8f9'};">${entry.isNew ? `★ NEW (+${entry.copiesAdded})` : `+1 Copy • +${entry.refund}★`}</div>
            </div>`;
          }).join('');
          stageBody = `<div class="aaa-reveal-pack-grid">${cardsHtml}</div>`;
        } else {
          stageBody = `<div class="aaa-reveal-hero-card">${getVaultItemSvg(it, bpMap)}</div>`;
        }

        const ctaBtn = receipt && receipt.ctaTab
          ? `<button type="button" id="tdVaultRevealCta" class="td-tactile-btn" style="padding:10px 14px;border-radius:11px;border:1px solid rgba(34,211,238,0.6);background:linear-gradient(135deg,#0891b2,#0284c7);color:#fff;font-size:12px;font-weight:900;cursor:pointer;">${escHtml(receipt.ctaLabel || 'Inspect Now →')}</button>`
          : '';

        bd.innerHTML = `
          <div class="aaa-vault-modal ${isPack ? 'is-wide' : ''} ${tier}">
            <div class="aaa-reveal-stage">
              <div class="aaa-reveal-rays"></div>
              ${sparks}
              <div style="position:relative;z-index:2;font-size:10px;font-weight:900;letter-spacing:0.22em;text-transform:uppercase;color:var(--tier-tag-text,#fde68a);margin-bottom:8px;">${isPack ? 'ARSENAL PACK UNLOCKED' : 'ACQUISITION COMPLETE'}</div>
              ${stageBody}
            </div>
            <div style="text-align:center;">
              <h3 style="font-size:20px;font-weight:900;color:#fff;margin:0;">${escHtml(it.name)}</h3>
              <div style="font-size:12.5px;font-weight:800;color:#6ee7b7;margin-top:5px;">${escHtml((receipt && receipt.summary) || 'Added to your collection!')}</div>
              <p style="font-size:11.5px;color:#cbd5e1;line-height:1.45;margin:6px 0 0;">${escHtml((receipt && receipt.detail) || '')}</p>
              <div style="display:inline-flex;align-items:center;gap:10px;margin-top:12px;padding:6px 14px;border-radius:999px;background:rgba(2,6,23,0.86);border:1px solid rgba(251,191,36,0.42);font-family:var(--font-mono-tabular,monospace);font-size:12px;font-weight:900;">
                <span style="color:#fda4af;">−${it.cost}★</span>
                ${receipt && receipt.refund > 0 ? `<span style="color:#67e8f9;">+${receipt.refund}★ Refund</span>` : ''}
                <span style="color:#64748b;">|</span>
                <span style="color:#fde68a;">Balance: ★ ${newBalance}</span>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:${ctaBtn ? '1fr 1fr' : '1fr'};gap:10px;margin-top:16px;">
              <button type="button" id="tdVaultRevealClose" class="td-tactile-btn" style="padding:10px 14px;border-radius:11px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-size:12px;font-weight:800;cursor:pointer;">Continue Shopping</button>
              ${ctaBtn}
            </div>
          </div>
        `;
        bd.classList.remove('hidden');
        bd.style.display = 'flex';
        const closeBtn = document.getElementById('tdVaultRevealClose');
        const goBtn = document.getElementById('tdVaultRevealCta');
        if (closeBtn) {
          closeBtn.onclick = () => { playVaultSfx('vault_tap'); closeLabDialog(); };
          closeBtn.focus();
        }
        if (goBtn && receipt && receipt.ctaTab) {
          goBtn.onclick = () => {
            playVaultSfx('vault_tap');
            closeLabDialog();
            ui.tab = receipt.ctaTab;
            renderAll();
          };
        }
      }

      function openForgeRevealModal(bp, isApex) {
        const bd = ensureLabDialogBackdrop();
        const tier = isApex ? 'tier-horizon' : 'tier-conduit';
        const sparks = buildSparksHtml(tier);
        const svg = typeof window.tdGetBlueprintSVG === 'function'
          ? window.tdGetBlueprintSVG({ bpId: bp.abilityId || '', shape: bp.shape, abilityId: bp.abilityId || '', abilityIds: bp.abilityIds || [] }, isApex ? 2 : 1)
          : '';
        bd.innerHTML = `
          <div class="aaa-vault-modal ${tier}">
            <div class="aaa-reveal-stage">
              <div class="aaa-reveal-rays"></div>
              ${sparks}
              <div style="position:relative;z-index:2;font-size:10px;font-weight:900;letter-spacing:0.22em;text-transform:uppercase;color:${isApex ? '#f0abfc' : '#fde68a'};margin-bottom:8px;">${isApex ? 'APEX BLUEPRINT FORGED' : 'CUSTOM BLUEPRINT FORGED'}</div>
              <div class="aaa-reveal-hero-card">${svg}</div>
            </div>
            <div style="text-align:center;">
              <h3 style="font-size:19px;font-weight:900;color:#fff;margin:0;">${escHtml(bp.name)}</h3>
              <div style="font-size:12px;font-weight:800;color:#6ee7b7;margin-top:4px;">${bp.stars}★ ${bp.shape.toUpperCase()} &bull; +1 Playable Copy Added</div>
              <div class="aaa-vault-stat-row" style="justify-content:center;margin-top:10px;">
                <span class="aaa-vault-stat-chip">HP ${bp.hp}</span>
                <span class="aaa-vault-stat-chip">MV ${bp.move}</span>
                <span class="aaa-vault-stat-chip">RNG ${bp.range}</span>
                <span class="aaa-vault-stat-chip">ATK ${bp.atk}${bp.atkBonus ? `+${bp.atkBonus}` : ''}</span>
                <span class="aaa-vault-stat-chip">DEF ${bp.def}</span>
              </div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:10px;padding:8px 10px;border-radius:10px;background:rgba(2,6,23,0.78);border:1px solid rgba(51,65,85,0.65);line-height:1.4;">${escHtml(bp.ability)}</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px;">
              <button type="button" id="tdForgeRevealClose" class="td-tactile-btn" style="padding:10px 14px;border-radius:11px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font-size:12px;font-weight:800;cursor:pointer;">Forge Another</button>
              <button type="button" id="tdForgeRevealDeck" class="td-tactile-btn" style="padding:10px 14px;border-radius:11px;border:1px solid rgba(52,211,153,0.6);background:linear-gradient(135deg,#059669,#10b981);color:#022c22;font-size:12px;font-weight:900;cursor:pointer;">Equip in Deck Builder →</button>
            </div>
          </div>
        `;
        bd.classList.remove('hidden');
        bd.style.display = 'flex';
        const cBtn = document.getElementById('tdForgeRevealClose');
        const dBtn = document.getElementById('tdForgeRevealDeck');
        if (cBtn) { cBtn.onclick = () => { playVaultSfx('vault_tap'); closeLabDialog(); }; cBtn.focus(); }
        if (dBtn) {
          dBtn.onclick = () => {
            playVaultSfx('vault_tap');
            closeLabDialog();
            ui.tab = 'deck';
            renderAll();
          };
        }
      }

      function renderVault(p) {
        if (!ui.vaultFilter) ui.vaultFilter = 'all';
        const bpMap = new Map(BLUEPRINTS.map(x => [x.id, x]));
        const ownedSet = new Set((p.unlocks && p.unlocks.ownedBlueprints) || []);
        const col = p.collection || {};

        // Update Vault Hero Stats
        const heroStars = document.getElementById('tdVaultHeroStars');
        if (heroStars) heroStars.textContent = `★ ${p.economy.bankedStars}`;
        const heroCol = document.getElementById('tdVaultHeroCollection');
        if (heroCol) heroCol.textContent = `${ownedSet.size} / ${BLUEPRINTS.length}`;
        const heroBlanks = document.getElementById('tdVaultHeroBlanks');
        if (heroBlanks) heroBlanks.textContent = `Std ${p.unlocks.blankCards.standard} • Apex ${p.unlocks.blankCards.apex}`;

        // Render Category Filter Bar
        const cats = [
          { id: 'all', label: 'All Items', count: VAULT_ITEMS.length },
          { id: 'packs', label: 'Expansion Arsenals', count: VAULT_ITEMS.filter(x => x.category === 'packs').length },
          { id: 'blueprints', label: 'Direct Blueprints', count: VAULT_ITEMS.filter(x => x.category === 'blueprints').length },
          { id: 'prebuilt', label: 'Pre-Built Units', count: VAULT_ITEMS.filter(x => x.category === 'prebuilt').length },
          { id: 'chassis', label: 'Lab Blank Cards', count: VAULT_ITEMS.filter(x => x.category === 'chassis').length }
        ];
        const filterBar = document.getElementById('tdVaultFilterBar');
        if (filterBar) {
          filterBar.innerHTML = cats.map(c => `<button type="button" role="tab" aria-selected="${ui.vaultFilter === c.id}" class="aaa-vault-filter-btn ${ui.vaultFilter === c.id ? 'is-active' : ''}" data-cat="${c.id}">${c.label}<span class="aaa-vault-filter-count">${c.count}</span></button>`).join('');
          filterBar.querySelectorAll('.aaa-vault-filter-btn').forEach(btn => {
            btn.onclick = () => {
              playVaultSfx('vault_tap');
              ui.vaultFilter = btn.dataset.cat;
              renderVault(getProg());
            };
          });
        }

        // Featured Expansion Packs section
        const featWrap = document.getElementById('tdVaultFeaturedWrap');
        const featGrid = document.getElementById('tdVaultFeaturedGrid');
        const showFeatured = ui.vaultFilter === 'all' || ui.vaultFilter === 'packs';
        if (featWrap && featGrid) {
          featWrap.style.display = showFeatured ? 'block' : 'none';
          if (showFeatured) {
            const packs = VAULT_ITEMS.filter(x => x.featured);
            featGrid.innerHTML = packs.map(it => {
              const ok = p.economy.bankedStars >= it.cost;
              const ownedCount = (it.bpIds || []).filter(id => ownedSet.has(id)).length;
              const totalCount = (it.bpIds || []).length || 8;
              const pct = Math.round((ownedCount / totalCount) * 100);
              const estRefund = ownedCount * (it.dupRefundPerOwned || 2);
              const emblems = (it.bpIds || []).map(id => {
                const bp = bpMap.get(id);
                const isOwn = ownedSet.has(id);
                const svg = bp && typeof window.tdGetBlueprintSVG === 'function'
                  ? window.tdGetBlueprintSVG({ bpId: bp.id, shape: bp.shape, abilityId: bp.id, abilityIds: bp.abilityIds }, it.tier === 'tier-horizon' ? 2 : 1)
                  : '';
                return `<span class="aaa-vault-mini-emblem ${isOwn ? 'is-owned' : ''}" title="${escHtml(bp ? bp.name : id)}${isOwn ? ' (Owned)' : ' (New)'}">${svg}</span>`;
              }).join('');
              return `<div class="aaa-vault-pack-card ${it.tier || ''} ${ok ? 'can-buy' : ''}">
                <div style="position:relative;z-index:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:7px;">
                    <span class="aaa-vault-tag">${escHtml(it.tag)}</span>
                    <span class="aaa-vault-price">${it.cost}★</span>
                  </div>
                  <div style="font-size:15.5px;font-weight:900;color:#fff;letter-spacing:0.01em;">${escHtml(it.name)}</div>
                  <div style="font-size:11px;color:#cbd5e1;margin-top:4px;line-height:1.38;">${escHtml(it.desc)}</div>
                  <div class="aaa-vault-emblem-strip" style="margin-top:10px;">${emblems}</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:800;margin-top:8px;">
                    <span style="color:${ownedCount === totalCount ? '#6ee7b7' : '#cbd5e1'};">${ownedCount}/${totalCount} Unlocked</span>
                    ${estRefund > 0 ? `<span style="color:#67e8f9;">+${estRefund}★ Dup Refund</span>` : `<span style="color:#fde68a;">All ${totalCount} New!</span>`}
                  </div>
                  <div class="aaa-vault-progress-track"><div class="aaa-vault-progress-fill" style="width:${pct}%;"></div></div>
                </div>
                <button type="button" class="td-buy-btn td-tactile-btn aaa-vault-buy ${ok ? 'ready' : 'locked'}" data-id="${it.id}">${ok ? (ownedCount === totalCount ? `Buy Bonus Copies (${it.cost}★ • +${estRefund}★ Back)` : `Unlock Pack for ${it.cost}★`) : `Need ${it.cost - p.economy.bankedStars}★ More`}</button>
              </div>`;
            }).join('');
          }
        }

        // Standard Catalog Grid
        const catWrap = document.getElementById('tdVaultCatalogWrap');
        const catTitle = document.getElementById('tdVaultCatalogTitle');
        const showCatalog = ui.vaultFilter !== 'packs';
        if (catWrap) catWrap.style.display = showCatalog ? 'block' : 'none';
        if (showCatalog) {
          const titleMap = {
            all: 'Direct Blueprints, Pre-Builts & Lab Blank Cards',
            blueprints: 'Direct Expansion Blueprint Unlocks',
            prebuilt: 'Pre-Built Combat Units',
            chassis: 'Design Lab Blank Cards & Bundles'
          };
          if (catTitle) catTitle.textContent = titleMap[ui.vaultFilter] || titleMap.all;
          const items = VAULT_ITEMS.filter(x => !x.featured && (ui.vaultFilter === 'all' || x.category === ui.vaultFilter));
          document.getElementById('tdVaultGrid').innerHTML = items.map(it => {
            const ok = p.economy.bankedStars >= it.cost;
            const bp = it.bpId ? bpMap.get(it.bpId) : (it.preBuilt || null);
            const isBpOwned = it.bpId ? ownedSet.has(it.bpId) : false;
            const copiesOwned = it.bpId ? (col[it.bpId] || 0) : (it.preBuilt ? (col[it.preBuilt.id] || 0) : 0);

            let badgeHtml = '';
            if (it.bpId) {
              badgeHtml = isBpOwned
                ? `<span class="aaa-vault-owned-pill is-owned">✓ Owned ×${copiesOwned} • +${it.dupRefund}★ Refund</span>`
                : `<span class="aaa-vault-owned-pill is-new">★ New Unlock • +${it.copies} ${it.copies === 1 ? 'Copy' : 'Copies'}</span>`;
            } else if (it.preBuilt) {
              badgeHtml = copiesOwned > 0
                ? `<span class="aaa-vault-owned-pill is-owned">✓ Owned ×${copiesOwned}</span>`
                : `<span class="aaa-vault-owned-pill is-new">★ Ready-Made Unit</span>`;
            } else if (it.chassisKind) {
              const held = it.chassisKind === 'apex' ? p.unlocks.blankCards.apex : p.unlocks.blankCards.standard;
              badgeHtml = `<span class="aaa-vault-owned-pill is-owned">In Lab: ${held} Held</span>`;
            }

            const statsHtml = bp ? `<div class="aaa-vault-stat-row">
              <span class="aaa-vault-stat-chip">HP ${bp.hp}</span>
              <span class="aaa-vault-stat-chip">MV ${bp.move}</span>
              <span class="aaa-vault-stat-chip">RNG ${bp.range}</span>
              <span class="aaa-vault-stat-chip">ATK ${bp.atk}${bp.atkBonus ? `+${bp.atkBonus}` : ''}</span>
              <span class="aaa-vault-stat-chip">DEF ${bp.def}</span>
            </div>` : '';

            const btnText = !ok
              ? `Need ${it.cost - p.economy.bankedStars}★ More`
              : (isBpOwned ? `Buy +1 Copy (${it.cost}★ • +${it.dupRefund}★ Back)` : (it.cost > VAULT_CONFIRM_THRESHOLD ? `Unlock for ${it.cost}★` : `Instant Unlock (${it.cost}★)`));

            return `<div class="aaa-vault-card ${it.tier || 'tier-chassis'} ${ok ? 'can-buy' : ''}">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span class="aaa-vault-tag">${escHtml(it.tag)}</span>
                  <span class="aaa-vault-price">${it.cost}★</span>
                </div>
                <div class="aaa-vault-card-head">
                  <div class="aaa-vault-emblem-box">${getVaultItemSvg(it, bpMap)}</div>
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:13.5px;font-weight:900;color:#f8fafc;letter-spacing:0.01em;line-height:1.2;">${escHtml(it.name)}</div>
                    ${badgeHtml}
                  </div>
                </div>
                <div style="font-size:11px;color:#94a3b8;margin-top:7px;line-height:1.36;">${escHtml(it.desc)}</div>
                ${statsHtml}
              </div>
              <button type="button" class="td-buy-btn td-tactile-btn aaa-vault-buy ${ok ? 'ready' : 'locked'}" data-id="${it.id}">${btnText}</button>
            </div>`;
          }).join('');
        }

        const executeVaultPurchase = (it, triggerBtn) => {
          const prevStars = getProg().economy.bankedStars;
          const res = SaveManager.spendStars(it.cost);
          if (!res.ok) {
            playVaultSfx('vault_error');
            return toast(res.error);
          }
          const prog = getProg();
          const receipt = it.apply(prog) || { kind: 'generic', summary: `Acquired ${it.name}!`, detail: '', refund: 0 };
          saveProg(prog);
          const newBalance = prog.economy.bankedStars;
          playVaultSfx(receipt.kind === 'pack' ? 'vault_bundle_reveal' : 'vault_purchase');
          if (triggerBtn) spawnFloatPop(triggerBtn, `−${it.cost}★`, 'gold');
          renderAll();
          animateStarBank(prevStars, newBalance);
          openVaultRevealModal(it, receipt, bpMap, newBalance);
        };

        document.querySelectorAll('#tdLabViewVault .td-buy-btn').forEach(btn => btn.onclick = () => {
          const it = VAULT_ITEMS.find(x => x.id === btn.dataset.id);
          if (!it) return;
          const curProg = getProg();
          if (curProg.economy.bankedStars < it.cost) {
            playVaultSfx('vault_error');
            btn.classList.remove('td-btn-shake');
            void btn.offsetWidth;
            btn.classList.add('td-btn-shake');
            spawnFloatPop(btn, `Need ${it.cost - curProg.economy.bankedStars}★ More`, 'rose');
            toast(`Need ${it.cost - curProg.economy.bankedStars}★ more — win Campaign, Duels, or Tournaments to earn Banked Stars!`);
            return;
          }
          if (it.cost > VAULT_CONFIRM_THRESHOLD) {
            openVaultConfirmModal(it, curProg, bpMap, () => executeVaultPurchase(it, btn));
          } else {
            executeVaultPurchase(it, btn);
          }
        });
      }

      const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      function detectArchetype(dt) {
        if (dt.cards === 0) return 'Empty';
        if (dt.cards >= 36) return 'Hyper-Swarm';
        if (dt.bySh.rect[1] >= 45) return 'Apex Bastion';
        if (dt.bySh.circle[1] >= 65) return 'Tempo Swarm';
        if (dt.bySh.square[1] >= 40) return 'Midrange';
        return 'Balanced';
      }

      function renderDeck(p, dt) {
        const allBps = getAllBPs(p);
        const byId = new Map(allBps.map(bp => [bp.id, bp]));
        const col = p.collection || {};
        const getOwned = (id) => Math.max(0, Math.floor(col[id] || 0));

        let missingEntries = [];
        let missingCraftCost = 0;
        let totalOwnedCopies = 0;
        allBps.forEach(bp => {
          const own = getOwned(bp.id);
          totalOwnedCopies += own;
          const q = Math.max(0, ui.draftQty[bp.id] || 0);
          if (q > own) {
            const need = q - own;
            const c = SaveManager.getCopyCraftCost(bp) * need;
            missingEntries.push({ bp, need, cost: c });
            missingCraftCost += c;
          }
        });

        const hasMissing = !ui.sandboxAll && missingEntries.length > 0;
        const ok = dt.stars === 99 && !hasMissing;
        document.getElementById('tdDeckStars').textContent = dt.stars;
        document.getElementById('tdDeckStars').style.color = ok ? '#34d399' : (dt.stars < 99 ? '#fcd34d' : '#fb7185');
        document.getElementById('tdDeckCards').textContent = dt.cards;
        const ownedSumEl = document.getElementById('tdDeckOwnedSummary');
        if (ownedSumEl) ownedSumEl.textContent = `${totalOwnedCopies} copies owned`;
        const archEl = document.getElementById('tdDeckArchetype');
        if (archEl) archEl.textContent = detectArchetype(dt);

        const st = document.getElementById('tdDeckStatus');
        if (hasMissing) {
          st.textContent = `NEED ${missingEntries.reduce((s, x) => s + x.need, 0)} COPIES`;
          st.style.color = '#fde68a';
        } else {
          st.textContent = ok ? 'VALID 99★' : (dt.stars < 99 ? `ADD ${99 - dt.stars}★` : `REMOVE ${dt.stars - 99}★`);
          st.style.color = ok ? '#6ee7b7' : (dt.stars < 99 ? '#fde68a' : '#fda4af');
        }
        const bar = document.getElementById('tdDeckBar');
        bar.style.width = `${Math.min(100, Math.round(dt.stars / 99 * 100))}%`;
        bar.style.background = ok
          ? 'linear-gradient(90deg, #059669, #34d399, #6ee7b7)'
          : (hasMissing || dt.stars < 99
            ? 'linear-gradient(90deg, #b45309, #f59e0b, #fde68a)'
            : 'linear-gradient(90deg, #be123c, #f43f5e, #fda4af)');
        bar.style.boxShadow = ok
          ? '0 0 14px rgba(16, 185, 129, 0.65)'
          : (hasMissing || dt.stars < 99 ? '0 0 12px rgba(245, 158, 11, 0.55)' : '0 0 14px rgba(244, 63, 94, 0.65)');
        const sb = document.getElementById('tdSaveDeckBtn');
        sb.disabled = !ok; sb.style.opacity = ok ? '1' : '0.4';

        const missBanner = document.getElementById('tdDeckMissingBanner');
        if (missBanner) {
          if (hasMissing) {
            const canAfford = p.economy.bankedStars >= missingCraftCost;
            missBanner.style.display = 'flex';
            missBanner.innerHTML = `<span>Missing ${missingEntries.reduce((s, x) => s + x.need, 0)} blueprint copy/copies to play this deck (Total craft cost: <strong style="color:#fcd34d;">${missingCraftCost}★</strong> • You have ${p.economy.bankedStars}★).</span>
              <button type="button" id="tdCraftMissingBtn" ${!canAfford ? 'disabled' : ''} style="padding:5px 10px;border-radius:7px;border:none;font-size:10px;font-weight:800;cursor:${canAfford ? 'pointer' : 'not-allowed'};background:${canAfford ? '#f59e0b' : '#334155'};color:${canAfford ? '#020617' : '#94a3b8'};">${canAfford ? `Craft All Missing (${missingCraftCost}★)` : `Need ${missingCraftCost - p.economy.bankedStars}★ more`}</button>`;
            const cmb = document.getElementById('tdCraftMissingBtn');
            if (cmb) cmb.onclick = () => {
              let crafted = 0;
              for (const m of missingEntries) {
                const res = SaveManager.craftBlueprintCopy(m.bp.id, m.need, id => byId.get(id));
                if (!res.ok) { toast(res.error); break; }
                crafted += m.need;
              }
              if (crafted > 0) toast(`Crafted ${crafted} missing copy/copies!`);
              renderAll();
            };
          } else {
            missBanner.style.display = 'none';
          }
        }

        const pct = (v) => dt.stars > 0 ? Math.round((v / dt.stars) * 100) : 0;
        document.getElementById('tdDeckShapeInfo').innerHTML = `<span style="color:#67e8f9;">Circle: ${dt.bySh.circle[0]} (${dt.bySh.circle[1]}★, ${pct(dt.bySh.circle[1])}%)</span> &bull; <span style="color:#fcd34d;">Square: ${dt.bySh.square[0]} (${dt.bySh.square[1]}★, ${pct(dt.bySh.square[1])}%)</span> &bull; <span style="color:#f0abfc;">Rect: ${dt.bySh.rect[0]} (${dt.bySh.rect[1]}★, ${pct(dt.bySh.rect[1])}%)</span>`;

        // Populate P2 local deck dropdown
        const p2Sel = document.getElementById('tdP2DeckSelect');
        if (p2Sel) {
          const curP2 = (typeof UIState !== 'undefined' && UIState.p2LocalDeckId) ? UIState.p2LocalDeckId : 'starter_99';
          const opts = [
            { id: 'starter_99', name: 'Starter 99★' },
            { id: 'preset_swarm', name: 'AI Preset: Hyper-Swarm' },
            { id: 'preset_midrange', name: 'AI Preset: Midrange' },
            { id: 'preset_apex', name: 'AI Preset: Apex Bastion' },
            { id: 'preset_iron_aegis', name: '36-BP Preset: Iron Aegis 99★' },
            { id: 'preset_volt_swarm', name: '36-BP Preset: Volt Swarm 99★' },
            { id: 'preset_relay_control', name: '36-BP Preset: Relay Control 99★' },
            { id: 'preset_apex_singularity', name: '36-BP Preset: Apex Singularity 99★' },
            ...(p.decks || []).filter(d => d.id !== 'starter_99').map(d => ({ id: d.id, name: `Saved: ${d.name}` }))
          ];
          p2Sel.innerHTML = opts.map(o => `<option value="${escHtml(o.id)}" ${o.id === curP2 ? 'selected' : ''}>${escHtml(o.name)}</option>`).join('');
          p2Sel.onchange = () => {
            if (typeof UIState !== 'undefined') UIState.p2LocalDeckId = p2Sel.value;
            toast(`P2 Local deck set to "${p2Sel.options[p2Sel.selectedIndex].text}".`);
          };
        }

        // Sync filter & sort controls
        const fSh = document.getElementById('tdDeckFilterShape');
        const fOwn = document.getElementById('tdDeckFilterOwn');
        const fSort = document.getElementById('tdDeckSort');
        if (fSh) { fSh.value = ui.filterShape; fSh.onchange = () => { ui.filterShape = fSh.value; renderAll(); }; }
        if (fOwn) { fOwn.value = ui.filterOwn; fOwn.onchange = () => { ui.filterOwn = fOwn.value; renderAll(); }; }
        if (fSort) { fSort.value = ui.sortBy; fSort.onchange = () => { ui.sortBy = fSort.value; renderAll(); }; }

        const isBase = (id) => BLUEPRINTS.some(x => x.id === id);
        const ownedBpSet = new Set((p.unlocks && p.unlocks.ownedBlueprints) || SaveManager.BASE_BLUEPRINT_IDS || []);
        const isBpUnlocked = (bp) => !bp.batch || ui.sandboxAll || ownedBpSet.has(bp.id);
        let filtered = allBps.filter(bp => {
          if (ui.filterShape !== 'all' && bp.shape !== ui.filterShape) return false;
          const q = Math.max(0, ui.draftQty[bp.id] || 0);
          const own = getOwned(bp.id);
          const unl = isBpUnlocked(bp);
          if (ui.filterOwn === 'base12' && (!isBase(bp.id) || bp.batch)) return false;
          if (ui.filterOwn === 'batch1' && bp.batch !== 1) return false;
          if (ui.filterOwn === 'batch2' && bp.batch !== 2) return false;
          if (ui.filterOwn === 'batch3' && bp.batch !== 3) return false;
          if (ui.filterOwn === 'unlocked' && !unl) return false;
          if (ui.filterOwn === 'locked' && unl) return false;
          if (ui.filterOwn === 'in_deck' && q <= 0) return false;
          if (ui.filterOwn === 'owned' && own <= 0) return false;
          if (ui.filterOwn === 'missing' && q <= own) return false;
          if (ui.filterOwn === 'custom' && isBase(bp.id)) return false;
          return true;
        });

        filtered.sort((a, b) => {
          if (ui.sortBy === 'star_desc') return Number(b.stars || 1) - Number(a.stars || 1);
          if (ui.sortBy === 'owned_desc') return getOwned(b.id) - getOwned(a.id);
          if (ui.sortBy === 'deck_desc') return (ui.draftQty[b.id] || 0) - (ui.draftQty[a.id] || 0);
          if (ui.sortBy === 'name') return String(a.name).localeCompare(String(b.name));
          return Number(a.stars || 1) - Number(b.stars || 1);
        });

        document.getElementById('tdDeckGrid').innerHTML = filtered.length ? filtered.map(bp => {
          const q = Math.max(0, ui.draftQty[bp.id] || 0);
          const own = getOwned(bp.id);
          const sc = Number(bp.stars ?? bp.star ?? 1);
          const atkB = bp.atkBonus ?? 0;
          const craftCost = SaveManager.getCopyCraftCost(bp);
          const salvageRefund = SaveManager.getCopySalvageRefund(bp);
          const canAfford = p.economy.bankedStars >= craftCost;
          const overOwned = !ui.sandboxAll && q > own;
          const atCap = !ui.sandboxAll && q >= own;
          const abilSnippet = bp.ability ? escHtml(String(bp.ability).slice(0, 92) + (String(bp.ability).length > 92 ? '…' : '')) : '';
          const bpUnlocked = isBpUnlocked(bp);
          const unlockHint = bp.batch === 1 ? 'Aether Vanguard / Vault' : (bp.batch === 2 ? 'Psionic Conduit / Vault' : (bp.batch === 3 ? 'Event Horizon / Vault' : ''));
          const badge = !isBase(bp.id)
            ? '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(168,85,247,0.2);color:#e9d5ff;">CUSTOM</span>'
            : (bp.batch ? `<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:${bpUnlocked ? 'rgba(34,211,238,0.18)' : 'rgba(244,63,94,0.18)'};color:${bpUnlocked ? '#67e8f9' : '#fda4af'};">${bpUnlocked ? `B${bp.batch}` : `🔒 B${bp.batch}`}</span>` : '');
          const cardCls = `aaa-bp-card shape-${bp.shape || 'circle'} ${overOwned ? 'over-owned' : (q > 0 ? 'in-deck' : '')}`;
          return `<div class="${cardCls}">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                <strong style="color:#f8fafc;font-size:12.5px;font-weight:900;line-height:1.25;">${escHtml(bp.name)} ${badge}</strong>
                <span class="aaa-vault-price" style="font-size:11px;padding:1px 6px;flex-shrink:0;">${sc}★</span>
              </div>
              <div class="aaa-bp-stats">
                <span class="aaa-bp-stat shape">${bp.shape}</span>
                <span class="aaa-bp-stat hp">HP ${bp.hp}</span>
                <span class="aaa-bp-stat">MV ${bp.move}</span>
                <span class="aaa-bp-stat">RNG ${bp.range}</span>
                <span class="aaa-bp-stat atk">ATK ${bp.atk}+${atkB}</span>
                <span class="aaa-bp-stat def">DEF ${bp.def}</span>
              </div>
              ${abilSnippet ? `<div style="font-size:10px;color:#cbd5e1;margin-top:5px;line-height:1.3;">${abilSnippet}</div>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;border-top:1px solid rgba(71,85,105,0.35);padding-top:7px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:10px;color:${overOwned ? '#fbbf24' : '#94a3b8'};">Owned: <strong style="color:${overOwned ? '#fde68a' : '#fff'};">${own}</strong> &bull; Sub: <strong style="color:#67e8f9;">${q * sc}★</strong></span>
                <div style="display:flex;align-items:center;gap:5px;">
                  <button type="button" class="td-qty" data-id="${bp.id}" data-d="-1" style="width:25px;height:25px;border-radius:7px;border:1px solid rgba(100,116,139,0.55);background:linear-gradient(180deg,#1e293b,#0f172a);color:#fff;font-weight:900;cursor:pointer;">−</button>
                  <span style="min-width:34px;text-align:center;font-family:ui-monospace,monospace;font-weight:900;color:${overOwned ? '#fde68a' : '#fff'};font-size:11px;">${q}/${own}</span>
                  <button type="button" class="td-qty" data-id="${bp.id}" data-d="1" ${atCap ? 'disabled' : ''} title="${atCap ? 'Craft more copies below to add more' : 'Add 1 copy to deck'}" style="width:25px;height:25px;border-radius:7px;border:1px solid ${atCap ? 'rgba(51,65,85,0.6)' : 'rgba(103,232,249,0.7)'};background:${atCap ? '#1e293b' : 'linear-gradient(180deg,#0891b2,#155e75)'};color:${atCap ? '#64748b' : '#ecfeff'};font-weight:900;cursor:${atCap ? 'not-allowed' : 'pointer'};">+</button>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;gap:5px;">
                <button type="button" class="td-craft-copy" data-id="${bp.id}" ${(!canAfford || !bpUnlocked) ? 'disabled' : ''} style="flex:1;padding:4px 6px;border-radius:7px;border:1px solid ${(canAfford && bpUnlocked) ? 'rgba(251,191,36,0.65)' : 'rgba(51,65,85,0.6)'};background:${(canAfford && bpUnlocked) ? 'rgba(245,158,11,0.18)' : 'rgba(5,8,16,0.85)'};color:${(canAfford && bpUnlocked) ? '#fde68a' : '#64748b'};font-size:9.5px;font-weight:800;cursor:${(canAfford && bpUnlocked) ? 'pointer' : 'not-allowed'};">${bpUnlocked ? `+1 Copy (${craftCost}★)` : `🔒 ${unlockHint}`}</button>
                <button type="button" class="td-salvage-copy" data-id="${bp.id}" ${own <= 0 ? 'disabled' : ''} style="padding:4px 7px;border-radius:7px;border:1px solid ${own > 0 ? 'rgba(100,116,139,0.55)' : 'rgba(30,41,59,0.6)'};background:rgba(5,8,16,0.85);color:${own > 0 ? '#cbd5e1' : '#475569'};font-size:9.5px;font-weight:800;cursor:${own > 0 ? 'pointer' : 'not-allowed'};" title="Salvage 1 copy for +${salvageRefund}★">−1 (+${salvageRefund}★)</button>
              </div>
            </div>
          </div>`;
        }).join('') : '<div style="grid-column:1/-1;color:#94a3b8;font-size:12px;padding:12px;text-align:center;">No blueprints match your current filters.</div>';

        document.querySelectorAll('.td-qty').forEach(b => b.onclick = () => {
          const id = b.dataset.id;
          const d = parseInt(b.dataset.d, 10);
          const own = getOwned(id);
          const cur = Math.max(0, ui.draftQty[id] || 0);
          if (d > 0 && !ui.sandboxAll && cur >= own) {
            return toast(`You own ${own} copy/copies. Craft more copies with Banked Stars to add more.`);
          }
          ui.draftQty[id] = Math.max(0, cur + d);
          renderAll();
        });
        document.querySelectorAll('.td-craft-copy').forEach(b => b.onclick = () => {
          const id = b.dataset.id;
          const bp = byId.get(id);
          const curProg = getProg();
          const cost = bp ? SaveManager.getCopyCraftCost(bp) : 0;
          const doCraft = () => {
            const prevStars = getProg().economy.bankedStars;
            const res = SaveManager.craftBlueprintCopy(id, 1, k => byId.get(k));
            if (!res.ok) {
              playVaultSfx('vault_error');
              return toast(res.error);
            }
            playVaultSfx('vault_craft');
            spawnFloatPop(b, `+1 Copy • −${res.cost}★`, 'gold');
            toast(`Crafted +1 copy of ${bp ? bp.name : id} (${res.owned} owned) for ${res.cost}★.`);
            renderAll();
            animateStarBank(prevStars, getProg().economy.bankedStars);
            const refreshedBtn = document.querySelector(`.td-craft-copy[data-id="${CSS.escape(id)}"]`);
            const cardEl = refreshedBtn && refreshedBtn.closest('div[style*="border-radius"], .aaa-deck-card');
            if (cardEl) { cardEl.classList.remove('td-craft-flash'); void cardEl.offsetWidth; cardEl.classList.add('td-craft-flash'); }
          };
          if (cost > VAULT_CONFIRM_THRESHOLD && curProg.economy.bankedStars >= cost) {
            playVaultSfx('vault_confirm');
            openLabConfirm({
              badge: 'Confirm Copy Craft',
              title: `Craft +1 ${bp ? bp.name : 'Blueprint'}?`,
              message: `Spend ${cost}★ to craft an additional playable copy for your Collection.`,
              detail: `Balance: ★ ${curProg.economy.bankedStars} → ★ ${curProg.economy.bankedStars - cost}`,
              confirmLabel: `Craft (${cost}★)`,
              onConfirm: doCraft
            });
          } else {
            doCraft();
          }
        });
        document.querySelectorAll('.td-salvage-copy').forEach(b => b.onclick = () => {
          const id = b.dataset.id;
          const prevStars = getProg().economy.bankedStars;
          const res = SaveManager.salvageBlueprintCopy(id, 1, x => byId.get(x));
          if (!res.ok) {
            playVaultSfx('vault_error');
            return toast(res.error);
          }
          playVaultSfx('vault_salvage');
          spawnFloatPop(b, `+${res.refund}★ Reclaimed`, 'emerald');
          if ((ui.draftQty[id] || 0) > res.owned) ui.draftQty[id] = res.owned;
          const warn = res.affectedDecks && res.affectedDecks.length ? ` (Warning: ${res.affectedDecks.join(', ')} now short on copies)` : '';
          toast(`Salvaged 1 copy for +${res.refund}★ (${res.owned} left).${warn}`);
          renderAll();
          animateStarBank(prevStars, getProg().economy.bankedStars);
        });

        const isDeckValidForCol = (d) => (d.entries || []).every(e => e.qty <= getOwned(e.blueprintId));
        document.getElementById('tdSavedDecks').innerHTML = (p.decks || []).map(d => {
          const isAct = d.id === p.activeDeckId;
          const colOk = isDeckValidForCol(d);
          const ro = !!d.readOnly || d.id === 'starter_99';
          return `<div class="aaa-saved-deck-card ${!colOk ? 'warn' : (isAct ? 'active' : '')}">
            <button type="button" class="td-equip" data-id="${d.id}" style="text-align:left;background:none;border:none;padding:0;cursor:pointer;color:inherit;width:100%;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><strong style="color:#f8fafc;font-weight:900;">${escHtml(d.name)}</strong><strong style="font-family:ui-monospace,monospace;color:${colOk ? '#34d399' : '#fbbf24'};">${d.totalStars || 99}★</strong></div>
              <div style="font-size:9.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${!colOk ? '#fde68a' : (isAct ? '#6ee7b7' : '#94a3b8')};margin-top:3px;">${!colOk ? '⚠ Missing Copies — Click to load' : (isAct ? '● Equipped Loadout' : 'Click to equip & load')}</div>
            </button>
            <div style="display:flex;gap:5px;justify-content:flex-end;border-top:1px solid rgba(71,85,105,0.35);padding-top:5px;">
              <button type="button" class="td-deck-dup" data-id="${d.id}" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(71,85,105,0.65);background:rgba(15,23,42,0.9);color:#cbd5e1;font-size:9.5px;font-weight:700;cursor:pointer;">Duplicate</button>
              ${!ro ? `<button type="button" class="td-deck-ren" data-id="${d.id}" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(71,85,105,0.65);background:rgba(15,23,42,0.9);color:#cbd5e1;font-size:9.5px;font-weight:700;cursor:pointer;">Rename</button>` : ''}
              ${!ro ? `<button type="button" class="td-deck-del" data-id="${d.id}" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(190,18,60,0.65);background:rgba(68,10,24,0.85);color:#fda4af;font-size:9.5px;font-weight:700;cursor:pointer;">Delete</button>` : ''}
            </div>
          </div>`;
        }).join('');
        document.querySelectorAll('.td-equip').forEach(b => b.onclick = () => {
          const prog = getProg();
          const target = prog.decks.find(x => x.id === b.dataset.id);
          if (!target) return;
          prog.activeDeckId = target.id;
          saveProg(prog);
          initDraftFromActive();
          playVaultSfx('deck_equip');
          spawnFloatPop(b, '★ EQUIPPED', 'emerald');
          toast(`Equipped "${target.name}" for your next match!`);
          renderAll();
        });
        document.querySelectorAll('.td-deck-dup').forEach(b => b.onclick = () => {
          const prog = getProg();
          const target = prog.decks.find(x => x.id === b.dataset.id);
          if (!target) return;
          const nid = `deck_${Date.now()}`;
          prog.decks.unshift({ id: nid, name: `${target.name} (Copy)`, totalStars: target.totalStars || 99, entries: (target.entries || []).map(e => ({ ...e })) });
          saveProg(prog);
          toast(`Duplicated "${target.name}".`);
          renderAll();
        });
        document.querySelectorAll('.td-deck-ren').forEach(b => b.onclick = () => {
          const prog = getProg();
          const target = prog.decks.find(x => x.id === b.dataset.id);
          if (!target || target.readOnly) return;
          openLabPrompt({
            badge: 'Deck Builder',
            title: 'Rename Saved Deck',
            message: 'Enter a new name for this 99★ deck loadout.',
            initialValue: target.name,
            maxLength: 32,
            confirmLabel: 'Rename',
            onSubmit: (next) => {
              if (!next || !next.trim()) return;
              const fresh = getProg();
              const d = (fresh.decks || []).find(x => x.id === b.dataset.id);
              if (!d || d.readOnly) return;
              d.name = next.trim().slice(0, 32);
              saveProg(fresh);
              toast('Deck renamed.');
              renderAll();
            }
          });
        });
        document.querySelectorAll('.td-deck-del').forEach(b => b.onclick = () => {
          const prog = getProg();
          const target = prog.decks.find(x => x.id === b.dataset.id);
          if (!target || target.readOnly) return;
          openLabConfirm({
            badge: 'Delete Deck',
            title: `Delete "${target.name}"?`,
            message: 'Are you sure you want to delete this saved 99★ deck?',
            detail: 'Your blueprint collection will not be affected.',
            confirmLabel: 'Delete Deck',
            danger: true,
            onConfirm: () => {
              const fresh = getProg();
              fresh.decks = (fresh.decks || []).filter(x => x.id !== b.dataset.id);
              if (fresh.activeDeckId === b.dataset.id) fresh.activeDeckId = 'starter_99';
              saveProg(fresh);
              initDraftFromActive();
              toast(`Deleted "${target.name}".`);
              renderAll();
            }
          });
        });
      }

      const _tdOverlayEl = document.getElementById('tdLabOverlay');
      const syncRestorePrevDeckBtn = () => {
        const rb = document.getElementById('tdRestorePrevDeckBtn');
        if (!rb) return;
        const p = getProg();
        rb.style.display = (p && p.activeDeckId === 'test_temp_99' && p._prevActiveDeckId) ? 'inline-block' : 'none';
      };
      if (_tdOverlayEl) {
        _tdOverlayEl.addEventListener('click', (ev) => {
          if (ev.target === _tdOverlayEl && typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(false);
        });
      }
      const _tdRestoreBtn = document.getElementById('tdRestorePrevDeckBtn');
      if (_tdRestoreBtn) {
        _tdRestoreBtn.onclick = () => {
          const p = getProg();
          const prevId = p._prevActiveDeckId;
          if (!prevId) return;
          const exists = (p.decks || []).some(d => d && d.id === prevId);
          p.activeDeckId = exists ? prevId : 'starter_99';
          delete p._prevActiveDeckId;
          saveProg(p);
          initDraftFromActive();
          syncRestorePrevDeckBtn();
          toast('Restored your previous active deck.');
          renderAll();
        };
      }
      const openLabToTab = (targetTab) => {
        if (targetTab) ui.tab = targetTab;
        if (typeof BGM !== 'undefined' && BGM.setMode) BGM.setMode('lab_mixolydian');
        playVaultSfx('menu_open');
        initDraftFromActive();
        syncRestorePrevDeckBtn();
        if (typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(true);
        renderAll();
      };
      window.tdOpenLabToTab = openLabToTab;

      const syncPilotRibbon = () => {
        try {
          const p = getProg();
          const stars = (p && p.economy && p.economy.bankedStars) || 0;
          const owned = (p && p.unlocks && Array.isArray(p.unlocks.ownedBlueprints)) ? p.unlocks.ownedBlueprints.length : 12;
          const total = Array.isArray(BLUEPRINTS) ? BLUEPRINTS.length : 36;
          const campIdx = (p && p.campaign && Number.isInteger(p.campaign.unlockedTierIdx)) ? p.campaign.unlockedTierIdx : 0;
          const actDeck = (p && p.decks || []).find(d => d.id === p.activeDeckId);
          const blanks = ((p && p.unlocks && p.unlocks.blankCards && p.unlocks.blankCards.standard) || 0)
            + ((p && p.unlocks && p.unlocks.blankCards && p.unlocks.blankCards.apex) || 0);

          const sEl = document.getElementById('ribbonStarsVal'); if (sEl) sEl.textContent = `★ ${stars}`;
          const aEl = document.getElementById('ribbonArsenalVal'); if (aEl) aEl.textContent = `${owned} / ${total}`;
          const cEl = document.getElementById('ribbonCampaignVal'); if (cEl) cEl.textContent = `Rank ${Math.min(8, campIdx + 1)} / 8`;
          const dEl = document.getElementById('ribbonDeckVal'); if (dEl) dEl.textContent = actDeck ? actDeck.name : 'Starter 99★';
          const bBadge = document.getElementById('tdMenuLabBlanksBadge');
          if (bBadge) bBadge.classList.toggle('hidden', blanks <= 0);
        } catch (e) {}
      };
      window.tdSyncPilotRibbon = syncPilotRibbon;

      const _menuLabBtn = document.getElementById('rootDesignLabBtn'); if (_menuLabBtn) _menuLabBtn.onclick = () => openLabToTab(null);
      const _ribVault = document.getElementById('ribbonVaultBtn'); if (_ribVault) _ribVault.onclick = () => openLabToTab('vault');
      const _ribArsenal = document.getElementById('ribbonArsenalBtn'); if (_ribArsenal) _ribArsenal.onclick = () => openLabToTab('deck');
      const _ribDeck = document.getElementById('ribbonDeckBtn'); if (_ribDeck) _ribDeck.onclick = () => openLabToTab('deck');
      const _ribCamp = document.getElementById('ribbonCampaignBtn'); if (_ribCamp) _ribCamp.onclick = () => {
        const campBtn = document.getElementById('rootCampaignBtn');
        if (campBtn) campBtn.click();
      };

      document.getElementById('tdLabCloseBtn').onclick = () => {
        playVaultSfx('menu_back');
        if (typeof BGM !== 'undefined' && BGM.setMode) { const sm = document.getElementById('startMenuOverlay'); BGM.setMode(sm && !sm.classList.contains('hidden') ? 'menu' : 'battle'); }
        if (typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(false);
        syncPilotRibbon();
      };
      setTimeout(syncPilotRibbon, 120);
      document.querySelectorAll('.td-lab-tab').forEach(b => b.onclick = () => { playVaultSfx('vault_tap'); ui.tab = b.dataset.tab; renderAll(); });
      document.getElementById('tdTestDeckBtn').onclick = () => {
        const p = getProg();
        const dt = deckTotals(p);
        if (dt.stars !== 99) return toast('Your deck must total exact 99★ before testing vs. AI.');
        const entries = Object.entries(ui.draftQty).filter(([, q]) => q > 0).map(([blueprintId, qty]) => ({ blueprintId, qty }));
        const short = entries.find(e => e.qty > ((p.collection && p.collection[e.blueprintId]) || 0));
        if (short) return toast('You are missing copies in your collection. Craft them in the Star Vault first.');
        if (typeof closeModal === 'function') closeModal();
        else if (typeof window.tdSetLabOpen === 'function') window.tdSetLabOpen(false);
        const startOverlay = document.getElementById('startMenuOverlay');
        if (startOverlay) startOverlay.classList.add('hidden');
        const quitOverlay = document.getElementById('quitOverlay');
        if (quitOverlay) quitOverlay.classList.add('hidden');
        if (typeof UIState !== 'undefined') {
          UIState.testDraftDeckEntries = entries;
          UIState.testCustomDeckForP1 = true;
        }
        if (typeof initGame === 'function') {
          initGame(true, 'hard', false);
          if (typeof G === 'object' && G) {
            UIState.menuPaused = false;
            G.isTutorial = false;
            G.spectatorPaused = false;
          }
          if (typeof render === 'function') render();
          toast('Testing draft 99★ Deck as Player vs. Hard AI (saved decks untouched).');
        }
      };
      document.getElementById('tdMintBtn').onclick = () => {
        const p = getProg();
        const sh = SHAPES[ui.shape];
        const blk = STAT_BLOCKS.find(b => b.id === ui.blockId);
        const ab = ABILITIES.find(a => a.id === ui.abilId);
        const cost = sh.floor + blk.val + ab.mod;
        if (cost < sh.minStar || cost > sh.maxStar) return;
        const isApex = ui.cardType === 'apex';
        if ((isApex ? p.unlocks.blankCards.apex : p.unlocks.blankCards.standard) <= 0) return;
        if (isApex) p.unlocks.blankCards.apex -= 1; else p.unlocks.blankCards.standard -= 1;
        const nm = autoName(ui.shape, blk, ab, ui.nameVariant, getExistingNameSet(p));
        ui.nameVariant = 0;
        const nick = document.getElementById('tdCustomNick').value.trim();
        const bp = {
          id: `custom_${Date.now()}`,
          name: `${nick ? `${nm.full} (${nick})` : nm.full} (${sh.label})`,
          stars: cost, shape: ui.shape,
          hp: blk.hp, move: blk.move, range: blk.range, atk: blk.atk, atkBonus: blk.atkBonus, def: blk.def,
          abilityId: ab.id === 'none' ? null : (ab.bpMap || null),
          abilityIds: ab.id === 'none' ? [] : [ab.id],
          ability: `${ab.name}: ${ab.desc}`
        };
        if (ab.flag) bp[ab.flag] = ab.flag === 'armor' ? 1 : true;
        if (!Array.isArray(p.customBlueprints)) p.customBlueprints = [];
        p.customBlueprints.unshift(bp);
        if (!p.collection || typeof p.collection !== 'object') p.collection = { ...SaveManager.STARTER_COLLECTION };
        p.collection[bp.id] = Math.max(0, Math.floor(p.collection[bp.id] || 0)) + 1;
        saveProg(p);
        document.getElementById('tdCustomNick').value = '';
        playVaultSfx('vault_forge');
        const mintBtnEl = document.getElementById('tdMintBtn');
        if (mintBtnEl) spawnFloatPop(mintBtnEl, `★ FORGED (${cost}★)`, 'gold');
        renderAll();
        openForgeRevealModal(bp, isApex);
      };
      document.getElementById('tdSaveDeckBtn').onclick = () => {
        const p = getProg();
        const dt = deckTotals(p);
        if (dt.stars !== 99) return;
        const entries = Object.entries(ui.draftQty).filter(([, q]) => q > 0).map(([blueprintId, qty]) => ({ blueprintId, qty }));
        if (!ui.sandboxAll) {
          const short = entries.find(e => e.qty > ((p.collection && p.collection[e.blueprintId]) || 0));
          if (short) return toast('Craft missing blueprint copies before saving this deck.');
        }
        const name = document.getElementById('tdDeckName').value.trim() || 'Custom 99★ Deck';
        const deckId = `deck_${Date.now()}`;
        p.decks.unshift({ id: deckId, name, totalStars: 99, entries });
        p.activeDeckId = deckId;
        saveProg(p);
        playVaultSfx('deck_equip');
        const saveBtnEl = document.getElementById('tdSaveDeckBtn');
        if (saveBtnEl) spawnFloatPop(saveBtnEl, '★ LOADOUT SAVED', 'emerald');
        toast(`Saved & equipped "${name}" (99/99★) for real matches!`);
        renderAll();
      };
      const encodeDeckCode = (name, entries, customBps) => {
        const cleanEntries = {};
        Object.entries(entries || {}).forEach(([k, v]) => {
          const n = Math.max(0, Math.floor(Number(v) || 0));
          if (n > 0) cleanEntries[k] = n;
        });
        const usedCustom = (customBps || []).filter(bp => cleanEntries[bp.id] > 0);
        const obj = { v: 1, n: String(name || 'Custom Deck').slice(0, 28), e: cleanEntries };
        if (usedCustom.length > 0) obj.c = usedCustom;
        const json = JSON.stringify(obj);
        const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return 'TD1-' + b64;
      };
      const decodeDeckCode = (raw) => {
        const txt = String(raw || '').trim();
        if (!txt) throw new Error('Empty deck code');
        if (txt.startsWith('TD1-')) {
          const b64 = txt.slice(4).replace(/-/g, '+').replace(/_/g, '/');
          const padded = b64 + '==='.slice((b64.length + 3) % 4);
          const json = decodeURIComponent(escape(atob(padded)));
          const data = JSON.parse(json);
          return { name: data.n || 'Imported Deck', entries: data.e || {}, customBlueprints: Array.isArray(data.c) ? data.c : [] };
        }
        const data = JSON.parse(txt);
        return { name: data.name || 'Imported Deck', entries: data.entries || data.e || {}, customBlueprints: Array.isArray(data.customBlueprints) ? data.customBlueprints : [] };
      };
      window.tdEncodeDeckCode = encodeDeckCode;
      window.tdDecodeDeckCode = decodeDeckCode;
      const validateImportedCustomBp = (bp, baseBpIds) => {
        if (!bp || typeof bp !== 'object' || Array.isArray(bp)) {
          return { ok: false, error: 'Malformed custom blueprint entry.' };
        }
        const id = typeof bp.id === 'string' ? bp.id.trim() : '';
        if (!/^(custom_|vault_)[a-zA-Z0-9_-]{1,48}$/.test(id) || baseBpIds.has(id)) {
          return { ok: false, error: `Invalid custom blueprint ID "${id || '?'}".` };
        }
        const rawName = typeof bp.name === 'string' ? bp.name.trim() : '';
        if (!rawName) return { ok: false, error: `Missing name on custom blueprint "${id}".` };
        const sh = SHAPES[bp.shape];
        if (!sh) return { ok: false, error: `Invalid shape "${bp.shape}" on "${rawName}".` };

        const hp = Number(bp.hp), move = Number(bp.move), range = Number(bp.range);
        const atk = Number(bp.atk), atkBonus = Number(bp.atkBonus || 0), def = Number(bp.def);
        const matchedBlock = STAT_BLOCKS.find(b =>
          b.shape === sh.id &&
          b.hp === hp && b.move === move && b.range === range &&
          b.atk === atk && (b.atkBonus || 0) === atkBonus && b.def === def
        );
        if (!matchedBlock) {
          return { ok: false, error: `Illegal stat block on custom blueprint "${rawName}".` };
        }

        const rawAbilIds = Array.isArray(bp.abilityIds) ? bp.abilityIds.filter(x => typeof x === 'string' && x && x !== 'none') : [];
        if (rawAbilIds.length > 1) {
          return { ok: false, error: `Custom blueprint "${rawName}" has too many abilities.` };
        }
        const abilKey = rawAbilIds[0] || 'none';
        const matchedAbil = ABILITIES.find(a => a.id === abilKey);
        if (!matchedAbil) {
          return { ok: false, error: `Unknown ability "${abilKey}" on "${rawName}".` };
        }
        if (matchedAbil.rectOnly && sh.id !== 'rect') {
          return { ok: false, error: `Ability "${matchedAbil.name}" requires Rectangle shape on "${rawName}".` };
        }

        const expectedStars = sh.floor + matchedBlock.val + matchedAbil.mod;
        const stars = Number(bp.stars ?? bp.star);
        if (!Number.isInteger(stars) || stars !== expectedStars || stars < sh.minStar || stars > sh.maxStar) {
          return { ok: false, error: `Invalid star cost (${bp.stars}★, expected ${expectedStars}★) on "${rawName}".` };
        }

        const clean = {
          id,
          name: rawName.slice(0, 48),
          stars: expectedStars,
          shape: sh.id,
          hp: matchedBlock.hp,
          move: matchedBlock.move,
          range: matchedBlock.range,
          atk: matchedBlock.atk,
          atkBonus: matchedBlock.atkBonus || 0,
          def: matchedBlock.def,
          abilityId: matchedAbil.id === 'none' ? null : (matchedAbil.bpMap || null),
          abilityIds: matchedAbil.id === 'none' ? [] : [matchedAbil.id],
          ability: `${matchedAbil.name}: ${matchedAbil.desc}`
        };
        if (matchedAbil.flag) clean[matchedAbil.flag] = matchedAbil.flag === 'armor' ? 1 : true;
        return { ok: true, bp: clean };
      };

      const applyImportedDeckCode = (raw) => {
        if (!raw || !String(raw).trim()) return;
        try {
          const parsed = decodeDeckCode(raw);
          if (!parsed || typeof parsed !== 'object') {
            return toast('Import rejected: invalid deck code payload.');
          }
          const rawEntries = {};
          if (Array.isArray(parsed.entries)) {
            for (const e of parsed.entries) {
              if (!e || typeof e.blueprintId !== 'string') return toast('Import rejected: malformed deck entry.');
              const q = Number(e.qty);
              if (!Number.isInteger(q) || q < 1 || q > 99) return toast(`Import rejected: invalid quantity for "${e.blueprintId}".`);
              rawEntries[e.blueprintId] = (rawEntries[e.blueprintId] || 0) + q;
            }
          } else if (parsed.entries && typeof parsed.entries === 'object' && !Array.isArray(parsed.entries)) {
            for (const [k, v] of Object.entries(parsed.entries)) {
              const q = Number(v);
              if (!Number.isInteger(q) || q < 1 || q > 99) return toast(`Import rejected: invalid quantity for "${k}".`);
              rawEntries[k] = q;
            }
          } else {
            return toast('Import rejected: deck code contains no entries.');
          }
          if (Object.keys(rawEntries).length === 0) return toast('Import rejected: no valid deck entries found.');

          const prog = getProg();
          const baseBpIds = new Set((BLUEPRINTS || []).map(b => b.id));
          const validatedCustoms = [];
          if (Array.isArray(parsed.customBlueprints)) {
            if (parsed.customBlueprints.length > 30) return toast('Import rejected: too many custom blueprints in code.');
            for (const cbp of parsed.customBlueprints) {
              const check = validateImportedCustomBp(cbp, baseBpIds);
              if (!check.ok) return toast(`Import rejected: ${check.error}`);
              validatedCustoms.push(check.bp);
            }
          }

          const knownMap = new Map();
          (BLUEPRINTS || []).forEach(b => knownMap.set(b.id, b));
          (prog.customBlueprints || []).forEach(b => knownMap.set(b.id, b));
          validatedCustoms.forEach(b => { if (!knownMap.has(b.id)) knownMap.set(b.id, b); });

          let totalStars = 0;
          for (const [bpId, qty] of Object.entries(rawEntries)) {
            const bp = knownMap.get(bpId);
            if (!bp) return toast(`Import rejected: unknown blueprint "${bpId}".`);
            const sc = Number(bp.stars ?? bp.star ?? 1);
            totalStars += sc * qty;
          }
          if (totalStars <= 0 || totalStars > 99) {
            return toast(`Import rejected: deck total (${totalStars}★) exceeds legal 1–99★ budget.`);
          }

          let addedCustom = 0;
          if (validatedCustoms.length > 0) {
            if (!Array.isArray(prog.customBlueprints)) prog.customBlueprints = [];
            if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...SaveManager.STARTER_COLLECTION };
            validatedCustoms.forEach(bp => {
              if (!prog.customBlueprints.some(x => x.id === bp.id)) {
                prog.customBlueprints.unshift(bp);
                if (typeof prog.collection[bp.id] !== 'number') prog.collection[bp.id] = 0;
                addedCustom++;
              }
            });
            if (addedCustom > 0) saveProg(prog);
          }

          ui.draftQty = rawEntries;
          if (parsed.name && document.getElementById('tdDeckName')) {
            document.getElementById('tdDeckName').value = String(parsed.name).trim().slice(0, 28) || 'Imported Deck';
          }
          toast(addedCustom > 0 ? `Imported deck (${totalStars}★) + ${addedCustom} validated blueprint(s)!` : `Imported deck (${totalStars}★)! Missing copies are highlighted for crafting.`);
          renderAll();
        } catch (e) {
          toast('Import rejected: invalid Deck Code or JSON format.');
        }
      };

      const _impBtn = document.getElementById('tdImportDeckBtn');
      if (_impBtn) _impBtn.onclick = () => {
        openLabPrompt({
          badge: 'Deck Code Import',
          title: 'Import Shareable Deck Code',
          message: 'Paste a TD1-... Deck Code or legacy Deck JSON below. All stats, star costs, and abilities are validated before saving.',
          placeholder: 'TD1-...',
          multiline: true,
          confirmLabel: 'Validate & Import',
          onSubmit: applyImportedDeckCode
        });
      };
      document.getElementById('tdClearDeckBtn').onclick = () => { ui.draftQty = {}; renderAll(); };
      document.getElementById('tdExportDeckBtn').onclick = () => {
        const p = getProg();
        const payload = encodeDeckCode(document.getElementById('tdDeckName').value, ui.draftQty, p.customBlueprints || []);
        const fallbackCopy = () => {
          try {
            const ta = document.createElement('textarea');
            ta.value = payload;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            toast(ok ? 'Shareable Deck Code (TD1-...) copied!' : 'Clipboard copy failed.');
          } catch (_) { toast('Clipboard copy failed.'); }
        };
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(payload)
            .then(() => toast('Shareable Deck Code (TD1-...) copied!'))
            .catch(() => fallbackCopy());
        } else {
          fallbackCopy();
        }
      };
      document.querySelectorAll('.td-preset').forEach(b => b.onclick = () => {
        const k = b.dataset.preset;
        if (k === 'starter') ui.draftQty = { vanguard:3, twin_needle:3, kinetic_striker:3, aegis_battery:3, phalanx:3, longshot:3, shock_vanguard:2, apex:2, siege_sentinel:2, dreadnought:1, tectonic_sovereign:1, leviathan:1 };
        else if (k === 'swarm') ui.draftQty = { vanguard:11, twin_needle:10, kinetic_striker:10, longshot:2, shock_vanguard:4, apex:2, tectonic_sovereign:2 };
        else if (k === 'midrange') ui.draftQty = { vanguard:7, aegis_battery:6, shock_vanguard:6, siege_sentinel:2, tectonic_sovereign:2, longshot:6 };
        else if (k === 'apex') ui.draftQty = { vanguard:6, phalanx:6, dreadnought:7, leviathan:3, aegis_battery:1 };
        toast(`Loaded "${b.textContent}" preset (99★)!`);
        renderAll();
      });

      // Sync launcher pill star badge on load
      try {
        const p0 = getProg();
        const _ms0 = document.getElementById('tdMenuLabStars'); if (_ms0) _ms0.textContent = `${p0.economy.bankedStars}★`;
      } catch (e) {}
    })();

;
(() => {
  'use strict';

  // --- Reduced Motion Guard ---
  const tdPrefersReducedMotion = () => {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  };
  window.tdPrefersReducedMotion = tdPrefersReducedMotion;

  // --- Custom Inline SVG Unit Art & Faction Crests (Zero External Assets) ---
  const FACTION_CRESTS = {
    1: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M8 1L14 3.5V8c0 3.7-2.6 6-6 7-3.4-1-6-3.3-6-7V3.5L8 1z" fill="#fbbf24" stroke="#78350f" stroke-width="1.2"/></svg>',
    2: '<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><polygon points="8,1 14,5.5 11.5,14 4.5,14 2,5.5" fill="#c084fc" stroke="#581c87" stroke-width="1.2"/><circle cx="8" cy="8.5" r="2" fill="#f3e8ff"/></svg>'
  };

  const BP_SVG_PATHS = {
    vanguard: (c, a) => `<path d="M12 2L20 12L12 22L4 12Z" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><path d="M13 6L8.5 12.5H12L11 18L15.5 11.5H12Z" fill="${c}"/>`,
    twin_needle: (c, a) => `<path d="M6 19L10 5L12 13L14 5L18 19" fill="none" stroke="${c}" stroke-width="1.9" stroke-linejoin="round"/><circle cx="10" cy="5" r="1.8" fill="${a}"/><circle cx="14" cy="5" r="1.8" fill="${a}"/>`,
    kinetic_striker: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.18" stroke="${c}" stroke-width="1.6"/><path d="M6 12H16M12.5 8L17 12L12.5 16" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    aegis_battery: (c, a) => `<path d="M12 3L19 6V12C19 16.2 15.8 19.2 12 20.5C8.2 19.2 5 16.2 5 12V6L12 3Z" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><path d="M12 8V16M8 12H16" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"/>`,
    phalanx: (c, a) => `<path d="M4 7H20L18 17L12 20.5L6 17L4 7Z" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><path d="M8 10L12 14L16 10" fill="none" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
    longshot: (c, a) => `<circle cx="12" cy="12" r="7.5" fill="none" stroke="${c}" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="${a}"/><path d="M12 2V6M12 18V22M2 12H6M18 12H22" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`,
    shock_vanguard: (c, a) => `<rect x="4" y="4" width="16" height="16" rx="3" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><path d="M7.5 8L12 12L7.5 16M12.5 8L17 12L12.5 16" fill="none" stroke="#f8fafc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
    apex: (c, a) => `<polygon points="12,2.5 21,9 17.5,20.5 6.5,20.5 3,9" fill="${a}" fill-opacity="0.26" stroke="${c}" stroke-width="1.8"/><path d="M8.5 9.5L15.5 16.5M15.5 9.5L8.5 16.5" stroke="#fda4af" stroke-width="1.9" stroke-linecap="round"/>`,
    siege_sentinel: (c, a) => `<rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><polygon points="12,7 14,10.5 18,11 15,13.5 16,17 12,15 8,17 9,13.5 6,11 10,10.5" fill="${c}"/>`,
    dreadnought: (c, a) => `<rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="${a}" fill-opacity="0.28" stroke="${c}" stroke-width="2"/><path d="M6.5 9H17.5M6.5 12.5H17.5M6.5 16H17.5" stroke="#f8fafc" stroke-width="1.7" stroke-linecap="round"/>`,
    tectonic_sovereign: (c, a) => `<polygon points="12,2 21,12 12,22 3,12" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="none" stroke="#67e8f9" stroke-width="1.6"/>`,
    leviathan: (c, a) => `<rect x="2.5" y="4" width="19" height="16" rx="2.5" fill="${a}" fill-opacity="0.26" stroke="${c}" stroke-width="1.9"/><path d="M12 5L14 10H19L15 13.5L16.5 18.5L12 15.5L7.5 18.5L9 13.5L5 10H10Z" fill="#fda4af" stroke="#fff1f2" stroke-width="0.7"/>`,
    // Batch 1 SVG emblems
    conduit_wisp: (c, a) => `<circle cx="12" cy="12" r="7" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="3" fill="${c}"/><path d="M12 3V6M12 18V21M3 12H6M18 12H21" stroke="${a}" stroke-width="1.5"/>`,
    prism_weaver: (c, a) => `<polygon points="12,3 20,17 4,17" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><path d="M12 7L15 15H9Z" fill="${c}" fill-opacity="0.7"/>`,
    chrono_skiff: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.18" stroke="${c}" stroke-width="1.7"/><path d="M7 12L12 8V11H17L12 16V13H7Z" fill="${c}"/>`,
    arc_harrier: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><path d="M8 7L14 11H10L16 17" fill="none" stroke="#67e8f9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    bastion_pylon: (c, a) => `<rect x="4" y="4" width="16" height="16" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><path d="M12 6V18M7 10H17M8 14H16" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"/>`,
    volt_skirmisher: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><path d="M7 15L11 7H14L11 11H16L10 18Z" fill="${c}"/>`,
    rift_artillery: (c, a) => `<rect x="3.5" y="4" width="17" height="16" rx="2.5" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#67e8f9" stroke-width="1.7"/><path d="M12 5V19M5 12H19" stroke="${c}" stroke-width="1.4"/>`,
    astral_citadel: (c, a) => `<rect x="2" y="4" width="20" height="16" rx="3" fill="${a}" fill-opacity="0.28" stroke="${c}" stroke-width="2"/><path d="M12 6L17 9V13.5C17 16 14.8 17.8 12 18.8C9.2 17.8 7 16 7 13.5V9Z" fill="none" stroke="#f8fafc" stroke-width="1.8"/>`,
    // Batch 2 SVG emblems
    pulse_relay: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.16" stroke="${c}" stroke-width="1.6"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#67e8f9" stroke-width="1.5"/><circle cx="12" cy="12" r="1.8" fill="${c}"/>`,
    siphon_mote: (c, a) => `<circle cx="12" cy="12" r="7.5" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><path d="M12 5C15 8 15 16 12 19C9 16 9 8 12 5Z" fill="#67e8f9" fill-opacity="0.7"/>`,
    relay_beacon: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.18" stroke="${c}" stroke-width="1.6"/><polygon points="12,5 16,12 12,19 8,12" fill="none" stroke="#f8fafc" stroke-width="1.7"/><circle cx="12" cy="12" r="2" fill="${a}"/>`,
    null_beacon: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#fda4af" stroke-width="1.8"/><path d="M8.5 8.5L15.5 15.5" stroke="#fda4af" stroke-width="1.9"/>`,
    pulse_medic: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><path d="M12 7.5V16.5M7.5 12H16.5" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>`,
    bastion_breaker: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><path d="M7 16L13 10M11 7L17 13L15 15L9 9Z" fill="${c}" stroke="#f8fafc" stroke-width="0.9"/>`,
    rampart_carrier: (c, a) => `<rect x="2" y="4.5" width="20" height="15" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.9"/><rect x="5.5" y="8.5" width="5" height="7" rx="1" fill="none" stroke="#67e8f9" stroke-width="1.5"/><rect x="13.5" y="8.5" width="5" height="7" rx="1" fill="none" stroke="#f8fafc" stroke-width="1.5"/>`,
    monolith_carrier: (c, a) => `<rect x="2" y="4" width="20" height="16" rx="2.5" fill="${a}" fill-opacity="0.28" stroke="${c}" stroke-width="1.9"/><path d="M12 6.5L16.5 13H13.5V17.5H10.5V13H7.5Z" fill="#67e8f9"/>`,
    // Batch 3 SVG emblems
    prism_intercept: (c, a) => `<circle cx="12" cy="12" r="8" fill="${a}" fill-opacity="0.2" stroke="${c}" stroke-width="1.7"/><path d="M7 9L12 15L17 9" fill="none" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="8" r="1.8" fill="${c}"/>`,
    grav_puller: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.22" stroke="${c}" stroke-width="1.8"/><path d="M7 8V13A5 5 0 0 0 17 13V8" fill="none" stroke="#67e8f9" stroke-width="2.1" stroke-linecap="round"/>`,
    mag_warden: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><path d="M12 6V17M8 10H16M7 14C7 17 17 17 17 14" fill="none" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"/>`,
    overclock_forge: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="#fbbf24" stroke-width="2"/><path d="M12 5.5V8M12 16V18.5M5.5 12H8M16 12H18.5" stroke="#fbbf24" stroke-width="1.8"/>`,
    orbit_shredder: (c, a) => `<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="${a}" fill-opacity="0.24" stroke="${c}" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="6.5" ry="3.2" transform="rotate(-35 12 12)" fill="none" stroke="#fda4af" stroke-width="1.7"/><circle cx="12" cy="12" r="2" fill="${c}"/>`,
    vortex_cruiser: (c, a) => `<rect x="2" y="4" width="20" height="16" rx="3" fill="${a}" fill-opacity="0.25" stroke="${c}" stroke-width="1.9"/><path d="M16 12A4 4 0 1 1 12 8M12 6L14.5 8L12 10" fill="none" stroke="#67e8f9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    singularity_ark: (c, a) => `<rect x="2" y="4" width="20" height="16" rx="3" fill="${a}" fill-opacity="0.28" stroke="${c}" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="#0f172a" stroke="#c084fc" stroke-width="1.9"/><circle cx="12" cy="12" r="2" fill="#e879f9"/>`,
    omega_behemoth: (c, a) => `<rect x="2" y="4" width="20" height="16" rx="2.5" fill="${a}" fill-opacity="0.3" stroke="${c}" stroke-width="2"/><path d="M7.5 16.5H10C8.2 14.8 8 11.2 10 9.2C11.2 8 12.8 8 14 9.2C16 11.2 15.8 14.8 14 16.5H16.5" fill="none" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>`
  };

  const ABIL_TO_BP_SVG = {
    static_discharge: 'vanguard',
    split_focus: 'twin_needle',
    recoil_slide: 'kinetic_striker',
    focal_flare: 'longshot',
    grid_defense: 'aegis_battery',
    blitz_maneuver: 'shock_vanguard',
    terrifying_presence: 'apex',
    aegis_overdrive: 'phalanx',
    explosive: 'siege_sentinel',
    heavy_plating: 'dreadnought',
    spatial_phase: 'tectonic_sovereign',
    shrapnel_mortar: 'siege_sentinel',
    reactive_plating: 'dreadnought',
    kinetic_siphon: 'tectonic_sovereign',
    obliteration_beam: 'leviathan',
    point_defense: 'leviathan',
    retaliatory_judgement: 'leviathan',
    ley_anchor: 'conduit_wisp',
    refracted_lance: 'prism_weaver',
    slipstream: 'chrono_skiff',
    chain_spark: 'arc_harrier',
    tether_wall: 'bastion_pylon',
    overcharge_dash: 'volt_skirmisher',
    phase_barrage: 'rift_artillery',
    aegis_bastion: 'astral_citadel',
    relay_echo: 'pulse_relay',
    energy_tap: 'siphon_mote',
    psychic_relay: 'relay_beacon',
    signal_dampener: 'null_beacon',
    nanite_mend: 'pulse_medic',
    sunder_plating: 'bastion_breaker',
    forward_bay: 'rampart_carrier',
    hangar_launch: 'monolith_carrier',
    refraction_catch: 'prism_intercept',
    tractor_surge: 'grav_puller',
    gravitic_anchor: 'mag_warden',
    conduit_boost: 'overclock_forge',
    polarity_eject: 'orbit_shredder',
    gyro_sweep: 'vortex_cruiser',
    event_horizon: 'singularity_ark',
    cataclysm_core: 'omega_behemoth'
  };

  function resolveEmblemKey(bp) {
    if (!bp) return '';
    const raw = bp.abilityId || (Array.isArray(bp.abilityIds) && bp.abilityIds[0]) || bp.ability || '';
    if (!raw || raw === 'none') return '';
    if (BP_SVG_PATHS[raw]) return raw;
    if (ABIL_TO_BP_SVG[raw] && BP_SVG_PATHS[ABIL_TO_BP_SVG[raw]]) return ABIL_TO_BP_SVG[raw];
    return '';
  }

  window.tdGetBlueprintSVG = getBlueprintSVG;
  function getBlueprintSVG(bp, ownerId = 1) {
    const color = ownerId === 2 ? '#e9d5ff' : '#fef3c7';
    const accent = ownerId === 2 ? '#a855f7' : '#f59e0b';
    const bpId = bp ? (bp.bpId || bp.id || '') : '';
    const shape = (bp && bp.shape) ? bp.shape : 'circle';
    if (BP_SVG_PATHS[bpId]) {
      return `<svg viewBox="0 0 24 24" class="w-full h-full" aria-hidden="true">${BP_SVG_PATHS[bpId](color, accent)}</svg>`;
    }
    // Modular forged custom blueprint silhouette + ability emblem overlay
    let chassis = `<circle cx="12" cy="12" r="8.5" fill="${accent}" fill-opacity="0.24" stroke="${color}" stroke-width="1.8"/>`;
    if (shape === 'square') {
      chassis = `<rect x="3.5" y="3.5" width="17" height="17" rx="2.8" fill="${accent}" fill-opacity="0.24" stroke="${color}" stroke-width="1.8"/>`;
    } else if (shape === 'rect') {
      chassis = `<rect x="2" y="5" width="20" height="14" rx="2.8" fill="${accent}" fill-opacity="0.26" stroke="${color}" stroke-width="1.9"/>`;
    }
    const emblemKey = resolveEmblemKey(bp);
    const overlay = emblemKey
      ? `<g transform="translate(5,5) scale(0.58)">${BP_SVG_PATHS[emblemKey]('#67e8f9', '#22d3ee')}</g>`
      : `<polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="none" stroke="#67e8f9" stroke-width="1.6"/>`;
    return `<svg viewBox="0 0 24 24" class="w-full h-full" aria-hidden="true">${chassis}${overlay}</svg>`;
  }

  window.TDArt = {
    getBlueprintSVG,
    getFactionCrest: (pid) => FACTION_CRESTS[pid] || FACTION_CRESTS[1],
    statSwordSvg: '<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M10.5 1.5L4.5 7.5M3 6L6 9M2 10L4 8" stroke="#fda4af" stroke-width="1.4" stroke-linecap="round"/></svg>',
    statShieldSvg: '<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M6 1L10.5 3V6.3C10.5 8.8 8.6 10.3 6 11C3.4 10.3 1.5 8.8 1.5 6.3V3L6 1Z" fill="none" stroke="#7dd3fc" stroke-width="1.3"/></svg>'
  };

  // --- Animated Psychic Ley-Lines SVG Layer ---
  const LEY_AURA_ABILITIES = [
    'ley_anchor', 'psychic_relay', 'relay_echo', 'grid_defense', 'aegis_bastion',
    'tether_wall', 'gravitic_anchor', 'conduit_boost', 'signal_dampener',
    'forward_bay', 'hangar_launch', 'refraction_catch'
  ];

  function _cellCenterSvg(r, c) {
    return { x: c * 100 + 50, y: r * 100 + 50 };
  }

  function _platCenterSvg(pl) {
    if (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined) {
      return {
        x: ((pl.col + pl.backCol) * 0.5) * 100 + 50,
        y: ((pl.row + pl.backRow) * 0.5) * 100 + 50
      };
    }
    return _cellCenterSvg(pl.row, pl.col);
  }

  function updateLeyLines() {
    const svg = document.getElementById('leyLineSvg');
    if (!svg) return;
    if ((typeof EngineBridge !== 'undefined' && EngineBridge.headless) || typeof G === 'undefined' || !G || !G.players || !Array.isArray(G.platforms)) {
      svg.innerHTML = '';
      svg.style.display = 'none';
      return;
    }
    const reduced = tdPrefersReducedMotion();
    const parts = [];
    const seen = new Set();
    let count = 0;

    const addConduit = (x1, y1, x2, y2, ownerId, accentCol) => {
      if (count >= 8) return;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < 18) return;
      const key = `${Math.round(x1)},${Math.round(y1)}-${Math.round(x2)},${Math.round(y2)}`;
      const rev = `${Math.round(x2)},${Math.round(y2)}-${Math.round(x1)},${Math.round(y1)}`;
      if (seen.has(key) || seen.has(rev)) return;
      seen.add(key);
      count++;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const nx = -(y2 - y1) / dist;
      const ny = (x2 - x1) / dist;
      const curve = Math.min(18, dist * 0.08) * (ownerId === 1 ? 1 : -1);
      const cx = mx + nx * curve;
      const cy = my + ny * curve;
      const dPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const col = accentCol || (ownerId === 1 ? '#fbbf24' : '#c084fc');
      const pulseCls = reduced ? '' : ' class="ley-line-pulse"';
      parts.push(
        `<path d="${dPath}" fill="none" stroke="${col}" stroke-opacity="0.16" stroke-width="5" stroke-linecap="round"/>`,
        `<path d="${dPath}"${pulseCls} fill="none" stroke="${col}" stroke-opacity="0.46" stroke-width="1.6" stroke-linecap="round"${reduced ? ' stroke-dasharray="5 4"' : ''}/>`,
        `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3.2" fill="${col}" fill-opacity="0.52"/>`,
        `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3.2" fill="${col}" fill-opacity="0.52"/>`
      );
    };

    const hasAura = (pl) => {
      if (!pl) return false;
      if (typeof hasBpAbility === 'function') {
        return LEY_AURA_ABILITIES.some(k => hasBpAbility(pl, k));
      }
      return Array.isArray(pl.abilityIds) && pl.abilityIds.some(k => LEY_AURA_ABILITIES.includes(k));
    };

    [1, 2].forEach((pid) => {
      const p = G.players[pid];
      if (!p || !p.hero) return;
      const hc = _cellCenterSvg(p.hero.row, p.hero.col);
      const allies = G.platforms.filter(x => x && x.owner === pid);
      const auraUnits = allies.filter(hasAura);
      // Connect Hero to active conduit/aura units
      auraUnits.forEach((u) => {
        const uc = _platCenterSvg(u);
        addConduit(hc.x, hc.y, uc.x, uc.y, pid, pid === 1 ? '#38bdf8' : '#d8b4fe');
        // Subtle short link from aura unit to adjacent boosted allies
        allies.forEach((ally) => {
          if (ally.id === u.id || count >= 8) return;
          const d = Math.abs(ally.row - u.row) + Math.abs(ally.col - u.col);
          if (d === 1) {
            const ac = _platCenterSvg(ally);
            addConduit(uc.x, uc.y, ac.x, ac.y, pid, pid === 1 ? '#fbbf24' : '#c084fc');
          }
        });
      });
      // If no aura units yet, link Hero to nearby deployed capital Square/Rect platforms within range 2
      if (auraUnits.length === 0) {
        allies.forEach((u) => {
          if (u.shape === 'circle' || count >= 8) return;
          const d = Math.abs(p.hero.row - u.row) + Math.abs(p.hero.col - u.col);
          if (d >= 1 && d <= 2) {
            const uc = _platCenterSvg(u);
            addConduit(hc.x, hc.y, uc.x, uc.y, pid, pid === 1 ? '#fbbf24' : '#c084fc');
          }
        });
      }
    });

    svg.innerHTML = parts.join('');
    svg.style.display = parts.length ? 'block' : 'none';
  }
  window.tdUpdateLeyLines = updateLeyLines;

  // --- Scorch / Crack Decals (round-persistent fading, cleared on new match) ---
  const _decals = [];
  function addBoardDecal(r, c, kind = 'scorch') {
    if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) return;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= 6 || c < 0 || c >= 4) return;
    const round = (typeof G !== 'undefined' && G && Number.isFinite(G.round)) ? G.round : 1;
    const existing = _decals.find(d => d.r === r && d.c === c);
    if (existing) {
      if (kind === 'crack') existing.kind = 'crack';
      existing.round = round;
    } else {
      _decals.push({
        r, c,
        kind: kind === 'crack' ? 'crack' : 'scorch',
        round,
        seed: ((r * 7 + c * 13 + round * 5) % 17) / 17
      });
      while (_decals.length > 12) _decals.shift();
    }
    renderDecals();
  }

  function renderDecals() {
    const svg = document.getElementById('decalSvg');
    if (!svg) return;
    if ((typeof EngineBridge !== 'undefined' && EngineBridge.headless) || typeof G === 'undefined' || !G) {
      _decals.length = 0;
      svg.innerHTML = '';
      return;
    }
    const curRound = Number.isFinite(G.round) ? G.round : 1;
    // Prune decals older than 3 rounds
    for (let i = _decals.length - 1; i >= 0; i--) {
      if (curRound - _decals[i].round > 3 || _decals[i].round > curRound + 1) {
        _decals.splice(i, 1);
      }
    }
    if (_decals.length === 0) {
      svg.innerHTML = '';
      return;
    }
    const parts = _decals.map((d) => {
      const age = Math.max(0, curRound - d.round);
      const alpha = Math.max(0.14, 0.56 - age * 0.14).toFixed(2);
      const cx = d.c * 100 + 50;
      const cy = d.r * 100 + 50;
      const rot = Math.round((d.seed || 0) * 360);
      if (d.kind === 'crack') {
        return `<g transform="translate(${cx},${cy}) rotate(${rot})" opacity="${alpha}">
          <circle r="24" fill="rgba(2,6,23,0.42)"/>
          <circle r="13" fill="rgba(244,63,94,0.12)" stroke="rgba(251,113,133,0.28)" stroke-width="1.2"/>
          <path d="M-2,-2 L-16,-14 L-24,-10 M2,-1 L18,-12 L25,-18 M1,3 L14,17 L22,15 M-3,2 L-14,16 L-19,24 M0,-4 L3,-23" fill="none" stroke="rgba(15,23,42,0.88)" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M-2,-2 L-16,-14 M2,-1 L18,-12 M1,3 L14,17 M-3,2 L-14,16" fill="none" stroke="rgba(103,232,249,0.34)" stroke-width="0.9" stroke-linecap="round"/>
        </g>`;
      }
      return `<g transform="translate(${cx},${cy}) rotate(${rot})" opacity="${alpha}">
        <ellipse rx="20" ry="15" fill="rgba(15,23,42,0.45)"/>
        <ellipse rx="11" ry="8" fill="rgba(245,158,11,0.12)" stroke="rgba(251,191,36,0.22)" stroke-width="1"/>
        <path d="M-14,-4 L-23,-7 M13,5 L22,9 M-6,12 L-10,19 M8,-11 L13,-18" stroke="rgba(251,146,60,0.26)" stroke-width="1.2" stroke-linecap="round"/>
      </g>`;
    });
    svg.innerHTML = parts.join('');
  }
  window.tdAddBoardDecal = addBoardDecal;

  // --- Hitstop + Heavy Screen Shake + Token Lunge ---
  function triggerHitstop(ms = 65, heavyShake = false) {
    if (tdPrefersReducedMotion()) return;
    document.body.classList.add('td-hitstop');
    const board = document.getElementById('gridBoard');
    if (heavyShake && board) {
      board.classList.remove('td-board-shake-heavy');
      void board.offsetWidth;
      board.classList.add('td-board-shake-heavy');
      setTimeout(() => board.classList.remove('td-board-shake-heavy'), 280);
    }
    setTimeout(() => document.body.classList.remove('td-hitstop'), Math.min(95, Math.max(40, ms)));
  }
  window.tdTriggerHitstop = triggerHitstop;
  window.tdShakeForDamage = function(dmg) {
    if (tdPrefersReducedMotion()) return;
    const board = document.getElementById('gridBoard');
    if (!board) return;
    const d = Number(dmg) || 0;
    const cls = d >= 5 ? 'td-shake-heavy' : (d >= 3 ? 'td-shake-med' : 'td-shake-light');
    const ms = d >= 5 ? 290 : (d >= 3 ? 220 : 150);
    board.classList.remove('td-shake-light', 'td-shake-med', 'td-shake-heavy');
    void board.offsetWidth;
    board.classList.add(cls);
    setTimeout(() => board.classList.remove(cls), ms);
  };
  window.tdAnimateRecoil = function(platId, fromR, fromC, toR, toC) {
    if (tdPrefersReducedMotion() || !platId) return;
    setTimeout(() => {
      const tok = findTokenEl(platId);
      if (!tok || typeof tok.animate !== 'function') return;
      const dx = Math.max(-34, Math.min(34, (fromC - toC) * 28));
      const dy = Math.max(-34, Math.min(34, (fromR - toR) * 28));
      try {
        window.tdSafeAnimate(tok, [
          { transform: `translate(${dx}px, ${dy}px) scale(1.06)` },
          { transform: 'translate(0px, 0px) scale(0.95)', offset: 0.65 },
          { transform: 'translate(0px, 0px) scale(1)' }
        ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      } catch (e) {}
    }, 24);
  };
  window.tdPlayOrbitSiphon = function(ownerId, nr, nc) {
    if (tdPrefersReducedMotion()) return;
    const board = document.getElementById('gridBoard');
    const targetHud = document.getElementById(ownerId === 1 ? 'p1Resources' : 'p2Resources');
    if (!board || !targetHud) return;
    const bRect = board.getBoundingClientRect();
    const tRect = targetHud.getBoundingClientRect();
    const sx = bRect.left + (nc / 4) * bRect.width;
    const sy = bRect.top + (nr / 6) * bRect.height;
    const ex = tRect.left + tRect.width * 0.5;
    const ey = tRect.top + Math.min(48, tRect.height * 0.35);
    const orb = document.createElement('div');
    orb.className = 'td-siphon-orb';
    orb.style.left = `${sx - 7}px`;
    orb.style.top = `${sy - 7}px`;
    document.body.appendChild(orb);
    const dx = ex - sx, dy = ey - sy;
    try {
      const anim = window.tdSafeAnimate(orb, [
        { transform: 'translate(0, 0) scale(1.2)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 48}px) scale(1.4)`, opacity: 0.95, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.2 }
      ], { duration: 540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      anim.onfinish = () => orb.remove();
    } catch (e) { orb.remove(); }
    setTimeout(() => orb.remove(), 620);
    if (typeof SFX !== 'undefined' && SFX && SFX.play) SFX.play('siphon');
  };

  function findTokenEl(platId) {
    return document.querySelector(`.platform-token[data-id="${platId}"]`) ||
           document.querySelector(`.rect-unified[data-id="rect-${platId}"]`);
  }
  function animateTokenLunge(platId, fromR, fromC, toR, toC) {
    if (tdPrefersReducedMotion() || !platId) return;
    const tok = findTokenEl(platId);
    if (!tok || typeof tok.animate !== 'function') return;
    const dx = Math.max(-28, Math.min(28, (toC - fromC) * 18));
    const dy = Math.max(-28, Math.min(28, (toR - fromR) * 18));
    try {
      window.tdSafeAnimate(tok, [
        { transform: 'translate(0px, 0px) scale(1)' },
        { transform: `translate(${dx}px, ${dy}px) scale(1.08)`, offset: 0.35 },
        { transform: `translate(${-dx * 0.25}px, ${-dy * 0.25}px) scale(0.97)`, offset: 0.72 },
        { transform: 'translate(0px, 0px) scale(1)' }
      ], { duration: 290, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    } catch (e) {}
  }

  // --- Floating Live Combat Preview Pill ---
  function hideCombatPreviewPill() {
    const pill = document.getElementById('combatPreviewPill');
    if (pill) pill.classList.add('hidden');
  }
  function showCombatPreviewPill(anchorEl, r, c) {
    const pill = document.getElementById('combatPreviewPill');
    if (!pill || typeof G === 'undefined' || !G || !G.actionMode) { hideCombatPreviewPill(); return; }
    const mode = G.actionMode;
    const p = G.players && G.players[G.activePlayer];
    if (!p || p.isAI) { hideCombatPreviewPill(); return; }
    const tp = typeof platformAt === 'function' ? platformAt(r, c) : null;
    const th = typeof heroAt === 'function' ? heroAt(r, c) : null;
    const isZoneMode = (mode.type === 'cataclysm_core' || mode.type === 'mortar');
    if (!isZoneMode && ((!tp || tp.owner === p.id) && (!th || th.id === p.id))) {
      hideCombatPreviewPill();
      return;
    }

    const effArmorOf = (unit) => {
      if (!unit) return 0;
      return typeof getEffectiveArmor === 'function' ? getEffectiveArmor(unit, G) : Number(unit.armor || 0);
    };
    const hasTetherOf = (unit) => !!(unit && typeof hasTetherWallProtection === 'function' && hasTetherWallProtection(unit, G));
    const hasRefractionCatch = (unit) => {
      if (!unit || !G.players || !G.platforms) return false;
      const defP = G.players[unit.owner];
      if (!defP || defP.energyPool < 1) return false;
      return G.platforms.some(ally =>
        ally && ally.owner === unit.owner && ally.id !== unit.id && !ally.refractionUsed &&
        typeof hasBpAbility === 'function' && hasBpAbility(ally, 'refraction_catch') &&
        typeof platCells === 'function' && platCells(unit).some(([pr, pc]) => platDist(ally, pr, pc) === 1)
      );
    };

    let minD = 0, maxD = 0, avgD = 0;
    const mods = [];
    let isLethal = false, isEject = false;

    if (mode.type === 'telepathrow_target') {
      const dist = mode.fromOrbit
        ? Math.abs(mode.srcRow - r) + Math.abs(mode.srcCol - c)
        : Math.max(0, Math.abs(r + 0.5 - mode.srcRow) + Math.abs(c + 0.5 - mode.srcCol) - 0.5);
      const dice = mode.forceEP || 1;
      const armor = tp ? effArmorOf(tp) : 0;
      const netMin = Math.max(0, dice - Math.ceil(dist) - armor);
      const netMax = Math.max(0, dice * 4 - Math.floor(dist) - armor);
      minD = netMin; maxD = netMax; avgD = Math.max(0, dice * 2.5 - dist - armor);
      mods.push(`Throw ${dice}d4`, `Dist -${dist.toFixed(dist % 1 ? 1 : 0)}`);
      if (armor) mods.push(`Armor -${armor}`);
      if (tp && hasRefractionCatch(tp)) mods.push('Refraction -2');
      if (tp && maxD >= tp.hp) isLethal = true;
      if (tp && isLethal && th && th.id === tp.owner) isEject = true;
    } else if (mode.type === 'cataclysm_core') {
      const pl = G.platforms.find(x => x.id === mode.platId);
      if (!pl || r < 0 || r >= 5 || c < 0 || c >= 3) { hideCombatPreviewPill(); return; }
      const zoneCells = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
      const hitEnemies = G.platforms.filter(en =>
        en.owner !== p.id && typeof platCells === 'function' &&
        platCells(en).some(([er, ec]) => zoneCells.some(([zr, zc]) => er === zr && ec === zc))
      );
      minD = hitEnemies.length ? 2 : 0;
      maxD = hitEnemies.length ? 2 : 0;
      avgD = hitEnemies.length ? 2 : 0;
      mods.push('Cataclysm 2×2', '2 True DMG', 'Locks Reactions', `${hitEnemies.length} Target${hitEnemies.length === 1 ? '' : 's'}`);
      if (hitEnemies.some(en => hasTetherOf(en) && en.hp <= 2)) mods.push('Tether ≥1 HP');
      isLethal = hitEnemies.some(en => en.hp <= 2 && !hasTetherOf(en));
      if (isLethal && hitEnemies.some(en => en.hp <= 2 && !hasTetherOf(en) && G.players[en.owner] && typeof isHeroRiding === 'function' && isHeroRiding(G.players[en.owner], en))) {
        isEject = true;
      }
    } else if (mode.type === 'mortar') {
      const pl = G.platforms.find(x => x.id === mode.platId);
      if (!pl) { hideCombatPreviewPill(); return; }
      const hitPlats = G.platforms.filter(x => x.owner !== p.id && typeof platDist === 'function' && platDist(x, r, c) <= 1);
      const opp = G.players[p.id === 1 ? 2 : 1];
      const hitsHero = !!(opp && opp.hero && typeof boardDist === 'function' && boardDist(opp.hero.row, opp.hero.col, r, c) <= 1 && typeof platformAt === 'function' && !platformAt(opp.hero.row, opp.hero.col));
      const totalTargets = hitPlats.length + (hitsHero ? 1 : 0);
      const anyUnarmored = hitsHero || hitPlats.some(en => effArmorOf(en) < 1);
      minD = 0;
      maxD = (totalTargets > 0 && anyUnarmored) ? 1 : 0;
      avgD = (totalTargets > 0 && anyUnarmored) ? 0.5 : 0;
      mods.push('Mortar 1d4 (50%)', `Splash: ${totalTargets} Target${totalTargets === 1 ? '' : 's'}`);
      if (hitPlats.some(en => effArmorOf(en) >= 1)) mods.push('Armor Blocks');
      if (hitPlats.some(en => hasTetherOf(en) && en.hp <= 1)) mods.push('Tether ≥1 HP');
      isLethal = (hitsHero && opp.hp <= 1) || hitPlats.some(en => effArmorOf(en) < 1 && en.hp <= 1 && !hasTetherOf(en));
    } else if (mode.type === 'pds') {
      const pl = G.platforms.find(x => x.id === mode.platId);
      if (!pl) { hideCombatPreviewPill(); return; }
      const armor = tp ? effArmorOf(tp) : 0;
      minD = 0;
      maxD = Math.max(0, 1 - armor);
      avgD = maxD * 0.5;
      mods.push('Swarm 1d4 (50%)');
      if (armor) mods.push(`Armor -${armor}`);
      if (tp && maxD >= tp.hp) isLethal = true;
      if (!tp && th && maxD >= th.hp) isLethal = true;
    } else if (mode.type === 'attack' || mode.type === 'obliteration_beam' || mode.type === 'phase_barrage' || (mode.type === 'blitz' && mode.moved)) {
      const pl = G.platforms.find(x => x.id === mode.platId);
      if (!pl) { hideCombatPreviewPill(); return; }
      const isBeam = mode.type === 'obliteration_beam';
      const isPhaseBarrage = mode.type === 'phase_barrage';
      const isSplitFocus = mode.type === 'attack' && !!mode.splitMode && typeof hasBpAbility === 'function' && hasBpAbility(pl, 'twin_needle');
      const isSplitSame = isSplitFocus && mode.splitFirst && mode.splitFirst.r === r && mode.splitFirst.c === c;
      const dice = isSplitFocus ? (isSplitSame ? 2 : 1) : (pl.atk || 0);
      const perDieMax = pl.explosive ? 2 : 1;
      const refractedBonus = (typeof hasBpAbility === 'function' && hasBpAbility(pl, 'refracted_lance') && typeof spaceNodes === 'function' && spaceNodes(r, c).some(([nr, nc]) => !!G.nodes[`${nr},${nc}`])) ? 1 : 0;
      const dampPenalty = Number(pl.dampenedAtk || 0);
      const bonus = Math.max(0, (pl.atkBonus || 0) + refractedBonus - dampPenalty);
      const rawMax = dice * perDieMax + bonus;
      const rawAvg = dice * (pl.explosive ? 0.75 : 0.5) + bonus;
      const ignoresArmor = isBeam || isPhaseBarrage || !!pl.pierce;
      const armor = (!ignoresArmor && tp) ? effArmorOf(tp) : 0;
      minD = Math.max(0, bonus - armor);
      maxD = Math.max(0, rawMax - armor);
      avgD = Math.max(0, rawAvg - armor);
      mods.push(`${dice}d4${bonus ? '+' + bonus : ''}`);
      if (isSplitFocus) mods.push(isSplitSame ? 'Split Focus 2d4' : 'Split Focus 1d4');
      if (isPhaseBarrage) mods.push('Phase Barrage');
      if (pl.explosive) mods.push('Explosive 4=2');
      if (refractedBonus > 0) mods.push('Refracted +1');
      if (dampPenalty > 0) mods.push(`Dampened -${dampPenalty}`);
      if (ignoresArmor) mods.push('Ignores Armor');
      if (armor) mods.push(`Armor -${armor}`);
      if (!isBeam && tp && G.platforms.some(x => x.owner === tp.owner && x.id !== tp.id && typeof hasBpAbility === 'function' && hasBpAbility(x, 'aegis_battery') && typeof platCells === 'function' && platCells(tp).some(([pr, pc]) => platDist(x, pr, pc) === 1))) {
        mods.push('Grid DEF +1d4');
      }
      if (!isBeam && tp && (pl.range >= 2 || (typeof platDist === 'function' && platDist(pl, r, c) >= 2)) && hasRefractionCatch(tp)) {
        mods.push('Refraction -2');
      }
      if (!isBeam && !tp && th) {
        const riding = G.platforms.find(x => x.owner === th.id && typeof isHeroRiding === 'function' && isHeroRiding(th, x));
        if (riding) mods.push('Platform Shield');
      }
      if (tp && !isBeam && maxD >= tp.hp) isLethal = true;
      if (th && (isBeam || !tp) && maxD >= th.hp) isLethal = true;
      if (tp && !isBeam && isLethal && G.players[tp.owner] && typeof isHeroRiding === 'function' && isHeroRiding(G.players[tp.owner], tp)) {
        isEject = true;
      }
    } else {
      hideCombatPreviewPill();
      return;
    }

    const badges = `${isLethal ? '<span class="cp-badge-lethal">LETHAL</span>' : ''}${isEject ? '<span class="cp-badge-eject">EJECT</span>' : ''}`;
    pill.innerHTML = `
      <div class="cp-row">
        <span style="font-weight:800;color:#e2e8f0;">Est. Net DMG</span>
        <span class="cp-dmg">${minD}&ndash;${maxD} <span style="font-size:10px;color:#94a3b8;font-weight:700;">(avg ${avgD.toFixed(1)})</span></span>
      </div>
      <div class="cp-mods">${badges}${mods.map(m => `<span class="cp-tag">${m}</span>`).join('')}</div>
    `;
    pill.classList.remove('hidden');

    // Viewport-safe placement near target cell
    const rect = anchorEl.getBoundingClientRect();
    const pw = pill.offsetWidth || 190;
    const ph = pill.offsetHeight || 52;
    let left = rect.left + rect.width / 2 - pw / 2;
    let top = rect.top - ph - 8;
    if (top < 8) top = rect.bottom + 8;
    left = Math.max(8, Math.min(window.innerWidth - pw - 8, left));
    top = Math.max(8, Math.min(window.innerHeight - ph - 8, top));
    pill.style.left = `${left}px`;
    pill.style.top = `${top}px`;
  }

  // --- AAA Force-Reveal Dice Theatrics Overlay (Board-Visible Docked HUD) ---
  function clearDuelRevealOverlay() {
    clearTimeout(window.__tdDuelRevealTimer);
    window.__tdDuelRevealTimer = null;
    clearInterval(window.__tdDuelRevealPausePoll);
    window.__tdDuelRevealPausePoll = null;
    if (window.__tdDuelRevealKeyHandler) {
      document.removeEventListener('keydown', window.__tdDuelRevealKeyHandler, true);
      window.__tdDuelRevealKeyHandler = null;
    }
    if (typeof CombatFX !== 'undefined' && typeof CombatFX.stopDuelFX === 'function') {
      CombatFX.stopDuelFX(false);
    }
    const ov = document.getElementById('duelRevealOverlay');
    if (ov) {
      ov.onclick = null;
      ov.classList.remove('interactive', 'dock-bottom');
      ov.classList.add('hidden');
      ov.innerHTML = '';
    }
  }
  window.tdClearDuelReveal = clearDuelRevealOverlay;

  function showDuelRevealOverlay(pA, stanceA, rollsA, rollA, pB, stanceB, rollsB, rollB, net, onDone = null, duelMeta = null) {
    const ov = document.getElementById('duelRevealOverlay');
    if (!ov || (typeof EngineBridge !== 'undefined' && EngineBridge.headless)) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const isSpectator = !!(typeof G !== 'undefined' && G && G.aiVsAI);
    if (typeof UIState !== 'undefined') UIState.fxPaused = true;
    if (typeof SFX !== 'undefined' && SFX.play) SFX.play('duel_reveal');
    const stLabel = s => s === 'push' ? '&#9650; PUSH' : (s === 'pull' ? '&#9660; PULL' : '&#9670; HOLD');
    const stColor = s => s === 'push' ? '#fb7185' : (s === 'pull' ? '#34d399' : '#94a3b8');
    const renderDice = (rolls, stance) => {
      if (!rolls || !rolls.length) return '<span style="font-size:10px;color:#64748b;font-weight:700;letter-spacing:0.08em;">0 EP YIELD</span>';
      const cls = stance === 'pull' ? 'aaa-d4-die pull' : 'aaa-d4-die';
      return rolls.map((v, idx) => `<span class="${cls}" style="animation-delay:${80 + idx * 70}ms">${v}</span>`).join('');
    };
    const totalApplied = (rollA || 0) + (rollB || 0);
    const tot = Math.max(1, totalApplied);
    const pctA = (rollA === 0 && rollB === 0) ? 50 : Math.max(8, Math.min(92, Math.round((rollA / tot) * 100)));
    const pctB = 100 - pctA;
    const mag = Math.abs(net || 0);
    const payload = duelMeta ? Math.max(0, Number(duelMeta.payload) || 0) : 0;
    const isHyper = net !== 0 && (mag >= 12 || payload >= 9);
    const isRocket = net !== 0 && (mag >= 7 || (payload >= 5 && mag >= 6));
    const isMedium = net !== 0 && !isRocket && mag >= 4;
    const tierCls = isHyper ? 'tier-hyper' : (isRocket ? 'tier-rocket' : (isMedium ? 'tier-med' : ''));
    const clashGlow = Math.min(1, totalApplied / 16).toFixed(2);
    const spiralDur = Math.max(0.32, 1.45 - Math.min(1.05, totalApplied * 0.065)).toFixed(2) + 's';
    const verdict = net === 0
      ? 'DEADLOCK'
      : (isHyper
        ? `HYPER ROCKET &bull; ${mag}`
        : (isRocket
          ? `ROCKET LAUNCH &bull; ${mag}`
          : (isMedium ? `POWER HURL &bull; ${mag}` : `KINETIC SHIFT &bull; ${mag}`)));
    const pACls = (pA && pA.id === 1) ? 'p1' : 'p2';
    const pBCls = (pB && pB.id === 1) ? 'p1' : 'p2';
    const pANameCol = pACls === 'p1' ? '#fcd34d' : '#d8b4fe';
    const pBNameCol = pBCls === 'p1' ? '#fcd34d' : '#d8b4fe';
    const tugLeftBg = pACls === 'p1'
      ? 'linear-gradient(90deg, #b45309, #f59e0b, #fde68a)'
      : 'linear-gradient(90deg, #6b21a8, #a855f7, #e9d5ff)';
    const tugRightBg = pBCls === 'p1'
      ? 'linear-gradient(270deg, #b45309, #f59e0b, #fde68a)'
      : 'linear-gradient(270deg, #6b21a8, #a855f7, #e9d5ff)';
    const footerPrompt = isSpectator
      ? 'Broadcast Auto-Continue &mdash; Click or press Space'
      : 'Click or press Space to launch';

    // Smart-dock HUD away from the contested stone row so the live board tug-of-war is unobstructed
    ov.classList.toggle('dock-bottom', !!(duelMeta && Number(duelMeta.nr) <= 1));

    ov.innerHTML = `
      <div class="aaa-reveal-stage ${tierCls}" style="--clash-glow:${clashGlow};--spiral-dur:${spiralDur};">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(244,63,94,0.25);padding-bottom:5px;gap:8px;">
          <span class="aaa-duel-badge"><span class="aaa-duel-dot"></span>Psychic Tug-of-War</span>
          <span class="aaa-verdict-pill ${tierCls}">${verdict}</span>
        </div>
        <div class="aaa-reveal-grid">
          <div class="aaa-reveal-card ${pACls}">
            <div style="font-size:9.5px;font-weight:900;color:${pANameCol};text-transform:uppercase;letter-spacing:0.08em;">${pA.name}</div>
            <div style="font-size:15px;font-weight:900;color:${stColor(stanceA)};letter-spacing:0.05em;margin-top:1px;">${stLabel(stanceA)}</div>
            <div class="aaa-d4-tray">${renderDice(rollsA, stanceA)}</div>
            <div style="font-family:ui-monospace,monospace;font-size:12px;font-weight:900;color:#fef3c7;margin-top:3px;">FORCE ${rollA}</div>
          </div>
          <div class="aaa-clash-nexus">
            <div class="aaa-clash-orb-wrap">
              ${totalApplied > 0 ? '<div class="aaa-clash-spiral-ring"></div>' : ''}
              ${totalApplied >= 6 ? '<div class="aaa-clash-spiral-ring inner"></div>' : ''}
              <div class="aaa-clash-core ${tierCls}"></div>
            </div>
            <div style="font-size:9px;font-weight:900;color:${isRocket ? '#fde68a' : '#fda4af'};letter-spacing:0.12em;text-transform:uppercase;">${net === 0 ? 'EVEN' : `NET ${mag}`}</div>
          </div>
          <div class="aaa-reveal-card ${pBCls}">
            <div style="font-size:9.5px;font-weight:900;color:${pBNameCol};text-transform:uppercase;letter-spacing:0.08em;">${pB.name}</div>
            <div style="font-size:15px;font-weight:900;color:${stColor(stanceB)};letter-spacing:0.05em;margin-top:1px;">${stLabel(stanceB)}</div>
            <div class="aaa-d4-tray">${renderDice(rollsB, stanceB)}</div>
            <div style="font-family:ui-monospace,monospace;font-size:12px;font-weight:900;color:#f3e8ff;margin-top:3px;">FORCE ${rollB}</div>
          </div>
        </div>
        <div class="aaa-tug-track" aria-hidden="true">
          <div class="aaa-tug-p1" style="width:${pctA}%;background:${tugLeftBg};"></div>
          <div class="aaa-tug-p2" style="width:${pctB}%;background:${tugRightBg};"></div>
          <div class="aaa-tug-spark" style="left:${pctA}%"></div>
        </div>
        <div style="text-align:center;font-size:9.5px;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;margin-top:1px;">${footerPrompt}</div>
      </div>
    `;
    ov.classList.remove('hidden');
    ov.classList.add('interactive');

    // Start live on-board Hero-to-Stone force beams, glow & spiraling energy right on the arena!
    if (duelMeta && duelMeta.nr !== undefined && duelMeta.nc !== undefined && typeof CombatFX !== 'undefined' && typeof CombatFX.startDuelTugOfWar === 'function') {
      CombatFX.startDuelTugOfWar({
        pA, stanceA, rollA, pB, stanceB, rollB, net,
        nr: duelMeta.nr, nc: duelMeta.nc
      });
    }

    clearTimeout(window.__tdDuelRevealTimer);
    clearInterval(window.__tdDuelRevealPausePoll);
    if (window.__tdDuelRevealKeyHandler) {
      document.removeEventListener('keydown', window.__tdDuelRevealKeyHandler, true);
      window.__tdDuelRevealKeyHandler = null;
    }
    let finished = false;
    const dismiss = () => {
      if (finished) return;
      finished = true;
      clearDuelRevealOverlay();
      if (typeof UIState !== 'undefined' && !(typeof CombatFX !== 'undefined' && CombatFX.holdUntil > Date.now())) {
        UIState.fxPaused = false;
      }
      if (typeof onDone === 'function') onDone();
      if (isSpectator && typeof G !== 'undefined' && G && G.aiVsAI && !G.spectatorPaused && !G.winner) {
        setTimeout(() => {
          if (typeof G !== 'undefined' && G && G.aiVsAI && !G.spectatorPaused && !G.winner && !(typeof UIState !== 'undefined' && UIState.fxPaused) && typeof maybeTriggerAI === 'function') {
            maybeTriggerAI(false);
          }
        }, 60);
      }
    };
    ov.onclick = dismiss;
    window.__tdDuelRevealKeyHandler = (e) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }
    };
    document.addEventListener('keydown', window.__tdDuelRevealKeyHandler, true);

    const autoDelayMs = isSpectator
      ? (tdPrefersReducedMotion() ? 360 : Math.max(520, Math.min(1900, Math.round((Number(G && G.aiSpeedMs) || 1200) * 1.15))))
      : (tdPrefersReducedMotion() ? 950 : (isRocket ? 2650 : 2350));

    const armAutoContinue = () => {
      clearTimeout(window.__tdDuelRevealTimer);
      window.__tdDuelRevealTimer = setTimeout(() => {
        if (finished) return;
        if (isSpectator && typeof G !== 'undefined' && G && G.spectatorPaused) {
          // Hold cleanly while Spectator Broadcast is paused; resume automatically once unpaused
          clearInterval(window.__tdDuelRevealPausePoll);
          window.__tdDuelRevealPausePoll = setInterval(() => {
            if (finished) { clearInterval(window.__tdDuelRevealPausePoll); return; }
            if (typeof G === 'undefined' || !G || !G.spectatorPaused) {
              clearInterval(window.__tdDuelRevealPausePoll);
              window.__tdDuelRevealPausePoll = null;
              window.__tdDuelRevealTimer = setTimeout(dismiss, 240);
            }
          }, 180);
          return;
        }
        dismiss();
      }, autoDelayMs);
    };
    armAutoContinue();
  }
  window.tdShowDuelReveal = showDuelRevealOverlay;

  // --- AAA Match Intro VS Splash, Round Transition & Finisher Cinematics ---
  function clearAaaCinematic() {
    clearTimeout(window.__tdCineTimer);
    window.__tdCineTimer = null;
    if (window.__tdCineKeyHandler) {
      document.removeEventListener('keydown', window.__tdCineKeyHandler, true);
      window.__tdCineKeyHandler = null;
    }
    const ov = document.getElementById('aaaCinematicOverlay');
    if (ov) {
      ov.classList.add('hidden');
      ov.classList.remove('interactive', 'td-vs-modal');
      ov.style.background = '';
      ov.style.backdropFilter = '';
      ov.style.pointerEvents = '';
      ov.onclick = null;
      ov.onpointerdown = null;
      ov.innerHTML = '';
    }
  }

  function releaseIntroPauseSafe() {
    if (typeof window.tdReleaseIntroPause === 'function') {
      window.tdReleaseIntroPause();
    } else if (typeof UIState !== 'undefined') {
      UIState.introPaused = false;
      if (typeof maybeTriggerAI === 'function') maybeTriggerAI(false);
    }
    if (typeof window.tdSyncHotkeyBarVisibility === 'function') window.tdSyncHotkeyBarVisibility();
  }

  function bindCinematicSkip(ov, onSkip) {
    let skipped = false;
    const armedAt = Date.now() + 180;
    const triggerSkip = (e) => {
      if (skipped) return;
      if (e) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
      }
      if (Date.now() < armedAt) return;
      skipped = true;
      onSkip();
    };
    ov.classList.add('interactive');
    ov.style.pointerEvents = 'auto';
    ov.onpointerdown = triggerSkip;
    ov.onclick = triggerSkip;
    if (window.__tdCineKeyHandler) {
      document.removeEventListener('keydown', window.__tdCineKeyHandler, true);
    }
    window.__tdCineKeyHandler = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        triggerSkip(e);
      }
    };
    document.addEventListener('keydown', window.__tdCineKeyHandler, true);
    return triggerSkip;
  }

  function showMatchIntroSplash() {
    const ov = document.getElementById('aaaCinematicOverlay');
    if (!ov || typeof G === 'undefined' || !G || !G.players || G.isTutorial || G.rankedSpectate) {
      releaseIntroPauseSafe();
      return;
    }
    if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) {
      releaseIntroPauseSafe();
      return;
    }
    if (typeof UIState !== 'undefined' && UIState.menuPaused) {
      releaseIntroPauseSafe();
      return;
    }
    const sm = document.getElementById('startMenuOverlay');
    if (sm && !sm.classList.contains('hidden')) {
      releaseIntroPauseSafe();
      return;
    }
    const p1 = G.players[1], p2 = G.players[2];
    if (!p1 || !p2) {
      releaseIntroPauseSafe();
      return;
    }
    if (typeof closeResourceSmartMenu === 'function') {
      try { closeResourceSmartMenu(); } catch (e) {}
    }

    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let modeTag = 'SKIRMISH MATCH';
    let p1Role = 'Commander P1';
    let p2Role = p2.isAI ? 'Hostile AI' : 'Commander P2';

    if (G.isGuidedMatch) {
      modeTag = 'GUIDED PLAYTHROUGH &bull; LIVE COACH';
      p1Role = 'Pilot Trainee (P1)';
      p2Role = 'Training Rival (AI)';
    } else if (G.aiVsAI) {
      modeTag = 'AI VS AI &bull; SPECTATOR BROADCAST';
      p1Role = 'AI Commander P1';
      p2Role = 'AI Commander P2';
    } else if (G.gauntlet) {
      modeTag = `ELITE GAUNTLET &bull; STAGE ${(G.gauntlet.stageIdx || 0) + 1}/4`;
      p1Role = 'Challenger (P1)';
      p2Role = 'Gauntlet Gatekeeper';
    } else if (G.rankedLadder) {
      modeTag = 'RANKED LADDER &bull; ELO MATCH';
      p1Role = 'Commander P1';
      p2Role = G.rankedLadder.oppElo ? `Ranked Rival &bull; ${G.rankedLadder.oppElo} ELO` : 'Ranked Rival';
    } else if (G.ladder && (G.ladder.kind === 'campaign' || G.ladder.mode === 'campaign')) {
      const sc = G.ladder.scenario;
      const mName = (sc && (sc.title || sc.name || (sc.mutator && sc.mutator.label))) || 'OPERATION';
      modeTag = `CAMPAIGN &bull; ${esc(String(mName).replace(/_/g, ' ').toUpperCase())}`;
      p1Role = 'Commander P1';
      p2Role = 'Campaign Boss';
    } else if (G.ladder && (G.ladder.kind === 'tournament' || G.ladder.mode === 'tournament')) {
      modeTag = 'TOURNAMENT BRACKET';
      p1Role = 'Competitor (P1)';
      p2Role = 'Bracket Opponent';
    } else if (!p2.isAI) {
      modeTag = '2P LOCAL ARENA &bull; PASS &amp; PLAY';
      p1Role = 'Commander P1';
      p2Role = 'Commander P2';
    } else {
      modeTag = `PRACTICE &bull; ${esc(String(G.aiLevel || 'STANDARD').replace(/_/g, ' ').toUpperCase())}`;
      p1Role = 'Commander P1';
      p2Role = 'Hostile AI';
    }

    if (typeof SFX !== 'undefined' && SFX.play) SFX.play('match_intro');
    const hintText = G.aiVsAI
      ? 'Broadcast starting shortly &bull; Click or press Space to skip'
      : 'Click anywhere or press Space / Enter / Esc to begin';
    ov.innerHTML = `
      <div class="aaa-cine-vs">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:7px;">
          <span class="aaa-duel-badge"><span class="aaa-duel-dot"></span>${modeTag}</span>
          <span style="font-family:ui-monospace,monospace;font-size:9.5px;font-weight:800;color:#94a3b8;letter-spacing:0.12em;">ROUND 1 &bull; ENGAGE</span>
        </div>
        <div class="aaa-cine-vs-grid">
          <div class="aaa-cine-crest p1">
            <div style="font-size:9px;font-weight:900;letter-spacing:0.14em;color:#fbbf24;text-transform:uppercase;">${p1Role}</div>
            <div style="font-size:17px;font-weight:900;color:#fffbeb;margin-top:3px;line-height:1.15;">${esc(p1.name)}</div>
            <div style="font-family:ui-monospace,monospace;font-size:10px;color:#fcd34d;margin-top:4px;">${p1.hp} HP &bull; AMBER</div>
          </div>
          <div class="aaa-cine-vs-emblem">VS</div>
          <div class="aaa-cine-crest p2">
            <div style="font-size:9px;font-weight:900;letter-spacing:0.14em;color:#c084fc;text-transform:uppercase;">${p2Role}</div>
            <div style="font-size:17px;font-weight:900;color:#faf5ff;margin-top:3px;line-height:1.15;">${esc(p2.name)}</div>
            <div style="font-family:ui-monospace,monospace;font-size:10px;color:#d8b4fe;margin-top:4px;">${p2.hp} HP &bull; VIOLET</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:14px;">
          <button type="button" class="aaa-duel-cta" style="max-width:240px;min-height:38px;padding:8px 18px;font-size:12px;">${G.aiVsAI ? 'Watch Broadcast &rsaquo;' : 'Enter Arena &rsaquo;'}</button>
          <span style="font-family:ui-monospace,monospace;font-size:9px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#64748b;">${hintText}</span>
        </div>
      </div>
    `;
    ov.classList.remove('hidden');
    ov.classList.add('td-vs-modal');
    ov.style.background = 'rgba(2, 6, 23, 0.72)';
    ov.style.backdropFilter = 'blur(4px)';
    clearTimeout(window.__tdCineTimer);
    let introDone = false;
    const dismissIntro = () => {
      if (introDone) return;
      introDone = true;
      clearAaaCinematic();
      releaseIntroPauseSafe();
    };
    bindCinematicSkip(ov, dismissIntro);
    if (G.aiVsAI) {
      window.__tdCineTimer = setTimeout(dismissIntro, tdPrefersReducedMotion() ? 650 : 1500);
    }
  }
  window.tdShowMatchIntro = showMatchIntroSplash;

  function showRoundSting(roundNum, initPid, initPlayer) {
    const ov = document.getElementById('aaaCinematicOverlay');
    if (!ov || typeof G === 'undefined' || !G || G.isTutorial || G.rankedSpectate || G.winner) return;
    if (typeof EngineBridge !== 'undefined' && EngineBridge.headless) return;
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const pCls = initPid === 1 ? 'p1' : 'p2';
    const pCol = initPid === 1 ? '#fcd34d' : '#d8b4fe';
    const spawnNote = roundNum >= 3 ? ' &bull; CENTER SPAWN ACTIVE' : '';
    if (typeof SFX !== 'undefined' && SFX.play) SFX.play('round_sting');
    ov.innerHTML = `
      <div class="aaa-cine-round ${pCls}">
        <div style="font-family:ui-monospace,monospace;font-size:10px;font-weight:900;letter-spacing:0.18em;color:#67e8f9;text-transform:uppercase;">Tactical Phase${spawnNote}</div>
        <div style="font-size:24px;font-weight:900;letter-spacing:0.10em;color:#ffffff;line-height:1.1;margin-top:2px;">ROUND ${roundNum}</div>
        <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${pCol};margin-top:4px;">Initiative: ${esc(initPlayer ? initPlayer.name : ('Player ' + initPid))}</div>
      </div>
    `;
    ov.classList.remove('hidden');
    ov.classList.remove('interactive', 'td-vs-modal');
    ov.style.background = '';
    ov.style.backdropFilter = '';
    ov.style.pointerEvents = '';
    clearTimeout(window.__tdCineTimer);
    window.__tdCineTimer = setTimeout(clearAaaCinematic, tdPrefersReducedMotion() ? 420 : 1050);
  }
  window.tdShowRoundSting = showRoundSting;

  function showFinisherCinematic(winner, onDone) {
    const ov = document.getElementById('aaaCinematicOverlay');
    if (!ov || !winner) { if (onDone) onDone(); return; }
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const isRed = /8 Red/i.test(winner.reason || '');
    const isDraw = winner.pid === 0;
    const victorName = (!isDraw && G && G.players && G.players[winner.pid]) ? G.players[winner.pid].name : 'DRAW';
    const headline = isDraw ? 'MUTUAL ANNIHILATION' : (isRed ? 'PSYCHIC ASCENSION' : 'HERO ANNIHILATED');
    const subBadge = isDraw ? 'Match Draw' : (isRed ? '8 / 8 Red Telepastones' : 'Critical Hero KO');
    const pips = isRed ? `<div class="aaa-stone-pips">${Array.from({ length: 8 }, (_, i) => `<span class="aaa-stone-pip" style="animation-delay:${i * 55}ms"></span>`).join('')}</div>` : '';
    const preDelayMs = tdPrefersReducedMotion() ? 650 : 2100;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearAaaCinematic();
      if (onDone) onDone();
    };
    const launchBanner = () => {
      if (finished) return;
      if (typeof SFX !== 'undefined' && SFX.play) SFX.play(isRed ? 'finisher_ascend' : 'finisher_ko');
      ov.innerHTML = `
        <div class="aaa-cine-finisher ${isRed ? 'ascend' : ''}">
          <div class="aaa-duel-badge" style="margin-bottom:8px;"><span class="aaa-duel-dot"></span>${subBadge}</div>
          <div style="font-size:28px;font-weight:900;letter-spacing:0.10em;color:#ffffff;text-shadow:0 0 24px rgba(244,63,94,0.75);line-height:1.1;">${headline}</div>
          <div style="font-size:14px;font-weight:800;color:${winner.pid === 1 ? '#fde68a' : (winner.pid === 2 ? '#e9d5ff' : '#cbd5e1')};margin-top:6px;letter-spacing:0.06em;text-transform:uppercase;">${isDraw ? esc(winner.reason) : `${esc(victorName)} Claims Victory`}</div>
          ${pips}
        </div>
      `;
      ov.classList.remove('hidden');
      bindCinematicSkip(ov, finish);
      clearTimeout(window.__tdCineTimer);
      window.__tdCineTimer = setTimeout(finish, tdPrefersReducedMotion() ? 550 : 1550);
    };
    // Let the player digest the final blow and finished board before covering it
    clearTimeout(window.__tdCineTimer);
    window.__tdCineTimer = setTimeout(launchBanner, preDelayMs);
  }
  window.tdShowFinisherCinematic = showFinisherCinematic;

  if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterInitGame)) {
    TDHooks.afterInitGame.push(() => {
      setTimeout(() => {
        if (typeof window.tdShowMatchIntro === 'function') window.tdShowMatchIntro();
      }, 60);
    });
  }

  // --- Last Action Strip sync ---
  function syncLastActionStrip() {
    const strip = document.getElementById('lastActionStrip');
    const txt = document.getElementById('lastActionText');
    const dot = document.getElementById('lastActionDot');
    if (!strip || !txt || typeof G === 'undefined' || !G) return;
    const latest = (G.lastActionNote && G.lastActionNote.trim())
      ? G.lastActionNote
      : (Array.isArray(G.log) && G.log.length ? G.log[0].msg : 'Arena initialized — awaiting opening move.');
    txt.textContent = latest;
    if (dot) {
      dot.style.background = G.activePlayer === 1 ? '#f59e0b' : '#a855f7';
    }
  }

  // --- Animated Title Screen Backdrop Canvas (zero idle RAF when hidden) ---
  function startTitleBackdrop() {
    const canvas = document.getElementById('titleBackdropCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const nodes = Array.from({ length: 18 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00045,
      vy: (Math.random() - 0.5) * 0.00045,
      r: 1.8 + (i % 3),
      col: i % 3 === 0 ? 'rgba(244,63,94,0.65)' : (i % 2 === 0 ? 'rgba(251,191,36,0.55)' : 'rgba(192,132,252,0.55)')
    }));

    const isTitleVisible = () => {
      if (document.hidden) return false;
      const view = document.getElementById('startTitleView');
      const ov = document.getElementById('startMenuOverlay');
      return !!(view && !view.classList.contains('hidden') && (!ov || !ov.classList.contains('hidden')));
    };

    const draw = (staticOnly = false) => {
      if (!isTitleVisible()) {
        window.__tdTitleRaf = 0;
        return;
      }
      const w = canvas.clientWidth || 520;
      const h = canvas.clientHeight || 300;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      // Subtle parallax psychic grid lines
      ctx.strokeStyle = 'rgba(34,211,238,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 46) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 46) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }
      // Drifting nodes & ley connections
      if (!staticOnly) {
        nodes.forEach(n => {
          n.x += n.vx; n.y += n.vy;
          if (n.x < 0 || n.x > 1) n.vx *= -1;
          if (n.y < 0 || n.y > 1) n.vy *= -1;
        });
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = (nodes[i].x - nodes[j].x) * w;
          const dy = (nodes[i].y - nodes[j].y) * h;
          const d = Math.hypot(dx, dy);
          if (d < 120) {
            ctx.strokeStyle = `rgba(34,211,238,${(1 - d / 120) * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x * w, nodes[i].y * h);
            ctx.lineTo(nodes[j].x * w, nodes[j].y * h);
            ctx.stroke();
          }
        }
      }
      nodes.forEach(n => {
        ctx.fillStyle = n.col;
        ctx.beginPath();
        ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2);
        ctx.fill();
      });
      if (!staticOnly && !tdPrefersReducedMotion()) {
        window.__tdTitleRaf = requestAnimationFrame(() => draw(false));
      } else {
        window.__tdTitleRaf = 0;
      }
    };

    const syncTitleLoop = () => {
      if (isTitleVisible()) {
        if (tdPrefersReducedMotion()) {
          draw(true);
        } else if (!window.__tdTitleRaf) {
          window.__tdTitleRaf = requestAnimationFrame(() => draw(false));
        }
      } else if (window.__tdTitleRaf) {
        cancelAnimationFrame(window.__tdTitleRaf);
        window.__tdTitleRaf = 0;
      }
    };
    window.tdSyncTitleBackdrop = syncTitleLoop;

    if (!window.__tdTitleVisBound) {
      window.__tdTitleVisBound = true;
      document.addEventListener('visibilitychange', syncTitleLoop);
      if (typeof MutationObserver !== 'undefined') {
        const obs = new MutationObserver(syncTitleLoop);
        ['startTitleView', 'startMenuOverlay'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) obs.observe(el, { attributes: true, attributeFilter: ['class'] });
        });
      }
    }
    syncTitleLoop();
  }

  // --- Wire Hooks Once DOM & Core Scripts Are Ready ---
  function installUpgrades() {
    // 1. Click #lastActionStrip to open full Arena Log
    const strip = document.getElementById('lastActionStrip');
    if (strip && !strip.__tdWired) {
      strip.__tdWired = true;
      strip.setAttribute('role', 'button');
      strip.setAttribute('tabindex', '0');
      strip.setAttribute('aria-label', 'Last action summary — press to open full Arena Log');
      strip.addEventListener('click', () => {
        if (typeof showArenaLogModal === 'function') showArenaLogModal();
      });
      strip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (typeof showArenaLogModal === 'function') showArenaLogModal();
        }
      });
    }

    // 2. Patch SFX.play with subtle pitch micro-variation & richer signature cues
    if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onSfxPlay)) {
      TDHooks.onSfxPlay.push(function(type) {
        if (type === 'duel_reveal' || type === 'duel_lock' || type === 'telepacatch_trigger' || type === 'match_intro' || type === 'round_sting' || type === 'finisher_ko' || type === 'finisher_ascend' || type === 'levelup' || type === 'promote' || type === 'shatter' || type === 'siphon') {
          this.runWhenReady(() => {
            const now = this.ctx.currentTime + 0.002;
            const out = this.getSfxOut();
            if (type === 'duel_reveal') {
              // Dark Industrial Psychic Clash: sub-bass gravity drop + Phrygian tritone brass growl + metallic ring
              const sub = this.ctx.createOscillator();
              const subG = this.ctx.createGain();
              sub.type = 'sine';
              sub.frequency.setValueAtTime(98, now);
              sub.frequency.exponentialRampToValueAtTime(34, now + 0.46);
              subG.gain.setValueAtTime(0.28, now);
              subG.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
              sub.connect(subG); subG.connect(out);
              this.cleanupOnEnd(sub, [sub, subG]);
              sub.start(now); sub.stop(now + 0.54);

              [73.42, 103.83, 146.83].forEach((f, idx) => {
                const o = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(f * 1.03, now + idx * 0.025);
                o.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.56);
                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(680, now);
                lp.frequency.exponentialRampToValueAtTime(220, now + 0.55);
                lp.Q.setValueAtTime(3.2, now);
                g.gain.setValueAtTime(0.065, now + idx * 0.025);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
                o.connect(lp); lp.connect(g); g.connect(out);
                this.cleanupOnEnd(o, [o, lp, g]);
                o.start(now + idx * 0.025); o.stop(now + 0.60);
              });

              [311.13, 466.16].forEach((f, i) => {
                const m = this.ctx.createOscillator();
                const bp = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                m.type = 'square';
                m.frequency.setValueAtTime(f, now + 0.03 + i * 0.03);
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(f * 1.4, now + 0.03 + i * 0.03);
                bp.Q.setValueAtTime(6.5, now + 0.03 + i * 0.03);
                g.gain.setValueAtTime(0.048, now + 0.03 + i * 0.03);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
                m.connect(bp); bp.connect(g); g.connect(out);
                this.cleanupOnEnd(m, [m, bp, g]);
                m.start(now + 0.03 + i * 0.03); m.stop(now + 0.38);
              });
            } else if (type === 'duel_lock') {
              // Heavy mechanical latch + sub-thud when locking secret bid
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'triangle';
              o.frequency.setValueAtTime(140, now);
              o.frequency.exponentialRampToValueAtTime(48, now + 0.14);
              g.gain.setValueAtTime(0.18, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
              o.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, g]);
              o.start(now); o.stop(now + 0.18);

              const cl = this.ctx.createOscillator();
              const cg = this.ctx.createGain();
              cl.type = 'square';
              cl.frequency.setValueAtTime(520, now + 0.015);
              cl.frequency.exponentialRampToValueAtTime(290, now + 0.09);
              cg.gain.setValueAtTime(0.045, now + 0.015);
              cg.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
              cl.connect(cg); cg.connect(out);
              this.cleanupOnEnd(cl, [cl, cg]);
              cl.start(now + 0.015); cl.stop(now + 0.11);
            } else if (type === 'telepacatch_trigger') {
              // High-tension kinetic magnet-snare + industrial ring
              const o = this.ctx.createOscillator();
              const lp = this.ctx.createBiquadFilter();
              const g = this.ctx.createGain();
              o.type = 'sawtooth';
              o.frequency.setValueAtTime(110, now);
              o.frequency.exponentialRampToValueAtTime(246.94, now + 0.18);
              lp.type = 'bandpass';
              lp.frequency.setValueAtTime(540, now);
              lp.Q.setValueAtTime(4.0, now);
              g.gain.setValueAtTime(0.11, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
              o.connect(lp); lp.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, lp, g]);
              o.start(now); o.stop(now + 0.30);
            } else if (type === 'match_intro') {
              // Dark Industrial Match-Start Horn + Sub Stomp
              const sub = this.ctx.createOscillator();
              const sg = this.ctx.createGain();
              sub.type = 'sine';
              sub.frequency.setValueAtTime(82, now);
              sub.frequency.exponentialRampToValueAtTime(32, now + 0.52);
              sg.gain.setValueAtTime(0.26, now);
              sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
              sub.connect(sg); sg.connect(out);
              this.cleanupOnEnd(sub, [sub, sg]);
              sub.start(now); sub.stop(now + 0.60);
              [55.0, 82.41, 110.0].forEach((f, idx) => {
                const o = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(f, now + idx * 0.02);
                lp.type = 'lowpass'; lp.frequency.setValueAtTime(520, now); lp.frequency.exponentialRampToValueAtTime(180, now + 0.68);
                g.gain.setValueAtTime(0.055, now + idx * 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
                o.connect(lp); lp.connect(g); g.connect(out);
                this.cleanupOnEnd(o, [o, lp, g]);
                o.start(now + idx * 0.02); o.stop(now + 0.74);
              });
            } else if (type === 'round_sting') {
              // Crisp Pneumatic / Metallic Round Pulse
              const o = this.ctx.createOscillator();
              const lp = this.ctx.createBiquadFilter();
              const g = this.ctx.createGain();
              o.type = 'triangle';
              o.frequency.setValueAtTime(164.81, now);
              o.frequency.exponentialRampToValueAtTime(82.41, now + 0.24);
              lp.type = 'lowpass';
              lp.frequency.setValueAtTime(600, now);
              g.gain.setValueAtTime(0.14, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
              o.connect(lp); lp.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, lp, g]);
              o.start(now); o.stop(now + 0.28);
            } else if (type === 'finisher_ko' || type === 'finisher_ascend') {
              // Catastrophic KO Boom or Gothic Ascension Power Chord
              const sub = this.ctx.createOscillator();
              const sg = this.ctx.createGain();
              sub.type = 'sine';
              sub.frequency.setValueAtTime(type === 'finisher_ko' ? 110 : 73.42, now);
              sub.frequency.exponentialRampToValueAtTime(28, now + 0.75);
              sg.gain.setValueAtTime(0.32, now);
              sg.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
              sub.connect(sg); sg.connect(out);
              this.cleanupOnEnd(sub, [sub, sg]);
              sub.start(now); sub.stop(now + 0.85);
              const chord = type === 'finisher_ascend' ? [110, 164.81, 220, 261.63] : [65.41, 98.0, 123.47];
              chord.forEach((f, idx) => {
                const o = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(f, now + idx * 0.04);
                lp.type = 'lowpass'; lp.frequency.setValueAtTime(840, now); lp.frequency.exponentialRampToValueAtTime(240, now + 0.85);
                g.gain.setValueAtTime(0.06, now + idx * 0.04);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.90);
                o.connect(lp); lp.connect(g); g.connect(out);
                this.cleanupOnEnd(o, [o, lp, g]);
                o.start(now + idx * 0.04); o.stop(now + 0.92);
              });
            } else if (type === 'levelup' || type === 'promote') {
              [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                const o = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                o.type = 'sine';
                o.frequency.setValueAtTime(f, now + i * 0.06);
                g.gain.setValueAtTime(0.09, now + i * 0.06);
                g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.32);
                o.connect(g); g.connect(out);
                this.cleanupOnEnd(o, [o, g]);
                o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.34);
              });
            } else if (type === 'shatter') {
              // Deep resonant sub-boom + crystalline glass shatter
              const sub = this.ctx.createOscillator();
              const subG = this.ctx.createGain();
              sub.type = 'sine';
              sub.frequency.setValueAtTime(112, now);
              sub.frequency.exponentialRampToValueAtTime(34, now + 0.38);
              subG.gain.setValueAtTime(0.22, now);
              subG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
              sub.connect(subG); subG.connect(out);
              this.cleanupOnEnd(sub, [sub, subG]);
              sub.start(now); sub.stop(now + 0.44);
              this.playNoise(now, 0.28, 3400, 2.2, 0.13, out);
              this.playNoise(now + 0.04, 0.34, 480, 0.9, 0.16, out);
            } else if (type === 'siphon') {
              const o = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              o.type = 'sine';
              o.frequency.setValueAtTime(340, now);
              o.frequency.exponentialRampToValueAtTime(1180, now + 0.26);
              g.gain.setValueAtTime(0.08, now);
              g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
              o.connect(g); g.connect(out);
              this.cleanupOnEnd(o, [o, g]);
              o.start(now); o.stop(now + 0.32);
            }
          });
          return true;
        }
        // Subtle pitch/harmonic micro-variation for repeated cues & stone crystalline overtone
        if (type === 'dice' || type === 'roll' || type === 'stone') {
          this.runWhenReady(() => {
            if (this.shouldDebounce(type, 45)) return;
            const now = this.ctx.currentTime + 0.002;
            const out = this.getSfxOut();
            const jitter = 0.94 + Math.random() * 0.12;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type === 'stone' ? 'triangle' : 'sine';
            const f1 = (type === 'stone' ? 420 : 520) * jitter;
            const f2 = (type === 'stone' ? 760 : 740) * jitter;
            o.frequency.setValueAtTime(f1, now);
            o.frequency.exponentialRampToValueAtTime(f2, now + (type === 'stone' ? 0.11 : 0.055));
            g.gain.setValueAtTime(type === 'stone' ? 0.1 : 0.065, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + (type === 'stone' ? 0.15 : 0.068));
            const flt = this.ctx.createBiquadFilter();
            flt.type = 'bandpass';
            flt.frequency.setValueAtTime((type === 'stone' ? 1450 : 1200) * (0.9 + Math.random() * 0.22), now);
            flt.Q.setValueAtTime(type === 'stone' ? 1.8 : 1.1, now);
            o.connect(flt); flt.connect(g); g.connect(out);
            this.cleanupOnEnd(o, [o, flt, g]);
            o.start(now); o.stop(now + (type === 'stone' ? 0.16 : 0.075));
            if (type === 'stone') {
              // Crystalline harmonic overtone
              const o2 = this.ctx.createOscillator();
              const g2 = this.ctx.createGain();
              o2.type = 'sine';
              o2.frequency.setValueAtTime(f2 * 1.5, now);
              g2.gain.setValueAtTime(0.045, now);
              g2.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
              o2.connect(g2); g2.connect(out);
              this.cleanupOnEnd(o2, [o2, g2]);
              o2.start(now); o2.stop(now + 0.13);
            }
          });
          return true;
        }
        return false;
      });
    }

    // 3. Smooth gain-ramped BGM crossfade on mode switch (recursion-safe)
    if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onBgmSetMode)) {
      TDHooks.onBgmSetMode.push(function(mode) {
        if (this._inFadeCore) return false;
        const normMode = (mode === 'menu') ? 'menu_lydian' : mode;
        const nextCtx = (normMode === 'battle' || normMode === 'victory_ko' || normMode === 'victory_ascension' || normMode === 'defeat' || normMode === 'draw')
          ? normMode
          : 'menu';
        const sameMenuLocked = (nextCtx === 'menu' && this.context === 'menu' && !!this.manualTrackId);
        if ((this.mode === normMode || sameMenuLocked || (normMode === 'battle' && this.context === 'battle')) && !window.__tdBgmFadeTimer) return true;
        clearTimeout(window.__tdBgmFadeTimer);
        window.__tdBgmFadeTimer = null;
        const g = this.masterGain;
        if (g && typeof SFX !== 'undefined' && SFX.ctx && this.playing && typeof this._setModeCore === 'function') {
          const t = SFX.ctx.currentTime;
          try {
            g.gain.cancelScheduledValues(t);
            g.gain.setTargetAtTime(0.0008, t, 0.07);
          } catch (e) {}
          window.__tdBgmFadeTimer = setTimeout(() => {
            window.__tdBgmFadeTimer = null;
            if (!this.playing) return;
            this._inFadeCore = true;
            try { this._setModeCore(mode); } finally { this._inFadeCore = false; }
            if (this.masterGain && SFX.ctx) {
              const t2 = SFX.ctx.currentTime;
              try {
                this.masterGain.gain.cancelScheduledValues(t2);
                this.masterGain.gain.setValueAtTime(0.0008, t2);
                this.masterGain.gain.setTargetAtTime(this.volume, t2, 0.16);
              } catch (e) {}
            }
            if (typeof window.tdSyncStartTrackUI === 'function') window.tdSyncStartTrackUI();
          }, 190);
          return true;
        }
        return false;
      });
    }

    // 3b. Wire Start Menu Options Soundtrack Selector (#startOptTrackSelect / #startOptNowPlaying)
    if (typeof BGM !== 'undefined' && Array.isArray(BGM.TRACKS)) {
      const populateStartTrackSelect = () => {
        const sel = document.getElementById('startOptTrackSelect');
        if (!sel) return;
        if (!sel.dataset.tdPopulated) {
          sel.dataset.tdPopulated = '1';
          const escOpt = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          sel.innerHTML = `<option value="">Auto — Screen-Matched Hubs + Adaptive Battle Score</option>` +
            BGM.TRACKS.map((t, i) => `<option value="${escOpt(t.id)}">${i + 1}. ${escOpt(t.title)} — ${escOpt(t.modeName)} (${t.bpm} BPM • ${escOpt(t.contextLabel)})</option>`).join('');
          sel.addEventListener('change', () => {
            if (typeof BGM.setManualTrack === 'function') BGM.setManualTrack(sel.value || null);
            if (BGM.enabled && !BGM.playing && typeof BGM.start === 'function') BGM.start();
            const inGameSel = document.getElementById('optTrackSelect');
            if (inGameSel) inGameSel.value = sel.value || '';
            syncStartTrackUI();
          });
        }
        sel.value = BGM.manualTrackId || '';
      };

      const syncStartTrackUI = () => {
        populateStartTrackSelect();
        const nowEl = document.getElementById('startOptNowPlaying');
        if (!nowEl || typeof BGM.getCurrentTrack !== 'function') return;
        const cur = BGM.getCurrentTrack();
        if (!cur) return;
        if (BGM.context === 'victory_ko') {
          nowEl.textContent = 'Victory Signal • Radiant Synth Finale';
        } else if (BGM.context === 'victory_ascension') {
          nowEl.textContent = 'Red Orbit Ascension • Luminous Shimmer';
        } else if (BGM.context === 'defeat' || BGM.context === 'draw') {
          nowEl.textContent = BGM.context === 'draw' ? 'Equilibrium Signal • Neutral Debrief' : 'Starlight Debrief • Reflective Reprise';
        } else if (BGM.context === 'battle') {
          const pct = Math.round((BGM.tension || 0) * 100);
          const soloTag = BGM.rectSoloUnlocked ? ' • Capital Engaged' : '';
          const stakesTag = BGM.highStakes ? ' • High Stakes' : '';
          const lockTag = BGM.manualTrackId ? 'Locked' : 'Adaptive';
          nowEl.textContent = `${lockTag} (${pct}%${stakesTag}${soloTag}) • ${cur.title}`;
        } else {
          nowEl.textContent = `${cur.roman}. ${cur.title} • ${cur.modeName}`;
        }
      };
      window.tdSyncStartTrackUI = syncStartTrackUI;

      if (!BGM.__tdStartTrackWrapped && typeof BGM.syncNowPlayingUI === 'function') {
        BGM.__tdStartTrackWrapped = true;
        const _origSyncNow = BGM.syncNowPlayingUI.bind(BGM);
        BGM.syncNowPlayingUI = function() {
          _origSyncNow();
          syncStartTrackUI();
        };
      }
      const startOptsView = document.getElementById('startOptionsView');
      if (startOptsView && typeof MutationObserver !== 'undefined' && !startOptsView.__tdTrackObs) {
        startOptsView.__tdTrackObs = true;
        new MutationObserver(() => {
          if (!startOptsView.classList.contains('hidden')) syncStartTrackUI();
        }).observe(startOptsView, { attributes: true, attributeFilter: ['class'] });
      }
      syncStartTrackUI();
    }

    // 4. Explicit reduced-motion-safe animation helper (no Element.prototype mutation)
    window.tdSafeAnimate = function(el, keyframes, options) {
      const noop = { finished: Promise.resolve(), cancel() {}, play() {}, pause() {}, onfinish: null };
      if (!el || typeof el.animate !== 'function') return noop;
      if (tdPrefersReducedMotion()) {
        const opts = (typeof options === 'number') ? { duration: 0 } : Object.assign({}, options || {}, { duration: 0 });
        try { return el.animate(keyframes, opts); } catch (_) { return noop; }
      }
      try { return el.animate(keyframes, options); } catch (_) { return noop; }
    };
    if (typeof TDHooks !== 'undefined') {
      TDHooks.onCombatAttack.push((ownerId, pl, tr, tc, opts = {}) => {
        if (pl && pl.id !== undefined) animateTokenLunge(pl.id, pl.row, pl.col, tr, tc);
        if (opts && opts.obliterationBeam) {
          triggerHitstop(80, true);
          addBoardDecal(tr, tc, 'scorch');
        }
      });
      TDHooks.onCombatHit.push((tr, tc, ownerId, isKill = false) => {
        if (typeof window.tdShakeForDamage === 'function') window.tdShakeForDamage(isKill ? 6 : 2);
        addBoardDecal(tr, tc, isKill ? 'crack' : 'scorch');
        if (isKill) triggerHitstop(70, true);
      });
    }

    // 5. Enhance renderBoard() with coords, SVG art, A11y labels, hover combat preview & ley lines
    if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterRenderBoard)) {
      TDHooks.afterRenderBoard.push((board) => {
        if (typeof window.tdHideHudDeltaPill === 'function') {
          if (typeof G === 'undefined' || !G || !G.actionMode || G.winner) window.tdHideHudDeltaPill();
        }
        if (typeof window.applyEnemyThreatOverlay === 'function') {
          window.applyEnemyThreatOverlay(board);
        }
        if (board && !board.__tdDeltaLeaveBound) {
          board.__tdDeltaLeaveBound = true;
          board.addEventListener('pointerleave', () => {
            if (typeof window.tdHideHudDeltaPill === 'function') window.tdHideHudDeltaPill();
          });
        }
        if (board && board.children) {
          const cols = ['A', 'B', 'C', 'D'];
          Array.from(board.children).forEach((cell, idx) => {
            const r = Number(cell.dataset.r);
            const c = Number(cell.dataset.c);
            if (!Number.isNaN(r) && !Number.isNaN(c)) {
              cell.dataset.coord = `${cols[c] || c}${6 - r}`;
              cell.setAttribute('tabindex', '0');
              const pl = typeof platformAt === 'function' ? platformAt(r, c) : null;
              const h = typeof heroAt === 'function' ? heroAt(r, c) : null;
              let label = `Tile ${cell.dataset.coord}`;
              if (pl) label += `, ${pl.name} P${pl.owner} ${pl.hp}/${pl.maxHp} HP`;
              if (h) label += `, Player ${h.id} Hero ${h.hp} HP`;
              cell.setAttribute('aria-label', label);
              // Hover / focus live combat preview pill + inline HUD delta pill
              if (!cell.__tdPreviewBound) {
                cell.__tdPreviewBound = true;
                const triggerDelta = () => {
                  if (cell.classList.contains('valid-target') || cell.classList.contains('attack-target')) {
                    if (typeof window.tdShowHudDeltaPill === 'function') window.tdShowHudDeltaPill(r, c);
                  } else if (typeof window.tdHideHudDeltaPill === 'function') {
                    window.tdHideHudDeltaPill();
                  }
                };
                const clearAllPreviews = () => {
                  hideCombatPreviewPill();
                  if (typeof window.tdHideHudDeltaPill === 'function') window.tdHideHudDeltaPill();
                };
                cell.addEventListener('pointerenter', () => {
                  if (cell.classList.contains('attack-target')) showCombatPreviewPill(cell, r, c);
                  else hideCombatPreviewPill();
                  triggerDelta();
                });
                cell.addEventListener('pointerdown', (ev) => {
                  if (ev.pointerType === 'touch') triggerDelta();
                });
                cell.addEventListener('pointerleave', clearAllPreviews);
                cell.addEventListener('focus', () => {
                  if (cell.classList.contains('attack-target')) showCombatPreviewPill(cell, r, c);
                  triggerDelta();
                });
                cell.addEventListener('blur', clearAllPreviews);
                cell.addEventListener('keydown', (ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    cell.click();
                  } else if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.key)) {
                    ev.preventDefault();
                    const dr = ev.key === 'ArrowUp' ? -1 : (ev.key === 'ArrowDown' ? 1 : 0);
                    const dc = ev.key === 'ArrowLeft' ? -1 : (ev.key === 'ArrowRight' ? 1 : 0);
                    const nr = Math.max(0, Math.min(5, r + dr));
                    const nc = Math.max(0, Math.min(3, c + dc));
                    const target = board.children[nr * 4 + nc];
                    if (target) target.focus();
                  }
                });
              }
            }
          });
        }
        // Upgrade platform token inner art with crisp custom SVG silhouettes
        document.querySelectorAll('.platform-token[data-id]').forEach(tok => {
          const pid = Number(tok.getAttribute('data-id'));
          const pl = (typeof G !== 'undefined' && G && G.platforms) ? G.platforms.find(x => x.id === pid) : null;
          if (!pl || tok.dataset.tdSvgDone === `${pl.bpId}-${pl.hp}-${pl.maxHp}-${pl.usedThisRound || 0}`) return;
          tok.dataset.tdSvgDone = `${pl.bpId}-${pl.hp}-${pl.maxHp}-${pl.usedThisRound || 0}`;
          const artCls = pl.shape === 'rect' ? 'td-unit-art rect-art' : 'td-unit-art';
          const isCustom = !!(pl.bpId && (pl.bpId.startsWith('custom_') || pl.bpId.startsWith('vault_')));
          const artDiv = document.createElement('div');
          artDiv.className = artCls;
          artDiv.innerHTML = getBlueprintSVG(pl, pl.owner);
          // Insert crisp SVG emblem near the top of token and clean emoji stat row
          if (!tok.querySelector('.td-unit-art')) {
            const firstChild = tok.firstElementChild;
            if (firstChild && firstChild.nextSibling) {
              tok.insertBefore(artDiv, firstChild.nextSibling);
            } else {
              tok.prepend(artDiv);
            }
          }
          // Add colorblind-safe faction crest pip (Amber Shield vs Violet Crown/Prism)
          if (!tok.querySelector('.td-faction-crest')) {
            const crest = document.createElement('span');
            crest.className = 'td-faction-crest';
            crest.setAttribute('aria-hidden', 'true');
            crest.style.cssText = 'position:absolute;top:2px;left:2px;width:11px;height:11px;opacity:0.9;pointer-events:none;z-index:2;';
            crest.innerHTML = window.TDArt.getFactionCrest(pl.owner);
            tok.appendChild(crest);
          }
          if (isCustom && !tok.querySelector('.td-custom-badge')) {
            const b = document.createElement('span');
            b.className = 'td-custom-badge';
            b.textContent = 'FORGED';
            tok.appendChild(b);
          }
        });
        // Also upgrade 1x2 unified Rectangle tokens with SVG art, faction crests, stat SVGs, and FORGED badge
        document.querySelectorAll('.rect-unified[data-id]').forEach(tok => {
          const rawId = tok.getAttribute('data-id') || '';
          const pid = Number(rawId.replace(/^rect-/, ''));
          const pl = (typeof G !== 'undefined' && G && G.platforms) ? G.platforms.find(x => x.id === pid) : null;
          if (!pl) return;
          tok.setAttribute('aria-label', `${pl.name} Rectangle P${pl.owner} ${pl.hp}/${pl.maxHp} HP, ATK ${pl.atk}, DEF ${pl.def}`);
          if (!tok.__tdPreviewBound) {
            tok.__tdPreviewBound = true;
            tok.addEventListener('pointerenter', () => {
              const boardEl = document.getElementById('gridBoard');
              const cEl = boardEl && boardEl.children[pl.row * 4 + pl.col];
              if (cEl && cEl.classList.contains('attack-target')) showCombatPreviewPill(tok, pl.row, pl.col);
              if (cEl && (cEl.classList.contains('attack-target') || cEl.classList.contains('valid-target')) && typeof window.tdShowHudDeltaPill === 'function') {
                window.tdShowHudDeltaPill(pl.row, pl.col);
              }
            });
            tok.addEventListener('pointerleave', () => {
              hideCombatPreviewPill();
              if (typeof window.tdHideHudDeltaPill === 'function') window.tdHideHudDeltaPill();
            });
          }
          if (tok.dataset.tdSvgDone === `${pl.bpId}-${pl.hp}-${pl.maxHp}-${pl.usedThisRound || 0}`) return;
          tok.dataset.tdSvgDone = `${pl.bpId}-${pl.hp}-${pl.maxHp}-${pl.usedThisRound || 0}`;
          const isCustom = !!(pl.bpId && (pl.bpId.startsWith('custom_') || pl.bpId.startsWith('vault_')));
          if (!tok.querySelector('.td-unit-art')) {
            const artDiv = document.createElement('div');
            artDiv.className = 'td-unit-art rect-art';
            artDiv.innerHTML = getBlueprintSVG(pl, pl.owner);
            tok.prepend(artDiv);
          }
          if (!tok.querySelector('.td-faction-crest')) {
            const crest = document.createElement('span');
            crest.className = 'td-faction-crest';
            crest.setAttribute('aria-hidden', 'true');
            crest.style.cssText = 'position:absolute;top:2px;left:2px;width:12px;height:12px;opacity:0.92;pointer-events:none;z-index:3;';
            crest.innerHTML = window.TDArt.getFactionCrest(pl.owner);
            tok.appendChild(crest);
          }
          if (isCustom && !tok.querySelector('.td-custom-badge')) {
            const b = document.createElement('span');
            b.className = 'td-custom-badge';
            b.textContent = 'FORGED';
            tok.appendChild(b);
          }
        });
        updateLeyLines();
        renderDecals();
        syncLastActionStrip();
      });
    }

    // 6. Initialize Match Telemetry (G.stats) & Clean stale overlays/decals on initGame
    if (typeof TDHooks !== 'undefined') {
      TDHooks.beforeInitGame.push(() => {
        const bd = document.getElementById('modalBackdrop');
        if (bd && bd.dataset) delete bd.dataset.reactionLock;
        hideCombatPreviewPill();
        clearAaaCinematic();
        clearDuelRevealOverlay();
        _decals.length = 0;
        const dSvg = document.getElementById('decalSvg');
        if (dSvg) dSvg.innerHTML = '';
        const lSvg = document.getElementById('leyLineSvg');
        if (lSvg) { lSvg.innerHTML = ''; lSvg.style.display = 'none'; }
      });
      TDHooks.afterInitGame.push(() => {
        if (typeof G !== 'undefined' && G) {
          G.stats = {
            dmgToHero: { 1: 0, 2: 0 },
            dmgToPlat: { 1: 0, 2: 0 },
            duelsWon: { 1: 0, 2: 0 },
            duelsLost: { 1: 0, 2: 0 },
            redCaptured: { 1: 0, 2: 0 },
            epSpent: { 1: 0, 2: 0 },
            bpDmg: {},
            hpHistory: [{ round: 1, p1: (G.players && G.players[1] ? G.players[1].hp : 20), p2: (G.players && G.players[2] ? G.players[2].hp : 20) }],
            orbitHistory: [{ round: 1, p1: 0, p2: 0 }]
          };
        }
      });
    }

    // Track EP spent cleanly
    if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onSpendEP)) {
      TDHooks.onSpendEP.push((p, amt) => {
        if (typeof G !== 'undefined' && G && G.stats && p && amt > 0) {
          G.stats.epSpent[p.id] = (G.stats.epSpent[p.id] || 0) + amt;
        }
      });
    }

    // Track round momentum snapshot & upgrade showWinModal with telemetry + sparkline
    if (typeof TDHooks !== 'undefined') {
      TDHooks.beforeShowWin.push(() => {
        const bd = document.getElementById('modalBackdrop');
        if (bd && bd.dataset) delete bd.dataset.reactionLock;
        hideCombatPreviewPill();
      });
      TDHooks.afterShowWin.push(() => {
        try {
          if (typeof G !== 'undefined' && G && G.stats) {
            const modalCard = document.getElementById('modalCard') || document.querySelector('#modalBackdrop > div');
            if (modalCard && !modalCard.querySelector('#tdWinTelemetry')) {
              const s = G.stats;
              const p1 = G.players[1], p2 = G.players[2];
              const mvpEntry = Object.entries(s.bpDmg || {}).sort((a, b) => b[1] - a[1])[0];
              const mvpName = mvpEntry ? mvpEntry[0] : 'Team Effort';
              const maxHp = Math.max(20, p1.hp || 0, p2.hp || 0, ...((s.hpHistory || []).map(h => Math.max(h.p1 || 0, h.p2 || 0))));
              const baseHist = (s.hpHistory && s.hpHistory.length >= 1) ? s.hpHistory.slice() : [{ round: 1, p1: maxHp, p2: maxHp }];
              const lastH = baseHist[baseHist.length - 1];
              if (!lastH || lastH.round < G.round || lastH.p1 !== p1.hp || lastH.p2 !== p2.hp) {
                baseHist.push({ round: Math.max(G.round, (lastH ? lastH.round : 1) + (lastH && lastH.round === G.round ? 0.5 : 0)), p1: p1.hp, p2: p2.hp });
              }
              const hist = baseHist.length >= 2 ? baseHist : [{ round: 1, p1: maxHp, p2: maxHp }, baseHist[0]];
              const maxR = Math.max(2, hist[hist.length - 1].round);
              const pt = (h, key) => `${((h.round - 1) / Math.max(1, maxR - 1)) * 220},${36 - (Math.max(0, Math.min(maxHp, h[key])) / maxHp) * 30}`;
              const p1Line = hist.map(h => pt(h, 'p1')).join(' ');
              const p2Line = hist.map(h => pt(h, 'p2')).join(' ');
              const r1Now = typeof countOrbit === 'function' ? countOrbit(p1, 'red') : (s.redCaptured[1] || 0);
              const r2Now = typeof countOrbit === 'function' ? countOrbit(p2, 'red') : (s.redCaptured[2] || 0);
              const orbBase = (s.orbitHistory && s.orbitHistory.length >= 1) ? s.orbitHistory.slice() : [{ round: 1, p1: 0, p2: 0 }];
              orbBase.push({ round: Math.max(G.round, orbBase[orbBase.length - 1].round + 0.1), p1: r1Now, p2: r2Now });
              const orbHist = orbBase.length >= 2 ? orbBase : [{ round: 1, p1: 0, p2: 0 }, orbBase[0]];
              const maxOrbR = Math.max(2, orbHist[orbHist.length - 1].round);
              const opt = (h, key) => `${((h.round - 1) / Math.max(1, maxOrbR - 1)) * 220},${36 - (Math.max(0, Math.min(8, h[key])) / 8) * 30}`;
              const o1Line = orbHist.map(h => opt(h, 'p1')).join(' ');
              const o2Line = orbHist.map(h => opt(h, 'p2')).join(' ');
              const dL1 = (s.duelsLost && s.duelsLost[1]) || 0;
              const dL2 = (s.duelsLost && s.duelsLost[2]) || 0;
              const tel = document.createElement('div');
              tel.id = 'tdWinTelemetry';
              tel.className = 'space-y-2';
              tel.innerHTML = `
                <div class="td-telemetry-grid">
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">Rounds</div><div class="td-telemetry-val text-slate-200">${G.round}</div></div>
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">Hero DMG</div><div class="td-telemetry-val text-rose-300">${s.dmgToHero[1] || 0} / ${s.dmgToHero[2] || 0}</div></div>
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">Plat DMG</div><div class="td-telemetry-val text-orange-300">${s.dmgToPlat[1] || 0} / ${s.dmgToPlat[2] || 0}</div></div>
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">Duels (W–L)</div><div class="td-telemetry-val text-amber-300">${s.duelsWon[1] || 0}–${dL1} / ${s.duelsWon[2] || 0}–${dL2}</div></div>
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">Red Stones</div><div class="td-telemetry-val text-red-400">${s.redCaptured[1] || 0} / ${s.redCaptured[2] || 0}</div></div>
                  <div class="td-telemetry-cell"><div class="td-telemetry-label">EP Spent</div><div class="td-telemetry-val text-cyan-300">${s.epSpent[1] || 0} / ${s.epSpent[2] || 0}</div></div>
                </div>
                <div class="td-telemetry-cell" style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;">
                  <span class="td-telemetry-label">MVP Blueprint</span>
                  <span class="td-telemetry-val text-emerald-300 truncate" style="font-size:12px;">${mvpName}</span>
                </div>
                <div class="td-spark-row">
                  <div style="background:rgba(5,8,17,0.9);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:7px 9px;">
                    <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:3px;">
                      <span>HP (0&ndash;${maxHp})</span>
                      <span><span style="color:#fbbf24">● P1</span> <span style="color:#c084fc">● P2</span></span>
                    </div>
                    <svg viewBox="0 0 220 40" style="width:100%;height:38px;display:block;" aria-label="HP momentum sparkline">
                      <line x1="0" y1="6" x2="220" y2="6" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3" stroke-width="1" />
                      <line x1="0" y1="36" x2="220" y2="36" stroke="rgba(148,163,184,0.22)" stroke-width="1" />
                      <polyline fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${p1Line}" />
                      <polyline fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${p2Line}" />
                    </svg>
                  </div>
                  <div style="background:rgba(5,8,17,0.9);border:1px solid rgba(148,163,184,0.18);border-radius:10px;padding:7px 9px;">
                    <div style="display:flex;justify-content:space-between;font-size:9px;font-weight:800;color:#94a3b8;text-transform:uppercase;margin-bottom:3px;">
                      <span>Orbit Red (0&ndash;8)</span>
                      <span><span style="color:#fbbf24">● ${r1Now}</span> <span style="color:#c084fc">● ${r2Now}</span></span>
                    </div>
                    <svg viewBox="0 0 220 40" style="width:100%;height:38px;display:block;" aria-label="Orbit momentum sparkline">
                      <line x1="0" y1="6" x2="220" y2="6" stroke="rgba(244,63,94,0.28)" stroke-dasharray="3 3" stroke-width="1" />
                      <line x1="0" y1="36" x2="220" y2="36" stroke="rgba(148,163,184,0.22)" stroke-width="1" />
                      <polyline fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${o1Line}" />
                      <polyline fill="none" stroke="#c084fc" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${o2Line}" />
                    </svg>
                  </div>
                </div>
              `;
              const dupBreak = modalCard.querySelector('.td-post-match-breakdown');
              if (dupBreak) dupBreak.remove();
              const btnRow = modalCard.querySelector('.flex.flex-wrap.justify-end, .grid.grid-cols-2');
              if (btnRow && btnRow.parentNode) btnRow.parentNode.insertBefore(tel, btnRow);
              else modalCard.appendChild(tel);
            }
          }
        } catch (e) {}
      });
    }

    // 7. Update Design Lab Live On-Board Token Preview whenever preview updates
    const labPrevName = document.getElementById('tdPrevName');
    const labTokPrev = document.getElementById('tdLabTokenPreview');
    const labTokMeta = document.getElementById('tdLabTokenMeta');
    if (labPrevName && labTokPrev && typeof MutationObserver !== 'undefined' && !labTokPrev.__tdObs) {
      const refreshLabPreview = () => {
        const st = window.__tdLabPreviewState;
        const starText = st ? `${st.stars}★` : ((document.getElementById('tdPrevStar') || {}).textContent || '2★');
        const partsText = (document.getElementById('tdPrevParts') || {}).textContent || '';
        const shape = (st && st.shape) ? st.shape : (/rect/i.test(partsText) ? 'rect' : (/square/i.test(partsText) ? 'square' : 'circle'));
        const accent = (st && st.isApex) ? '#d946ef' : '#fbbf24';
        const glow = (st && st.isApex) ? 'rgba(217,70,239,0.34)' : 'rgba(245,158,11,0.28)';
        const bgGrad = (st && st.isApex) ? 'linear-gradient(155deg,rgba(192,38,211,0.30),rgba(15,23,42,0.96))' : 'linear-gradient(155deg,rgba(245,158,11,0.28),rgba(15,23,42,0.96))';
        const w = shape === 'rect' ? 84 : 56;
        const h = shape === 'rect' ? 44 : 56;
        const rad = shape === 'circle' ? '999px' : '11px';
        const ownerTint = (st && st.isApex) ? 2 : 1;
        const previewBp = {
          shape,
          bpId: '',
          abilityId: st ? (st.abilityId || st.abilId || '') : '',
          abilityIds: (st && st.abilId && st.abilId !== 'none') ? [st.abilId] : []
        };
        labTokPrev.innerHTML = `<div style="position:relative;width:${w}px;height:${h}px;border-radius:${rad};background:${bgGrad};border:2px solid ${accent};display:flex;align-items:center;justify-content:center;padding:6px;box-shadow:0 6px 20px ${glow};transition:all 180ms ease;">${getBlueprintSVG(previewBp, ownerTint)}<span style="position:absolute;top:-7px;right:-6px;font-size:9px;font-weight:900;background:#0f172a;border:1px solid ${accent};color:${accent};border-radius:999px;padding:1px 5px;line-height:1.1;">${starText}</span></div>`;
        if (labTokMeta) labTokMeta.textContent = `${st ? st.name : labPrevName.textContent} • ${shape.toUpperCase()} • ${starText}`;
      };
      window.tdRefreshLabTokenPreview = refreshLabPreview;
      labTokPrev.__tdObs = new MutationObserver(refreshLabPreview);
      labTokPrev.__tdObs.observe(labPrevName, { childList: true, subtree: true, characterData: true });
      const labFormula = document.getElementById('tdPrevFormula');
      if (labFormula) labTokPrev.__tdObs.observe(labFormula, { childList: true, subtree: true, characterData: true });
      refreshLabPreview();
    }

    // 8. Start animated title screen canvas
    startTitleBackdrop();

    // 9. Expose combat preview pill closer for the centralized Escape handler in #polish-pass-js
    window.tdHideCombatPreviewPill = hideCombatPreviewPill;

    // 10. Click outside legal targets cancels active board action
    if (!window.__tdClickOutsideCancelInstalled) {
      window.__tdClickOutsideCancelInstalled = true;
      const cancelCurrentBoardAction = () => {
        if (typeof G === 'undefined' || !G || !G.actionMode) return;
        const m = G.actionMode;
        if (m.type === 'blitz' && m.moved) {
          if (typeof addLog === 'function') addLog('Blitz follow-up attack cancelled.', 'text-slate-400');
          if (typeof endActionTurn === 'function') endActionTurn();
          return;
        }
        G.actionMode = null;
        if (typeof CombatFX !== 'undefined' && CombatFX && typeof CombatFX.clearDuelTracer === 'function') {
          CombatFX.clearDuelTracer('telepathrow');
        }
        hideCombatPreviewPill();
        if (typeof SFX !== 'undefined' && SFX && typeof SFX.play === 'function') SFX.play('click');
        if (typeof render === 'function') render();
      };
      window.tdCancelCurrentAction = cancelCurrentBoardAction;

      document.addEventListener('click', (e) => {
        if (typeof G === 'undefined' || !G || !G.actionMode || G.winner || UIState.fxPaused) return;
        const ap = G.players && G.players[G.activePlayer];
        if (!ap || ap.isAI) return;
        // Let modals, overlays, and rectangle orientation bar handle their own clicks
        const modalBd = document.getElementById('modalBackdrop');
        if (modalBd && !modalBd.classList.contains('hidden')) return;
        const startOv = document.getElementById('startMenuOverlay');
        if (startOv && !startOv.classList.contains('hidden')) return;
        const labOv = document.getElementById('tdLabOverlay');
        if (labOv && labOv.classList.contains('is-open')) return;
        if (G.actionMode.type === 'summon_orient') return;

        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;

        // Ignore clicks on buttons, inputs, smart menus, sidebars, banners, or tutorial controls
        if (target.closest('button, a, input, select, textarea, label, #radialMenu, #resourceSmartMenu, #rectOrientBar, #tutorialBanner, #guidedOverlay, #floatingMenuWrap, #p1Sidebar, #p1Resources, #p2Sidebar, #p2Resources, #turnBanner, #lastActionStrip, #modalBackdrop, #tdLabOverlay')) {
          return;
        }

        // Legal node target?
        const nodeEl = target.closest('.node-dot');
        if (nodeEl) {
          if (nodeEl.classList.contains('valid-node') || nodeEl.classList.contains('valid-node-target')) {
            return;
          }
          e.stopPropagation();
          cancelCurrentBoardAction();
          return;
        }

        // Legal board cell target?
        const cellEl = target.closest('.cell');
        if (cellEl) {
          if (cellEl.classList.contains('valid-target') || cellEl.classList.contains('attack-target')) {
            return;
          }
          // Clicking any cell outside legal targets cancels the active action
          e.stopPropagation();
          cancelCurrentBoardAction();
          return;
        }

        // Clicking empty arena space outside the board also cancels the active action
        if (target.closest('#boardScrollArea, #arenaShell')) {
          cancelCurrentBoardAction();
        }
      }, true);
    }

    // 11. Sync initial strip
    syncLastActionStrip();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(installUpgrades, 60));
  } else {
    setTimeout(installUpgrades, 60);
  }
})();

;

    // Section 4: aria-live delta announcer + early-match hints + post-match tactical breakdown
    (() => {
      let prev = null;
      const readSnap = () => {
        if (typeof G === 'undefined' || !G || !G.players || !G.players[1] || !G.players[2]) return null;
        const s = G.stats || {};
        return {
          turnKey: `${G.round || 1}|${G.activePlayer || 1}`,
          round: G.round || 1,
          active: G.activePlayer || 1,
          ep1: G.players[1].energyPool || 0,
          ep2: G.players[2].energyPool || 0,
          duels1: (s.duelsWon && s.duelsWon[1]) || 0,
          duels2: (s.duelsWon && s.duelsWon[2]) || 0,
          red1: (s.redCaptured && s.redCaptured[1]) || 0,
          red2: (s.redCaptured && s.redCaptured[2]) || 0,
          boss1: (G.aiFSM && G.aiFSM[1] && G.aiFSM[1].state) || '',
          boss2: (G.aiFSM && G.aiFSM[2] && G.aiFSM[2].state) || ''
        };
      };

      if (typeof TDHooks !== 'undefined') {
        TDHooks.afterRender.push(() => {
          const cur = readSnap();
          if (!cur) return;
          if (prev) {
            const notes = [];
            if (cur.turnKey !== prev.turnKey) {
              const nm = (G.players[cur.active] && G.players[cur.active].name) || `Player ${cur.active}`;
              notes.push(`Round ${cur.round}: ${nm}'s turn.`);
            }
            if (cur.ep1 > prev.ep1) notes.push(`Player 1 gained ${cur.ep1 - prev.ep1} EP.`);
            if (cur.ep2 > prev.ep2) notes.push(`Player 2 gained ${cur.ep2 - prev.ep2} EP.`);
            if (cur.duels1 > prev.duels1) notes.push('Player 1 won a duel.');
            if (cur.duels2 > prev.duels2) notes.push('Player 2 won a duel.');
            if (cur.red1 > prev.red1) notes.push('Player 1 captured a red stone to orbit.');
            if (cur.red2 > prev.red2) notes.push('Player 2 captured a red stone to orbit.');
            if (cur.boss2 && cur.boss2 !== prev.boss2) notes.push(`Opponent shifted to ${cur.boss2} phase.`);
            if (cur.boss1 && cur.boss1 !== prev.boss1) notes.push(`Player 1 AI shifted to ${cur.boss1} phase.`);
            if (notes.length > 0 && typeof window.tdAnnounce === 'function') {
              window.tdAnnounce(notes.join(' '));
            }
          }
          prev = cur;
        });

        TDHooks.afterShowWin.push((ctx) => {
          if (typeof G === 'undefined' || !G) return;
          const s = G.stats || {};
          const dmg1 = ((s.dmgToHero && s.dmgToHero[1]) || 0) + ((s.dmgToPlat && s.dmgToPlat[1]) || 0);
          const dmg2 = ((s.dmgToHero && s.dmgToHero[2]) || 0) + ((s.dmgToPlat && s.dmgToPlat[2]) || 0);
          const p1Hp = (G.players && G.players[1]) ? G.players[1].hp : 0;
          const p2Hp = (G.players && G.players[2]) ? G.players[2].hp : 0;
          const isDraw = !!(ctx && ctx.isDraw) || !!(G.winner && G.winner.pid === 0);
          const isForfeit = !!(ctx && ctx.isForfeit);
          const outcomeLabel = isDraw
            ? 'Match ended in a draw.'
            : (isForfeit
              ? 'Match ended by forfeit.'
              : `${(G.players && G.winner && G.players[G.winner.pid] && G.players[G.winner.pid].name) || 'Player'} won the match.`);
          if (typeof window.tdAnnounce === 'function') {
            window.tdAnnounce(`${outcomeLabel} ${G.round || 1} rounds played. Final HP ${p1Hp} to ${p2Hp}. Total damage ${dmg1} to ${dmg2}.`);
          }
          // #tdWinTelemetry (td-upgrade-js) renders the unified telemetry + sparkline panel;
          // only append this compact fallback if td-upgrade-js is absent.
          if (typeof window.TDArt !== 'undefined') return;
          const card = document.getElementById('modalCard');
          if (!card || !G.stats || card.querySelector('#tdWinTelemetry') || card.querySelector('.td-post-match-breakdown')) return;
          const wrap = document.createElement('div');
          wrap.className = 'td-post-match-breakdown';
          wrap.innerHTML = `<div style="font-weight:700;color:#7dd3fc;">Tactical Breakdown (P1 / P2)</div>
            <div class="td-post-match-breakdown-grid">
              <div><div style="color:#94a3b8;font-size:0.65rem;">DMG</div><div>${dmg1} / ${dmg2}</div></div>
              <div><div style="color:#94a3b8;font-size:0.65rem;">DUELS WON</div><div>${(s.duelsWon && s.duelsWon[1]) || 0} / ${(s.duelsWon && s.duelsWon[2]) || 0}</div></div>
              <div><div style="color:#94a3b8;font-size:0.65rem;">RED ORBIT</div><div>${(s.redCaptured && s.redCaptured[1]) || 0} / ${(s.redCaptured && s.redCaptured[2]) || 0}</div></div>
              <div><div style="color:#94a3b8;font-size:0.65rem;">EP SPENT</div><div>${(s.epSpent && s.epSpent[1]) || 0} / ${(s.epSpent && s.epSpent[2]) || 0}</div></div>
              <div><div style="color:#94a3b8;font-size:0.65rem;">HERO DMG</div><div>${(s.dmgToHero && s.dmgToHero[1]) || 0} / ${(s.dmgToHero && s.dmgToHero[2]) || 0}</div></div>
              <div><div style="color:#94a3b8;font-size:0.65rem;">ROUNDS</div><div>${G.round || 1}</div></div>
            </div>`;
          card.appendChild(wrap);
        });
      }
    })();


;

    // Section 5: Unified Save Backup (Export/Import JSON w/ schema validation) + safe localStorage wrapper
    (() => {
      const BACKUP_KEYS = [
        'telepaduells_profile_v2',
        'telepaduells_gauntlet_v1',
        'telepaduells_ranked_ladder_v1',
        'telepaduells_audio_v1'
      ];
      const SCHEMA_VERSION = 1;
      let toastTimer = null;

      window.tdShowStorageToast = function(msg, isError = false) {
        const el = document.getElementById('tdStorageToast');
        if (!el) return;
        el.textContent = String(msg || '');
        el.classList.toggle('is-error', !!isError);
        el.classList.remove('hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { el.classList.add('hidden'); }, isError ? 4200 : 2800);
        if (typeof window.tdAnnounce === 'function') window.tdAnnounce(msg);
      };

      window.tdSafeStorageSet = function(key, value) {
        try {
          localStorage.setItem(key, value);
          return { ok: true };
        } catch (err) {
          const name = err && err.name ? err.name : '';
          const isQuota = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || (err && err.code === 22);
          const msg = isQuota
            ? 'Save storage full (quota exceeded). Export a backup and clear old data.'
            : 'Could not save data to browser storage (blocked or corrupted).';
          window.tdShowStorageToast(msg, true);
          return { ok: false, error: msg, err };
        }
      };

      const readKeyParsed = (key) => {
        try {
          const raw = localStorage.getItem(key);
          if (raw === null) return null;
          return JSON.parse(raw);
        } catch (err) {
          return { __tdCorruptedRaw: true, error: err && err.message ? err.message : 'Invalid JSON' };
        }
      };

      const buildBackupPayload = () => {
        const keys = {};
        let corrupted = 0;
        for (const k of BACKUP_KEYS) {
          const v = readKeyParsed(k);
          if (v && v.__tdCorruptedRaw) {
            corrupted++;
            keys[k] = null;
          } else {
            keys[k] = v;
          }
        }
        return {
          payload: {
            app: 'TelepaDUELS',
            schemaVersion: SCHEMA_VERSION,
            exportedAt: new Date().toISOString(),
            keys
          },
          corrupted
        };
      };

      const exportBackup = () => {
        const { payload, corrupted } = buildBackupPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `telepaduells-backup-${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (corrupted > 0) {
          window.tdShowStorageToast(`Exported backup (${corrupted} corrupted slot(s) skipped).`, true);
        } else {
          window.tdShowStorageToast('Save backup exported as JSON.');
        }
      };

      const validateBackup = (parsed) => {
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { ok: false, error: 'Backup must be a JSON object.' };
        }
        if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SCHEMA_VERSION) {
          return { ok: false, error: `Unsupported backup schemaVersion (expected 1).` };
        }
        if (!parsed.keys || typeof parsed.keys !== 'object' || Array.isArray(parsed.keys)) {
          return { ok: false, error: 'Backup is missing a valid "keys" object.' };
        }
        const validated = {};
        let foundAny = false;
        for (const k of BACKUP_KEYS) {
          if (!Object.prototype.hasOwnProperty.call(parsed.keys, k)) continue;
          const v = parsed.keys[k];
          if (v === null) {
            validated[k] = null;
            continue;
          }
          if (typeof v !== 'object' || Array.isArray(v)) {
            return { ok: false, error: `Invalid data structure for "${k}".` };
          }
          validated[k] = v;
          foundAny = true;
        }
        if (!foundAny) {
          return { ok: false, error: 'Backup contains no recognized TelepaDUELS save data.' };
        }
        return { ok: true, data: validated };
      };

      const importBackupFile = (file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onerror = () => window.tdShowStorageToast('Failed to read backup file.', true);
        reader.onload = () => {
          let parsed;
          try {
            parsed = JSON.parse(String(reader.result || ''));
          } catch (e) {
            window.tdShowStorageToast('Invalid JSON file. Existing saves were not modified.', true);
            return;
          }
          const check = validateBackup(parsed);
          if (!check.ok) {
            window.tdShowStorageToast(`Import rejected: ${check.error}`, true);
            return;
          }
          let written = 0;
          let failed = 0;
          for (const [k, v] of Object.entries(check.data)) {
            if (v === null) continue;
            const res = window.tdSafeStorageSet(k, JSON.stringify(v));
            if (res.ok) written++;
            else failed++;
          }
          if (failed > 0) {
            window.tdShowStorageToast(`Import partially failed (${written} saved, ${failed} failed).`, true);
          } else {
            window.tdShowStorageToast(`Imported ${written} save store(s). Reloading to apply…`);
            setTimeout(() => { try { location.reload(); } catch (e) {} }, 900);
          }
        };
        reader.readAsText(file);
      };

      window.SaveBackup = {
        SCHEMA_VERSION,
        BACKUP_KEYS: [...BACKUP_KEYS],
        buildBackupPayload,
        validateBackup,
        exportBackup,
        importBackupFile,
        openModal: () => openBackupModal()
      };

      const openBackupModal = () => {
        const fileInput = document.getElementById('tdBackupFileInput');
        if (typeof showModal !== 'function') {
          exportBackup();
          return;
        }
        const statusRows = BACKUP_KEYS.map(k => {
          const v = readKeyParsed(k);
          const state = v === null ? 'empty' : (v && v.__tdCorruptedRaw ? 'corrupted' : 'present');
          const color = state === 'present' ? '#34d399' : (state === 'corrupted' ? '#fb7185' : '#94a3b8');
          return `<div style="display:flex;justify-content:space-between;font-size:0.74rem;padding:0.2rem 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span style="font-family:var(--font-mono-tabular);color:#cbd5e1;">${k}</span><span style="color:${color};font-weight:700;text-transform:uppercase;">${state}</span></div>`;
        }).join('');
        showModal(`
          <div style="display:flex;flex-direction:column;gap:0.75rem;">
            <h3 style="font-size:1.05rem;font-weight:700;color:#e0f2fe;margin-bottom:0.35rem;">Unified Save Backup</h3>
            <p style="font-size:0.78rem;color:#94a3b8;margin-bottom:0.65rem;">Export or restore all local save data (Schema v${SCHEMA_VERSION}). Imports are validated before any existing save is overwritten.</p>
            <div style="margin-bottom:0.85rem;">${statusRows}</div>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" id="tdDoExportBtn" style="padding:0.45rem 0.85rem;border-radius:0.55rem;background:#0284c7;color:#fff;font-weight:700;font-size:0.78rem;cursor:pointer;">Export JSON</button>
              <button type="button" id="tdDoImportBtn" style="padding:0.45rem 0.85rem;border-radius:0.55rem;background:#334155;color:#e2e8f0;font-weight:700;font-size:0.78rem;cursor:pointer;">Import JSON</button>
              <button type="button" onclick="closeModal()" style="padding:0.45rem 0.75rem;border-radius:0.55rem;background:transparent;border:1px solid rgba(148,163,184,0.35);color:#cbd5e1;font-size:0.78rem;cursor:pointer;">Close</button>
            </div>
          </div>
        `);
        const expBtn = document.getElementById('tdDoExportBtn');
        const impBtn = document.getElementById('tdDoImportBtn');
        if (expBtn) expBtn.onclick = exportBackup;
        if (impBtn && fileInput) {
          impBtn.onclick = () => { fileInput.value = ''; fileInput.click(); };
        }
      };
      const fileInput = document.getElementById('tdBackupFileInput');
      if (fileInput) {
        fileInput.addEventListener('change', (ev) => {
          const file = ev.target && ev.target.files ? ev.target.files[0] : null;
          importBackupFile(file);
        });
      }
    })();



// =========================================================================
// UNIFIED AAA MENU AUDIO, TACTILE DELEGATION & LIVE SFX SLIDER PREVIEW
// =========================================================================
(function initUnifiedMenuPolish() {
  if (window.__tdUnifiedMenuPolishInit) return;
  window.__tdUnifiedMenuPolishInit = true;

  let lastHoverAt = 0;
  let lastSliderPreviewAt = 0;

  const playSfxSafe = (type) => {
    try {
      if (typeof SFX !== 'undefined' && SFX && typeof SFX.play === 'function') SFX.play(type);
    } catch (e) {}
  };

  // Delegated tactile click audio across Start Menu & Quit Overlay
  document.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if (!t) return;

    // Back buttons
    if (t.classList.contains('aaa-back-btn')) {
      playSfxSafe('menu_back');
      if (typeof window.tdSyncPilotRibbon === 'function') setTimeout(window.tdSyncPilotRibbon, 40);
      return;
    }

    // Primary mode cards & hero resume banner
    if (t.classList.contains('aaa-card') || t.classList.contains('aaa-hero-continue')) {
      if (t.id !== 'rootDesignLabBtn') playSfxSafe('menu_open');
      return;
    }

    // Option tiles, Campaign rank cards, Tournament tier cards, Practice cards
    if (t.classList.contains('aaa-opt-tile') || t.classList.contains('aaa-camp-diff-btn') || t.classList.contains('aaa-camp-rank-card') || t.classList.contains('aaa-tourn-tier-card') || t.classList.contains('practice-ai-card')) {
      if (t.disabled || t.classList.contains('is-locked') || t.classList.contains('cursor-not-allowed')) {
        playSfxSafe('vault_error');
        t.classList.remove('td-btn-shake');
        void t.offsetWidth;
        t.classList.add('td-btn-shake');
      } else {
        playSfxSafe('vault_tap');
      }
      return;
    }

    if (t.id === 'floatingMenuBtn' || t.classList.contains('mob-tab-btn') || t.id === 'quitReturnBtn') {
      playSfxSafe('vault_tap');
    }
  }, true);

  // Subtle throttled hover tick on primary mode cards & telemetry ribbon
  document.addEventListener('pointerenter', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('.aaa-card, .aaa-hero-continue, .aaa-ribbon-pill, .aaa-vault-pack-card.can-buy') : null;
    if (!t) return;
    const now = performance.now();
    if (now - lastHoverAt < 90) return;
    lastHoverAt = now;
    playSfxSafe('menu_hover');
  }, true);

  // Live SFX volume preview chime when dragging/releasing SFX sliders
  document.addEventListener('change', (ev) => {
    const id = ev.target && ev.target.id;
    if (id === 'startOptSfxVol' || id === 'optSfxVol' || id === 'startOptMasterVol' || id === 'optMasterVol') {
      const now = performance.now();
      if (now - lastSliderPreviewAt > 140) {
        lastSliderPreviewAt = now;
        playSfxSafe('vault_confirm');
      }
    }
    if (id === 'aiVsAiP1' || id === 'aiVsAiP2') {
      playSfxSafe('vault_tap');
    }
  }, true);

  // Keep Pilot Telemetry Ribbon fresh whenever Start Menu becomes visible
  const rootMenu = document.getElementById('startRootMenu');
  if (rootMenu && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (!rootMenu.classList.contains('hidden') && typeof window.tdSyncPilotRibbon === 'function') {
        window.tdSyncPilotRibbon();
      }
    }).observe(rootMenu, { attributes: true, attributeFilter: ['class'] });
  }
})();


// =========================================================================
// SPECTATOR (ALL MODES + RANKED LADDER) & POST-GAME DRAGGABLE UNIT INSPECTOR
// =========================================================================
(function initBoardUnitInspector() {
  const hideInspector = () => {
    const el = document.getElementById('tdUnitInspectFloat');
    if (el) el.classList.add('hidden');
  };
  window.tdHideUnitInspector = hideInspector;

  if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterInitGame)) {
    TDHooks.afterInitGame.push(() => {
      if (typeof window.tdHideReturnToResultsBar === 'function') window.tdHideReturnToResultsBar();
      hideInspector();
      window.__tdLastWinRecordedKey = '';
      window.__tdLastWinResults = null;
    });
  }

  const clampPos = (el, left, top) => {
    const rect = el.getBoundingClientRect();
    const w = rect.width || 320;
    const h = rect.height || 220;
    const maxL = Math.max(8, window.innerWidth - w - 8);
    const maxT = Math.max(8, window.innerHeight - Math.min(h, 120) - 8);
    return {
      left: Math.max(8, Math.min(maxL, Math.round(left))),
      top: Math.max(8, Math.min(maxT, Math.round(top)))
    };
  };

  const makeDraggable = (winEl, handleEl) => {
    if (!winEl || !handleEl || handleEl.__tdDragBound) return;
    handleEl.__tdDragBound = true;
    let dragging = false;
    let pointerId = null;
    let startX = 0, startY = 0, origL = 0, origT = 0;

    handleEl.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      dragging = true;
      pointerId = e.pointerId;
      const r = winEl.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origL = r.left;
      origT = r.top;
      winEl.classList.add('is-dragging');
      try { handleEl.setPointerCapture(pointerId); } catch (err) {}
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!dragging || (pointerId !== null && e.pointerId !== pointerId)) return;
      const next = clampPos(winEl, origL + (e.clientX - startX), origT + (e.clientY - startY));
      winEl.style.left = `${next.left}px`;
      winEl.style.top = `${next.top}px`;
      window.__tdInspectPos = next;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      winEl.classList.remove('is-dragging');
      if (pointerId !== null) {
        try { handleEl.releasePointerCapture(pointerId); } catch (err) {}
      }
      pointerId = null;
    };
    handleEl.addEventListener('pointerup', endDrag);
    handleEl.addEventListener('pointercancel', endDrag);
  };

  window.tdInspectBoardCell = function(r, c) {
    if (typeof G === 'undefined' || !G) return false;
    const pl = (typeof platformAt === 'function') ? platformAt(r, c) : null;
    const h = (typeof heroAt === 'function') ? heroAt(r, c) : null;
    if (!pl && !h) return false;

    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('vault_tap'); } catch (e) {}

    let bodyHtml = '';
    if (pl) {
      const ownerP = G.players && G.players[pl.owner];
      const ownerName = ownerP ? ownerP.name : `Player ${pl.owner}`;
      const accent = pl.owner === 1 ? '#fbbf24' : '#c084fc';
      const svg = typeof window.tdGetBlueprintSVG === 'function'
        ? window.tdGetBlueprintSVG({ bpId: pl.bpId || '', shape: pl.shape, abilityId: pl.abilityId || pl.bpId || '', abilityIds: pl.abilityIds || [] }, pl.owner)
        : '';
      const riding = ownerP && typeof isHeroRiding === 'function' && isHeroRiding(ownerP, pl);
      const abilText = pl.ability || (typeof BLUEPRINTS !== 'undefined' && (BLUEPRINTS.find(b => b.id === pl.bpId) || {}).ability) || 'Standard tactical platform.';
      bodyHtml += `
        <div style="display:flex;align-items:center;gap:11px;">
          <div style="width:52px;height:52px;border-radius:12px;padding:7px;background:rgba(2,6,23,0.92);border:1.5px solid ${accent};display:flex;align-items:center;justify-content:center;flex-shrink:0;">${svg}</div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:9.5px;font-weight:900;letter-spacing:0.13em;text-transform:uppercase;color:${accent};">${esc(ownerName)} &bull; ${esc(pl.shape || 'platform').toUpperCase()}${riding ? ' &bull; PILOTED' : ''}</div>
            <div style="font-size:16.5px;font-weight:900;color:#fff;margin-top:2px;line-height:1.18;">${esc(pl.name || pl.bpId || 'Platform')}</div>
          </div>
        </div>
        <div class="aaa-vault-stat-row" style="margin-top:10px;">
          <span class="aaa-vault-stat-chip">HP ${pl.hp}/${pl.maxHp || pl.hp}</span>
          <span class="aaa-vault-stat-chip">MV ${pl.move ?? 0}</span>
          <span class="aaa-vault-stat-chip">RNG ${pl.range ?? 1}</span>
          <span class="aaa-vault-stat-chip">ATK ${pl.atk ?? 0}${pl.atkBonus ? `+${pl.atkBonus}` : ''}</span>
          <span class="aaa-vault-stat-chip">DEF ${pl.def ?? 0}</span>
          ${pl.armor ? `<span class="aaa-vault-stat-chip">ARMOR ${pl.armor}</span>` : ''}
        </div>
        <div style="font-size:11.5px;color:#cbd5e1;margin-top:9px;padding:9px 10px;border-radius:10px;background:rgba(2,6,23,0.82);border:1px solid rgba(51,65,85,0.65);line-height:1.42;">${esc(abilText)}</div>
      `;
    }

    if (h) {
      const hOwner = G.players && G.players[h.pid || h.owner || 1];
      const pid = hOwner ? hOwner.id : (h.pid || 1);
      const accent = pid === 1 ? '#fbbf24' : '#c084fc';
      const reds = (hOwner && typeof countOrbit === 'function') ? countOrbit(hOwner, 'red') : 0;
      const blues = (hOwner && typeof countOrbit === 'function') ? countOrbit(hOwner, 'blue') : 0;
      const greys = (hOwner && typeof countOrbit === 'function') ? countOrbit(hOwner, 'grey') : 0;
      const pilotLv = (hOwner && typeof getPilotLevel === 'function') ? getPilotLevel(hOwner) : (hOwner && hOwner.pilotLevel) || 1;
      bodyHtml += `
        <div style="${pl ? 'margin-top:10px;padding-top:10px;border-top:1px solid rgba(51,65,85,0.7);' : ''}">
          <div style="font-size:9.5px;font-weight:900;letter-spacing:0.13em;text-transform:uppercase;color:${accent};">Hero Unit &bull; ${esc(hOwner ? hOwner.name : `Player ${pid}`)}</div>
          <div style="font-size:15px;font-weight:900;color:#fff;margin-top:2px;">Pilot Lv.${pilotLv} Hero</div>
          <div class="aaa-vault-stat-row" style="margin-top:7px;">
            <span class="aaa-vault-stat-chip">HP ${hOwner ? hOwner.hp : '?'}/${hOwner ? (hOwner.maxHp || 15) : 15}</span>
            <span class="aaa-vault-stat-chip">EP ${hOwner ? (hOwner.ep ?? 0) : 0}</span>
            <span class="aaa-vault-stat-chip" style="color:#fda4af;">Red ${reds}/8</span>
            <span class="aaa-vault-stat-chip" style="color:#7dd3fc;">Blue ${blues}</span>
            <span class="aaa-vault-stat-chip">Grey ${greys}</span>
          </div>
        </div>
      `;
    }

    let win = document.getElementById('tdUnitInspectFloat');
    if (!win) {
      win = document.createElement('div');
      win.id = 'tdUnitInspectFloat';
      win.setAttribute('role', 'dialog');
      win.setAttribute('aria-label', 'Unit Inspector');
      document.body.appendChild(win);
    }

    const headerLabel = G.winner ? 'Post-Game Inspector' : (G.rankedSpectate ? 'Ladder Live Inspector' : 'Spectator Inspector');
    win.innerHTML = `
      <div class="td-inspect-drag-bar" id="tdInspectDragHandle" title="Drag to reposition">
        <span class="td-inspect-grip">&#8942;&#8942; ${headerLabel}</span>
        <button type="button" id="tdInspectCloseBtn" aria-label="Close Inspector" class="td-tactile-btn" style="padding:2px 8px;border-radius:7px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:11px;font-weight:900;cursor:pointer;">✕</button>
      </div>
      <div class="td-inspect-body">${bodyHtml}</div>
    `;
    win.classList.remove('hidden');

    // Position at remembered spot or default top-right corner clear of the center board
    const defLeft = Math.max(12, window.innerWidth - 348);
    const defTop = 64;
    const saved = window.__tdInspectPos || { left: defLeft, top: defTop };
    const pos = clampPos(win, saved.left, saved.top);
    win.style.left = `${pos.left}px`;
    win.style.top = `${pos.top}px`;

    makeDraggable(win, document.getElementById('tdInspectDragHandle'));

    const cb = document.getElementById('tdInspectCloseBtn');
    if (cb) cb.onclick = () => {
      try { if (typeof SFX !== 'undefined' && SFX.play) SFX.play('vault_tap'); } catch (e) {}
      hideInspector();
    };
    return true;
  };
})();
