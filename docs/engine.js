// =========================================================================
    // TELEPADUELS - EP ECONOMY EDITION (COMPLETE RULES ENGINE)
    // =========================================================================

    if (typeof window !== 'undefined' && typeof window.tdSafeStorageSet !== 'function') {
      window.tdSafeStorageSet = function(key, value) {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err };
        }
      };
    }
    const BLUEPRINTS = [
      { id: 'vanguard', name: 'Vanguard Bolt (Circle)', stars: 1, shape: 'circle', hp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1, abilityIds: ['static_discharge'], ability: 'Static Discharge (Passive): On destruction, deals 1 damage to all adjacent enemy platforms and unmounted Heroes.' },
      { id: 'twin_needle', name: 'Twin Needle (Circle)', stars: 2, shape: 'circle', hp: 2, move: 2, range: 1, atk: 2, atkBonus: 0, def: 2, abilityIds: ['split_focus'], ability: 'Split Focus (Attack): Choose Focused (2d4 vs. 1 target) or Split Focus (1d4 each vs. 2 targets in range).' },
      { id: 'kinetic_striker', name: 'Kinetic Striker (Circle)', stars: 2, shape: 'circle', hp: 2, move: 1, range: 1, atk: 2, atkBonus: 1, def: 2, abilityIds: ['recoil_slide'], ability: 'Recoil Slide (Passive): After attacking, automatically slides 1 space directly away from the target (if unobstructed).' },
      { id: 'aegis_battery', name: 'Aegis Battery (Circle)', stars: 3, shape: 'circle', hp: 3, move: 1, range: 1, atk: 3, atkBonus: 0, def: 4, abilityIds: ['grid_defense'], ability: 'Grid Defense (Passive): Adjacent friendly platforms gain +1d4 DEF when they defend.' },
      { id: 'phalanx', name: 'Phalanx Interceptor (Circle)', stars: 4, shape: 'circle', hp: 4, move: 1, range: 1, atk: 2, atkBonus: 0, def: 4, abilityIds: ['aegis_overdrive'], ability: 'Aegis Overdrive (3 EP, Reaction): Roll 8d4 DEF instead of 4d4 when defending. After defending (standard or Overdrive), moves 1 space toward the attacker if unobstructed.' },
      { id: 'longshot', name: 'Longshot Array (Circle)', stars: 4, shape: 'circle', hp: 3, move: 1, range: 2, atk: 4, atkBonus: 0, def: 2, abilityIds: ['focal_flare'], ability: 'Focal Flare (Passive): When attacking, automatically rerolls 1 blank die (1–2) if you rolled any (0 EP).' },
      { id: 'shock_vanguard', name: 'Shock Vanguard (Square)', stars: 4, shape: 'square', hp: 4, move: 2, range: 1, atk: 3, atkBonus: 0, def: 3, abilityIds: ['blitz_maneuver'], ability: 'Blitz Maneuver (2 EP, 1 Action): Move up to your Move stat (2) and immediately attack a target in range as a single action.' },
      { id: 'apex', name: 'Apex Executioner (Square)', stars: 5, shape: 'square', hp: 5, move: 2, range: 1, atk: 4, atkBonus: 1, def: 4, abilityIds: ['terrifying_presence'], ability: 'Terrifying Presence (Passive): Whenever you destroy an enemy platform (except via Shrapnel Mortar), the opponent loses 2 EP.' },
      { id: 'siege_sentinel', name: 'Siege Sentinel (Square)', stars: 6, shape: 'square', hp: 6, move: 2, range: 2, atk: 5, atkBonus: 0, def: 4, explosive: true, abilityIds: ['explosive', 'shrapnel_mortar'], ability: 'Explosive (Passive): Attack rolls of 4 deal 2 damage. | Shrapnel Mortar (3 EP, 1 Turn, No Plat Action): Target a tile at distance 2; on 3–4 (1d4), deals 1 splash damage to enemy units and unmounted Heroes within 1 space.' },
      { id: 'dreadnought', name: 'Dreadnought Bastion (Rectangle)', stars: 6, shape: 'rect', hp: 6, move: 2, range: 3, atk: 6, atkBonus: 0, def: 6, armor: 1, abilityIds: ['heavy_plating', 'reactive_plating'], ability: 'Heavy Plating (Passive): Reduces all incoming damage to this platform by 1 (min 0). | Reactive Plating (1–3 EP, Replaces Defend): Spend up to 3 EP when attacked to roll 3d4 DEF per EP spent (max 9d4).' },
      { id: 'tectonic_sovereign', name: 'Tectonic Sovereign (Rectangle)', stars: 7, shape: 'rect', hp: 7, move: 2, range: 3, atk: 7, atkBonus: 0, def: 7, phase: true, abilityIds: ['spatial_phase', 'kinetic_siphon'], ability: 'Spatial Phase (Passive): Can pass through enemy units when moving. | Kinetic Siphon (2 EP, 1 Turn, No Plat Action): Pull an unprotected Red Telepastone within distance 2 directly into your Orbit.' },
      { id: 'leviathan', name: 'Judgement Leviathan (Rectangle)', stars: 8, shape: 'rect', hp: 8, move: 2, range: 3, atk: 8, atkBonus: 0, def: 8, pierce: true, abilityIds: ['obliteration_beam', 'point_defense', 'retaliatory_judgement'], ability: 'Obliteration Beam (3 EP, 1 Action, 1/Round): Attack enemy Hero directly (8d4), bypassing platform shields. | Point-Defense Swarm (2 EP, 1 Turn, No Plat Action): Roll 1d4 vs. ALL adjacent enemies (3–4 = 1 dmg each). | Retaliatory Judgement (4 EP, Auto-Reaction, 1/Round): Fires 8d4 at any enemy that moves adjacent.' },
      // --- BATCH 1: NORMAL CAMPAIGN UNLOCKS (8 Cards) ---
      { id: 'conduit_wisp', name: 'Conduit Wisp (Circle)', stars: 1, shape: 'circle', hp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1, batch: 1, abilityIds: ['ley_anchor'], ability: 'Ley Anchor (Passive): Friendly units summoned adjacent to this platform cost 1 less EP (min 1).' },
      { id: 'prism_weaver', name: 'Prism Weaver (Circle)', stars: 2, shape: 'circle', hp: 2, move: 1, range: 2, atk: 2, atkBonus: 0, def: 1, batch: 1, abilityIds: ['refracted_lance'], ability: 'Refracted Lance (Passive): Deals +1 bonus damage if the target is adjacent to any Telepastone node.' },
      { id: 'chrono_skiff', name: 'Chrono Skiff (Circle)', stars: 2, shape: 'circle', hp: 2, move: 2, range: 1, atk: 1, atkBonus: 0, def: 2, batch: 1, abilityIds: ['slipstream'], ability: 'Slipstream (Passive, 1/Round): Your first move onto an empty tile each round costs 0 EP.' },
      { id: 'arc_harrier', name: 'Arc Harrier (Circle)', stars: 3, shape: 'circle', hp: 3, move: 2, range: 1, atk: 2, atkBonus: 1, def: 2, batch: 1, abilityIds: ['chain_spark'], ability: 'Chain Spark (On Hit): Arcs 1 non-primary damage to one other enemy platform within 1 tile of the primary target.' },
      { id: 'bastion_pylon', name: 'Bastion Pylon (Square)', stars: 3, shape: 'square', hp: 4, move: 1, range: 1, atk: 2, atkBonus: 0, def: 4, batch: 1, abilityIds: ['tether_wall'], ability: 'Tether Wall (Passive): Adjacent friendly platforms cannot be reduced below 1 HP by non-primary splash, arc, or zone damage.' },
      { id: 'volt_skirmisher', name: 'Volt Skirmisher (Square)', stars: 5, shape: 'square', hp: 4, move: 3, range: 1, atk: 4, atkBonus: 0, def: 3, batch: 1, abilityIds: ['overcharge_dash'], ability: 'Overcharge Dash (2 EP, 1 Action): Moves up to 3 tiles, passing through enemy platforms (must end on an unoccupied tile).' },
      { id: 'rift_artillery', name: 'Rift Artillery (Square)', stars: 6, shape: 'square', hp: 5, move: 1, range: 3, atk: 4, atkBonus: 1, def: 4, batch: 1, abilityIds: ['phase_barrage'], ability: 'Phase Barrage (3 EP, 1 Action, 1/Round): Range 3 attack that ignores Armor and intervening unit blocking.' },
      { id: 'astral_citadel', name: 'Astral Citadel (Rectangle)', stars: 8, shape: 'rect', hp: 8, move: 1, range: 3, atk: 6, atkBonus: 0, def: 7, armor: 1, batch: 1, abilityIds: ['aegis_bastion'], ability: 'Aegis Bastion (Aura): Adjacent friendly platforms gain +1 effective Armor (capped at 2).' },
      // --- BATCH 2: HARD CAMPAIGN UNLOCKS (8 Cards) ---
      { id: 'pulse_relay', name: 'Pulse Relay (Circle)', stars: 1, shape: 'circle', hp: 1, move: 1, range: 1, atk: 1, atkBonus: 0, def: 1, batch: 2, abilityIds: ['relay_echo'], ability: 'Relay Echo (Aura): Friendly platforms within range 2 gain +1 range on their first attack each round (capped at effective RNG 3).' },
      { id: 'siphon_mote', name: 'Siphon Mote (Circle)', stars: 2, shape: 'circle', hp: 2, move: 1, range: 2, atk: 1, atkBonus: 0, def: 2, batch: 2, abilityIds: ['energy_tap'], ability: 'Energy Tap (On Hit, 1/Round): Steals 1 EP from the opponent pool if they have at least 1 EP.' },
      { id: 'relay_beacon', name: 'Relay Beacon (Circle)', stars: 3, shape: 'circle', hp: 2, move: 1, range: 1, atk: 2, atkBonus: 0, def: 3, batch: 2, abilityIds: ['psychic_relay'], ability: 'Psychic Relay (Passive): Extends friendly Hero distance calculations for Stone placement & Absorb by 1 from this unit tile.' },
      { id: 'null_beacon', name: 'Null Beacon (Circle)', stars: 3, shape: 'circle', hp: 3, move: 1, range: 2, atk: 2, atkBonus: 0, def: 3, batch: 2, abilityIds: ['signal_dampener'], ability: 'Signal Dampener (Aura): Enemy units starting the round within 2 tiles lose 1 effective ATK bonus this round (non-stacking).' },
      { id: 'pulse_medic', name: 'Pulse Medic (Circle)', stars: 4, shape: 'circle', hp: 4, move: 1, range: 2, atk: 2, atkBonus: 0, def: 3, batch: 2, abilityIds: ['nanite_mend'], ability: 'Nanite Mend (2 EP, 1 Action, 1/Round): Restores 2 HP (up to max HP) to a friendly platform within range 2.' },
      { id: 'bastion_breaker', name: 'Bastion Breaker (Square)', stars: 4, shape: 'square', hp: 4, move: 2, range: 1, atk: 3, atkBonus: 0, def: 3, batch: 2, abilityIds: ['sunder_plating'], ability: 'Sunder Plating (On Hit): Strips 1 effective Armor, or if target has 0 effective Armor, reduces its DEF roll by 1d4 (min 1) for the rest of the round.' },
      { id: 'rampart_carrier', name: 'Rampart Carrier (Rectangle)', stars: 5, shape: 'rect', hp: 6, move: 1, range: 2, atk: 4, atkBonus: 0, def: 5, batch: 2, abilityIds: ['forward_bay'], ability: 'Forward Bay (Passive): Friendly Circles may summon adjacent to this unit Back tile, calculating EP distance from the Back tile.' },
      { id: 'monolith_carrier', name: 'Monolith Carrier (Rectangle)', stars: 6, shape: 'rect', hp: 6, move: 2, range: 2, atk: 5, atkBonus: 0, def: 5, batch: 2, abilityIds: ['hangar_launch'], ability: 'Hangar Launch (3 EP, 1 Action, 1/Round): An adjacent friendly Circle or Square (with a legal Move or Attack) immediately takes a 0 EP Move or Attack to end the turn (max 1 bonus action per target per round).' },
      // --- BATCH 3: EXTREME CAMPAIGN UNLOCKS (8 Cards) ---
      { id: 'prism_intercept', name: 'Prism Intercept (Circle)', stars: 3, shape: 'circle', hp: 3, move: 2, range: 1, atk: 2, atkBonus: 0, def: 3, batch: 3, abilityIds: ['refraction_catch'], ability: 'Refraction Catch (1 EP, Reaction, 1/Round): When an adjacent friendly platform is targeted by a ranged attack (RNG≥2) or Telepathrow, spends 1 EP to reduce damage by 2.' },
      { id: 'grav_puller', name: 'Grav-Puller (Square)', stars: 5, shape: 'square', hp: 5, move: 2, range: 2, atk: 3, atkBonus: 0, def: 4, batch: 3, abilityIds: ['tractor_surge'], ability: 'Tractor Surge (2 EP, 1 Action): Pulls an enemy platform within range 2 one tile closer along the shortest legal axis (blocked by Gravitic Anchor).' },
      { id: 'mag_warden', name: 'Mag Warden (Square)', stars: 5, shape: 'square', hp: 5, move: 1, range: 2, atk: 3, atkBonus: 0, def: 4, batch: 3, abilityIds: ['gravitic_anchor'], ability: 'Gravitic Anchor (Passive): Enemy pull or push displacement cannot move this unit or any adjacent friendly platform.' },
      { id: 'overclock_forge', name: 'Overclock Forge (Square)', stars: 6, shape: 'square', hp: 5, move: 1, range: 2, atk: 4, atkBonus: 0, def: 4, batch: 3, abilityIds: ['conduit_boost'], ability: 'Conduit Boost (2 EP, 0-Action, 1/Round): Grants an adjacent friendly platform +1 action this round (max 1 bonus action per target per round).' },
      { id: 'orbit_shredder', name: 'Orbit Shredder (Square)', stars: 7, shape: 'square', hp: 6, move: 2, range: 2, atk: 5, atkBonus: 0, def: 5, batch: 3, abilityIds: ['polarity_eject'], ability: 'Polarity Eject (3 EP, On Hit): Pushes the hit enemy 1 tile away (blocked by Gravitic Anchor) and ejects 1 non-Red stone from the opponent Orbit (Blue returns to Energy Bank; Grey to Stone Bank).' },
      { id: 'vortex_cruiser', name: 'Vortex Cruiser (Rectangle)', stars: 7, shape: 'rect', hp: 7, move: 2, range: 3, atk: 6, atkBonus: 0, def: 6, batch: 3, abilityIds: ['gyro_sweep'], ability: 'Gyro Sweep (2 EP, Replaces Pivot): Pivots this Rectangle 90° and deals 1 non-primary damage to all enemy platforms adjacent to the new Back tile.' },
      { id: 'singularity_ark', name: 'Singularity Ark (Rectangle)', stars: 9, shape: 'rect', hp: 9, move: 2, range: 3, atk: 7, atkBonus: 0, def: 8, batch: 3, abilityIds: ['event_horizon'], ability: 'Event Horizon (4 EP, 0-Action, 1/Round): Deals 2 true damage (ignores Armor/DEF) to all enemy platforms within 2 tiles and disables survivors for the rest of the round.' },
      { id: 'omega_behemoth', name: 'Omega Behemoth (Rectangle)', stars: 9, shape: 'rect', hp: 9, move: 2, range: 3, atk: 7, atkBonus: 1, def: 7, batch: 3, abilityIds: ['cataclysm_core'], ability: 'Cataclysm Core (4 EP, 1 Action, 1/Round): Targets a 2×2 tile zone within range 3, dealing 2 true damage (ignores Armor/DEF) to all enemies inside and locking enemy Reactions this turn.' }
    ];

    // Atomic ability lookup supporting base blueprints, vault pre-builts, and forged custom blueprints with zero cross-leak
    function hasBpAbility(unit, targetBpId) {
      if (!unit || !targetBpId) return false;
      const ATOMIC_BY_BP = {
        vanguard: ['static_discharge'],
        twin_needle: ['split_focus'],
        kinetic_striker: ['recoil_slide'],
        aegis_battery: ['grid_defense'],
        phalanx: ['aegis_overdrive'],
        longshot: ['focal_flare'],
        shock_vanguard: ['blitz_maneuver'],
        apex: ['terrifying_presence'],
        siege_sentinel: ['explosive', 'shrapnel_mortar'],
        dreadnought: ['heavy_plating', 'reactive_plating'],
        tectonic_sovereign: ['spatial_phase', 'kinetic_siphon'],
        leviathan: ['obliteration_beam', 'point_defense', 'retaliatory_judgement'],
        // Batch 1 atomic abilities
        conduit_wisp: ['ley_anchor'],
        prism_weaver: ['refracted_lance'],
        chrono_skiff: ['slipstream'],
        arc_harrier: ['chain_spark'],
        bastion_pylon: ['tether_wall'],
        volt_skirmisher: ['overcharge_dash'],
        rift_artillery: ['phase_barrage'],
        astral_citadel: ['aegis_bastion'],
        // Batch 2 atomic abilities
        pulse_relay: ['relay_echo'],
        siphon_mote: ['energy_tap'],
        relay_beacon: ['psychic_relay'],
        null_beacon: ['signal_dampener'],
        pulse_medic: ['nanite_mend'],
        bastion_breaker: ['sunder_plating'],
        rampart_carrier: ['forward_bay'],
        monolith_carrier: ['hangar_launch'],
        // Batch 3 atomic abilities
        prism_intercept: ['refraction_catch'],
        grav_puller: ['tractor_surge'],
        mag_warden: ['gravitic_anchor'],
        overclock_forge: ['conduit_boost'],
        orbit_shredder: ['polarity_eject'],
        vortex_cruiser: ['gyro_sweep'],
        singularity_ark: ['event_horizon'],
        omega_behemoth: ['cataclysm_core']
      };
      if (Array.isArray(unit.abilityIds)) {
        if (unit.abilityIds.includes(targetBpId)) return true;
        if (targetBpId === 'heavy_plating' && Number(unit.armor || 0) > 0) return true;
        const mapped = ATOMIC_BY_BP[targetBpId];
        if (mapped) {
          if (mapped.length === 1 && unit.abilityIds.includes(mapped[0])) return true;
          if (unit.bpId === targetBpId && mapped.every(id => unit.abilityIds.includes(id))) return true;
          return false;
        }
        return false;
      }
      if (targetBpId === 'heavy_plating' && Number(unit.armor || 0) > 0) return true;
      if (unit.bpId === targetBpId) return true;
      if (unit.abilityId === targetBpId) return true;
      const ownAbilities = ATOMIC_BY_BP[unit.bpId];
      if (ownAbilities && ownAbilities.includes(targetBpId)) return true;
      const mapped = ATOMIC_BY_BP[targetBpId];
      if (mapped && unit.abilityId && mapped.includes(unit.abilityId)) return true;
      return false;
    }

    // Pure rule helpers (Trap 3: never mutate pl.armor; serialized to Web Worker in Trap 4)
    function _unitCells(pl) {
      if (!pl) return [];
      if (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined) {
        return [[pl.row, pl.col], [pl.backRow, pl.backCol]];
      }
      return [[pl.row, pl.col]];
    }

    function _unitDist(pl, r, c) {
      const cells = _unitCells(pl);
      let best = 99;
      for (let i = 0; i < cells.length; i++) {
        const dVal = Math.abs(cells[i][0] - r) + Math.abs(cells[i][1] - c);
        if (dVal < best) best = dVal;
      }
      return best;
    }

    function getEffectiveArmor(pl, state) {
      if (!pl) return 0;
      const st = state || (typeof G !== 'undefined' ? G : null);
      const baseArmor = Number(pl.armor || 0);
      let auraBonus = 0;
      if (st && Array.isArray(st.platforms)) {
        const plCells = _unitCells(pl);
        const hasAegis = st.platforms.some(ally =>
          ally && ally.owner === pl.owner && ally.id !== pl.id &&
          hasBpAbility(ally, 'aegis_bastion') &&
          plCells.some(([pr, pc]) => _unitDist(ally, pr, pc) === 1)
        );
        if (hasAegis) auraBonus = 1;
      }
      const capped = Math.min(2, baseArmor + auraBonus);
      const sundered = Number(pl.sunderedArmor || 0);
      return Math.max(0, capped - sundered);
    }

    function getEffectiveRange(pl, state) {
      if (!pl) return 1;
      const st = state || (typeof G !== 'undefined' ? G : null);
      let rng = Number(pl.range || 1);
      if (st && Array.isArray(st.platforms) && !pl.relayEchoUsed) {
        const plCells = _unitCells(pl);
        const nearRelay = st.platforms.some(ally =>
          ally && ally.owner === pl.owner && ally.id !== pl.id &&
          hasBpAbility(ally, 'relay_echo') &&
          plCells.some(([pr, pc]) => _unitDist(ally, pr, pc) <= 2)
        );
        if (nearRelay) rng = Math.min(3, rng + 1);
      }
      return rng;
    }

    function getSummonCost(p, bp, r, c, state) {
      if (!p || !bp) return 99;
      const st = state || (typeof G !== 'undefined' ? G : null);
      let dist = Math.abs(p.hero.row - r) + Math.abs(p.hero.col - c);
      if (st && Array.isArray(st.platforms)) {
        if (bp.shape === 'circle') {
          for (const ally of st.platforms) {
            if (ally && ally.owner === p.id && hasBpAbility(ally, 'forward_bay') && ally.backRow !== undefined && ally.backCol !== undefined) {
              const bd = Math.abs(ally.backRow - r) + Math.abs(ally.backCol - c);
              if (bd === 1 && bd < dist) dist = bd;
            }
          }
        }
      }
      let cost = Number(bp.stars || 1) + dist;
      if (st && Array.isArray(st.platforms)) {
        const nearLey = st.platforms.some(ally =>
          ally && ally.owner === p.id && hasBpAbility(ally, 'ley_anchor') && _unitDist(ally, r, c) === 1
        );
        if (nearLey) cost = Math.max(1, cost - 1);
      }
      return Math.max(1, cost);
    }

    function isDisplacementImmune(pl, state) {
      if (!pl) return false;
      if (hasBpAbility(pl, 'gravitic_anchor')) return true;
      const st = state || (typeof G !== 'undefined' ? G : null);
      if (st && Array.isArray(st.platforms)) {
        const plCells = _unitCells(pl);
        return st.platforms.some(ally =>
          ally && ally.owner === pl.owner && ally.id !== pl.id &&
          hasBpAbility(ally, 'gravitic_anchor') &&
          plCells.some(([pr, pc]) => _unitDist(ally, pr, pc) === 1)
        );
      }
      return false;
    }

    function hasTetherWallProtection(tp, state) {
      if (!tp) return false;
      const st = state || (typeof G !== 'undefined' ? G : null);
      if (!st || !Array.isArray(st.platforms)) return false;
      const tpCells = _unitCells(tp);
      return st.platforms.some(ally =>
        ally && ally.owner === tp.owner && ally.id !== tp.id &&
        hasBpAbility(ally, 'tether_wall') &&
        tpCells.some(([pr, pc]) => _unitDist(ally, pr, pc) === 1)
      );
    }

    // Data-driven active ability registry for renderRadialMenu (Trap 5)
    const PLATFORM_ACTIVE_ABILITIES = [
      { id: 'blitz', abilityKey: 'shock_vanguard', label: 'Blitz Maneuver', epCost: 2, requiresAction: true, limitFlag: null, actionMode: 'blitz' },
      { id: 'mortar', abilityKey: 'shrapnel_mortar', label: 'Shrapnel Mortar', epCost: 3, requiresAction: false, limitFlag: null, actionMode: 'mortar' },
      { id: 'siphon', abilityKey: 'kinetic_siphon', label: 'Kinetic Siphon', epCost: 2, requiresAction: false, limitFlag: null, actionMode: 'kinetic_siphon', extraCheck: (p) => p.orbit.length < 8, extraReason: 'Orbit Full' },
      { id: 'obliteration', abilityKey: 'obliteration_beam', label: 'Obliteration Beam', epCost: 'shape', requiresAction: true, limitFlag: 'obliteratedThisRound', actionMode: 'obliteration_beam' },
      { id: 'pds', abilityKey: 'point_defense', label: 'Defense Swarm', epCost: 2, requiresAction: false, limitFlag: null, actionMode: 'pds' },
      { id: 'overcharge_dash', abilityKey: 'overcharge_dash', label: 'Overcharge Dash', epCost: 2, requiresAction: true, limitFlag: null, actionMode: 'overcharge_dash' },
      { id: 'phase_barrage', abilityKey: 'phase_barrage', label: 'Phase Barrage', epCost: 3, requiresAction: true, limitFlag: 'phaseBarrageUsed', actionMode: 'phase_barrage' },
      { id: 'nanite_mend', abilityKey: 'nanite_mend', label: 'Nanite Mend', epCost: 2, requiresAction: true, limitFlag: 'mendedThisRound', actionMode: 'nanite_mend' },
      { id: 'hangar_launch', abilityKey: 'hangar_launch', label: 'Hangar Launch', epCost: 3, requiresAction: true, limitFlag: 'launchUsed', actionMode: 'hangar_launch', extraCheck: (p, pl) => hasAnyHangarLaunchTarget(p, pl, G), extraReason: 'No valid ally' },
      { id: 'tractor_surge', abilityKey: 'tractor_surge', label: 'Tractor Surge', epCost: 2, requiresAction: true, limitFlag: null, actionMode: 'tractor_surge' },
      { id: 'conduit_boost', abilityKey: 'conduit_boost', label: 'Conduit Boost', epCost: 2, requiresAction: false, zeroAction: true, limitFlag: 'boostUsed', actionMode: 'conduit_boost' },
      { id: 'event_horizon', abilityKey: 'event_horizon', label: 'Event Horizon', epCost: 4, requiresAction: false, zeroAction: true, limitFlag: 'eventHorizonUsed', actionMode: 'event_horizon', extraCheck: (p, pl) => hasEventHorizonTarget(p, pl, G), extraReason: 'No enemy in 2' },
      { id: 'cataclysm_core', abilityKey: 'cataclysm_core', label: 'Cataclysm Core', epCost: 4, requiresAction: true, limitFlag: 'cataclysmUsed', actionMode: 'cataclysm_core' }
    ];

    // Displacement Engine (Batch 3): Pull or Push targetPlat 1 tile along shortest legal axis
    function displacePlatform(targetPlat, srcR, srcC, mode, state, dryRun = false) {
      const st = state || (typeof G !== 'undefined' ? G : null);
      if (!targetPlat || !st || !Array.isArray(st.platforms)) return { moved: false, reason: 'invalid' };
      if (isDisplacementImmune(targetPlat, st)) {
        return { moved: false, reason: 'gravitic_anchor' };
      }
      const ownerP = st.players[targetPlat.owner];
      const wasRiding = !!(ownerP && ownerP.hero && _unitCells(targetPlat).some(([pr, pc]) => pr === ownerP.hero.row && pc === ownerP.hero.col));
      const oppHome = targetPlat.owner === 1 ? 0 : 5;
      const curDist = _unitDist(targetPlat, srcR, srcC);
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      let bestMove = null;
      let bestMetric = curDist;
      let bestSq = mode === 'pull' ? Infinity : -1;
      for (const [dr, dc] of dirs) {
        const nr = targetPlat.row + dr, nc = targetPlat.col + dc;
        const cells = [[nr, nc]];
        if (targetPlat.shape === 'rect' && targetPlat.backRow !== undefined && targetPlat.backCol !== undefined) {
          cells.push([targetPlat.backRow + dr, targetPlat.backCol + dc]);
        }
        let legal = true;
        for (const [cr, cc] of cells) {
          if (cr < 0 || cr >= 6 || cc < 0 || cc >= 4 || cr === oppHome) { legal = false; break; }
          const occ = st.platforms.find(x => x.id !== targetPlat.id && _unitCells(x).some(([xr, xc]) => xr === cr && xc === cc));
          if (occ) { legal = false; break; }
          const enemyHero = st.players[targetPlat.owner === 1 ? 2 : 1].hero;
          if (enemyHero && enemyHero.row === cr && enemyHero.col === cc) { legal = false; break; }
          if (!wasRiding && ownerP && ownerP.hero && ownerP.hero.row === cr && ownerP.hero.col === cc) { legal = false; break; }
        }
        if (!legal) continue;
        const newDist = Math.min(...cells.map(([cr, cc]) => Math.abs(cr - srcR) + Math.abs(cc - srcC)));
        const newSq = Math.min(...cells.map(([cr, cc]) => (cr - srcR) * (cr - srcR) + (cc - srcC) * (cc - srcC)));
        if (mode === 'pull' && (newDist < bestMetric || (newDist === bestMetric && bestMove && newSq < bestSq))) {
          bestMetric = newDist;
          bestSq = newSq;
          bestMove = { dr, dc, nr, nc };
        } else if (mode === 'push' && (newDist > bestMetric || (newDist === bestMetric && bestMove && newSq > bestSq))) {
          bestMetric = newDist;
          bestSq = newSq;
          bestMove = { dr, dc, nr, nc };
        }
      }
      if (!bestMove) return { moved: false, reason: 'blocked' };
      if (dryRun) return { moved: true, r: targetPlat.row + bestMove.dr, c: targetPlat.col + bestMove.dc };
      targetPlat.row += bestMove.dr;
      targetPlat.col += bestMove.dc;
      if (targetPlat.shape === 'rect' && targetPlat.backRow !== undefined && targetPlat.backCol !== undefined) {
        targetPlat.backRow += bestMove.dr;
        targetPlat.backCol += bestMove.dc;
      }
      if (wasRiding) {
        ownerP.hero.row += bestMove.dr;
        ownerP.hero.col += bestMove.dc;
      }
      return { moved: true, r: targetPlat.row, c: targetPlat.col };
    }

    // Batch 3: Refraction Catch (Prism Intercept) reaction helper
    function tryRefractionCatch(defender, targetPlat, incomingDmg, isRangedOrThrow, state) {
      const st = state || (typeof G !== 'undefined' ? G : null);
      if (!st || !defender || !targetPlat || !isRangedOrThrow || incomingDmg <= 0) return incomingDmg;
      if (st.reactionsLocked || defender.energyPool < 1) return incomingDmg;
      const catcher = st.platforms.find(ally =>
        ally.owner === defender.id && ally.id !== targetPlat.id &&
        hasBpAbility(ally, 'refraction_catch') && !ally.refractionUsed &&
        _unitCells(targetPlat).some(([pr, pc]) => _unitDist(ally, pr, pc) === 1)
      );
      if (!catcher) return incomingDmg;
      catcher.refractionUsed = true;
      if (typeof spendEP === 'function' && st === G) spendEP(defender, 1);
      else { defender.energyPool -= 1; defender.energyBank += 1; }
      const reduced = Math.max(0, incomingDmg - 2);
      if (typeof addLog === 'function' && st === G) {
        addLog(`Refraction Catch (1 EP): ${catcher.name} intercepts ranged hit on ${targetPlat.name} (-2 dmg → ${reduced})!`, 'text-cyan-300 font-bold');
      }
      if (typeof SFX !== 'undefined' && SFX.play && st === G) SFX.play('refraction_catch');
      if (typeof CombatFX !== 'undefined' && CombatFX.playRefractionCatch && st === G) {
        CombatFX.playRefractionCatch(catcher, targetPlat.row, targetPlat.col);
      }
      if (typeof spawnCombatFloat === 'function' && st === G) {
        spawnCombatFloat(targetPlat.row, targetPlat.col, 'REFRACT -2', 'def', 90);
      }
      return reduced;
    }

    function getEffectiveNodeDist(p, nr, nc, state) {
      let best = spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
      const st = state || (typeof G !== 'undefined' ? G : null);
      if (st && Array.isArray(st.platforms)) {
        for (const ally of st.platforms) {
          if (ally && ally.owner === p.id && hasBpAbility(ally, 'psychic_relay')) {
            const rd = Math.max(0, spaceToNodeDist(ally.row, ally.col, nr, nc) - 1);
            if (rd < best) best = rd;
          }
        }
      }
      return best;
    }

    const DECK_COPY_CAP = { circle: 3, square: 2, rect: 1 };
    function getBlueprintCopyCap(bpOrShape) {
      const sh = typeof bpOrShape === 'string' ? bpOrShape : (bpOrShape && bpOrShape.shape);
      return DECK_COPY_CAP[sh] || 3;
    }

    const AI_ARCHETYPE_DECKS = {
      swarm_99: { conduit_wisp: 1, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 1, twin_needle: 3, aegis_battery: 1, arc_harrier: 3, longshot: 2, phalanx: 2, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, siege_sentinel: 1, dreadnought: 1, tectonic_sovereign: 1 },
      midrange_99: { vanguard: 3, kinetic_striker: 3, twin_needle: 3, aegis_battery: 3, longshot: 3, phalanx: 3, bastion_pylon: 1, shock_vanguard: 2, apex: 2, volt_skirmisher: 1, siege_sentinel: 2, dreadnought: 1, tectonic_sovereign: 1 },
      apex_99: { vanguard: 3, aegis_battery: 3, longshot: 2, phalanx: 3, pulse_medic: 1, shock_vanguard: 1, apex: 2, siege_sentinel: 1, rampart_carrier: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1 },
      iron_aegis_99: { conduit_wisp: 3, prism_weaver: 1, aegis_battery: 1, null_beacon: 1, longshot: 1, phalanx: 1, pulse_medic: 3, bastion_pylon: 2, bastion_breaker: 2, apex: 1, grav_puller: 1, mag_warden: 2, orbit_shredder: 1, rampart_carrier: 1, dreadnought: 1, astral_citadel: 1, leviathan: 1 },
      volt_swarm_99: { conduit_wisp: 3, pulse_relay: 3, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, twin_needle: 3, arc_harrier: 3, prism_intercept: 3, bastion_breaker: 1, shock_vanguard: 2, volt_skirmisher: 2, orbit_shredder: 2, rampart_carrier: 1, monolith_carrier: 1, vortex_cruiser: 1 },
      relay_control_99: { conduit_wisp: 1, pulse_relay: 3, prism_weaver: 3, siphon_mote: 3, aegis_battery: 2, null_beacon: 3, prism_intercept: 2, relay_beacon: 3, longshot: 1, pulse_medic: 1, bastion_pylon: 1, grav_puller: 1, mag_warden: 1, rift_artillery: 2, rampart_carrier: 1, monolith_carrier: 1, singularity_ark: 1 },
      apex_singularity_99: { conduit_wisp: 3, pulse_relay: 3, siphon_mote: 1, prism_intercept: 3, relay_beacon: 1, bastion_pylon: 1, grav_puller: 2, mag_warden: 2, overclock_forge: 2, dreadnought: 1, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, omega_behemoth: 1, singularity_ark: 1 }
    };

    const STARTER_DECK_99 = {
      vanguard: 3, twin_needle: 3, kinetic_striker: 3, aegis_battery: 3, phalanx: 3, longshot: 3,
      shock_vanguard: 2, apex: 2, siege_sentinel: 2,
      dreadnought: 1, tectonic_sovereign: 1, leviathan: 1
    };

    const ALPHATRON_DECK_99 = {
      vanguard: 3, kinetic_striker: 3, prism_intercept: 3, aegis_battery: 3,
      longshot: 2, phalanx: 2, twin_needle: 1, shock_vanguard: 2, apex: 2,
      siege_sentinel: 2, orbit_shredder: 1, bastion_pylon: 1, dreadnought: 1, leviathan: 1
    };

    // Canonical signature 99-star decklists for all 64 named AI personalities
    // (32 Campaign AI_PERSONALITIES + 32 ELITE_32_PERSONALITIES). Baseline agents always use STARTER_DECK_99.
    const AI_PERSONALITY_DECKS = {
      alphatron: ALPHATRON_DECK_99,
      pip_vance: { conduit_wisp: 3, pulse_relay: 2, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, twin_needle: 3, aegis_battery: 2, arc_harrier: 3, longshot: 2, phalanx: 2, shock_vanguard: 2, apex: 1, volt_skirmisher: 2, orbit_shredder: 1, rampart_carrier: 1, tectonic_sovereign: 1 },
      mira_stone: { prism_weaver: 1, aegis_battery: 3, prism_intercept: 3, longshot: 3, phalanx: 1, pulse_medic: 3, bastion_pylon: 2, shock_vanguard: 2, apex: 2, grav_puller: 1, mag_warden: 2, siege_sentinel: 1, dreadnought: 1 },
      toby_cruz: { conduit_wisp: 2, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, siphon_mote: 1, twin_needle: 3, arc_harrier: 3, longshot: 1, phalanx: 2, bastion_breaker: 1, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, orbit_shredder: 2, tectonic_sovereign: 1 },
      sgt_rook: { conduit_wisp: 1, twin_needle: 1, aegis_battery: 3, longshot: 3, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, shock_vanguard: 1, apex: 1, mag_warden: 2, siege_sentinel: 2, dreadnought: 1, leviathan: 1 },
      kira_sol: { conduit_wisp: 3, kinetic_striker: 2, twin_needle: 2, bastion_breaker: 2, shock_vanguard: 2, apex: 2, volt_skirmisher: 1, siege_sentinel: 2, orbit_shredder: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1 },
      dorian_hale: { pulse_relay: 3, prism_weaver: 1, twin_needle: 2, aegis_battery: 3, prism_intercept: 1, relay_beacon: 3, longshot: 3, pulse_medic: 3, grav_puller: 1, mag_warden: 1, rift_artillery: 2, siege_sentinel: 2, rampart_carrier: 1, dreadnought: 1 },
      nyx_vellum: { pulse_relay: 2, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 3, twin_needle: 2, aegis_battery: 2, relay_beacon: 3, longshot: 3, shock_vanguard: 1, apex: 1, grav_puller: 2, volt_skirmisher: 1, rift_artillery: 1, siege_sentinel: 2, monolith_carrier: 1 },
      warden_vale: { conduit_wisp: 1, chrono_skiff: 1, prism_weaver: 1, aegis_battery: 3, null_beacon: 2, prism_intercept: 3, longshot: 3, phalanx: 2, pulse_medic: 3, bastion_pylon: 2, mag_warden: 2, dreadnought: 1, astral_citadel: 1, leviathan: 1 },
      vex_kael: { pulse_relay: 1, prism_weaver: 3, siphon_mote: 2, aegis_battery: 2, null_beacon: 3, prism_intercept: 2, relay_beacon: 3, longshot: 1, pulse_medic: 1, bastion_pylon: 2, grav_puller: 2, mag_warden: 2, rift_artillery: 2, siege_sentinel: 1, monolith_carrier: 1 },
      zane_blitz: { conduit_wisp: 3, chrono_skiff: 2, kinetic_striker: 2, twin_needle: 1, arc_harrier: 2, bastion_breaker: 2, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1, omega_behemoth: 1 },
      sora_takahashi: { vanguard: 1, chrono_skiff: 3, aegis_battery: 2, prism_intercept: 3, longshot: 1, phalanx: 2, pulse_medic: 3, bastion_pylon: 1, apex: 2, mag_warden: 1, siege_sentinel: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1 },
      lyra_mote: { conduit_wisp: 3, pulse_relay: 3, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, siphon_mote: 1, twin_needle: 3, aegis_battery: 1, arc_harrier: 3, null_beacon: 1, prism_intercept: 1, longshot: 1, phalanx: 2, pulse_medic: 1, shock_vanguard: 2, volt_skirmisher: 2, rampart_carrier: 1, monolith_carrier: 1, tectonic_sovereign: 1 },
      cmdr_vance: { kinetic_striker: 2, aegis_battery: 3, null_beacon: 3, prism_intercept: 1, longshot: 2, phalanx: 2, pulse_medic: 3, bastion_pylon: 2, bastion_breaker: 2, shock_vanguard: 1, mag_warden: 2, siege_sentinel: 2, dreadnought: 1 },
      orin_locke: { conduit_wisp: 3, pulse_relay: 3, prism_weaver: 3, siphon_mote: 3, aegis_battery: 2, arc_harrier: 1, null_beacon: 3, prism_intercept: 2, relay_beacon: 3, pulse_medic: 2, bastion_pylon: 1, grav_puller: 1, mag_warden: 1, rampart_carrier: 1, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      cassian_mercer: { pulse_relay: 1, chrono_skiff: 3, kinetic_striker: 3, twin_needle: 2, arc_harrier: 3, longshot: 1, bastion_breaker: 2, shock_vanguard: 2, apex: 1, grav_puller: 2, volt_skirmisher: 2, orbit_shredder: 2, tectonic_sovereign: 1, vortex_cruiser: 1 },
      helena_cross: { conduit_wisp: 1, aegis_battery: 1, null_beacon: 1, prism_intercept: 1, longshot: 1, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, apex: 1, grav_puller: 1, mag_warden: 2, overclock_forge: 1, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1 },
      jett_rao: { chrono_skiff: 2, kinetic_striker: 1, prism_intercept: 3, bastion_breaker: 1, shock_vanguard: 2, apex: 2, overclock_forge: 2, siege_sentinel: 1, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1, omega_behemoth: 1 },
      gen_malakor: { conduit_wisp: 3, null_beacon: 3, phalanx: 1, bastion_breaker: 2, shock_vanguard: 1, apex: 2, overclock_forge: 2, siege_sentinel: 2, orbit_shredder: 1, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1, omega_behemoth: 1 },
      archon_sterling: { pulse_relay: 3, chrono_skiff: 2, prism_weaver: 3, siphon_mote: 2, aegis_battery: 1, relay_beacon: 3, longshot: 3, overclock_forge: 2, rift_artillery: 2, siege_sentinel: 2, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      vespera_null: { chrono_skiff: 3, kinetic_striker: 1, siphon_mote: 3, twin_needle: 1, arc_harrier: 3, null_beacon: 3, bastion_breaker: 1, shock_vanguard: 1, apex: 2, volt_skirmisher: 2, orbit_shredder: 2, tectonic_sovereign: 1, vortex_cruiser: 1, omega_behemoth: 1 },
      krag_thorne: { pulse_relay: 1, siphon_mote: 1, aegis_battery: 2, null_beacon: 1, prism_intercept: 3, longshot: 1, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, grav_puller: 1, mag_warden: 2, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1 },
      riven_soren: { conduit_wisp: 3, pulse_relay: 3, chrono_skiff: 2, kinetic_striker: 1, prism_weaver: 3, siphon_mote: 3, twin_needle: 1, arc_harrier: 3, relay_beacon: 3, longshot: 1, volt_skirmisher: 1, overclock_forge: 2, orbit_shredder: 1, rampart_carrier: 1, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      gt_lyra: { chrono_skiff: 3, null_beacon: 1, prism_intercept: 3, longshot: 1, pulse_medic: 3, bastion_pylon: 1, mag_warden: 1, overclock_forge: 2, orbit_shredder: 1, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, singularity_ark: 1 },
      sable_vane: { siphon_mote: 3, aegis_battery: 1, prism_intercept: 3, longshot: 2, pulse_medic: 3, bastion_pylon: 1, apex: 1, mag_warden: 1, siege_sentinel: 2, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, singularity_ark: 1 },
      moros_krell: { siphon_mote: 3, null_beacon: 3, longshot: 1, phalanx: 1, pulse_medic: 1, bastion_breaker: 1, shock_vanguard: 1, apex: 2, overclock_forge: 1, siege_sentinel: 2, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, omega_behemoth: 1 },
      echo_9: { pulse_relay: 3, prism_weaver: 3, siphon_mote: 3, aegis_battery: 1, null_beacon: 3, prism_intercept: 3, relay_beacon: 3, longshot: 1, pulse_medic: 1, bastion_pylon: 1, grav_puller: 2, mag_warden: 1, rift_artillery: 1, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      marshal_kaine: { pulse_relay: 3, prism_weaver: 2, siphon_mote: 1, aegis_battery: 2, prism_intercept: 3, relay_beacon: 3, longshot: 1, bastion_pylon: 1, grav_puller: 2, overclock_forge: 1, rift_artillery: 2, siege_sentinel: 1, vortex_cruiser: 1, omega_behemoth: 1, singularity_ark: 1 },
      aurelius_prime: { twin_needle: 1, prism_intercept: 3, relay_beacon: 1, bastion_breaker: 2, shock_vanguard: 1, apex: 2, volt_skirmisher: 2, overclock_forge: 2, siege_sentinel: 1, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1 },
      lady_isolde: { aegis_battery: 2, prism_intercept: 3, longshot: 2, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, bastion_breaker: 2, mag_warden: 2, siege_sentinel: 1, dreadnought: 1, astral_citadel: 1, leviathan: 1 },
      apex_vector: { conduit_wisp: 3, vanguard: 1, chrono_skiff: 3, kinetic_striker: 1, twin_needle: 2, arc_harrier: 2, apex: 1, orbit_shredder: 1, rampart_carrier: 1, dreadnought: 1, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      sovereign_zero: { conduit_wisp: 1, pulse_relay: 3, null_beacon: 3, relay_beacon: 1, pulse_medic: 1, bastion_pylon: 2, apex: 1, grav_puller: 2, mag_warden: 2, overclock_forge: 2, orbit_shredder: 2, dreadnought: 1, vortex_cruiser: 1, singularity_ark: 1 },
      telepa_architect: { conduit_wisp: 1, pulse_relay: 1, prism_weaver: 1, prism_intercept: 3, relay_beacon: 1, longshot: 1, pulse_medic: 3, bastion_pylon: 1, mag_warden: 1, overclock_forge: 2, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      vanguard_kestrel: { chrono_skiff: 2, kinetic_striker: 2, twin_needle: 2, arc_harrier: 3, bastion_pylon: 1, bastion_breaker: 2, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, overclock_forge: 1, siege_sentinel: 2, orbit_shredder: 2, tectonic_sovereign: 1 },
      citadel_brennan: { conduit_wisp: 3, pulse_relay: 1, siphon_mote: 3, aegis_battery: 1, null_beacon: 3, prism_intercept: 2, phalanx: 1, pulse_medic: 2, bastion_pylon: 2, mag_warden: 2, rampart_carrier: 1, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, singularity_ark: 1 },
      hex_marlowe: { pulse_relay: 3, chrono_skiff: 3, prism_weaver: 3, siphon_mote: 1, aegis_battery: 1, null_beacon: 1, prism_intercept: 3, relay_beacon: 3, longshot: 2, grav_puller: 2, mag_warden: 1, rift_artillery: 1, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, singularity_ark: 1 },
      iron_valkyrie: { pulse_relay: 3, aegis_battery: 3, prism_intercept: 1, longshot: 1, phalanx: 1, pulse_medic: 2, bastion_pylon: 2, bastion_breaker: 2, apex: 1, grav_puller: 1, mag_warden: 2, rift_artillery: 2, siege_sentinel: 1, astral_citadel: 1, leviathan: 1 },
      siege_dax: { conduit_wisp: 3, pulse_relay: 2, arc_harrier: 1, longshot: 1, bastion_breaker: 2, apex: 1, volt_skirmisher: 1, rift_artillery: 1, siege_sentinel: 2, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, vortex_cruiser: 1, leviathan: 1, omega_behemoth: 1 },
      wraith_sato: { pulse_relay: 3, vanguard: 1, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 3, siphon_mote: 1, twin_needle: 1, aegis_battery: 3, arc_harrier: 1, prism_intercept: 2, relay_beacon: 3, longshot: 3, shock_vanguard: 1, rift_artillery: 2, siege_sentinel: 2, monolith_carrier: 1 },
      brood_vespa: { conduit_wisp: 3, pulse_relay: 3, vanguard: 3, chrono_skiff: 2, kinetic_striker: 3, prism_weaver: 2, siphon_mote: 3, twin_needle: 3, arc_harrier: 3, relay_beacon: 3, overclock_forge: 2, rampart_carrier: 1, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, singularity_ark: 1 },
      master_orion: { conduit_wisp: 1, pulse_relay: 3, prism_weaver: 3, siphon_mote: 1, null_beacon: 1, prism_intercept: 3, relay_beacon: 2, longshot: 1, bastion_pylon: 1, grav_puller: 2, mag_warden: 1, overclock_forge: 2, rift_artillery: 1, orbit_shredder: 1, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      obsidian_kane: { siphon_mote: 3, aegis_battery: 1, null_beacon: 3, prism_intercept: 1, phalanx: 1, pulse_medic: 3, bastion_pylon: 1, apex: 1, mag_warden: 1, overclock_forge: 1, orbit_shredder: 2, dreadnought: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1 },
      razor_talia: { conduit_wisp: 1, vanguard: 1, chrono_skiff: 1, kinetic_striker: 3, twin_needle: 1, arc_harrier: 3, bastion_breaker: 2, shock_vanguard: 1, apex: 2, volt_skirmisher: 1, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, vortex_cruiser: 1, leviathan: 1, omega_behemoth: 1 },
      null_seraph: { conduit_wisp: 2, pulse_relay: 3, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 1, siphon_mote: 3, twin_needle: 3, aegis_battery: 1, arc_harrier: 3, relay_beacon: 2, longshot: 1, shock_vanguard: 2, volt_skirmisher: 1, siege_sentinel: 2, rampart_carrier: 1, monolith_carrier: 1, tectonic_sovereign: 1 },
      anubis_grid: { conduit_wisp: 3, aegis_battery: 3, null_beacon: 1, prism_intercept: 3, longshot: 2, phalanx: 2, pulse_medic: 3, bastion_pylon: 2, grav_puller: 1, mag_warden: 2, rift_artillery: 1, siege_sentinel: 1, dreadnought: 1, leviathan: 1 },
      cinder_forge: { conduit_wisp: 3, pulse_relay: 3, vanguard: 1, phalanx: 1, bastion_breaker: 1, shock_vanguard: 2, apex: 2, overclock_forge: 2, orbit_shredder: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      echo_shrike: { conduit_wisp: 3, pulse_relay: 2, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, siphon_mote: 3, twin_needle: 3, arc_harrier: 3, phalanx: 1, bastion_breaker: 1, shock_vanguard: 2, volt_skirmisher: 2, orbit_shredder: 2, rampart_carrier: 1, monolith_carrier: 1, tectonic_sovereign: 1 },
      kaleidoscope_ix: { pulse_relay: 1, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 3, siphon_mote: 1, twin_needle: 1, arc_harrier: 1, relay_beacon: 2, apex: 1, grav_puller: 2, volt_skirmisher: 2, overclock_forge: 1, orbit_shredder: 2, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      warden_erebus: { conduit_wisp: 1, aegis_battery: 2, null_beacon: 1, prism_intercept: 3, longshot: 1, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, mag_warden: 2, orbit_shredder: 2, dreadnought: 1, astral_citadel: 1, leviathan: 1 },
      solaris_monarch: { conduit_wisp: 2, chrono_skiff: 3, arc_harrier: 2, prism_intercept: 3, bastion_breaker: 1, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, orbit_shredder: 2, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1, omega_behemoth: 1 },
      aegis_valerian: { prism_weaver: 1, siphon_mote: 1, aegis_battery: 3, null_beacon: 2, prism_intercept: 2, longshot: 3, phalanx: 3, pulse_medic: 3, bastion_pylon: 2, grav_puller: 1, mag_warden: 2, rampart_carrier: 1, dreadnought: 1, monolith_carrier: 1 },
      kronos_engine: { conduit_wisp: 3, pulse_relay: 3, siphon_mote: 3, relay_beacon: 3, pulse_medic: 1, bastion_pylon: 1, grav_puller: 1, mag_warden: 1, overclock_forge: 2, rampart_carrier: 1, dreadnought: 1, monolith_carrier: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, singularity_ark: 1 },
      phantom_meridian: { pulse_relay: 3, chrono_skiff: 1, prism_weaver: 3, siphon_mote: 3, aegis_battery: 1, null_beacon: 3, prism_intercept: 1, relay_beacon: 3, longshot: 1, bastion_pylon: 1, grav_puller: 1, mag_warden: 1, overclock_forge: 1, rift_artillery: 2, orbit_shredder: 2, singularity_ark: 1 },
      lattice_prime: { pulse_relay: 1, prism_weaver: 3, siphon_mote: 2, aegis_battery: 1, null_beacon: 1, relay_beacon: 3, longshot: 1, bastion_pylon: 1, grav_puller: 2, mag_warden: 1, volt_skirmisher: 2, overclock_forge: 1, rift_artillery: 2, orbit_shredder: 1, vortex_cruiser: 1, singularity_ark: 1 },
      bastion_omega: { conduit_wisp: 3, pulse_relay: 3, prism_intercept: 1, relay_beacon: 1, pulse_medic: 3, bastion_pylon: 2, apex: 1, mag_warden: 1, overclock_forge: 2, orbit_shredder: 1, dreadnought: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      hive_sovereign: { conduit_wisp: 2, vanguard: 3, chrono_skiff: 3, kinetic_striker: 3, prism_weaver: 1, twin_needle: 3, arc_harrier: 3, shock_vanguard: 2, apex: 2, volt_skirmisher: 2, siege_sentinel: 1, orbit_shredder: 1, rampart_carrier: 1, dreadnought: 1, monolith_carrier: 1, tectonic_sovereign: 1 },
      gm_celestia: { conduit_wisp: 1, pulse_relay: 3, vanguard: 1, prism_weaver: 3, siphon_mote: 2, aegis_battery: 1, relay_beacon: 3, longshot: 3, grav_puller: 2, overclock_forge: 1, rift_artillery: 1, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, omega_behemoth: 1, singularity_ark: 1 },
      apex_helios: { chrono_skiff: 2, kinetic_striker: 1, arc_harrier: 1, prism_intercept: 3, bastion_breaker: 2, apex: 2, overclock_forge: 2, siege_sentinel: 1, orbit_shredder: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1 },
      apex_nemesis: { chrono_skiff: 2, prism_weaver: 1, siphon_mote: 3, arc_harrier: 1, null_beacon: 3, prism_intercept: 3, pulse_medic: 1, bastion_breaker: 2, grav_puller: 1, volt_skirmisher: 2, orbit_shredder: 2, vortex_cruiser: 1, omega_behemoth: 1, singularity_ark: 1 },
      apex_colossus: { conduit_wisp: 3, pulse_relay: 1, phalanx: 3, bastion_pylon: 1, apex: 2, overclock_forge: 2, siege_sentinel: 1, rampart_carrier: 1, dreadnought: 1, tectonic_sovereign: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      apex_nyx: { pulse_relay: 3, vanguard: 1, chrono_skiff: 3, kinetic_striker: 3, twin_needle: 2, arc_harrier: 2, null_beacon: 3, shock_vanguard: 1, apex: 2, volt_skirmisher: 1, orbit_shredder: 2, tectonic_sovereign: 1, vortex_cruiser: 1, leviathan: 1, omega_behemoth: 1 },
      apex_bulwark: { conduit_wisp: 3, pulse_relay: 3, aegis_battery: 3, longshot: 2, phalanx: 1, pulse_medic: 1, bastion_pylon: 2, shock_vanguard: 1, apex: 1, mag_warden: 1, rift_artillery: 1, siege_sentinel: 2, dreadnought: 1, tectonic_sovereign: 1, leviathan: 1, omega_behemoth: 1 },
      apex_aegis: { conduit_wisp: 2, prism_weaver: 1, siphon_mote: 1, aegis_battery: 1, null_beacon: 3, prism_intercept: 3, relay_beacon: 1, longshot: 1, pulse_medic: 3, rift_artillery: 1, monolith_carrier: 1, vortex_cruiser: 1, astral_citadel: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 },
      apex_legion: { conduit_wisp: 2, pulse_relay: 2, vanguard: 3, chrono_skiff: 3, kinetic_striker: 1, twin_needle: 1, arc_harrier: 3, bastion_breaker: 1, shock_vanguard: 2, apex: 1, volt_skirmisher: 2, overclock_forge: 2, orbit_shredder: 1, rampart_carrier: 1, monolith_carrier: 1, vortex_cruiser: 1, singularity_ark: 1 },
      omega_architect: { conduit_wisp: 1, pulse_relay: 1, siphon_mote: 3, relay_beacon: 3, apex: 2, overclock_forge: 2, orbit_shredder: 2, monolith_carrier: 1, tectonic_sovereign: 1, vortex_cruiser: 1, leviathan: 1, omega_behemoth: 1, singularity_ark: 1 }
    };

    const AI_ARCHETYPE_LABEL_MAP = {
      swarm_commander: 'Swarm',
      shield_wall: 'Shield Wall',
      iron_turtle: 'Iron Turtle',
      rect_rusher: 'Rect Rush',
      ace_pilot: 'Ace Pilot',
      duelist_gambler: 'Duelist',
      telepa_sniper: 'Sniper',
      remote_puppeteer: 'Puppeteer',
      assassin_diver: 'Assassin',
      flank_harasser: 'Flank',
      ep_strangler: 'EP Control',
      orb_reaper: 'Orb Control',
      pattern_weaver: 'Weaver',
      blueprint_architect: 'Architect'
    };

    function getDeckMapForPersonality(personality) {
      const pid = (personality && typeof personality === 'object') ? personality.id : (typeof personality === 'string' ? personality : null);
      if (pid && Object.prototype.hasOwnProperty.call(AI_PERSONALITY_DECKS, pid)) {
        return AI_PERSONALITY_DECKS[pid];
      }
      return STARTER_DECK_99;
    }

    function getDeckSummaryForPersonality(personality) {
      const persObj = (typeof personality === 'string' && typeof getPersonalityById === 'function') ? getPersonalityById(personality) : (personality && typeof personality === 'object' ? personality : null);
      const pid = persObj ? persObj.id : (typeof personality === 'string' ? personality : null);
      const isCustom = !!(pid && Object.prototype.hasOwnProperty.call(AI_PERSONALITY_DECKS, pid));
      const deckMap = isCustom ? AI_PERSONALITY_DECKS[pid] : STARTER_DECK_99;
      const byId = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
      let cards = 0, stars = 0;
      const topUnits = [];
      for (const [bpId, qty] of Object.entries(deckMap)) {
        const bp = byId.get(bpId);
        const q = Math.max(0, Math.floor(Number(qty) || 0));
        if (!bp || q <= 0) continue;
        cards += q;
        stars += (Number(bp.stars) || 0) * q;
        topUnits.push({ id: bpId, name: bp.name, qty: q, stars: bp.stars, shape: bp.shape });
      }
      topUnits.sort((a, b) => (b.qty * b.stars) - (a.qty * a.stars));
      const archLabel = isCustom ? (AI_ARCHETYPE_LABEL_MAP[persObj?.archetype] || (persObj?.archetype ? String(persObj.archetype).replace(/_/g, ' ') : 'Signature')) : 'Starter';
      return { isCustom, pid, cards, stars, archLabel, deckMap, topUnits };
    }

    window.showAIDecklistModal = function(personalityId, fallbackName = 'AI Decklist') {
      if (typeof showModal !== 'function') return;
      const pers = (personalityId && typeof getPersonalityById === 'function') ? getPersonalityById(personalityId) : null;
      const sum = getDeckSummaryForPersonality(pers || personalityId);
      const escH = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const title = pers ? pers.name : (fallbackName || 'Starter 99★');
      const tierLabel = pers && pers.tier ? String(pers.tier).replace(/_/g, ' ').toUpperCase() : 'BASELINE';
      const byId = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
      const groups = { circle: [], square: [], rect: [] };
      for (const [bpId, qty] of Object.entries(sum.deckMap)) {
        const bp = byId.get(bpId);
        if (!bp || qty <= 0) continue;
        const bucket = groups[bp.shape] || groups.circle;
        bucket.push({ name: bp.name, qty, stars: bp.stars, subtotal: qty * bp.stars });
      }
      const renderGroup = (label, colorCls, arr) => {
        if (!arr.length) return '';
        const gCards = arr.reduce((a, b) => a + b.qty, 0);
        const gStars = arr.reduce((a, b) => a + b.subtotal, 0);
        const rows = arr.sort((a, b) => a.stars - b.stars).map(u => `
          <div class="aaa-scout-row">
            <span class="text-slate-100 font-bold"><span class="mono text-cyan-300 font-black mr-1.5">${u.qty}×</span>${escH(u.name.replace(/\s*\([^)]*\)/, ''))}</span>
            <span class="mono text-[11px] font-extrabold text-amber-300 shrink-0">${u.stars}★ <span class="text-slate-500 font-semibold">(${u.subtotal}★)</span></span>
          </div>`).join('');
        return `<div class="space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-black uppercase tracking-widest px-1 ${colorCls}">
            <span>${label} (${gCards})</span><span class="mono">${gStars}★</span>
          </div>${rows}</div>`;
      };
      const html = `
        <div class="space-y-3">
          <div class="aaa-modal-header">
            <div class="min-w-0">
              <div class="aaa-duel-badge cyan mb-1">Deck Scout Intel &bull; ${escH(tierLabel)}</div>
              <h3 class="text-lg font-black text-white tracking-wide">${escH(title)}</h3>
              <div class="text-[10.5px] font-bold uppercase tracking-wider text-cyan-300/80">${escH(sum.archLabel)} Archetype</div>
              ${pers && pers.bio ? `<p class="text-[11px] text-slate-400 mt-1 leading-snug">${escH(pers.bio)}</p>` : ''}
            </div>
            <div class="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-amber-500/35 text-right shrink-0 shadow-inner">
              <div class="mono text-base font-black text-amber-300 leading-none">${sum.stars}★</div>
              <div class="text-[9.5px] text-slate-400 font-bold uppercase tracking-wider mt-1">${sum.cards} Cards</div>
            </div>
          </div>
          <div class="space-y-3 max-h-72 overflow-y-auto scrollbar-thin pr-1">
            ${renderGroup('Circles', 'text-sky-300', groups.circle)}
            ${renderGroup('Squares', 'text-emerald-300', groups.square)}
            ${renderGroup('Rectangles', 'text-amber-300', groups.rect)}
          </div>
          <div class="flex justify-end pt-2.5 border-t border-slate-800/80">
            <button type="button" onclick="if(typeof closeModal==='function')closeModal()" class="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600/80 text-slate-100 text-xs font-extrabold uppercase tracking-wider cursor-pointer">Close Intel</button>
          </div>
        </div>`;
      showModal(html, { forceOverride: true });
    };
    if (typeof document !== 'undefined' && !window.__tdDeckModalDelegated) {
      window.__tdDeckModalDelegated = true;
      document.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-deck-pid]') : null;
        if (!btn) return;
        e.stopPropagation();
        const rawPid = btn.getAttribute('data-deck-pid');
        const pid = (rawPid && rawPid !== 'null' && rawPid !== 'undefined') ? rawPid : null;
        const fb = btn.getAttribute('data-deck-fallback') || 'AI Decklist';
        if (typeof window.showAIDecklistModal === 'function') {
          window.showAIDecklistModal(pid, fb);
        }
      });
    }

    const SHAPE_COST = { circle: 1, square: 2, rect: 3 };
    const SHAPE_MAX_ACTIONS = { circle: 1, square: 2, rect: 3 };
    const SHAPE_STONES = { circle: 1, square: 2, rect: 3 };
    const SHAPE_PILOT_REQ = { circle: 1, square: 2, rect: 3 };

    // Audio Synthesizer (Web Audio API) + 8-Bit E-Minor Rock/Classical BGM
    // =========================================================================
    //  ENGINE BRIDGE (Phase 2 Cleanup — Decouples Core Rules from DOM & Audio)
    // =========================================================================
    const EngineBridge = {
      headless: typeof document === 'undefined',
      events: [],
      emit(type, payload, meta) {
        if (this.headless) {
          const evt = meta !== undefined ? { type, payload, meta } : { type, payload };
          this.events.push(evt);
          if (this.events.length > 200) this.events.shift();
        }
      },
      setThinkingStatus(text) {
        this.emit('thinking', text);
        if (this.headless) return;
        const indEl = document.getElementById('turnIndicator');
        if (!indEl) return;
        if (text) {
          indEl.textContent = text;
        } else if (typeof G !== 'undefined' && G && G.players) {
          indEl.textContent = G.winner
            ? (G.winner.pid === 0 ? 'Match Draw!' : `${G.players[G.winner.pid].name} Wins!`)
            : (G.players[G.activePlayer] ? `${G.players[G.activePlayer].name}'s Turn` : '');
        }
      }
    };


;

    function d(sides) { return Math.floor(Math.random() * sides) + 1; }
    function shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    // Distance formula per rules: orthogonal = 1, diagonal = 2 (Manhattan distance!)
    function boardDist(r1, c1, r2, c2) {
      return Math.abs(r1 - r2) + Math.abs(c1 - c2);
    }

    // Distance from a board space (r, c) to a corner node (nr, nc)
    // Space (r,c) has corners (r,c), (r,c+1), (r+1,c), (r+1,c+1) -> distance 0!
    function spaceToNodeDist(sr, sc, nr, nc) {
      const dr = nr < sr ? (sr - nr) : (nr > sr + 1 ? nr - (sr + 1) : 0);
      const dc = nc < sc ? (sc - nc) : (nc > sc + 1 ? nc - (sc + 1) : 0);
      return dr + dc;
    }

    function spaceNodes(sr, sc) {
      return [
        [sr, sc], [sr, sc + 1],
        [sr + 1, sc], [sr + 1, sc + 1]
      ];
    }
    // Centralized UI / runtime overlay state (replaces ad-hoc inline display & global flags)
    const UIState = window.UIState = window.UIState || {
      labOpen: false,
      fxPaused: false,
      introPaused: false,
      testCustomDeckForP1: false
    };
    if (typeof UIState.introPaused !== 'boolean') UIState.introPaused = false;
    window.tdReleaseIntroPause = () => {
      UIState.introPaused = false;
      if (typeof renderGuidedOverlay === 'function') renderGuidedOverlay();
      if (typeof G !== 'undefined' && G && !G.winner && !UIState.menuPaused && typeof maybeTriggerAI === 'function') {
        maybeTriggerAI(false);
      }
    };
    window.tdSetLabOpen = (open) => {
      UIState.labOpen = !!open;
      const el = document.getElementById('tdLabOverlay');
      if (el) {
        el.classList.toggle('is-open', UIState.labOpen);
        if (UIState.labOpen && window.tdFocusTrap) window.tdFocusTrap.activate(el);
        else if (!UIState.labOpen && window.tdFocusTrap) window.tdFocusTrap.restore();
      }
    };
    // Accessible modal focus trap & restoration controller
    const tdFocusTrap = window.tdFocusTrap = {
      _prevEl: null,
      _getFocusable(root) {
        if (!root) return [];
        return Array.from(root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
          .filter(el => el.offsetParent !== null || el === document.activeElement);
      },
      _activeRoot() {
        const lab = document.getElementById('tdLabOverlay');
        if (lab && lab.classList.contains('is-open')) return lab;
        const mb = document.getElementById('modalBackdrop');
        if (mb && !mb.classList.contains('hidden')) return mb;
        return null;
      },
      activate(root) {
        if (!this._prevEl && document.activeElement && document.activeElement !== document.body) {
          this._prevEl = document.activeElement;
        }
        const f = this._getFocusable(root);
        if (f.length > 0 && (!root || !root.contains(document.activeElement))) {
          setTimeout(() => { try { f[0].focus(); } catch (e) {} }, 0);
        }
      },
      restore() {
        if (this._activeRoot()) return;
        const el = this._prevEl;
        this._prevEl = null;
        if (el && el.isConnected && typeof el.focus === 'function') {
          setTimeout(() => { try { el.focus(); } catch (e) {} }, 0);
        }
      }
    };
    if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Tab') return;
      const root = tdFocusTrap._activeRoot();
      if (!root) return;
      const items = tdFocusTrap._getFocusable(root);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (ev.shiftKey) {
        if (document.activeElement === first || !root.contains(document.activeElement)) {
          ev.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !root.contains(document.activeElement)) {
          ev.preventDefault();
          first.focus();
        }
      }
    });
    }

    // Polite screen-reader status announcer for game events
    window.tdAnnounce = function(msg) {
      const el = document.getElementById('tdLiveAnnouncer');
      if (!el || !msg) return;
      el.textContent = '';
      setTimeout(() => { el.textContent = String(msg); }, 16);
    };

    window.tdIsLabOpen = () => {
      const el = document.getElementById('tdLabOverlay');
      return !!(el && el.classList.contains('is-open'));
    };
    // Lightweight hook registry for folding post-render/audio/combat enhancements cleanly without monkey-patching
    const TDHooks = window.TDHooks = window.TDHooks || {
      afterRender: [],
      afterRenderBoard: [],
      beforeInitGame: [],
      afterInitGame: [],
      onSpendEP: [],
      beforeShowWin: [],
      afterShowWin: [],
      onSfxPlay: [],
      onBgmSetMode: [],
      onCombatAttack: [],
      onCombatHit: []
    };


    let G = null;

    function createInitialDock() {
      const bays = [];
      for (let i = 1; i <= 6; i++) bays.push({ id: `C${i}`, shape: 'circle', status: 'empty', blueprint: null });
      for (let i = 1; i <= 3; i++) bays.push({ id: `S${i}`, shape: 'square', status: 'empty', blueprint: null });
      bays.push({ id: 'R1', shape: 'rect', status: 'empty', blueprint: null });
      return bays;
    }

    function getEquippedBays(p) {
      return p.dock.filter(b => b.status === 'equipped' && b.blueprint);
    }

    function getEmptyBayForShape(p, shape) {
      return p.dock.find(b => b.shape === shape && b.status === 'empty') || null;
    }

    function summonFromDockBay(p, bay, r, c, backCell) {
      const bp = bay.blueprint;
      p.regen = Math.max(1, p.regen - SHAPE_STONES[bp.shape]);
      bay.status = 'deployed';
      const newPlat = {
        id: G.nextPlatId++,
        owner: p.id,
        dockBayId: bay.id,
        bpId: bp.id, abilityId: bp.abilityId || null, abilityIds: Array.isArray(bp.abilityIds) ? [...bp.abilityIds] : null,
        name: bp.name,
        shape: bp.shape,
        stars: bp.stars,
        hp: bp.hp,
        maxHp: bp.hp,
        move: bp.move,
        range: bp.range,
        atk: bp.atk,
        atkBonus: bp.atkBonus,
        def: bp.def,
        ability: bp.ability,
        explosive: !!bp.explosive,
        armor: bp.armor || 0,
        pierce: !!bp.pierce,
        phase: !!bp.phase,
        row: r,
        col: c,
        backRow: bp.shape === 'rect' ? backCell[0] : undefined,
        backCol: bp.shape === 'rect' ? backCell[1] : undefined,
        actionsUsedThisRound: 0,
        usedThisRound: false,
        retaliatedThisRound: false
      };
      G.platforms.push(newPlat);
      if (newPlat.shape === 'rect' && typeof BGM !== 'undefined' && typeof BGM.triggerRectSummonChug === 'function') {
        BGM.triggerRectSummonChug();
      }
      G.recentAnim = { kind: 'summon', platId: newPlat.id, ts: Date.now() };
      if (typeof setLastActionHighlight === 'function') {
        setLastActionHighlight('summon', null, { r: newPlat.row, c: newPlat.col }, p.id);
      }
      return newPlat;
    }

    function createPlayer(id, name, isAI, personality = null, aiLevel = null) {
      const DECK_COPIES = { circle: 3, square: 2, rect: 1 };
      let rawDeck = [];
      let usedCustomDeck = false;
      const testDraftEntries = (id === 1 && typeof UIState !== 'undefined' && Array.isArray(UIState.testDraftDeckEntries)) ? UIState.testDraftDeckEntries : null;
      const testP1Custom = !!(id === 1 && typeof UIState !== 'undefined' && UIState.testCustomDeckForP1);
      if (testP1Custom && typeof UIState !== 'undefined') {
        UIState.testCustomDeckForP1 = false;
        UIState.testDraftDeckEntries = null;
      }
      const p2DeckOverride = (!isAI && id === 2 && typeof UIState !== 'undefined' && UIState.p2LocalDeckId) ? UIState.p2LocalDeckId : null;
      if (((!isAI && id === 1) || testP1Custom || p2DeckOverride) && typeof SaveManager !== 'undefined' && SaveManager.getSlotProgression) {
        try {
          const prog = SaveManager.getSlotProgression(SaveManager.getActiveSlot());
          const byId = new Map();
          BLUEPRINTS.forEach(bp => byId.set(bp.id, bp));
          (prog.customBlueprints || []).forEach(cbp => { if (cbp && cbp.id) byId.set(cbp.id, cbp); });
          let targetEntries = null;
          if (testDraftEntries && testDraftEntries.length > 0) {
            targetEntries = testDraftEntries;
          } else if (id === 2 && p2DeckOverride) {
            if (p2DeckOverride === 'preset_swarm' && AI_ARCHETYPE_DECKS.swarm_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.swarm_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_midrange' && AI_ARCHETYPE_DECKS.midrange_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.midrange_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_apex' && AI_ARCHETYPE_DECKS.apex_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.apex_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_iron_aegis' && AI_ARCHETYPE_DECKS.iron_aegis_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.iron_aegis_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_volt_swarm' && AI_ARCHETYPE_DECKS.volt_swarm_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.volt_swarm_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_relay_control' && AI_ARCHETYPE_DECKS.relay_control_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.relay_control_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride === 'preset_apex_singularity' && AI_ARCHETYPE_DECKS.apex_singularity_99) {
              targetEntries = Object.entries(AI_ARCHETYPE_DECKS.apex_singularity_99).map(([blueprintId, qty]) => ({ blueprintId, qty }));
            } else if (p2DeckOverride !== 'starter_99') {
              const p2Deck = prog && Array.isArray(prog.decks) ? prog.decks.find(d => d.id === p2DeckOverride) : null;
              if (p2Deck && Array.isArray(p2Deck.entries)) targetEntries = p2Deck.entries;
            }
          } else {
            const activeDeck = prog && Array.isArray(prog.decks) ? prog.decks.find(d => d.id === prog.activeDeckId) : null;
            if (activeDeck && Array.isArray(activeDeck.entries) && activeDeck.id !== 'starter_99') {
              targetEntries = activeDeck.entries;
            }
          }
          if (targetEntries && targetEntries.length > 0) {
            let starSum = 0;
            const built = [];
            for (const entry of targetEntries) {
              const bp = byId.get(entry.blueprintId);
              const q = Math.max(0, Math.floor(entry.qty || 0));
              if (!bp || q <= 0) continue;
              const sCost = Number(bp.stars ?? bp.star ?? 1);
              starSum += sCost * q;
              for (let i = 0; i < q; i++) built.push({ ...bp, stars: sCost });
            }
            if (starSum === 99 && built.length > 0) {
              rawDeck = built;
              usedCustomDeck = true;
            }
          }
        } catch (e) {}
      }
      let deckPersonalityId = null;
      if (!usedCustomDeck && isAI && personality && personality.id && typeof AI_PERSONALITY_DECKS !== 'undefined') {
        const sigDeck = AI_PERSONALITY_DECKS[personality.id];
        if (sigDeck) {
          const byId = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
          for (const [bpid, q] of Object.entries(sigDeck)) {
            const bp = byId.get(bpid);
            const qty = Math.max(0, Math.floor(Number(q) || 0));
            if (bp && qty > 0) for (let i = 0; i < qty; i++) rawDeck.push({ ...bp });
          }
          if (rawDeck.length > 0) {
            usedCustomDeck = true;
            deckPersonalityId = personality.id;
          }
        }
      }
      const _effAiLvl = aiLevel || ((typeof getPlayerAILevel === 'function') ? getPlayerAILevel(id) : null);
      if (!usedCustomDeck && isAI && _effAiLvl === 'alphatron' && typeof ALPHATRON_DECK_99 !== 'undefined') {
        const byId = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
        for (const [bpid, q] of Object.entries(ALPHATRON_DECK_99)) {
          const bp = byId.get(bpid);
          const qty = Math.max(0, Math.floor(Number(q) || 0));
          if (bp && qty > 0) for (let i = 0; i < qty; i++) rawDeck.push({ ...bp });
        }
        if (rawDeck.length > 0) {
          usedCustomDeck = true;
          deckPersonalityId = 'alphatron';
        }
      }
      if (!usedCustomDeck) {
        const bpMap = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
        for (const [bpid, copies] of Object.entries(STARTER_DECK_99)) {
          const bp = bpMap.get(bpid);
          if (!bp) continue;
          for (let i = 0; i < copies; i++) rawDeck.push({ ...bp });
        }
      }
      const deck = shuffle(rawDeck);
      const firstCard = deck.pop();
      const startCol = id === 1 ? 0 : 3;
      const startRow = id === 1 ? 5 : 0;
      return {
        id,
        name,
        isAI,
        hp: 20,
        energyBank: 18,
        energyPool: 0,
        regen: 6,
        stoneBank: 8,
        stoneBuffer: 1,
        stonePool: 0,
        orbit: [], // items: 'blue' | 'grey' | 'red'
        deck,
        discard: [],
        hand: [firstCard],
        dock: createInitialDock(),
        hero: { row: startRow, col: startCol },
        cashedBlueThisTurn: false,
        passed: false,
        deckPersonalityId,
        deckCardCount: rawDeck.length
      };
    }

    // =========================================================================
    // CENTRALIZED MATCH TIMER & ANIMATION CHAIN SCHEDULER
    // Epoch-guarded so stale FX or AI callbacks never leak across match resets.
    // =========================================================================
    const MatchTimer = {
      epoch: 1,
      active: new Set(),
      aiTimers: new Set(),
      after(ms, fn, opts = {}) {
        const matchBound = opts.matchBound !== false;
        const tag = opts.tag || 'fx';
        const capturedEpoch = this.epoch;
        const delay = Math.max(0, Number(ms) || 0);
        const bucket = tag === 'ai' ? this.aiTimers : this.active;
        const id = setTimeout(() => {
          bucket.delete(id);
          if (matchBound && this.epoch !== capturedEpoch) return;
          try { fn(); } catch (err) { console.error(`[MatchTimer:${tag}]`, err); }
        }, delay);
        bucket.add(id);
        return id;
      },
      clear(id) {
        if (!id) return;
        clearTimeout(id);
        this.active.delete(id);
        this.aiTimers.delete(id);
      },
      chain(steps, opts = {}) {
        if (!Array.isArray(steps) || steps.length === 0) return;
        const capturedEpoch = this.epoch;
        const matchBound = opts.matchBound !== false;
        const tag = opts.tag || 'fx';
        let idx = 0;
        const runNext = () => {
          if (matchBound && this.epoch !== capturedEpoch) return;
          if (idx >= steps.length) return;
          const step = steps[idx++];
          const dMs = Math.max(0, Number(step.delay) || 0);
          if (dMs === 0) {
            try { if (step.fn) step.fn(); } catch (err) { console.error(`[MatchTimer:chain:${tag}]`, err); }
            runNext();
          } else {
            this.after(dMs, () => {
              if (step.fn) step.fn();
              runNext();
            }, { tag, matchBound });
          }
        };
        runNext();
      },
      cancelAI() {
        for (const id of this.aiTimers) clearTimeout(id);
        this.aiTimers.clear();
        if (typeof SimEngine !== 'undefined' && typeof SimEngine.terminateWorker === 'function') SimEngine.terminateWorker();
      },
      cancelAll() {
        this.epoch++;
        for (const id of this.active) clearTimeout(id);
        this.active.clear();
        for (const id of this.aiTimers) clearTimeout(id);
        this.aiTimers.clear();
        if (typeof SimEngine !== 'undefined' && typeof SimEngine.terminateWorker === 'function') SimEngine.terminateWorker();
        if (typeof stopMultiAttackBarrage === 'function') stopMultiAttackBarrage();
      }
    };


;
    function createOppModel() {
      return { duelTotal: 0, duelPush: 0, duelPull: 0, duelNone: 0, dangerPush: 0, dangerTotal: 0, telepaThrows: 0 };
    }
    function getPlayerAILevel(pid) {
      if (G && G.aiLevels && G.aiLevels[pid]) return G.aiLevels[pid];
      return (G && G.aiLevel) || 'easy';
    }

    function clearMatchFX() {
      MatchTimer.cancelAll();
      if (typeof CombatFX !== 'undefined' && CombatFX) {
        CombatFX.holdUntil = 0;
        CombatFX.holdTimer = null;
        if (typeof CombatFX.clearDuelTracer === 'function') CombatFX.clearDuelTracer();
        if (typeof CombatFX.stopDuelFX === 'function') CombatFX.stopDuelFX(true);
      }
      if (typeof clearActivePassDevice === 'function') {
        clearActivePassDevice(false);
      }
      if (typeof UIState !== 'undefined') {
        UIState.fxPaused = false;
        UIState.introPaused = false;
      }
      if (typeof document !== 'undefined') {
        const fl = document.getElementById('combatFloatLayer');
        if (fl) fl.innerHTML = '';
        const fxSvg = document.getElementById('combatFxSvg');
        if (fxSvg) {
          Array.from(fxSvg.children).forEach((ch) => {
            if (String(ch.tagName || '').toLowerCase() !== 'defs') ch.remove();
          });
        }
        document.querySelectorAll('.aaa-board-flash, .fx-ghost-trail').forEach((n) => n.remove());
        if (typeof closeResourceSmartMenu === 'function') closeResourceSmartMenu();
      }
    }
    if (typeof window !== 'undefined') window.tdClearMatchFX = clearMatchFX;

    function initGame(vsAI = true, aiLevel = 'easy', aiVsAI = false, aiLevelP1 = 'hard', aiLevelP2 = 'master', aiPersonalities = null) {
      clearMatchFX();
      UIState.menuPaused = false;
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.beforeInitGame)) {
        for (const fn of TDHooks.beforeInitGame) { try { fn(); } catch (e) {} }
      }
      clearAITimer();
      const pers1 = aiPersonalities && aiPersonalities[1] ? aiPersonalities[1] : null;
      const pers2 = aiPersonalities && aiPersonalities[2] ? aiPersonalities[2] : null;
      const _profName = (typeof window.__getActiveProfileName === 'function') ? window.__getActiveProfileName() : null;
      const p1Name = pers1 ? pers1.name : (aiVsAI ? (_profName && window.__testCustomDeckLabel ? `${_profName} (AI)` : `P1 ${AI_DISPLAY_NAMES[aiLevelP1] || 'AI'}`) : (_profName || 'Player 1'));
      const p2Name = pers2 ? pers2.name : (aiVsAI ? `P2 ${AI_DISPLAY_NAMES[aiLevelP2] || 'AI'}` : (!vsAI ? 'Player 2' : (AI_DISPLAY_NAMES[aiLevel] || 'Easy AI')));
      const speedSel = EngineBridge.headless ? null : document.getElementById('specSpeedSelect');
      const specSpeed = speedSel ? Number(speedSel.value) || 1500 : 1500;
      G = {
        vsAI: vsAI || aiVsAI,
        aiVsAI,
        aiLevel: aiVsAI ? aiLevelP2 : aiLevel,
        aiLevels: aiVsAI ? { 1: aiLevelP1, 2: aiLevelP2 } : { 1: aiLevel, 2: aiLevel },
        aiPersonalities: aiPersonalities ? JSON.parse(JSON.stringify(aiPersonalities)) : null,
        aiFSM: {},
        aiSpeedMs: aiVsAI ? specSpeed : 850,
        spectatorPaused: false,
        round: 1,
        initiative: (() => { let a = d(20), b = d(20); while (a === b) { a = d(20); b = d(20); } return a > b ? 1 : 2; })(),
        activePlayer: 1,
        players: {
          1: createPlayer(1, p1Name, aiVsAI, pers1, aiVsAI ? aiLevelP1 : aiLevel),
          2: createPlayer(2, p2Name, vsAI || aiVsAI, pers2, aiVsAI ? aiLevelP2 : aiLevel)
        },
        nodes: {}, // key "nr,nc" -> { type: 'red' | 'grey', owner: 0|1|2 }
        platforms: [], // { id, owner, bpId, name, shape, stars, hp, maxHp, move, range, atk, atkBonus, def, ability, explosive, armor, pierce, row, col, usedThisRound }
        nextPlatId: 1,
        actionMode: null, // { type, payload }
        pendingHangarLaunch: null, // { platId, owner } when a unit must immediately take its 0 EP Move/Attack
        selectedPlatformId: null,
        selectedBoardItem: null,
        lastActionHighlight: null,
        lastActionNote: '',
        aiMoveHistory: [],
        oppModel: { 1: createOppModel(), 2: createOppModel() },
        winner: null,
        log: []
      };
      G.activePlayer = G.initiative;
      BGM.setMode('battle');
      if (!EngineBridge.headless) syncLadderBanner();
      const badge = EngineBridge.headless ? null : document.getElementById('activeModeBadge');
      if (badge) badge.textContent = aiVsAI ? `AI vs AI: ${p1Name} vs ${p2Name}` : `Mode: ${!vsAI ? '2P Local' : p2Name}`;
      addLog(`Match initialized! ${G.players[G.initiative].name} won the initiative roll.`, 'text-cyan-300');
      addLog(`Center node (3,2) starts empty — Telepastones begin spawning in Round 3.`, 'text-slate-400');
      const _expectIntro = !EngineBridge.headless && !UIState.menuPaused && typeof window !== 'undefined' && typeof window.tdShowMatchIntro === 'function';
      if (_expectIntro) {
        UIState.introPaused = true;
      }
      runOpeningPhase();
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.afterInitGame)) {
        for (const fn of TDHooks.afterInitGame) { try { fn(); } catch (e) {} }
      }
      if (_expectIntro) {
        // Safety fallback: if a mode (e.g. Tutorial or Ranked Spectate) skipped the VS splash, release pause cleanly
        MatchTimer.after(260, () => {
          if (!UIState.introPaused) return;
          const ov = typeof document !== 'undefined' ? document.getElementById('aaaCinematicOverlay') : null;
          if (!ov || ov.classList.contains('hidden')) {
            if (typeof window.tdReleaseIntroPause === 'function') window.tdReleaseIntroPause();
          }
        }, { tag: 'fx' });
      }
    }

    function addLog(msg, cls = 'text-slate-300') {
      G.log.unshift({ msg, cls, round: G.round });
      if (G.log.length > 480) G.log.pop();
      const ap = G.players && G.players[G.activePlayer];
      const p2 = G.players && G.players[2];
      if ((ap && ap.isAI) || (p2 && p2.isAI && msg.startsWith(p2.name))) {
        G.lastActionNote = msg;
        if (!G.aiMoveHistory) G.aiMoveHistory = [];
        G.aiMoveHistory.unshift({ msg, round: G.round });
        if (G.aiMoveHistory.length > 12) G.aiMoveHistory.pop();
        if (!EngineBridge.headless && G.vsAI && !G.aiVsAI && !G.rankedSpectate && typeof window !== 'undefined' && typeof window.tdShowAiActionRecap === 'function') {
          window.tdShowAiActionRecap(msg, cls);
        }
      }
    }

    function getPilotLevel(p) {
      const n = p.orbit.length;
      let cur = 1;
      if (n >= 8) cur = 4;
      else if (n >= 6) cur = 3;
      else if (n >= 3) cur = 2;
      p.maxPilotLevel = Math.max(p.maxPilotLevel || 1, cur);
      return p.maxPilotLevel;
    }

    function getHandCap(p) {
      return 2 + getPilotLevel(p); // Lv1=3, Lv2=4, Lv3=5, Lv4=6
    }

    function countOrbit(p, type) {
      return p.orbit.filter(x => x === type).length;
    }

    function playOutcomeAudio(winner) {
      if (!winner) return;
      const isDraw = winner.pid === 0 || winner.winType === 'draw';
      const isForfeit = winner.winType === 'forfeit' || /forfeit/i.test(winner.reason || '');
      const isSoloHuman = !!(G && G.vsAI && !G.aiVsAI && !G.rankedSpectate);
      const isDefeat = !isDraw && (isForfeit || (isSoloHuman && winner.pid !== 1));
      const isAscWin = !isDraw && !isDefeat && (winner.winType === 'ascension' || /Red Telepastones/i.test(winner.reason || ''));
      if (isDraw) {
        SFX.play('draw');
        if (!G.rankedSpectate) BGM.setMode('draw');
      } else if (isDefeat) {
        SFX.play('defeat');
        if (!G.rankedSpectate) BGM.setMode('defeat');
      } else {
        SFX.play('win');
        if (!G.rankedSpectate) BGM.setMode(isAscWin ? 'victory_ascension' : 'victory_ko');
      }
    }

    const HERO_KO_BLUEPRINT_KIND = {
      siege_sentinel: 'explosion',
      dreadnought: 'explosion',
      tectonic_sovereign: 'explosion',
      bastion_breaker: 'explosion',
      rampart_carrier: 'explosion',
      apex: 'sniped',
      longshot: 'sniped',
      prism_weaver: 'vaporized',
      prism_intercept: 'vaporized',
      astral_citadel: 'vaporized',
      monolith_carrier: 'vaporized',
      vanguard: 'zapped',
      shock_vanguard: 'zapped',
      arc_harrier: 'zapped',
      volt_skirmisher: 'zapped',
      conduit_wisp: 'zapped',
      pulse_relay: 'zapped',
      relay_beacon: 'zapped',
      overclock_forge: 'zapped',
      leviathan: 'zapped',
      twin_needle: 'ventilated',
      kinetic_striker: 'ventilated',
      phalanx: 'ventilated',
      chrono_skiff: 'ventilated',
      orbit_shredder: 'ventilated',
      aegis_battery: 'ventilated',
      bastion_pylon: 'ventilated',
      grav_puller: 'crushed',
      mag_warden: 'crushed',
      vortex_cruiser: 'crushed',
      singularity_ark: 'crushed',
      rift_artillery: 'crushed',
      null_beacon: 'crushed',
      siphon_mote: 'crushed'
    };

    function classifyBlueprintKOKind(pl, dist = null) {
      if (!pl) return 'ko';
      const id = pl.bpId || pl.blueprintId || pl.id || '';
      let kind = HERO_KO_BLUEPRINT_KIND[id] || '';
      if (!kind) {
        const nm = String(pl.name || '').toLowerCase();
        if (/sniper|rail|longshot|apex/.test(nm)) kind = 'sniped';
        else if (/mortar|siege|dreadnought|tectonic|breaker|rampart|bomb/.test(nm)) kind = 'explosion';
        else if (/obliterat|prism|astral|monolith|beam|laser/.test(nm)) kind = 'vaporized';
        else if (/vanguard|arc|volt|conduit|pulse|relay|overclock|shock|static|judgement|leviathan/.test(nm)) kind = 'zapped';
        else if (/needle|striker|phalanx|skiff|shredder|aegis|pylon|turret/.test(nm)) kind = 'ventilated';
        else if (/grav|mag|vortex|singularity|rift|null|siphon|telepa|duel/.test(nm)) kind = 'crushed';
        else kind = 'ko';
      }
      if (dist !== null && dist >= 3 && (kind === 'vaporized' || kind === 'ventilated' || kind === 'ko')) {
        return 'sniped';
      }
      return kind;
    }

    function recordHeroHitSource(victim, info) {
      if (!G || !victim || !victim.id) return;
      if (!G.lastHeroHit) G.lastHeroHit = {};
      const prev = G.lastHeroHit[victim.id];
      if (info && info.preserveIfAlreadyFatal && prev && prev.wasFatal && victim.hp <= 0) return;
      const hpBefore = (info && typeof info.hpBefore === 'number') ? info.hpBefore : victim.hp;
      const dmg = (info && typeof info.dmg === 'number') ? info.dmg : null;
      const overkill = (dmg !== null && hpBefore > 0) ? Math.max(0, dmg - hpBefore) : 0;
      const isChip = (dmg !== null && dmg === 1 && hpBefore <= 1);
      const attackerId = victim.id === 1 ? 2 : 1;
      const victor = G.players && G.players[attackerId] ? G.players[attackerId] : null;
      const dist = (info && typeof info.dist === 'number')
        ? info.dist
        : ((info && info.fromR !== null && info.fromR !== undefined && info.fromC !== null && info.fromC !== undefined && victim.hero && typeof boardDist === 'function')
            ? boardDist(info.fromR, info.fromC, victim.hero.row, victim.hero.col)
            : null);
      G.lastHeroHit[victim.id] = {
        kind: (info && info.kind) || 'ko',
        weaponName: (info && info.weaponName) || 'Finishing Blow',
        unitId: (info && info.unitId) || '',
        unitName: (info && info.unitName) || '',
        fromR: info && info.fromR !== undefined ? info.fromR : null,
        fromC: info && info.fromC !== undefined ? info.fromC : null,
        dmg,
        hpBefore,
        overkill,
        dist,
        isChip,
        isOverflow: !!(info && info.isOverflow),
        attemptedCatch: !!(info && info.attemptedCatch),
        bypassedShield: !!(info && info.bypassedShield),
        isReaction: !!(info && info.isReaction),
        isDeathrattle: !!(info && info.isDeathrattle),
        victimEp: typeof victim.energyPool === 'number' ? victim.energyPool : null,
        victorHp: victor && typeof victor.hp === 'number' ? victor.hp : null,
        victorMaxHp: victor && typeof victor.maxHp === 'number' ? victor.maxHp : 20,
        wasFatal: dmg !== null ? (hpBefore - dmg <= 0) : (victim.hp <= 0),
        round: G.round || 1
      };
    }

    function checkWin() {
      if (G.isTutorial) return false;
      if (G.winner) return true;
      const p1KO = G.players[1].hp <= 0;
      const p2KO = G.players[2].hp <= 0;
      const p1Red = countOrbit(G.players[1], 'red') >= RED_WIN_TARGET;
      const p2Red = countOrbit(G.players[2], 'red') >= RED_WIN_TARGET;
      const _ko1 = (G.lastHeroHit && G.lastHeroHit[1]) || null;
      const _ko2 = (G.lastHeroHit && G.lastHeroHit[2]) || null;
      if (p1KO && p2KO) {
        G.winner = { pid: 0, reason: 'Simultaneous KO — Match ends in a Draw!', winType: 'draw', koCause: _ko2 || _ko1, koCauses: { 1: _ko1, 2: _ko2 } };
      } else if (p1Red && p2Red) {
        G.winner = { pid: 0, reason: `Both players reached ${RED_WIN_TARGET} Red Telepastones — Match ends in a Draw!`, winType: 'draw' };
      } else if (p2KO) {
        G.winner = { pid: 1, reason: _ko2 && _ko2.weaponName ? `KO'd enemy Hero with ${_ko2.weaponName}!` : 'Reduced enemy Hero to 0 HP!', winType: 'ko', koCause: _ko2, victimPid: 2 };
      } else if (p1KO) {
        G.winner = { pid: 2, reason: _ko1 && _ko1.weaponName ? `KO'd enemy Hero with ${_ko1.weaponName}!` : 'Reduced enemy Hero to 0 HP!', winType: 'ko', koCause: _ko1, victimPid: 1 };
      } else if (p1Red) {
        G.winner = { pid: 1, reason: `Ascended with ${RED_WIN_TARGET} Red Telepastones!`, winType: 'ascension' };
      } else if (p2Red) {
        G.winner = { pid: 2, reason: `Ascended with ${RED_WIN_TARGET} Red Telepastones!`, winType: 'ascension' };
      }
      if (G.winner) {
        if (!(typeof EngineBridge !== 'undefined' && EngineBridge.headless) && typeof SaveManager !== 'undefined' && !G.isTutorial && !G.aiVsAI && !G.rankedSpectate) {
          try { SaveManager.deleteMatchSave(SaveManager.getActiveSlot(), SaveManager.getModeKey(G)); } catch (e) {}
        }
        const _isAscWin = G.winner.winType === 'ascension' || /Red Telepastones/i.test(G.winner.reason || '');
        if (_isAscWin && G.winner.pid > 0) {
          CombatFX.playAscensionBurst(G.winner.pid);
        } else if (typeof CombatFX !== 'undefined' && typeof CombatFX.playHeroKOAnimation === 'function') {
          if (G.winner.winType === 'ko' && G.winner.victimPid) {
            CombatFX.playHeroKOAnimation(G.winner.victimPid, G.winner.koCause);
          } else if (p1KO && p2KO) {
            CombatFX.playHeroKOAnimation(1, _ko1);
            CombatFX.playHeroKOAnimation(2, _ko2);
          }
        }
        playOutcomeAudio(G.winner);
        if (G.winner.pid === 0) {
          addLog(`DRAW! ${G.winner.reason}`, 'text-amber-300 font-bold');
        } else {
          addLog(`VICTORY! ${G.players[G.winner.pid].name} wins: ${G.winner.reason}`, 'text-amber-300 font-bold');
        }
        if (typeof window.tdShowFinisherCinematic === 'function' && !(typeof EngineBridge !== 'undefined' && EngineBridge.headless)) {
          window.tdShowFinisherCinematic(G.winner, () => showWinModal());
        } else if (!(typeof EngineBridge !== 'undefined' && EngineBridge.headless) && typeof showWinModal === 'function') {
          showWinModal();
        }
        return true;
      }
      return false;
    }

    const RED_WIN_TARGET = 6;
    const MAX_RED_STONES_IN_PLAY = 18;

    function countRedStonesInPlay(state = (typeof G !== 'undefined' ? G : null)) {
      if (!state) return 0;
      let total = 0;
      if (state.nodes) {
        for (const nd of Object.values(state.nodes)) {
          if (nd && nd.type === 'red') total++;
        }
      }
      if (state.players) {
        for (const pid of [1, 2]) {
          const pl = state.players[pid];
          if (pl && Array.isArray(pl.orbit)) total += countOrbit(pl, 'red');
        }
      }
      return total;
    }

    function runOpeningPhase() {
      // 1. Permanent Core Spawn Rule: Rounds 1-2 no spawn; Round 3+ roll 1d4 (3-4 spawns)
      //    only if Center Nexus (3,2) is empty AND fewer than 18 Red Telepastones are in play.
      if (G.isRookieMatch) {
        if (G.round < 3) {
          addLog(`Live Coached Match (Round ${G.round}): Circles only — a single Red Telepastone spawns at Center (3,2) in Round 3!`, 'text-slate-400');
        } else if (G.round === 3 && !G.rookieRedStoneSpawned && !G.nodes['3,2'] && countRedStonesInPlay(G) === 0) {
          G.nodes['3,2'] = { type: 'red', owner: 0 };
          G.rookieRedStoneSpawned = true;
          if (typeof CombatFX !== 'undefined' && CombatFX.playRedStoneSpawn) CombatFX.playRedStoneSpawn(3, 2);
          addLog(`Round 3 Academy Event: A single Red Telepastone spawned at Center (3,2)! Tap it to Absorb and practice a Contested Duel!`, 'text-rose-300 font-bold');
        } else if (G.rookieRedStoneSpawned) {
          addLog(`Live Coached Match (Round ${G.round}): Single Telepastone active — reduce Pip to 0 HP to graduate!`, 'text-slate-400');
        } else if (G.nodes['3,2']) {
          addLog(`Live Coached Match (Round ${G.round}): Center node (3,2) occupied — no Telepastone spawn.`, 'text-slate-400');
        }
      } else if (G.round < 3) {
        addLog(`Opening Phase (Round ${G.round}): Telepastone spawns begin in Round 3.`, 'text-slate-400');
      } else if (!G.nodes['3,2'] && countRedStonesInPlay(G) < MAX_RED_STONES_IN_PLAY) {
        const spawnRoll = d(4);
        if (spawnRoll >= 3) {
          G.nodes['3,2'] = { type: 'red', owner: 0 };
          CombatFX.playRedStoneSpawn(3, 2);
          addLog(`Opening Phase (d4=${spawnRoll}): New Red Telepastone spawned at center node (3,2)!`, 'text-rose-300');
          if (!EngineBridge.headless && G.vsAI && !G.aiVsAI && !G.rankedSpectate && !G.isTutorial && typeof window !== 'undefined' && typeof window.tdMaybePromptJitTutorial === 'function') {
            window.tdMaybePromptJitTutorial('act4');
          }
        } else {
          addLog(`Opening Phase (d4=${spawnRoll}): No central spawn.`, 'text-slate-400');
        }
      } else if (G.nodes['3,2']) {
        addLog(`Opening Phase: Center node (3,2) occupied — no spawn.`, 'text-slate-400');
      } else {
        addLog(`Opening Phase: Supply cap (${MAX_RED_STONES_IN_PLAY}/${MAX_RED_STONES_IN_PLAY} Red Telepastones in play) — no spawn.`, 'text-slate-400');
      }

      // 2. Stone buffer + EP gain for both players (18 EP hard cap + Home Base Advantage)
      for (const pid of [1, 2]) {
        const p = G.players[pid];
        p.passed = false;
        p.cashedBlueThisTurn = false;
        if (p.stoneBuffer > 0) {
          p.stoneBuffer--;
          p.stonePool++;
        }
        if (p.stoneBank > 0 && p.stoneBuffer === 0) {
          p.stoneBank--;
          p.stoneBuffer++;
        }
        const homeBonus = hasHomeBaseAdvantage(p) ? 1 : 0;
        const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
        const capRoom = Math.max(0, 18 - p.energyPool);
        const actualGain = Math.min(epGain, p.energyBank, capRoom);
        p.energyBank -= actualGain;
        p.energyPool += actualGain;
        addLog(`${p.name} gains +${actualGain} EP (Regen ${p.regen} + Orbit${homeBonus ? ' +1 Home' : ''}).`, 'text-cyan-300');
      }

      // Refresh platforms & per-round status flags
      G.platforms.forEach(pl => {
        pl.actionsUsedThisRound = 0;
        pl.usedThisRound = false;
        pl.retaliatedThisRound = false;
        pl.obliteratedThisRound = false;
        pl.slipstreamUsed = false;
        pl.phaseBarrageUsed = false;
        pl.relayEchoUsed = false;
        pl.siphonedEpThisRound = false;
        pl.dampenedAtk = 0;
        pl.mendedThisRound = false;
        pl.sunderedArmor = 0;
        pl.sunderedDefPenalty = false;
        pl.launchUsed = false;
        pl.bonusActionUsed = false;
        pl.bonusActionsThisRound = 0;
        pl.freeBonusAction = false;
        pl.refractionUsed = false;
        pl.boostUsed = false;
        pl.eventHorizonUsed = false;
        pl.cataclysmUsed = false;
        pl.disabledThisRound = false;
      });
      G.pendingHangarLaunch = null;
      G.reactionsLocked = false;
      // Batch 2: Signal Dampener aura — enemies starting round within 2 tiles get dampenedAtk = 1 (non-stacking)
      G.platforms.forEach(pl => {
        const dampened = G.platforms.some(en =>
          en.owner !== pl.owner && hasBpAbility(en, 'signal_dampener') &&
          platCells(pl).some(([pr, pc]) => platDist(en, pr, pc) <= 2)
        );
        if (dampened) pl.dampenedAtk = 1;
      });
      G.activePlayer = G.initiative;
      if (!EngineBridge.headless && typeof window !== 'undefined') {
        window.__tdUndoSnapshot = null;
        window.__tdTurnStartSnap = (G && G.vsAI && !G.aiVsAI && !G.rankedSpectate && !G.isTutorial && !G.rankedLadder && !G.ladder && !G.gauntlet && G.activePlayer === 1)
          ? SaveManager.snapshotState(G)
          : null;
        if (typeof window.tdHideAiActionRecap === 'function') window.tdHideAiActionRecap();
      }
      render();
      maybeTriggerAI();
    }

    function runCleanupPhase() {
      for (const pid of [1, 2]) {
        const p = G.players[pid];
        p.passed = false;
      }
      G.platforms.forEach(pl => {
        pl.actionsUsedThisRound = 0;
        pl.usedThisRound = false;
        pl.obliteratedThisRound = false;
        pl.slipstreamUsed = false;
        pl.phaseBarrageUsed = false;
        pl.relayEchoUsed = false;
        pl.siphonedEpThisRound = false;
        pl.dampenedAtk = 0;
        pl.mendedThisRound = false;
        pl.sunderedArmor = 0;
        pl.sunderedDefPenalty = false;
        pl.launchUsed = false;
        pl.bonusActionUsed = false;
        pl.bonusActionsThisRound = 0;
        pl.freeBonusAction = false;
        pl.refractionUsed = false;
        pl.boostUsed = false;
        pl.eventHorizonUsed = false;
        pl.cataclysmUsed = false;
        pl.disabledThisRound = false;
      });
      G.pendingHangarLaunch = null;
      G.reactionsLocked = false;
      G.initiative = G.initiative === 1 ? 2 : 1;
      G.round++;
      if (G.stats && Array.isArray(G.stats.hpHistory) && G.players && G.players[1] && G.players[2]) {
        G.stats.hpHistory.push({ round: G.round, p1: G.players[1].hp, p2: G.players[2].hp });
        if (!Array.isArray(G.stats.orbitHistory)) G.stats.orbitHistory = [];
        const _r1 = typeof countOrbit === 'function' ? countOrbit(G.players[1], 'red') : 0;
        const _r2 = typeof countOrbit === 'function' ? countOrbit(G.players[2], 'red') : 0;
        G.stats.orbitHistory.push({ round: G.round, p1: _r1, p2: _r2 });
      }
      addLog(`--- Round ${G.round} Begins (Initiative: ${G.players[G.initiative].name}) ---`, 'text-amber-300 font-bold');
      if (typeof window.tdShowRoundSting === 'function') window.tdShowRoundSting(G.round, G.initiative, G.players[G.initiative]);
      runOpeningPhase();
    }

    function spendEP(p, amount) {
      if (p.energyPool < amount) return false;
      p.energyPool -= amount;
      p.energyBank += amount;
      if (typeof TDHooks !== 'undefined' && Array.isArray(TDHooks.onSpendEP)) {
        for (const fn of TDHooks.onSpendEP) { try { fn(p, amount); } catch (e) {} }
      }
      return true;
    }

    function platCells(pl) {
      if (!pl) return [];
      if (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined) {
        return [[pl.row, pl.col], [pl.backRow, pl.backCol]];
      }
      return [[pl.row, pl.col]];
    }

    function platDist(pl, r, c) {
      return Math.min(...platCells(pl).map(([pr, pc]) => boardDist(pr, pc, r, c)));
    }

    function platformAt(r, c) {
      return G.platforms.find(pl => platCells(pl).some(([pr, pc]) => pr === r && pc === c));
    }

    function heroAt(r, c) {
      if (G.players[1].hero.row === r && G.players[1].hero.col === c) return G.players[1];
      if (G.players[2].hero.row === r && G.players[2].hero.col === c) return G.players[2];
      return null;
    }

    function isHeroRiding(p, pl) {
      return platCells(pl).some(([pr, pc]) => pr === p.hero.row && pc === p.hero.col);
    }

    function hasHomeBaseAdvantage(p) {
      const homeRow = p.id === 1 ? 5 : 0;
      if (p.hero.row === homeRow) return true;
      return G.platforms.some(pl => pl.owner === p.id && platCells(pl).some(([pr]) => pr === homeRow));
    }

    function getMaxPlatActions(pl) {
      return (SHAPE_MAX_ACTIONS[pl?.shape] || 1) + (pl?.bonusActionsThisRound || 0);
    }

    function getPlatActionsRemaining(p, pl) {
      if (!pl || pl.disabledThisRound) return 0;
      if (isHeroRiding(p, pl)) return Infinity;
      return Math.max(0, getMaxPlatActions(pl) - (pl.actionsUsedThisRound || 0));
    }

    function isPendingHangarLaunch(pid = null, state = (typeof G !== 'undefined' ? G : null)) {
      if (!state || !state.pendingHangarLaunch) return false;
      if (pid !== null && state.pendingHangarLaunch.owner !== pid) return false;
      return !!(state.platforms && state.platforms.some(x => x.id === state.pendingHangarLaunch.platId));
    }

    function hasLegalLaunchMove(p, tp, state = (typeof G !== 'undefined' ? G : null)) {
      if (!p || !tp || !state) return false;
      const useLive = (typeof G !== 'undefined' && state === G);
      const maxMove = tp.move || 0;
      if (maxMove <= 0) return false;
      for (let mr = 0; mr < 6; mr++) {
        for (let mc = 0; mc < 4; mc++) {
          const dMove = boardDist(tp.row, tp.col, mr, mc);
          if (dMove <= 0 || dMove > maxMove) continue;
          const ok = useLive
            ? canMovePlatformTo(p, mr, mc, tp)
            : (typeof SimEngine !== 'undefined' && SimEngine.simCanMovePlat ? SimEngine.simCanMovePlat(state, p, mr, mc, tp) : false);
          if (ok) return true;
        }
      }
      return false;
    }

    function hasLegalLaunchAttack(p, tp, state = (typeof G !== 'undefined' ? G : null)) {
      if (!p || !tp || !state || !state.players) return false;
      const opp = state.players[p.id === 1 ? 2 : 1];
      const effRng = getEffectiveRange(tp, state);
      if (effRng <= 0) return false;
      if (opp && opp.hero) {
        const hd = _unitDist(tp, opp.hero.row, opp.hero.col);
        if (hd >= 1 && hd <= effRng) return true;
      }
      return (state.platforms || []).some(en =>
        en.owner !== p.id && _unitCells(en).some(([er, ec]) => {
          const ed = _unitDist(tp, er, ec);
          return ed >= 1 && ed <= effRng;
        })
      );
    }

    function canBeHangarLaunched(p, carrier, tp, state = (typeof G !== 'undefined' ? G : null)) {
      if (!p || !carrier || !tp || !state) return false;
      if (tp.owner !== p.id || tp.id === carrier.id || tp.shape === 'rect' || tp.bonusActionUsed || tp.disabledThisRound) return false;
      const adj = _unitCells(tp).some(([pr, pc]) => _unitDist(carrier, pr, pc) === 1);
      if (!adj) return false;
      return hasLegalLaunchMove(p, tp, state) || hasLegalLaunchAttack(p, tp, state);
    }

    function hasAnyHangarLaunchTarget(p, carrier, state = (typeof G !== 'undefined' ? G : null)) {
      if (!p || !carrier || !state || !Array.isArray(state.platforms)) return false;
      return state.platforms.some(tp => canBeHangarLaunched(p, carrier, tp, state));
    }

    function hasEventHorizonTarget(p, pl, state = (typeof G !== 'undefined' ? G : null)) {
      if (!p || !pl || pl.disabledThisRound || !state || !Array.isArray(state.platforms)) return false;
      return state.platforms.some(en =>
        en && en.owner !== p.id && _unitCells(en).some(([er, ec]) => _unitDist(pl, er, ec) <= 2)
      );
    }

    function executeEventHorizon(p, pl) {
      if (!p || !pl || pl.disabledThisRound || pl.eventHorizonUsed || p.energyPool < 4) return false;
      const targets = G.platforms.filter(en =>
        en && en.owner !== p.id && platCells(en).some(([er, ec]) => platDist(pl, er, ec) <= 2)
      );
      if (targets.length === 0) return false;
      pl.eventHorizonUsed = true;
      spendEP(p, 4);
      CombatFX.playAbilityCharge(pl, 'EVENT HORIZON', '#a855f7', 960);
      if (typeof CombatFX.playEventHorizon === 'function') CombatFX.playEventHorizon(pl, targets.slice());
      SFX.play('event_horizon');
      let hitCount = 0;
      let destroyedCount = 0;
      let disabledCount = 0;
      for (const en of targets) {
        if (!G.platforms.includes(en) || en.hp <= 0) continue;
        hitCount++;
        const minHp = hasTetherWallProtection(en, G) ? 1 : 0;
        const prevHp = en.hp;
        en.hp = Math.max(minHp, en.hp - 2);
        const dealt = prevHp - en.hp;
        if (en.hp <= 0) {
          destroyedCount++;
          spawnCombatFloat(en.row, en.col, `-${dealt} CRUSHED`, 'dmg');
          addLog(`Event Horizon deals ${dealt} true dmg and destroys ${en.name}!`, 'text-purple-300');
          destroyPlatform(en, p, G.players[en.owner]);
        } else {
          en.disabledThisRound = true;
          disabledCount++;
          spawnCombatFloat(en.row, en.col, dealt > 0 ? `-${dealt} DISABLED` : 'DISABLED', 'dmg');
          addLog(`Event Horizon deals ${dealt} true dmg and disables ${en.name} for this round${minHp === 1 && prevHp - 2 < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-purple-300');
        }
      }
      addLog(`${pl.name} unleashes Event Horizon (4 EP, 0-Action) — hit ${hitCount} enemy platform(s) (${destroyedCount} destroyed, ${disabledCount} disabled)!`, 'text-purple-300 font-bold');
      return true;
    }

    function canUsePlatAction(p, pl) {
      if (!pl || pl.disabledThisRound) return false;
      if (pl.freeBonusAction || (typeof G !== 'undefined' && G && G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id)) return true;
      return isHeroRiding(p, pl) || (pl.actionsUsedThisRound || 0) < getMaxPlatActions(pl);
    }

    function spendPlatAction(p, pl, isFreeBonus = false) {
      if (isFreeBonus) return;
      if (!isHeroRiding(p, pl)) {
        pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1;
        pl.usedThisRound = pl.actionsUsedThisRound >= getMaxPlatActions(pl);
      }
    }

    let _activePassDeviceState = null;

    function clearActivePassDevice(keepState = false) {
      if (_activePassDeviceState && _activePassDeviceState.keyHandler) {
        document.removeEventListener('keydown', _activePassDeviceState.keyHandler, true);
        _activePassDeviceState.keyHandler = null;
      }
      if (keepState && _activePassDeviceState) {
        _activePassDeviceState.suspended = true;
      } else {
        _activePassDeviceState = null;
        if (typeof G !== 'undefined' && G) G.passDevicePending = false;
      }
    }

    function showPassDevicePrivacyModal(nextPid, subtitle, onReady = null) {
      clearActivePassDevice(false);
      if (EngineBridge.headless || !G || !G.players || !G.players[nextPid]) {
        if (typeof onReady === 'function') onReady();
        return;
      }
      const nextP = G.players[nextPid];
      const accentCls = nextPid === 1
        ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
        : 'border-purple-400/60 bg-purple-500/15 text-purple-200';
      const btnCls = nextPid === 1
        ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
        : 'bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:from-purple-400 hover:to-fuchsia-400 text-white';
      G.passDevicePending = true;
      renderSidebars();
      showModal(`
        <div class="text-center space-y-4 py-2">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full border ${accentCls} text-[10px] font-extrabold uppercase tracking-[0.16em]">
            2P Local &bull; Hand Privacy Screen
          </div>
          <div class="space-y-1.5">
            <h2 class="text-2xl font-black text-white tracking-tight">Pass Device to ${nextP.name}</h2>
            <p class="text-xs text-slate-300 leading-relaxed">${subtitle || 'Both hands and face-down Dock Blueprints are concealed until the next commander is ready.'}</p>
          </div>
          <button id="passDeviceReadyBtn" type="button" class="w-full py-3 px-5 rounded-xl ${btnCls} font-extrabold text-sm shadow-lg transition">
            ${nextP.name} Ready &mdash; Reveal Hand &rsaquo;
          </button>
          <div class="text-[10px] text-slate-400 uppercase tracking-widest">Click or press Space / Enter</div>
        </div>
      `, { forceOverride: true, reactionLock: true });
      let done = false;
      const proceed = () => {
        if (done) return;
        done = true;
        clearActivePassDevice(false);
        SFX.play('click');
        closeModal();
        render();
        if (typeof onReady === 'function') onReady();
      };
      const onKey = (ev) => {
        if (!_activePassDeviceState || _activePassDeviceState.suspended) return;
        if (!document.getElementById('passDeviceReadyBtn')) return;
        if (ev.key === ' ' || ev.key === 'Enter') {
          ev.preventDefault();
          ev.stopPropagation();
          proceed();
        }
      };
      _activePassDeviceState = { nextPid, subtitle, onReady, keyHandler: onKey, suspended: false };
      const btn = document.getElementById('passDeviceReadyBtn');
      if (btn) btn.onclick = proceed;
      document.addEventListener('keydown', onKey, true);
    }

    function endActionTurn() {
      if (G.isTutorial) {
        G.actionMode = null;
        G.pendingHangarLaunch = null;
        G.selectedPlatformId = null;
        G.selectedBoardItem = null;
        G.activePlayer = 1;
        G.players[1].passed = false;
        const _tStep = getTutorialStepId();
        if (_tStep !== 'cash_blue_meditate') {
          G.players[1].cashedBlueThisTurn = false;
        }
        if (_tStep === 'place_stones_square') {
          if (G.players[1].energyPool < 12) G.players[1].energyPool = 12;
        } else if (_tStep !== 'exhaust_ep' && _tStep !== 'cash_blue_meditate' && _tStep !== 'meditate') {
          if (G.players[1].energyPool < 8) G.players[1].energyPool = 8;
        }
        G.platforms.forEach(pl => { pl.actionsUsedThisRound = 0; pl.usedThisRound = false; pl.freeBonusAction = false; pl.disabledThisRound = false; });
        render();
        checkTutorialProgress();
        return;
      }
      G.actionMode = null;
      G.pendingHangarLaunch = null;
      G.platforms.forEach(pl => { pl.freeBonusAction = false; });
      G.selectedPlatformId = null;
      G.selectedBoardItem = null;
      if (checkWin()) { render(); return; }

      const prevActivePlayer = G.activePlayer;
      const p1 = G.players[1];
      const p2 = G.players[2];
      if (p1.passed && p2.passed) {
        runCleanupPhase();
        return;
      }
      const nextId = G.activePlayer === 1 ? 2 : 1;
      if (!G.players[nextId].passed) {
        G.activePlayer = nextId;
      }
      G.players[G.activePlayer].cashedBlueThisTurn = false;
      if (!EngineBridge.headless && !G.winner && !G.isTutorial && !G.aiVsAI && !G.rankedSpectate) {
        SaveManager.saveToSlot(SaveManager.getActiveSlot(), null, null, G);
        if (typeof window !== 'undefined' && G.vsAI && !G.rankedLadder && !G.ladder && !G.gauntlet) {
          if (prevActivePlayer === 1 && window.__tdTurnStartSnap) {
            window.__tdUndoSnapshot = window.__tdTurnStartSnap;
          }
          if (G.activePlayer === 1) {
            window.__tdTurnStartSnap = SaveManager.snapshotState(G);
          }
        }
      }
      const needsPassVeil = !EngineBridge.headless && !G.vsAI && !G.aiVsAI && !G.isTutorial && !G.winner && G.activePlayer !== prevActivePlayer;
      if (needsPassVeil) {
        G.passDevicePending = true;
        render();
        showPassDevicePrivacyModal(G.activePlayer, `${G.players[prevActivePlayer].name} finished their action. Hand the device to ${G.players[G.activePlayer].name}.`);
        return;
      }
      render();
      maybeTriggerAI();
    }

    // =========================================================================
    // PLAYER ACTIONS
    // =========================================================================

    function isReactionLockActive() {
      if (typeof EngineBridge !== 'undefined' && EngineBridge && EngineBridge.headless) return false;
      if (typeof G !== 'undefined' && G && (G.activeDuelNode || G.pendingReaction || G.passDevicePending)) return true;
      if (typeof document !== 'undefined') {
        const bd = document.getElementById('modalBackdrop');
        if (bd && !bd.classList.contains('hidden') && bd.dataset && bd.dataset.reactionLock === '1') return true;
        const duelOv = document.getElementById('duelRevealOverlay');
        if (duelOv && !duelOv.classList.contains('hidden')) return true;
      }
      return false;
    }

    function doOrbitalMeditation() {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      const epBefore = p.energyPool;
      const regenBefore = p.regen;
      const orbitBeforeLen = p.orbit.length;
      if (!spendEP(p, 1)) return;
      if (G.isTutorial && p.id === 1 && G.tutorialFlags) G.tutorialFlags.meditated = true;
      p.regen = Math.min(6, p.regen + 1);
      let gainedOrbit = false;
      const addedOrbit = [];
      if (p.orbit.length < 8 && p.energyBank > 0) {
        p.energyBank--;
        p.orbit.push('blue');
        addedOrbit.push('blue');
        gainedOrbit = true;
      }
      if (p.orbit.length < 8 && p.stonePool > 0) {
        p.stonePool--;
        p.orbit.push('grey');
        addedOrbit.push('grey');
        gainedOrbit = true;
      }
      p.passed = true;
      SFX.play(gainedOrbit ? 'orbit_gain' : 'stone');
      addLog(`${p.name} used Orbital Meditation (1 EP, Closing Action): Regen ${p.regen}, Orbit updated & Turn Passed.`, 'text-cyan-300');
      if (G.isTutorial && p.id === 1) {
        const _tMedStep = typeof getTutorialStepId === 'function' ? getTutorialStepId() : null;
        let epBeforeRefill = p.energyPool;
        let actualGain = 0;
        if (_tMedStep === 'meditate' || _tMedStep === 'cash_blue_meditate') {
          const homeBonus = hasHomeBaseAdvantage(p) ? 1 : 0;
          const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
          actualGain = Math.min(epGain, p.energyBank, Math.max(0, 18 - p.energyPool));
          p.energyBank -= actualGain;
          p.energyPool += actualGain;
          G.round++;
          addLog(`New Round ${G.round}! ${p.name} refilled +${actualGain} EP (${epBeforeRefill} → ${p.energyPool} EP).`, 'text-emerald-300 font-bold');
          if (typeof CombatFX !== 'undefined' && typeof CombatFX.holdForFX === 'function') CombatFX.holdForFX(480);
        }
        G.tutorialLastOutcome = {
          kind: 'meditate',
          mode: 'orbital',
          epSpent: epBefore - epBeforeRefill,
          regenBefore,
          regenAfter: p.regen,
          orbitBefore: orbitBeforeLen,
          orbitAfter: p.orbit.length,
          addedOrbit,
          epBeforeRefill,
          epAfterRefill: p.energyPool,
          refillGain: actualGain,
          cashedBlue: !!(G.tutorialFlags && G.tutorialFlags.cashedBlue)
        };
      }
      endActionTurn();
    }

    function doPowerMeditate(epAmount) {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (epAmount < 2 || epAmount > 5) return;
      const epBefore = p.energyPool;
      const regenBefore = p.regen;
      const orbitBeforeLen = p.orbit.length;
      if (!spendEP(p, epAmount)) return;
      if (G.isTutorial && p.id === 1 && G.tutorialFlags) G.tutorialFlags.meditated = true;
      p.regen = Math.min(6, p.regen + epAmount);
      p.passed = true;
      SFX.play('stone');
      addLog(`${p.name} used Power Meditate (${epAmount} EP, Closing Action): Regen ${p.regen} & Turn Passed.`, 'text-cyan-300');
      if (G.isTutorial && p.id === 1) {
        const _tMedStep = typeof getTutorialStepId === 'function' ? getTutorialStepId() : null;
        let epBeforeRefill = p.energyPool;
        let actualGain = 0;
        if (_tMedStep === 'meditate' || _tMedStep === 'cash_blue_meditate') {
          const homeBonus = hasHomeBaseAdvantage(p) ? 1 : 0;
          const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
          actualGain = Math.min(epGain, p.energyBank, Math.max(0, 18 - p.energyPool));
          p.energyBank -= actualGain;
          p.energyPool += actualGain;
          G.round++;
          addLog(`New Round ${G.round}! ${p.name} refilled +${actualGain} EP (${epBeforeRefill} → ${p.energyPool} EP).`, 'text-emerald-300 font-bold');
          if (typeof CombatFX !== 'undefined' && typeof CombatFX.holdForFX === 'function') CombatFX.holdForFX(480);
        }
        G.tutorialLastOutcome = {
          kind: 'meditate',
          mode: 'power',
          epSpent: epAmount,
          regenBefore,
          regenAfter: p.regen,
          orbitBefore: orbitBeforeLen,
          orbitAfter: p.orbit.length,
          addedOrbit: [],
          epBeforeRefill,
          epAfterRefill: p.energyPool,
          refillGain: actualGain,
          cashedBlue: !!(G.tutorialFlags && G.tutorialFlags.cashedBlue)
        };
      }
      endActionTurn();
    }

    function doDrawBlueprint() {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (p.hand.length >= getHandCap(p)) return;
      if (p.deck.length === 0 && p.discard.length > 0) {
        p.deck = shuffle(p.discard.splice(0));
        addLog(`${p.name} reshuffled ${p.deck.length} discarded Blueprint(s) into deck.`, 'text-cyan-300');
      }
      if (p.deck.length === 0) return;
      if (!spendEP(p, 1)) return;
      const card = p.deck.pop();
      p.hand.push(card);
      SFX.play('click');
      addLog(`${p.name} drew Blueprint: ${card.name} (${card.stars}★).`, 'text-slate-200');
      endActionTurn();
    }

    function doEquipBlueprint(idx, bayId = null) {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      const card = p.hand[idx];
      if (!card) return;
      const bay = bayId
        ? p.dock.find(b => b.id === bayId && b.status === 'empty' && b.shape === card.shape)
        : getEmptyBayForShape(p, card.shape);
      if (!bay) return;
      if (!spendEP(p, card.stars)) return;
      p.hand.splice(idx, 1);
      bay.status = 'equipped';
      bay.blueprint = card;
      SFX.play('equip');
      addLog(`${p.name} equipped ${card.name} to Dock Bay ${bay.id} (${card.stars} EP).`, 'text-emerald-300');
      endActionTurn();
      if (!EngineBridge.headless && G && G.vsAI && !G.aiVsAI && !G.rankedSpectate && !G.isTutorial && p && p.id === 1 && !p.isAI && card && card.shape === 'rect' && typeof window !== 'undefined' && typeof window.tdMaybePromptJitTutorial === 'function') {
        window.tdMaybePromptJitTutorial('act3');
      }
    }

    function doDiscardFromBay(bayId) {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (p.isAI || G.winner) return;
      const bay = p.dock.find(b => b.id === bayId && b.status === 'equipped' && b.blueprint);
      if (!bay) return;
      const bp = bay.blueprint;
      p.discard.push(bp);
      bay.status = 'empty';
      bay.blueprint = null;
      SFX.play('click');
      addLog(`${p.name} discarded ${bp.name} from Dock Bay ${bay.id}.`, 'text-slate-300');
      render();
    }

    function doDiscardFromHand(idx) {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (p.isAI || G.winner) return;
      const card = p.hand[idx];
      if (!card) return;
      p.hand.splice(idx, 1);
      p.discard.push(card);
      SFX.play('click');
      addLog(`${p.name} discarded ${card.name} from hand.`, 'text-slate-300');
      render();
    }

    function doCashBlueOrbit() {
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players[G.activePlayer];
      if (p.cashedBlueThisTurn || p.energyPool >= 18) return;
      const idx = p.orbit.indexOf('blue');
      if (idx === -1) return;
      const epBefore = p.energyPool;
      p.orbit.splice(idx, 1);
      p.energyPool = Math.min(18, p.energyPool + 1);
      p.cashedBlueThisTurn = true;
      if (G.isTutorial && p.id === 1 && G.tutorialFlags) {
        G.tutorialFlags.cashedBlue = true;
        G.tutorialLastOutcome = {
          kind: 'cash_blue',
          epBefore,
          epAfter: p.energyPool,
          orbitAfter: p.orbit.length
        };
      }
      SFX.play('click');
      addLog(`${p.name} cashed 1 Blue Stone from Orbit for +1 EP (0-Action).`, 'text-cyan-300');
      render();
    }

    function doPass() {
      if (!G || G.winner) return;
      if (isReactionLockActive()) return;
      if (isPendingHangarLaunch(G.activePlayer)) return;
      const p = G.players && G.players[G.activePlayer];
      if (!p || p.passed) return;
      p.passed = true;
      SFX.play('click');
      addLog(`${p.name} passed for the remainder of Round ${G.round}.`, 'text-slate-400');
      endActionTurn();
    }

    // Board & Node Click Handling
    function executeDefenseSwarm(p, pl) {
      if (!G || !p || !pl || pl.disabledThisRound || p.energyPool < 2) return false;
      const opp = G.players[p.id === 1 ? 2 : 1];
      const adjPlats = G.platforms.filter(ep => ep.owner !== p.id && platDist(pl, ep.row, ep.col) <= 1);
      const targets = adjPlats.map(ep => ({ kind: 'plat', plat: ep, r: ep.row, c: ep.col, name: ep.name }));
      if (opp && opp.hero && platDist(pl, opp.hero.row, opp.hero.col) <= 1) {
        const oppRiding = adjPlats.some(ep => isHeroRiding(opp, ep)) || G.platforms.some(ep => ep.owner === opp.id && isHeroRiding(opp, ep));
        if (!oppRiding) {
          targets.push({ kind: 'hero', hero: opp, r: opp.hero.row, c: opp.hero.col, name: opp.name || 'Enemy Hero' });
        }
      }
      if (targets.length === 0) return false;
      spendEP(p, 2);
      G.actionMode = null;
      G.selectedBoardItem = null;
      G.radialSubmenu = null;
      const _isTutSwarm = !!(G.isTutorial && p.id === 1 && typeof getTutorialStepId === 'function' && getTutorialStepId() === 'swarm_defense');
      if (G.isTutorial && p.id === 1 && G.tutorialFlags) G.tutorialFlags.pdsUsed = true;
      const swarmRolls = targets.map(() => d(4));
      if (_isTutSwarm) {
        let hitCnt = swarmRolls.filter(r => r >= 3).length;
        const minHits = Math.min(2, targets.length);
        for (let i = 0; i < swarmRolls.length && hitCnt < minHits; i++) {
          if (swarmRolls[i] < 3) {
            swarmRolls[i] = (i % 2 === 0) ? 3 : 4;
            hitCnt++;
          }
        }
      }
      let totalHits = 0;
      let totalDmg = 0;
      let destroyedCount = 0;
      const rollParts = [];
      for (let ti = 0; ti < targets.length; ti++) {
        const tgt = targets[ti];
        const roll = swarmRolls[ti];
        const dmg = roll >= 3 ? 1 : 0;
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('attack', { r: pl.row, c: pl.col }, { r: tgt.r, c: tgt.c }, p.id);
        }
        if (typeof CombatFX !== 'undefined' && CombatFX.playPds) CombatFX.playPds(p.id, pl, tgt.r, tgt.c);
        if (dmg > 0) {
          totalHits++;
          if (typeof CombatFX !== 'undefined' && CombatFX.playHitImpact) CombatFX.playHitImpact(tgt.r, tgt.c, p.id, false);
        }
        let applied = dmg;
        if (dmg > 0 && tgt.kind === 'plat') {
          applied = Math.max(0, dmg - (tgt.plat.armor || 0));
          const minHp = typeof hasTetherWallProtection === 'function' && hasTetherWallProtection(tgt.plat, G) ? 1 : 0;
          tgt.plat.hp = Math.max(minHp, tgt.plat.hp - applied);
          if (G.stats && applied > 0) G.stats.dmgToPlat[p.id] = (G.stats.dmgToPlat[p.id] || 0) + applied;
          if (tgt.plat.hp <= 0) {
            destroyedCount++;
            destroyPlatform(tgt.plat, p, G.players[tgt.plat.owner]);
          }
        } else if (dmg > 0 && tgt.kind === 'hero') {
          recordHeroHitSource(tgt.hero, { kind: 'swarm', weaponName: 'Point-Defense Swarm', unitId: pl.bpId, unitName: pl.name, fromR: pl.row, fromC: pl.col, dmg, hpBefore: tgt.hero.hp });
          tgt.hero.hp = Math.max(0, tgt.hero.hp - dmg);
        }
        totalDmg += applied;
        if (typeof spawnCombatFloat === 'function') {
          spawnCombatFloat(tgt.r, tgt.c, applied > 0 ? `-${applied}` : (dmg > 0 ? 'ARMOR' : 'MISS'), applied > 0 ? 'dmg' : 'blk');
        }
        if (typeof spawnD4RollChip === 'function') spawnD4RollChip(tgt.r, tgt.c, [roll], 'atk', 'PDS');
        rollParts.push(`${tgt.name.replace(/\s*\([^)]*\)/, '')}: d4=${roll}${applied > 0 ? ` (-${applied})` : ''}`);
      }
      if (G.isTutorial && p.id === 1) {
        G.tutorialLastOutcome = {
          kind: 'pds',
          platName: pl.name,
          targetsCount: targets.length,
          rolls: [...swarmRolls],
          hits: totalHits,
          totalDmg,
          destroyedCount
        };
        if (typeof CombatFX !== 'undefined' && typeof CombatFX.holdForFX === 'function') {
          CombatFX.holdForFX(destroyedCount > 0 ? 1150 : 650);
        }
      }
      if (typeof SFX !== 'undefined' && SFX.play) SFX.play(totalHits > 0 ? 'hit' : 'miss');
      if (typeof addLog === 'function') {
        addLog(`Point-Defense Swarm blasts ALL ${targets.length} adjacent target${targets.length === 1 ? '' : 's'} (${rollParts.join(', ')}) — ${totalDmg} total dmg!`, 'text-rose-300');
      }
      endActionTurn();
      return true;
    }

    function onCellClick(r, c, allowAI = false) {
      const _mbLock = (typeof document !== 'undefined') && document.getElementById('modalBackdrop')?.dataset?.reactionLock === '1';
      if (G.winner || UIState.fxPaused || UIState.introPaused || G.passDevicePending || (!allowAI && _mbLock && !G.pendingReaction)) return;
      if (!allowAI && G.pendingReaction && G.pendingReaction.kind === 'phalanx_advance') {
        const rx = G.pendingReaction;
        const hit = (rx.tiles || []).find(t => t.r === r && t.c === c);
        if (hit && typeof rx.onSelect === 'function') rx.onSelect(hit);
        return;
      }
      const p = G.players[G.activePlayer];
      if (p.isAI && !allowAI) return;
      const mode = G.actionMode;
      if (mode && typeof isTutorialHudTour === 'function' && isTutorialHudTour()) { G.actionMode = null; render(); return; }
      if (!mode) {
        if (isPendingHangarLaunch(p.id)) {
          const launched = G.platforms.find(x => x.id === G.pendingHangarLaunch.platId);
          if (launched) {
            G.radialSubmenu = null;
            G.selectedPlatformId = launched.id;
            G.selectedBoardItem = { type: 'platform', id: launched.id, row: launched.row, col: launched.col };
            render();
            return;
          }
        }
        // Direct-Select 1-Tap Execution (v0.21.0):
        // When a friendly Hero or Platform is already selected, tapping a highlighted
        // Move or Attack tile executes immediately in 1 tap.
        const _curSel = G.selectedBoardItem;
        if (!allowAI && _curSel && !G.pendingReaction) {
          if (_curSel.type === 'hero' && _curSel.pid === p.id) {
            const _hDist = boardDist(p.hero.row, p.hero.col, r, c);
            const _occP = platformAt(r, c);
            const _occH = heroAt(r, c);
            const _tutMoveOk = !G.isTutorial || (typeof isTutorialActionAllowed !== 'function') || isTutorialActionAllowed('move_hero');
            if (_tutMoveOk && _hDist === 1 && p.energyPool >= 1 && (!_occP || _occP.owner === p.id) && (!_occH || _occH.id === p.id)) {
              const _ridingAny = G.platforms.some(x => x.owner === p.id && isHeroRiding(p, x));
              G.radialSubmenu = null;
              G.actionMode = { type: 'move_hero', dismount: _ridingAny };
              return onCellClick(r, c, allowAI);
            }
          } else if (_curSel.type === 'platform') {
            const _selPl = G.platforms.find(x => x.id === _curSel.id && x.owner === p.id);
            if (_selPl && canUsePlatAction(p, _selPl)) {
              const _scost = SHAPE_COST[_selPl.shape];
              const _isFree = !!_selPl.freeBonusAction || (isPendingHangarLaunch(p.id) && G.pendingHangarLaunch && G.pendingHangarLaunch.platId === _selPl.id);
              const _atkCost = _isFree ? 0 : _scost;
              const _effRng = typeof getEffectiveRange === 'function' ? getEffectiveRange(_selPl, G) : _selPl.range;
              const _tgtPl = platformAt(r, c);
              const _tgtH = heroAt(r, c);
              const _hasEnemy = !!((_tgtPl && _tgtPl.owner !== p.id) || (_tgtH && _tgtH.id !== p.id));
              const _pDist = platDist(_selPl, r, c);
              const _tutAtkOk = !G.isTutorial || ((typeof isTutorialActionAllowed !== 'function' || isTutorialActionAllowed('atk_plat')) && !(typeof getTutorialStepId === 'function' && getTutorialStepId() === 'exhaust_ep' && p.energyPool >= 2));
              if (_hasEnemy && _tutAtkOk && _pDist >= 1 && _pDist <= _effRng && p.energyPool >= _atkCost) {
                if (hasBpAbility(_selPl, 'twin_needle')) {
                  G.radialSubmenu = 'twin_needle_atk';
                  SFX.play('click');
                  render();
                  return;
                }
                G.radialSubmenu = null;
                G.actionMode = { type: 'attack', platId: _selPl.id, splitMode: false };
                return onCellClick(r, c, allowAI);
              }
              const _isSlip = !_isFree && hasBpAbility(_selPl, 'slipstream') && !_selPl.slipstreamUsed && !_tgtPl;
              const _moveCost = (_isFree || _isSlip) ? 0 : _scost;
              const _mDist = boardDist(_selPl.row, _selPl.col, r, c);
              const _tutMoveOk = !G.isTutorial || (typeof isTutorialActionAllowed !== 'function') || isTutorialActionAllowed('move_plat');
              if (!_hasEnemy && !(_tgtPl && _tgtPl.owner === p.id) && _tutMoveOk && _mDist > 0 && _mDist <= _selPl.move && p.energyPool >= _moveCost && canMovePlatformTo(p, r, c, _selPl)) {
                G.radialSubmenu = null;
                G.actionMode = { type: 'move_platform', platId: _selPl.id };
                return onCellClick(r, c, allowAI);
              }
            }
          }
        }
        G.radialSubmenu = null;
        const pl = platformAt(r, c);
        const h = heroAt(r, c);
        if (pl) {
          const samePlat = G.selectedBoardItem && G.selectedBoardItem.type === 'platform' && G.selectedBoardItem.id === pl.id;
          const sameHero = h && G.selectedBoardItem && G.selectedBoardItem.type === 'hero' && G.selectedBoardItem.pid === h.id;
          if (samePlat && h) {
            G.selectedPlatformId = null;
            G.selectedBoardItem = { type: 'hero', pid: h.id, row: r, col: c };
          } else if (samePlat || sameHero) {
            G.selectedPlatformId = null;
            G.selectedBoardItem = null;
          } else {
            G.selectedPlatformId = pl.owner === p.id ? pl.id : null;
            G.selectedBoardItem = { type: 'platform', id: pl.id, row: r, col: c };
          }
          SFX.play('click');
          render();
        } else if (h) {
          const sameHero = G.selectedBoardItem && G.selectedBoardItem.type === 'hero' && G.selectedBoardItem.pid === h.id;
          G.selectedPlatformId = null;
          G.selectedBoardItem = sameHero ? null : { type: 'hero', pid: h.id, row: r, col: c };
          SFX.play('click');
          render();
        } else {
          const sameCell = G.selectedBoardItem && G.selectedBoardItem.type === 'cell' && G.selectedBoardItem.row === r && G.selectedBoardItem.col === c;
          G.selectedPlatformId = null;
          G.selectedBoardItem = sameCell ? null : { type: 'cell', row: r, col: c };
          SFX.play('click');
          render();
        }
        return;
      }

      const _prevMode = G.actionMode;
      const _prevEP = p.energyPool;
      const _prevActive = G.activePlayer;
      const _prevRx = G.pendingReaction;
      const _prevHR = p.hero.row, _prevHC = p.hero.col;
      const _prevPlatCount = G.platforms.length;
      const _runCellMode = () => {
      if (mode.type === 'move_hero') {
        const dist = boardDist(p.hero.row, p.hero.col, r, c);
        if (dist !== 1 || p.energyPool < 1) return;
        if (G.isTutorial && (getTutorialStepId() === 'mount_platform' || getTutorialStepId() === 'pilot_leviathan')) {
          const destPlat = platformAt(r, c);
          if (!destPlat || destPlat.owner !== 1) {
            showToast(getTutorialStepId() === 'pilot_leviathan' ? 'Step onto your Judgement Leviathan to pilot it!' : 'Step onto your Vanguard Bolt to pilot it!', 'info');
            return;
          }
        }
        const occ = platformAt(r, c);
        const enemyHero = heroAt(r, c);
        if (enemyHero && enemyHero.id !== p.id) return;
        if (occ && occ.owner !== p.id) return;
        const _oldHR = p.hero.row, _oldHC = p.hero.col;
        const _epBefore = p.energyPool;
        const _wasRiding = G.platforms.some(pl => pl.owner === p.id && isHeroRiding(p, pl));
        spendEP(p, 1);
        p.hero.row = r;
        p.hero.col = c;
        if (G.isTutorial && p.id === 1 && G.tutorialFlags) {
          G.tutorialFlags.heroMoved = true;
          G.tutorialLastOutcome = {
            kind: (occ && occ.owner === p.id) ? 'mount_plat' : 'move_hero',
            fromR: _oldHR,
            fromC: _oldHC,
            toR: r,
            toC: c,
            epBefore: _epBefore,
            epAfter: p.energyPool,
            platName: occ ? occ.name : null,
            shape: occ ? occ.shape : null
          };
        }
        G.recentAnim = { kind: 'move_hero', heroPid: p.id, ts: Date.now() };
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r, c }, p.id);
        }
        if (occ && occ.owner === p.id) {
          CombatFX.playHeroMount(r, c, p.id, true);
        } else if (_wasRiding) {
          CombatFX.playHeroMount(r, c, p.id, false);
        } else {
          SFX.play('click');
          CombatFX.holdForFX(320);
        }
        addLog(`${p.name} ${mode.dismount ? 'dismounted/moved' : 'moved'} Hero to (${r + 1},${c + 1}) for 1 EP.`, 'text-amber-300');
        triggerRetaliatoryJudgement(p, r, c, null);
        endActionTurn();
      } else if (mode.type === 'summon') {
        const bp = mode.bp;
        // Allow summoning onto any valid glowing square during tutorial
        const cost = getSummonCost(p, bp, r, c, G);
        if (p.energyPool < cost) return;
        const bay = mode.bayId
          ? p.dock.find(b => b.id === mode.bayId && b.status === 'equipped' && b.blueprint)
          : p.dock.find(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === bp.id);
        if (!bay) return;
        const backCell = canSummonAt(p, bp, r, c);
        if (!backCell) return;
        if (bp.shape === 'rect') {
          const validBacks = getValidRectBackCells(p, r, c);
          if (!validBacks.length) return;
          G.actionMode = { type: 'summon_orient', bp, bayId: bay.id, r, c, cost, dirs: validBacks, dirIdx: 0 };
          SFX.play('click');
          render();
          return;
        }
        const epBefore = p.energyPool;
        const regenBefore = p.regen;
        spendEP(p, cost);
        summonFromDockBay(p, bay, r, c, backCell);
        if (G.isTutorial && p.id === 1) {
          G.tutorialLastOutcome = {
            kind: 'summon',
            platName: bp.name,
            shape: bp.shape,
            row: r,
            col: c,
            cost,
            epBefore,
            epAfter: p.energyPool,
            regenBefore,
            regenAfter: p.regen
          };
        }
        SFX.play('summon');
        CombatFX.holdForFX(460);
        addLog(`${p.name} summoned ${bp.name} at (${r + 1},${c + 1}) for ${cost} EP.`, 'text-emerald-300');
        endActionTurn();
      } else if (mode.type === 'summon_orient') {
        const hitIdx = mode.dirs.findIndex(([br, bc]) => br === r && bc === c);
        if (hitIdx !== -1) {
          if (hitIdx === mode.dirIdx) {
            const bay = p.dock.find(b => b.id === mode.bayId && b.status === 'equipped' && b.blueprint);
            if (!bay || p.energyPool < mode.cost) return;
            spendEP(p, mode.cost);
            summonFromDockBay(p, bay, mode.r, mode.c, mode.dirs[mode.dirIdx]);
            SFX.play('summon');
            addLog(`${p.name} summoned ${mode.bp.name} at (${mode.r + 1},${mode.c + 1}) for ${mode.cost} EP.`, 'text-emerald-300');
            endActionTurn();
          } else {
            mode.dirIdx = hitIdx;
            SFX.play('click');
            render();
          }
          return;
        }
        if (r === mode.r && c === mode.c) {
          mode.dirIdx = (mode.dirIdx + 1) % mode.dirs.length;
          SFX.play('click');
          render();
          return;
        }
        const altBack = canSummonAt(p, mode.bp, r, c);
        const altCost = getSummonCost(p, mode.bp, r, c, G);
        if (altBack && p.energyPool >= altCost) {
          const validBacks = getValidRectBackCells(p, r, c);
          if (validBacks.length) {
            G.actionMode = { type: 'summon_orient', bp: mode.bp, bayId: mode.bayId, r, c, cost: altCost, dirs: validBacks, dirIdx: 0 };
            SFX.play('click');
            render();
          }
        }
      } else if (mode.type === 'move_platform') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || !canUsePlatAction(p, pl)) return;
        if (isPendingHangarLaunch(p.id) && G.pendingHangarLaunch.platId !== pl.id) return;
        const dist = boardDist(pl.row, pl.col, r, c);
        const isFreeLaunch = !!pl.freeBonusAction || !!(G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id);
        const useSlipstream = !isFreeLaunch && hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !platformAt(r, c);
        const cost = (useSlipstream || isFreeLaunch) ? 0 : SHAPE_COST[pl.shape];
        if (dist === 0 || dist > pl.move || p.energyPool < cost) return;
        if (!canMovePlatformTo(p, r, c, pl)) return;
        if (isFreeLaunch) {
          pl.freeBonusAction = false;
          if (G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id) G.pendingHangarLaunch = null;
        }
        const wasRiding = isHeroRiding(p, pl);
        const oldR = pl.row, oldC = pl.col;
        const epBefore = p.energyPool;
        const dr = r - pl.row, dc = c - pl.col;
        spendPlatAction(p, pl, isFreeLaunch);
        if (cost > 0) spendEP(p, cost);
        if (useSlipstream) pl.slipstreamUsed = true;
        pl.row = r;
        pl.col = c;
        if (pl.shape === 'rect') {
          pl.backRow += dr;
          pl.backCol += dc;
        }
        if (wasRiding) {
          p.hero.row += dr;
          p.hero.col += dc;
        }
        if (G.isTutorial && p.id === 1 && G.tutorialFlags) {
          G.tutorialFlags.platMoved = true;
          G.tutorialLastOutcome = {
            kind: 'move_platform',
            platName: pl.name,
            fromR: oldR,
            fromC: oldC,
            toR: r,
            toC: c,
            cost,
            epBefore,
            epAfter: p.energyPool,
            carriedHero: wasRiding
          };
        }
        G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? p.id : null, ts: Date.now() };
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('move', { r: r - dr, c: c - dc }, { r, c }, p.id);
        }
        SFX.play('click');
        if (useSlipstream) CombatFX.playAbilityCharge(pl, 'SLIPSTREAM', '#38bdf8', 720);
        else CombatFX.holdForFX(380);
        addLog(`${p.name} moved ${pl.name} to (${r + 1},${c + 1}) for ${cost} EP${isFreeLaunch ? ' (Hangar Launch)' : (useSlipstream ? ' (Slipstream)' : '')}.`, 'text-cyan-300');
        triggerRetaliatoryJudgement(p, r, c, pl);
        endActionTurn();
      } else if (mode.type === 'overcharge_dash') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || !canUsePlatAction(p, pl) || p.energyPool < 2) return;
        const dist = boardDist(pl.row, pl.col, r, c);
        const oppHome = p.id === 1 ? 0 : 5;
        if (dist === 0 || dist > 3) return;
        const dashCells = [[r, c]];
        if (pl.shape === 'rect') {
          const r2 = r + (pl.backRow - pl.row), c2 = c + (pl.backCol - pl.col);
          if (r2 < 0 || r2 >= 6 || c2 < 0 || c2 >= 4) return;
          dashCells.push([r2, c2]);
        }
        for (const [cr, cc] of dashCells) {
          if (cr === oppHome) return;
          const occ = platformAt(cr, cc);
          if (occ && occ.id !== pl.id) return;
          const eh = heroAt(cr, cc);
          if (eh && eh.id !== p.id) return;
        }
        const wasRiding = isHeroRiding(p, pl);
        const oldR = pl.row, oldC = pl.col;
        const dr = r - oldR, dc = c - oldC;
        spendPlatAction(p, pl);
        spendEP(p, 2);
        pl.row = r; pl.col = c;
        if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
        if (wasRiding) { p.hero.row += dr; p.hero.col += dc; }
        G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? p.id : null, ts: Date.now() };
        if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: oldR, c: oldC }, { r, c }, p.id);
        SFX.play('overcharge_dash');
        CombatFX.playAbilityCharge(pl, 'OVERCHARGE DASH', '#38bdf8', 860);
        if (typeof CombatFX.playOverchargeDash === 'function') CombatFX.playOverchargeDash(pl, oldR, oldC, r, c);
        addLog(`${pl.name} used Overcharge Dash (2 EP) to (${r + 1},${c + 1})!`, 'text-cyan-300 font-bold');
        triggerRetaliatoryJudgement(p, r, c, pl);
        endActionTurn();
      } else if (mode.type === 'phase_barrage') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.phaseBarrageUsed || !canUsePlatAction(p, pl) || p.energyPool < 3) return;
        const dist = platDist(pl, r, c);
        if (dist === 0 || dist > 3) return;
        const targetPlat = platformAt(r, c);
        const targetHero = heroAt(r, c);
        if ((!targetPlat || targetPlat.owner === p.id) && (!targetHero || targetHero.id === p.id)) return;
        pl.phaseBarrageUsed = true;
        spendPlatAction(p, pl);
        spendEP(p, 3);
        SFX.play('phase_barrage');
        CombatFX.playAbilityCharge(pl, 'PHASE BARRAGE', '#c084fc', 920);
        if (typeof CombatFX.playPhaseBarrage === 'function') CombatFX.playPhaseBarrage(pl, r, c);
        resolveCombatAttack(p, pl, r, c, targetPlat, targetHero, null, false, { ignoreArmor: true, phaseBarrage: true });
      } else if (mode.type === 'nanite_mend') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.mendedThisRound || !canUsePlatAction(p, pl) || p.energyPool < 2) return;
        const tp = platformAt(r, c);
        if (!tp || tp.owner !== p.id || platDist(pl, r, c) > 2 || tp.hp >= tp.maxHp) return;
        pl.mendedThisRound = true;
        spendPlatAction(p, pl);
        spendEP(p, 2);
        const beforeHp = tp.hp;
        tp.hp = Math.min(tp.maxHp, tp.hp + 2);
        const healed = tp.hp - beforeHp;
        SFX.play('nanite_mend');
        spawnCombatFloat(r, c, `+${healed} HP`, 'def');
        CombatFX.playAbilityCharge(pl, 'NANITE MEND', '#34d399', 840);
        if (typeof CombatFX.playNaniteMend === 'function') CombatFX.playNaniteMend(pl, r, c);
        addLog(`${pl.name} used Nanite Mend (2 EP) on ${tp.name} (+${healed} HP → ${tp.hp}/${tp.maxHp})!`, 'text-emerald-300 font-bold');
        endActionTurn();
      } else if (mode.type === 'hangar_launch') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.launchUsed || !canUsePlatAction(p, pl) || p.energyPool < 3) return;
        const tp = platformAt(r, c);
        if (!canBeHangarLaunched(p, pl, tp, G)) return;
        pl.launchUsed = true;
        tp.bonusActionUsed = true;
        tp.freeBonusAction = true;
        spendPlatAction(p, pl);
        spendEP(p, 3);
        G.pendingHangarLaunch = { platId: tp.id, owner: p.id };
        SFX.play('hangar_launch');
        spawnCombatFloat(tp.row, tp.col, 'LAUNCHED!', 'def');
        CombatFX.playAbilityCharge(pl, 'HANGAR LAUNCH', '#38bdf8', 840);
        if (typeof CombatFX.playHangarLaunch === 'function') CombatFX.playHangarLaunch(pl, tp.row, tp.col);
        addLog(`${pl.name} used Hangar Launch (3 EP) — ${tp.name} must immediately take a 0 EP Move or Attack!`, 'text-cyan-300 font-bold');
        G.actionMode = null;
        G.radialSubmenu = null;
        G.selectedBoardItem = { type: 'platform', id: tp.id, row: tp.row, col: tp.col };
        G.selectedPlatformId = tp.id;
        render();
      } else if (mode.type === 'tractor_surge') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || !canUsePlatAction(p, pl) || p.energyPool < 2) return;
        const tp = platformAt(r, c);
        if (!tp || tp.owner === p.id || platDist(pl, r, c) > 2) return;
        spendPlatAction(p, pl);
        spendEP(p, 2);
        const origR = tp.row, origC = tp.col;
        CombatFX.playAbilityCharge(pl, 'TRACTOR SURGE', '#a855f7', 860);
        const res = displacePlatform(tp, pl.row, pl.col, 'pull', G);
        if (typeof CombatFX.playTractorSurge === 'function') CombatFX.playTractorSurge(pl, origR, origC, res.moved ? res.r : origR, res.moved ? res.c : origC, !!res.moved);
        SFX.play(res.moved ? 'tractor_surge' : 'shield');
        if (res.moved) {
          spawnCombatFloat(res.r, res.c, 'PULLED!', 'dmg');
          addLog(`${pl.name} used Tractor Surge (2 EP) — pulled ${tp.name} to (${res.r + 1},${res.c + 1})!`, 'text-cyan-300 font-bold');
        } else {
          spawnCombatFloat(tp.row, tp.col, res.reason === 'gravitic_anchor' ? 'ANCHORED' : 'BLOCKED', 'blk');
          addLog(`${pl.name} used Tractor Surge (2 EP) on ${tp.name} — ${res.reason === 'gravitic_anchor' ? 'blocked by Gravitic Anchor!' : 'no legal pull tile.'}`, 'text-slate-300');
        }
        endActionTurn();
      } else if (mode.type === 'conduit_boost') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.disabledThisRound || pl.boostUsed || p.energyPool < 2) return;
        const tp = platformAt(r, c);
        if (!tp || tp.owner !== p.id || tp.id === pl.id || tp.bonusActionUsed || tp.disabledThisRound) return;
        if (!platCells(tp).some(([pr, pc]) => platDist(pl, pr, pc) === 1)) return;
        pl.boostUsed = true;
        tp.bonusActionUsed = true;
        tp.bonusActionsThisRound = (tp.bonusActionsThisRound || 0) + 1;
        tp.usedThisRound = (tp.actionsUsedThisRound || 0) >= getMaxPlatActions(tp);
        spendEP(p, 2);
        SFX.play('conduit_boost');
        spawnCombatFloat(tp.row, tp.col, '+1 ACTION', 'def');
        CombatFX.playAbilityCharge(pl, 'CONDUIT BOOST', '#fbbf24', 820);
        if (typeof CombatFX.playConduitBoost === 'function') CombatFX.playConduitBoost(pl, tp.row, tp.col);
        addLog(`${pl.name} used Conduit Boost (2 EP, 0-Action) — ${tp.name} gains +1 action this round!`, 'text-cyan-300 font-bold');
        G.actionMode = null;
        render();
      } else if (mode.type === 'cataclysm_core') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.cataclysmUsed || !canUsePlatAction(p, pl) || p.energyPool < 4) return;
        if (r < 0 || r >= 5 || c < 0 || c >= 3 || platDist(pl, r, c) > 3) return;
        pl.cataclysmUsed = true;
        G.reactionsLocked = true;
        spendPlatAction(p, pl);
        spendEP(p, 4);
        SFX.play('cataclysm_core');
        const zoneCells = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
        const hitEnemies = G.platforms.filter(en =>
          en.owner !== p.id && platCells(en).some(([er, ec]) => zoneCells.some(([zr, zc]) => er === zr && ec === zc))
        );
        CombatFX.playAbilityCharge(pl, 'CATACLYSM CORE', '#fb7185', 1080);
        if (typeof CombatFX.playCataclysmCore === 'function') CombatFX.playCataclysmCore(pl, r, c, hitEnemies.slice());
        addLog(`${pl.name} unleashes Cataclysm Core (4 EP) on 2×2 zone (${r + 1},${c + 1})–(${r + 2},${c + 2}) — Reactions LOCKED this turn!`, 'text-rose-400 font-bold');
        hitEnemies.forEach(en => {
          const minHp = hasTetherWallProtection(en, G) ? 1 : 0;
          const prevHp = en.hp;
          en.hp = Math.max(minHp, en.hp - 2);
          const dealt = prevHp - en.hp;
          spawnCombatFloat(en.row, en.col, dealt > 0 ? `-${dealt} TRUE` : 'TETHERED', 'dmg');
          addLog(`Cataclysm Core deals ${dealt} true dmg to ${en.name}${minHp === 1 && prevHp - 2 < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-rose-300');
          if (en.hp <= 0) destroyPlatform(en, p, G.players[en.owner]);
        });
        endActionTurn();
      } else if (mode.type === 'blitz') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl) return;
        if (!mode.moved) {
          if (!canUsePlatAction(p, pl) || p.energyPool < 2) return;
          const dist = boardDist(pl.row, pl.col, r, c);
          if (dist === 0 || dist > pl.move || !canMovePlatformTo(p, r, c, pl)) return;
          const wasRiding = isHeroRiding(p, pl);
          const oldR = pl.row, oldC = pl.col;
          const dr = r - oldR, dc = c - oldC;
          spendPlatAction(p, pl);
          spendEP(p, 2);
          pl.row = r; pl.col = c;
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasRiding) { p.hero.row += dr; p.hero.col += dc; }
          SFX.play('blitz_maneuver');
          CombatFX.playAbilityCharge(pl, 'BLITZ MANEUVER', '#fbbf24', 760);
          if (typeof CombatFX.playBlitzManeuver === 'function') CombatFX.playBlitzManeuver(pl, oldR, oldC, r, c);
          triggerRetaliatoryJudgement(p, r, c, pl);
          if (G.winner || !G.platforms.includes(pl) || pl.hp <= 0) {
            if (!G.winner) endActionTurn();
            else render();
            return;
          }
          const opp = G.players[p.id === 1 ? 2 : 1];
          const effRange = getEffectiveRange(pl, G);
          const hasTarget = (platDist(pl, opp.hero.row, opp.hero.col) <= effRange) ||
            G.platforms.some(tp => tp.owner !== p.id && platCells(tp).some(([tr, tc]) => platDist(pl, tr, tc) <= effRange));
          if (!hasTarget) {
            addLog(`${pl.name} Blitz-moved to (${r + 1},${c + 1}) for 2 EP (no target in range).`, 'text-cyan-300');
            endActionTurn();
            return;
          }
          G.actionMode = { type: 'blitz', platId: pl.id, moved: true };
          addLog(`${pl.name} Blitz-moved to (${r + 1},${c + 1}) for 2 EP — select attack target!`, 'text-cyan-300');
          render();
          return;
        } else {
          const dist = platDist(pl, r, c);
          if (dist === 0 || dist > pl.range) return;
          const targetPlat = platformAt(r, c);
          const targetHero = heroAt(r, c);
          if ((!targetPlat || targetPlat.owner === p.id) && (!targetHero || targetHero.id === p.id)) return;
          resolveCombatAttack(p, pl, r, c, targetPlat, targetHero);
        }
      } else if (mode.type === 'attack') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || !canUsePlatAction(p, pl)) return;
        if (isPendingHangarLaunch(p.id) && G.pendingHangarLaunch.platId !== pl.id) return;
        const dist = platDist(pl, r, c);
        const effRng = getEffectiveRange(pl, G);
        const isFreeLaunch = !!pl.freeBonusAction || !!(G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id);
        const cost = isFreeLaunch ? 0 : SHAPE_COST[pl.shape];
        if (dist === 0 || dist > effRng || p.energyPool < cost) return;
        const targetPlat = platformAt(r, c);
        const targetHero = heroAt(r, c);
        if ((!targetPlat || targetPlat.owner === p.id) && (!targetHero || targetHero.id === p.id)) return;
        if (mode.splitFirst === undefined && hasBpAbility(pl, 'twin_needle') && mode.splitMode) {
          G.actionMode = { type: 'attack', platId: pl.id, splitMode: true, splitFirst: { r, c, targetPlat, targetHero } };
          addLog(`Twin Needle Split Focus: target 1 locked at (${r + 1},${c + 1}). Pick 2nd target!`, 'text-rose-300');
          render();
          return;
        }
        if (dist > pl.range) pl.relayEchoUsed = true;
        if (isFreeLaunch) {
          pl.freeBonusAction = false;
          if (G.pendingHangarLaunch && G.pendingHangarLaunch.platId === pl.id) G.pendingHangarLaunch = null;
        }
        spendPlatAction(p, pl, isFreeLaunch);
        if (cost > 0) spendEP(p, cost);
        resolveCombatAttack(p, pl, r, c, targetPlat, targetHero, mode.splitFirst || null);
      } else if (mode.type === 'obliteration_beam') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.obliteratedThisRound || !canUsePlatAction(p, pl)) return;
        const dist = platDist(pl, r, c);
        const cost = SHAPE_COST[pl.shape];
        if (dist === 0 || dist > pl.range || p.energyPool < cost) return;
        const targetHero = heroAt(r, c);
        if (!targetHero || targetHero.id === p.id) return;
        pl.obliteratedThisRound = true;
        if (G.isTutorial && p.id === 1 && G.tutorialFlags) G.tutorialFlags.beamUsed = true;
        spendPlatAction(p, pl);
        spendEP(p, cost);
        resolveCombatAttack(p, pl, r, c, null, targetHero, null, true);
      } else if (mode.type === 'mortar') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.disabledThisRound || platDist(pl, r, c) !== 2 || p.energyPool < 3) return;
        spendEP(p, 3);
        const roll = d(4);
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('attack', { r: pl.row, c: pl.col }, { r, c }, p.id);
        }
        CombatFX.playMortar(p.id, pl, r, c, roll >= 3);
        if (roll >= 3) {
          SFX.play('hit');
          spawnCombatFloat(r, c, '-1 SPLASH', 'dmg');
          spawnD4RollChip(r, c, [roll], 'atk', 'MRT');
          addLog(`Shrapnel Mortar (d4=${roll}) hits (${r + 1},${c + 1}) and adjacent enemies for 1 dmg!`, 'text-rose-300 font-bold');
          const hitPlats = G.platforms.filter(x => x.owner !== p.id && platDist(x, r, c) <= 1);
          hitPlats.forEach(tp => {
            const mdmg = Math.max(0, 1 - getEffectiveArmor(tp, G));
            const minHp = hasTetherWallProtection(tp, G) ? 1 : 0;
            const prevHp = tp.hp;
            tp.hp = Math.max(minHp, tp.hp - mdmg);
            const dealt = prevHp - tp.hp;
            addLog(`Shrapnel hits ${tp.name} for ${dealt} dmg${minHp === 1 && prevHp - mdmg < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-rose-300');
            if (tp.hp <= 0) destroyPlatform(tp, p, G.players[tp.owner], { skipApexDrain: true });
          });
          const opp = G.players[p.id === 1 ? 2 : 1];
          if (boardDist(opp.hero.row, opp.hero.col, r, c) <= 1 && !platformAt(opp.hero.row, opp.hero.col)) {
            recordHeroHitSource(opp, { kind: 'shrapnel', weaponName: 'Shrapnel Mortar', unitId: pl.bpId, unitName: pl.name, fromR: pl.row, fromC: pl.col, dmg: 1, hpBefore: opp.hp });
            opp.hp = Math.max(0, opp.hp - 1);
          }
        } else {
          SFX.play('miss');
          spawnCombatFloat(r, c, 'MISS', 'blk');
          spawnD4RollChip(r, c, [roll], 'atk', 'MRT');
          addLog(`Shrapnel Mortar (d4=${roll}) missed!`, 'text-slate-400');
        }
        endActionTurn();
      } else if (mode.type === 'pds') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        if (!pl || pl.disabledThisRound || platDist(pl, r, c) > 1 || p.energyPool < 2) return;
        const targetPlat = platformAt(r, c);
        const targetHero = heroAt(r, c);
        if ((!targetPlat || targetPlat.owner === p.id) && (!targetHero || targetHero.id === p.id)) return;
        executeDefenseSwarm(p, pl);
      } else if (mode.type === 'telepathrow_target') {
        const targetPlat = platformAt(r, c);
        const targetHero = heroAt(r, c);
        if ((!targetPlat || targetPlat.owner === p.id) && (!targetHero || targetHero.id === p.id)) return;
        if (!mode.fromOrbit && !G.nodes[mode.nodeKey]) {
          CombatFX.clearDuelTracer('telepathrow');
          G.actionMode = null;
          render();
          return;
        }
        const dist = mode.fromOrbit
          ? boardDist(mode.srcRow, mode.srcCol, r, c)
          : spaceToNodeDist(r, c, mode.srcRow, mode.srcCol);
        const totalCost = mode.baseCost + mode.forceEP;
        if (p.energyPool < totalCost) return;
        CombatFX.clearDuelTracer('telepathrow');
        if (mode.fromOrbit) {
          spendEP(p, totalCost);
          const idx = p.orbit.indexOf('red');
          if (idx !== -1) p.orbit.splice(idx, 1);
          resolveTelepathrow(p, mode.forceEP, dist, r, c, targetPlat, targetHero, { fromOrbit: true });
        } else {
          const entryCost = 1 + mode.baseCost;
          spendEP(p, entryCost);
          initiateAbsorbOrDuel(p, mode.nodeKey, mode.srcRow, mode.srcCol, () => {
            if (mode.forceEP > 1) spendEP(p, mode.forceEP - 1);
            delete G.nodes[mode.nodeKey];
            resolveTelepathrow(p, mode.forceEP, dist, r, c, targetPlat, targetHero, { fromOrbit: false, srcNode: { nr: mode.srcRow, nc: mode.srcCol } });
          }, 'Telepathrow');
        }
      }
      };
      _runCellMode();
      // Escape/Switch out of actionMode when clicking an invalid/off-target tile (no more traps)
      if (!allowAI && !G.isTutorial && _prevMode && G.actionMode === _prevMode &&
          p.energyPool === _prevEP && G.activePlayer === _prevActive &&
          G.pendingReaction === _prevRx && p.hero.row === _prevHR && p.hero.col === _prevHC &&
          G.platforms.length === _prevPlatCount &&
          _prevMode.type !== 'summon_orient' && !isPendingHangarLaunch(p.id) &&
          !(_prevMode.type === 'blitz' && _prevMode.moved)) {
        G.actionMode = null;
        G.radialSubmenu = null;
        const _clickedPl = platformAt(r, c);
        const _clickedH = heroAt(r, c);
        if ((_clickedPl && _clickedPl.owner === p.id) || (_clickedH && _clickedH.id === p.id)) {
          return onCellClick(r, c, false);
        }
        G.selectedPlatformId = null;
        G.selectedBoardItem = null;
        SFX.play('click');
        render();
      }
    }

    function onNodeClick(nr, nc) {
      const _mbLock = (typeof document !== 'undefined') && document.getElementById('modalBackdrop')?.dataset?.reactionLock === '1';
      if (G.winner || UIState.fxPaused || UIState.introPaused || G.passDevicePending || (_mbLock && !G.pendingReaction)) return;
      const p = G.players[G.activePlayer];
      if (p.isAI) return;
      if (isPendingHangarLaunch(p.id)) return;
      const mode = G.actionMode;
      if (mode && typeof isTutorialHudTour === 'function' && isTutorialHudTour()) { G.actionMode = null; render(); return; }
      const key = `${nr},${nc}`;
      if (!mode) {
        G.radialSubmenu = null;
        const sameNode = G.selectedBoardItem && G.selectedBoardItem.type === 'node' && G.selectedBoardItem.key === key;
        G.selectedPlatformId = null;
        G.selectedBoardItem = sameNode ? null : { type: 'node', key, nr, nc };
        SFX.play('click');
        render();
        return;
      }

      const _prevNMode = G.actionMode;
      const _prevNEP = p.energyPool;
      const _prevNActive = G.activePlayer;
      const _prevNCount = Object.keys(G.nodes).length;
      const _runNodeMode = () => {
      if (mode.type === 'play_stone') {
        if (G.nodes[key] || (nr === 3 && nc === 2)) return;
        const dist = getEffectiveNodeDist(p, nr, nc);
        const cost = 1 + dist;
        if (p.energyPool < cost) return;
        if (mode.source === 'pool' && p.stonePool <= 0) return;
        if (mode.source === 'orbit' && countOrbit(p, 'grey') <= 0) return;
        spendEP(p, cost);
        if (mode.source === 'pool') p.stonePool--;
        else p.orbit.splice(p.orbit.indexOf('grey'), 1);
        G.nodes[key] = { type: 'grey', owner: p.id };
        SFX.play('stone');
        addLog(`${p.name} placed a Summoning Stone on node (${nr},${nc}) for ${cost} EP.`, 'text-slate-200');
        endActionTurn();
      } else if (mode.type === 'absorb_telepa') {
        const node = G.nodes[key];
        if (!node || node.type !== 'red') return;
        const opp = G.players[p.id === 1 ? 2 : 1];
        const oppHomeRow = p.id === 1 ? 0 : 5;
        if (hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1)) {
          addLog(`Cannot target Telepastones inside opponent's protected Home Base!`, 'text-rose-400');
          return;
        }
        const dist = getEffectiveNodeDist(p, nr, nc);
        const cost = 1 + dist;
        if (p.energyPool < cost || p.orbit.length >= 8) return;
        spendEP(p, cost);
        initiateAbsorbOrDuel(p, key, nr, nc);
      } else if (mode.type === 'telepathrow_pick_node') {
        const node = G.nodes[key];
        if (!node || node.type !== 'red') return;
        const opp = G.players[p.id === 1 ? 2 : 1];
        const oppHomeRow = p.id === 1 ? 0 : 5;
        if (hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1)) return;
        const dist = spaceToNodeDist(p.hero.row, p.hero.col, nr, nc);
        G.actionMode = { type: 'telepathrow_target', fromOrbit: false, nodeKey: key, srcRow: nr, srcCol: nc, baseCost: dist, forceEP: mode.forceEP };
        SFX.play('click');
        render();
      } else if (mode.type === 'kinetic_siphon') {
        const pl = G.platforms.find(x => x.id === mode.platId);
        const node = G.nodes[key];
        if (!pl || pl.disabledThisRound || !node || node.type !== 'red' || p.energyPool < 2 || p.orbit.length >= 8) return;
        const opp = G.players[p.id === 1 ? 2 : 1];
        const oppHomeRow = p.id === 1 ? 0 : 5;
        if (hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1)) {
          addLog(`Cannot Kinetic Siphon Telepastones inside opponent's protected Home Base!`, 'text-rose-400');
          return;
        }
        const dMin = Math.min(...platCells(pl).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc)));
        if (dMin > 2) return;
        const ksStartXY = CombatFX.nodeXY(nr, nc);
        const ksEndXY = CombatFX.platXY(pl);
        spendEP(p, 2);
        delete G.nodes[key];
        p.orbit.push('red'); if (G.stats && G.stats.redCaptured) G.stats.redCaptured[p.id] = (G.stats.redCaptured[p.id] || 0) + 1; if (typeof window.tdPlayOrbitSiphon === 'function' && typeof nr !== 'undefined' && typeof nc !== 'undefined') window.tdPlayOrbitSiphon(p.id, nr, nc);
        SFX.play('orbit_gain');
        addLog(`Kinetic Siphon pulled Red Telepastone from (${nr},${nc}) into ${p.name}'s Orbit!`, 'text-rose-300 font-bold');
        render();
        CombatFX.playRedStoneSequence(ksStartXY, ksEndXY, 'catch', p.id, () => {
          spawnCombatFloat(pl.row, pl.col, 'ABSORBED', 'heal');
          endActionTurn();
        });
      }
      };
      _runNodeMode();
      if (!G.isTutorial && _prevNMode && G.actionMode === _prevNMode &&
          p.energyPool === _prevNEP && G.activePlayer === _prevNActive &&
          Object.keys(G.nodes).length === _prevNCount &&
          _prevNMode.type !== 'summon_orient' && !isPendingHangarLaunch(p.id)) {
        G.actionMode = null;
        G.radialSubmenu = null;
        G.selectedPlatformId = null;
        G.selectedBoardItem = { type: 'node', key, nr, nc };
        SFX.play('click');
        render();
      }
    }

    function getValidRectBackCells(p, r, c) {
      const oppHome = p.id === 1 ? 0 : 5;
      const dirs = p.id === 1 ? [[1,0],[0,1],[0,-1],[-1,0]] : [[-1,0],[0,1],[0,-1],[1,0]];
      const out = [];
      for (const [dr, dc] of dirs) {
        const r2 = r + dr, c2 = c + dc;
        const eh2 = (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4) ? heroAt(r2, c2) : null;
        if (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4 && r2 !== oppHome && !platformAt(r2, c2) && (!eh2 || eh2.id === p.id)) {
          const stoneKeys = new Set();
          for (const [nr, nc] of spaceNodes(r, c).concat(spaceNodes(r2, c2))) {
            const k = `${nr},${nc}`;
            if (G.nodes[k]) stoneKeys.add(k);
          }
          if (stoneKeys.size >= SHAPE_STONES.rect) {
            out.push([r2, c2]);
          }
        }
      }
      return out;
    }

    function canSummonAt(p, bp, r, c) {
      if (platformAt(r, c)) return false;
      const eh1 = heroAt(r, c);
      if (eh1 && eh1.id !== p.id) return false;
      const oppHome = p.id === 1 ? 0 : 5;
      if (r === oppHome) return false;
      if (getPilotLevel(p) < SHAPE_PILOT_REQ[bp.shape]) return false;
      if (!p.dock.some(b => b.shape === bp.shape && b.status === 'equipped' && b.blueprint && b.blueprint.id === bp.id)) return false;
      if (bp.shape !== 'rect') {
        let stones = 0;
        for (const [nr, nc] of spaceNodes(r, c)) {
          if (G.nodes[`${nr},${nc}`]) stones++;
        }
        if (stones >= SHAPE_STONES[bp.shape]) return [r, c];
        if (bp.shape === 'circle') {
          const nearBay = G.platforms.some(ally =>
            ally.owner === p.id && hasBpAbility(ally, 'forward_bay') &&
            ally.backRow !== undefined && ally.backCol !== undefined &&
            boardDist(ally.backRow, ally.backCol, r, c) === 1
          );
          if (nearBay) return [r, c];
        }
        return false;
      }
      const dirs = p.id === 1 ? [[1,0],[0,1],[0,-1],[-1,0]] : [[-1,0],[0,1],[0,-1],[1,0]];
      for (const [dr, dc] of dirs) {
        const r2 = r + dr, c2 = c + dc;
        const eh2 = (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4) ? heroAt(r2, c2) : null;
        if (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4 && r2 !== oppHome && !platformAt(r2, c2) && (!eh2 || eh2.id === p.id)) {
          const stoneKeys = new Set();
          for (const [nr, nc] of spaceNodes(r, c).concat(spaceNodes(r2, c2))) {
            const k = `${nr},${nc}`;
            if (G.nodes[k]) stoneKeys.add(k);
          }
          if (stoneKeys.size >= SHAPE_STONES.rect) return [r2, c2];
        }
      }
      return false;
    }

    function isCellBlockedByEnemy(p, r, c) {
      if (r < 0 || r >= 6 || c < 0 || c >= 4) return true;
      const oppHome = p.id === 1 ? 0 : 5;
      if (r === oppHome) return true;
      const occ = platformAt(r, c);
      if (occ && occ.owner !== p.id) return true;
      const eh = heroAt(r, c);
      if (eh && eh.id !== p.id) return true;
      return false;
    }

    function canMovePlatformTo(p, r, c, pl = null) {
      const oppHome = p.id === 1 ? 0 : 5;
      const cells = [[r, c]];
      if (pl && pl.shape === 'rect') {
        const r2 = r + (pl.backRow - pl.row);
        const c2 = c + (pl.backCol - pl.col);
        if (r2 < 0 || r2 >= 6 || c2 < 0 || c2 >= 4) return false;
        cells.push([r2, c2]);
      }
      for (const [cr, cc] of cells) {
        if (cr === oppHome) return false;
        const occ = platformAt(cr, cc);
        if (occ && (!pl || occ.id !== pl.id)) return false;
        const eh = heroAt(cr, cc);
        if (eh && eh.id !== p.id) return false;
      }
      if (pl && !pl.phase && boardDist(pl.row, pl.col, r, c) > 1) {
        const maxSteps = boardDist(pl.row, pl.col, r, c);
        const backDr = pl.shape === 'rect' ? (pl.backRow - pl.row) : 0;
        const backDc = pl.shape === 'rect' ? (pl.backCol - pl.col) : 0;
        const visited = new Set([`${pl.row},${pl.col}`]);
        const queue = [[pl.row, pl.col, 0]];
        let reachable = false;
        while (queue.length > 0) {
          const [qr, qc, steps] = queue.shift();
          if (steps >= maxSteps) continue;
          for (const [sdr, sdc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = qr + sdr, nc = qc + sdc;
            if (nr < 0 || nr >= 6 || nc < 0 || nc >= 4) continue;
            if (nr === r && nc === c) { reachable = true; break; }
            const key = `${nr},${nc}`;
            if (visited.has(key)) continue;
            if (isCellBlockedByEnemy(p, nr, nc)) continue;
            if (pl.shape === 'rect') {
              const br = nr + backDr, bc = nc + backDc;
              if (br < 0 || br >= 6 || bc < 0 || bc >= 4 || isCellBlockedByEnemy(p, br, bc)) continue;
            }
            visited.add(key);
            queue.push([nr, nc, steps + 1]);
          }
          if (reachable) break;
        }
        if (!reachable) return false;
      }
      return true;
    }

    function doPivotRectangle(pl, opts = {}) {
      if (isReactionLockActive()) return;
      const p = G.players[G.activePlayer];
      const isGyro = !!(opts && opts.gyroSweep) || hasBpAbility(pl, 'gyro_sweep');
      const pivotCost = isGyro ? 2 : 1;
      if (!pl || pl.shape !== 'rect' || !canUsePlatAction(p, pl) || p.energyPool < pivotCost) return;
      const oppHome = p.id === 1 ? 0 : 5;
      const dr = pl.backRow - pl.row, dc = pl.backCol - pl.col;
      const rawCandidates = [[-dc, dr], [dc, -dr]];
      const valid = [];
      for (const [ndr, ndc] of rawCandidates) {
        const nr = pl.row + ndr, nc = pl.col + ndc;
        if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && nr !== oppHome && !platformAt(nr, nc)) {
          const eh = heroAt(nr, nc);
          if (eh && eh.id !== p.id) continue;
          valid.push([nr, nc]);
        }
      }
      if (valid.length === 0) {
        addLog(`No open space for ${pl.name} to pivot 90°!`, 'text-rose-400');
        return;
      }
      const applyPivot = (nr, nc) => {
        const heroOnBack = (p.hero.row === pl.backRow && p.hero.col === pl.backCol);
        spendPlatAction(p, pl);
        spendEP(p, pivotCost);
        pl.backRow = nr; pl.backCol = nc;
        if (heroOnBack) { p.hero.row = nr; p.hero.col = nc; }
        SFX.play(isGyro ? 'gyro_sweep' : 'click');
        addLog(`${pl.name} ${isGyro ? 'executed Gyro Sweep (2 EP), pivoting' : 'pivoted 90°'} to (${nr + 1},${nc + 1}).`, 'text-cyan-300');
        if (isGyro) {
          CombatFX.playAbilityCharge(pl, 'GYRO SWEEP', '#fb923c', 880);
          if (typeof CombatFX.playGyroSweep === 'function') CombatFX.playGyroSweep(pl, nr, nc);
          const swept = G.platforms.filter(en => en.owner !== p.id && platDist(en, nr, nc) === 1);
          swept.forEach(en => {
            const minHp = hasTetherWallProtection(en, G) ? 1 : 0;
            const prevHp = en.hp;
            en.hp = Math.max(minHp, en.hp - 1);
            const dealt = prevHp - en.hp;
            spawnCombatFloat(en.row, en.col, dealt > 0 ? `-${dealt} SWEEP` : 'TETHERED', 'dmg');
            addLog(`Gyro Sweep hits ${en.name} for ${dealt} dmg${minHp === 1 && prevHp - 1 < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-amber-300');
            if (en.hp <= 0) destroyPlatform(en, p, G.players[en.owner]);
          });
        }
        triggerRetaliatoryJudgement(p, nr, nc, pl);
        endActionTurn();
      };
      if (valid.length === 1 || p.isAI || EngineBridge.headless) {
        applyPivot(valid[0][0], valid[0][1]);
        return;
      }
      showModal(`
        <h3 class="text-base font-bold text-white">Choose Pivot Direction</h3>
        <p class="text-xs text-slate-300">Select the new back tile for <b>${pl.name}</b> (1 EP):</p>
        <div class="grid grid-cols-2 gap-2 pt-2">
          <button id="pivotOpt0" class="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">Pivot to (${valid[0][0] + 1},${valid[0][1] + 1})</button>
          <button id="pivotOpt1" class="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">Pivot to (${valid[1][0] + 1},${valid[1][1] + 1})</button>
        </div>
        <div class="flex justify-end pt-2">
          <button id="pivotCancel" data-action="cancel" class="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold">Cancel</button>
        </div>
      `);
      const _pv0 = document.getElementById('pivotOpt0');
      const _pv1 = document.getElementById('pivotOpt1');
      const _pvC = document.getElementById('pivotCancel');
      if (_pv0) _pv0.onclick = () => { closeModal(); applyPivot(valid[0][0], valid[0][1]); };
      if (_pv1) _pv1.onclick = () => { closeModal(); applyPivot(valid[1][0], valid[1][1]); };
      if (_pvC) _pvC.onclick = closeModal;
    }

    function triggerRetaliatoryJudgement(mover, r, c, movedPlat) {
      const opp = G.players[mover.id === 1 ? 2 : 1];
      const lev = G.platforms.find(x => x.owner === opp.id && hasBpAbility(x, 'retaliatory_judgement') && !x.retaliatedThisRound);
      if (!lev || opp.energyPool < 4) return;
      const isAdj = movedPlat ? platCells(movedPlat).some(([pr, pc]) => platDist(lev, pr, pc) === 1) : platDist(lev, r, c) === 1;
      if (!isAdj) return;
      lev.retaliatedThisRound = true;
      spendEP(opp, 4);
      let hits = 0;
      for (let i = 0; i < lev.atk; i++) if (d(4) >= 3) hits++;
      if (movedPlat) {
        const rdmg = Math.max(0, hits - (movedPlat.armor || 0));
        addLog(`Retaliatory Judgement! ${lev.name} (4 EP) strikes ${movedPlat.name} for ${rdmg} dmg!`, 'text-rose-400 font-bold');
        movedPlat.hp -= rdmg;
        if (movedPlat.hp <= 0) destroyPlatform(movedPlat, opp, mover);
      } else {
        addLog(`Retaliatory Judgement! ${lev.name} (4 EP) strikes for ${hits} dmg!`, 'text-rose-400 font-bold');
        applyHeroDamageWithPlatformShield(mover, opp, hits, 'Retaliatory Judgement', { koKind: 'judged', weaponName: 'Retaliatory Judgement', unitId: lev.bpId, unitName: lev.name, fromR: lev.row, fromC: lev.col, isReaction: true });
      }
    }


;
    function spawnCombatFloat(r, c, text, kind = 'dmg', delayMs = 0) {
      if (EngineBridge.headless) return;
      const layer = document.getElementById('combatFloatLayer');
      if (!layer || r === undefined || c === undefined) return;
      const run = () => {
        const el = document.createElement('div');
        const cls = kind === 'def' ? 'combat-float-def'
          : (kind === 'push' ? 'combat-float-push'
          : (kind === 'pull' ? 'combat-float-pull'
          : (kind === 'miss' ? 'combat-float-miss'
          : (kind === 'blk' ? 'combat-float-blk'
          : (kind === 'heal' ? 'combat-float-heal'
          : (kind === 'destroy' ? 'combat-float-destroy' : 'combat-float-dmg'))))));
        el.className = `combat-float-text ${cls}`;
        el.style.left = `${((c + 0.5) / 4) * 100}%`;
        el.style.top = `${((r + 0.35) / 6) * 100}%`;
        el.textContent = text;
        layer.appendChild(el);
        MatchTimer.after(4050, () => { if (el.parentNode) el.remove(); }, { tag: 'fx' });
      };
      if (delayMs > 0) MatchTimer.after(delayMs, run, { tag: 'fx' });
      else run();
    }

    function spawnD4RollChip(r, c, rolls, kind = 'atk', label = '', delayMs = 0) {
      if (EngineBridge.headless || !Array.isArray(rolls) || !rolls.length) return;
      const layer = document.getElementById('combatFloatLayer');
      if (!layer || r === undefined || c === undefined) return;
      const run = () => {
        const wrap = document.createElement('div');
        wrap.className = `d4-chip-wrap kind-${kind}`;
        wrap.style.left = `${((c + 0.5) / 4) * 100}%`;
        const yPct = kind === 'def' ? ((r + 0.84) / 6) * 100 : ((r + 0.62) / 6) * 100;
        wrap.style.top = `${Math.min(96, Math.max(4, yPct))}%`;
        const lblHtml = label ? `<span class="d4-chip-label">${label}</span>` : '';
        const diceHtml = rolls.map((val) => {
          const isHit = val >= 3;
          const cls = isHit ? (kind === 'def' ? 'hit-def' : 'hit-atk') : '';
          return `<span class="d4-die ${cls}">${val}</span>`;
        }).join('');
        wrap.innerHTML = lblHtml + diceHtml;
        layer.appendChild(wrap);
        MatchTimer.after(2450, () => { if (wrap.parentNode) wrap.remove(); }, { tag: 'fx' });
      };
      if (delayMs > 0) MatchTimer.after(delayMs, run, { tag: 'fx' });
      else run();
    }

    function getPhalanxAdvanceTiles(defender, targetPlat, attackerPlat) {
      if (!targetPlat || !attackerPlat) return [];
      const curDist = boardDist(targetPlat.row, targetPlat.col, attackerPlat.row, attackerPlat.col);
      const dirs = [[-1, 0, '▲'], [1, 0, '▼'], [0, -1, '◀'], [0, 1, '▶']];
      const out = [];
      for (const [dr, dc, arrow] of dirs) {
        const nr = targetPlat.row + dr;
        const nc = targetPlat.col + dc;
        if (nr < 0 || nr >= 6 || nc < 0 || nc >= 4) continue;
        if (!canMovePlatformTo(defender, nr, nc, targetPlat)) continue;
        if (boardDist(nr, nc, attackerPlat.row, attackerPlat.col) < curDist) {
          out.push({ r: nr, c: nc, arrow });
        }
      }
      return out;
    }

    function resolveCombatAttack(attacker, pl, tr, tc, targetPlat, targetHero, splitFirst = null, obliterationBeam = false, attackOpts = {}) {
      if (G.isTutorial && attacker.id === 1 && G.tutorialFlags) {
        G.tutorialFlags.attacked = true;
      }
      if (typeof setLastActionHighlight === 'function' && pl) {
        setLastActionHighlight('attack', { r: pl.row, c: pl.col }, { r: tr, c: tc }, attacker.id);
      }
      G.actionMode = null;
      G.radialSubmenu = null;
      const clearAttackerWindup = () => {
        if (pl && typeof CombatFX !== 'undefined' && typeof CombatFX.clearAttackWindup === 'function') {
          CombatFX.clearAttackWindup(pl.id);
        }
      };
      const proceedAfterWindup = () => {
      const defender = G.players[attacker.id === 1 ? 2 : 1];
      if (obliterationBeam && targetHero) {
        const rolls = [];
        let hits = 0;
        for (let i = 0; i < pl.atk; i++) {
          const r = d(4);
          rolls.push(r);
          if (r >= 3) hits += 1;
        }
        const _isTutBeam = !!(G.isTutorial && attacker.id === 1 && typeof getTutorialStepId === 'function' && getTutorialStepId() === 'obliteration_beam');
        if (_isTutBeam && hits < Math.min(4, rolls.length)) {
          for (let i = 0; i < rolls.length && hits < Math.min(4, rolls.length); i++) {
            if (rolls[i] < 3) {
              rolls[i] = (i % 2 === 0) ? 3 : 4;
              hits++;
            }
          }
        }
        const _beamHpBefore = targetHero.hp;
        const _beamShieldPlat = G.platforms.find(x => x.owner === targetHero.id && isHeroRiding(targetHero, x));
        SFX.play(hits > 0 ? 'player_hit' : 'miss');
        CombatFX.playAttack(attacker.id, pl, tr, tc, { obliterationBeam: true });
        if (hits > 0) {
          CombatFX.playHitImpact(tr, tc, attacker.id, false);
          recordHeroHitSource(targetHero, { kind: 'obliterated', weaponName: 'Obliteration Beam', unitId: pl.bpId, unitName: pl.name, fromR: pl.row, fromC: pl.col, dmg: hits, hpBefore: _beamHpBefore, bypassedShield: !!_beamShieldPlat });
        }
        targetHero.hp = Math.max(0, targetHero.hp - hits);
        if (_isTutBeam && targetHero.hp <= 0 && typeof CombatFX !== 'undefined' && typeof CombatFX.playHeroKOAnimation === 'function') {
          CombatFX.playHeroKOAnimation(targetHero.id, G.lastHeroHit && G.lastHeroHit[targetHero.id]);
        }
        if (G.stats && hits > 0) {
          G.stats.dmgToHero[attacker.id] = (G.stats.dmgToHero[attacker.id] || 0) + hits;
          const _mn = pl.name.split(' (')[0];
          G.stats.bpDmg[_mn] = (G.stats.bpDmg[_mn] || 0) + hits;
        }
        if (G.isTutorial && attacker.id === 1) {
          G.tutorialLastOutcome = {
            kind: 'obliteration_beam',
            platName: pl.name,
            rolls: [...rolls],
            hits,
            heroHpBefore: _beamHpBefore,
            heroHpAfter: targetHero.hp,
            shieldPlatName: _beamShieldPlat ? _beamShieldPlat.name : null,
            shieldHp: _beamShieldPlat ? _beamShieldPlat.hp : null,
            shieldMaxHp: _beamShieldPlat ? _beamShieldPlat.maxHp : null
          };
        }
        spawnCombatFloat(tr, tc, hits > 0 ? `-${hits}` : 'MISS', hits > 0 ? 'dmg' : 'miss');
        spawnD4RollChip(tr, tc, rolls, 'atk', 'BEAM');
        addLog(`${pl.name} fires Obliteration Beam (${rolls.join(',')}) = ${hits} dmg — bypasses shields and strikes ${defender.name}'s Hero directly!`, 'text-rose-400 font-bold');
        endActionTurn();
        return;
      }
      if (!targetPlat && targetHero) {
        const ridingShield = G.platforms.find(x => x.owner === targetHero.id && isHeroRiding(targetHero, x));
        if (ridingShield) targetPlat = ridingShield;
      }
      const getAegisBonus = (tp) => (tp && G.platforms.some(x =>
        x.owner === defender.id && x.id !== tp.id && hasBpAbility(x, 'aegis_battery') &&
        platCells(tp).some(([pr, pc]) => platDist(x, pr, pc) === 1)
      )) ? 1 : 0;
      const defCost = targetPlat ? SHAPE_COST[targetPlat.shape] : 0;
      const aegisBonus = getAegisBonus(targetPlat);
      const _tutAtkStepId = (G.isTutorial && typeof getTutorialStepId === 'function') ? getTutorialStepId() : null;
      const isMicroAttack = !!(
        G.isTutorial &&
        (_tutAtkStepId === 'micro_attack' || _tutAtkStepId === 'attack') &&
        attacker.id === 1 &&
        targetPlat &&
        targetPlat.owner === 2
      );
      const isTutDefendAtk = !!(
        G.isTutorial &&
        _tutAtkStepId === 'defend' &&
        defender.id === 1 &&
        targetPlat
      );
      const isTutExhaustFinalWhiff = () => !!(
        G.isTutorial &&
        _tutAtkStepId === 'exhaust_ep' &&
        attacker.id === 1 &&
        attacker.energyPool === 0 &&
        !(Array.isArray(G.tutorialBarrageLog) && G.tutorialBarrageLog.some(e => (e && e.hits) > 0))
      );

      const rollAttackPool = (diceCount, autoFocal = true) => {
        const rolls = [];
        let h = 0;
        for (let i = 0; i < diceCount; i++) {
          const r = d(4);
          rolls.push(r);
          if (r >= 3) h += (pl.explosive && r === 4) ? 2 : 1;
        }
        if ((isMicroAttack || isTutDefendAtk || isTutExhaustFinalWhiff()) && diceCount > 0 && h === 0) {
          rolls[0] = 3;
          h = 1;
        }
        const hasFocal = hasBpAbility(pl, 'focal_flare') || hasBpAbility(pl, 'longshot');
        if (autoFocal && hasFocal && rolls.some(r => r <= 2)) {
          const bi = rolls.findIndex(r => r <= 2);
          const reroll = d(4);
          rolls[bi] = reroll;
          if (reroll >= 3) h += (pl.explosive && reroll === 4) ? 2 : 1;
          addLog(`Focal Flare (Passive) rerolled a blank → ${reroll}!`, 'text-cyan-300');
        }
        return { rolls, h };
      };

      const rollDefensePool = (tp, defInfo) => {
        const defRolls = [];
        let blocks = 0;
        if (!tp || !defInfo) return { defRolls, blocks, usedDef: false };
        const usedDef = !!(defInfo.defendUsed || defInfo.overdriveUsed || defInfo.reactiveEP > 0);
        if (!usedDef) return { defRolls, blocks, usedDef: false };
        const baseDef = defInfo.overdriveUsed ? 8 : tp.def;
        const aeg = defInfo.aeg || 0;
        const totalDefDice = hasBpAbility(tp, 'reactive_plating')
          ? (defInfo.reactiveEP > 0 ? defInfo.reactiveEP * 3 + aeg : 0)
          : (baseDef + aeg);
        for (let i = 0; i < totalDefDice; i++) {
          const r = d(4);
          defRolls.push(r);
          if (r >= 3) blocks++;
        }
        return { defRolls, blocks, usedDef };
      };

      if (splitFirst) {
        let t1Plat = splitFirst.targetPlat;
        if (!t1Plat && splitFirst.targetHero) {
          const rs1 = G.platforms.find(x => x.owner === splitFirst.targetHero.id && isHeroRiding(splitFirst.targetHero, x));
          if (rs1) t1Plat = rs1;
        }
        const t2Plat = targetPlat;
        const samePlat = !!(t1Plat && t2Plat && t1Plat.id === t2Plat.id);
        const sameHero = !!(splitFirst.targetHero && targetHero && splitFirst.targetHero.id === targetHero.id && !t1Plat && !t2Plat);
        const hasTwoTargets = !samePlat && !sameHero;
        const noDef = { defendUsed: false, reactiveEP: 0, overdriveUsed: false, aeg: 0 };

        const promptSplitDefend = (tp, roleLabel, onDone) => {
          if (!tp) { onDone(noDef); return; }
          const dCost = SHAPE_COST[tp.shape];
          const aeg = getAegisBonus(tp);
          const isD = hasBpAbility(tp, 'reactive_plating');
          const canDR = isD && defender.energyPool >= 1;
          const canOD = hasBpAbility(tp, 'phalanx') && defender.energyPool >= 3;
          if (!(canDR || (!isD && defender.energyPool >= dCost) || canOD)) {
            onDone({ ...noDef, aeg });
            return;
          }
          const incomingDice = samePlat ? 2 : 1;
          if (defender.isAI) {
            const threat = incomingDice * 0.5 >= tp.hp;
            let aiOD = false, aiDef = false, aiReact = 0;
            if (isD) {
              if (canDR && (threat || tp.hp <= 1)) {
                aiReact = 1;
                spendEP(defender, aiReact);
              }
            } else if (threat && defender.energyPool >= dCost) {
              aiDef = true;
              spendEP(defender, dCost);
            }
            onDone({ defendUsed: aiDef, reactiveEP: aiReact, overdriveUsed: aiOD, aeg });
            return;
          }
          const atkDesc = `${incomingDice}d4 Split Focus — ${roleLabel}`;
          if (isD) {
            const maxReactEP = Math.min(3, defender.energyPool);
            G.pendingReaction = {
              kind: 'reactive_plating',
              attackerPlatId: pl ? pl.id : null,
              attackerName: pl.name,
              atkDesc,
              defender,
              targetPlat: tp,
              aegisBonus: aeg,
              maxReactEP,
              reactEP: 1,
              onSkip: () => { G.pendingReaction = null; clearAttackerWindup(); onDone({ ...noDef, aeg }); },
              onReact: (ep) => { G.pendingReaction = null; clearAttackerWindup(); spendEP(defender, ep); onDone({ defendUsed: false, reactiveEP: ep, overdriveUsed: false, aeg }); }
            };
          } else {
            const canStd = defender.energyPool >= dCost;
            G.pendingReaction = {
              kind: 'defend',
              attackerPlatId: pl ? pl.id : null,
              attackerName: pl.name,
              atkDesc,
              defender,
              targetPlat: tp,
              aegisBonus: aeg,
              defCost: dCost,
              baseDefDice: tp.def + aeg,
              canStd,
              canOverdrive: canOD,
              onSkip: () => { G.pendingReaction = null; clearAttackerWindup(); onDone({ ...noDef, aeg }); },
              onDefend: () => { G.pendingReaction = null; clearAttackerWindup(); spendEP(defender, dCost); onDone({ defendUsed: true, reactiveEP: 0, overdriveUsed: false, aeg }); },
              onOverdrive: () => { G.pendingReaction = null; clearAttackerWindup(); spendEP(defender, 3); onDone({ defendUsed: false, reactiveEP: 0, overdriveUsed: true, aeg }); }
            };
          }
          renderRadialMenu();
        };

        const finishSplit = (def1, def2) => {
          const r1 = rollAttackPool(1);
          const r2 = rollAttackPool(1);
          const resolveHit = (hitR, hitC, tp, th, atkRes, defInfo, roleLabel, delayMs) => {
            const { defRolls, blocks, usedDef } = rollDefensePool(tp, defInfo);
            let dmg = Math.max(0, atkRes.h - blocks);
            const splitEffArmor = tp ? getEffectiveArmor(tp, G) : 0;
            if (tp && splitEffArmor > 0 && !pl.pierce && !attackOpts.ignoreArmor && dmg > 0) {
              dmg = Math.max(0, dmg - splitEffArmor);
            }
            if (tp && dmg > 0 && (platDist(pl, hitR, hitC) >= 2 || pl.range >= 2)) {
              dmg = tryRefractionCatch(defender, tp, dmg, true, G);
            }
            if (tp && usedDef) {
              spawnCombatFloat(hitR, hitC, defInfo.overdriveUsed ? 'OVERDRIVE!' : (defInfo.reactiveEP > 0 ? 'REACTIVE!' : 'DEFEND!'), 'def', delayMs);
              if (blocks > 0 || dmg === 0) {
                SFX.play('shield');
                CombatFX.playShieldBlock(hitR, hitC, defender.id, defInfo.overdriveUsed || defInfo.reactiveEP > 0);
              }
            }
            if (dmg > 0) MatchTimer.after(delayMs, () => CombatFX.playHitImpact(hitR, hitC, attacker.id, false), { tag: 'fx' });
            spawnCombatFloat(hitR, hitC, dmg > 0 ? `-${dmg}` : (usedDef ? 'BLOCKED' : 'MISS'), dmg > 0 ? 'dmg' : (usedDef ? 'blk' : 'miss'), delayMs + (usedDef ? 220 : 0));
            spawnD4RollChip(hitR, hitC, atkRes.rolls, 'atk', 'ATK', delayMs);
            if (defRolls.length > 0) spawnD4RollChip(hitR, hitC, defRolls, 'def', 'DEF', delayMs + 110);
            if (tp) {
              tp.hp -= dmg;
              addLog(`${pl.name} Split Focus [${roleLabel}] (${atkRes.rolls.join(',')}) = ${atkRes.h}${defRolls.length ? ` vs DEF (${defRolls.join(',')}) = ${blocks} blk` : ''} → ${dmg} net dmg to ${tp.name}!`, 'text-rose-300');
              if (tp.hp <= 0) destroyPlatform(tp, attacker, defender);
            } else if (th) {
              applyHeroDamageWithPlatformShield(th, attacker, dmg, `${pl.name} Split Focus [${roleLabel}] (${atkRes.rolls.join(',')})`, { koKind: 'ventilated', weaponName: `${pl.name} (Split Focus)`, unitId: pl.bpId, unitName: pl.name, fromR: pl.row, fromC: pl.col });
            }
            return dmg;
          };

          CombatFX.playAttack(attacker.id, pl, splitFirst.r, splitFirst.c);
          MatchTimer.after(95, () => CombatFX.playAttack(attacker.id, pl, tr, tc), { tag: 'fx' });
          if (samePlat) {
            const combined = { rolls: r1.rolls.concat(r2.rolls), h: r1.h + r2.h };
            const totalDmg = resolveHit(splitFirst.r, splitFirst.c, t1Plat, splitFirst.targetHero, combined, def1, 'Single Target', 0);
            const splitCue = totalDmg > 0 ? 'hit' : 'miss';
            if (EngineBridge.headless) SFX.play(splitCue);
            else MatchTimer.after(85, () => SFX.play(splitCue), { tag: 'fx' });
          } else {
            const d1 = resolveHit(splitFirst.r, splitFirst.c, t1Plat, splitFirst.targetHero, r1, def1, 'Primary', 0);
            const d2 = resolveHit(tr, tc, t2Plat, targetHero, r2, def2, 'Secondary', 120);
            const splitCue = (d1 + d2) > 0 ? 'hit' : 'miss';
            if (EngineBridge.headless) SFX.play(splitCue);
            else MatchTimer.after(85, () => SFX.play(splitCue), { tag: 'fx' });
          }
          endActionTurn();
        };

        // Always offer at most one defend action to primary target,
        // and an optional defend action to secondary target only if two distinct targets were selected.
        promptSplitDefend(t1Plat, samePlat ? 'Primary (2 hits)' : 'Primary', (def1) => {
          if (hasTwoTargets && t2Plat) {
            promptSplitDefend(t2Plat, 'Secondary', (def2) => finishSplit(def1, def2));
          } else {
            finishSplit(def1, noDef);
          }
        });
        return;
      }

      const finishAttack = (defendUsed, reactiveEP = 0, overdriveUsed = false) => {
        const atkRes = rollAttackPool(pl.atk, true);

        const continueAfterAttackRoll = () => {
          const atkRolls = atkRes.rolls;
          const refractedBonus = (hasBpAbility(pl, 'refracted_lance') && spaceNodes(tr, tc).some(([nr, nc]) => !!G.nodes[`${nr},${nc}`])) ? 1 : 0;
          const dampPenalty = Number(pl.dampenedAtk || 0);
          const effAtkBonus = Math.max(0, (pl.atkBonus || 0) + refractedBonus - dampPenalty);
          const hits = Math.max(0, atkRes.h + effAtkBonus);
          if (refractedBonus > 0) addLog(`Refracted Lance: +1 bonus damage (target adjacent to Telepastone node)!`, 'text-cyan-300');

          let defRolls = [];
          let blocks = 0;
          if (targetPlat) {
            const baseDef = overdriveUsed ? 8 : targetPlat.def;
            const rawDefDice = hasBpAbility(targetPlat, 'reactive_plating')
              ? (reactiveEP > 0 ? reactiveEP * 3 + aegisBonus : 0)
              : ((defendUsed || overdriveUsed) ? baseDef + aegisBonus : 0);
            const totalDefDice = rawDefDice > 0
              ? Math.max(1, rawDefDice - (targetPlat.sunderedDefPenalty ? 1 : 0))
              : 0;
            for (let i = 0; i < totalDefDice; i++) {
              const r = d(4);
              defRolls.push(r);
              if (r >= 3) blocks++;
            }
            if (G.isTutorial && typeof getTutorialStepId === 'function' && getTutorialStepId() === 'defend' && defender.id === 1 && (defendUsed || overdriveUsed) && blocks === 0 && defRolls.length > 0) {
              defRolls[0] = 4;
              blocks = 1;
            }
          }
          let dmg = Math.max(0, hits - blocks);
          const effArmor = targetPlat ? getEffectiveArmor(targetPlat, G) : 0;
          if (targetPlat && effArmor > 0 && !pl.pierce && !attackOpts.ignoreArmor && dmg > 0) {
            dmg = Math.max(0, dmg - effArmor);
          }
          // Batch 3: Refraction Catch (Prism Intercept) on ranged attacks (RNG >= 2)
          if (targetPlat && dmg > 0 && (platDist(pl, tr, tc) >= 2 || pl.range >= 2)) {
            dmg = tryRefractionCatch(defender, targetPlat, dmg, true, G);
          }

          // Fire weapon signature first so light Circle weapons ring out cleanly before the impact cue
          CombatFX.playAttack(attacker.id, pl, tr, tc, attackOpts);
          const impactSfx = dmg === 0 ? 'miss' : ((!targetPlat && targetHero) ? 'player_hit' : 'hit');
          if (EngineBridge.headless) SFX.play(impactSfx);
          else MatchTimer.after(75, () => SFX.play(impactSfx), { tag: 'fx' });
          const usedDefense = !!(defendUsed || overdriveUsed || reactiveEP > 0);
          if (targetPlat && usedDefense) {
            spawnCombatFloat(tr, tc, overdriveUsed ? 'OVERDRIVE!' : (reactiveEP > 0 ? 'REACTIVE!' : 'DEFEND!'), 'def', 0);
          }
          if (targetPlat && usedDefense && (blocks > 0 || dmg === 0)) {
            SFX.play('shield');
            CombatFX.playShieldBlock(tr, tc, defender.id, overdriveUsed || reactiveEP > 0);
          }
          if (dmg > 0) CombatFX.playHitImpact(tr, tc, attacker.id, false);
          spawnCombatFloat(tr, tc, dmg > 0 ? `-${dmg}` : (usedDefense ? 'BLOCKED' : 'MISS'), dmg > 0 ? 'dmg' : (usedDefense ? 'blk' : 'miss'), usedDefense ? 220 : 0);
          spawnD4RollChip(tr, tc, atkRolls, 'atk', 'ATK');
          if (defRolls.length > 0) spawnD4RollChip(tr, tc, defRolls, 'def', 'DEF', 110);
          addLog(`${pl.name} attacks (${atkRolls.join(',')}${pl.atkBonus ? '+' + pl.atkBonus : ''}) = ${hits} dmg${defRolls.length ? ` vs DEF (${defRolls.join(',')}) = ${blocks} blk` : ''} → ${dmg} net dmg!`, 'text-rose-300');
          const _tutHpBefore = targetPlat ? targetPlat.hp : (targetHero ? targetHero.hp : 0);
          const _recordTutCombatOutcome = () => {
            if (!G || !G.isTutorial) return;
            const _tStep = typeof getTutorialStepId === 'function' ? getTutorialStepId() : null;
            if (_tStep === 'defend' && defender.id === 1 && targetPlat) {
              G.tutorialLastOutcome = {
                kind: 'defend',
                attackerName: pl.name,
                atkRolls: [...atkRolls],
                atkHits: hits,
                defRolls: [...defRolls],
                blocks,
                netDmg: dmg,
                platName: targetPlat.name,
                hpBefore: _tutHpBefore,
                hpAfter: Math.max(0, targetPlat.hp),
                platMaxHp: targetPlat.maxHp,
                epSpent: defCost
              };
            } else if (attacker.id === 1) {
              const hpAfter = targetPlat ? Math.max(0, targetPlat.hp) : (targetHero ? targetHero.hp : 0);
              const entry = {
                kind: 'attack',
                platName: pl.name,
                rolls: [...atkRolls],
                hits,
                dmg,
                targetName: targetPlat ? targetPlat.name : (targetHero ? targetHero.name : 'Target'),
                targetKind: targetPlat ? 'plat' : 'hero',
                hpBefore: _tutHpBefore,
                hpAfter,
                targetMaxHp: targetPlat ? targetPlat.maxHp : (targetHero ? (targetHero.maxHp || 20) : 0),
                destroyed: !!(targetPlat && targetPlat.hp <= 0),
                heroKO: !!(!targetPlat && targetHero && targetHero.hp <= 0),
                explosive4s: pl.explosive ? atkRolls.filter(x => x === 4).length : 0,
                epAfter: attacker.energyPool
              };
              G.tutorialLastOutcome = entry;
              if (_tStep === 'exhaust_ep') {
                if (!Array.isArray(G.tutorialBarrageLog)) G.tutorialBarrageLog = [];
                G.tutorialBarrageLog.push(entry);
              }
            }
          };

          const runKineticRecoil = () => {
            if (hasBpAbility(pl, 'kinetic_striker') && G.platforms.some(x => x.id === pl.id)) {
              const dr = Math.sign(pl.row - tr);
              const dc = Math.sign(pl.col - tc);
              const nr = pl.row + dr;
              const nc = pl.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && canMovePlatformTo(attacker, nr, nc, pl)) {
                const wasRiding = isHeroRiding(attacker, pl);
                pl.row = nr; pl.col = nc;
                if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
                if (wasRiding) { attacker.hero.row += dr; attacker.hero.col += dc; }
                if (typeof window.tdAnimateRecoil === 'function') window.tdAnimateRecoil(pl.id, pl.row - dr, pl.col - dc, nr, nc);
                addLog(`Kinetic Striker recoiled to (${nr + 1},${nc + 1}).`, 'text-cyan-300');
                triggerRetaliatoryJudgement(attacker, nr, nc, pl);
              }
            }
          };

          const finishPostPlatHit = () => {
            // Batch 1: Chain Spark (Arc Harrier) — arcs 1 non-primary dmg to 1 other enemy platform within 1 tile
            if (dmg > 0 && hasBpAbility(pl, 'chain_spark')) {
              const arcTarget = G.platforms.find(x =>
                x.owner === defender.id && x.id !== targetPlat.id &&
                platCells(targetPlat).some(([pr, pc]) => platDist(x, pr, pc) === 1)
              );
              if (arcTarget) {
                const arcMinHp = hasTetherWallProtection(arcTarget, G) ? 1 : 0;
                const arcPrev = arcTarget.hp;
                arcTarget.hp = Math.max(arcMinHp, arcTarget.hp - 1);
                const arcDealt = arcPrev - arcTarget.hp;
                if (!EngineBridge.headless) {
                  const arcFrom = CombatFX.cellXY(tr, tc);
                  const arcTo = CombatFX.cellXY(arcTarget.row, arcTarget.col);
                  MatchTimer.after(130, () => {
                    if (typeof SFX !== 'undefined' && SFX.playWeapon) SFX.playWeapon({ shape: 'circle', bpId: 'vanguard' });
                    if (CombatFX.getSvg()) CombatFX.playLaser(arcFrom.x, arcFrom.y, arcTo.x, arcTo.y, '#38bdf8', { pds: true });
                  }, { tag: 'fx' });
                }
                spawnCombatFloat(arcTarget.row, arcTarget.col, arcDealt > 0 ? `-${arcDealt} ARC` : 'TETHERED', 'dmg', 180);
                addLog(`Chain Spark arcs ${arcDealt} dmg to ${arcTarget.name}${arcMinHp === 1 && arcPrev - 1 < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-cyan-300');
                if (arcTarget.hp <= 0) destroyPlatform(arcTarget, attacker, defender);
              }
            }
            if (targetPlat.hp <= 0) {
              destroyPlatform(targetPlat, attacker, defender);
            } else if ((defendUsed || overdriveUsed) && hasBpAbility(targetPlat, 'phalanx')) {
              const advTiles = getPhalanxAdvanceTiles(defender, targetPlat, pl);
              if (advTiles.length > 0) {
                const applyPhalanxMove = (pick) => {
                  if (pick && canMovePlatformTo(defender, pick.r, pick.c, targetPlat)) {
                    const wasR = isHeroRiding(defender, targetPlat);
                    targetPlat.row = pick.r; targetPlat.col = pick.c;
                    if (wasR) { defender.hero.row = pick.r; defender.hero.col = pick.c; }
                    if (!EngineBridge.headless) SFX.play('move');
                    addLog(`Phalanx ${overdriveUsed ? 'Overdrive' : 'Defense'} advanced to (${pick.r + 1},${pick.c + 1})!`, 'text-cyan-300');
                    triggerRetaliatoryJudgement(defender, pick.r, pick.c, targetPlat);
                  }
                };
                if (defender.isAI || EngineBridge.headless) {
                  advTiles.sort((a, b) => Math.abs(a.r - 2.5) - Math.abs(b.r - 2.5));
                  applyPhalanxMove(advTiles[0]);
                } else {
                  G.pendingReaction = {
                    kind: 'phalanx_advance',
                    defender,
                    targetPlat,
                    overdriveUsed,
                    tiles: advTiles,
                    onSelect: (pick) => {
                      G.pendingReaction = null;
                      applyPhalanxMove(pick);
                      runKineticRecoil();
                      endActionTurn();
                    }
                  };
                  render();
                  return;
                }
              }
            }
            _recordTutCombatOutcome();
            runKineticRecoil();
            endActionTurn();
          };

          if (targetPlat) {
            targetPlat.hp -= dmg;
            if (G.stats && dmg > 0 && attacker) {
              G.stats.dmgToPlat[attacker.id] = (G.stats.dmgToPlat[attacker.id] || 0) + dmg;
              const _bpKey = (pl && (pl.name || pl.bpId)) || 'Unknown';
              G.stats.bpDmg[_bpKey] = (G.stats.bpDmg[_bpKey] || 0) + dmg;
            }
            // Batch 2: Energy Tap (Siphon Mote) — on hit, 1/Round drain 1 EP to defender bank & channel 1 EP from attacker bank (preserves 18-EP conservation per player)
            if (dmg > 0 && hasBpAbility(pl, 'energy_tap') && !pl.siphonedEpThisRound && defender.energyPool >= 1) {
              pl.siphonedEpThisRound = true;
              defender.energyPool -= 1;
              defender.energyBank = (defender.energyBank || 0) + 1;
              let gainedEp = 0;
              if (attacker.energyPool < 18 && (attacker.energyBank || 0) >= 1) {
                attacker.energyBank -= 1;
                attacker.energyPool += 1;
                gainedEp = 1;
              }
              spawnCombatFloat(pl.row, pl.col, gainedEp ? '+1 EP TAP' : 'EP DRAIN', 'def', 150);
              addLog(`Energy Tap: ${pl.name} drained 1 EP from ${defender.name}${gainedEp ? ' and channeled +1 EP!' : ' (pool full / bank empty)!'}`, 'text-cyan-300');
            }
            // Batch 2: Sunder Plating (Bastion Breaker) — on hit, strip 1 eff armor or apply -1d4 DEF rest of round
            if (dmg > 0 && hasBpAbility(pl, 'sunder_plating') && targetPlat.hp > 0) {
              if (getEffectiveArmor(targetPlat, G) > 0) {
                targetPlat.sunderedArmor = (targetPlat.sunderedArmor || 0) + 1;
                spawnCombatFloat(tr, tc, '-1 ARMOR', 'dmg', 160);
                addLog(`Sunder Plating strips 1 effective Armor from ${targetPlat.name} this round!`, 'text-amber-300');
              } else if (!targetPlat.sunderedDefPenalty) {
                targetPlat.sunderedDefPenalty = true;
                spawnCombatFloat(tr, tc, '-1d4 DEF', 'dmg', 160);
                addLog(`Sunder Plating fractures ${targetPlat.name} (-1d4 DEF rest of round)!`, 'text-amber-300');
              }
            }
            // Batch 3: Polarity Eject (Orbit Shredder) — 3 EP on hit (only when push or stone eject has real value; optional for human)
            if (dmg > 0 && hasBpAbility(pl, 'polarity_eject') && attacker.energyPool >= 3 && targetPlat.hp > 0) {
              const canPush = displacePlatform(targetPlat, pl.row, pl.col, 'push', G, true).moved;
              const nonRedPreviewIdx = defender.orbit.findIndex(st => st !== 'red');
              const hasNonRed = nonRedPreviewIdx !== -1;
              if (canPush || hasNonRed) {
                const executePolarityEject = () => {
                  spendEP(attacker, 3);
                  const pushRes = displacePlatform(targetPlat, pl.row, pl.col, 'push', G);
                  const nonRedIdx = defender.orbit.findIndex(st => st !== 'red');
                  let ejectedStone = null;
                  if (nonRedIdx !== -1) {
                    ejectedStone = defender.orbit.splice(nonRedIdx, 1)[0];
                    if (ejectedStone === 'grey') defender.stoneBank = (defender.stoneBank || 0) + 1;
                    else if (ejectedStone === 'blue') defender.energyBank = (defender.energyBank || 0) + 1;
                  }
                  if (pushRes.moved) SFX.play('move');
                  const ejectBankLabel = ejectedStone === 'blue' ? ' (returned to Energy Bank)' : (ejectedStone === 'grey' ? ' (returned to Stone Bank)' : '');
                  addLog(`Polarity Eject (3 EP): ${pushRes.moved ? `pushed ${targetPlat.name} to (${pushRes.r + 1},${pushRes.c + 1})` : (pushRes.reason === 'gravitic_anchor' ? `${targetPlat.name} anchored by Gravitic Anchor` : 'push blocked')}${ejectedStone ? ` & ejected 1 ${ejectedStone} stone from ${defender.name}'s Orbit${ejectBankLabel}!` : '!'}`, 'text-purple-300 font-bold');
                };
                const isAutoAttacker = !!(attacker && attacker.isAI) || (typeof EngineBridge !== 'undefined' && EngineBridge.headless);
                if (isAutoAttacker) {
                  executePolarityEject();
                  finishPostPlatHit();
                  return;
                }
                const effects = [];
                if (canPush) effects.push(`Push ${targetPlat.name} 1 tile away`);
                if (hasNonRed) {
                  const previewStone = defender.orbit[nonRedPreviewIdx];
                  const destBank = previewStone === 'blue' ? 'Energy Bank' : 'Stone Bank';
                  effects.push(`Eject 1 ${previewStone} stone from ${defender.name}'s Orbit to their ${destBank}`);
                }
                render();
                showModal(`
                  <div class="space-y-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-[10px] font-extrabold uppercase tracking-wider text-purple-200">Optional On-Hit Trigger</span>
                      <span class="mono text-xs font-extrabold text-amber-300">Cost: 3 EP</span>
                    </div>
                    <h3 class="text-base font-extrabold text-white">Activate Polarity Eject?</h3>
                    <p class="text-xs text-slate-300 leading-relaxed">${effects.join(' + ')}.</p>
                    <div class="grid grid-cols-2 gap-2 pt-1">
                      <button id="polEjectSkipBtn" type="button" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 transition">Skip (0 EP)</button>
                      <button id="polEjectGoBtn" type="button" class="px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-xs font-extrabold text-white shadow transition">Activate (3 EP)</button>
                    </div>
                  </div>
                `, { reactionLock: true });
                const _skip = document.getElementById('polEjectSkipBtn');
                const _go = document.getElementById('polEjectGoBtn');
                if (_skip) _skip.onclick = () => { SFX.play('click'); closeModal(); finishPostPlatHit(); };
                if (_go) _go.onclick = () => { SFX.play('duel'); closeModal(); executePolarityEject(); finishPostPlatHit(); };
                return;
              }
            }
            finishPostPlatHit();
            return;
          } else if (targetHero) {
            const _atkDist = (typeof platDist === 'function' && targetHero.hero) ? platDist(pl, targetHero.hero.row, targetHero.hero.col) : null;
            applyHeroDamageWithPlatformShield(targetHero, attacker, dmg, pl.name, { koKind: classifyBlueprintKOKind(pl, _atkDist), weaponName: pl.name, unitId: pl.bpId, unitName: pl.name, fromR: pl.row, fromC: pl.col, dist: _atkDist });
            if (G.isTutorial && attacker.id === 1 && targetHero.hp <= 0 && typeof CombatFX !== 'undefined' && typeof CombatFX.playHeroKOAnimation === 'function') {
              CombatFX.playHeroKOAnimation(targetHero.id, G.lastHeroHit && G.lastHeroHit[targetHero.id]);
            }
          }

          _recordTutCombatOutcome();
          runKineticRecoil();
          endActionTurn();
        };

        continueAfterAttackRoll();
      };

      const reactionsBlocked = !!G.reactionsLocked;
      const isDread = !reactionsBlocked && targetPlat && hasBpAbility(targetPlat, 'reactive_plating');
      const canDreadReact = !reactionsBlocked && isDread && defender.energyPool >= 1;
      const canOverdrive = targetPlat && hasBpAbility(targetPlat, 'phalanx') && defender.energyPool >= 3;
      if (targetPlat && (canDreadReact || (!isDread && defender.energyPool >= defCost) || canOverdrive)) {
        if (defender.isAI) {
          const defLvl = getPlayerAILevel(defender.id);
          const isMaster = defLvl === 'medium' || defLvl === 'hard' || defLvl === 'extreme' || defLvl === 'master' || defLvl === 'grandmaster' || defLvl === 'masochist' || defLvl === 'final_boss' || defLvl === 'alphatron';
          const threat = pl.atk * 0.5 + (pl.atkBonus || 0) >= targetPlat.hp;
          const isBossDef = defLvl === 'masochist' || defLvl === 'grandmaster' || defLvl === 'final_boss' || defLvl === 'alphatron';
          const isApexDef = defLvl === 'final_boss' || defLvl === 'alphatron';
          const bossRiding = isBossDef && isHeroRiding(defender, targetPlat);
          let aiOverdrive = false;
          let aiDefend = false;
          let aiReactEP = 0;
          if (isDread) {
            if (canDreadReact && (threat || (isBossDef && (bossRiding || pl.atk >= 3)) || targetPlat.hp <= pl.atk || defender.energyPool >= 3)) {
              const estNeeded = Math.max(1, Math.ceil(((pl.atk + (pl.atkBonus || 0)) - (targetPlat.armor || 0)) / 1.5));
              aiReactEP = Math.min(3, defender.energyPool, isMaster ? estNeeded : Math.min(2, estNeeded));
              spendEP(defender, aiReactEP);
            }
          } else {
            aiOverdrive = canOverdrive && isMaster && (threat || pl.atk >= 4 || (isBossDef && (bossRiding || pl.atk >= 3)));
            if (aiOverdrive) {
              spendEP(defender, 3);
            } else if (isBossDef) {
              aiDefend = defender.energyPool >= defCost && (threat || (isApexDef ? (bossRiding && (targetPlat.hp <= 2 || pl.atk >= 4)) : bossRiding) || (targetPlat.stars >= 4 && defender.energyPool >= defCost + (isApexDef ? 3 : 2)) || defender.energyPool >= defCost + (isApexDef ? 5 : 4));
              if (aiDefend) spendEP(defender, defCost);
            } else {
              aiDefend = defender.energyPool >= defCost && (isMaster ? (threat || targetPlat.stars >= 3 || defender.energyPool >= defCost + 3) : (defender.energyPool >= defCost + 1 || targetPlat.hp <= pl.atk));
              if (aiDefend) spendEP(defender, defCost);
            }
          }
          finishAttack(aiDefend, aiReactEP, aiOverdrive);
        } else if (isDread) {
          const maxReactEP = Math.min(3, defender.energyPool);
          G.pendingReaction = {
            kind: 'reactive_plating',
            attackerPlatId: pl ? pl.id : null,
            attackerName: pl.name,
            atkDesc: `${pl.atk}d4${pl.atkBonus ? '+' + pl.atkBonus : ''}`,
            defender,
            targetPlat,
            aegisBonus,
            maxReactEP,
            reactEP: 1,
            onSkip: () => { G.pendingReaction = null; clearAttackerWindup(); finishAttack(false, 0, false); },
            onReact: (ep) => { G.pendingReaction = null; clearAttackerWindup(); spendEP(defender, ep); finishAttack(false, ep, false); }
          };
          renderRadialMenu();
          if (G.isTutorial && typeof renderTutorialBanner === 'function') renderTutorialBanner();
        } else {
          const canStd = defender.energyPool >= defCost;
          const baseDefDice = targetPlat.def + aegisBonus;
          G.pendingReaction = {
            kind: 'defend',
            attackerPlatId: pl ? pl.id : null,
            attackerName: pl.name,
            atkDesc: `${pl.atk}d4${pl.atkBonus ? '+' + pl.atkBonus : ''}`,
            defender,
            targetPlat,
            aegisBonus,
            defCost,
            baseDefDice,
            canStd,
            canOverdrive,
            onSkip: () => {
              if (G.isTutorial && getTutorialStepId() === 'defend' && defender.id === 1) {
                showToast('Tap Defend (1 EP) to practice blocking!', 'info');
                return;
              }
              G.pendingReaction = null;
              clearAttackerWindup();
              finishAttack(false, 0, false);
            },
            onDefend: () => {
              G.pendingReaction = null;
              clearAttackerWindup();
              if (G.isTutorial && defender.id === 1 && G.tutorialFlags) G.tutorialFlags.defended = true;
              spendEP(defender, defCost);
              finishAttack(true, 0, false);
            },
            onOverdrive: () => {
              G.pendingReaction = null;
              clearAttackerWindup();
              if (G.isTutorial && defender.id === 1 && G.tutorialFlags) G.tutorialFlags.defended = true;
              spendEP(defender, 3);
              finishAttack(false, 0, true);
            }
          };
          renderRadialMenu();
          if (G.isTutorial && typeof renderTutorialBanner === 'function') renderTutorialBanner();
        }
      } else {
        finishAttack(false, 0, false);
      }
      };

      if (!EngineBridge.headless && pl && typeof CombatFX !== 'undefined' && typeof CombatFX.playAttackWindup === 'function') {
        CombatFX.playAttackWindup(attacker.id, pl, tr, tc, proceedAfterWindup, attackOpts);
        return;
      }
      proceedAfterWindup();
    }

    function applyHeroDamageWithPlatformShield(target, attacker, dmg, sourceLabel, opts = {}) {
      if (dmg <= 0) return;
      const ridingPlat = G.platforms.find(x => x.owner === target.id && isHeroRiding(target, x));
      if (ridingPlat) {
        const oldHp = ridingPlat.hp;
        ridingPlat.hp -= dmg;
        addLog(`${sourceLabel} hit ${ridingPlat.name} (shielding ${target.name}) for ${dmg} damage!`, 'text-rose-400');
        if (ridingPlat.hp <= 0) {
          destroyPlatform(ridingPlat, attacker, target);
          if (opts.overflow) {
            const overflow = Math.max(0, dmg - oldHp);
            if (overflow > 0) {
              recordHeroHitSource(target, { kind: 'shield_break', weaponName: opts.weaponName || sourceLabel, unitId: opts.unitId || '', unitName: opts.unitName || '', fromR: opts.fromR, fromC: opts.fromC, dmg: overflow, hpBefore: target.hp, isOverflow: true, attemptedCatch: !!opts.attemptedCatch, isReaction: !!opts.isReaction, preserveIfAlreadyFatal: true });
              target.hp = Math.max(0, target.hp - overflow);
              SFX.play('player_hit');
              addLog(`${target.name}'s Hero took ${overflow} remaining ${sourceLabel} overflow damage!`, 'text-rose-400 font-bold');
            }
          }
        }
      } else {
        recordHeroHitSource(target, { kind: opts.koKind || 'ko', weaponName: opts.weaponName || sourceLabel, unitId: opts.unitId || '', unitName: opts.unitName || '', fromR: opts.fromR, fromC: opts.fromC, dmg, hpBefore: target.hp, dist: opts.dist, attemptedCatch: !!opts.attemptedCatch, isReaction: !!opts.isReaction });
        target.hp = Math.max(0, target.hp - dmg);
        SFX.play('player_hit');
        addLog(`${target.name} took ${dmg} ${sourceLabel} damage!`, 'text-rose-400');
      }
    }

    function destroyPlatform(plat, attacker, defender, opts = {}) {
      SFX.play('destroy');
      CombatFX.playPlatformDestroy(plat, attacker ? attacker.id : 1);
      spawnCombatFloat(plat.row, plat.col, 'DESTROYED', 'destroy', 260);
      G.platforms = G.platforms.filter(x => x.id !== plat.id);
      const bay = defender.dock.find(b => b.id === plat.dockBayId) || defender.dock.find(b => b.shape === plat.shape && b.status === 'deployed');
      if (bay) {
        if (bay.blueprint) defender.discard.push(bay.blueprint);
        bay.status = 'empty';
        bay.blueprint = null;
      }
      addLog(`${defender.name}'s ${plat.name} was destroyed${bay ? ` (${bay.id} cleared, Blueprint discarded)` : ''}!`, 'text-rose-400 font-bold');
      if (isHeroRiding(defender, plat)) {
        recordHeroHitSource(defender, { kind: 'ejected', weaponName: `${plat.name} Ejection`, unitId: plat.bpId, unitName: plat.name, fromR: plat.row, fromC: plat.col, dmg: 1, hpBefore: defender.hp });
        defender.hp = Math.max(0, defender.hp - 1);
        addLog(`Ejection! ${defender.name}'s Hero took 1 unblockable damage.`, 'text-rose-400');
      }
      if (hasBpAbility(plat, 'vanguard')) {
        const enemyId = plat.owner === 1 ? 2 : 1;
        const enemyPlayer = G.players[enemyId];
        G.platforms.filter(x => x.owner === enemyId && platDist(x, plat.row, plat.col) === 1).forEach(adj => {
          const sdmg = Math.max(0, 1 - getEffectiveArmor(adj, G));
          const sMinHp = hasTetherWallProtection(adj, G) ? 1 : 0;
          const sPrev = adj.hp;
          adj.hp = Math.max(sMinHp, adj.hp - sdmg);
          const sDealt = sPrev - adj.hp;
          addLog(`Static Discharge hits ${adj.name} for ${sDealt} damage${sMinHp === 1 && sPrev - sdmg < 1 ? ' (Tether Wall held at 1 HP)' : ''}!`, 'text-amber-300');
          if (adj.hp <= 0) destroyPlatform(adj, defender, attacker);
        });
        if (platDist(plat, enemyPlayer.hero.row, enemyPlayer.hero.col) === 1 && !platformAt(enemyPlayer.hero.row, enemyPlayer.hero.col)) {
          recordHeroHitSource(enemyPlayer, { kind: 'static_discharge', weaponName: 'Static Discharge', unitId: plat.bpId, unitName: plat.name, fromR: plat.row, fromC: plat.col, dmg: 1, hpBefore: enemyPlayer.hp, isDeathrattle: true });
          enemyPlayer.hp = Math.max(0, enemyPlayer.hp - 1);
          addLog(`Static Discharge zaps ${enemyPlayer.name}'s Hero for 1 damage!`, 'text-amber-300');
        }
      }
      if (!opts.skipApexDrain && attacker && G.platforms.some(x => hasBpAbility(x, 'apex') && x.owner === attacker.id)) {
        const drain = Math.min(2, defender.energyPool);
        defender.energyPool -= drain;
        defender.energyBank += drain;
        if (drain > 0) addLog(`Apex Executioner drains ${drain} EP from ${defender.name}!`, 'text-purple-300');
      }
    }

    function captureRedStoneToOrbit(player, catchLogPrefix, onDone) {
      if (player.orbit.length < 8) {
        player.orbit.push('red'); if (G.stats && G.stats.redCaptured) G.stats.redCaptured[player.id] = (G.stats.redCaptured[player.id] || 0) + 1;
        CombatFX.playRedStoneAbsorb(player);
        addLog(`${catchLogPrefix} Absorbed Red Telepastone into Orbit!`, 'text-emerald-300 font-bold');
        if (onDone) onDone();
        return;
      }
      const hasBlue = player.orbit.includes('blue');
      const hasGrey = player.orbit.includes('grey');
      if (!hasBlue && !hasGrey) {
        addLog(`${catchLogPrefix} Orbit already holds 8/8 Red Telepastones!`, 'text-emerald-300 font-bold');
        if (onDone) onDone();
        return;
      }
      const doSwap = (stoneType) => {
        const idx = player.orbit.indexOf(stoneType);
        if (idx !== -1) player.orbit.splice(idx, 1);
        if (stoneType === 'blue') player.energyBank++;
        else player.stonePool++;
        player.orbit.push('red'); if (G.stats && G.stats.redCaptured) G.stats.redCaptured[player.id] = (G.stats.redCaptured[player.id] || 0) + 1;
        const label = stoneType === 'blue' ? 'Blue (Energy) Stone' : 'Grey (Summon) Stone';
        addLog(`${catchLogPrefix} Orbit full (8/8) — returned 1 ${label} to reserve to capture Red Telepastone!`, 'text-emerald-300 font-bold');
        SFX.play('orbit_gain');
        if (onDone) onDone();
      };
      if (player.isAI) {
        doSwap(hasGrey ? 'grey' : 'blue');
        return;
      }
      if (hasBlue && !hasGrey) { doSwap('blue'); return; }
      if (hasGrey && !hasBlue) { doSwap('grey'); return; }
      showModal(`
        <h3 class="text-base font-bold text-cyan-300">Full Orbit (8/8) &mdash; Swap Stone</h3>
        <p class="text-xs text-slate-300">${player.name}: Your Orbit is full. Choose a non-Red stone to return to your reserve so the caught Red Telepastone can enter Orbit:</p>
        <div class="grid grid-cols-2 gap-2 pt-2">
          <button id="swapBlueBtn" class="py-2 px-3 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400 text-xs font-bold text-cyan-100">Return Blue Stone (+1 Bank)</button>
          <button id="swapGreyBtn" class="py-2 px-3 rounded-lg bg-slate-700/70 hover:bg-slate-600 border border-slate-400 text-xs font-bold text-slate-100">Return Grey Stone (+1 Pool)</button>
        </div>
      `);
      const _swB = document.getElementById('swapBlueBtn');
      const _swG = document.getElementById('swapGreyBtn');
      if (_swB) _swB.onclick = () => { closeModal(); doSwap('blue'); };
      if (_swG) _swG.onclick = () => { closeModal(); doSwap('grey'); };
    }

    function openTelepathrowModal(p, targetR = null, targetC = null) {
      const sources = [];
      const hasTarget = targetR !== null && targetC !== null;
      if (countOrbit(p, 'red') > 0) {
        sources.push({
          id: 'orbit',
          label: 'Orbit Red Stone',
          fromOrbit: true,
          nodeKey: null,
          srcRow: p.hero.row,
          srcCol: p.hero.col,
          baseCost: 1,
          throwDist: hasTarget ? boardDist(p.hero.row, p.hero.col, targetR, targetC) : null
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
        sources.push({
          id: `node_${k}`,
          label: `Board (${nr},${nc})`,
          fromOrbit: false,
          nodeKey: k,
          srcRow: nr,
          srcCol: nc,
          baseCost: pickupDist,
          throwDist: hasTarget ? boardDist(nr, nc, targetR, targetC) : null
        });
      }
      if (sources.length === 0) {
        if (typeof showToast === 'function') showToast('No usable Red Telepastone available.', 'info');
        return;
      }
      let selSrcId = sources[0].id;
      const _isTutTpStep = G && G.isTutorial && typeof getTutorialStepId === 'function' && (getTutorialStepId() === 'telepathrow' || getTutorialStepId() === 'micro_telepathrow');
      let selForce = _isTutTpStep
        ? Math.min(3, Math.max(1, Math.min(4, p.energyPool - sources[0].baseCost)))
        : Math.min(2, Math.max(1, Math.min(4, p.energyPool)));
      const drawModal = () => {
        const srcObj = sources.find(s => s.id === selSrcId) || sources[0];
        const totalCost = srcObj.baseCost + selForce;
        const canAfford = p.energyPool >= totalCost;
        const dVal = srcObj.throwDist !== null ? srcObj.throwDist : 0;
        const avgRoll = (selForce * 2.5).toFixed(1);
        const minDmg = srcObj.throwDist !== null ? Math.max(0, selForce - dVal) : selForce;
        const avgDmg = srcObj.throwDist !== null ? Math.max(0, selForce * 2.5 - dVal).toFixed(1) : avgRoll;
        const maxDmg = srcObj.throwDist !== null ? Math.max(0, selForce * 4 - dVal) : selForce * 4;
        showModal(`
          <div class="aaa-duel-shell">
            <div class="aaa-duel-header">
              <div class="min-w-0">
                <div class="aaa-duel-badge mb-0.5"><span class="aaa-duel-dot"></span>Kinetic Launch Console</div>
                <h3 class="text-sm font-black text-rose-200 tracking-wide">TELEPATHROW LAUNCH</h3>
              </div>
              <button id="tpModalCancel" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-slate-300 border border-slate-700 cursor-pointer">Cancel</button>
            </div>
            <div class="space-y-2.5">
              <div class="flex flex-wrap gap-1.5">
                ${sources.map(s => `
                  <button type="button" class="tp-src-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${s.id === srcObj.id ? 'bg-rose-950/90 border-rose-400 text-rose-100 shadow-[0_0_12px_rgba(244,63,94,0.3)]' : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-slate-200'}" data-src="${s.id}">${s.label} (${s.baseCost} EP)</button>
                `).join('')}
              </div>
              <div>
                <div class="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">Commit Psychic Force (d4 Dice)</div>
                <div class="grid grid-cols-4 gap-1.5">
                  ${[1, 2, 3, 4].map(n => {
                    const c = srcObj.baseCost + n;
                    return `<button type="button" class="tp-force-btn py-2 rounded-lg text-xs font-black border transition cursor-pointer ${selForce === n ? 'bg-rose-900/80 border-rose-400 text-white shadow-[0_0_12px_rgba(244,63,94,0.35)]' : 'bg-slate-900/90 border-slate-700 text-slate-300'} ${p.energyPool < c ? 'opacity-40' : ''}" data-f="${n}">${n}d4</button>`;
                  }).join('')}
                </div>
              </div>
              <div class="aaa-duel-panel mono text-[11px] space-y-1.5">
                <div class="flex justify-between">
                  <span class="text-slate-400">Source + Force</span>
                  <span class="font-extrabold ${canAfford ? 'text-cyan-300' : 'text-rose-400'}">${srcObj.baseCost} + ${selForce} = ${totalCost} EP (Have ${p.energyPool})</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Roll Range (${selForce}d4)</span>
                  <span class="text-slate-200">${selForce}&ndash;${selForce * 4} (Avg ${avgRoll})</span>
                </div>
                ${hasTarget ? `
                <div class="flex justify-between border-t border-slate-800 pt-1">
                  <span class="text-slate-400">Distance Decay</span>
                  <span class="text-amber-300">&minus;${dVal}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-200 font-bold">Est. Payload</span>
                  <span class="text-rose-300 font-black">${minDmg}&ndash;${maxDmg} (Avg ${avgDmg})</span>
                </div>` : `<div class="text-[10px] text-slate-400 border-t border-slate-800 pt-1">Pick a target on the board next to apply exact distance decay.</div>`}
              </div>
              <button id="tpModalGo" class="aaa-duel-cta text-xs sm:text-sm" ${canAfford ? '' : 'disabled'}>
                ${hasTarget ? (canAfford ? `Launch Telepastone (${totalCost} EP)` : `Need ${totalCost} EP`) : (srcObj.fromOrbit ? `Select Target (${totalCost} EP)` : `Pick Node &amp; Target (${totalCost} EP)`)}
              </button>
            </div>
          </div>
        `, { nonBlocking: false });
        document.getElementById('tpModalCancel').onclick = () => { CombatFX.clearDuelTracer('telepathrow'); G.radialEnemyTelepaSrc = null; G.radialEnemyThrowForce = null; closeModal(); };
        document.querySelectorAll('.tp-src-btn').forEach(b => b.onclick = () => { selSrcId = b.dataset.src; drawModal(); });
        document.querySelectorAll('.tp-force-btn').forEach(b => b.onclick = () => { selForce = Number(b.dataset.f); drawModal(); });
        const go = document.getElementById('tpModalGo');
        if (go && canAfford) {
          go.onclick = () => {
            CombatFX.clearDuelTracer('telepathrow');
            G.radialEnemyTelepaSrc = null;
            G.radialEnemyThrowForce = null;
            closeModal();
            SFX.play('click');
            G.selectedBoardItem = null;
            if (hasTarget) {
              const targetPlat = platformAt(targetR, targetC);
              const targetHero = heroAt(targetR, targetC);
              const tp = targetPlat && targetPlat.owner !== p.id ? targetPlat : null;
              const th = targetHero && targetHero.id !== p.id ? targetHero : null;
              if (srcObj.fromOrbit) {
                spendEP(p, totalCost);
                const idx = p.orbit.indexOf('red');
                if (idx !== -1) p.orbit.splice(idx, 1);
                resolveTelepathrow(p, selForce, srcObj.throwDist, targetR, targetC, tp, th, { fromOrbit: true });
              } else {
                spendEP(p, 1 + srcObj.baseCost);
                initiateAbsorbOrDuel(p, srcObj.nodeKey, srcObj.srcRow, srcObj.srcCol, () => {
                  if (selForce > 1) spendEP(p, selForce - 1);
                  delete G.nodes[srcObj.nodeKey];
                  resolveTelepathrow(p, selForce, srcObj.throwDist, targetR, targetC, tp, th, { fromOrbit: false, srcNode: { nr: srcObj.srcRow, nc: srcObj.srcCol } });
                }, 'Telepathrow');
              }
            } else if (srcObj.fromOrbit) {
              G.actionMode = { type: 'telepathrow_target', fromOrbit: true, srcRow: p.hero.row, srcCol: p.hero.col, baseCost: 1, forceEP: selForce };
              render();
            } else {
              G.actionMode = { type: 'telepathrow_pick_node', forceEP: selForce };
              render();
            }
          };
        }
      };
      drawModal();
    }

    function resolveTelepathrow(attacker, forceEP, dist, tr, tc, targetPlat, targetHero, opts = {}) {
      if (G.oppModel && G.oppModel[attacker.id]) G.oppModel[attacker.id].telepaThrows++;
      const defender = G.players[attacker.id === 1 ? 2 : 1];
      let force = 0;
      const rolls = [];
      for (let i = 0; i < forceEP; i++) {
        const r = d(4);
        rolls.push(r);
        force += r;
      }
      if (G && G.isTutorial && typeof getTutorialStepId === 'function' && rolls.length > 0) {
        const _tStepTp = getTutorialStepId();
        if (_tStepTp === 'telepacatch' && defender && defender.id === 1) {
          const minF = Math.max(rolls.length, dist + 4);
          const maxF = Math.min(rolls.length * 4, dist + 6);
          const clampedTarget = Math.max(minF, Math.min(maxF, force));
          while (force < clampedTarget) {
            const idx = rolls.findIndex(v => v < 4);
            if (idx === -1) break;
            rolls[idx]++; force++;
          }
          while (force > clampedTarget) {
            const idx = rolls.findIndex(v => v > 1);
            if (idx === -1) break;
            rolls[idx]--; force--;
          }
        } else if ((_tStepTp === 'telepathrow' || _tStepTp === 'micro_telepathrow') && attacker && attacker.id === 1) {
          if (Math.max(0, force - dist) === 0) {
            const minPay = (forceEP === 1 && dist <= 3) ? 1 : 2;
            const targetForce = Math.min(rolls.length * 4, dist + minPay);
            while (force < targetForce) {
              const idx = rolls.findIndex(v => v < 4);
              if (idx === -1) break;
              rolls[idx]++; force++;
            }
          }
        }
      }
      const payload = Math.max(0, force - dist);
      SFX.play('duel');
      const throwInitMsg = `${attacker.name} Telepathrows! Rolled ${rolls.join('+')} = ${force} force - ${dist} dist = ${payload} payload.`;
      addLog(throwInitMsg, 'text-rose-300');

      const hitPlat = targetPlat || (targetHero ? platformAt(targetHero.hero.row, targetHero.hero.col) : null);
      const isPlatTarget = !!(hitPlat && hitPlat.owner === defender.id);
      const _tutTpHpBefore = isPlatTarget ? hitPlat.hp : (targetHero ? targetHero.hp : 0);
      const _tutTpTargetName = isPlatTarget ? hitPlat.name : (targetHero ? targetHero.name : 'Target');
      const catchDistCost = isPlatTarget
        ? platDist(hitPlat, defender.hero.row, defender.hero.col)
        : (targetHero ? 0 : boardDist(defender.hero.row, defender.hero.col, tr, tc));

      const applyPayload = (catchForceEP, attemptedCatch, distPaid = 0) => {
        let catchTotal = 0;
        const catchRolls = [];
        if (catchForceEP > 0) {
          for (let i = 0; i < catchForceEP; i++) {
            const cr = d(4);
            catchRolls.push(cr);
            catchTotal += cr;
          }
        }
        const rawNetDmg = Math.max(0, payload - catchTotal);
        const netDmg = (isPlatTarget && hitPlat && rawNetDmg > 0) ? tryRefractionCatch(defender, hitPlat, rawNetDmg, true, G) : rawNetDmg;
        const caughtZeroPayload = attemptedCatch && payload === 0;
        const caughtWithDice = attemptedCatch && catchForceEP > 0 && netDmg === 0;
        const markTelepaTutDone = () => {
          if (G && G.isTutorial && G.tutorialFlags) {
            const isCatchStep = attemptedCatch && defender && defender.id === 1;
            if (attacker && attacker.id === 1) G.tutorialFlags.telepaUsed = true;
            if (isCatchStep) G.tutorialFlags.telepacatchUsed = true;
            if ((attacker && attacker.id === 1) || isCatchStep) {
              const hpAfter = isPlatTarget ? Math.max(0, hitPlat.hp) : (targetHero ? targetHero.hp : 0);
              G.tutorialLastOutcome = {
                kind: isCatchStep ? 'telepacatch' : 'telepathrow',
                attackerPid: attacker ? attacker.id : 0,
                defenderPid: defender ? defender.id : 0,
                forceEP,
                rolls: [...rolls],
                force,
                dist,
                payload,
                attemptedCatch: !!attemptedCatch,
                catchEP: catchForceEP,
                catchRolls: [...catchRolls],
                catchTotal,
                netDmg,
                caught: !!(caughtZeroPayload || caughtWithDice),
                targetName: _tutTpTargetName,
                targetHpBefore: _tutTpHpBefore,
                targetHpAfter: hpAfter,
                destroyed: !!(isPlatTarget && hitPlat.hp <= 0),
                p1OrbitLen: G.players && G.players[1] ? G.players[1].orbit.length : 0,
                p1Hp: G.players && G.players[1] ? G.players[1].hp : 0
              };
            }
          }
        };
        const fromOrbit = (opts && opts.fromOrbit !== undefined) ? !!opts.fromOrbit : !(opts && opts.srcNode);
        const tpStartXY = (opts && opts.srcNode)
          ? CombatFX.nodeXY(opts.srcNode.nr, opts.srcNode.nc)
          : CombatFX.cellXY(attacker.hero.row, attacker.hero.col);
        const tpEndXY = CombatFX.cellXY(tr, tc);
        const catchHeroXY = (defender && defender.hero) ? CombatFX.cellXY(defender.hero.row, defender.hero.col) : null;
        const fxOpts = {
          fromOrbit,
          sourceMode: 'telepathrow',
          force,
          payload,
          totalForce: force,
          dmg: netDmg,
          catchAttempted: !!(attemptedCatch && (catchForceEP > 0 || caughtZeroPayload)),
          catchForceEP,
          catchTotal,
          catchCompleted: !!(caughtZeroPayload || caughtWithDice),
          catchHeroXY,
          catchOwnerId: defender ? defender.id : 1
        };
        const runTelepathrowImpact = () => {
        if (caughtZeroPayload || caughtWithDice) {
          const distNote = distPaid > 0 ? ` [paid ${distPaid} dist EP]` : '';
          const diceNote = catchRolls.length > 0 ? `${catchRolls.join('+')}=${catchTotal}` : `${catchTotal}`;
          const catchMsg = `${defender.name} TELEPACATCH! (${diceNote} >= ${payload}${distNote})`;
          render();
          CombatFX.playRedStoneSequence(tpStartXY, tpEndXY, 'catch', defender.id, () => {
            CombatFX.clearDuelTracer('telepathrow');
            spawnCombatFloat(tr, tc, catchForceEP > 0 ? `CAUGHT! (${catchTotal})` : 'CAUGHT!', 'heal');
            spawnD4RollChip(tr, tc, rolls, 'atk', 'THR');
            if (catchRolls.length > 0) spawnD4RollChip(tr, tc, catchRolls, 'def', 'CTC', 120);
            SFX.play('stone');
            captureRedStoneToOrbit(defender, catchMsg, () => {
              markTelepaTutDone();
              render();
              endActionTurn();
            });
          }, null, fxOpts);
          return;
        } else {
          spawnD4RollChip(tr, tc, rolls, 'atk', 'THR');
          if (catchRolls.length > 0) spawnD4RollChip(tr, tc, catchRolls, 'def', 'CTC', 120);
          if (attemptedCatch && catchForceEP > 0) {
            const cMsg = `${defender.name} Telepacatch rolled ${catchRolls.join('+')}=${catchTotal}, reducing damage to ${netDmg}.`;
            addLog(cMsg, 'text-cyan-300');
          }
          if (isPlatTarget) {
            const platDmg = Math.max(0, netDmg - (hitPlat.armor || 0));
            render();
            CombatFX.playRedStoneSequence(
              tpStartXY,
              tpEndXY,
              platDmg > 0 ? 'hit' : 'block',
              defender.id,
              () => {
                markTelepaTutDone();
                render();
                endActionTurn();
              },
              () => {
                const oldHp = hitPlat.hp;
                const riding = isHeroRiding(defender, hitPlat);
                hitPlat.hp -= platDmg;
                spawnCombatFloat(tr, tc, platDmg > 0 ? `-${platDmg}` : (attemptedCatch ? 'BLOCKED' : 'MISS'), platDmg > 0 ? 'dmg' : (attemptedCatch ? 'blk' : 'miss'));
                const hitMsg = `Telepastone shattered on ${hitPlat.name} for ${platDmg} damage!`;
                addLog(hitMsg, 'text-rose-400');
                if (hitPlat.hp <= 0) {
                  const overflow = Math.max(0, platDmg - oldHp);
                  destroyPlatform(hitPlat, attacker, defender);
                  if (riding && overflow > 0) {
                    recordHeroHitSource(defender, { kind: 'shield_break', weaponName: 'Red Telepathrow', unitId: 'telepathrow', unitName: 'Telepathrow', dmg: overflow, hpBefore: defender.hp, isOverflow: true, attemptedCatch: !!attemptedCatch, preserveIfAlreadyFatal: true });
                    defender.hp = Math.max(0, defender.hp - overflow);
                    const ovMsg = `${defender.name}'s Hero took ${overflow} remaining Telepathrow force!`;
                    addLog(ovMsg, 'text-rose-400 font-bold');
                  }
                }
                render();
              },
              fxOpts
            );
          } else if (targetHero) {
            render();
            CombatFX.playRedStoneSequence(
              tpStartXY,
              tpEndXY,
              netDmg > 0 ? 'hit' : 'block',
              defender.id,
              () => {
                markTelepaTutDone();
                render();
                endActionTurn();
              },
              () => {
                if (netDmg > 0) {
                  SFX.play('player_hit');
                  recordHeroHitSource(targetHero, { kind: attemptedCatch ? 'catch_shatter' : 'crushed', weaponName: 'Red Telepathrow', unitId: 'telepathrow', unitName: 'Telepathrow', dmg: netDmg, hpBefore: targetHero.hp, attemptedCatch: !!attemptedCatch });
                }
                spawnCombatFloat(tr, tc, netDmg > 0 ? `-${netDmg}` : (attemptedCatch ? 'BLOCKED' : 'MISS'), netDmg > 0 ? 'dmg' : (attemptedCatch ? 'blk' : 'miss'));
                targetHero.hp = Math.max(0, targetHero.hp - netDmg);
                const heroMsg = `Telepastone shattered on ${targetHero.name} for ${netDmg} damage!`;
                addLog(heroMsg, 'text-rose-400');
                render();
              },
              fxOpts
            );
          } else {
            render();
            CombatFX.playRedStoneSequence(
              tpStartXY,
              tpEndXY,
              netDmg > 0 ? 'hit' : 'block',
              defender.id,
              () => {
                CombatFX.clearDuelTracer('telepathrow');
                markTelepaTutDone();
                render();
                endActionTurn();
              },
              () => {
                const impMsg = `Telepastone shattered on impact for ${netDmg} damage!`;
                addLog(impMsg, 'text-rose-400');
                render();
              },
              fxOpts
            );
          }
          return;
        }
        };
        if (attemptedCatch && catchForceEP > 0 && typeof window.tdShowCatchReveal === 'function' && !(typeof EngineBridge !== 'undefined' && EngineBridge.headless)) {
          let _tpCatchDone = false;
          const _finishTpCatch = () => {
            if (_tpCatchDone) return;
            _tpCatchDone = true;
            runTelepathrowImpact();
          };
          window.tdShowCatchReveal(defender, payload, catchForceEP, catchRolls, catchTotal, netDmg, _finishTpCatch, {
            source: 'telepathrow',
            force,
            dist,
            distPaid,
            targetRow: tr
          });
        } else {
          runTelepathrowImpact();
        }
      };

      const canAffordCatch = defender.energyPool >= catchDistCost && (payload === 0 || defender.energyPool - catchDistCost >= 1);
      if (canAffordCatch) {
        const maxForce = Math.min(4, defender.energyPool - catchDistCost);
        if (defender.isAI) {
          if (payload === 0) {
            if (catchDistCost === 0 || defender.orbit.length < 8 || defender.orbit.some(x => x !== 'red')) {
              if (catchDistCost > 0) spendEP(defender, catchDistCost);
              applyPayload(0, true, catchDistCost);
            } else {
              applyPayload(0, false, 0);
            }
          } else {
            const spendForce = Math.min(maxForce, Math.ceil(payload / 2));
            const totalCost = catchDistCost + spendForce;
            spendEP(defender, totalCost);
            applyPayload(spendForce, true, catchDistCost);
          }
        } else {
          const defForce = payload === 0 ? 0 : Math.min(2, maxForce);
          const minForce = payload === 0 ? 0 : 1;
          const srcIsOrbit = (opts && opts.fromOrbit !== undefined) ? !!opts.fromOrbit : !(opts && opts.srcNode);
          const srcR = (opts && opts.srcNode) ? opts.srcNode.nr : attacker.hero.row;
          const srcC = (opts && opts.srcNode) ? opts.srcNode.nc : attacker.hero.col;
          CombatFX.setTelepathrowTracer(srcR, srcC, srcIsOrbit, tr, tc);
          showModal(`
            <div class="aaa-duel-shell aaa-catch-mode">
              <div class="aaa-duel-header">
                <div class="min-w-0">
                  <div class="aaa-duel-badge mb-0.5"><span class="aaa-duel-dot"></span>Psychic Intercept Reaction</div>
                  <h3 class="text-sm font-black text-rose-200 truncate tracking-wide">INCOMING TELEPASTONE &mdash; ${defender.name}</h3>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <div class="aaa-duel-metric danger">
                  <div class="text-[9px] uppercase tracking-widest font-bold text-rose-300/80">Incoming Force</div>
                  <div class="mono text-2xl font-black text-rose-300 leading-tight mt-0.5">${payload}</div>
                </div>
                <div class="aaa-duel-metric cost">
                  <div class="text-[9px] uppercase tracking-widest font-bold text-amber-300/80">Catch Cost</div>
                  <div id="catchTotalCost" class="mono text-2xl font-black text-amber-300 leading-tight mt-0.5">${catchDistCost + defForce} EP</div>
                </div>
              </div>
              <div id="catchCalcLine" class="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800/90 mono text-[10px] text-slate-300 flex justify-between items-center">
                <span>${defForce}d4 avg ${(defForce * 2.5).toFixed(1)} vs ${payload}</span>
                <span class="text-cyan-300 font-bold">Est. ${Math.max(0, payload - defForce * 2.5).toFixed(1)} dmg</span>
              </div>
              ${maxForce > 0 && payload > 0 ? `
                <div class="aaa-duel-panel flex items-center gap-2.5">
                  <input id="catchRange" type="range" min="${minForce}" max="${maxForce}" value="${defForce}" class="flex-1 accent-cyan-400" />
                  <span id="catchVal" class="mono text-xs font-extrabold text-cyan-300 w-12 text-right">${defForce} EP</span>
                </div>
              ` : ''}
              <div class="grid grid-cols-3 gap-2 pt-0.5">
                <button id="catchDecline" class="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-extrabold uppercase tracking-wider border border-slate-700 cursor-pointer">Decline</button>
                <button id="catchConfirm" class="col-span-2 aaa-duel-cta cyan text-xs ${G.isTutorial && getTutorialStepId() === 'telepacatch' ? 'tutorial-pulse' : ''}">Telepacatch</button>
              </div>
            </div>
          `, { nonBlocking: true, compactDuel: true, reactionLock: true });
          const rng = document.getElementById('catchRange');
          const confirmBtn = document.getElementById('catchConfirm');
          const totalCostEl = document.getElementById('catchTotalCost');
          if (rng) {
            rng.oninput = () => {
              const f = Number(rng.value);
              document.getElementById('catchVal').textContent = `${f} EP`;
              if (totalCostEl) totalCostEl.textContent = `${catchDistCost + f} EP`;
              const cc = document.getElementById('catchCalcLine');
              if (cc) cc.innerHTML = `<span>${f}d4 avg ${(f * 2.5).toFixed(1)} vs ${payload}</span><span class="text-cyan-300 font-bold">Est. ${Math.max(0, payload - f * 2.5).toFixed(1)} dmg</span>`;
            };
          }
          document.getElementById('catchDecline').onclick = () => {
            if (G.isTutorial && getTutorialStepId() === 'telepacatch' && defender.id === 1) {
              showToast('Tap Telepacatch to practice catching the Red Stone!', 'info');
              return;
            }
            CombatFX.clearDuelTracer();
            closeModal();
            applyPayload(0, false, 0);
          };
          confirmBtn.onclick = () => {
            const f = rng ? Number(rng.value) : 0;
            const totalCost = catchDistCost + f;
            if (typeof SFX !== 'undefined' && SFX.play) SFX.play('telepacatch_trigger');
            CombatFX.clearDuelTracer();
            closeModal();
            if (totalCost > 0) spendEP(defender, totalCost);
            applyPayload(f, true, catchDistCost);
          };
        }
      } else {
        if (catchDistCost > 0 && defender.energyPool < catchDistCost + (payload > 0 ? 1 : 0)) {
          addLog(`${defender.name} cannot afford Telepacatch (${catchDistCost} dist EP required).`, 'text-slate-400');
        }
        applyPayload(0, false, 0);
      }
    }

    function initiateAbsorbOrDuel(initiator, key, nr, nc, onUncontested = null, actionLabel = 'Absorb') {
      const opponent = G.players[initiator.id === 1 ? 2 : 1];
      const oppDist = spaceToNodeDist(opponent.hero.row, opponent.hero.col, nr, nc);
      const duelEntryCost = 1 + oppDist;

      const doCleanUncontested = () => {
        if (onUncontested) {
          onUncontested();
          return;
        }
        const absStartXY = CombatFX.nodeXY(nr, nc);
        const absEndXY = CombatFX.cellXY(initiator.hero.row, initiator.hero.col);
        const orbitBefore = initiator.orbit.length;
        const lvBefore = getPilotLevel(initiator);
        delete G.nodes[key];
        render();
        CombatFX.playRedStoneSequence(absStartXY, absEndXY, 'catch', initiator.id, () => {
          initiator.orbit.push('red'); if (G.stats && G.stats.redCaptured) G.stats.redCaptured[initiator.id] = (G.stats.redCaptured[initiator.id] || 0) + 1;
          SFX.play('orbit_gain');
          addLog(`${initiator.name} absorbed Red Telepastone from (${nr},${nc}) into Orbit!`, 'text-rose-300');
          spawnCombatFloat(initiator.hero.row, initiator.hero.col, 'ABSORBED', 'heal');
          if (G && G.isTutorial && initiator.id === 1 && G.tutorialFlags) {
            G.tutorialFlags.absorbed = true;
            G.tutorialLastOutcome = {
              kind: 'absorb',
              nr,
              nc,
              orbitBefore,
              orbitAfter: initiator.orbit.length,
              lvBefore,
              lvAfter: getPilotLevel(initiator),
              redCount: countOrbit(initiator, 'red')
            };
            if (typeof CombatFX !== 'undefined' && typeof CombatFX.holdForFX === 'function') CombatFX.holdForFX(650);
          }
          endActionTurn();
        });
      };

      const tutAllowDuel = G.isTutorial && (getTutorialStepId() === 'duel_contest' || getTutorialStepId() === 'duel_stances') && G.tutorialFlags && !G.tutorialFlags.duelDone;
      if ((G.isTutorial && !tutAllowDuel) || opponent.energyPool < duelEntryCost) {
        doCleanUncontested();
        return;
      }

      const startDuel = () => {
        spendEP(opponent, duelEntryCost);
        SFX.play('duel');
        addLog(`TELEPASTONE DUEL triggered over node (${nr},${nc})!`, 'text-amber-300 font-bold');
        runDuelModal(initiator, opponent, key, nr, nc);
      };

      if (opponent.isAI) {
        const rookieForceContest = !!(G.isRookieMatch && !G.rookieDuelCoached && opponent.energyPool >= duelEntryCost);
        if (rookieForceContest || opponent.energyPool >= duelEntryCost + 1) {
          if (G.isRookieMatch) G.rookieDuelCoached = true;
          startDuel();
        } else {
          doCleanUncontested();
        }
      } else {
        const allowText = actionLabel === 'Telepathrow' ? 'Allow Throw' : 'Allow Absorb';
        if (actionLabel !== 'Telepathrow' && initiator.hero) {
          CombatFX.setDuelTracer(nr, nc, initiator.hero);
        }
        showModal(`
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-amber-300">Contest Telepastone?</h3>
            <div class="flex items-center gap-1.5">
              <button id="skipDuelBtn" class="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold">${allowText}</button>
              <button id="startDuelBtn" class="px-3.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Contest!</button>
            </div>
          </div>
          ${G && G.isRookieMatch ? `<div class="mb-2 px-2.5 py-1.5 rounded-lg bg-cyan-950/75 border border-cyan-400/45 text-[11px] text-cyan-100 leading-snug"><strong class="text-cyan-300">Coach Tip:</strong> Tap <strong class="text-white">Contest!</strong> to trigger a Psychic Duel over this Red Stone, or <strong class="text-white">${allowText}</strong> to save EP.</div>` : ''}
          <div class="grid grid-cols-2 gap-2 text-center">
            <div class="p-1.5 rounded-lg bg-slate-950/90 border border-slate-800">
              <div class="text-[9px] uppercase tracking-wider font-bold text-slate-400">Entry Cost</div>
              <div class="mono text-xl font-extrabold text-amber-300 leading-tight">${duelEntryCost} EP</div>
            </div>
            <div class="p-1.5 rounded-lg bg-slate-950/90 border border-slate-800">
              <div class="text-[9px] uppercase tracking-wider font-bold text-slate-400">Dist / Rem EP</div>
              <div class="mono text-sm font-extrabold text-cyan-300 leading-tight mt-0.5">${oppDist} dist &bull; ${Math.max(0, opponent.energyPool - duelEntryCost)} left</div>
            </div>
          </div>
        `, { nonBlocking: true, compactDuel: true, reactionLock: true });
        document.getElementById('skipDuelBtn').onclick = () => { CombatFX.clearDuelTracer(); closeModal(); doCleanUncontested(); };
        document.getElementById('startDuelBtn').onclick = () => { CombatFX.clearDuelTracer(); closeModal(); startDuel(); };
      }
    }

    function runDuelModal(pA, pB, key, nr, nc) {
      G.activeDuelNode = { nr, nc };
      if (!EngineBridge.headless) renderBoard();
      const maxA = Math.min(4, pA.energyPool);
      const maxB = Math.min(4, pB.energyPool);

      const resolveDuelBids = (stanceA, epA, stanceB, epB) => {
        const markDuelTutDone = () => {
          if (G && G.isTutorial && G.tutorialFlags) {
            G.tutorialFlags.duelDone = true;
            if (getTutorialStepId() === 'duel_stances') G.tutorialFlags.duelStanceDone = true;
          }
        };
        if (epA > 0) spendEP(pA, epA);
        if (epB > 0) spendEP(pB, epB);
        let rollA = 0, rollB = 0;
        const rollsA = [], rollsB = [];
        for (let i = 0; i < epA; i++) { const ra = d(4); rollsA.push(ra); rollA += ra; }
        for (let i = 0; i < epB; i++) { const rb = d(4); rollsB.push(rb); rollB += rb; }

        if (G.oppModel) {
          const recDuel = (pl, oppPl, st) => {
            const m = G.oppModel[pl.id];
            if (!m) return;
            m.duelTotal++;
            if (st === 'push') m.duelPush++;
            else if (st === 'pull') m.duelPull++;
            else m.duelNone++;
            if (spaceToNodeDist(oppPl.hero.row, oppPl.hero.col, nr, nc) <= 2) {
              m.dangerTotal++;
              if (st === 'push') m.dangerPush++;
            }
          };
          recDuel(pA, pB, stanceA);
          recDuel(pB, pA, stanceB);
        }
        const dirA = stanceA === 'push' ? rollA : (stanceA === 'pull' ? -rollA : 0);
        const dirB = stanceB === 'pull' ? rollB : (stanceB === 'push' ? -rollB : 0);
        const net = dirA + dirB;
        const totalForce = rollA + rollB;
        const preTarget = net > 0 ? pB : pA;
        const preMag = Math.abs(net);
        const preDist = (net === 0 || !preTarget || !preTarget.hero) ? 0 : spaceToNodeDist(preTarget.hero.row, preTarget.hero.col, nr, nc);
        const prePayload = Math.max(0, preMag - preDist);
        const _tutP1HpBefore = G && G.players && G.players[1] ? G.players[1].hp : 0;
        const _tutP2HpBefore = G && G.players && G.players[2] ? G.players[2].hp : 0;
        const _recordTutDuelOutcome = (extra = {}) => {
          if (!G || !G.isTutorial) return;
          const p1IsA = pA.id === 1;
          const tPid = net === 0 ? 0 : (net > 0 ? pB.id : pA.id);
          const tName = tPid === 1 ? G.players[1].name : (tPid === 2 ? G.players[2].name : '');
          G.tutorialLastOutcome = {
            kind: 'duel',
            p1Stance: p1IsA ? stanceA : stanceB,
            p1Rolls: p1IsA ? [...rollsA] : [...rollsB],
            p1Total: p1IsA ? rollA : rollB,
            p2Stance: p1IsA ? stanceB : stanceA,
            p2Rolls: p1IsA ? [...rollsB] : [...rollsA],
            p2Total: p1IsA ? rollB : rollA,
            net,
            mag: Math.abs(net),
            targetPid: tPid,
            targetName: tName,
            p1OrbitLen: G.players[1] ? G.players[1].orbit.length : 0,
            p2OrbitLen: G.players[2] ? G.players[2].orbit.length : 0,
            ...extra
          };
        };
        let _duelResolved = false;
        const finishDuelResolution = () => {
        if (_duelResolved) return;
        _duelResolved = true;
        if (typeof CombatFX !== 'undefined' && CombatFX.stopDuelFX) CombatFX.stopDuelFX(false);
        if (net !== 0 && G.stats && G.stats.duelsWon) {
          const dWinPid = net > 0 ? pA.id : pB.id;
          const dLosePid = dWinPid === 1 ? 2 : 1;
          G.stats.duelsWon[dWinPid] = (G.stats.duelsWon[dWinPid] || 0) + 1;
          if (!G.stats.duelsLost) G.stats.duelsLost = { 1: 0, 2: 0 };
          G.stats.duelsLost[dLosePid] = (G.stats.duelsLost[dLosePid] || 0) + 1;
        }
        const _duelR = Math.max(0, Math.min(5, nr - 0.5));
        const _duelC = Math.max(0, Math.min(3, nc - 0.5));
        if (stanceA === 'push') spawnCombatFloat(_duelR - 0.15, _duelC, `PUSH! (${rollA})`, 'push', 0);
        else if (stanceA === 'pull') spawnCombatFloat(_duelR - 0.15, _duelC, `PULL! (${rollA})`, 'pull', 0);
        if (rollsA.length > 0) spawnD4RollChip(_duelR - 0.15, _duelC, rollsA, 'atk', `P${pA.id}`, 0);
        if (stanceB === 'push') spawnCombatFloat(_duelR + 0.15, _duelC, `PUSH! (${rollB})`, 'push', 160);
        else if (stanceB === 'pull') spawnCombatFloat(_duelR + 0.15, _duelC, `PULL! (${rollB})`, 'pull', 160);
        if (rollsB.length > 0) spawnD4RollChip(_duelR + 0.15, _duelC, rollsB, 'def', `P${pB.id}`, 160);

        if (net === 0) {
          addLog(`Duel Stalemate! (${pA.name}: ${stanceA} ${rollA} vs ${pB.name}: ${stanceB} ${rollB}). Stone stays at (${nr},${nc}).`, 'text-slate-300');
          G.activeDuelNode = null;
          if (!EngineBridge.headless && totalForce > 0 && typeof CombatFX !== 'undefined' && CombatFX.playDuelStalemateBurst) {
            CombatFX.playDuelStalemateBurst(CombatFX.nodeXY(nr, nc), totalForce);
          }
          spawnCombatFloat(Math.max(0, Math.min(5, nr - 0.5)), Math.max(0, Math.min(3, nc - 0.5)), 'STALEMATE', 'blk');
          _recordTutDuelOutcome({ outcome: 'stalemate', payload: 0, dmg: 0, catchEP: 0, catchRolls: [], catchTotal: 0 });
          markDuelTutDone();
          render();
          endActionTurn();
          return;
        }
        const target = net > 0 ? pB : pA;
        const mag = Math.abs(net);
        const dist = spaceToNodeDist(target.hero.row, target.hero.col, nr, nc);
        const payload = Math.max(0, mag - dist);
        const duelFxOpts = { sourceMode: 'duel', force: mag, payload, totalForce };
        addLog(`Duel Result: ${pA.name} (${stanceA} ${rollA}) vs ${pB.name} (${stanceB} ${rollB}) → ${mag} force toward ${target.name} (${payload} after dist ${dist}).`, 'text-amber-300');

        if (payload === 0) {
          let curR = nr, curC = nc;
          let destR = nr, destC = nc;
          const goalR = target.hero.row + 0.5;
          const goalC = target.hero.col + 0.5;
          for (let step = 0; step < mag; step++) {
            const curDist = Math.abs(curR - goalR) + Math.abs(curC - goalC);
            const neighbors = [[curR - 1, curC], [curR + 1, curC], [curR, curC - 1], [curR, curC + 1]]
              .filter(([r2, c2]) => r2 >= 0 && r2 <= 6 && c2 >= 0 && c2 <= 4);
            neighbors.sort((a, b) => {
              const da = Math.abs(a[0] - goalR) + Math.abs(a[1] - goalC);
              const db = Math.abs(b[0] - goalR) + Math.abs(b[1] - goalC);
              return da - db;
            });
            if (neighbors.length === 0) break;
            const bestDist = Math.abs(neighbors[0][0] - goalR) + Math.abs(neighbors[0][1] - goalC);
            if (bestDist >= curDist) break;
            curR = neighbors[0][0];
            curC = neighbors[0][1];
            if (G.nodes[`${curR},${curC}`]) {
              break;
            }
            destR = curR;
            destC = curC;
          }
          if (destR !== nr || destC !== nc) {
            delete G.nodes[key];
            G.nodes[`${destR},${destC}`] = { type: 'red', owner: 0 };
            SFX.play('stone');
            addLog(`Telepastone moved ${mag} node(s) toward ${target.name} and settled at (${destR},${destC})!`, 'text-rose-300');
          } else {
            addLog(`Path blocked! Telepastone remains at (${nr},${nc}).`, 'text-slate-400');
          }
          G.activeDuelNode = null;
          if (!EngineBridge.headless && (destR !== nr || destC !== nc)) {
            const fromXY = CombatFX.nodeXY(nr, nc);
            const toXY = CombatFX.nodeXY(destR, destC);
            render();
            CombatFX.playRedStoneSequence(fromXY, toXY, 'shift', target.id, () => {
              _recordTutDuelOutcome({ outcome: 'shift', payload: 0, dmg: 0, dist, shiftedTo: `${destR},${destC}`, catchEP: 0, catchRolls: [], catchTotal: 0 });
              markDuelTutDone();
              render();
              endActionTurn();
            }, null, duelFxOpts);
          } else {
            _recordTutDuelOutcome({ outcome: 'shift', payload: 0, dmg: 0, dist, shiftedTo: `${destR},${destC}`, catchEP: 0, catchRolls: [], catchTotal: 0 });
            markDuelTutDone();
            render();
            endActionTurn();
          }
          return;
        }
        delete G.nodes[key];

        const finalizeCatchOrDamage = (cEP, cRoll, cRolls = []) => {
          const dmg = Math.max(0, payload - cRoll);
          const diceStr = cRolls.length > 0 ? `${cRolls.join('+')}=${cRoll}` : `${cRoll}`;
          const catchLogMsg = cEP > 0
            ? `${target.name} TELEPACATCH! (${cEP} EP rolled ${diceStr} >= ${payload} force)`
            : `${target.name} caught the Duel stone!`;
          if (dmg > 0) {
            if (cEP > 0) {
              addLog(`${target.name} Telepacatch (${cEP} EP) rolled ${diceStr} vs ${payload} force → ${dmg} damage!`, 'text-cyan-300');
            } else {
              addLog(`${target.name} spent 0 EP on Telepacatch vs ${payload} force → ${dmg} damage!`, 'text-slate-400');
            }
          }
          const runDuelCatchImpact = () => {
            G.activeDuelNode = null;
            if (typeof CombatFX !== 'undefined' && CombatFX.stopDuelFX) CombatFX.stopDuelFX(false);
            const startXY = CombatFX.nodeXY(nr, nc);
            const targetXY = CombatFX.cellXY(target.hero.row, target.hero.col);
            const launchFxOpts = {
              ...duelFxOpts,
              dmg,
              catchAttempted: cEP > 0 || dmg === 0,
              catchForceEP: cEP,
              catchTotal: cRoll,
              catchCompleted: dmg === 0,
              catchHeroXY: targetXY,
              catchOwnerId: target.id
            };
            const targetHpBefore = target.id === 1 ? _tutP1HpBefore : _tutP2HpBefore;
            if (dmg === 0) {
              render();
              CombatFX.playRedStoneSequence(startXY, targetXY, 'catch', target.id, () => {
                SFX.play('stone');
                spawnCombatFloat(target.hero.row, target.hero.col, cEP > 0 ? `CAUGHT! (${cRoll})` : 'CAUGHT!', 'heal');
                if (cRolls.length > 0) spawnD4RollChip(target.hero.row, target.hero.col, cRolls, 'def', 'CTC', 120);
                captureRedStoneToOrbit(target, catchLogMsg, () => {
                  _recordTutDuelOutcome({
                    outcome: 'catch', payload, dist, catchEP: cEP, catchRolls: [...cRolls], catchTotal: cRoll,
                    dmg: 0, targetHpBefore, targetHpAfter: target.hp
                  });
                  markDuelTutDone();
                  render();
                  endActionTurn();
                });
              }, null, launchFxOpts);
            } else {
              const otherP = G.players[target.id === 1 ? 2 : 1];
              if (cRolls.length > 0) spawnD4RollChip(target.hero.row, target.hero.col, cRolls, 'def', 'CTC', 120);
              render();
              CombatFX.playRedStoneSequence(
                startXY,
                targetXY,
                'hit',
                target.id,
                () => {
                  _recordTutDuelOutcome({
                    outcome: 'hit', payload, dist, catchEP: cEP, catchRolls: [...cRolls], catchTotal: cRoll,
                    dmg, targetHpBefore, targetHpAfter: target.hp, heroKO: target.hp <= 0
                  });
                  markDuelTutDone();
                  render();
                  endActionTurn();
                },
                () => {
                  applyHeroDamageWithPlatformShield(target, otherP, dmg, 'Duel', { overflow: true, koKind: cEP > 0 ? 'catch_shatter' : 'outdueled', weaponName: 'Telepastone Duel', unitId: 'duel', unitName: 'Psychic Duel', attemptedCatch: cEP > 0 });
                  spawnCombatFloat(target.hero.row, target.hero.col, `-${dmg}`, 'dmg');
                  if (G.isTutorial && target.id === 2 && target.hp <= 0 && typeof CombatFX !== 'undefined' && typeof CombatFX.playHeroKOAnimation === 'function') {
                    CombatFX.playHeroKOAnimation(2, G.lastHeroHit && G.lastHeroHit[2]);
                  }
                  render();
                },
                launchFxOpts
              );
            }
          };
          if (cEP > 0 && typeof window.tdShowCatchReveal === 'function' && !(typeof EngineBridge !== 'undefined' && EngineBridge.headless)) {
            let _duelCatchDone = false;
            const _finishDuelCatch = () => {
              if (_duelCatchDone) return;
              _duelCatchDone = true;
              runDuelCatchImpact();
            };
            window.tdShowCatchReveal(target, payload, cEP, cRolls, cRoll, dmg, _finishDuelCatch, {
              source: 'duel',
              mag,
              dist,
              targetRow: target.hero ? target.hero.row : 3
            });
            if (G && G.aiVsAI) {
              const specBeat = Math.max(850, Math.min(2400, Math.round((G.aiSpeedMs || 850) * 1.25) + 380));
              const scheduleSpecCatchAdvance = () => {
                MatchTimer.after(specBeat, () => {
                  if (_duelCatchDone || !G || G.winner) return;
                  if (G.spectatorPaused) {
                    scheduleSpecCatchAdvance();
                    return;
                  }
                  const ov = typeof document !== 'undefined' ? document.getElementById('duelRevealOverlay') : null;
                  if (ov && !ov.classList.contains('hidden')) {
                    ov.click();
                  } else {
                    _finishDuelCatch();
                  }
                }, { tag: 'fx' });
              };
              scheduleSpecCatchAdvance();
            }
          } else {
            runDuelCatchImpact();
          }
        };

        if (target.isAI) {
          const catchEP = Math.min(target.energyPool, Math.min(4, Math.ceil(payload / 2)));
          let catchRoll = 0;
          const catchRolls = [];
          if (catchEP > 0) {
            spendEP(target, catchEP);
            for (let i = 0; i < catchEP; i++) {
              const cr = d(4);
              catchRolls.push(cr);
              catchRoll += cr;
            }
          }
          finalizeCatchOrDamage(catchEP, catchRoll, catchRolls);
        } else {
          const maxC = Math.min(4, target.energyPool);
          const initC = Math.min(2, maxC);
          if (target.hero && !EngineBridge.headless) {
            const holdStartXY = CombatFX.nodeXY(nr, nc);
            const holdTargetXY = CombatFX.cellXY(target.hero.row, target.hero.col);
            const holdProfile = CombatFX.computeKineticProfile({
              ...duelFxOpts,
              distPx: Math.hypot(holdTargetXY.x - holdStartXY.x, holdTargetXY.y - holdStartXY.y)
            });
            CombatFX.startChargedStoneHold(holdStartXY, holdTargetXY, holdProfile);
          }
          showModal(`
            <div class="aaa-duel-shell aaa-catch-mode">
              <div class="aaa-duel-header">
                <div class="min-w-0">
                  <div class="aaa-duel-badge mb-0.5"><span class="aaa-duel-dot"></span>Duel Force Impact</div>
                  <h3 class="text-sm font-black text-rose-200 truncate tracking-wide">DUEL IMPACT &mdash; ${target.name}</h3>
                </div>
              </div>
              ${G && G.isRookieMatch && target && target.id === 1 ? `<div class="px-2.5 py-1.5 rounded-lg bg-cyan-950/75 border border-cyan-400/45 text-[11px] text-cyan-100 leading-snug text-left"><strong class="text-cyan-300">Coach — Telepacatch:</strong> Spend EP to roll d4s against Impact Force (${payload}). Roll &ge; ${payload} to catch the Red Stone into Orbit for 0 damage!</div>` : ''}
              <div class="grid grid-cols-2 gap-2.5">
                <div class="aaa-duel-metric danger">
                  <div class="text-[9px] uppercase tracking-widest font-bold text-rose-300/80">Impact Force</div>
                  <div class="mono text-2xl font-black text-rose-300 leading-tight mt-0.5">${payload}</div>
                </div>
                <div class="aaa-duel-metric cost">
                  <div class="text-[9px] uppercase tracking-widest font-bold text-amber-300/80">Catch Cost</div>
                  <div id="duelCatchCost" class="mono text-2xl font-black text-amber-300 leading-tight mt-0.5">${initC} EP</div>
                </div>
              </div>
              <div id="duelCatchCalcLine" class="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800/90 mono text-[10px] text-slate-300 flex justify-between items-center">
                <span>${initC}d4 avg ${(initC * 2.5).toFixed(1)} vs ${payload}</span>
                <span class="text-cyan-300 font-bold">Est. ${Math.max(0, payload - initC * 2.5).toFixed(1)} dmg</span>
              </div>
              ${maxC > 0 ? `
                <div class="aaa-duel-panel flex items-center gap-2.5">
                  <input id="duelCatchR" type="range" min="0" max="${maxC}" value="${initC}" class="flex-1 accent-cyan-400" />
                  <span id="duelCatchV" class="mono text-xs font-extrabold text-cyan-300 w-12 text-right">${initC} EP</span>
                </div>
              ` : ''}
              <button id="duelCatchGo" class="aaa-duel-cta ${maxC > 0 ? 'cyan' : ''} text-xs">${maxC > 0 ? 'Intercept &amp; Catch!' : 'Brace for Impact'}</button>
            </div>
          `, { nonBlocking: true, compactDuel: true, reactionLock: true });
          const rEl = document.getElementById('duelCatchR');
          const cCostEl = document.getElementById('duelCatchCost');
          if (rEl) {
            rEl.oninput = () => {
              const v = Number(rEl.value);
              document.getElementById('duelCatchV').textContent = `${v} EP`;
              if (cCostEl) cCostEl.textContent = `${v} EP`;
              const dc = document.getElementById('duelCatchCalcLine');
              if (dc) dc.innerHTML = `<span>${v}d4 avg ${(v * 2.5).toFixed(1)} vs ${payload}</span><span class="text-cyan-300 font-bold">Est. ${Math.max(0, payload - v * 2.5).toFixed(1)} dmg</span>`;
            };
          }
          document.getElementById('duelCatchGo').onclick = () => {
            const cEP = rEl ? Number(rEl.value) : 0;
            if (typeof SFX !== 'undefined' && SFX.play) SFX.play(cEP > 0 ? 'telepacatch_trigger' : 'duel_lock');
            CombatFX.clearDuelTracer();
            CombatFX.stopDuelFX(false);
            closeModal();
            let cRoll = 0;
            const cRolls = [];
            if (cEP > 0) {
              spendEP(target, cEP);
              for (let i = 0; i < cEP; i++) {
                const cr = d(4);
                cRolls.push(cr);
                cRoll += cr;
              }
            }
            finalizeCatchOrDamage(cEP, cRoll, cRolls);
          };
        }
        };
        if (typeof window.tdShowDuelReveal === 'function' && !(typeof EngineBridge !== 'undefined' && EngineBridge.headless)) {
          window.tdShowDuelReveal(pA, stanceA, rollsA, rollA, pB, stanceB, rollsB, rollB, net, finishDuelResolution, {
            nr, nc, mag: preMag, payload: prePayload, totalForce
          });
          if (G && G.aiVsAI) {
            const specBeat = Math.max(850, Math.min(2400, Math.round((G.aiSpeedMs || 850) * 1.25) + 380));
            const scheduleSpecDuelAdvance = () => {
              MatchTimer.after(specBeat, () => {
                if (_duelResolved || !G || G.winner) return;
                if (G.spectatorPaused) {
                  scheduleSpecDuelAdvance();
                  return;
                }
                const ov = typeof document !== 'undefined' ? document.getElementById('duelRevealOverlay') : null;
                if (ov && !ov.classList.contains('hidden')) {
                  ov.click();
                } else {
                  finishDuelResolution();
                }
              }, { tag: 'fx' });
            };
            scheduleSpecDuelAdvance();
          }
        } else {
          finishDuelResolution();
        }
      };

      const getAIDuelBid = (aiPlayer, oppPlayer, maxEP) => {
        const lvl = getPlayerAILevel(aiPlayer.id);
        const oppDist = spaceToNodeDist(oppPlayer.hero.row, oppPlayer.hero.col, nr, nc);
        const aiDist = spaceToNodeDist(aiPlayer.hero.row, aiPlayer.hero.col, nr, nc);
        const oppRedCount = countOrbit(oppPlayer, 'red');
        const aiRedCount = countOrbit(aiPlayer, 'red');
        const oppCanCatch = oppPlayer.energyPool >= 2;
        const oppOrbitDanger = oppRedCount >= (RED_WIN_TARGET - 2) || oppPlayer.orbit.length >= 6;
        const aiOrbitClose = aiRedCount >= (RED_WIN_TARGET - 2);
        if (lvl === 'masochist' || lvl === 'final_boss' || lvl === 'alphatron') {
          const oppModel = (G.oppModel && G.oppModel[oppPlayer.id]) || { duelTotal: 0, duelPush: 0, duelPull: 0, dangerPush: 0, dangerTotal: 0 };
          const myModel = (G.oppModel && G.oppModel[aiPlayer.id]) || { duelTotal: 0, duelPush: 0, duelPull: 0, dangerPush: 0, dangerTotal: 0 };
          const pilotingCircle = G.platforms.some(x => x.owner === aiPlayer.id && x.shape === 'circle' && isHeroRiding(aiPlayer, x));
          const circleReserve = pilotingCircle ? (aiPlayer.energyPool >= 3 ? 2 : 1) : 0;
          const aiMax = Math.min(maxEP, aiPlayer.energyPool);
          const oppMax = Math.min(4, oppPlayer.energyPool);

          const aiBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= aiMax; e++) {
            aiBids.push({ stance: 'push', ep: e });
            aiBids.push({ stance: 'pull', ep: e });
          }
          const oppBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= oppMax; e++) {
            oppBids.push({ stance: 'push', ep: e });
            oppBids.push({ stance: 'pull', ep: e });
          }

          // Model Grandmaster's priors + observed oppModel
          const pPushPrior = oppDist <= 2 ? 0.54 : 0.32;
          const pPullPrior = oppOrbitDanger ? 0.18 : 0.35;
          const totalObs = Math.max(0, oppModel.duelTotal);
          const wObs = Math.min(0.72, totalObs * 0.16);
          const obsPushRate = totalObs > 0 ? (aiDist <= 2 && oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : oppModel.duelPush / totalObs) : pPushPrior;
          const obsPullRate = totalObs > 0 ? oppModel.duelPull / totalObs : pPullPrior;
          const pOppPush = (1 - wObs) * pPushPrior + wObs * obsPushRate;
          const pOppPull = (1 - wObs) * pPullPrior + wObs * obsPullRate;
          const pOppNone = Math.max(0.05, 1 - pOppPush - pOppPull);

          const aiRide = G.platforms.find(x => x.owner === aiPlayer.id && isHeroRiding(aiPlayer, x));
          const opRide = G.platforms.find(x => x.owner === oppPlayer.id && isHeroRiding(oppPlayer, x));
          const isHighStakes = oppOrbitDanger || aiOrbitClose || aiDist <= 2 || oppDist <= 2 || oppPlayer.hp <= 8 || aiPlayer.hp <= 8;

          const evalBossDuel = (bAI, bOpp) => {
            const rAI = bAI.ep * 2.5;
            const rOpp = bOpp.ep * 2.5;
            const dirAI = bAI.stance === 'push' ? rAI : (bAI.stance === 'pull' ? -rAI : 0);
            const dirOpp = bOpp.stance === 'push' ? -rOpp : (bOpp.stance === 'pull' ? rOpp : 0);
            const net = dirAI + dirOpp;
            let u = -bAI.ep * 1.12;
            if (pilotingCircle && (aiPlayer.energyPool - bAI.ep) < circleReserve) u -= 11;
            // Deliberate deception: in low-stakes early duels, slightly favor Pull/None to bait Grandmaster's oppModel
            if (!isHighStakes && myModel.duelTotal < 3) {
              if (bAI.stance === 'pull') u += 2.2;
              if (bAI.stance === 'none') u += 1.2;
            }
            const _arch = G.aiPersonalities && G.aiPersonalities[aiPlayer.id] && G.aiPersonalities[aiPlayer.id].archetype;
            if (_arch === 'iron_turtle' || _arch === 'shield_wall') {
              if (bAI.stance === 'pull') u += 1.1;
              if (bAI.stance === 'none' && !oppOrbitDanger) u += 0.9;
            } else if (_arch === 'rect_rusher' || _arch === 'swarm_commander') {
              if (bAI.stance === 'push' && bAI.ep >= 1) u += 1.2;
            } else if (_arch === 'ace_pilot' && pilotingCircle) {
              if (bAI.stance === 'push' && bAI.ep <= 2) u += 0.8;
            }
            if (Math.abs(net) < 0.1) return u - (oppOrbitDanger ? 5 : 0);
            if (net > 0) {
              const payload = Math.max(0, net - oppDist);
              if (payload === 0) return u + (oppDist <= 2 ? 3.5 : 1.2);
              const opRemEP = oppPlayer.energyPool - bOpp.ep;
              const opCatchEP = Math.min(4, Math.max(0, opRemEP));
              const netDmg = Math.max(0, payload - opCatchEP * 2.15);
              if (opCatchEP > 0 && payload <= opCatchEP * 2.25 && oppPlayer.orbit.length < 8) {
                u -= oppRedCount >= (RED_WIN_TARGET - 1) ? 160 : (oppRedCount >= (RED_WIN_TARGET - 2) ? 34 : 14);
              } else {
                const shieldAbsorb = opRide ? Math.min(opRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (opRide && netDmg >= opRide.hp ? 1 : 0);
                u += heroDmg * (oppPlayer.hp <= 10 ? 6.4 : 3.7) + shieldAbsorb * 2.6;
                if (oppPlayer.hp - heroDmg <= 0) u += 130;
              }
            } else {
              const payload = Math.max(0, -net - aiDist);
              if (payload === 0) return u + (aiDist <= 2 && aiPlayer.orbit.length < 8 ? 5.5 : 1.2);
              const aiRemEP = aiPlayer.energyPool - bAI.ep;
              const aiCatchEP = Math.min(4, Math.max(0, aiRemEP));
              const catchPower = aiCatchEP * 2.5;
              if (aiCatchEP > 0 && payload <= catchPower && aiPlayer.orbit.length < 8) {
                u += (aiRedCount >= (RED_WIN_TARGET - 1) ? 130 : (aiRedCount >= (RED_WIN_TARGET - 2) ? 26 : 12)) - aiCatchEP * 1.05;
              } else {
                const netDmg = Math.max(0, payload - catchPower);
                const shieldAbsorb = aiRide ? Math.min(aiRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (aiRide && netDmg >= aiRide.hp ? 1 : 0);
                u -= heroDmg * (aiPlayer.hp <= 10 ? 6.8 : 4.0) + shieldAbsorb * 2.8;
                if (aiPlayer.hp - heroDmg <= 0) u -= 160;
              }
            }
            return u;
          };

          const oppWeight = (bOpp) => {
            if (bOpp.stance === 'none') return pOppNone;
            const cnt = oppMax || 1;
            const bias = bOpp.ep === oppMax ? 1.55 : (bOpp.ep >= 3 ? 1.15 : 0.55);
            return (bOpp.stance === 'push' ? pOppPush : pOppPull) * (bias / cnt);
          };

          let totalW = 0;
          const oppWeights = oppBids.map(b => { const w = oppWeight(b); totalW += w; return w; });
          const scored = aiBids.map(bAI => {
            let expU = 0, worstU = Infinity;
            for (let j = 0; j < oppBids.length; j++) {
              const u = evalBossDuel(bAI, oppBids[j]);
              expU += u * (oppWeights[j] / (totalW || 1));
              if (u < worstU) worstU = u;
            }
            const _duelArch = (G.aiPersonalities && G.aiPersonalities[aiPlayer.id] && G.aiPersonalities[aiPlayer.id].archetype) || null;
            const _dBias = (typeof ArchetypeAI !== 'undefined' && ArchetypeAI.duelBidBias) ? ArchetypeAI.duelBidBias(bAI, _duelArch, aiPlayer, oppPlayer, isHighStakes) : 0;
            return { bid: bAI, score: ((lvl === 'final_boss' || lvl === 'alphatron') ? 0.56 * expU + 0.44 * worstU : 0.62 * expU + 0.38 * worstU) + _dBias };
          });
          scored.sort((a, b) => b.score - a.score);
          // True mixed equilibrium sampling over near-optimal bids to deny Grandmaster any exploitable habit
          const topScore = scored[0].score;
          const pool = scored.filter(x => (topScore - x.score) <= 2.2).slice(0, 4);
          if (pool.length > 1) {
            const tau = (lvl === 'final_boss' || lvl === 'alphatron') ? (isHighStakes ? 0.42 : 0.72) : 0.92;
            const exps = pool.map(x => Math.exp((x.score - topScore) / tau));
            const sumE = exps.reduce((a, b) => a + b, 0);
            let r = Math.random() * sumE;
            for (let i = 0; i < pool.length; i++) {
              r -= exps[i];
              if (r <= 0) return pool[i].bid;
            }
          }
          return scored[0].bid;
        }
        if (lvl === 'grandmaster') {
          const oppModel = (G.oppModel && G.oppModel[oppPlayer.id]) || { duelTotal: 0, duelPush: 0, duelPull: 0, dangerPush: 0, dangerTotal: 0 };
          const pilotingCircle = G.platforms.some(x => x.owner === aiPlayer.id && x.shape === 'circle' && isHeroRiding(aiPlayer, x));
          const circleReserve = pilotingCircle ? (aiPlayer.energyPool >= 3 ? 2 : 1) : 0;
          const aiMax = Math.min(maxEP, aiPlayer.energyPool);
          const oppMax = Math.min(4, oppPlayer.energyPool);

          const aiBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= aiMax; e++) {
            aiBids.push({ stance: 'push', ep: e });
            aiBids.push({ stance: 'pull', ep: e });
          }
          const oppBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= oppMax; e++) {
            oppBids.push({ stance: 'push', ep: e });
            oppBids.push({ stance: 'pull', ep: e });
          }

          const pPushPrior = oppDist <= 2 ? 0.52 : 0.30;
          const pPullPrior = oppOrbitDanger ? 0.18 : 0.34;
          const totalObs = Math.max(0, oppModel.duelTotal);
          const wObs = Math.min(0.7, totalObs * 0.15);
          const obsPushRate = totalObs > 0 ? (aiDist <= 2 && oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : oppModel.duelPush / totalObs) : pPushPrior;
          const obsPullRate = totalObs > 0 ? oppModel.duelPull / totalObs : pPullPrior;
          const pOppPush = (1 - wObs) * pPushPrior + wObs * obsPushRate;
          const pOppPull = (1 - wObs) * pPullPrior + wObs * obsPullRate;
          const pOppNone = Math.max(0.05, 1 - pOppPush - pOppPull);

          const aiRide = G.platforms.find(x => x.owner === aiPlayer.id && isHeroRiding(aiPlayer, x));
          const opRide = G.platforms.find(x => x.owner === oppPlayer.id && isHeroRiding(oppPlayer, x));

          const evalDuelOutcome = (bAI, bOpp) => {
            const rAI = bAI.ep * 2.5;
            const rOpp = bOpp.ep * 2.5;
            const dirAI = bAI.stance === 'push' ? rAI : (bAI.stance === 'pull' ? -rAI : 0);
            const dirOpp = bOpp.stance === 'push' ? -rOpp : (bOpp.stance === 'pull' ? rOpp : 0);
            const net = dirAI + dirOpp;
            let u = -bAI.ep * 1.15;
            if (pilotingCircle && (aiPlayer.energyPool - bAI.ep) < circleReserve) u -= 11;
            if (Math.abs(net) < 0.1) {
              return u - (oppOrbitDanger ? 4 : 0);
            }
            if (net > 0) {
              const payload = Math.max(0, net - oppDist);
              if (payload === 0) return u + (oppDist <= 2 ? 3 : 1);
              const opRemEP = oppPlayer.energyPool - bOpp.ep;
              const opCatchEP = Math.min(4, Math.max(0, opRemEP));
              const netDmg = Math.max(0, payload - opCatchEP * 2.1);
              if (opCatchEP > 0 && payload <= opCatchEP * 2.2 && oppPlayer.orbit.length < 8) {
                u -= oppRedCount >= (RED_WIN_TARGET - 1) ? 150 : (oppRedCount >= (RED_WIN_TARGET - 2) ? 32 : 13);
              } else {
                const shieldAbsorb = opRide ? Math.min(opRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (opRide && netDmg >= opRide.hp ? 1 : 0);
                u += heroDmg * (oppPlayer.hp <= 10 ? 6.0 : 3.5) + shieldAbsorb * 2.4;
                if (oppPlayer.hp - heroDmg <= 0) u += 120;
              }
            } else {
              const payload = Math.max(0, -net - aiDist);
              if (payload === 0) return u + (aiDist <= 2 && aiPlayer.orbit.length < 8 ? 5 : 1);
              const aiRemEP = aiPlayer.energyPool - bAI.ep;
              const aiCatchEP = Math.min(4, Math.max(0, aiRemEP));
              const catchPower = aiCatchEP * 2.5;
              if (aiCatchEP > 0 && payload <= catchPower && aiPlayer.orbit.length < 8) {
                u += (aiRedCount >= (RED_WIN_TARGET - 1) ? 120 : (aiRedCount >= (RED_WIN_TARGET - 2) ? 24 : 11)) - aiCatchEP * 1.1;
              } else {
                const netDmg = Math.max(0, payload - catchPower);
                const shieldAbsorb = aiRide ? Math.min(aiRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (aiRide && netDmg >= aiRide.hp ? 1 : 0);
                u -= heroDmg * (aiPlayer.hp <= 10 ? 6.5 : 3.8) + shieldAbsorb * 2.6;
                if (aiPlayer.hp - heroDmg <= 0) u -= 150;
              }
            }
            return u;
          };

          const oppWeight = (bOpp) => {
            if (bOpp.stance === 'none') return pOppNone;
            const cnt = oppMax || 1;
            const bias = bOpp.ep === oppMax ? 1.5 : (bOpp.ep >= 3 ? 1.1 : 0.6);
            return (bOpp.stance === 'push' ? pOppPush : pOppPull) * (bias / cnt);
          };

          let totalW = 0;
          const oppWeights = oppBids.map(b => { const w = oppWeight(b); totalW += w; return w; });

          const scored = aiBids.map(bAI => {
            let expU = 0;
            let worstU = Infinity;
            for (let j = 0; j < oppBids.length; j++) {
              const u = evalDuelOutcome(bAI, oppBids[j]);
              expU += u * (oppWeights[j] / (totalW || 1));
              if (u < worstU) worstU = u;
            }
            const _duelArch = (G.aiPersonalities && G.aiPersonalities[aiPlayer.id] && G.aiPersonalities[aiPlayer.id].archetype) || null;
            const _dBias = (typeof ArchetypeAI !== 'undefined' && ArchetypeAI.duelBidBias) ? ArchetypeAI.duelBidBias(bAI, _duelArch, aiPlayer, oppPlayer, oppOrbitDanger) : 0;
            const score = 0.62 * expU + 0.38 * worstU + _dBias;
            return { bid: bAI, score };
          });
          scored.sort((a, b) => b.score - a.score);
          const top = scored[0], second = scored[1];
          if (second && (top.score - second.score) < 1.8 && Math.random() < 0.28) {
            return second.bid;
          }
          return top.bid;
        }
        if (lvl === 'master') {
          const oppModel = (G.oppModel && G.oppModel[oppPlayer.id]) || { duelTotal: 0, duelPush: 0, duelPull: 0, dangerPush: 0, dangerTotal: 0 };
          const pilotingCircle = G.platforms.some(x => x.owner === aiPlayer.id && x.shape === 'circle' && isHeroRiding(aiPlayer, x));
          const circleReserve = pilotingCircle ? (aiPlayer.energyPool >= 3 ? 2 : 1) : 0;
          const effMaxEP = Math.max(0, Math.min(maxEP, aiPlayer.energyPool - circleReserve));
          const aiMax = effMaxEP;
          const oppMax = Math.min(4, oppPlayer.energyPool);

          const aiBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= aiMax; e++) {
            aiBids.push({ stance: 'push', ep: e });
            aiBids.push({ stance: 'pull', ep: e });
          }
          const oppBids = [{ stance: 'none', ep: 0 }];
          for (let e = 1; e <= oppMax; e++) {
            oppBids.push({ stance: 'push', ep: e });
            oppBids.push({ stance: 'pull', ep: e });
          }

          const pPushPrior = aiDist <= 2 ? 0.58 : 0.38;
          const pPullPrior = oppOrbitDanger ? 0.16 : 0.30;
          const totalObs = Math.max(0, oppModel.duelTotal);
          const wObs = Math.min(0.75, totalObs * 0.18);
          const obsPushRate = totalObs > 0 ? (aiDist <= 2 && oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : oppModel.duelPush / totalObs) : pPushPrior;
          const obsPullRate = totalObs > 0 ? oppModel.duelPull / totalObs : pPullPrior;
          const pOppPush = (1 - wObs) * pPushPrior + wObs * obsPushRate;
          const pOppPull = (1 - wObs) * pPullPrior + wObs * obsPullRate;
          const pOppNone = Math.max(0.05, 1 - pOppPush - pOppPull);

          const aiRide = G.platforms.find(x => x.owner === aiPlayer.id && isHeroRiding(aiPlayer, x));
          const opRide = G.platforms.find(x => x.owner === oppPlayer.id && isHeroRiding(oppPlayer, x));

          const evalMasterDuel = (bAI, bOpp) => {
            const rAI = bAI.ep * 2.5;
            const rOpp = bOpp.ep * 2.5;
            const dirAI = bAI.stance === 'push' ? rAI : (bAI.stance === 'pull' ? -rAI : 0);
            const dirOpp = bOpp.stance === 'push' ? -rOpp : (bOpp.stance === 'pull' ? rOpp : 0);
            const net = dirAI + dirOpp;
            let u = -bAI.ep * 1.1;
            if (Math.abs(net) < 0.1) return u - (oppOrbitDanger ? 3.5 : 0);
            if (net > 0) {
              const payload = Math.max(0, net - oppDist);
              if (payload === 0) return u + (oppDist <= 2 ? 2.5 : 1);
              const opRemEP = oppPlayer.energyPool - bOpp.ep;
              const opCatchEP = Math.min(4, Math.max(0, opRemEP));
              const netDmg = Math.max(0, payload - opCatchEP * 2.15);
              if (opCatchEP > 0 && payload <= opCatchEP * 2.25 && oppPlayer.orbit.length < 8) {
                u -= oppRedCount >= (RED_WIN_TARGET - 1) ? 140 : (oppRedCount >= (RED_WIN_TARGET - 2) ? 28 : 11);
              } else {
                const shieldAbsorb = opRide ? Math.min(opRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (opRide && netDmg >= opRide.hp ? 1 : 0);
                u += heroDmg * (oppPlayer.hp <= 10 ? 5.5 : 3.2) + shieldAbsorb * 2.2;
                if (oppPlayer.hp - heroDmg <= 0) u += 110;
              }
            } else {
              const payload = Math.max(0, -net - aiDist);
              if (payload === 0) return u + (aiDist <= 2 && aiPlayer.orbit.length < 8 ? 4.5 : 1);
              const aiRemEP = aiPlayer.energyPool - bAI.ep;
              const aiCatchEP = Math.min(4, Math.max(0, aiRemEP));
              const catchPower = aiCatchEP * 2.25;
              if (aiCatchEP > 0 && payload <= catchPower && aiPlayer.orbit.length < 8) {
                u += (aiRedCount >= (RED_WIN_TARGET - 1) ? 110 : (aiRedCount >= (RED_WIN_TARGET - 2) ? 22 : 10)) - aiCatchEP * 1.1;
              } else {
                const netDmg = Math.max(0, payload - catchPower);
                const shieldAbsorb = aiRide ? Math.min(aiRide.hp, netDmg) : 0;
                const heroDmg = Math.max(0, netDmg - shieldAbsorb) + (aiRide && netDmg >= aiRide.hp ? 1 : 0);
                u -= heroDmg * (aiPlayer.hp <= 10 ? 6.5 : 3.8) + shieldAbsorb * 2.6;
                if (aiPlayer.hp - heroDmg <= 0) u -= 150;
              }
            }
            return u;
          };

          const oppWeight = (bOpp) => {
            if (bOpp.stance === 'none') return pOppNone;
            const cnt = oppMax || 1;
            const bias = bOpp.ep === oppMax ? 1.6 : (bOpp.ep >= 3 ? 1.15 : 0.55);
            return (bOpp.stance === 'push' ? pOppPush : pOppPull) * (bias / cnt);
          };

          let totalW = 0;
          const oppWeights = oppBids.map(b => { const w = oppWeight(b); totalW += w; return w; });
          const scored = aiBids.map(bAI => {
            let expU = 0;
            let worstU = Infinity;
            for (let j = 0; j < oppBids.length; j++) {
              const u = evalMasterDuel(bAI, oppBids[j]);
              expU += u * (oppWeights[j] / (totalW || 1));
              if (u < worstU) worstU = u;
            }
            return { bid: bAI, score: 0.65 * expU + 0.35 * worstU };
          });
          scored.sort((a, b) => b.score - a.score);
          return scored[0].bid;
        }
        if (lvl === 'extreme') {
          const effMaxEP = Math.max(0, Math.min(maxEP, aiPlayer.energyPool));
          const lethalPush = oppDist <= 2 && oppPlayer.hp <= (maxEP * 2.5 - oppDist + 1) && (!oppCanCatch || oppPlayer.hp <= 2);
          if (lethalPush || (oppDist <= 2 && oppPlayer.energyPool <= 1 && !oppOrbitDanger)) {
            return { stance: 'push', ep: maxEP };
          }
          // Counter-Push when close & enemy threatens a heavy Push (instead of suicidal Pulls or 2-EP Push)
          if (aiDist <= 2 && oppPlayer.energyPool >= 3 && effMaxEP >= 2) {
            const cap = (aiPlayer.energyPool >= 7 || aiPlayer.hp <= 10 || oppOrbitDanger) ? 4 : 3;
            return { stance: 'push', ep: Math.min(effMaxEP, oppPlayer.energyPool, cap) };
          }
          // Only Pull to deny Red Telepastones when enemy is low on EP, or Extreme is at safe range with 4 EP left for Telepacatch
          const pullEP = Math.min(effMaxEP, (oppOrbitDanger || aiPlayer.energyPool >= 7) ? 4 : 3);
          const oppCanHeavyPush = oppPlayer.energyPool >= 3;
          const safePull = !oppCanHeavyPush
            ? ((aiPlayer.energyPool - pullEP) >= 1 && (aiPlayer.hp >= 10 || oppPlayer.energyPool <= 1))
            : (aiDist >= 3 && (aiPlayer.energyPool - pullEP) >= 4 && aiPlayer.hp >= 14);
          if (safePull && (oppOrbitDanger || (aiPlayer.energyPool >= 5 && aiDist <= 4))) {
            if (pullEP < 1) return { stance: 'none', ep: 0 };
            return { stance: 'pull', ep: pullEP };
          }
          // At safe distance against heavy-EP enemies, hold EP for Telepacatch instead of wasting 2 EP on a losing Push
          if (effMaxEP <= 1 || (oppPlayer.energyPool >= 3 && aiDist >= 3) || (oppCanCatch && oppDist >= 3)) {
            return { stance: 'none', ep: 0 };
          }
          return { stance: 'push', ep: Math.min(effMaxEP, 2) };
        }
        if (lvl === 'hard') {
          const lethalHard = oppDist <= 2 && oppPlayer.hp <= 6 && !oppCanCatch;
          if (lethalHard || (oppDist <= 3 && oppPlayer.energyPool <= 1 && !oppOrbitDanger)) {
            return { stance: 'push', ep: maxEP };
          }
          const pullEP = Math.min(maxEP, (oppOrbitDanger || aiPlayer.energyPool >= 7) ? 4 : 3);
          const safeToCatchAfterPull = (aiPlayer.energyPool - pullEP) >= (aiDist === 0 ? 4 : (aiDist === 1 ? 3 : 2));
          if ((oppOrbitDanger || (aiPlayer.energyPool >= 4 && aiPlayer.orbit.length < 8)) && safeToCatchAfterPull) {
            if (pullEP < 1) return { stance: 'none', ep: 0 };
            return { stance: 'pull', ep: pullEP };
          }
          if (maxEP <= 1 || (oppCanCatch && oppDist >= 3) || (aiDist >= 5 && Math.random() < 0.35)) {
            return { stance: 'none', ep: 0 };
          }
          return { stance: 'push', ep: Math.min(maxEP, 2) };
        }
        if (maxEP < 1) return { stance: 'none', ep: 0 };
        // Predictable Telepaduel behavior for Easy AI: always pull with a steady 1 EP bid
        if (lvl === 'easy') {
          return { stance: 'pull', ep: Math.min(maxEP, 1) };
        }
        // Diverse Telepaduel behavior for Medium opponents
        const rRoll = Math.random();
        let stance = 'pull';
        let ep = 1;
        if (oppDist <= 2 && oppPlayer.hp <= 7 && rRoll < 0.65) {
          stance = 'push';
          ep = Math.min(maxEP, aiPlayer.energyPool >= 4 ? (Math.random() < 0.55 ? 3 : 2) : 2);
        } else if (lvl === 'medium') {
          if (oppOrbitDanger && rRoll < 0.55) stance = 'pull';
          else if (oppDist <= 3 && rRoll < 0.45) stance = 'push';
          else if (rRoll < 0.78) stance = 'pull';
          else stance = 'none';
          ep = stance === 'none' ? 0 : Math.min(maxEP, aiPlayer.energyPool >= 5 ? (Math.random() < 0.4 ? 3 : 2) : (Math.random() < 0.45 ? 2 : 1));
        } else {
          stance = rRoll < 0.5 ? 'pull' : (rRoll < 0.85 ? 'push' : 'none');
          ep = stance === 'none' ? 0 : Math.min(maxEP, d(2));
        }
        return { stance, ep };
      };

      const renderBidModal = (player, titleColor, maxEP, accentCls, subtitle, confirmLabel, onConfirm) => {
        const opp = player.id === pA.id ? pB : pA;
        const canSpend = maxEP >= 1;
        let chosen = canSpend ? 'push' : 'none';
        const initEP = canSpend ? Math.min(2, maxEP) : 0;
        const updateTracer = () => {
          const rngEl = typeof document !== 'undefined' ? document.getElementById('duelBidRange') : null;
          const previewEP = chosen === 'none' ? 0 : Number((rngEl && rngEl.value) || initEP || 0);
          if (chosen === 'push' && opp && opp.hero) {
            CombatFX.setDuelTracer(nr, nc, opp.hero, 'duel', previewEP);
          } else if (chosen === 'pull' && player && player.hero) {
            CombatFX.setDuelTracer(nr, nc, player.hero, 'duel', previewEP);
          } else {
            CombatFX.clearDuelTracer();
          }
        };
        showModal(`
          <div class="aaa-duel-shell">
            <div id="duelBidDragHandle" class="aaa-duel-header cursor-grab active:cursor-grabbing touch-none select-none" title="Drag to move window">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-slate-500 text-xs leading-none tracking-tighter shrink-0" aria-hidden="true">&#8942;&#8942;</span>
                <div class="min-w-0">
                  <div class="aaa-duel-badge mb-0.5"><span class="aaa-duel-dot"></span>Secret Psychic Bid</div>
                  <h3 class="text-sm font-black ${titleColor} truncate tracking-wide">TELEPASTONE DUEL &mdash; ${player.name}</h3>
                </div>
              </div>
              <span class="text-[9px] uppercase tracking-widest font-bold text-slate-500 shrink-0">Drag</span>
            </div>
            ${G && G.isRookieMatch && player && player.id === 1 ? `
            <div class="px-2.5 py-2 rounded-xl bg-cyan-950/75 border border-cyan-400/45 text-[11px] text-cyan-100 leading-snug text-left space-y-1">
              <div class="font-extrabold text-cyan-300 uppercase tracking-wider text-[10px]">Coach — Duel Fundamentals</div>
              <div><strong class="text-rose-300">&#9650; Push:</strong> Hurl stone at Pip (Net Force &minus; Dist dmg). <strong class="text-emerald-300">&#9660; Pull:</strong> Draw stone to Orbit (+2 EP/rd). <strong class="text-slate-200">&#9670; Hold:</strong> 0 EP, save for Telepacatch.</div>
              <div class="text-cyan-200/90"><em>Hint:</em> Pip favors a 1 EP Pull &mdash; bid 2&ndash;3 EP Push to blast Pip, or 2 EP Pull to claim the stone!</div>
            </div>` : ''}
            <div class="aaa-stance-grid">
              <button data-st="push" class="duel-st-btn aaa-stance-btn ${chosen === 'push' ? 'active-push' : ''}" ${canSpend ? '' : 'disabled'}>
                <span class="st-main">&#9650; Push</span>
                <span class="st-sub">Hurl at foe</span>
              </button>
              <button data-st="pull" class="duel-st-btn aaa-stance-btn" ${canSpend ? '' : 'disabled'}>
                <span class="st-main">&#9660; Pull</span>
                <span class="st-sub">Draw to orbit</span>
              </button>
              <button data-st="none" class="duel-st-btn aaa-stance-btn ${chosen === 'none' ? 'active-none' : ''}">
                <span class="st-main">&#9670; Hold</span>
                <span class="st-sub">0 EP / Yield</span>
              </button>
            </div>
            <div class="aaa-duel-panel flex items-center justify-between gap-3">
              <div id="duelBidSliderWrap" class="${chosen === 'none' ? 'hidden' : 'flex'} items-center gap-2.5 flex-1 min-w-0">
                <input id="duelBidRange" type="range" min="1" max="${Math.max(1, maxEP)}" value="${Math.max(1, initEP)}" class="flex-1 ${accentCls}" />
                <span id="duelBidVal" class="mono text-xs font-extrabold ${titleColor} w-11 text-right">${initEP} EP</span>
              </div>
              <div class="aaa-duel-metric cost shrink-0 ml-auto min-w-[82px]">
                <div class="text-[8px] uppercase tracking-widest font-bold text-amber-300/80 leading-none">Bid Cost</div>
                <div id="duelTotalCost" class="mono text-lg font-black text-amber-300 leading-tight mt-0.5">${chosen === 'none' ? 0 : initEP} EP</div>
              </div>
            </div>
            <div id="duelBidCalcLine" class="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800/90 mono text-[10px] text-slate-300 flex justify-between items-center">
              <span>Force: ${initEP}d4 (${initEP}&ndash;${initEP * 4}, avg ${(initEP * 2.5).toFixed(1)})</span>
              <span class="text-amber-300 font-bold">Dist: ${spaceToNodeDist(opp.hero.row, opp.hero.col, nr, nc)} foe / ${spaceToNodeDist(player.hero.row, player.hero.col, nr, nc)} self</span>
            </div>
            <button id="duelBidConfirm" class="aaa-duel-cta text-sm sm:text-base">${confirmLabel}</button>
          </div>
        `, { nonBlocking: true, compactDuel: true, reactionLock: true });
        // Make the Telepaduel Bid window draggable via its header bar
        (() => {
          const handle = document.getElementById('duelBidDragHandle');
          const card = document.getElementById('modalCard');
          if (!handle || !card) return;
          let dragging = false, startX = 0, startY = 0, baseX = 0, baseY = 0, curX = 0, curY = 0;
          let minX = -200, maxX = 200, minY = 0, maxY = 400;
          handle.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            dragging = true;
            startX = e.clientX;
            startY = e.clientY;
            baseX = curX;
            baseY = curY;
            const rect = card.getBoundingClientRect();
            const originLeft = rect.left - curX;
            const originTop = rect.top - curY;
            minX = -Math.max(0, originLeft - 8);
            maxX = Math.max(0, window.innerWidth - (originLeft + rect.width) - 8);
            minY = -Math.max(0, originTop - 4);
            maxY = Math.max(0, window.innerHeight - (originTop + rect.height) - 8);
            try { handle.setPointerCapture(e.pointerId); } catch (_) {}
          });
          handle.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            curX = Math.max(minX, Math.min(maxX, baseX + (e.clientX - startX)));
            curY = Math.max(minY, Math.min(maxY, baseY + (e.clientY - startY)));
            card.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
          });
          const endDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
          };
          handle.addEventListener('pointerup', endDrag);
          handle.addEventListener('pointercancel', endDrag);
        })();
        const sliderWrap = document.getElementById('duelBidSliderWrap');
        const br = document.getElementById('duelBidRange');
        const bVal = document.getElementById('duelBidVal');
        const totalEl = document.getElementById('duelTotalCost');
        const refreshTotal = () => {
          const spend = chosen === 'none' ? 0 : Number(br.value);
          if (totalEl) totalEl.textContent = `${spend} EP`;
          const dbc = document.getElementById('duelBidCalcLine');
          if (dbc) {
            const dOpp = spaceToNodeDist(opp.hero.row, opp.hero.col, nr, nc);
            const dSelf = spaceToNodeDist(player.hero.row, player.hero.col, nr, nc);
            const avg = (spend * 2.5).toFixed(1);
            const estPay = chosen === 'push' ? Math.max(0, spend * 2.5 - dOpp).toFixed(1) : (chosen === 'pull' ? Math.max(0, spend * 2.5 - dSelf).toFixed(1) : '0.0');
            dbc.innerHTML = `<span>${chosen === 'none' ? 'No bid (0 EP)' : `${spend}d4 avg ${avg} (${spend}–${spend * 4})`}</span><span class="text-amber-300">Unopposed: ${estPay}</span>`;
          }
          updateTracer();
        };
        updateTracer();
        document.querySelectorAll('.duel-st-btn').forEach(btn => {
          btn.onclick = () => {
            if (btn.disabled) return;
            chosen = btn.dataset.st;
            document.querySelectorAll('.duel-st-btn').forEach(b => b.className = 'duel-st-btn aaa-stance-btn');
            btn.className = chosen === 'push'
              ? 'duel-st-btn aaa-stance-btn active-push'
              : (chosen === 'pull'
                ? 'duel-st-btn aaa-stance-btn active-pull'
                : 'duel-st-btn aaa-stance-btn active-none');
            const isNone = chosen === 'none';
            sliderWrap.classList.toggle('hidden', isNone);
            sliderWrap.classList.toggle('flex', !isNone);
            if (typeof SFX !== 'undefined' && typeof SFX.playDuelBidTick === 'function') {
              SFX.playDuelBidTick(isNone ? 0 : Number(br.value), chosen);
            }
            refreshTotal();
          };
        });
        br.oninput = () => {
          bVal.textContent = `${br.value} EP`;
          if (typeof SFX !== 'undefined' && typeof SFX.playDuelBidTick === 'function') {
            SFX.playDuelBidTick(Number(br.value), chosen);
          }
          refreshTotal();
        };
        document.getElementById('duelBidConfirm').onclick = () => {
          const ep = chosen === 'none' ? 0 : Number(br.value);
          if (typeof SFX !== 'undefined' && SFX.play) SFX.play('duel_lock');
          CombatFX.clearDuelTracer();
          closeModal();
          onConfirm(chosen, ep);
        };
      };

      const promptHumanPB = (chosenA, epA) => {
        renderBidModal(
          pB,
          'text-purple-300',
          maxB,
          'accent-purple-400',
          `${pA.name} has locked in a secret bid. Choose Push/Pull (1–${Math.max(1, maxB)} EP) or Do Nothing (0 EP):`,
          'Resolve Duel!',
          (chosenB, epB) => resolveDuelBids(chosenA, epA, chosenB, epB)
        );
      };

      if (pA.isAI) {
        const aiBid = getAIDuelBid(pA, pB, maxA);
        if (pB.isAI) {
          const bBid = getAIDuelBid(pB, pA, maxB);
          resolveDuelBids(aiBid.stance, aiBid.ep, bBid.stance, bBid.ep);
        } else {
          promptHumanPB(aiBid.stance, aiBid.ep);
        }
        return;
      }

      renderBidModal(
        pA,
        'text-amber-300',
        maxA,
        'accent-amber-400',
        `Choose Push/Pull (1–${Math.max(1, maxA)} EP) or Do Nothing (0 EP):`,
        'Lock Bid',
        (chosenA, epA) => {
          if (pB.isAI) {
            const aiBid = getAIDuelBid(pB, pA, maxB);
            resolveDuelBids(chosenA, epA, aiBid.stance, aiBid.ep);
          } else {
            showPassDevicePrivacyModal(
              pB.id,
              `${pA.name} locked in a secret Telepastone Duel bid. Pass the device to ${pB.name} to enter their counter-bid.`,
              () => promptHumanPB(chosenA, epA)
            );
          }
        }
      );
    }


;

    const SaveManager = (() => {
      const STORAGE_KEY = 'telepaduells_profile_v2';
      const LEGACY_KEYS = [
        'telepaduells_save_files_v1',
        'telepaduells_active_slot_v1',
        'telepaduells_final_boss_unlocked'
      ];
      const RESETTABLE_MODE_KEYS = [
        'telepaduells_gauntlet_v1',
        'telepaduells_ranked_ladder_v1'
      ];
      const PROFILE_ID = 'profile';
      const SLOT_IDS = [PROFILE_ID];
      const DEFAULT_NAMES = { profile: 'Player' };
      const SLOT_NAMES = { profile: 'Player' };
      let memProfile = null;

      // Scrub legacy 3-slot profiles and pre-v2 save data on startup.
      const scrubLegacyData = (clearAllExisting = false) => {
        try {
          if (typeof localStorage === 'undefined') return;
          for (const k of LEGACY_KEYS) {
            localStorage.removeItem(k);
          }
          if (clearAllExisting) {
            for (const k of RESETTABLE_MODE_KEYS) {
              localStorage.removeItem(k);
            }
          }
        } catch (e) {}
      };

      const BASE_BLUEPRINT_IDS = [
        'vanguard', 'twin_needle', 'kinetic_striker', 'aegis_battery', 'phalanx', 'longshot',
        'shock_vanguard', 'apex', 'siege_sentinel',
        'dreadnought', 'tectonic_sovereign', 'leviathan'
      ];

      const STARTER_COLLECTION = {
        vanguard: 3, twin_needle: 3, kinetic_striker: 3, aegis_battery: 3, phalanx: 3, longshot: 3,
        shock_vanguard: 2, apex: 2, siege_sentinel: 2,
        dreadnought: 1, tectonic_sovereign: 1, leviathan: 1
      };

      const createStarterDeckEntries = () =>
        Object.entries(STARTER_COLLECTION).map(([blueprintId, qty]) => ({ blueprintId, qty }));

      const getCopyCraftCost = (bp) => {
        if (!bp) return 2;
        const stars = Math.max(1, Number(bp.stars ?? bp.star ?? 1));
        const mult = bp.shape === 'rect' ? 1.5 : (bp.shape === 'square' ? 1.25 : 1);
        return Math.max(2, Math.ceil(stars * mult));
      };

      const getCopySalvageRefund = (bp) => {
        if (bp && String(bp.id || '').startsWith('custom_')) return 2; // Cap custom forged salvage below Blank Card cost
        const cost = getCopyCraftCost(bp);
        return Math.max(1, Math.floor(cost * 0.5));
      };

      const createDefaultProgression = () => ({
        campaign: {
          difficulty: 'normal',
          unlockedTierIdx: 0,
          selectedTierIdx: 0,
          completedTiers: [],
          defeatedRivals: {},
          gatekeeperWins: {},
          hard: { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} },
          extreme: { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} }
        },
        tournaments: {
          unlockedTiers: ['tier1'],
          selectedTierId: 'tier1',
          trophies: { tier1: 0, tier2: 0, tier3: 0 },
          activeBracket: null
        },
        vsComputer: {
          unlockedIdx: 0,
          defeated: []
        },
        tutorialsCompleted: [],
        economy: {
          bankedStars: 0,
          totalStarsEarned: 0,
          dailyCaps: { date: '', pvpStars: 0, practiceRepeatStars: 0 }
        },
        unlocks: {
          shapes: ['circle'],
          statBlocks: ['c_scout', 'c_balanced', 'c_vanguard'],
          abilities: ['Static Discharge'],
          blankCards: { standard: 1, apex: 0 },
          ownedBlueprints: [...BASE_BLUEPRINT_IDS],
          milestones: {}
        },
        collection: { ...STARTER_COLLECTION },
        customBlueprints: [],
        decks: [
          { id: 'starter_99', name: 'Original Starter 99★', readOnly: true, totalStars: 99, entries: createStarterDeckEntries() }
        ],
        activeDeckId: 'starter_99',
        pendingRewards: []
      });

      const normalizeProgression = (prog) => {
        const def = createDefaultProgression();
        if (!prog || typeof prog !== 'object') return def;
        const incEco = prog.economy || {};
        const incUnl = prog.unlocks || {};
        const incBlank = incUnl.blankCards || {};
        const uniq = (arr, fallback) => Array.from(new Set(Array.isArray(arr) ? arr : fallback));
        const normDecks = Array.isArray(prog.decks) && prog.decks.length
          ? prog.decks.filter(d => d && d.id && Array.isArray(d.entries))
          : def.decks;
        if (!normDecks.some(d => d.id === 'starter_99')) normDecks.unshift(def.decks[0]);
        const normCustom = Array.isArray(prog.customBlueprints) ? prog.customBlueprints.filter(Boolean) : [];
        // Non-destructive collection migration: seed starter quantities, ensure custom blueprints >= 1,
        // and grandfather any existing saved deck so no saved deck ever breaks.
        const normCollection = { ...STARTER_COLLECTION };
        if (prog.collection && typeof prog.collection === 'object') {
          for (const [bpId, count] of Object.entries(prog.collection)) {
            if (bpId && Number.isFinite(Number(count))) {
              normCollection[bpId] = Math.max(0, Math.floor(Number(count)));
            }
          }
        }
        for (const [bpId, minQty] of Object.entries(STARTER_COLLECTION)) {
          if (!Number.isFinite(normCollection[bpId]) || normCollection[bpId] < minQty) {
            normCollection[bpId] = Math.max(normCollection[bpId] || 0, minQty);
          }
        }
        const hadCollectionField = !!(prog.collection && typeof prog.collection === 'object');
        for (const cbp of normCustom) {
          if (!cbp || !cbp.id) continue;
          if (!hadCollectionField) {
            if (!Number.isFinite(normCollection[cbp.id]) || normCollection[cbp.id] < 1) {
              normCollection[cbp.id] = 1;
            }
          } else if (!(cbp.id in prog.collection) || !Number.isFinite(Number(prog.collection[cbp.id]))) {
            normCollection[cbp.id] = 1;
          } else {
            normCollection[cbp.id] = Math.max(0, Math.floor(Number(prog.collection[cbp.id])));
          }
        }
        if (!hadCollectionField) {
          for (const d of normDecks) {
            for (const e of (d.entries || [])) {
              const id = e && e.blueprintId;
              const q = Math.max(0, Math.floor(Number(e && e.qty || 0)));
              if (id && q > (normCollection[id] || 0)) {
                normCollection[id] = q;
              }
            }
          }
        }
        // Retroactive Campaign Tier Blueprint Unlocks (Batch 1 Normal, Batch 2 Hard, Batch 3 Extreme)
        const _retroUnlocks = [...BASE_BLUEPRINT_IDS, ...(Array.isArray(incUnl.ownedBlueprints) ? incUnl.ownedBlueprints : [])];
        const _campCompleted = Array.isArray(prog.campaign && prog.campaign.completedTiers) ? prog.campaign.completedTiers : [];
        const _normalTierBpMap = {
          easy: 'conduit_wisp', medium: 'prism_weaver', hard: 'chrono_skiff', extreme: 'arc_harrier',
          master: 'bastion_pylon', masochist: 'volt_skirmisher', grandmaster: 'rift_artillery', final_boss: 'astral_citadel'
        };
        const _hardTierBpMap = {
          hard_r1: ['pulse_relay', 'siphon_mote'], hard_r2: ['relay_beacon', 'null_beacon'],
          hard_r3: ['pulse_medic', 'bastion_breaker'], hard_r4: ['rampart_carrier', 'monolith_carrier'],
          easy: 'pulse_relay', medium: 'siphon_mote', hard: 'relay_beacon', extreme: 'null_beacon',
          master: 'pulse_medic', masochist: 'bastion_breaker', grandmaster: 'rampart_carrier', final_boss: 'monolith_carrier'
        };
        const _bpShapeMap = typeof BLUEPRINTS !== 'undefined' ? new Map(BLUEPRINTS.map(x => [x.id, x.shape])) : new Map();
        const _grantRetro = (completedList, tierMap) => {
          for (const tid of (Array.isArray(completedList) ? completedList : [])) {
            const entry = tierMap[tid];
            const list = Array.isArray(entry) ? entry : (entry ? [entry] : []);
            for (const bpid of list) {
              if (!_retroUnlocks.includes(bpid)) _retroUnlocks.push(bpid);
              const minCopies = _bpShapeMap.get(bpid) === 'rect' ? 1 : 2;
              if ((normCollection[bpid] || 0) < minCopies) normCollection[bpid] = minCopies;
            }
          }
        };
        const _extremeTierBpMap = {
          ext_r1: ['prism_intercept', 'grav_puller'], ext_r2: ['mag_warden', 'overclock_forge'],
          ext_r3: ['orbit_shredder', 'vortex_cruiser'], ext_r4: ['singularity_ark', 'omega_behemoth'],
          easy: 'prism_intercept', medium: 'grav_puller', hard: 'mag_warden', extreme: 'overclock_forge',
          master: 'orbit_shredder', masochist: 'vortex_cruiser', grandmaster: 'singularity_ark', final_boss: 'omega_behemoth'
        };
        _grantRetro(_campCompleted, _normalTierBpMap);
        _grantRetro(prog.campaign && prog.campaign.hard && prog.campaign.hard.completedTiers, _hardTierBpMap);
        _grantRetro(prog.campaign && prog.campaign.extreme && prog.campaign.extreme.completedTiers, _extremeTierBpMap);
        return {
          campaign: { ...def.campaign, ...(prog.campaign || {}) },
          tournaments: {
            ...def.tournaments,
            ...(prog.tournaments || {}),
            unlockedTiers: Array.isArray(prog.tournaments?.unlockedTiers) && prog.tournaments.unlockedTiers.length
              ? prog.tournaments.unlockedTiers
              : ['tier1'],
            trophies: { ...def.tournaments.trophies, ...(prog.tournaments?.trophies || {}) }
          },
          vsComputer: {
            unlockedIdx: Number.isInteger(prog.vsComputer?.unlockedIdx) ? Math.max(0, Math.min(7, prog.vsComputer.unlockedIdx)) : 0,
            defeated: Array.isArray(prog.vsComputer?.defeated) ? prog.vsComputer.defeated : []
          },
          tutorialsCompleted: Array.isArray(prog.tutorialsCompleted)
            ? Array.from(new Set(prog.tutorialsCompleted.map(n => Math.floor(Number(n))).filter(n => n >= 1 && n <= 4))).sort((a, b) => a - b)
            : [],
          economy: {
            bankedStars: Number.isFinite(incEco.bankedStars) ? Math.max(0, Math.floor(incEco.bankedStars)) : 0,
            totalStarsEarned: Number.isFinite(incEco.totalStarsEarned) ? Math.max(0, Math.floor(incEco.totalStarsEarned)) : 0,
            dailyCaps: {
              date: String(incEco.dailyCaps?.date || ''),
              pvpStars: Number.isFinite(incEco.dailyCaps?.pvpStars) ? Math.max(0, Math.floor(incEco.dailyCaps.pvpStars)) : 0,
              practiceRepeatStars: Number.isFinite(incEco.dailyCaps?.practiceRepeatStars) ? Math.max(0, Math.floor(incEco.dailyCaps.practiceRepeatStars)) : 0
            }
          },
          unlocks: {
            shapes: uniq(incUnl.shapes, def.unlocks.shapes),
            statBlocks: uniq(incUnl.statBlocks, def.unlocks.statBlocks),
            abilities: uniq(incUnl.abilities, def.unlocks.abilities),
            blankCards: {
              standard: Number.isFinite(incBlank.standard) ? Math.max(0, Math.floor(incBlank.standard)) : 1,
              apex: Number.isFinite(incBlank.apex) ? Math.max(0, Math.floor(incBlank.apex)) : 0
            },
            ownedBlueprints: uniq(_retroUnlocks, def.unlocks.ownedBlueprints),
            milestones: (incUnl.milestones && typeof incUnl.milestones === 'object') ? { ...incUnl.milestones } : {}
          },
          collection: normCollection,
          customBlueprints: normCustom,
          decks: normDecks,
          activeDeckId: (typeof prog.activeDeckId === 'string' && normDecks.some(d => d.id === prog.activeDeckId)) ? prog.activeDeckId : 'starter_99',
          _prevActiveDeckId: (typeof prog._prevActiveDeckId === 'string' && normDecks.some(d => d.id === prog._prevActiveDeckId)) ? prog._prevActiveDeckId : null,
          pendingRewards: Array.isArray(prog.pendingRewards)
            ? prog.pendingRewards.filter(r => r && typeof r === 'object' && typeof r.id === 'string' && r.payload && typeof r.payload === 'object').slice(-40)
            : []
        };
      };

      const isMatchFinishedState = (gs) => {
        if (!gs || typeof gs !== 'object') return true;
        if (gs.winner) return true;
        const p1 = gs.players && gs.players[1];
        const p2 = gs.players && gs.players[2];
        if (!p1 || !p2) return true;
        if (p1.hp <= 0 || p2.hp <= 0) return true;
        const p1Red = Array.isArray(p1.orbit) ? p1.orbit.filter(s => s === 'red').length : 0;
        const p2Red = Array.isArray(p2.orbit) ? p2.orbit.filter(s => s === 'red').length : 0;
        if (p1Red >= RED_WIN_TARGET || p2Red >= RED_WIN_TARGET) return true;
        return false;
      };

      const isValidSavedMatch = (gs) => {
        if (!gs || typeof gs !== 'object') return false;
        if (!gs.players || typeof gs.players !== 'object') return false;
        const p1 = gs.players[1];
        const p2 = gs.players[2];
        if (!p1 || typeof p1 !== 'object' || !p2 || typeof p2 !== 'object') return false;
        if (!Number.isFinite(p1.hp) || !Number.isFinite(p2.hp)) return false;
        if (!Array.isArray(p1.deck) || !Array.isArray(p1.hand) || !Array.isArray(p1.discard) || !Array.isArray(p1.dock)) return false;
        if (!Array.isArray(p2.deck) || !Array.isArray(p2.hand) || !Array.isArray(p2.discard) || !Array.isArray(p2.dock)) return false;
        if (!p1.hero || !p2.hero) return false;
        if (!Array.isArray(gs.platforms)) return false;
        if (isMatchFinishedState(gs)) return false;
        return true;
      };

      const getModeKey = (state) => {
        if (!state) return 'vscomp';
        if (state.ladder) return state.ladder.kind === 'tournament' ? 'tournament' : 'campaign';
        if (state.rankedLadder) return 'ranked_ladder';
        if (state.rankedSpectate) return 'ranked_spectate';
        if (state.gauntlet) return 'gauntlet';
        return state.vsAI ? 'vscomp' : 'pvp';
      };

      const normalizeSavedByMode = (srcByMode) => {
        const out = {};
        if (srcByMode && typeof srcByMode === 'object') {
          for (const [k, v] of Object.entries(srcByMode)) {
            if (v && typeof v === 'object' && isValidSavedMatch(v.gameState) && !v.gameState.winner) {
              out[k] = v;
            }
          }
        }
        return out;
      };

      const pickLatestEntry = (savedByMode) => {
        const entries = Object.values(savedByMode || {})
          .filter(e => e && isValidSavedMatch(e.gameState) && !e.gameState.winner)
          .sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
        return entries[0] || null;
      };

      const makeEmptyProfile = () => ({
        version: 2,
        id: PROFILE_ID,
        name: '',
        created: false,
        createdAt: null,
        updatedAt: null,
        savedMatch: null,
        savedByMode: {},
        progression: createDefaultProgression()
      });

      const syncSlotNamesCache = (profile) => {
        const clean = (profile && profile.created && String(profile.name || '').trim())
          ? String(profile.name).trim()
          : DEFAULT_NAMES.profile;
        SLOT_NAMES[PROFILE_ID] = clean;
      };

      const readProfile = () => {
        try {
          if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
              // First run on v2: scrub all legacy profile slots and old save data.
              scrubLegacyData(true);
            } else {
              scrubLegacyData(false);
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === 'object' && parsed.version === 2) {
                const cleanName = String(parsed.name || '').trim().slice(0, 24);
                const created = !!(parsed.created && cleanName.length > 0);
                const savedByMode = normalizeSavedByMode(parsed.savedByMode);
                const profile = {
                  version: 2,
                  id: PROFILE_ID,
                  name: created ? cleanName : '',
                  created,
                  createdAt: created ? (parsed.createdAt || parsed.updatedAt || null) : null,
                  updatedAt: parsed.updatedAt || null,
                  savedByMode,
                  savedMatch: pickLatestEntry(savedByMode),
                  progression: normalizeProgression(parsed.progression)
                };
                syncSlotNamesCache(profile);
                memProfile = profile;
                return profile;
              }
            }
          }
        } catch (e) {}
        if (!memProfile) memProfile = makeEmptyProfile();
        syncSlotNamesCache(memProfile);
        return memProfile;
      };

      const writeProfile = (profile) => {
        profile.savedMatch = pickLatestEntry(profile.savedByMode);
        syncSlotNamesCache(profile);
        memProfile = profile;
        try {
          if (typeof localStorage !== 'undefined') {
            window.tdSafeStorageSet(STORAGE_KEY, JSON.stringify(profile));
          }
        } catch (e) {}
      };

      const setActiveSlot = () => {};
      const getActiveSlot = () => PROFILE_ID;

      const hasCreatedProfile = () => {
        const p = readProfile();
        return !!(p && p.created && String(p.name || '').trim().length > 0);
      };

      const getProfileName = () => {
        const p = readProfile();
        return (p && p.created && String(p.name || '').trim().length > 0)
          ? String(p.name).trim()
          : null;
      };

      // One-time profile creation: ignores attempts to re-create once named.
      const createProfile = (slotOrName, maybeName) => {
        const rawName = (maybeName !== undefined) ? maybeName : slotOrName;
        const cleanName = String(rawName || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 24);
        const existing = readProfile();
        if (existing.created && existing.name) {
          return { ok: true, slotId: PROFILE_ID, profile: existing, alreadyCreated: true };
        }
        if (!cleanName) {
          return { ok: false, error: 'Please enter a player name.' };
        }
        const now = new Date().toISOString();
        const profile = {
          version: 2,
          id: PROFILE_ID,
          name: cleanName,
          created: true,
          createdAt: now,
          updatedAt: now,
          savedMatch: null,
          savedByMode: {},
          progression: createDefaultProgression()
        };
        writeProfile(profile);
        return { ok: true, slotId: PROFILE_ID, profile };
      };

      const renameProfile = (_slotId, newName) => {
        const clean = String(newName || '').trim().slice(0, 24);
        if (!clean) return false;
        const profile = readProfile();
        if (profile.created) return false; // One-time naming enforced
        profile.name = clean;
        profile.created = true;
        profile.createdAt = new Date().toISOString();
        profile.updatedAt = profile.createdAt;
        writeProfile(profile);
        return true;
      };

      const normalizeMatchStats = (rawStats, players, round) => {
        const s = (rawStats && typeof rawStats === 'object') ? rawStats : {};
        const normPair = (pair) => ({
          1: (pair && Number.isFinite(Number(pair[1]))) ? Number(pair[1]) : 0,
          2: (pair && Number.isFinite(Number(pair[2]))) ? Number(pair[2]) : 0
        });
        const rNum = (Number.isFinite(round) && round >= 1) ? round : 1;
        const p1 = players && players[1] ? players[1] : null;
        const p2 = players && players[2] ? players[2] : null;
        const p1Hp = (p1 && Number.isFinite(p1.hp)) ? p1.hp : 20;
        const p2Hp = (p2 && Number.isFinite(p2.hp)) ? p2.hp : 20;
        const countRed = (pl) => (pl && Array.isArray(pl.orbit)) ? pl.orbit.filter(x => x === 'red').length : 0;
        const bpDmg = {};
        if (s.bpDmg && typeof s.bpDmg === 'object' && !Array.isArray(s.bpDmg)) {
          for (const k of Object.keys(s.bpDmg)) {
            if (Number.isFinite(Number(s.bpDmg[k]))) bpDmg[k] = Number(s.bpDmg[k]);
          }
        }
        return {
          dmgToHero: normPair(s.dmgToHero),
          dmgToPlat: normPair(s.dmgToPlat),
          duelsWon: normPair(s.duelsWon),
          duelsLost: normPair(s.duelsLost),
          redCaptured: normPair(s.redCaptured),
          epSpent: normPair(s.epSpent),
          bpDmg,
          hpHistory: Array.isArray(s.hpHistory) ? s.hpHistory.slice() : [{ round: rNum, p1: p1Hp, p2: p2Hp }],
          orbitHistory: Array.isArray(s.orbitHistory) ? s.orbitHistory.slice() : [{ round: rNum, p1: countRed(p1), p2: countRed(p2) }]
        };
      };

      const snapshotState = (state) => {
        if (!state || !isValidSavedMatch(state)) return null;
        try {
          return JSON.parse(JSON.stringify({
            vsAI: !!state.vsAI,
            aiVsAI: !!state.aiVsAI,
            aiLevel: state.aiLevel || 'easy',
            aiLevels: state.aiLevels || { 1: state.aiLevel || 'easy', 2: state.aiLevel || 'easy' },
            aiPersonalities: state.aiPersonalities || null,
            aiFSM: state.aiFSM || {},
            aiSpeedMs: state.aiSpeedMs || 850,
            spectatorPaused: !!state.spectatorPaused,
            round: Number.isFinite(state.round) && state.round >= 1 ? state.round : 1,
            initiative: state.initiative === 2 ? 2 : 1,
            activePlayer: state.activePlayer === 2 ? 2 : 1,
            players: state.players,
            nodes: state.nodes || {},
            platforms: Array.isArray(state.platforms) ? state.platforms : [],
            nextPlatId: Number.isFinite(state.nextPlatId) ? state.nextPlatId : 1,
            pendingHangarLaunch: state.pendingHangarLaunch || null,
            reactionsLocked: !!state.reactionsLocked,
            oppModel: state.oppModel || { 1: createOppModel(), 2: createOppModel() },
            winner: state.winner || null,
            log: Array.isArray(state.log) ? state.log.slice(0, 120) : [],
            aiMoveHistory: Array.isArray(state.aiMoveHistory) ? state.aiMoveHistory.slice(0, 12) : [],
            lastActionHighlight: state.lastActionHighlight || null,
            lastActionNote: state.lastActionNote || '',
            isTutorial: !!state.isTutorial,
            tutorialStep: state.tutorialStep || 0,
            tutorialFlags: state.tutorialFlags || null,
            tutorialCompletedSteps: state.tutorialCompletedSteps || null,
            tutorialStepComplete: !!state.tutorialStepComplete,
            tutorialAdvancing: !!state.tutorialAdvancing,
            isGuidedMatch: !!state.isGuidedMatch,
            guidedBeat: state.guidedBeat || 0,
            guidedMinimized: !!state.guidedMinimized,
            guidedShowWhy: !!state.guidedShowWhy,
            ladder: state.ladder || null,
            rankedLadder: state.rankedLadder || null,
            rankedSpectate: state.rankedSpectate || null,
            gauntlet: state.gauntlet || null,
            stats: normalizeMatchStats(state.stats, state.players, state.round)
          }));
        } catch (e) {
          return null;
        }
      };

      const buildSummary = (state) => {
        const p1 = state.players && state.players[1] ? state.players[1] : { name: 'Player 1', hp: 20 };
        const p2 = state.players && state.players[2] ? state.players[2] : { name: 'Opponent', hp: 20 };
        const modeLabel = state.isTutorial ? 'Tutorial' : (state.aiVsAI ? `AI vs AI (${p1.name} vs ${p2.name})` : (!state.vsAI ? '2P Local' : p2.name));
        return {
          modeLabel,
          round: state.round || 1,
          p1Name: p1.name,
          p2Name: p2.name,
          p1Hp: p1.hp,
          p2Hp: p2.hp,
          winner: state.winner || null,
          aiLevel: state.aiLevel || 'easy'
        };
      };

      const saveToSlot = (_slotId = PROFILE_ID, _unusedSub = null, _unusedLabel = null, state = G) => {
        if (!state || isMatchFinishedState(state) || state.isTutorial || state.aiVsAI || state.rankedSpectate) {
          return { ok: false, error: 'Match cannot be saved in its current state.' };
        }
        const snap = snapshotState(state);
        if (!snap) return { ok: false, error: 'Failed to snapshot game state.' };
        const profile = readProfile();
        const now = new Date().toISOString();
        const entry = {
          savedAt: now,
          summary: buildSummary(snap),
          gameState: snap
        };
        if (!profile.savedByMode || typeof profile.savedByMode !== 'object') {
          profile.savedByMode = {};
        }
        const modeKey = getModeKey(snap);
        profile.savedByMode[modeKey] = entry;
        profile.savedMatch = entry;
        profile.updatedAt = now;
        writeProfile(profile);
        return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], modeKey, entry };
      };

      const flushProfile = () => {
        try {
          const profile = readProfile();
          profile.updatedAt = new Date().toISOString();
          writeProfile(profile);
          return { ok: true, slotId: PROFILE_ID, slotName: profile.name || SLOT_NAMES[PROFILE_ID] };
        } catch (e) {
          return { ok: false, error: 'Failed to save profile.' };
        }
      };

      const restoreState = (snap) => {
        if (!isValidSavedMatch(snap)) return null;
        clearAITimer();
        if (typeof clearMatchFX === 'function') clearMatchFX();
        const restored = JSON.parse(JSON.stringify(snap));
        restored.actionMode = null;
        restored.selectedPlatformId = null;
        restored.selectedBoardItem = null;
        restored.passDevicePending = false;
        UIState.menuPaused = false;
        UIState.introPaused = false;
        restored.pendingReaction = null;
        restored.activeDuelNode = null;
        UIState.fxPaused = false;
        restored.radialSubmenu = null;
        restored.radialEnemyTelepaSrc = null;
        restored.radialEnemyThrowForce = null;
        restored.recentAnim = null;
        if (!restored.aiFSM || typeof restored.aiFSM !== 'object') restored.aiFSM = {};
        if (!restored.nodes || typeof restored.nodes !== 'object') restored.nodes = {};
        if (!Array.isArray(restored.platforms)) restored.platforms = [];
        if (!Array.isArray(restored.log)) restored.log = [];
        if (!Array.isArray(restored.aiMoveHistory)) restored.aiMoveHistory = [];
        restored.stats = normalizeMatchStats(restored.stats, restored.players, restored.round);
        const profName = getProfileName();
        if (profName && restored.players && restored.players[1] && !restored.aiVsAI && !restored.isTutorial) {
          restored.players[1].name = profName;
        }
        G = restored;
        if (!EngineBridge.headless) {
          if (typeof closeModal === 'function') closeModal();
          if (typeof closeResourceSmartMenu === 'function') closeResourceSmartMenu();
          if (typeof CombatFX !== 'undefined' && CombatFX && typeof CombatFX.clearDuelTracer === 'function') CombatFX.clearDuelTracer();
          BGM.setMode('battle');
          document.getElementById('startMenuOverlay')?.classList.add('hidden');
          document.getElementById('quitOverlay')?.classList.add('hidden');
          const tb = document.getElementById('tutorialBanner');
          if (tb) tb.classList.toggle('hidden', !G.isTutorial);
          const badge = document.getElementById('activeModeBadge');
          if (badge) {
            badge.textContent = G.aiVsAI
              ? `AI vs AI: ${G.players[1].name} vs ${G.players[2].name}`
              : `Mode: ${!G.vsAI ? '2P Local' : G.players[2].name}`;
          }
          syncLadderBanner();
          if (typeof syncGauntletStageBadge === 'function') syncGauntletStageBadge();
          if (G.rankedLadder && window.RankedLadder && typeof window.RankedLadder.syncMatchBanner === 'function') {
            window.RankedLadder.syncMatchBanner();
          } else if (!G.ladder) {
            const _lb = document.getElementById('ladderMatchBanner');
            if (_lb) _lb.classList.add('hidden');
          }
          render();
          if (!G.winner && typeof maybeTriggerAI === 'function') {
            maybeTriggerAI();
          }
        }
        return G;
      };

      const loadFromSlot = (_slotId = PROFILE_ID, modeKey = null) => {
        const profile = readProfile();
        const entry = modeKey
          ? (profile.savedByMode && profile.savedByMode[modeKey])
          : profile.savedMatch;
        if (!entry || !entry.gameState) {
          return { ok: false, error: 'No saved match found.' };
        }
        if (!isValidSavedMatch(entry.gameState)) {
          if (modeKey && profile.savedByMode) {
            delete profile.savedByMode[modeKey];
            writeProfile(profile);
          }
          return { ok: false, error: 'Saved match data was corrupted and cleared.' };
        }
        const gs = entry.gameState;
        if (gs.winner && gs.ladder && gs.ladder.kind === 'tournament') {
          if (typeof showStartMenu === 'function') showStartMenu('tournament');
          return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry, redirectedTo: 'tournament' };
        }
        if (gs.winner && gs.ladder && gs.ladder.kind === 'campaign') {
          if (typeof showStartMenu === 'function') showStartMenu('campaign');
          return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry, redirectedTo: 'campaign' };
        }
        if (gs.winner && gs.rankedLadder) {
          if (window.RankedLadder && typeof window.RankedLadder.openHub === 'function') window.RankedLadder.openHub('play');
          return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry, redirectedTo: 'ranked_ladder' };
        }
        if (gs.winner && gs.rankedSpectate) {
          if (window.RankedLadder && typeof window.RankedLadder.openHub === 'function') window.RankedLadder.openHub('live');
          return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry, redirectedTo: 'ranked_spectate' };
        }
        const restored = restoreState(gs);
        if (!restored) return { ok: false, error: 'Failed to restore saved match.' };
        return { ok: true, slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry };
      };

      const deleteMatchSave = (_slotId = PROFILE_ID, modeKey = null) => {
        const profile = readProfile();
        if (!profile.savedMatch && (!profile.savedByMode || Object.keys(profile.savedByMode).length === 0)) return false;
        if (modeKey && profile.savedByMode) {
          if (!profile.savedByMode[modeKey]) return false;
          delete profile.savedByMode[modeKey];
          profile.savedMatch = pickLatestEntry(profile.savedByMode);
        } else {
          profile.savedMatch = null;
          profile.savedByMode = {};
        }
        profile.updatedAt = new Date().toISOString();
        writeProfile(profile);
        return true;
      };

      const clearAllData = () => {
        scrubLegacyData(true);
        try {
          if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
        const empty = makeEmptyProfile();
        memProfile = empty;
        syncSlotNamesCache(empty);
        return true;
      };

      const clearSlot = () => clearAllData();

      const getLatestSave = () => {
        const profile = readProfile();
        if (!profile.savedMatch || !isValidSavedMatch(profile.savedMatch.gameState) || profile.savedMatch.gameState.winner) {
          return null;
        }
        return { slotId: PROFILE_ID, slotName: SLOT_NAMES[PROFILE_ID], entry: profile.savedMatch };
      };

      const getSlotSummaries = () => [readProfile()];

      const getSlotProgression = () => normalizeProgression(readProfile().progression);

      const saveSlotProgression = (_slotId = PROFILE_ID, prog) => {
        const profile = readProfile();
        profile.progression = normalizeProgression(prog);
        profile.updatedAt = new Date().toISOString();
        writeProfile(profile);
        return true;
      };

      // Initialize immediately to scrub any legacy data/profiles.
      readProfile();

      const awardReward = (reward, slotId = PROFILE_ID) => {
        if (!reward || typeof reward !== 'object') return null;
        const prog = getSlotProgression(slotId);
        const today = new Date().toISOString().slice(0, 10);
        if (prog.economy.dailyCaps.date !== today) {
          prog.economy.dailyCaps = { date: today, pvpStars: 0, practiceRepeatStars: 0 };
        }
        const stars = Math.max(0, Math.floor(reward.stars || 0));
        if (stars > 0) {
          prog.economy.bankedStars += stars;
          prog.economy.totalStarsEarned += stars;
        }
        const addUniq = (arr, vals) => {
          const added = [];
          (Array.isArray(vals) ? vals : []).forEach(v => {
            if (v && !arr.includes(v)) { arr.push(v); added.push(v); }
          });
          return added;
        };
        const newShapes = addUniq(prog.unlocks.shapes, reward.shapes);
        const newBlocks = addUniq(prog.unlocks.statBlocks, reward.statBlocks);
        const newAbilities = addUniq(prog.unlocks.abilities, reward.abilities);
        const newBlueprints = addUniq(prog.unlocks.ownedBlueprints, reward.unlockedBlueprints);
        if (newBlueprints.length > 0 && typeof BLUEPRINTS !== 'undefined') {
          const bpLookup = new Map(BLUEPRINTS.map(x => [x.id, x]));
          for (const bpId of newBlueprints) {
            const bpObj = bpLookup.get(bpId);
            const grantCopies = bpObj ? (bpObj.shape === 'rect' ? 1 : 2) : 1;
            const curQty = Math.max(0, Math.floor(prog.collection[bpId] || 0));
            if (curQty < grantCopies) prog.collection[bpId] = grantCopies;
          }
        }
        const bonusCopies = [];
        let bonusCopyDupRefund = 0;
        if (Array.isArray(reward.bonusCopies)) {
          if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...STARTER_COLLECTION };
          const bpLookupBonus = (typeof BLUEPRINTS !== 'undefined') ? new Map(BLUEPRINTS.map(x => [x.id, x])) : new Map();
          for (const bpId of reward.bonusCopies) {
            if (!bpId) continue;
            if (!prog.unlocks.ownedBlueprints.includes(bpId)) prog.unlocks.ownedBlueprints.push(bpId);
            const bpObj = bpLookupBonus.get(bpId);
            const cap = getBlueprintCopyCap(bpObj);
            const curQty = Math.max(0, Math.floor(prog.collection[bpId] || 0));
            if (curQty < cap) {
              prog.collection[bpId] = curQty + 1;
              bonusCopies.push(bpId);
            } else {
              prog.economy.bankedStars += 3;
              prog.economy.totalStarsEarned += 3;
              bonusCopyDupRefund += 3;
            }
          }
        }
        const stdBlanks = Math.max(0, Math.floor(reward.standardBlanks || 0));
        const apexBlanks = Math.max(0, Math.floor(reward.apexBlanks || 0));
        prog.unlocks.blankCards.standard += stdBlanks;
        prog.unlocks.blankCards.apex += apexBlanks;
        if (reward.milestoneKey) prog.unlocks.milestones[reward.milestoneKey] = true;
        if (Array.isArray(reward.milestoneKeys)) {
          for (const mk of reward.milestoneKeys) {
            if (mk) prog.unlocks.milestones[mk] = true;
          }
        }
        saveSlotProgression(slotId, prog);
        return {
          stars: stars + bonusCopyDupRefund,
          dupRefundStars: bonusCopyDupRefund,
          totalBanked: prog.economy.bankedStars,
          shapes: newShapes,
          statBlocks: newBlocks,
          abilities: newAbilities,
          unlockedBlueprints: newBlueprints,
          bonusCopies,
          standardBlanks: stdBlanks,
          apexBlanks: apexBlanks,
          label: reward.label || 'Match Reward'
        };
      };

      const hasRewardContents = (rw) => {
        if (!rw || typeof rw !== 'object') return false;
        const stars = Math.max(0, Math.floor(rw.stars || 0));
        const stdBlanks = Math.max(0, Math.floor(rw.standardBlanks || 0));
        const apexBlanks = Math.max(0, Math.floor(rw.apexBlanks || 0));
        const hasArr = (a) => Array.isArray(a) && a.length > 0;
        return stars > 0 || stdBlanks > 0 || apexBlanks > 0
          || hasArr(rw.shapes) || hasArr(rw.statBlocks) || hasArr(rw.abilities)
          || hasArr(rw.unlockedBlueprints) || hasArr(rw.bonusCopies);
      };

      const classifyRewardTier = (rw) => {
        if (!rw || typeof rw !== 'object') return 'standard';
        const stars = Math.max(0, Math.floor(rw.stars || 0));
        const apexBlanks = Math.max(0, Math.floor(rw.apexBlanks || 0));
        const stdBlanks = Math.max(0, Math.floor(rw.standardBlanks || 0));
        const bps = Array.isArray(rw.unlockedBlueprints) ? rw.unlockedBlueprints.length : 0;
        const copies = Array.isArray(rw.bonusCopies) ? rw.bonusCopies.length : 0;
        const abils = Array.isArray(rw.abilities) ? rw.abilities.length : 0;
        const shapes = Array.isArray(rw.shapes) ? rw.shapes.length : 0;
        if (apexBlanks > 0 || bps > 0 || stars >= 12) return 'apex';
        if (stdBlanks > 0 || copies > 0 || abils > 0 || shapes > 0 || stars >= 5) return 'rare';
        return 'standard';
      };

      const queueSealedReward = (reward, slotId = PROFILE_ID) => {
        if (!hasRewardContents(reward)) return null;
        const prog = getSlotProgression(slotId);
        const today = new Date().toISOString().slice(0, 10);
        if (prog.economy.dailyCaps.date !== today) {
          prog.economy.dailyCaps = { date: today, pvpStars: 0, practiceRepeatStars: 0 };
        }
        // Record milestone flags immediately so first-clear rewards cannot be farmed twice before unwrapping
        if (reward.milestoneKey) prog.unlocks.milestones[reward.milestoneKey] = true;
        if (Array.isArray(reward.milestoneKeys)) {
          for (const mk of reward.milestoneKeys) {
            if (mk) prog.unlocks.milestones[mk] = true;
          }
        }
        const cleanPayload = {
          label: String(reward.label || 'Match Reward'),
          stars: Math.max(0, Math.floor(reward.stars || 0)),
          shapes: Array.isArray(reward.shapes) ? reward.shapes.filter(Boolean) : [],
          statBlocks: Array.isArray(reward.statBlocks) ? reward.statBlocks.filter(Boolean) : [],
          abilities: Array.isArray(reward.abilities) ? reward.abilities.filter(Boolean) : [],
          unlockedBlueprints: Array.isArray(reward.unlockedBlueprints) ? reward.unlockedBlueprints.filter(Boolean) : [],
          bonusCopies: Array.isArray(reward.bonusCopies) ? reward.bonusCopies.filter(Boolean) : [],
          standardBlanks: Math.max(0, Math.floor(reward.standardBlanks || 0)),
          apexBlanks: Math.max(0, Math.floor(reward.apexBlanks || 0))
        };
        const sealed = {
          id: `rw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          tier: reward.tier || classifyRewardTier(cleanPayload),
          source: cleanPayload.label,
          createdAt: new Date().toISOString(),
          isSealed: true,
          payload: cleanPayload
        };
        if (!Array.isArray(prog.pendingRewards)) prog.pendingRewards = [];
        prog.pendingRewards.push(sealed);
        if (prog.pendingRewards.length > 40) prog.pendingRewards = prog.pendingRewards.slice(-40);
        saveSlotProgression(slotId, prog);
        return sealed;
      };

      const getPendingRewards = (slotId = PROFILE_ID) => {
        const prog = getSlotProgression(slotId);
        return Array.isArray(prog.pendingRewards) ? prog.pendingRewards.slice() : [];
      };

      const claimSealedReward = (rewardId, slotId = PROFILE_ID) => {
        const prog = getSlotProgression(slotId);
        const list = Array.isArray(prog.pendingRewards) ? prog.pendingRewards : [];
        const idx = list.findIndex(r => r && r.id === rewardId);
        if (idx < 0) return null;
        const [capsule] = list.splice(idx, 1);
        prog.pendingRewards = list;
        saveSlotProgression(slotId, prog);
        const claimed = awardReward(capsule.payload, slotId);
        if (!claimed) return null;
        return {
          ...claimed,
          id: capsule.id,
          tier: capsule.tier || classifyRewardTier(claimed),
          source: capsule.source || claimed.label,
          isSealed: false,
          remainingCount: list.length
        };
      };

      const getRewardChoices = (payload, slotId = PROFILE_ID) => {
        if (!payload || typeof payload !== 'object') return [];
        // Never force Pick-1 on milestone capsules with permanent unlocks; only offer Pick-1 when explicitly flagged
        if (!payload.isChoice) return [];
        const prog = getSlotProgression(slotId);
        const unlocks = (prog && prog.unlocks) ? prog.unlocks : {};
        const ownedShapes = Array.isArray(unlocks.shapes) ? unlocks.shapes : [];
        const ownedBlocks = Array.isArray(unlocks.statBlocks) ? unlocks.statBlocks : [];
        const ownedAbils = Array.isArray(unlocks.abilities) ? unlocks.abilities : [];
        const ownedBps = Array.isArray(unlocks.ownedBlueprints) ? unlocks.ownedBlueprints : [];
        const label = String(payload.label || 'Match Reward');
        const choices = [];
        const stars = Math.max(0, Math.floor(payload.stars || 0));
        if (stars > 0) {
          choices.push({ id: 'stars', kind: 'stars', payload: { label, stars } });
        }
        if (Array.isArray(payload.unlockedBlueprints)) {
          payload.unlockedBlueprints.forEach((bpId, idx) => {
            if (bpId && !ownedBps.includes(bpId)) {
              choices.push({ id: `bp_${idx}_${bpId}`, kind: 'unlockedBlueprint', value: bpId, payload: { label, unlockedBlueprints: [bpId] } });
            }
          });
        }
        if (Array.isArray(payload.bonusCopies)) {
          payload.bonusCopies.forEach((bpId, idx) => {
            if (bpId) {
              choices.push({ id: `copy_${idx}_${bpId}`, kind: 'bonusCopy', value: bpId, payload: { label, bonusCopies: [bpId] } });
            }
          });
        }
        const stdBlanks = Math.max(0, Math.floor(payload.standardBlanks || 0));
        if (stdBlanks > 0) {
          choices.push({ id: 'std_blanks', kind: 'standardBlanks', count: stdBlanks, payload: { label, standardBlanks: stdBlanks } });
        }
        const apexBlanks = Math.max(0, Math.floor(payload.apexBlanks || 0));
        if (apexBlanks > 0) {
          choices.push({ id: 'apex_blanks', kind: 'apexBlanks', count: apexBlanks, payload: { label, apexBlanks } });
        }
        if (Array.isArray(payload.shapes)) {
          payload.shapes.forEach((sh, idx) => {
            if (sh && !ownedShapes.includes(sh)) {
              choices.push({ id: `shape_${idx}_${sh}`, kind: 'shape', value: sh, payload: { label, shapes: [sh] } });
            }
          });
        }
        if (Array.isArray(payload.statBlocks)) {
          payload.statBlocks.forEach((sb, idx) => {
            if (sb && !ownedBlocks.includes(sb)) {
              choices.push({ id: `stat_${idx}_${sb}`, kind: 'statBlock', value: sb, payload: { label, statBlocks: [sb] } });
            }
          });
        }
        if (Array.isArray(payload.abilities)) {
          payload.abilities.forEach((ab, idx) => {
            if (ab && !ownedAbils.includes(ab)) {
              choices.push({ id: `abil_${idx}_${ab}`, kind: 'ability', value: ab, payload: { label, abilities: [ab] } });
            }
          });
        }
        return choices;
      };

      const claimSealedRewardChoice = (rewardId, choiceId, slotId = PROFILE_ID) => {
        const prog = getSlotProgression(slotId);
        const list = Array.isArray(prog.pendingRewards) ? prog.pendingRewards : [];
        const idx = list.findIndex(r => r && r.id === rewardId);
        if (idx < 0) return null;
        const capsule = list[idx];
        const choices = getRewardChoices(capsule.payload, slotId);
        const chosen = choices.find(c => c.id === choiceId);
        if (!chosen) return null;
        list.splice(idx, 1);
        prog.pendingRewards = list;
        saveSlotProgression(slotId, prog);
        const claimed = awardReward(chosen.payload, slotId);
        if (!claimed) return null;
        return {
          ...claimed,
          id: capsule.id,
          tier: capsule.tier || classifyRewardTier(claimed),
          source: capsule.source || claimed.label,
          isSealed: false,
          wasChoice: true,
          chosenRewardId: chosen.id,
          choiceCount: choices.length,
          remainingCount: list.length
        };
      };

      const recordTutorialComplete = (partNum, slotId = PROFILE_ID) => {
        const act = Math.floor(Number(partNum) || 0);
        if (act < 1 || act > 4) return null;
        const prog = getSlotProgression(slotId);
        const list = Array.isArray(prog.tutorialsCompleted) ? prog.tutorialsCompleted.slice() : [];
        const newlyCompleted = !list.includes(act);
        if (newlyCompleted) list.push(act);
        list.sort((a, b) => a - b);
        prog.tutorialsCompleted = list;
        prog.unlocks.milestones = prog.unlocks.milestones || {};
        prog.unlocks.milestones[`tutorial_act_${act}`] = true;
        const allFour = [1, 2, 3, 4].every(n => list.includes(n));
        let graduatedNow = false;
        let sealedReward = null;
        if (allFour && !prog.unlocks.milestones.tutorial_all_acts) {
          prog.unlocks.milestones.tutorial_all_acts = true;
          graduatedNow = true;
        }
        saveSlotProgression(slotId, prog);
        if (graduatedNow) {
          sealedReward = queueSealedReward({
            label: 'Academy Graduate Milestone',
            stars: 3,
            tier: 'rare'
          }, slotId);
        }
        return { act, completed: list, newlyCompleted, allFour, graduatedNow, sealedReward };
      };

      const spendStars = (amount, slotId = PROFILE_ID) => {
        const cost = Math.max(0, Math.floor(amount || 0));
        const prog = getSlotProgression(slotId);
        if (prog.economy.bankedStars < cost) return { ok: false, error: 'Insufficient Banked Stars.' };
        prog.economy.bankedStars -= cost;
        saveSlotProgression(slotId, prog);
        return { ok: true, bankedStars: prog.economy.bankedStars };
      };

      const resolveBp = (prog, bpId, bpLookup) => {
        if (bpLookup && typeof bpLookup === 'function') {
          const found = bpLookup(bpId);
          if (found) return found;
        }
        const base = (typeof BLUEPRINTS !== 'undefined' && Array.isArray(BLUEPRINTS))
          ? BLUEPRINTS.find(x => x.id === bpId)
          : null;
        if (base) return base;
        return (prog.customBlueprints || []).find(x => x && x.id === bpId) || null;
      };

      const getCollectionCount = (bpId, slotId = PROFILE_ID) => {
        const prog = getSlotProgression(slotId);
        return Math.max(0, Math.floor((prog.collection && prog.collection[bpId]) || 0));
      };

      const craftBlueprintCopy = (bpId, count = 1, bpLookup = null, slotId = PROFILE_ID) => {
        let qty = Math.max(1, Math.floor(Number(count) || 1));
        const prog = getSlotProgression(slotId);
        const bp = resolveBp(prog, bpId, bpLookup);
        if (!bp) return { ok: false, error: 'Blueprint not found.' };
        if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...STARTER_COLLECTION };
        const cap = getBlueprintCopyCap(bp);
        const current = Math.max(0, Math.floor(prog.collection[bpId] || 0));
        if (current >= cap) {
          return { ok: false, error: `Max ${cap} cop${cap === 1 ? 'y' : 'ies'} allowed for ${bp.shape} blueprints.` };
        }
        qty = Math.min(qty, cap - current);
        const unitCost = getCopyCraftCost(bp);
        const totalCost = unitCost * qty;
        if (prog.economy.bankedStars < totalCost) {
          return { ok: false, error: `Need ${totalCost}★ (have ${prog.economy.bankedStars}★).`, needed: totalCost };
        }
        prog.economy.bankedStars -= totalCost;
        prog.collection[bpId] = current + qty;
        saveSlotProgression(slotId, prog);
        return { ok: true, bpId, qty, cost: totalCost, owned: prog.collection[bpId], bankedStars: prog.economy.bankedStars };
      };

      const salvageBlueprintCopy = (bpId, count = 1, bpLookup = null, slotId = PROFILE_ID) => {
        const qty = Math.max(1, Math.floor(Number(count) || 1));
        const prog = getSlotProgression(slotId);
        const bp = resolveBp(prog, bpId, bpLookup);
        if (!bp) return { ok: false, error: 'Blueprint not found.' };
        if (!prog.collection || typeof prog.collection !== 'object') prog.collection = { ...STARTER_COLLECTION };
        const current = Math.max(0, Math.floor(prog.collection[bpId] || 0));
        if (current < qty) return { ok: false, error: `Only own ${current} copy/copies.` };
        const refund = getCopySalvageRefund(bp) * qty;
        const nextOwned = current - qty;
        // Guardrail: never allow salvaging below 99★ total owned collection value (needed for a legal deck)
        let totalColStarsAfter = 0;
        const allColBps = new Map();
        if (typeof BLUEPRINTS !== 'undefined' && Array.isArray(BLUEPRINTS)) {
          for (const b of BLUEPRINTS) allColBps.set(b.id, b);
        }
        for (const cb of (prog.customBlueprints || [])) {
          if (cb && cb.id) allColBps.set(cb.id, cb);
        }
        for (const [cid, cqty] of Object.entries(prog.collection)) {
          const qAfter = cid === bpId ? nextOwned : Math.max(0, Math.floor(cqty || 0));
          if (qAfter <= 0) continue;
          const cbp = allColBps.get(cid);
          totalColStarsAfter += qAfter * Math.max(1, Number((cbp && (cbp.stars ?? cbp.star)) || 1));
        }
        if (totalColStarsAfter < 99) {
          return { ok: false, error: 'Cannot salvage below 99★ total collection value (needed for a legal deck).' };
        }
        const affectedDecks = (prog.decks || [])
          .filter(d => d && Array.isArray(d.entries) && d.entries.some(e => e.blueprintId === bpId && e.qty > nextOwned))
          .map(d => d.name);
        prog.collection[bpId] = nextOwned;
        prog.economy.bankedStars += refund;
        saveSlotProgression(slotId, prog);
        return { ok: true, bpId, qty, refund, owned: nextOwned, bankedStars: prog.economy.bankedStars, affectedDecks };
      };

      return {
        SLOT_IDS, DEFAULT_NAMES, SLOT_NAMES,
        BASE_BLUEPRINT_IDS,
        STARTER_COLLECTION, getCopyCraftCost, getCopySalvageRefund,
        getCollectionCount, craftBlueprintCopy, salvageBlueprintCopy,
        getActiveSlot, setActiveSlot, hasCreatedProfile, getProfileName,
        createProfile, renameProfile, isValidSavedMatch,
        snapshotState, restoreState, saveToSlot, flushProfile, loadFromSlot,
        deleteMatchSave, clearSlot, clearAllData, getLatestSave, getSlotSummaries,
        getModeKey, createDefaultProgression, getSlotProgression, saveSlotProgression,
        awardReward, queueSealedReward, getPendingRewards, claimSealedReward, getRewardChoices, claimSealedRewardChoice, spendStars, recordTutorialComplete
      };
    })();

    // Phase 1 Progression Rewards Engine (mirrors Design Plan & Balancing Sheet)
    const RewardEngine = (() => {
      const VS_COMP_PAYOUTS = {
        easy:        { first: 2, repeat: 1, shapes: [], statBlocks: ['c_bulwark'], abilities: ['Split Focus'], apexBlanks: 0 },
        medium:      { first: 2, repeat: 1, shapes: [], statBlocks: ['c_optic'], abilities: ['Recoil Slide'], apexBlanks: 0 },
        hard:        { first: 3, repeat: 1, shapes: [], statBlocks: ['c_phalanx'], abilities: ['Grid Defense'], apexBlanks: 0 },
        extreme:     { first: 4, repeat: 2, shapes: [], statBlocks: [], abilities: ['Blitz Maneuver'], apexBlanks: 0 },
        master:      { first: 5, repeat: 2, shapes: [], statBlocks: [], abilities: ['Terrifying Presence'], apexBlanks: 0 },
        masochist:   { first: 6, repeat: 2, shapes: [], statBlocks: [], abilities: ['Explosive'], apexBlanks: 0 },
        grandmaster: { first: 8, repeat: 3, shapes: [], statBlocks: [], abilities: [], apexBlanks: 0 },
        final_boss:  { first: 10, repeat: 3, shapes: [], statBlocks: [], abilities: [], apexBlanks: 1 }
      };
      const TOURNAMENT_PAYOUTS = {
        tier1: { first: 6, repeat: 2, stdBlanks: 1, shapes: ['square'], statBlocks: ['s_blitz'], abilities: ['Focal Flare'], bonusCopyPool: ['conduit_wisp', 'prism_weaver', 'chrono_skiff'] },
        tier2: { first: 10, repeat: 4, stdBlanks: 2, shapes: [], statBlocks: ['s_executioner'], abilities: ['Aegis Overdrive', 'Shrapnel Mortar'], bonusCopyPool: ['pulse_relay', 'siphon_mote', 'pulse_medic', 'bastion_breaker'] },
        tier3: { first: 16, repeat: 6, stdBlanks: 3, shapes: [], statBlocks: ['r_bastion', 'r_dread'], abilities: ['Reactive Plating', 'Kinetic Siphon'], bonusCopyPool: ['prism_intercept', 'grav_puller', 'overclock_forge', 'singularity_ark'] }
      };
      const GAUNTLET_BOSSES = [
        { stars: 3, abilities: ['Obliteration Beam'], statBlocks: [], apexBlanks: 0 },
        { stars: 5, abilities: ['Point-Defense Swarm'], statBlocks: [], apexBlanks: 0 },
        { stars: 7, abilities: ['Retaliatory Judgement'], statBlocks: [], apexBlanks: 0 },
        { stars: 12, abilities: [], statBlocks: ['r_apex'], apexBlanks: 2 }
      ];
      const RANKED_DIV_REWARD = { bronze: 1, silver: 1, gold: 1, platinum: 2, diamond: 2, master: 3, apex: 3 };
      const RANKED_PROMO = {
        silver:   { stars: 3,  apexBlanks: 0, shapes: [], statBlocks: [], abilities: [] },
        gold:     { stars: 5,  apexBlanks: 0, shapes: [], statBlocks: ['s_bulwark', 's_siege'], abilities: [] },
        platinum: { stars: 7,  apexBlanks: 0, shapes: ['rect'], statBlocks: [], abilities: [] },
        diamond:  { stars: 10, apexBlanks: 0, shapes: [], statBlocks: ['r_bastion'], abilities: ['Heavy Plating'] },
        master:   { stars: 14, apexBlanks: 0, shapes: [], statBlocks: ['r_sovereign'], abilities: [] },
        apex:     { stars: 20, apexBlanks: 1, shapes: [], statBlocks: ['r_apex'], abilities: [] }
      };

      const processMatchOutcome = (gameState, results = {}) => {
        if (!gameState || !gameState.winner || gameState.winner.pid === 0) return null;
        if (gameState.aiVsAI || gameState.rankedSpectate) return null; // Anti-exploit: zero spectator farming
        const slotId = SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        const ms = prog.unlocks.milestones || {};
        const today = new Date().toISOString().slice(0, 10);
        const caps = (prog.economy.dailyCaps && prog.economy.dailyCaps.date === today)
          ? prog.economy.dailyCaps
          : { date: today, pvpStars: 0, practiceRepeatStars: 0 };

        // 1. Elite Gauntlet Boss Rush
        if (results.gauntletResult && results.gauntletResult.playerWon) {
          const idx = Math.max(0, Math.min(3, results.gauntletResult.stageIdx || 0));
          const b = GAUNTLET_BOSSES[idx];
          const key = `gauntlet_boss_${idx}`;
          const isFirst = !ms[key];
          let stars = isFirst ? b.stars : (idx === 3 ? 5 : 0);
          if (results.gauntletResult.isNewBest && !ms[`${key}_pb`]) stars += 1;
          return SaveManager.queueSealedReward({
            label: isFirst ? `Gauntlet Stage ${idx + 1} First Clear` : `Gauntlet Stage ${idx + 1} Clear`,
            stars,
            statBlocks: isFirst ? (b.statBlocks || []) : [],
            abilities: isFirst ? b.abilities : [],
            apexBlanks: isFirst ? b.apexBlanks : 0,
            milestoneKey: isFirst ? key : (results.gauntletResult.isNewBest ? `${key}_pb` : null)
          }, slotId);
        }

        // 2. Campaign & Tournaments
        if (results.ladderResult && results.ladderResult.playerWonGame) {
          const lr = results.ladderResult;
          if (lr.kind === 'campaign') {
            const tIdx = gameState.ladder?.tierIdx ?? 0;
            const pId = gameState.ladder?.personalityId || 'rival';
            const campDiff = gameState.ladder?.difficulty || 'normal';
            const key = `${campDiff}_camp_${tIdx}_${pId}`;
            const isFirst = !ms[key];
            const isGk = !!lr.isGatekeeper;
            const masteryStars = Number(lr.masteryBonusStars || 0);
            const actChestStars = Number(lr.actChestStars || 0);
            const baseStars = (isFirst ? (isGk ? 3 : 1) : 1) + actChestStars;
            const CAMPAIGN_TIER_UNLOCK_MAP = {
              normal: {
                easy: 'conduit_wisp', medium: 'prism_weaver', hard: 'chrono_skiff', extreme: 'arc_harrier',
                master: 'bastion_pylon', masochist: 'volt_skirmisher', grandmaster: 'rift_artillery', final_boss: 'astral_citadel'
              },
              hard: {
                hard_r1: ['pulse_relay', 'siphon_mote'], hard_r2: ['relay_beacon', 'null_beacon'],
                hard_r3: ['pulse_medic', 'bastion_breaker'], hard_r4: ['rampart_carrier', 'monolith_carrier'],
                easy: 'pulse_relay', medium: 'siphon_mote', hard: 'relay_beacon', extreme: 'null_beacon',
                master: 'pulse_medic', masochist: 'bastion_breaker', grandmaster: 'rampart_carrier', final_boss: 'monolith_carrier'
              },
              extreme: {
                ext_r1: ['prism_intercept', 'grav_puller'], ext_r2: ['mag_warden', 'overclock_forge'],
                ext_r3: ['orbit_shredder', 'vortex_cruiser'], ext_r4: ['singularity_ark', 'omega_behemoth'],
                easy: 'prism_intercept', medium: 'grav_puller', hard: 'mag_warden', extreme: 'overclock_forge',
                master: 'orbit_shredder', masochist: 'vortex_cruiser', grandmaster: 'singularity_ark', final_boss: 'omega_behemoth'
              }
            };
            const CAMPAIGN_MILESTONE_UNLOCKS = {
              normal: {
                extreme:   { shapes: ['square'], statBlocks: ['s_blitz', 's_bulwark'], abilities: [] },
                masochist: { shapes: [], statBlocks: ['s_executioner', 's_siege'], abilities: [] },
                final_boss:{ shapes: ['rect'], statBlocks: [], abilities: [] }
              },
              hard: {
                hard_r2:   { shapes: [], statBlocks: ['r_bastion'], abilities: ['Heavy Plating'] },
                hard_r4:   { shapes: [], statBlocks: ['r_dread'], abilities: ['Spatial Phase'] },
                extreme:   { shapes: [], statBlocks: ['r_bastion'], abilities: ['Heavy Plating'] },
                final_boss:{ shapes: [], statBlocks: ['r_dread'], abilities: ['Spatial Phase'] }
              },
              extreme: {
                ext_r2:    { shapes: [], statBlocks: ['r_sovereign'], abilities: [] },
                ext_r4:    { shapes: [], statBlocks: ['r_apex'], abilities: [] },
                extreme:   { shapes: [], statBlocks: ['r_sovereign'], abilities: [] },
                final_boss:{ shapes: [], statBlocks: ['r_apex'], abilities: [] }
              }
            };
            const tierId = gameState.ladder?.tierId || '';
            const diffMult = campDiff === 'extreme' ? 1.5 : (campDiff === 'hard' ? 1.25 : 1);
            const scaledStars = Math.round(baseStars * diffMult) + masteryStars;
            const unlockBpList = [];
            if (isGk && CAMPAIGN_TIER_UNLOCK_MAP[campDiff] && CAMPAIGN_TIER_UNLOCK_MAP[campDiff][tierId]) {
              const bpEntry = CAMPAIGN_TIER_UNLOCK_MAP[campDiff][tierId];
              if (Array.isArray(bpEntry)) unlockBpList.push(...bpEntry);
              else unlockBpList.push(bpEntry);
            }
            const gkExtra = (isGk && CAMPAIGN_MILESTONE_UNLOCKS[campDiff] && CAMPAIGN_MILESTONE_UNLOCKS[campDiff][tierId])
              ? CAMPAIGN_MILESTONE_UNLOCKS[campDiff][tierId]
              : { shapes: [], statBlocks: [], abilities: [] };
            const label = lr.actChestLabel
              ? `${lr.actChestLabel}!`
              : (isGk ? 'Campaign Gatekeeper Defeated' : (isFirst ? 'Campaign Rival Defeated' : 'Campaign Replay Clear'));
            const earnedExtConqueror = (isGk && campDiff === 'extreme' && (tierId === 'ext_r4' || tierId === 'final_boss'));
            if (earnedExtConqueror) {
              const pSave = SaveManager.getSlotProgression(slotId);
              if (pSave && pSave.unlocks) {
                pSave.unlocks.milestones = pSave.unlocks.milestones || {};
                pSave.unlocks.milestones.extreme_conqueror = true;
                SaveManager.saveSlotProgression(slotId, pSave);
              }
            }
            return SaveManager.queueSealedReward({
              label: earnedExtConqueror ? '[EXTREME CONQUEROR] Apex Finale Cleared!' : (campDiff !== 'normal' ? `[${campDiff.toUpperCase()}] ${label}` : label),
              stars: scaledStars,
              shapes: gkExtra.shapes,
              statBlocks: gkExtra.statBlocks,
              abilities: gkExtra.abilities,
              standardBlanks: ((isFirst && isGk) ? 1 : 0) + (lr.actChestLabel ? 1 : 0),
              apexBlanks: earnedExtConqueror && isFirst ? 2 : 0,
              unlockedBlueprints: unlockBpList,
              milestoneKey: isFirst ? key : null
            }, slotId);
          }
          if (lr.kind === 'tournament' && lr.tournamentWon) {
            const tid = gameState.ladder?.tierId || 'tier1';
            const tp = TOURNAMENT_PAYOUTS[tid] || TOURNAMENT_PAYOUTS.tier1;
            const key = `tourn_${tid}_win`;
            const isFirst = !ms[key];
            const pool = Array.isArray(tp.bonusCopyPool) ? tp.bonusCopyPool : [];
            let droppedBp = null;
            let tournDupRefund = 0;
            if (pool.length > 0) {
              const col = prog.collection || {};
              const bpLookupT = (typeof BLUEPRINTS !== 'undefined') ? new Map(BLUEPRINTS.map(x => [x.id, x])) : new Map();
              const eligible = pool.filter(bpId => {
                const bpObj = bpLookupT.get(bpId);
                const cap = getBlueprintCopyCap(bpObj);
                return Math.max(0, Math.floor(col[bpId] || 0)) < cap;
              });
              if (eligible.length > 0) {
                let minOwned = Infinity;
                for (const bpId of eligible) {
                  const qty = Math.max(0, Math.floor(col[bpId] || 0));
                  if (qty < minOwned) minOwned = qty;
                }
                const candidates = eligible.filter(bpId => Math.max(0, Math.floor(col[bpId] || 0)) === minOwned);
                droppedBp = candidates[Math.floor(Math.random() * candidates.length)] || eligible[0];
              } else {
                tournDupRefund = 3; // All pool blueprints maxed -> duplicate protection Star refund
              }
            }
            return SaveManager.queueSealedReward({
              label: isFirst ? 'Tournament Champion Purse' : 'Tournament Repeat Win',
              stars: (isFirst ? tp.first : tp.repeat) + tournDupRefund,
              standardBlanks: isFirst ? tp.stdBlanks : 0,
              shapes: isFirst ? (tp.shapes || []) : [],
              statBlocks: isFirst ? (tp.statBlocks || []) : [],
              abilities: isFirst ? tp.abilities : [],
              bonusCopies: droppedBp ? [droppedBp] : [],
              milestoneKey: isFirst ? key : null
            }, slotId);
          }
          return null;
        }

        // 3. Ranked Ladder
        if (results.rankedResult) {
          const rr = results.rankedResult;
          const rawDiv = rr.newDiv || rr.division;
          const div = String((rawDiv && typeof rawDiv === 'object' ? (rawDiv.id || rawDiv.name) : rawDiv) || 'bronze').toLowerCase();
          const won = gameState.winner.pid === 1;
          const placementsDone = (rr.placementsJustCompleted === true) || (typeof rr.placementsLeft === 'number' && rr.placementsLeft === 0);
          let stars = won ? (RANKED_DIV_REWARD[div] || 1) : 0;
          let apexBlanks = 0;
          let stdBlanks = 0;
          const mKeys = [];
          const labelParts = [];
          if (won) labelParts.push(`Ranked Victory (${div.toUpperCase()})`);
          const promoShapes = [];
          const promoBlocks = [];
          const promoAbils = [];
          const DIV_ORDER = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'apex'];
          const curDivIdx = DIV_ORDER.indexOf(div);
          if (placementsDone && !ms.ranked_placements) {
            stars += 6;
            stdBlanks += 1;
            mKeys.push('ranked_placements');
            labelParts.push('Placements Complete');
            // Backfill division unlock milestones if player placed directly above Bronze
            for (let di = 1; di <= curDivIdx; di++) {
              const dName = DIV_ORDER[di];
              const pr = RANKED_PROMO[dName];
              if (pr && !ms[`ranked_promo_${dName}`]) {
                mKeys.push(`ranked_promo_${dName}`);
                if (pr.shapes) promoShapes.push(...pr.shapes);
                if (pr.statBlocks) promoBlocks.push(...pr.statBlocks);
                if (pr.abilities) promoAbils.push(...pr.abilities);
              }
            }
          }
          if (won && rr.promoted && RANKED_PROMO[div] && !ms[`ranked_promo_${div}`]) {
            const pr = RANKED_PROMO[div];
            stars += pr.stars;
            apexBlanks += pr.apexBlanks;
            if (pr.shapes) promoShapes.push(...pr.shapes);
            if (pr.statBlocks) promoBlocks.push(...pr.statBlocks);
            if (pr.abilities) promoAbils.push(...pr.abilities);
            mKeys.push(`ranked_promo_${div}`);
            labelParts.push(`${div.toUpperCase()} Promotion Bonus`);
          }
          if (stars > 0 || stdBlanks > 0 || apexBlanks > 0 || promoShapes.length > 0 || promoBlocks.length > 0 || promoAbils.length > 0) {
            return SaveManager.queueSealedReward({
              label: labelParts.join(' • ') || `Ranked Reward (${div.toUpperCase()})`,
              stars, standardBlanks: stdBlanks, apexBlanks,
              shapes: promoShapes, statBlocks: promoBlocks, abilities: promoAbils,
              milestoneKeys: mKeys
            }, slotId);
          }
          return null;
        }

        // 4. VS Computer (Practice)
        if (gameState.vsAI && !gameState.isTutorial && gameState.winner.pid === 1) {
          const lvl = String(gameState.aiLevel || 'easy').toLowerCase();
          const cfg = VS_COMP_PAYOUTS[lvl] || VS_COMP_PAYOUTS.easy;
          const key = `vscomp_${lvl}`;
          const isFirst = !ms[key];
          if (isFirst) {
            return SaveManager.queueSealedReward({
              label: `Practice (${lvl.toUpperCase()}) First Clear`,
              stars: cfg.first,
              shapes: cfg.shapes,
              statBlocks: cfg.statBlocks,
              abilities: cfg.abilities || [],
              apexBlanks: cfg.apexBlanks,
              milestoneKey: key
            }, slotId);
          }
          const PRACTICE_DAILY_CAP = 5;
          const grant = Math.min(cfg.repeat, Math.max(0, PRACTICE_DAILY_CAP - caps.practiceRepeatStars));
          if (grant <= 0) return null; // Hard daily repeat cap (5★/day)
          caps.practiceRepeatStars += grant;
          prog.economy.dailyCaps = caps;
          SaveManager.saveSlotProgression(slotId, prog);
          return SaveManager.queueSealedReward({
            label: `Practice (${lvl.toUpperCase()}) Repeat`,
            stars: grant
          }, slotId);
        }

        // 5. 2P Local Participation Bonus (capped 2★/day)
        if (!gameState.vsAI && !gameState.isTutorial) {
          if (caps.pvpStars >= 2) return null;
          caps.pvpStars += 1;
          prog.economy.dailyCaps = caps;
          SaveManager.saveSlotProgression(slotId, prog);
          return SaveManager.queueSealedReward({ label: '2P Local Host Duel Bonus', stars: 1 }, slotId);
        }
        return null;
      };

      const renderRewardBanner = (rw) => {
        if (!rw) return '';
        if (rw.isSealed) {
          const tier = rw.tier || 'standard';
          const tierLabel = tier === 'apex' ? 'APEX SEALED CACHE' : (tier === 'rare' ? 'RARE SEALED CACHE' : 'SEALED MATCH REWARD');
          const safeSource = String(rw.source || rw.label || 'Match Victory').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const safeId = String(rw.id || '').replace(/"/g, '&quot;');
          const choices = (typeof SaveManager !== 'undefined' && typeof SaveManager.getRewardChoices === 'function')
            ? SaveManager.getRewardChoices(rw.payload)
            : [];
          const isMultiChoice = choices.length > 1;
          const titleText = isMultiChoice ? `Reward Choice (${choices.length} Options)` : 'Mystery Reward Earned';
          const subText = isMultiChoice
            ? `${safeSource} &bull; Pick 1 of ${choices.length} rewards when unwrapped`
            : `${safeSource} &bull; Contents sealed until unwrapped`;
          const btnText = isMultiChoice ? 'Unwrap &amp; Choose' : 'Unwrap Now';
          return `<div id="winSealedRewardCard" class="td-sealed-debrief-card tier-${tier}" data-reward-id="${safeId}">
            <div class="td-sealed-debrief-emblem" aria-hidden="true">
              <div class="td-sealed-debrief-ribbon-h"></div>
              <div class="td-sealed-debrief-ribbon-v"></div>
              <div class="td-sealed-debrief-seal">★</div>
            </div>
            <div class="td-sealed-debrief-copy">
              <div class="td-sealed-debrief-eyebrow">${tierLabel}</div>
              <div class="td-sealed-debrief-title">${titleText}</div>
              <div class="td-sealed-debrief-sub">${subText}</div>
            </div>
            <button type="button" id="winUnwrapRewardBtn" class="td-sealed-debrief-btn td-tactile-btn" data-unwrap-id="${safeId}">
              <span>${btnText}</span>
              <span aria-hidden="true">&rsaquo;</span>
            </button>
          </div>`;
        }
        const bps = Array.isArray(rw && rw.unlockedBlueprints) ? rw.unlockedBlueprints : [];
        const bonusCopies = Array.isArray(rw && rw.bonusCopies) ? rw.bonusCopies : [];
        if ((!rw.stars && !(rw.shapes && rw.shapes.length) && !(rw.statBlocks && rw.statBlocks.length) && !(rw.abilities && rw.abilities.length) && !rw.standardBlanks && !rw.apexBlanks && !bps.length && !bonusCopies.length)) return '';
        const tags = [];
        if (rw.stars > 0) tags.push(`+${rw.stars}★ Banked`);
        if (rw.standardBlanks > 0) tags.push(`+${rw.standardBlanks} Blank Card`);
        if (rw.apexBlanks > 0) tags.push(`+${rw.apexBlanks} Apex Blank`);
        if (bps.length) {
          const bpNames = bps.map(id => {
            const found = (typeof BLUEPRINTS !== 'undefined') ? BLUEPRINTS.find(x => x.id === id) : null;
            return found ? found.name.replace(/\s*\([^)]*\)/, '') : id;
          });
          tags.push(`Blueprint Unlocked: ${bpNames.join(', ')}`);
        }
        if (bonusCopies.length) {
          const copyNames = bonusCopies.map(id => {
            const found = (typeof BLUEPRINTS !== 'undefined') ? BLUEPRINTS.find(x => x.id === id) : null;
            return found ? found.name.replace(/\s*\([^)]*\)/, '') : id;
          });
          tags.push(`Bonus Copy: +1 ${copyNames.join(', ')}`);
        }
        if (rw.shapes.length) tags.push(`Shape: ${rw.shapes.join(', ')}`);
        if (rw.statBlocks.length) tags.push(`Stat Block: ${rw.statBlocks.join(', ')}`);
        if (rw.abilities.length) tags.push(`Ability: ${rw.abilities.join(', ')}`);
        return `<div class="p-2.5 rounded-xl border border-amber-400/60 bg-amber-500/15 text-amber-200 text-xs font-bold">
          <div class="uppercase tracking-wider text-[10px] text-amber-300">Progression Reward &mdash; ${rw.label}</div>
          <div class="mt-0.5 text-white">${tags.join(' &bull; ')}</div>
          <div class="mt-0.5 text-[10px] text-amber-200/80">Banked Balance: ${rw.totalBanked}★</div>
        </div>`;
      };

      return { processMatchOutcome, renderRewardBanner };
    })();
    if (typeof window !== 'undefined') window.TelepaRewards = { SaveManager, RewardEngine };

    // =========================================================================
    //  CAMPAIGN ACTS, SCENARIO MUTATORS & 32 HANDCRAFTED MISSION DEFINITIONS
    // =========================================================================
    const CAMPAIGN_ACTS = [
      { id: 'act1', label: 'Act I — Fundamentals', tiers: ['easy', 'medium'], focus: 'Learn Circle tempo, Blue Orb cashing, Pilot Level unlocks & center control.' },
      { id: 'act2', label: 'Act II — Tactical Pressure', tiers: ['hard', 'extreme'], focus: 'Master Red Telepastone throws, lane flanking, Square/Rect spikes & Hero safety.' },
      { id: 'act3', label: 'Act III — Mastery Trials', tiers: ['master', 'masochist'], focus: 'Outplay EP starvation, fortress attrition, diagonal traps & deep-search Duels.' },
      { id: 'act4', label: 'Act IV — Apex Ascension', tiers: ['grandmaster', 'final_boss'], focus: 'Conquer full-board synergy & the Secret Apex finale.' },
      { id: 'hard_act1', label: 'Hard Act I — Master Circuit', tiers: ['hard_r1', 'hard_r2'], focus: 'Defeat the Elite Master roster to earn Batch 2 Relay & Beacon schematics.' },
      { id: 'hard_act2', label: 'Hard Act II — Overlord Circuit', tiers: ['hard_r3', 'hard_r4'], focus: 'Conquer the Elite Overlord roster to unlock Carrier flagships & Extreme Campaign.' },
      { id: 'ext_act1', label: 'Extreme Act I — Grandmaster Trial', tiers: ['ext_r1', 'ext_r2'], focus: 'Defeat the Elite Grandmaster roster for Batch 3 Refraction & Anchor tech.' },
      { id: 'ext_act2', label: 'Extreme Act II — Omega Ascension', tiers: ['ext_r3', 'ext_r4'], focus: 'Conquer the Final Boss Elite gauntlet for Omega Behemoth & Extreme Conqueror.' }
    ];

    const CAMPAIGN_MUTATORS = {
      standard: { id: 'standard', label: 'Standard Rules', desc: 'Balanced 6×4 tactical rules.' },
      overcharged_grid: { id: 'overcharged_grid', label: 'Overcharged Grid', desc: 'Both players start with +1 Regen & +3 EP.' },
      telepastorm: { id: 'telepastorm', label: 'Telepastorm', desc: 'Center Red Telepastone starts live on Round 1.' },
      low_energy: { id: 'low_energy', label: 'Low Energy Sector', desc: 'Both players start with -2 Energy Bank.' },
      iron_frontline: { id: 'iron_frontline', label: 'Iron Frontline', desc: 'Boss Gatekeeper enters with +5 HP (25 HP).' },
      blitz_duel: { id: 'blitz_duel', label: 'Blitz Supply', desc: 'Both players start with +2 Summon Stones.' }
    };

    const CAMPAIGN_SCENARIOS = {
      // Rank 1: Initiate (Easy) — Fundamentals
      pip_vance: { title: 'Scout Skirmish', mutator: 'blitz_duel', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 10, lesson: 'Deploy cheap Circles early to answer scout pressure.', quotes: { start: 'Bet you can’t keep up with my little scouts!', lowHp: 'Whoa—slow down, my spark grid is sizzling!', win: 'Haha! Speed wins every time!', lose: 'Okay, okay, you got me! Nice positioning.' } },
      mira_stone: { title: 'First Wall', mutator: 'standard', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 12, lesson: 'Use ranged pokes and flanking to break Aegis batteries.', quotes: { start: 'My line doesn’t bend. Let’s see what you’ve got.', lowHp: 'Hold the center! Reinforce the front!', win: 'Patience always outlasts haste.', lose: 'Clean breach. You earned the lane.' } },
      toby_cruz: { title: 'Pilot Basics', mutator: 'overcharged_grid', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Mounting your Hero safely protects HP while contesting orbs.', quotes: { start: 'Two-step shuffle—catch me if you can!', lowHp: 'Hey, watch the paint on my flagship!', win: 'Smooth ride right to victory!', lose: 'Guess I stepped out of range on that one.' } },
      sgt_rook: { title: 'Gatekeeper: Iron Exam', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Gatekeeper Boss: manage EP carefully to crack heavy armor.', quotes: { start: 'Initiate Exam begins now. Show me discipline.', lowHp: 'Impressive pressure, rookie.', win: 'Dismissed. Review your openings and return.', lose: 'Exam passed. Welcome to Adept Rank.' } },

      // Rank 2: Adept (Medium) — Economy & Control
      kira_sol: { title: 'Heavy Spike', mutator: 'overcharged_grid', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Contest Pilot Level 3 so you can match Rect threats.', quotes: { start: 'Bigger platforms hit harder. Simple math.', lowHp: 'Tch—you cut off my ramp!', win: 'Crushed under the weight of steel.', lose: 'Fast counterplay. Respect.' } },
      dorian_hale: { title: 'Long Reach', mutator: 'standard', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 12, lesson: 'Advance your frontline to punish backline Heroes.', quotes: { start: 'Why step into danger when drones can do the work?', lowHp: 'Backline compromised—rerouting!', win: 'Calculated from the safety of row one.', lose: 'You slipped right through my screen.' } },
      nyx_vellum: { title: 'Center Gambit', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'An early Red Telepastone rewards decisive center control.', quotes: { start: 'The center node whispers. Who claims it first?', lowHp: 'The angles are turning against me…', win: 'Caught inside the diagonal snare.', lose: 'You broke the weave. Well played.' } },
      warden_vale: { title: 'Gatekeeper: Midline Lock', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Gatekeeper Boss: use Telepastone throws to bypass shields.', quotes: { start: 'None cross the mid-board without paying the toll.', lowHp: 'The bastion fractures—hold!', win: 'The line stands unbroken.', lose: 'A worthy tactician. Advance to Vanguard.' } },

      // Rank 3: Vanguard (Hard) — Pressure & Duels
      vex_kael: { title: 'Orb Chokepoint', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Deny Red Telepastones before Vex snowballs economy.', quotes: { start: 'Every stone on this grid belongs to me.', lowHp: 'You broke the choke—recalculating.', win: 'Starved out, turn by turn.', lose: 'Sharp timing on the center node.' } },
      zane_blitz: { title: 'Turbo Blitz', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Trade efficiently early before Rect rush hits peak tempo.', quotes: { start: 'No brakes! Straight through the middle!', lowHp: 'Still got fuel left in this engine!', win: 'Too fast to block!', lose: 'You stalled my charge. Nice.' } },
      sora_takahashi: { title: 'Surgical Ace', mutator: 'standard', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Focus fire mounted flagships to strip away Hero mobility.', quotes: { start: 'One clean strike is all it takes.', lowHp: 'A hairline fracture in the hull…', win: 'Precision decides the duel.', lose: 'Your read was cleaner than mine.' } },
      lyra_mote: { title: 'Swarm Surge', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Area splash and Static Discharge clear low-HP swarms.', quotes: { start: 'One scout falls, three more step up!', lowHp: 'My reserves are thinning fast…', win: 'Numbers always tell the story.', lose: 'Brutal efficiency. Well done.' } },
      cmdr_vance: { title: 'Gatekeeper: Counter-Line', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 15, lesson: 'Gatekeeper Boss: avoid overextending into retaliatory fire.', quotes: { start: 'Overextend once, and the match is over.', lowHp: 'Discipline… you actually have it.', win: 'Textbook punishment.', lose: 'Vanguard cleared. Tactician Rank awaits.' } },

      // Rank 4: Tactician (Extreme) — Lanes & Tempo
      orin_locke: { title: 'Puppet Theater', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Conserve every EP when your Bank starts tighter.', quotes: { start: 'Every action has an energy cost. Spend wisely.', lowHp: 'Interesting variable…', win: 'Your economy collapsed on schedule.', lose: 'Fascinating execution.' } },
      cassian_mercer: { title: 'Twin Flanks', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Watch outer lanes—flank pressure opens clean Hero shots.', quotes: { start: 'Center is a distraction. The edges win games.', lowHp: 'My flank collapsed early.', win: 'Boxed in on both columns.', lose: 'Strong lane discipline.' } },
      helena_cross: { title: 'Fortress Trial', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Build steady damage without throwing units into armor.', quotes: { start: 'Test your patience against an iron tide.', lowHp: 'You actually dented the hull.', win: 'Attrition favors the prepared.', lose: 'Impressive breakthrough.' } },
      jett_rao: { title: 'Overdrive Duels', mutator: 'overcharged_grid', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Keep EP reserves ready for contested high-value Duels.', quotes: { start: 'High voltage, high stakes—let’s ride!', lowHp: 'Overheating! Not done yet!', win: 'Total blowout!', lose: 'Okay, you kept your cool better than I did.' } },
      gen_malakor: { title: 'Gatekeeper: Twin Titans', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Gatekeeper Boss: neutralize heavy Rects before they double up.', quotes: { start: 'Witness the weight of twin Rects!', lowHp: 'A worthy foe at last!', win: 'The arena belongs to command.', lose: 'Master Rank is unlocked. Stand tall.' } },

      // Rank 5: Master — Deep Economy & Reach
      archon_sterling: { title: 'Geometry of Fire', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Break sightlines—ranged snipers punish standing still.', quotes: { start: 'Distance is a weapon sharper than steel.', lowHp: 'You closed the gap too cleanly.', win: 'Eliminated from beyond your reach.', lose: 'A masterclass in closing distance.' } },
      vespera_null: { title: 'Shadow Dive', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Protect your Hero—backline dives exploit empty pockets.', quotes: { start: 'Your Hero is exposed. You just haven’t noticed yet.', lowHp: 'Sharp instincts.', win: 'Silent. Exact. Finished.', lose: 'You saw the dive coming.' } },
      krag_thorne: { title: 'Ironclad Bastion', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Heavy armor demands piercing or concentrated attacks.', quotes: { start: 'Hit me with your best. I won’t flinch.', lowHp: 'Finally—a real crack in the plate!', win: 'Unbreakable.', lose: 'You earned that win in blood and steel.' } },
      riven_soren: { title: 'Hive Overrun', mutator: 'blitz_duel', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Prevent 5-unit board locks with aggressive early trades.', quotes: { start: 'Try counting every threat on this board.', lowHp: 'The swarm is scattering…', win: 'Drowned in tempo.', lose: 'You pruned the hive cleanly.' } },
      gt_lyra: { title: 'Gatekeeper: Grand Flagship', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Gatekeeper Boss: out-micro the flagship while racing orbs.', quotes: { start: 'Every tile matters at Master Rank.', lowHp: 'Truly impressive composure.', win: 'Grand strategy prevails.', lose: 'Overlord Rank is yours. Steel yourself.' } },

      // Rank 6: Overlord (Masochist) — Attrition & Deception
      sable_vane: { title: 'Entropy Flood', mutator: 'blitz_duel', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Expect chaotic multi-unit turns and keep counter-EP ready.', quotes: { start: 'Order breaks down fast under real pressure.', lowHp: 'Even entropy bends for you?', win: 'Total board collapse.', lose: 'Order holds—for now.' } },
      moros_krell: { title: 'The EP Strangle', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Deny Apex Executioner kills so you don’t hemorrhage EP.', quotes: { start: 'Watch your energy pool bleed dry.', lowHp: 'How do you still have reserves?', win: 'Starved into silence.', lose: 'Relentless discipline.' } },
      echo_9: { title: 'Mirror Lattice', mutator: 'telepastorm', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Break symmetrical formations with angled throws.', quotes: { start: 'Symmetry optimizes lethal probability.', lowHp: 'Pattern deviation detected.', win: 'Calculation verified.', lose: 'Unpredicted variable confirmed.' } },
      marshal_kaine: { title: 'Gatekeeper: Void Range', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Gatekeeper Boss: stay mounted or screened against sniping.', quotes: { start: 'No cover will save you from the void.', lowHp: 'You march straight through fire!', win: 'Long-range dominance.', lose: 'Grandmaster Rank awaits, challenger.' } },

      // Rank 7: Grandmaster — Apex Circuit
      aurelius_prime: { title: 'Golden Duelist', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Win key Duels without emptying your defensive EP.', quotes: { start: 'Only perfection survives at this summit.', lowHp: 'A thrilling exchange!', win: 'Grace under pressure.', lose: 'Magnificent play. The crown is within reach.' } },
      lady_isolde: { title: 'Phalanx Crown', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Combine mobility with Telepastone threats to crack her wall.', quotes: { start: 'Kneel before the center line.', lowHp: 'The crown trembles!', win: 'Unassailable.', lose: 'Rise, challenger. You have earned respect.' } },
      apex_vector: { title: 'Speed-Tech Rects', mutator: 'overcharged_grid', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Punish greedy ramping before Leviathan hits the board.', quotes: { start: 'Every turn you hesitate, I pull ahead.', lowHp: 'Tempo inversion detected.', win: 'Efficiency unchecked.', lose: 'Optimal counter-sequence.' } },
      sovereign_zero: { title: 'Gatekeeper: Zero Point', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Gatekeeper Boss: full-board mastery across every mechanic.', quotes: { start: 'Prove you belong among the architects.', lowHp: 'You fight like a legend.', win: 'Zero flaws. Zero mercy.', lose: 'Grandmaster conquered. The Secret Apex awakens.' } },

      // Rank 8: Secret Apex — Finale
      telepa_architect: { title: 'Finale: The Telepa-Architect', mutator: 'telepastorm', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Final Boss: every rule, every stone, every EP counts.', quotes: { start: 'You have mastered the grid. Now face its creator.', lowHp: 'Remarkable… rewrite my ending if you can.', win: 'The arena remains mine.', lose: 'The blueprint is yours now, Grand Champion.' } }
    };

    const CAMPAIGN_SCENARIOS_HARD = {
      // Hard Act I — Relay Tempo & Energy Denial
      pip_vance:       { title: '[Hard] Relay Swarm', mutator: 'overcharged_grid', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 10, lesson: 'Pulse Relay extends early Circle threats to Range 2; snipe relays first.', quotes: { start: 'My relays double my reach—try dodging this!', lowHp: 'Relay grid flickering!', win: 'Outranged at every angle!', lose: 'Okay, shutting down my relays was smart.' } },
      mira_stone:      { title: '[Hard] Siphon Line', mutator: 'low_energy', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 12, lesson: 'Siphon Mote punishes low-EP lines; protect your pool.', quotes: { start: 'Every hit feeds my battery.', lowHp: 'Reserves dropping—hold formation!', win: 'Your grid ran dry.', lose: 'You kept your economy intact.' } },
      toby_cruz:       { title: '[Hard] Beacon Hop', mutator: 'telepastorm', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Relay Beacon stretches Stone Absorb range—contest center early.', quotes: { start: 'My beacons pull stones from across the map!', lowHp: 'Lost signal on sector two!', win: 'Total orbital sweep!', lose: 'Too fast for my beacon network!' } },
      sgt_rook:        { title: '[Hard] Gatekeeper: Pulse Command', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Hard Tier 1 Boss: unlocks Pulse Relay on clear.', quotes: { start: 'Hard Circuit begins. Break my Relay formation.', lowHp: 'Good discipline under fire.', win: 'Return when your range control improves.', lose: 'Pulse Relay schematics authorized.' } },
      kira_sol:        { title: '[Hard] Dampened Field', mutator: 'low_energy', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Null Beacon trims ATK bonuses within 2 tiles—attack from Range 3.', quotes: { start: 'Your weapons lose bite inside my Null zone.', lowHp: 'Interference failing!', win: 'Dampened and dismantled.', lose: 'Clean long-range counter.' } },
      dorian_hale:     { title: '[Hard] Triage Screen', mutator: 'standard', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 12, lesson: 'Focus fire targets so Pulse Medic cannot sustain them.', quotes: { start: 'Damage that doesn’t kill only buys me time.', lowHp: 'Medics overwhelmed!', win: 'Outlasted to perfection.', lose: 'Decisive burst damage.' } },
      nyx_vellum:      { title: '[Hard] Sunder Lattice', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Bastion Breaker strips Armor and DEF—don’t rely on static tanks.', quotes: { start: 'Even heavy plating cracks under Sunder.', lowHp: 'The lattice is fracturing…', win: 'Your shields meant nothing.', lose: 'You denied every Sunder angle.' } },
      warden_vale:     { title: '[Hard] Gatekeeper: Siphon Vault', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Hard Tier 2 Boss: unlocks Siphon Mote on clear.', quotes: { start: 'Pay the EP toll or forfeit the midline.', lowHp: 'Siphon cores destabilizing!', win: 'Starved at the gate.', lose: 'Siphon Mote unlocked. Well fought.' } },
      // Hard Act II — Carrier Bays & Sunder Pressure
      vex_kael:        { title: '[Hard] Psychic Conduit', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Relay Beacons let Vex absorb Red stones safely from behind walls.', quotes: { start: 'Every Red stone on the grid answers my beacons.', lowHp: 'Signal jammed!', win: 'Orbital dominance achieved.', lose: 'Sharp beacon denial.' } },
      zane_blitz:      { title: '[Hard] Forward Drop', mutator: 'blitz_duel', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Rampart Carrier summons Circles right at its Back tile.', quotes: { start: 'Drop bay open—reinforcements inbound!', lowHp: 'Bay doors taking fire!', win: 'Overrun in seconds!', lose: 'You shut down my drop lane!' } },
      sora_takahashi:  { title: '[Hard] Precision Sunder', mutator: 'standard', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Sunder Plating + focused fire melts mounted flagships.', quotes: { start: 'Crack the plating, end the duel.', lowHp: 'My positioning slipped…', win: 'Surgical breakdown.', lose: 'Flawless counter-spacing.' } },
      lyra_mote:       { title: '[Hard] Endless Med-Swarm', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Eliminate Pulse Medics before trading into her Circle screen.', quotes: { start: 'Patch them up and send them back in!', lowHp: 'Out of nanites!', win: 'The swarm never falls!', lose: 'You cut the lifeline cleanly.' } },
      cmdr_vance:      { title: '[Hard] Gatekeeper: Relay Bastion', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Hard Tier 3 Boss: unlocks Relay Beacon on clear.', quotes: { start: 'Relay coverage is absolute. Advance if you dare.', lowHp: 'Perimeter breached!', win: 'Disciplined suppression.', lose: 'Relay Beacon authorized for deployment.' } },
      orin_locke:      { title: '[Hard] Dead Signal', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Null Beacon + Siphon Mote choke both damage and EP.', quotes: { start: 'Zero bonus damage. Zero spare EP.', lowHp: 'Signal noise rising…', win: 'Complete tactical paralysis.', lose: 'You solved the squeeze.' } },
      cassian_mercer:  { title: '[Hard] Carrier Flanks', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Flanking Carriers project Circles into unguarded side columns.', quotes: { start: 'Watch the side bays—the center is bait.', lowHp: 'Flank carrier crippled!', win: 'Pinched from both wings.', lose: 'Tight perimeter control.' } },
      helena_cross:    { title: '[Hard] Repair Wall', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Use Sunder or Phase Barrage to break healed Aegis lines.', quotes: { start: 'An iron wall that mends itself.', lowHp: 'Armor buckling faster than repairs!', win: 'Attritional victory.', lose: 'Relentless siege craft.' } },
      jett_rao:        { title: '[Hard] Hangar Overdrive', mutator: 'overcharged_grid', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Monolith Carrier launches adjacent strikers for surprise double tempo.', quotes: { start: 'Launch bays hot—here comes the rush!', lowHp: 'Thrusters stalling!', win: 'Launched right past your guard!', lose: 'You read the launch window!' } },
      gen_malakor:     { title: '[Hard] Gatekeeper: Null Command', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Hard Tier 4 Boss: unlocks Null Beacon on clear.', quotes: { start: 'Your bonuses mean nothing inside my dampener grid.', lowHp: 'Command hull cracked!', win: 'Total battlefield suppression.', lose: 'Null Beacon is yours, Commander.' } },
      // Hard Act III — Master Relay & Carrier Warfare
      archon_sterling: { title: '[Hard] Extended Sightlines', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Pulse Relay turns Range 2 artillery into Range 3 lane locks.', quotes: { start: 'Three tiles away is still point-blank.', lowHp: 'Sightlines broken!', win: 'Geometry perfected.', lose: 'You collapsed my firing arc.' } },
      vespera_null:    { title: '[Hard] Siphon Ambush', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Keep backup EP so Siphon Mote cannot disable your Defend reaction.', quotes: { start: 'One tap and your shields go offline.', lowHp: 'My trap misfired.', win: 'Silent drain.', lose: 'Impressive EP discipline.' } },
      krag_thorne:     { title: '[Hard] Sunder Proof', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Layer Astral Citadel aura with Pulse Medic sustain.', quotes: { start: 'Try sundering a wall that repairs every round!', lowHp: 'You actually punched through!', win: 'Unbroken.', lose: 'Masterful focus fire.' } },
      riven_soren:     { title: '[Hard] Forward Hive', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Destroy Rampart Carriers early to stop Circle flooding.', quotes: { start: 'Every carrier spawns a fresh wave!', lowHp: 'Brood bays offline!', win: 'Swarmed beyond recovery.', lose: 'Clean carrier takedown.' } },
      gt_lyra:         { title: '[Hard] Gatekeeper: Nanite Armada', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Hard Tier 5 Boss: unlocks Pulse Medic on clear.', quotes: { start: 'My fleet repairs faster than you can strike.', lowHp: 'Medical grid overloaded!', win: 'Endurance wins wars.', lose: 'Pulse Medic schematics granted.' } },
      sable_vane:      { title: '[Hard] Launch Chaos', mutator: 'blitz_duel', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Track Hangar Launch threats on adjacent Squares every turn.', quotes: { start: 'Which unit moves next? Guess wrong and lose.', lowHp: 'Control slipping…', win: 'Pure kinetic chaos.', lose: 'You tracked every launch.' } },
      moros_krell:     { title: '[Hard] Energy Vacuum', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Siphon Mote + Apex Executioner punish reckless trades.', quotes: { start: 'Every exchange bleeds your pool dry.', lowHp: 'How are you still casting?', win: 'Absolute zero EP.', lose: 'Iron resource discipline.' } },
      echo_9:          { title: '[Hard] Relay Matrix', mutator: 'telepastorm', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Break the Relay + Beacon triangle to stop Echo-9’s orb racing.', quotes: { start: 'Relay matrix synchronized at 100%.', lowHp: 'Node desynchronization detected.', win: 'Optimal trajectory.', lose: 'Matrix disrupted.' } },
      marshal_kaine:   { title: '[Hard] Gatekeeper: Armor Breaker', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Hard Tier 6 Boss: unlocks Bastion Breaker on clear.', quotes: { start: 'No armor survives Bastion Breaker volleys.', lowHp: 'Your counter-fire is lethal!', win: 'Plating shattered.', lose: 'Bastion Breaker unlocked.' } },
      // Hard Act IV — Carrier & Launch Grandmasters
      aurelius_prime:  { title: '[Hard] Golden Fleet', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Combine Relay Echo reach with disciplined Duel EP.', quotes: { start: 'A fleet in perfect harmony.', lowHp: 'Magnificent counterplay!', win: 'Radiant precision.', lose: 'You outplayed the golden line.' } },
      lady_isolde:     { title: '[Hard] Citadel & Medic', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Use Sunder Plating and Phase Barrage against Aegis + Medic.', quotes: { start: 'The crown’s bastion never yields.', lowHp: 'The fortress falters!', win: 'Unassailable majesty.', lose: 'A royal triumph.' } },
      apex_vector:     { title: '[Hard] Carrier Surge', mutator: 'overcharged_grid', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Disrupt Rampart and Monolith Carriers before they chain launches.', quotes: { start: 'Maximum deployment velocity engaged.', lowHp: 'Launch cadence interrupted!', win: 'Tempo dominance complete.', lose: 'Optimal shutdown.' } },
      sovereign_zero:  { title: '[Hard] Gatekeeper: Forward Armada', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Hard Tier 7 Boss: unlocks Rampart Carrier on clear.', quotes: { start: 'Forward Bays project power to every tile.', lowHp: 'Armada formation broken!', win: 'Zero errors.', lose: 'Rampart Carrier unlocked. Face the Architect.' } },
      telepa_architect:{ title: '[Hard] Finale: Monolith Protocol', mutator: 'telepastorm', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Hard Final Boss: unlocks Monolith Carrier & Extreme Campaign!', quotes: { start: 'Behold the full Relay & Carrier engine.', lowHp: 'Extraordinary tactical mastery…', win: 'The Hard Circuit claims another challenger.', lose: 'Monolith Carrier is yours—and Extreme Difficulty awakens!' } },
      // Hard Elite Roster (Master & Masochist — 16 Unique Opponents)
      vanguard_kestrel:{ title: '[Hard] Redline Gambit', mutator: 'blitz_duel', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 11, lesson: 'Respect Kestrel’s high-tempo Duel baits and protect your center.', quotes: { start: 'Blink and you miss my opening line.', lowHp: 'Engines running hot!', win: 'Redline wins every race.', lose: 'Clean read on my tempo.' } },
      citadel_brennan: { title: '[Hard] EP Chokehold', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Save backup EP for key Defend reactions against Brennan.', quotes: { start: 'Let’s see how well you fight on empty.', lowHp: 'Reserves slipping…', win: 'Starved out.', lose: 'Impressive energy discipline.' } },
      hex_marlowe:     { title: '[Hard] Prism Harvest', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Contest Red Telepastones early before Hex snowballs Orbit.', quotes: { start: 'Every stone belongs in my prism.', lowHp: 'Orbit shifting!', win: 'Captured and closed.', lose: 'Sharp stone denial.' } },
      iron_valkyrie:   { title: '[Hard] Gatekeeper: Aegis Wing', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Hard Rank 1 Boss: unlocks Pulse Relay & Siphon Mote!', quotes: { start: 'No flank breaks my shield wall.', lowHp: 'Wings battered!', win: 'Held the line.', lose: 'Pulse Relay and Siphon Mote unlocked.' } },
      siege_dax:       { title: '[Hard] Breach Protocol', mutator: 'overcharged_grid', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Track Dax’s heavy Rect spawns and break his firing arc.', quotes: { start: 'Heavy armor rolling straight through.', lowHp: 'Breach stalled!', win: 'Walls don’t stop me.', lose: 'Solid counter-siege.' } },
      wraith_sato:     { title: '[Hard] Ghost Sightlines', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Stay off aligned lanes to dodge Sato’s ranged snipes.', quotes: { start: 'Already locked onto your Hero.', lowHp: 'Line of sight broken!', win: 'One shot, clean win.', lose: 'You read every angle.' } },
      brood_vespa:     { title: '[Hard] Hive Escalation', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Clear Circle swarms efficiently before Vespa multiplies.', quotes: { start: 'The swarm grows faster than you strike.', lowHp: 'Brood scattered!', win: 'Overrun on every tile.', lose: 'Clinical swarm control.' } },
      master_orion:    { title: '[Hard] Gatekeeper: Arbiter Grid', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Hard Rank 2 Boss: unlocks Relay Beacon, Null Beacon, Bastion & Heavy Plating!', quotes: { start: 'Every tile forms a pattern. Solve mine.', lowHp: 'Pattern fracturing!', win: 'Checkmate in four.', lose: 'Relay & Null Beacons authorized.' } },
      obsidian_kane:   { title: '[Hard] Obsidian Wall', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Use focused burst or Sunder pressure against Kane’s fortress.', quotes: { start: 'Chip damage just fuels my resolve.', lowHp: 'Obsidian cracking…', win: 'Unbreakable.', lose: 'You earned that breakthrough.' } },
      razor_talia:     { title: '[Hard] Razor’s Edge', mutator: 'overcharged_grid', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Don’t overcommit EP into Talia’s aggressive Duel traps.', quotes: { start: 'High risk, higher reward—let’s duel!', lowHp: 'Cut too close!', win: 'Sliced right through.', lose: 'Ice-cold Duel math.' } },
      null_seraph:     { title: '[Hard] Puppet Strings', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 13, lesson: 'Pressure Seraph’s backline so her remote units lose tempo.', quotes: { start: 'I never need to step near your front.', lowHp: 'Signal wavering.', win: 'Controlled from afar.', lose: 'Decisive backline break.' } },
      anubis_grid:     { title: '[Hard] Gatekeeper: Zero-Gap', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Hard Rank 3 Boss: unlocks Pulse Medic & Bastion Breaker!', quotes: { start: 'Zero gaps. Zero wasted moves.', lowHp: 'A seam opened!', win: 'Sealed shut.', lose: 'Pulse Medic and Bastion Breaker unlocked.' } },
      cinder_forge:    { title: '[Hard] Molten Push', mutator: 'overcharged_grid', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Trade down Cinder’s big Rect hulls before they reach your Hero.', quotes: { start: 'Forged in heat, built to crush.', lowHp: 'Furnace cooling!', win: 'Melted your defense.', lose: 'Clean armor crack.' } },
      echo_shrike:     { title: '[Hard] Shrike Wing', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Contest center stones early to slow Echo-Shrike’s swarm.', quotes: { start: 'Fast, loud, everywhere at once!', lowHp: 'Formation broken!', win: 'Swarm victory.', lose: 'Textbook anti-swarm play.' } },
      kaleidoscope_ix: { title: '[Hard] Prism Shift', mutator: 'telepastorm', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 13, lesson: 'Guard both flanks against Kaleidoscope’s lane pivots.', quotes: { start: 'Every turn shifts the angle.', lowHp: 'Refraction unstable.', win: 'Lost in the mirrors.', lose: 'You tracked every angle.' } },
      warden_erebus:   { title: '[Hard] Finale: Erebus Gate', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Hard Final Boss: unlocks Rampart & Monolith Carriers + Extreme Campaign!', quotes: { start: 'Break the final gate of the Hard Circuit.', lowHp: 'Impressive siege craft…', win: 'The fortress endures.', lose: 'Hard Circuit cleared—Extreme Campaign awakens!' } }
    };

    const CAMPAIGN_SCENARIOS_EXTREME = {
      // Extreme Act I — Refraction & Displacement Control
      pip_vance:       { title: '[Extreme] Prism Screen', mutator: 'overcharged_grid', objective: { id: 'hp_gte_12', label: 'Win with ≥ 12 HP' }, parRounds: 10, lesson: 'Prism Intercept shaves 2 dmg off ranged hits—close into melee.', quotes: { start: 'Try sniping through my Prism screen!', lowHp: 'Prisms cracking!', win: 'Refracted right into defeat!', lose: 'Melee pressure cracked my prisms!' } },
      mira_stone:      { title: '[Extreme] Tractor Snare', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Grav-Puller drags key units out of formation—anchor with Mag Warden.', quotes: { start: 'Step forward—or I will pull you forward.', lowHp: 'My gravity line is slipping!', win: 'Dragged into the kill zone.', lose: 'Solid positional discipline.' } },
      toby_cruz:       { title: '[Extreme] Anchor Pivot', mutator: 'blitz_duel', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Mag Warden blocks all enemy pulls and pushes on adjacent allies.', quotes: { start: 'Unmovable, unstoppable, unbeatable!', lowHp: 'Anchors straining!', win: 'Held the exact square I needed!', lose: 'Clean flank around the anchor!' } },
      sgt_rook:        { title: '[Extreme] Gatekeeper: Prism Guard', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Extreme Tier 1 Boss: unlocks Prism Intercept on clear.', quotes: { start: 'Extreme Circuit active. Break my Refraction wall.', lowHp: 'Relentless melee pressure!', win: 'Your ranged pokes bounced off.', lose: 'Prism Intercept schematics granted.' } },
      kira_sol:        { title: '[Extreme] Overclock Surge', mutator: 'overcharged_grid', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Overclock Forge grants 0-Action +1 action bursts—snipe the Forge.', quotes: { start: 'Zero-action boosts mean double strikes every round!', lowHp: 'Forge overheating!', win: 'Overclocked straight through your line.', lose: 'You shut down my Forge before it snowballed.' } },
      dorian_hale:     { title: '[Extreme] Orbit Strip', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Orbit Shredder pushes defenders and ejects non-Red Orbit stones.', quotes: { start: 'Say goodbye to your Blue and Grey Orbit economy.', lowHp: 'Shredder bay damaged!', win: 'Stripped of every resource.', lose: 'Impressive counter-spacing.' } },
      nyx_vellum:      { title: '[Extreme] Gyro Vortex', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Vortex Cruiser pivots 90° to sweep adjacent enemies—respect its back arc.', quotes: { start: 'Every pivot cuts through your flank.', lowHp: 'Stabilizers failing…', win: 'Caught in the gyro sweep.', lose: 'You read every pivot angle.' } },
      warden_vale:     { title: '[Extreme] Gatekeeper: Gravity Lock', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Extreme Tier 2 Boss: unlocks Grav-Puller on clear.', quotes: { start: 'Gravity decides where you stand.', lowHp: 'Well-anchored defense!', win: 'Pulled apart piece by piece.', lose: 'Grav-Puller unlocked.' } },
      // Extreme Act II — Singularity & Coupled Combos
      vex_kael:        { title: '[Extreme] Polarity Chokepoint', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Orbit Shredder denies Grey/Blue stones while Vex races Red stones.', quotes: { start: 'Your Orbit is mine to empty.', lowHp: 'Orbit pressure reversing!', win: 'Total orbital collapse.', lose: 'You protected your economy.' } },
      zane_blitz:      { title: '[Extreme] Boosted Blitz', mutator: 'blitz_duel', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Overclock Forge + Volt Skirmisher threaten deep dives.', quotes: { start: 'Overclocked and dashing straight to your Hero!', lowHp: 'Engines redlining!', win: 'Too fast to react!', lose: 'Incredible defensive spacing!' } },
      sora_takahashi:  { title: '[Extreme] Surgical Pivot', mutator: 'standard', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Vortex Cruiser + Prism Intercept punish sloppy trades.', quotes: { start: 'Every angle calculated to the millimeter.', lowHp: 'You broke my cadence…', win: 'Flawless execution.', lose: 'Masterful counter-duel.' } },
      lyra_mote:       { title: '[Extreme] Refracted Swarm', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Prism Intercept shields fragile Circles from ranged clears.', quotes: { start: 'Good luck picking off my swarm now!', lowHp: 'Screen collapsing!', win: 'Overwhelmed on every tile!', lose: 'Clean melee sweep.' } },
      cmdr_vance:      { title: '[Extreme] Gatekeeper: Mag Fortress', mutator: 'iron_frontline', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 14, lesson: 'Extreme Tier 3 Boss: unlocks Mag Warden on clear.', quotes: { start: 'Try moving an anchored line.', lowHp: 'Fortress hull buckling!', win: 'Unmoved. Unbroken.', lose: 'Mag Warden authorized.' } },
      orin_locke:      { title: '[Extreme] Zero-Action Trap', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 13, lesson: 'Event Horizon and Conduit Boost spend EP without using actions.', quotes: { start: 'Two effects, zero actions. Count your squares.', lowHp: 'Tempo slipping…', win: 'Out-calculated.', lose: 'Brilliant counter-play.' } },
      cassian_mercer:  { title: '[Extreme] Horizon Flanks', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Singularity Ark pulls entire flanks into lethal crossfire.', quotes: { start: 'Nowhere on the edges is safe.', lowHp: 'Ark engines damaged!', win: 'Pulled into total crossfire.', lose: 'You dodged the gravity well.' } },
      helena_cross:    { title: '[Extreme] Iron Singularity', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Astral Citadel + Mag Warden + Prism Intercept create an apex wall.', quotes: { start: 'Armor, Anchor, and Refraction—test your steel.', lowHp: 'The apex wall is cracking!', win: 'Indestructible.', lose: 'A legendary siege victory.' } },
      jett_rao:        { title: '[Extreme] Cataclysm Rush', mutator: 'overcharged_grid', objective: { id: 'win_by_r10', label: 'Win by Round 10' }, parRounds: 9, lesson: 'Omega Behemoth locks Reactions—never clump in a 2×2 square.', quotes: { start: 'Cataclysm Core primed—no reactions allowed!', lowHp: 'Core unstable!', win: 'Vaporized!', lose: 'You spread out just in time!' } },
      gen_malakor:     { title: '[Extreme] Gatekeeper: Overclock Command', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Extreme Tier 4 Boss: unlocks Overclock Forge on clear.', quotes: { start: 'Witness twin Overclocked titans!', lowHp: 'Command deck breached!', win: 'Crushed by pure action economy.', lose: 'Overclock Forge is yours.' } },
      // Extreme Act III — Apex Mastery Trials
      archon_sterling: { title: '[Extreme] Prism Artillery', mutator: 'telepastorm', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Refraction Catch protects Archon’s Range 3 artillery duels.', quotes: { start: 'My artillery trades favorably at every range.', lowHp: 'Battery compromised!', win: 'Supremacy from afar.', lose: 'You closed the range cleanly.' } },
      vespera_null:    { title: '[Extreme] Reaction Blackout', mutator: 'low_energy', objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' }, parRounds: 12, lesson: 'Cataclysm Core shuts off Defend and Refraction Catch in the same turn.', quotes: { start: 'Your reactions are offline.', lowHp: 'Impressive anticipation.', win: 'Silent blackout.', lose: 'You read the blackout turn.' } },
      krag_thorne:     { title: '[Extreme] Unmovable Colossus', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Use Sunder Plating and Cataclysm Core true damage against Krag.', quotes: { start: 'Anchored, armored, and ready to crush.', lowHp: 'True damage… clever!', win: 'Unshakable.', lose: 'You cracked the colossus.' } },
      riven_soren:     { title: '[Extreme] Shredder Swarm', mutator: 'blitz_duel', objective: { id: 'win_by_r11', label: 'Win by Round 11' }, parRounds: 10, lesson: 'Orbit Shredder + Rampart Carrier overwhelm unguarded lanes.', quotes: { start: 'Every strike strips your Orbit!', lowHp: 'Hive scattered!', win: 'Drowned in shrapnel.', lose: 'Surgical swarm control.' } },
      gt_lyra:         { title: '[Extreme] Gatekeeper: Polarity Fleet', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Tier 5 Boss: unlocks Orbit Shredder on clear.', quotes: { start: 'Your Orbit belongs to my Shredders.', lowHp: 'Fleet destabilized!', win: 'Grand fleet dominance.', lose: 'Orbit Shredder unlocked.' } },
      sable_vane:      { title: '[Extreme] Vortex Maelstrom', mutator: 'blitz_duel', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Event Horizon pulls targets into Vortex Cruiser’s Gyro Sweep.', quotes: { start: 'Pulled in, spun out, erased.', lowHp: 'Maelstrom dissipating…', win: 'Total positional chaos.', lose: 'You broke the combo.' } },
      moros_krell:     { title: '[Extreme] Void Drain', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Siphon Mote + Orbit Shredder + Apex create maximum resource lock.', quotes: { start: 'No EP. No Orbit. No escape.', lowHp: 'Still standing?!', win: 'Drained to zero.', lose: 'Unbelievable resource mastery.' } },
      echo_9:          { title: '[Extreme] Singularity Matrix', mutator: 'telepastorm', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Mag Warden breaks Echo-9’s Event Horizon pull loops.', quotes: { start: 'Gravitational convergence at 100%.', lowHp: 'Anchor interference detected.', win: 'Convergence complete.', lose: 'Singularity neutralized.' } },
      marshal_kaine:   { title: '[Extreme] Gatekeeper: Vortex Dread', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Tier 6 Boss: unlocks Vortex Cruiser on clear.', quotes: { start: 'Every pivot is a death sentence.', lowHp: 'Hull breach on the cruiser!', win: 'Swept off the grid.', lose: 'Vortex Cruiser schematics granted.' } },
      // Extreme Act IV — Singularity & Omega Finale
      aurelius_prime:  { title: '[Extreme] Apex Harmony', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Full 36-card synergy across all 3 batches.', quotes: { start: 'Every era of TelepaDUELS in one flawless deck.', lowHp: 'An unforgettable duel!', win: 'Perfection crowned.', lose: 'Truly worthy of the finale.' } },
      lady_isolde:     { title: '[Extreme] Crown Singularity', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Isolde pairs Astral Citadel with Singularity Ark and Prism Intercept.', quotes: { start: 'The entire board bends to the Crown.', lowHp: 'My singularity falters!', win: 'Eternal reign.', lose: 'You have dethroned the Crown.' } },
      apex_vector:     { title: '[Extreme] Omega Velocity', mutator: 'overcharged_grid', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Overclock Forge + Omega Behemoth close games in 2 turns if unchecked.', quotes: { start: 'Zero-action acceleration into Cataclysm Core.', lowHp: 'Critical system failure!', win: 'Maximum velocity achieved.', lose: 'Optimal counter-execution.' } },
      sovereign_zero:  { title: '[Extreme] Gatekeeper: Event Horizon', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Tier 7 Boss: unlocks Singularity Ark on clear.', quotes: { start: 'Cross the Event Horizon if you dare.', lowHp: 'Gravity core ruptured!', win: 'Consumed by the Ark.', lose: 'Singularity Ark unlocked. One foe remains.' } },
      telepa_architect:{ title: '[Extreme] Finale: Omega Singularity', mutator: 'telepastorm', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Extreme Final Boss: unlocks Omega Behemoth & Extreme Conqueror Badge!', quotes: { start: 'All 36 blueprints. All 3 eras. Prove your mastery.', lowHp: 'Impossible… you solved the Omega protocol!', win: 'The Singularity endures.', lose: 'Omega Behemoth and the Extreme Conqueror title are yours, Legend.' } },
      // Extreme Elite Roster (Grandmaster & Final Boss — 16 Unique Opponents)
      solaris_monarch: { title: '[Extreme] Solar Dive', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 12, lesson: 'Guard your Hero’s diagonal tiles against Solaris’s dives.', quotes: { start: 'Feel the heat of a Grandmaster dive.', lowHp: 'Corona destabilizing!', win: 'Eclipsed.', lose: 'Brilliant Hero protection.' } },
      aegis_valerian:  { title: '[Extreme] Royal Bastion', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Out-position Valerian’s shields to force unfavorable trades.', quotes: { start: 'The Crown yields to no one.', lowHp: 'Shield line faltering!', win: 'Majestic defense.', lose: 'You dethroned the bastion.' } },
      kronos_engine:   { title: '[Extreme] Clockwork Tempo', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Disrupt Kronos’s blueprint engine before late rounds spiral.', quotes: { start: 'Every tick brings your defeat closer.', lowHp: 'Gear teeth slipping.', win: 'Right on schedule.', lose: 'You broke the clock.' } },
      phantom_meridian:{ title: '[Extreme] Gatekeeper: Ghost Drain', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Rank 1 Boss: unlocks Prism Intercept & Grav-Puller!', quotes: { start: 'Zero EP, zero mercy.', lowHp: 'Signal fading…', win: 'Erased in silence.', lose: 'Prism Intercept and Grav-Puller unlocked.' } },
      lattice_prime:   { title: '[Extreme] Vector Lattice', mutator: 'telepastorm', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Control center lanes to shut down Lattice Prime’s flanking.', quotes: { start: 'Every lane converges on your Hero.', lowHp: 'Vector desync!', win: 'Optimal geometry.', lose: 'Clean lane control.' } },
      bastion_omega:   { title: '[Extreme] Omega Blueprint', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 13, lesson: 'Prioritize removing key synergy pieces before they stack.', quotes: { start: 'Maximum blueprint efficiency engaged.', lowHp: 'Core architecture damaged!', win: 'Perfected.', lose: 'Ruthless target priority.' } },
      hive_sovereign:  { title: '[Extreme] Sovereign Swarm', mutator: 'blitz_duel', objective: { id: 'win_by_r12', label: 'Win by Round 12' }, parRounds: 11, lesson: 'Deny Orbit tempo while clearing fragile swarm units.', quotes: { start: 'We are infinite across the grid.', lowHp: 'Hive core exposed!', win: 'Consumed by the swarm.', lose: 'Supreme board control.' } },
      gm_celestia:     { title: '[Extreme] Gatekeeper: Starlight Arc', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Rank 2 Boss: unlocks Mag Warden, Overclock Forge & Sovereign!', quotes: { start: 'Measure every square before you step.', lowHp: 'Starlight dimming!', win: 'Precision reigns supreme.', lose: 'Mag Warden & Overclock Forge unlocked.' } },
      apex_helios:     { title: '[Extreme] Helios Ascendant', mutator: 'overcharged_grid', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 13, lesson: 'Match Helios’s EP discipline and punish exposed pushes.', quotes: { start: 'Welcome to the Apex tier.', lowHp: 'Solar core unstable!', win: 'Ascendant victory.', lose: 'A worthy challenger.' } },
      apex_nemesis:    { title: '[Extreme] Nemesis Flanking', mutator: 'telepastorm', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Cover edge tiles so Nemesis cannot sneak Red stone lines.', quotes: { start: 'Your blind spots are my playground.', lowHp: 'Counter-read confirmed!', win: 'Flanked to zero.', lose: 'You predicted every angle.' } },
      apex_colossus:   { title: '[Extreme] Dreadnought Line', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Chip away at Colossus’s economy and avoid straight-on trades.', quotes: { start: 'Stand aside or be flattened.', lowHp: 'Heavy hull breached!', win: 'Total dominance.', lose: 'Legendary giant-slaying.' } },
      apex_nyx:        { title: '[Extreme] Gatekeeper: Eternal Night', mutator: 'low_energy', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 14, lesson: 'Extreme Rank 3 Boss: unlocks Orbit Shredder & Vortex Cruiser!', quotes: { start: 'One mistake ends the duel.', lowHp: 'Dawn breaking…', win: 'Claimed by night.', lose: 'Orbit Shredder & Vortex Cruiser unlocked.' } },
      apex_bulwark:    { title: '[Extreme] Sovereign Shield', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Break through patiently without exhausting your Energy Bank.', quotes: { start: 'Unshaken across a thousand duels.', lowHp: 'The shield cracks!', win: 'Unbroken reign.', lose: 'Masterful attrition play.' } },
      apex_aegis:      { title: '[Extreme] Aegis Singularity', mutator: 'iron_frontline', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Force trades away from Aegis’s defensive aura tiles.', quotes: { start: 'An impenetrable gravity fortress.', lowHp: 'Singularity destabilizing!', win: 'Eternal defense.', lose: 'Extraordinary tactical execution.' } },
      apex_legion:     { title: '[Extreme] Legion Prime', mutator: 'blitz_duel', objective: { id: 'win_by_r13', label: 'Win by Round 13' }, parRounds: 12, lesson: 'Shutdown Legion’s tempo spikes before reinforcements pile up.', quotes: { start: 'Every tile belongs to the Legion.', lowHp: 'Legion wavering!', win: 'Inevitability.', lose: 'You outlasted the tide.' } },
      omega_architect: { title: '[Extreme] Finale: Omega Architect', mutator: 'telepastorm', objective: { id: 'hp_gte_8', label: 'Win with ≥ 8 HP' }, parRounds: 15, lesson: 'Extreme Final Boss: unlocks Singularity Ark, Omega Behemoth & Extreme Conqueror!', quotes: { start: 'All 64 duelists stand behind me. Prove you are the Legend.', lowHp: 'Unbelievable… you solved the Omega finale!', win: 'The Omega Circuit remains unbroken.', lose: 'Omega Behemoth and the Extreme Conqueror title are yours, Legend.' } }
    };

    function getCampaignActForTier(tierId) {
      return CAMPAIGN_ACTS.find(a => a.tiers.includes(tierId)) || CAMPAIGN_ACTS[0];
    }

    function getCampaignScenario(personalityId, difficulty = 'normal') {
      const table = (difficulty === 'extreme' && typeof CAMPAIGN_SCENARIOS_EXTREME !== 'undefined')
        ? CAMPAIGN_SCENARIOS_EXTREME
        : (difficulty === 'hard' ? CAMPAIGN_SCENARIOS_HARD : CAMPAIGN_SCENARIOS);
      const base = (personalityId && (table[personalityId] || CAMPAIGN_SCENARIOS[personalityId])) ? (table[personalityId] || CAMPAIGN_SCENARIOS[personalityId]) : null;
      if (!base) {
        return {
          title: 'Arena Duel',
          mutator: CAMPAIGN_MUTATORS.standard,
          objective: { id: 'hp_gte_10', label: 'Win with ≥ 10 HP' },
          parRounds: 12,
          lesson: 'Play to your deck’s tempo and control the center.',
          quotes: { start: 'Show me what you’ve got!', lowHp: 'This is getting intense!', win: 'Good match.', lose: 'Well played!' }
        };
      }
      return {
        ...base,
        mutator: CAMPAIGN_MUTATORS[base.mutator] || CAMPAIGN_MUTATORS.standard
      };
    }

    function applyCampaignScenarioMutator(gameState, scenario) {
      if (!gameState || !scenario || !scenario.mutator) return;
      const mid = scenario.mutator.id;
      const p1 = gameState.players && gameState.players[1];
      const p2 = gameState.players && gameState.players[2];
      if (!p1 || !p2) return;
      if (mid === 'overcharged_grid') {
        p1.regen = Math.min(6, (p1.regen || 0) + 1);
        p2.regen = Math.min(6, (p2.regen || 0) + 1);
        p1.energyPool = Math.min(18, (p1.energyPool || 0) + 3);
        p2.energyPool = Math.min(18, (p2.energyPool || 0) + 3);
      } else if (mid === 'telepastorm') {
        gameState.nodes['3,2'] = { type: 'red', owner: 0 };
      } else if (mid === 'low_energy') {
        p1.energyBank = Math.max(4, (p1.energyBank || 0) - 2);
        p2.energyBank = Math.max(4, (p2.energyBank || 0) - 2);
      } else if (mid === 'iron_frontline') {
        p2.hp = 25;
      } else if (mid === 'blitz_duel') {
        p1.stonePool = (p1.stonePool || 0) + 2;
        p2.stonePool = (p2.stonePool || 0) + 2;
      }
    }

    function evaluateCampaignObjective(scenario, gameState) {
      if (!scenario || !scenario.objective || !gameState || !gameState.players || !gameState.players[1]) return false;
      const p1 = gameState.players[1];
      const r = Number(gameState.round || 1);
      switch (scenario.objective.id) {
        case 'hp_gte_12': return (p1.hp || 0) >= 12;
        case 'hp_gte_10': return (p1.hp || 0) >= 10;
        case 'hp_gte_8': return (p1.hp || 0) >= 8;
        case 'win_by_r10': return r <= 10;
        case 'win_by_r11': return r <= 11;
        case 'win_by_r12': return r <= 12;
        case 'win_by_r13': return r <= 13;
        default: return (p1.hp || 0) >= 10;
      }
    }

    const LadderManager = (() => {
      const CAMPAIGN_TIERS = [
        { idx: 0, id: 'easy', name: 'Rank 1: Initiate', baseTier: 'Easy AI', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 1, id: 'medium', name: 'Rank 2: Adept', baseTier: 'Medium AI', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 2, id: 'hard', name: 'Rank 3: Vanguard', baseTier: 'Hard AI', rivalsNeeded: 4, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 3, id: 'extreme', name: 'Rank 4: Tactician', baseTier: 'Extreme AI', rivalsNeeded: 4, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 4, id: 'master', name: 'Rank 5: Master', baseTier: 'Master AI', rivalsNeeded: 4, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 5, id: 'masochist', name: 'Rank 6: Overlord', baseTier: 'Masochist AI', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 6, id: 'grandmaster', name: 'Rank 7: Grandmaster', baseTier: 'Grandmaster AI', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1 },
        { idx: 7, id: 'final_boss', name: 'Rank 8: Secret Apex', baseTier: 'Final Boss', rivalsNeeded: 0, gateFormat: '1 Win', gateBestOf: 1 }
      ];

      const CAMPAIGN_TIERS_HARD = [
        { idx: 0, id: 'hard_r1', name: 'Rank 1: Master Vanguard', baseTier: 'Master AI', color: 'rose', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['vanguard_kestrel', 'citadel_brennan', 'hex_marlowe'], gatekeeperId: 'iron_valkyrie', desc: 'Elite Master challengers guarding Pulse Relay & Siphon Mote schematics.' },
        { idx: 1, id: 'hard_r2', name: 'Rank 2: Master Citadel', baseTier: 'Master AI', color: 'fuchsia', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['siege_dax', 'wraith_sato', 'brood_vespa'], gatekeeperId: 'master_orion', desc: 'Deep-search Master specialists guarding Relay Beacon & Null Beacon.' },
        { idx: 2, id: 'hard_r3', name: 'Rank 3: Overlord Crucible', baseTier: 'Masochist AI', color: 'amber', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['obsidian_kane', 'razor_talia', 'null_seraph'], gatekeeperId: 'anubis_grid', desc: 'Relentless Overlord duelists guarding Pulse Medic & Bastion Breaker.' },
        { idx: 3, id: 'hard_r4', name: 'Rank 4: Overlord Finale', baseTier: 'Masochist AI', color: 'rose', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['cinder_forge', 'echo_shrike', 'kaleidoscope_ix'], gatekeeperId: 'warden_erebus', desc: 'Hard Circuit finale. Unlocks Carriers & Extreme Campaign!' }
      ];

      const CAMPAIGN_TIERS_EXTREME = [
        { idx: 0, id: 'ext_r1', name: 'Rank 1: Grandmaster Ascent', baseTier: 'Grandmaster AI', color: 'emerald', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['solaris_monarch', 'aegis_valerian', 'kronos_engine'], gatekeeperId: 'phantom_meridian', desc: 'Elite Grandmasters guarding Prism Intercept & Grav-Puller.' },
        { idx: 1, id: 'ext_r2', name: 'Rank 2: Grandmaster Throne', baseTier: 'Grandmaster AI', color: 'cyan', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['lattice_prime', 'bastion_omega', 'hive_sovereign'], gatekeeperId: 'gm_celestia', desc: 'Grandmaster apex strategists guarding Mag Warden & Overclock Forge.' },
        { idx: 2, id: 'ext_r3', name: 'Rank 3: Apex Gauntlet', baseTier: 'Final Boss', color: 'amber', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['apex_helios', 'apex_nemesis', 'apex_colossus'], gatekeeperId: 'apex_nyx', desc: 'Final Boss gauntlet guarding Orbit Shredder & Vortex Cruiser.' },
        { idx: 3, id: 'ext_r4', name: 'Rank 4: Omega Finale', baseTier: 'Final Boss', color: 'rose', rivalsNeeded: 3, gateFormat: '1 Win', gateBestOf: 1, rivalIds: ['apex_bulwark', 'apex_aegis', 'apex_legion'], gatekeeperId: 'omega_architect', desc: 'Ultimate showdown for Omega Behemoth & Extreme Conqueror!' }
      ];

      const getCampaignTiers = (diff = 'normal') => {
        if (diff === 'hard') return CAMPAIGN_TIERS_HARD;
        if (diff === 'extreme') return CAMPAIGN_TIERS_EXTREME;
        return CAMPAIGN_TIERS;
      };

      const getCampaignRivalsForTier = (tierId, diff = 'normal') => {
        if (diff === 'hard' || diff === 'extreme') {
          const tiers = getCampaignTiers(diff);
          const tDef = tiers.find(t => t.id === tierId);
          if (tDef && Array.isArray(tDef.rivalIds)) {
            return tDef.rivalIds.map(id => getPersonalityById(id)).filter(Boolean);
          }
          return [];
        }
        return getRivalsForTier(tierId);
      };

      const getCampaignGatekeeperForTier = (tierId, diff = 'normal') => {
        if (diff === 'hard' || diff === 'extreme') {
          const tiers = getCampaignTiers(diff);
          const tDef = tiers.find(t => t.id === tierId);
          if (tDef && tDef.gatekeeperId) {
            return getPersonalityById(tDef.gatekeeperId) || null;
          }
          return null;
        }
        return getGatekeeperForTier(tierId);
      };

      const TOURNAMENT_REGISTRY = {
        tier1: { id: 'tier1', name: 'Classic Cup', tierLabel: 'Tier 1', pools: ['easy', 'medium'], qfBestOf: 1, sfBestOf: 1, finalBestOf: 1, nextTier: 'tier2' },
        tier2: { id: 'tier2', name: 'Vanguard Relay Circuit', tierLabel: 'Tier 2', pools: ['hard', 'extreme'], qfBestOf: 1, sfBestOf: 1, finalBestOf: 1, nextTier: 'tier3' },
        tier3: { id: 'tier3', name: 'Apex Grandmaster Championship', tierLabel: 'Tier 3', pools: ['master', 'masochist', 'grandmaster'], qfBestOf: 1, sfBestOf: 1, finalBestOf: 1, nextTier: null }
      };

      const TIER_POWER = { easy: 1, medium: 2, hard: 3, extreme: 4, master: 5, masochist: 6, grandmaster: 7, final_boss: 8, alphatron: 9 };

      const shuffleArr = (arr) => {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };

      const getCampaignBranch = (prog, diff = null) => {
        const d = diff || (prog && prog.campaign && prog.campaign.difficulty) || 'normal';
        if (d === 'hard') {
          if (!prog.campaign.hard) prog.campaign.hard = { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} };
          return prog.campaign.hard;
        }
        if (d === 'extreme') {
          if (!prog.campaign.extreme) prog.campaign.extreme = { unlockedTierIdx: 0, selectedTierIdx: 0, completedTiers: [], defeatedRivals: {}, gatekeeperWins: {}, missionStars: {}, actChests: {} };
          return prog.campaign.extreme;
        }
        return prog.campaign;
      };

      const getCampaignNextOpponent = (prog, tierIdx, diff = null) => {
        const d = diff || (prog && prog.campaign && prog.campaign.difficulty) || 'normal';
        const branch = getCampaignBranch(prog, d);
        const tiers = getCampaignTiers(d);
        const tDef = tiers[tierIdx] || tiers[0];
        const tierRivals = getCampaignRivalsForTier(tDef.id, d);
        const defeated = (branch.defeatedRivals && branch.defeatedRivals[tDef.id]) || [];
        const remaining = tierRivals.filter(r => !defeated.includes(r.id));
        const gk = getCampaignGatekeeperForTier(tDef.id, d);
        if (remaining.length > 0) {
          return { opp: remaining[0], isGatekeeper: false, bestOf: 1, tDef };
        }
        return { opp: gk, isGatekeeper: true, bestOf: 1, tDef };
      };

      const startCampaignMatch = (slotId = SaveManager.getActiveSlot(), tierIdx = null, specificOppId = null, difficulty = null) => {
        const prog = SaveManager.getSlotProgression(slotId);
        const diff = difficulty || (prog.campaign && prog.campaign.difficulty) || 'normal';
        if (diff === 'hard' && !(prog.campaign.completedTiers || []).includes('final_boss')) {
          return { ok: false, error: 'Clear Normal Rank 8 to unlock Hard Campaign.' };
        }
        if (diff === 'extreme' && !((prog.campaign.hard && prog.campaign.hard.completedTiers) || []).some(id => id === 'hard_r4' || id === 'final_boss')) {
          return { ok: false, error: 'Clear Hard Rank 4 to unlock Extreme Campaign.' };
        }
        const branch = getCampaignBranch(prog, diff);
        const tiers = getCampaignTiers(diff);
        const idx = tierIdx !== null ? tierIdx : (branch.selectedTierIdx || 0);
        if (idx > branch.unlockedTierIdx) return { ok: false, error: 'Rank is locked.' };
        const tDef = tiers[idx] || tiers[0];
        let oppInfo = getCampaignNextOpponent(prog, idx, diff);
        if (specificOppId) {
          const tierRivals = getCampaignRivalsForTier(tDef.id, diff);
          const gk = getCampaignGatekeeperForTier(tDef.id, diff);
          const inTier = tierRivals.some(r => r.id === specificOppId) || (gk && gk.id === specificOppId);
          if (!inTier) return { ok: false, error: 'Opponent does not belong to this rank.' };
          const curCompleted = (branch.completedTiers || []).includes(tDef.id);
          const defeatedList = (branch.defeatedRivals && branch.defeatedRivals[tDef.id]) || [];
          const isNextOpp = !!(oppInfo && oppInfo.opp && oppInfo.opp.id === specificOppId);
          if (!curCompleted && !defeatedList.includes(specificOppId) && !isNextOpp) {
            return { ok: false, error: 'Defeat earlier opponents in this rank first.' };
          }
          const found = getPersonalityById(specificOppId);
          const isGkMatch = !!(gk && gk.id === specificOppId);
          if (found) oppInfo = { opp: found, isGatekeeper: isGkMatch, bestOf: 1, tDef };
        }
        if (!oppInfo.opp) return { ok: false, error: 'No opponent available.' };
        const scenario = getCampaignScenario(oppInfo.opp.id, diff);
        const ladderCtx = {
          kind: 'campaign',
          difficulty: diff,
          slotId,
          tierIdx: idx,
          tierId: tDef.id,
          tierName: diff !== 'normal' ? `[${diff.toUpperCase()}] ${tDef.name}` : tDef.name,
          personalityId: oppInfo.opp.id,
          oppName: oppInfo.opp.name,
          archetype: oppInfo.opp.archetype,
          isGatekeeper: oppInfo.isGatekeeper,
          scenario,
          bestOf: 1,
          playerWins: 0,
          aiWins: 0,
          gameNum: 1
        };
        if (!EngineBridge.headless) {
          document.getElementById('startMenuOverlay')?.classList.add('hidden');
          document.getElementById('quitOverlay')?.classList.add('hidden');
          if (typeof closeModal === 'function') closeModal();
        }
        initGame(true, oppInfo.opp.tier, false, 'hard', oppInfo.opp.tier, { 2: oppInfo.opp });
        G.ladder = ladderCtx;
        if (typeof BGM !== 'undefined' && BGM.syncBattleTrack) BGM.syncBattleTrack();
        applyCampaignScenarioMutator(G, scenario);
        if (typeof addLog === 'function') {
          if (oppInfo.isGatekeeper) {
            addLog(`BOSS ENTRY — ${oppInfo.opp.name} (${scenario.title})`, 'text-amber-300 font-bold');
          } else {
            addLog(`Mission: ${scenario.title} • Mutator: ${scenario.mutator.label}`, 'text-cyan-300 font-bold');
          }
          addLog(`Objective: ${scenario.objective.label} • Par: ≤ ${scenario.parRounds}R`, 'text-emerald-300');
          if (scenario.quotes && scenario.quotes.start) {
            addLog(`${oppInfo.opp.name}: "${scenario.quotes.start}"`, 'text-purple-200 italic');
          }
        }
        if (!EngineBridge.headless) {
          document.getElementById('startMenuOverlay')?.classList.add('hidden');
          document.getElementById('quitOverlay')?.classList.add('hidden');
          syncLadderBanner();
          if (typeof render === 'function') render();
          if (typeof showToast === 'function' && scenario.quotes && scenario.quotes.start) {
            showToast(`${oppInfo.opp.name}: "${scenario.quotes.start}"`, oppInfo.isGatekeeper ? 'warn' : 'info');
          }
        }
        return { ok: true, ladder: ladderCtx };
      };

      const draftTournament = (slotId = SaveManager.getActiveSlot(), tierId = 'tier1') => {
        const prog = SaveManager.getSlotProgression(slotId);
        if (!prog.tournaments.unlockedTiers.includes(tierId)) {
          return { ok: false, error: 'Tournament tier is locked.' };
        }
        const reg = TOURNAMENT_REGISTRY[tierId] || TOURNAMENT_REGISTRY.tier1;
        const pool = getAllAvailablePersonalities().filter(p => reg.pools.includes(p.tier));
        const picked = shuffleArr(pool).slice(0, 7);
        while (picked.length < 7 && pool.length > 0) {
          picked.push(pool[picked.length % pool.length]);
        }
        const bracket = {
          tierId,
          tierName: reg.name,
          roundIdx: 0, // 0=QF, 1=SF, 2=Final
          status: 'active', // active | champion | eliminated
          qf: [
            { id: 'qf1', p1: 'PLAYER', p2: picked[0].id, p1Wins: 0, p2Wins: 0, bestOf: reg.qfBestOf, winner: null },
            { id: 'qf2', p1: picked[1].id, p2: picked[2].id, p1Wins: 0, p2Wins: 0, bestOf: reg.qfBestOf, winner: null },
            { id: 'qf3', p1: picked[3].id, p2: picked[4].id, p1Wins: 0, p2Wins: 0, bestOf: reg.qfBestOf, winner: null },
            { id: 'qf4', p1: picked[5].id, p2: picked[6].id, p1Wins: 0, p2Wins: 0, bestOf: reg.qfBestOf, winner: null }
          ],
          sf: [
            { id: 'sf1', p1: null, p2: null, p1Wins: 0, p2Wins: 0, bestOf: reg.sfBestOf, winner: null },
            { id: 'sf2', p1: null, p2: null, p1Wins: 0, p2Wins: 0, bestOf: reg.sfBestOf, winner: null }
          ],
          final: { id: 'final', p1: null, p2: null, p1Wins: 0, p2Wins: 0, bestOf: reg.finalBestOf, winner: null }
        };
        prog.tournaments.selectedTierId = tierId;
        prog.tournaments.activeBracket = bracket;
        SaveManager.saveSlotProgression(slotId, prog);
        return { ok: true, bracket };
      };

      const simulateBotMatchup = (id1, id2, bestOf = 1) => {
        const b1 = getPersonalityById(id1);
        const b2 = getPersonalityById(id2);
        const p1 = (b1 ? (TIER_POWER[b1.tier] || 1) : 1) + Math.random() * 1.8;
        const p2 = (b2 ? (TIER_POWER[b2.tier] || 1) : 1) + Math.random() * 1.8;
        const need = Math.ceil(bestOf / 2);
        let w1 = 0, w2 = 0;
        while (w1 < need && w2 < need) {
          if (p1 + (Math.random() - 0.5) * 2.2 >= p2) w1++;
          else w2++;
        }
        return { winner: w1 >= need ? id1 : id2, p1Wins: w1, p2Wins: w2 };
      };

      const getPlayerBracketMatch = (bracket) => {
        if (!bracket || bracket.status !== 'active') return null;
        if (bracket.roundIdx === 0) return { roundName: 'Quarterfinal', match: bracket.qf[0] };
        if (bracket.roundIdx === 1) return { roundName: 'Semifinal', match: bracket.sf[0] };
        if (bracket.roundIdx === 2) return { roundName: 'Championship Final', match: bracket.final };
        return null;
      };

      const startNextTournamentMatch = (slotId = SaveManager.getActiveSlot()) => {
        const prog = SaveManager.getSlotProgression(slotId);
        let bracket = prog.tournaments.activeBracket;
        if (!bracket || bracket.status !== 'active') {
          const drafted = draftTournament(slotId, prog.tournaments.selectedTierId || 'tier1');
          if (!drafted.ok) return drafted;
          bracket = drafted.bracket;
        }
        const cur = getPlayerBracketMatch(bracket);
        if (!cur || !cur.match) return { ok: false, error: 'No active tournament match.' };
        const oppId = cur.match.p1 === 'PLAYER' ? cur.match.p2 : cur.match.p1;
        const opp = getPersonalityById(oppId);
        if (!opp) return { ok: false, error: 'Opponent not found.' };
        cur.match.bestOf = 1;
        const ladderCtx = {
          kind: 'tournament',
          slotId,
          tierId: bracket.tierId,
          tierName: bracket.tierName,
          roundIdx: bracket.roundIdx,
          roundName: cur.roundName,
          matchId: cur.match.id,
          personalityId: opp.id,
          oppName: opp.name,
          archetype: opp.archetype,
          bestOf: 1,
          playerWins: 0,
          aiWins: 0,
          gameNum: 1
        };
        initGame(true, opp.tier, false, 'hard', opp.tier, { 2: opp });
        G.ladder = ladderCtx;
        if (!EngineBridge.headless) {
          document.getElementById('startMenuOverlay').classList.add('hidden');
          syncLadderBanner();
        }
        return { ok: true, ladder: ladderCtx };
      };

      const recordMatchOutcome = (winnerPid, state = G) => {
        if (!state || !state.ladder || state.ladder._recorded) return null;
        state.ladder._recorded = true;
        const ld = state.ladder;
        const slotId = ld.slotId || SaveManager.getActiveSlot();
        const prog = SaveManager.getSlotProgression(slotId);
        const playerWonGame = winnerPid === 1;

        if (ld.kind === 'campaign') {
          if (playerWonGame) ld.playerWins = 1;
          else ld.aiWins = 1;
          const seriesOver = true;
          let unlockedNextRank = false;

          const campBranch = getCampaignBranch(prog, ld.difficulty || 'normal');
          if (!campBranch.defeatedRivals) campBranch.defeatedRivals = {};
          if (!campBranch.gatekeeperWins) campBranch.gatekeeperWins = {};
          if (!Array.isArray(campBranch.completedTiers)) campBranch.completedTiers = [];
          if (!ld.isGatekeeper) {
            if (playerWonGame) {
              if (!campBranch.defeatedRivals[ld.tierId]) campBranch.defeatedRivals[ld.tierId] = [];
              if (!campBranch.defeatedRivals[ld.tierId].includes(ld.personalityId)) {
                campBranch.defeatedRivals[ld.tierId].push(ld.personalityId);
              }
            }
          } else {
            if (!campBranch.gatekeeperWins[ld.tierId]) {
              campBranch.gatekeeperWins[ld.tierId] = { playerWins: 0, aiWins: 0 };
            }
            if (playerWonGame) {
              campBranch.gatekeeperWins[ld.tierId].playerWins += 1;
              if (!campBranch.completedTiers.includes(ld.tierId)) {
                campBranch.completedTiers.push(ld.tierId);
              }
              if (ld.tierIdx + 1 > campBranch.unlockedTierIdx && ld.tierIdx + 1 < getCampaignTiers(ld.difficulty || 'normal').length) {
                campBranch.unlockedTierIdx = ld.tierIdx + 1;
                campBranch.selectedTierIdx = ld.tierIdx + 1;
                unlockedNextRank = true;
              }
            } else if (winnerPid !== 0) {
              campBranch.gatekeeperWins[ld.tierId].aiWins += 1;
            }
          }
          if (!campBranch.missionStars || typeof campBranch.missionStars !== 'object') campBranch.missionStars = {};
          if (!campBranch.missionObjCleared || typeof campBranch.missionObjCleared !== 'object') campBranch.missionObjCleared = {};
          if (!campBranch.missionParCleared || typeof campBranch.missionParCleared !== 'object') campBranch.missionParCleared = {};
          if (!campBranch.actChests || typeof campBranch.actChests !== 'object') campBranch.actChests = {};
          let earnedStars = 0;
          let masteryBonusStars = 0;
          let actChestStars = 0;
          let actChestLabel = null;
          const sc = ld.scenario || getCampaignScenario(ld.personalityId);
          if (playerWonGame) {
            earnedStars = 1;
            const objMet = evaluateCampaignObjective(sc, state);
            const parMet = Number(state.round || 99) <= Number(sc.parRounds || 12);
            const prev = Number(campBranch.missionStars[ld.personalityId] || 0);
            // Backfill legacy 3-star clears so existing saves don't double-claim
            const alreadyObj = !!campBranch.missionObjCleared[ld.personalityId] || prev >= 3;
            const alreadyPar = !!campBranch.missionParCleared[ld.personalityId] || prev >= 3;
            if (objMet) {
              earnedStars++;
              if (!alreadyObj) {
                campBranch.missionObjCleared[ld.personalityId] = true;
                masteryBonusStars += 1;
              }
            }
            if (parMet) {
              earnedStars++;
              if (!alreadyPar) {
                campBranch.missionParCleared[ld.personalityId] = true;
                masteryBonusStars += 1;
              }
            }
            if (earnedStars > prev) campBranch.missionStars[ld.personalityId] = earnedStars;

            // Act Completion Chest when finishing the final Gatekeeper of an Act
            const actDef = getCampaignActForTier(ld.tierId);
            if (ld.isGatekeeper && actDef && actDef.tiers[actDef.tiers.length - 1] === ld.tierId && !campBranch.actChests[actDef.id]) {
              campBranch.actChests[actDef.id] = true;
              actChestStars = 5;
              actChestLabel = `${actDef.label} Chest`;
            }
          }
          if (typeof addLog === 'function' && sc && sc.quotes) {
            const q = playerWonGame ? sc.quotes.lose : sc.quotes.win;
            if (q) addLog(`${ld.oppName}: "${q}"`, 'text-purple-200 italic');
          }
          const nextOppInfo = getCampaignNextOpponent(prog, ld.tierIdx, ld.difficulty);
          const hasNextInTier = !ld.isGatekeeper && playerWonGame && !!nextOppInfo.opp;
          SaveManager.saveSlotProgression(slotId, prog);
          SaveManager.deleteMatchSave(slotId, 'campaign');
          return {
            kind: 'campaign',
            playerWonGame,
            seriesOver,
            seriesWon: playerWonGame,
            unlockedNextRank,
            isGatekeeper: !!ld.isGatekeeper,
            earnedStars,
            masteryBonusStars,
            actChestStars,
            actChestLabel,
            nextOpponentName: hasNextInTier ? nextOppInfo.opp.name : null,
            playerWins: ld.playerWins,
            aiWins: ld.aiWins,
            bestOf: 1
          };
        }

        if (ld.kind === 'tournament') {
          const bracket = prog.tournaments.activeBracket;
          if (!bracket) return null;
          const cur = getPlayerBracketMatch(bracket);
          if (!cur || !cur.match) return null;
          const m = cur.match;
          m.bestOf = 1;
          m.p1Wins = 0;
          m.p2Wins = 0;
          ld.playerWins = 0;
          ld.aiWins = 0;
          if (playerWonGame) {
            if (m.p1 === 'PLAYER') m.p1Wins = 1; else m.p2Wins = 1;
            ld.playerWins = 1;
          } else {
            if (m.p1 === 'PLAYER') m.p2Wins = 1; else m.p1Wins = 1;
            ld.aiWins = 1;
          }
          const need = 1;
          const pWins = m.p1 === 'PLAYER' ? m.p1Wins : m.p2Wins;
          const aWins = m.p1 === 'PLAYER' ? m.p2Wins : m.p1Wins;
          const seriesOver = pWins >= need || aWins >= need;
          let unlockedTier = null;
          let tournamentWon = false;

          if (seriesOver) {
            if (pWins >= need) {
              m.winner = 'PLAYER';
              if (bracket.roundIdx === 0) {
                // Simulate QF2, QF3, QF4
                for (let i = 1; i < 4; i++) {
                  const q = bracket.qf[i];
                  q.bestOf = 1;
                  const sim = simulateBotMatchup(q.p1, q.p2, 1);
                  q.p1Wins = sim.p1Wins; q.p2Wins = sim.p2Wins; q.winner = sim.winner;
                }
                bracket.sf[0].p1 = 'PLAYER';
                bracket.sf[0].p2 = bracket.qf[1].winner;
                bracket.sf[1].p1 = bracket.qf[2].winner;
                bracket.sf[1].p2 = bracket.qf[3].winner;
                bracket.roundIdx = 1;
              } else if (bracket.roundIdx === 1) {
                const s2 = bracket.sf[1];
                s2.bestOf = 1;
                const sim = simulateBotMatchup(s2.p1, s2.p2, 1);
                s2.p1Wins = sim.p1Wins; s2.p2Wins = sim.p2Wins; s2.winner = sim.winner;
                bracket.final.p1 = 'PLAYER';
                bracket.final.p2 = s2.winner;
                bracket.roundIdx = 2;
              } else if (bracket.roundIdx === 2) {
                bracket.status = 'champion';
                tournamentWon = true;
                prog.tournaments.trophies[bracket.tierId] = (prog.tournaments.trophies[bracket.tierId] || 0) + 1;
                const reg = TOURNAMENT_REGISTRY[bracket.tierId];
                if (reg && reg.nextTier && !prog.tournaments.unlockedTiers.includes(reg.nextTier)) {
                  prog.tournaments.unlockedTiers.push(reg.nextTier);
                  unlockedTier = reg.nextTier;
                }
              }
            } else {
              m.winner = m.p1 === 'PLAYER' ? m.p2 : m.p1;
              bracket.status = 'eliminated';
            }
          }
          SaveManager.saveSlotProgression(slotId, prog);
          SaveManager.deleteMatchSave(slotId, 'tournament');
          return { kind: 'tournament', playerWonGame, seriesOver, seriesWon: pWins >= need, tournamentWon, unlockedTier, playerWins: pWins, aiWins: aWins, bestOf: m.bestOf };
        }
        return null;
      };

      return {
        CAMPAIGN_TIERS,
        CAMPAIGN_TIERS_HARD,
        CAMPAIGN_TIERS_EXTREME,
        getCampaignTiers,
        getCampaignRivalsForTier,
        getCampaignGatekeeperForTier,
        TOURNAMENT_REGISTRY,
        getCampaignNextOpponent,
        startCampaignMatch,
        draftTournament,
        simulateBotMatchup,
        getPlayerBracketMatch,
        startNextTournamentMatch,
        recordMatchOutcome
      };
    })();