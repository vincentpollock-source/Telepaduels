    let aiTurnTimer = null;
    let aiWatchdogTimer = null;
    function clearAITimer() {
      if (aiTurnTimer) {
        MatchTimer.clear(aiTurnTimer);
        aiTurnTimer = null;
      }
      if (aiWatchdogTimer) {
        MatchTimer.clear(aiWatchdogTimer);
        aiWatchdogTimer = null;
      }
      MatchTimer.cancelAI();
      if (typeof SimEngine !== 'undefined' && SimEngine && typeof SimEngine.terminateWorker === 'function') {
        SimEngine.terminateWorker();
      }
    }
    const AI_DISPLAY_NAMES = { easy: 'Easy AI', medium: 'Medium AI', hard: 'Hard AI', extreme: 'Extreme AI', master: 'Master AI', grandmaster: 'Grandmaster AI', masochist: 'Masochist AI', final_boss: 'Final Boss', alphatron: 'Alphatron' };

    const AI_ARCHETYPES = {
      ace_pilot: { id: 'ace_pilot', name: 'Ace Pilot', badge: 'Flagship Rider', desc: 'Focuses on a single high-value platform piloted by their Hero.' },
      shield_wall: { id: 'shield_wall', name: 'Shield Wall', badge: 'Line Defender', desc: 'Forms horizontal defensive walls of units across mid-board.' },
      rect_rusher: { id: 'rect_rusher', name: 'Rect Rusher', badge: 'Heavy Blitz', desc: 'Rushes a 2x2/1x2 Rect blueprint early, with a Square/Line fallback.' },
      remote_puppeteer: { id: 'remote_puppeteer', name: 'Remote Puppeteer', badge: 'Long-Range Control', desc: 'Keeps Hero anchored safely back while commanding forward units.' },
      pattern_weaver: { id: 'pattern_weaver', name: 'Pattern Weaver', badge: 'Lane Geometry', desc: 'Builds diagonal/flanking formations to control Telepastone lanes.' },
      iron_turtle: { id: 'iron_turtle', name: 'Iron Turtle', badge: 'Fortress', desc: 'Plays wildly defensively—high DEF, Hero HP, and EP banking.' },
      swarm_commander: { id: 'swarm_commander', name: 'Swarm Commander', badge: 'Board Flood', desc: 'Aims to keep the maximum number of units on the board at all times.' },
      flank_harasser: { id: 'flank_harasser', name: 'Flank', badge: 'Lane Skirmisher', desc: 'Controls outer lanes and applies pressure with angled flanking setups.' },
      duelist_gambler: { id: 'duelist_gambler', name: 'Duelist', badge: 'Duel Specialist', desc: 'Forces high-tempo engagements and leverages flagship positioning to dominate Duels.' },
      telepa_sniper: { id: 'telepa_sniper', name: 'Sniper', badge: 'Lane Geometry', desc: 'Targets multi-lane Telepastone setups and strikes from long range.' },
      orb_reaper: { id: 'orb_reaper', name: 'Orb Control', badge: 'Stone Choke', desc: 'Contests and starves Red Telepastone spawns across key board lanes.' },
      assassin_diver: { id: 'assassin_diver', name: 'Assassin', badge: 'Backline Diver', desc: 'Pressures the opposing Hero with fast, lethal reach and dive lines.' },
      ep_strangler: { id: 'ep_strangler', name: 'EP Control', badge: 'Resource Siege', desc: 'Grinds opponents down through armor, EP denial, and sustained board pressure.' },
      blueprint_architect: { id: 'blueprint_architect', name: 'Architect', badge: 'Tech Ramp', desc: 'Draws and ramps into high-value blueprints early to out-scale slow openings.' }
    };

    // Exclusive to Campaign & Tournament modes (not shown in quick-play VS Computer)
    const AI_PERSONALITIES = [
      // Rank 1: Easy
      { id: 'pip_vance', name: 'Pip "Spark" Vance', tier: 'easy', archetype: 'swarm_commander', blueOrbPolicy: 'eager', isGatekeeper: false, bio: 'Floods the arena with nimble 1-cell scouts.', fsmProfileId: 'pip_vance' },
      { id: 'mira_stone', name: 'Mira Stone', tier: 'easy', archetype: 'shield_wall', blueOrbPolicy: 'eager', isGatekeeper: false, bio: 'Stacks frontline units to protect her Hero.', fsmProfileId: 'mira_stone' },
      { id: 'toby_cruz', name: 'Toby "Two-Step" Cruz', tier: 'easy', archetype: 'ace_pilot', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Rides his favorite platform everywhere.', fsmProfileId: 'toby_cruz' },
      { id: 'sgt_rook', name: 'Sgt. Rook', tier: 'easy', archetype: 'iron_turtle', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Initiate Gatekeeper. Patient, armored, and hard to crack.', fsmProfileId: 'sgt_rook' },
      // Rank 2: Medium
      { id: 'kira_sol', name: 'Kira "Lancer" Sol', tier: 'medium', archetype: 'rect_rusher', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Rushes heavy Rect platforms as soon as EP allows.', fsmProfileId: 'kira_sol' },
      { id: 'dorian_hale', name: 'Dorian Hale', tier: 'medium', archetype: 'remote_puppeteer', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Commands forward drones from the back row.', fsmProfileId: 'dorian_hale' },
      { id: 'nyx_vellum', name: 'Nyx Vellum', tier: 'medium', archetype: 'pattern_weaver', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Weaves diagonal traps around the center node.', fsmProfileId: 'nyx_vellum' },
      { id: 'warden_vale', name: 'Warden Vale', tier: 'medium', archetype: 'shield_wall', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Adept Gatekeeper. Holds an unbreakable mid-board line.', fsmProfileId: 'warden_vale' },
      // Rank 3: Hard
      { id: 'vex_kael', name: 'Vex "The Bastion" Kael', tier: 'hard', archetype: 'orb_reaper', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Builds overlapping walls to choke off Telepastones.', fsmProfileId: 'vex_kael' },
      { id: 'zane_blitz', name: 'Zane Blitz', tier: 'hard', archetype: 'rect_rusher', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Relentless Rect rusher with fast Square fallbacks.', fsmProfileId: 'zane_blitz' },
      { id: 'sora_takahashi', name: 'Sora Takahashi', tier: 'hard', archetype: 'ace_pilot', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Pilots a single deadly flagship with surgical strikes.', fsmProfileId: 'sora_takahashi' },
      { id: 'lyra_mote', name: 'Lyra Mote', tier: 'hard', archetype: 'swarm_commander', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Overwhelms opponents with maximum unit count.', fsmProfileId: 'lyra_mote' },
      { id: 'cmdr_vance', name: 'Commander Vance', tier: 'hard', archetype: 'iron_turtle', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Vanguard Gatekeeper. Punishes overextension.', fsmProfileId: 'cmdr_vance' },
      // Rank 4: Extreme
      { id: 'orin_locke', name: 'Dr. Orin Locke', tier: 'extreme', archetype: 'remote_puppeteer', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Never exposes his Hero while swarming your home row.', fsmProfileId: 'opening_economy' },
      { id: 'cassian_mercer', name: 'Cassian "Grid" Mercer', tier: 'extreme', archetype: 'flank_harasser', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Controls every lane with geometric precision.', fsmProfileId: 'opening_flank' },
      { id: 'helena_cross', name: 'Helena "Aegis" Cross', tier: 'extreme', archetype: 'iron_turtle', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Outlasts aggro decks with fortress defense.', fsmProfileId: 'opening_economy' },
      { id: 'jett_rao', name: 'Jett "Overdrive" Rao', tier: 'extreme', archetype: 'duelist_gambler', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'High-tempo flagship pilot who dominates Duels.', fsmProfileId: 'opening_duel_bait' },
      { id: 'gen_malakor', name: 'General Malakor', tier: 'extreme', archetype: 'rect_rusher', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Tactician Gatekeeper. Crushes boards with twin Rects.', fsmProfileId: 'opening_flank' },
      // Rank 5: Master
      { id: 'archon_sterling', name: 'Archon Sterling', tier: 'master', archetype: 'telepa_sniper', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Master of multi-lane Telepastone geometry.', fsmProfileId: 'opening_red_race' },
      { id: 'vespera_null', name: 'Vespera Null', tier: 'master', archetype: 'assassin_diver', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Ghostly backline controller with lethal reach.', fsmProfileId: 'opening_hero_dive' },
      { id: 'krag_thorne', name: 'Krag "Ironclad" Thorne', tier: 'master', archetype: 'iron_turtle', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Impenetrable defense and ruthless counter-punches.', fsmProfileId: 'opening_economy' },
      { id: 'riven_soren', name: 'Riven "Hive" Soren', tier: 'master', archetype: 'swarm_commander', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Maintains relentless 5+ unit board presence.', fsmProfileId: 'opening_economy' },
      { id: 'gt_lyra', name: 'Grand Tactician Lyra', tier: 'master', archetype: 'ace_pilot', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Master Gatekeeper. Unmatched flagship micro.', fsmProfileId: 'opening_center' },
      // Rank 6: Masochist
      { id: 'sable_vane', name: 'Sable "Entropy" Vane', tier: 'masochist', archetype: 'swarm_commander', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Chaotic board-flood specialist with deep ISMCTS.', fsmProfileId: 'opening_flank' },
      { id: 'moros_krell', name: 'Moros Krell', tier: 'masochist', archetype: 'ep_strangler', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Turns every match into an exhausting siege.', fsmProfileId: 'opening_economy' },
      { id: 'echo_9', name: 'Echo-9', tier: 'masochist', archetype: 'pattern_weaver', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Synthetic prodigy obsessed with symmetrical grids.', fsmProfileId: 'opening_flank' },
      { id: 'marshal_kaine', name: 'Void Marshal Kaine', tier: 'masochist', archetype: 'telepa_sniper', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Overlord Gatekeeper. Strikes from untouchable range.', fsmProfileId: 'opening_red_race' },
      // Rank 7: Grandmaster
      { id: 'aurelius_prime', name: 'Aurelius Prime', tier: 'grandmaster', archetype: 'duelist_gambler', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Apex flagship duelist with near-perfect foresight.', fsmProfileId: 'opening_duel_bait' },
      { id: 'lady_isolde', name: 'Lady Isolde', tier: 'grandmaster', archetype: 'shield_wall', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Chokes the center with an iron phalanx.', fsmProfileId: 'opening_flank' },
      { id: 'apex_vector', name: 'Apex Vector', tier: 'grandmaster', archetype: 'blueprint_architect', blueOrbPolicy: 'none', isGatekeeper: false, bio: 'Speed-techs Rects and punishes any slow start.', fsmProfileId: 'opening_tech_draw' },
      { id: 'sovereign_zero', name: 'Sovereign Zero', tier: 'grandmaster', archetype: 'pattern_weaver', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Grandmaster Gatekeeper. Champion of the circuit.', fsmProfileId: 'opening_center' },
      // Rank 8: Secret Apex
      { id: 'telepa_architect', name: 'The Telepa-Architect', tier: 'final_boss', archetype: 'ace_pilot', blueOrbPolicy: 'none', isGatekeeper: true, bio: 'Secret Apex Boss. Commands the board with absolute mastery.', fsmProfileId: 'opening_center' }
    ];

    function getRivalsForTier(tierId) {
      return AI_PERSONALITIES.filter(p => p.tier === tierId && !p.isGatekeeper);
    }
    function getGatekeeperForTier(tierId) {
      return AI_PERSONALITIES.find(p => p.tier === tierId && p.isGatekeeper)
        || (typeof getEliteGatekeeperForTier === 'function' && ELITE_32_ENABLED ? getEliteGatekeeperForTier(tierId) : null)
        || AI_PERSONALITIES.find(p => p.tier === tierId)
        || null;
    }
    function getPersonalityById(id) {
      const pool = typeof getAllAvailablePersonalities === 'function' ? getAllAvailablePersonalities() : AI_PERSONALITIES;
      return pool.find(p => p.id === id) || null;
    }

    // =========================================================================
    // ELITE 32 AGENTS — STAGING HOOK (READY TO ENABLE / INTEGRATE)
    // Flip ELITE_32_ENABLED = true or call getAllAvailablePersonalities(true)
    // once you choose your integration mode (Gauntlet, Expansion, or Rank 5-8 Pool).
    // =========================================================================
    const ELITE_32_ENABLED = true;
    const ELITE_32_PERSONALITIES = [
  {
    "id": "vanguard_kestrel",
    "name": "Kestrel \"Redline\" Cho",
    "tier": "master",
    "archetype": "duelist_gambler",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Hyper-aggressive flagship pilot who chains early Duels before Round 4.",
    "fsmProfileId": "opening_duel_bait"
  },
  {
    "id": "citadel_brennan",
    "name": "Magister Brennan",
    "tier": "master",
    "archetype": "ep_strangler",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Stacks armor and EP reserves until your attack lines stall out.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "hex_marlowe",
    "name": "Hex \"Prism\" Marlowe",
    "tier": "master",
    "archetype": "orb_reaper",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Locks down flanking diagonals to starve opponents of Red Telepastones.",
    "fsmProfileId": "opening_red_race"
  },
  {
    "id": "iron_valkyrie",
    "name": "Valkyrie Nera",
    "tier": "master",
    "archetype": "shield_wall",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Builds layered mid-row walls and punishes overextended summons.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "siege_dax",
    "name": "Dax \"Breach\" Holloway",
    "tier": "master",
    "archetype": "rect_rusher",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Prioritizes fast 1x2 Rect spikes to crack backline formations.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "wraith_sato",
    "name": "Ren \"Wraith\" Sato",
    "tier": "master",
    "archetype": "telepa_sniper",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Keeps his Hero untouchable while sniping exposed nodes from afar.",
    "fsmProfileId": "opening_red_race"
  },
  {
    "id": "brood_vespa",
    "name": "Commander Vespa",
    "tier": "master",
    "archetype": "swarm_commander",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Overloads turn tempo with relentless low-cost board flooding.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "master_orion",
    "name": "High Arbiter Orion",
    "tier": "master",
    "archetype": "pattern_weaver",
    "blueOrbPolicy": "none",
    "isGatekeeper": true,
    "bio": "Elite Master Gatekeeper. Converts every spacing error into lethal reach.",
    "fsmProfileId": "opening_center"
  },
  {
    "id": "obsidian_kane",
    "name": "Obsidian Kane",
    "tier": "masochist",
    "archetype": "iron_turtle",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Attrition specialist who forces grueling 15+ round wars of nerve.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "razor_talia",
    "name": "Talia \"Razor\" Vega",
    "tier": "masochist",
    "archetype": "duelist_gambler",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Rides heavy units deep into enemy territory with ruthless Duel timing.",
    "fsmProfileId": "opening_duel_bait"
  },
  {
    "id": "null_seraph",
    "name": "Seraph-04",
    "tier": "masochist",
    "archetype": "remote_puppeteer",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Synthetic backline tactician obsessed with risk-free chip damage.",
    "fsmProfileId": "opening_parasite"
  },
  {
    "id": "anubis_grid",
    "name": "Anubis \"Zero-Gap\" Rhee",
    "tier": "masochist",
    "archetype": "shield_wall",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Denies every center approach with interlocking defensive batteries.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "cinder_forge",
    "name": "Cinder Forge",
    "tier": "masochist",
    "archetype": "rect_rusher",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Drops back-to-back Rect heavies before rivals hit Pilot Level 3.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "echo_shrike",
    "name": "Echo-Shrike",
    "tier": "masochist",
    "archetype": "swarm_commander",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Chaotic deep-search swarm specialist that never runs dry on pressure.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "kaleidoscope_ix",
    "name": "Kaleidoscope IX",
    "tier": "masochist",
    "archetype": "flank_harasser",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Weaves shifting corner traps around center Telepastone spawns.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "warden_erebus",
    "name": "Warden Erebus",
    "tier": "masochist",
    "archetype": "iron_turtle",
    "blueOrbPolicy": "none",
    "isGatekeeper": true,
    "bio": "Elite Masochist Gatekeeper. Punishes impatience with crushing counter-hits.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "solaris_monarch",
    "name": "Solaris Monarch",
    "tier": "grandmaster",
    "archetype": "assassin_diver",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Near-perfect flagship positioning paired with clinical Hero hunting.",
    "fsmProfileId": "opening_hero_dive"
  },
  {
    "id": "aegis_valerian",
    "name": "Lord Valerian",
    "tier": "grandmaster",
    "archetype": "shield_wall",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Controls tempo with immovable mid-board Phalanx lines.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "kronos_engine",
    "name": "Kronos Engine",
    "tier": "grandmaster",
    "archetype": "blueprint_architect",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Calculates exact EP breakpoints for devastating Rect timing pushes.",
    "fsmProfileId": "opening_tech_draw"
  },
  {
    "id": "phantom_meridian",
    "name": "Meridian \"Ghost\" Lin",
    "tier": "grandmaster",
    "archetype": "ep_strangler",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Never risks her Hero while draining enemy EP from long range.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "lattice_prime",
    "name": "Lattice Prime",
    "tier": "grandmaster",
    "archetype": "flank_harasser",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Executes symmetrical Telepastone lockouts across both flanks.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "bastion_omega",
    "name": "Bastion Omega",
    "tier": "grandmaster",
    "archetype": "blueprint_architect",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Turns minor resource edges into insurmountable late-game shields.",
    "fsmProfileId": "opening_tech_draw"
  },
  {
    "id": "hive_sovereign",
    "name": "Hive Sovereign",
    "tier": "grandmaster",
    "archetype": "swarm_commander",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Floods every valid lane while preserving lethal Duel reserves.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "gm_celestia",
    "name": "Grandmaster Celestia",
    "tier": "grandmaster",
    "archetype": "telepa_sniper",
    "blueOrbPolicy": "none",
    "isGatekeeper": true,
    "bio": "Elite Grandmaster Gatekeeper. Master of high-stakes Telepathrow finishers.",
    "fsmProfileId": "opening_red_race"
  },
  {
    "id": "apex_helios",
    "name": "Helios Apex",
    "tier": "final_boss",
    "archetype": "ace_pilot",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Unforgiving apex pilot utilizing maximum Final Boss search depth.",
    "fsmProfileId": "opening_center"
  },
  {
    "id": "apex_nemesis",
    "name": "Nemesis Protocol",
    "tier": "final_boss",
    "archetype": "flank_harasser",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Reads every flanking line and shuts down comeback trajectories early.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "apex_colossus",
    "name": "Colossus MK-VIII",
    "tier": "final_boss",
    "archetype": "rect_rusher",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Relentless Leviathan & Dreadnought specialist with zero wasted EP.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "apex_nyx",
    "name": "Nyx Eternal",
    "tier": "final_boss",
    "archetype": "assassin_diver",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Ghosts across the backline while forcing brutal asymmetric trades.",
    "fsmProfileId": "opening_hero_dive"
  },
  {
    "id": "apex_bulwark",
    "name": "The Iron Sovereign",
    "tier": "final_boss",
    "archetype": "shield_wall",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Establishes an impenetrable mid-arena barrier from Turn 2 onward.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "apex_aegis",
    "name": "Aegis Singularity",
    "tier": "final_boss",
    "archetype": "iron_turtle",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Absorbs extreme pressure and retaliates with guaranteed lethal force.",
    "fsmProfileId": "opening_economy"
  },
  {
    "id": "apex_legion",
    "name": "Legion Prime",
    "tier": "final_boss",
    "archetype": "swarm_commander",
    "blueOrbPolicy": "none",
    "isGatekeeper": false,
    "bio": "Overwhelms Grandmaster-tier defenses with relentless unit saturation.",
    "fsmProfileId": "opening_flank"
  },
  {
    "id": "omega_architect",
    "name": "Omega Telepa-Architect",
    "tier": "final_boss",
    "archetype": "orb_reaper",
    "blueOrbPolicy": "none",
    "isGatekeeper": true,
    "bio": "Ultimate Apex Gatekeeper. Combines deep search mastery with ruthless economy.",
    "fsmProfileId": "opening_red_race"
  }
];

    function getAllAvailablePersonalities(includeElite = ELITE_32_ENABLED) {
      return includeElite ? [...AI_PERSONALITIES, ...ELITE_32_PERSONALITIES] : [...AI_PERSONALITIES];
    }
    function getEliteRivalsForTier(tierId) {
      return ELITE_32_PERSONALITIES.filter(p => p.tier === tierId && !p.isGatekeeper);
    }
    function getEliteGatekeeperForTier(tierId) {
      return ELITE_32_PERSONALITIES.find(p => p.tier === tierId && p.isGatekeeper) || null;
    }
    const ELITE_32_ID_SET = new Set(ELITE_32_PERSONALITIES.map(p => p.id));
    function isElitePersonality(id) {
      return ELITE_32_ID_SET.has(id);
    }

    const ArchetypeAI = (() => {
      const scoreStateBonus = (st, pid, archId) => {
        if (!archId || !st || !st.players || !st.players[pid]) return 0;
        const p = st.players[pid];
        const myPlats = (st.platforms || []).filter(pl => pl.owner === pid);
        const homeRow = pid === 1 ? 5 : 0;
        let bonus = 0;

        if (archId === 'ace_pilot') {
          const mounted = p.hero
            ? myPlats.find(pl =>
                (p.hero.row === pl.row && p.hero.col === pl.col) ||
                (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined && p.hero.row === pl.backRow && p.hero.col === pl.backCol)
              )
            : null;
          if (mounted) {
            const shapeBonus = mounted.shape === 'rect' ? 18 : (mounted.shape === 'square' ? 11 : 4);
            // Moby Dick commitment: stay mounted down to 1 HP to milk unlimited piloted actions until hull blows
            bonus += 28 + Math.max(1, mounted.hp || 1) * 1.8 + shapeBonus;
          } else if (myPlats.length > 0) {
            bonus -= 10;
          }
          if (myPlats.length === 1 || myPlats.length === 2) bonus += 8;
        } else if (archId === 'shield_wall') {
          const midRows = myPlats.filter(pl => pl.row === 2 || pl.row === 3);
          bonus += midRows.length * 10;
          const cols = new Set(midRows.map(pl => pl.col));
          bonus += cols.size * 5;
          for (const pl of myPlats) {
            if (pl.armor || pl.def >= 2) bonus += 7;
          }
        } else if (archId === 'rect_rusher') {
          const rects = myPlats.filter(pl => pl.shape === 'rect');
          const sqLines = myPlats.filter(pl => pl.shape === 'square' || pl.shape === 'circle');
          bonus += rects.length * 34;
          if (rects.length === 0) {
            bonus += sqLines.length * 11; // Built-in fallback plan
            const hasRectInHandOrDock = (p.hand || []).some(c => c.shape === 'rect') || (p.dock || []).some(b => b.blueprint && b.blueprint.shape === 'rect');
            if (hasRectInHandOrDock && (p.hp || 0) >= 8) bonus += Math.min(10, p.energyBank || 0) * 1.4;
          }
        } else if (archId === 'remote_puppeteer') {
          if (p.hero) {
            const distFromHome = Math.abs(p.hero.row - homeRow);
            bonus += distFromHome <= 1 ? 20 : -distFromHome * 8;
            for (const pl of myPlats) {
              const dHero = Math.abs(pl.row - p.hero.row) + Math.abs(pl.col - p.hero.col);
              if (dHero >= 3) bonus += 11;
            }
          }
        } else if (archId === 'pattern_weaver') {
          let diagPairs = 0;
          for (let i = 0; i < myPlats.length; i++) {
            for (let j = i + 1; j < myPlats.length; j++) {
              const dr = Math.abs(myPlats[i].row - myPlats[j].row);
              const dc = Math.abs(myPlats[i].col - myPlats[j].col);
              if (dr === 1 && dc === 1) diagPairs++;
              if (dr === 0 && dc === 0) diagPairs--;
            }
          }
          bonus += diagPairs * 9;
          const paritySet = new Set(myPlats.map(pl => (pl.row + pl.col) % 2));
          if (myPlats.length >= 2 && paritySet.size === 1) bonus += 12;
        } else if (archId === 'iron_turtle') {
          bonus += (p.hp || 0) * 2.5 + (p.energyPool || 0) * 1.4;
          for (const pl of myPlats) {
            bonus += (pl.armor ? 10 : 0) + (pl.def || 0) * 4 + (pl.hp || 0) * 1.2;
            if (Math.abs(pl.row - homeRow) <= 2) bonus += 6;
            if (hasBpAbility(pl, 'aegis_battery')) {
              const adjAllies = myPlats.filter(o => o !== pl && Math.abs(o.row - pl.row) + Math.abs(o.col - pl.col) <= 1).length;
              bonus += adjAllies * 6;
            }
          }
        } else if (archId === 'swarm_commander') {
          bonus += myPlats.length * 17;
          const cheapCount = myPlats.filter(pl => pl.shape === 'circle' || pl.shape === 'square').length;
          bonus += cheapCount * 7.5;
          if (myPlats.length >= 4) bonus += 12;
          if ((st.round || 1) <= 3) {
            const earlyCircles = myPlats.filter(pl => pl.shape === 'circle' && (pl.stars || 1) <= 3).length;
            bonus += earlyCircles * 9;
          }
        } else if (archId === 'orb_reaper') {
          const myRed = countOrbit(p, 'red');
          const oppRed = countOrbit(st.players[pid === 1 ? 2 : 1], 'red');
          const _rw = (typeof RED_WIN_TARGET !== 'undefined' ? RED_WIN_TARGET : 6);
          bonus += myRed * 18 + (myRed >= (_rw - 2) ? (myRed - (_rw - 3)) * 18 : 0) - oppRed * 6;
          bonus += (p.orbit || []).length * 2.5;
        } else if (archId === 'telepa_sniper') {
          const op = st.players[pid === 1 ? 2 : 1];
          const myRed = countOrbit(p, 'red');
          bonus += myRed > 0 ? 18 + Math.min(4, p.energyPool || 0) * 4.5 : -6;
          if (op && op.hero) {
            const oppRide = (st.platforms || []).find(pl => pl.owner === op.id && op.hero.row >= pl.row && op.hero.row <= pl.row + ((pl.shape === 'rect' || pl.shape === 'square') ? 1 : 0) && op.hero.col >= pl.col && op.hero.col <= pl.col + ((pl.shape === 'rect' || pl.shape === 'square') ? 1 : 0));
            if (oppRide && oppRide.hp <= 3 && myRed > 0) bonus += 20;
          }
        } else if (archId === 'ep_strangler') {
          const op = st.players[pid === 1 ? 2 : 1];
          const epGap = (p.energyPool || 0) - (op ? (op.energyPool || 0) : 0);
          const regenGap = (p.regen || 0) - (op ? (op.regen || 0) : 0);
          bonus += epGap * 5.5 + regenGap * 11;
          if (op && (op.energyPool || 0) < 2) bonus += 18;
          if ((p.energyPool || 0) >= 3) bonus += 6;
          // Value active Apex Executioners for Terrifying Presence EP drain
          bonus += myPlats.filter(pl => hasBpAbility(pl, 'apex')).length * 10;
        } else if (archId === 'duelist_gambler') {
          const redNodes = Object.entries(st.nodes || {}).filter(([, v]) => v && v.type === 'red');
          if (p.hero && redNodes.length > 0) {
            let minD = 99;
            for (const [k] of redNodes) {
              const [nr, nc] = k.split(',').map(Number);
              minD = Math.min(minD, spaceToNodeDist(p.hero.row, p.hero.col, nr, nc));
            }
            if (minD <= 2) bonus += (3 - minD) * 11;
          }
          if ((p.energyPool || 0) >= 3 && (p.energyPool || 0) <= 5) bonus += 12;
        } else if (archId === 'assassin_diver') {
          const op = st.players[pid === 1 ? 2 : 1];
          if (op && op.hero) {
            bonus += (20 - (op.hp || 0)) * 3.8;
            if (p.hero) {
              const hDist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
              bonus += Math.max(0, 6 - hDist) * 5;
            }
            for (const pl of myPlats) {
              const dOp = boardDist(pl.row, pl.col, op.hero.row, op.hero.col);
              if (dOp <= (pl.range || 1)) bonus += 13;
              else bonus += Math.max(0, 5 - dOp) * 3;
            }
          }
        } else if (archId === 'blueprint_architect') {
          const equipped = (p.dock || []).filter(b => b.status === 'equipped').length;
          const shapes = new Set(myPlats.map(pl => pl.shape));
          bonus += (p.hand || []).length * 6.5 + equipped * 12 + getPilotLevel(p) * 9 + shapes.size * 7;
          const hasRectReady = (p.hand || []).some(c => c.shape === 'rect') || (p.dock || []).some(b => b.blueprint && b.blueprint.shape === 'rect');
          if (hasRectReady && (p.energyPool || 0) >= 5) bonus += 9;
        } else if (archId === 'flank_harasser') {
          const oppHome = pid === 1 ? 0 : 5;
          for (const pl of myPlats) {
            if (pl.col === 0 || pl.col === 3) bonus += 12;
            const dOppHome = Math.abs(pl.row - oppHome);
            if (dOppHome <= 2) bonus += (3 - dOppHome) * 7;
            if ((pl.actionsUsedThisRound || 0) === 0) bonus += 3;
          }
          if (p.hero && (p.hero.col === 0 || p.hero.col === 3)) bonus += 8;
        }
        return bonus;
      };

      const actionBias = (act, st, pid, archId) => {
        if (!act || !archId || !st || !st.players || !st.players[pid]) return 0;
        const p = st.players[pid];
        const op = st.players[pid === 1 ? 2 : 1];
        switch (archId) {
          case 'orb_reaper':
            if (act.type === 'absorb' || act.type === 'siphon') return 36;
            if (act.type === 'throw') return -24;
            if (act.type === 'orb_med') return 14;
            return 0;
          case 'telepa_sniper':
            if (act.type === 'throw') return 42;
            if (act.type === 'phase_barrage') return 20;
            if (act.type === 'absorb' || act.type === 'siphon') return 16;
            if (act.type === 'pow_med' && countOrbit(p, 'red') > 0) return 12;
            return 0;
          case 'ep_strangler':
            if (act.type === 'pow_med') return 32;
            if (act.type === 'orb_med') return 18;
            if (act.type === 'cataclysm_core' || act.type === 'nanite_mend') return 18;
            if (act.type === 'atk_hero' && op && op.energyPool < 2) return 22;
            return 0;
          case 'duelist_gambler':
            if (act.type === 'absorb') return 38;
            if (act.type === 'throw') return 14;
            if (act.type === 'move_hero' || act.type === 'overcharge_dash') return 10;
            return 0;
          case 'assassin_diver':
            if (act.type === 'atk_hero') return 34;
            if (act.type === 'blitz' || act.type === 'obliteration') return 32;
            if (act.type === 'overcharge_dash' || act.type === 'phase_barrage' || act.type === 'conduit_boost') return 24;
            if (act.type === 'atk_plat') return -12;
            return 0;
          case 'blueprint_architect':
            if (act.type === 'draw') return 28;
            if (act.type === 'research') return 34;
            if (act.type === 'hangar_launch' || act.type === 'conduit_boost') return 20;
            if (act.type === 'summon') return 16;
            return 0;
          case 'flank_harasser':
            if (act.type === 'pivot_rect') return 22;
            if (act.type === 'overcharge_dash' || act.type === 'tractor_surge' || act.type === 'event_horizon') return 24;
            if ((act.type === 'move_plat' || act.type === 'move_hero' || act.type === 'blitz') && (act.c === 0 || act.c === 3)) return 26;
            return 0;
          case 'ace_pilot': {
            if (act.type === 'move_hero' && p.hero) {
              const myPlats = (st.platforms || []).filter(pl => pl.owner === pid);
              const cellMatch = (pl, r, c) =>
                (pl.row === r && pl.col === c) ||
                (pl.shape === 'rect' && pl.backRow !== undefined && pl.backCol !== undefined && pl.backRow === r && pl.backCol === c);
              const curMount = myPlats.find(pl => cellMatch(pl, p.hero.row, p.hero.col));
              const dstMount = myPlats.find(pl => cellMatch(pl, act.r, act.c));
              if (curMount) {
                if (!dstMount) return -80;
                return dstMount.id === curMount.id ? -60 : ((dstMount.stars || 1) > (curMount.stars || 1) ? 24 : -20);
              }
              if (dstMount) return 48 + (dstMount.shape === 'rect' ? 16 : (dstMount.shape === 'square' ? 10 : 0));
            }
            return 0;
          }
          default:
            return 0;
        }
      };

      const duelBidBias = (bid, archId, aiPlayer, oppPlayer, isHighStakes) => {
        if (!bid || !archId) return 0;
        switch (archId) {
          case 'orb_reaper':
            return bid.stance === 'pull' ? 6.5 : (bid.stance === 'push' ? -3.0 : 0);
          case 'telepa_sniper':
            return bid.stance === 'push' ? 7.5 + bid.ep * 0.8 : (bid.stance === 'none' ? -2.5 : 0);
          case 'ep_strangler':
            if (bid.stance === 'none') return 3.0;
            return bid.ep >= 3 ? -3.2 : (oppPlayer && oppPlayer.energyPool <= 2 ? 4.0 : 0);
          case 'duelist_gambler':
            return bid.stance !== 'none' ? (isHighStakes ? 5.5 : 2.8) : -3.5;
          default:
            return 0;
        }
      };

      const trySignatureMove = (st, pid, archId) => {
        if (!archId || !st || st.winner) return false;
        const p = st.players[pid];
        if (!p || p.passed) return false;
        const myPlats = st.platforms.filter(pl => pl.owner === pid);

        // Ace Pilot: if Hero is unmounted and a flagship platform is adjacent, mount it!
        if (archId === 'ace_pilot' && myPlats.length > 0 && p.energyPool >= 1) {
          const alreadyRiding = myPlats.some(pl => isHeroRiding(p, pl));
          if (!alreadyRiding) {
            const flagship = [...myPlats].sort((a, b) => (b.hp + b.atk * 2) - (a.hp + a.atk * 2))[0];
            const enemyHero = st.players[pid === 1 ? 2 : 1].hero;
            const oppBlocking = enemyHero && enemyHero.row === flagship.row && enemyHero.col === flagship.col;
            if (flagship && !oppBlocking && Math.abs(p.hero.row - flagship.row) + Math.abs(p.hero.col - flagship.col) === 1 && !st.platforms.some(x => x.id !== flagship.id && SimEngine.simPlatCells(x).some(([pr, pc]) => pr === flagship.row && pc === flagship.col))) {
              if (!isHeroRiding(p, flagship)) {
                spendEP(p, 1);
                p.hero.row = flagship.row;
                p.hero.col = flagship.col;
                addLog(`${p.name} (Ace Pilot) mounted ${flagship.name}!`, 'text-cyan-300');
                endActionTurn();
                return true;
              }
            }
          }
        }

        return false;
      };

      return { scoreStateBonus, actionBias, duelBidBias, trySignatureMove };
    })();

;
    // =========================================================================
    // AI OPPONENT LOGIC
    // =========================================================================

    function maybeTriggerAI(immediate = false) {
      clearAITimer();
      if (G.isTutorial || G.winner || UIState.menuPaused || UIState.introPaused) return;
      if (G.aiVsAI && G.spectatorPaused && !immediate) return;
      const p = G.players[G.activePlayer];
      if (!p || !p.isAI || p.passed) return;
      const delay = immediate ? 25 : (G.aiVsAI ? (G.aiSpeedMs || 1650) : 780);
      aiTurnTimer = MatchTimer.after(delay, () => {
        aiTurnTimer = null;
        if (G.winner || UIState.menuPaused || UIState.introPaused || G.isTutorial) return;
        if (UIState.fxPaused) {
          maybeTriggerAI(false);
          return;
        }
        const prevAP = G.activePlayer;
        const prevR = G.round;
        const prevLogs = G.log ? G.log.length : 0;
        try {
          runAITurn();
        } catch (err) {
          console.error('[AI Turn Error]', err);
          if (!G.winner && G.players[G.activePlayer]?.isAI && !G.players[G.activePlayer].passed) {
            doPass();
          }
          return;
        }
        const bd = typeof document !== 'undefined' ? document.getElementById('modalBackdrop') : null;
        const reactionOpen = !!(bd && bd.dataset && bd.dataset.reactionLock === '1');
        const apLvl = getPlayerAILevel(prevAP);
        const isAsyncSearchTier = (apLvl === 'extreme' || apLvl === 'master' || apLvl === 'grandmaster' || apLvl === 'masochist' || apLvl === 'final_boss' || apLvl === 'alphatron');
        if (!isAsyncSearchTier && !G.winner && !UIState.fxPaused && !UIState.menuPaused && !aiTurnTimer && !reactionOpen &&
            G.activePlayer === prevAP && G.round === prevR && (G.log ? G.log.length : 0) === prevLogs &&
            G.players[G.activePlayer]?.isAI && !G.players[G.activePlayer].passed) {
          doPass();
        } else if (isAsyncSearchTier && !G.winner && !UIState.menuPaused && !reactionOpen &&
                   G.players[G.activePlayer]?.isAI && !G.players[G.activePlayer].passed) {
          if (aiWatchdogTimer) { clearTimeout(aiWatchdogTimer); aiWatchdogTimer = null; }
          aiWatchdogTimer = MatchTimer.after(2200, () => {
            aiWatchdogTimer = null;
            if (!G || G.winner || UIState.menuPaused || UIState.fxPaused || G.isTutorial) return;
            const bd2 = typeof document !== 'undefined' ? document.getElementById('modalBackdrop') : null;
            const rx2 = !!(bd2 && bd2.dataset && bd2.dataset.reactionLock === '1');
            if (rx2) return;
            if (G.activePlayer === prevAP && G.round === prevR && (G.log ? G.log.length : 0) === prevLogs &&
                G.players[G.activePlayer]?.isAI && !G.players[G.activePlayer].passed) {
              console.warn('[AI Watchdog] Recovering stalled async AI turn:', apLvl);
              try { SimEngine.terminateWorker(); } catch (_) {}
              try { EngineBridge.setThinkingStatus(''); } catch (_) {}
              doPass();
            }
          }, { tag: 'ai' });
        }
      }, { tag: 'ai' });
    }

    // =========================================================================
    //  RETRO FSM + SCRIPTED PATTERN TABLE AI — Baseline "Normal" Opponent
    //  Drop-in module for TelepaDUELS (Game.html)
    // =========================================================================

    // -------------------------------------------------------------------------
    // 1. COORDINATE MIRRORING (canonical coordinates written from P2 perspective:
    //    homeRow = 0, forward = +row, starting Hero at (0, 3))
    // -------------------------------------------------------------------------
    const mirrorCell = (pid, [r, c]) => (pid === 2 ? [r, c] : [5 - r, 3 - c]);
    const mirrorNode = (pid, [nr, nc]) => (pid === 2 ? [nr, nc] : [6 - nr, 4 - nc]);

    // -------------------------------------------------------------------------
    // 2. BASELINE "NORMAL" DIFFICULTY PROFILE (Data Table)
    //    To create a new rival, clone this object and tweak its states/patterns.
    // -------------------------------------------------------------------------
    const NORMAL_FSM_PROFILE = {
      id: 'baseline_normal',
      name: 'Normal Tactical FSM',
      blueOrbPolicy: 'emergency', // 'eager' | 'none' | 'emergency' | 'smart'
      reserveEP: 1,               // Keep 1 EP for basic reaction in SETUP/DEFEND
      homeAnchorNodes: [[1, 3], [1, 2], [2, 2], [2, 3]], // P2-canonical stone spots
      preferredSummonCells: [[1, 3], [1, 2], [2, 2], [0, 3]],
      stateLabels: {
        OPENING: 'Opening Script',
        SETUP: 'Build & Expand',
        ATTACK: 'Engage',
        DEFEND: 'Guard Stance',
        DESPERATION: 'All-Out Phase'
      },

      // Transition rules checked at the start of each AI turn (first match wins)
      evaluateTransition(ctx) {
        const { ai, opp, round, myPlats, oppPlats, curState } = ctx;
        const oppThreatRow = ai.id === 2 ? 2 : 3;
        const enemyInMyHalf = oppPlats.some(pl => (ai.id === 2 ? pl.row <= oppThreatRow : pl.row >= oppThreatRow))
          || (ai.id === 2 ? opp.hero.row <= oppThreatRow : opp.hero.row >= oppThreatRow);

        // Phase 2 Boss / Desperation trigger (sticky once entered)
        if (curState === 'DESPERATION' || ai.hp <= 7 || countOrbit(opp, 'red') >= (RED_WIN_TARGET - 2)) {
          return 'DESPERATION';
        }
        // Defensive reaction when hurt or rushed
        if (ai.hp <= 12 && (enemyInMyHalf || oppPlats.length > myPlats.length)) {
          return 'DEFEND';
        }
        // No hard-scripted opening book: evaluate from live board state starting Round 1
        // Switch to Attack once we have at least 1 unit on board or center Red spawns
        if (myPlats.length >= 2 || (round >= 3 && G.nodes['3,2'] && G.nodes['3,2'].type === 'red') || enemyInMyHalf) {
          return 'ATTACK';
        }
        return 'SETUP';
      },

      // Scripted Pattern Tables: cycled step-by-step inside each state.
      // If a step has no legal move, the FSM skips ahead to the next step.
      patterns: {
        OPENING: [
          'PLACE_STONE',
          'EQUIP_BEST',
          'SUMMON_PREFERRED',
          'DRAW_BP',
          'ORB_MED'
        ],
        SETUP: [
          'BLUE_ORB_CHECK',
          'MOUNT_ADJ',
          'CONTEST_CENTER',
          'SUMMON_PREFERRED',
          'EQUIP_BEST',
          'PLACE_STONE',
          'POW_MED_IF_LOW',
          'DRAW_BP',
          'ORB_MED'
        ],
        ATTACK: [
          'BLUE_ORB_CHECK',
          'ATTACK_BEST',
          'MOUNT_ADJ',
          'CONTEST_CENTER',
          'ADVANCE_TO_TARGET',
          'SUMMON_PREFERRED',
          'EQUIP_BEST',
          'PLACE_STONE',
          'ORB_MED'
        ],
        DEFEND: [
          'BLUE_ORB_CHECK',
          'ATTACK_BEST',
          'RETREAT_HERO',
          'MOUNT_ADJ',
          'SUMMON_PREFERRED',
          'EQUIP_BEST',
          'POW_MED_IF_LOW',
          'PLACE_STONE',
          'ORB_MED'
        ],
        DESPERATION: [
          'BLUE_ORB_CHECK',
          'ATTACK_BEST',
          'CONTEST_CENTER',
          'SUMMON_PREFERRED',
          'ADVANCE_TO_TARGET',
          'EQUIP_BEST',
          'ORB_MED'
        ]
      }
    };

    // -------------------------------------------------------------------------
    // 3. UNIVERSAL RETRO FSM ENGINE
    // -------------------------------------------------------------------------
    const buildFSMProfile = (cfg) => ({
      id: cfg.id,
      name: cfg.name,
      blueOrbPolicy: cfg.blueOrbPolicy || 'none',
      reserveEP: cfg.reserveEP !== undefined ? cfg.reserveEP : 1,
      homeAnchorNodes: cfg.homeAnchorNodes || NORMAL_FSM_PROFILE.homeAnchorNodes,
      preferredSummonCells: cfg.preferredSummonCells || NORMAL_FSM_PROFILE.preferredSummonCells,
      quirkCfg: cfg.quirkCfg || {},
      openingOnly: !!cfg.openingOnly,
      hybridSetup: !!cfg.hybridSetup,
      evaluateTransition: cfg.evaluateTransition || NORMAL_FSM_PROFILE.evaluateTransition,
      patterns: {
        OPENING: (cfg.patterns && cfg.patterns.OPENING) || NORMAL_FSM_PROFILE.patterns.OPENING,
        SETUP: (cfg.patterns && cfg.patterns.SETUP) || NORMAL_FSM_PROFILE.patterns.SETUP,
        ATTACK: (cfg.patterns && cfg.patterns.ATTACK) || NORMAL_FSM_PROFILE.patterns.ATTACK,
        DEFEND: (cfg.patterns && cfg.patterns.DEFEND) || NORMAL_FSM_PROFILE.patterns.DEFEND,
        DESPERATION: (cfg.patterns && cfg.patterns.DESPERATION) || NORMAL_FSM_PROFILE.patterns.DESPERATION
      }
    });

    const FSM_PROFILES = {
      // Rank 1: Initiate (Eager Blue-Orb cashing ONLY on #1 pip_vance and #2 mira_stone)
      pip_vance: buildFSMProfile({
        id: 'pip_vance', name: 'Pip "Spark" Vance', blueOrbPolicy: 'eager', reserveEP: 0,
        preferredSummonCells: [[1, 3], [2, 3], [1, 2], [0, 3]],
        patterns: {
          OPENING: ['BLUE_ORB_CHECK', 'PLACE_STONE', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'PLACE_STONE', 'ADVANCE_TO_TARGET', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'PLACE_STONE', 'ORB_MED']
        }
      }),
      mira_stone: buildFSMProfile({
        id: 'mira_stone', name: 'Mira Stone', blueOrbPolicy: 'eager', reserveEP: 1,
        homeAnchorNodes: [[1, 2], [1, 1], [1, 3], [2, 2]],
        preferredSummonCells: [[1, 2], [1, 1], [1, 3], [0, 3]],
        patterns: {
          OPENING: ['BLUE_ORB_CHECK', 'PLACE_STONE', 'DRAW_BP', 'EQUIP_BEST', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'PLACE_STONE', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'POW_MED_IF_LOW', 'ORB_MED'],
          DEFEND: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'RETREAT_HERO', 'SUMMON_PREFERRED', 'PLACE_STONE', 'POW_MED_IF_LOW', 'ORB_MED']
        }
      }),
      toby_cruz: buildFSMProfile({
        id: 'toby_cruz', name: 'Toby "Two-Step" Cruz', blueOrbPolicy: 'none', reserveEP: 0,
        quirkCfg: { flankCol: 1 },
        homeAnchorNodes: [[1, 1], [1, 0], [2, 1], [2, 0], [1, 2], [2, 2], [1, 3], [2, 3]],
        preferredSummonCells: [[0, 1], [1, 1], [1, 0], [2, 1], [0, 2], [1, 2], [2, 2], [1, 3]],
        patterns: {
          OPENING: ['PACE_HOME_ROW', 'PLACE_STONE', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['PACE_HOME_ROW', 'MOUNT_ADJ', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'PLACE_STONE', 'ADVANCE_TO_TARGET', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['ATTACK_BEST', 'MOUNT_ADJ', 'CONTEST_CENTER', 'ADVANCE_TO_TARGET', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'PLACE_STONE', 'DRAW_BP', 'ORB_MED']
        }
      }),
      sgt_rook: buildFSMProfile({
        id: 'sgt_rook', name: 'Sgt. Rook', blueOrbPolicy: 'none', reserveEP: 2,
        quirkCfg: { anchorCell: [2, 2] },
        homeAnchorNodes: [[2, 2], [2, 1], [1, 2], [1, 1]],
        preferredSummonCells: [[2, 2], [1, 2], [2, 1], [1, 1]],
        patterns: {
          OPENING: ['ANCHOR_CENTER', 'PLACE_STONE', 'EQUIP_BEST', 'ORB_MED'],
          SETUP: ['ANCHOR_CENTER', 'CONTEST_CENTER', 'MOUNT_ADJ', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'PLACE_STONE', 'POW_MED_IF_LOW', 'ORB_MED'],
          DEFEND: ['ATTACK_BEST', 'MOUNT_ADJ', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'POW_MED_IF_LOW', 'ORB_MED']
        }
      }),

      // Rank 2: Adept
      kira_sol: buildFSMProfile({
        id: 'kira_sol', name: 'Kira "Lancer" Sol', blueOrbPolicy: 'emergency', reserveEP: 1,
        homeAnchorNodes: [[1, 2], [2, 2], [1, 3], [2, 3]],
        patterns: {
          OPENING: ['ORB_CLIMB', 'PLACE_STONE', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'ORB_CLIMB', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'PLACE_STONE', 'POW_MED_IF_LOW'],
          ATTACK: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'MOUNT_ADJ', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'ORB_MED']
        }
      }),
      dorian_hale: buildFSMProfile({
        id: 'dorian_hale', name: 'Dorian Hale', blueOrbPolicy: 'emergency', reserveEP: 1,
        patterns: {
          OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'PLACE_STONE', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'CONTEST_CENTER', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'PLACE_STONE', 'POW_MED_IF_LOW', 'ORB_MED'],
          ATTACK: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'TELEPATHROW_SNIPE', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'DRAW_BP', 'POW_MED_IF_LOW', 'ORB_MED']
        }
      }),
      nyx_vellum: buildFSMProfile({
        id: 'nyx_vellum', name: 'Nyx Vellum', blueOrbPolicy: 'emergency', reserveEP: 1,
        quirkCfg: { fallbackRound: 5, fallbackHp: 10 },
        patterns: {
          OPENING: ['SUMMON_ON_OPP_STONE', 'DRAW_BP', 'EQUIP_BEST', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'SUMMON_ON_OPP_STONE', 'CONTEST_CENTER', 'EQUIP_BEST', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'SUMMON_ON_OPP_STONE', 'CONTEST_CENTER', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'ORB_MED']
        }
      }),
      warden_vale: buildFSMProfile({
        id: 'warden_vale', name: 'Warden Vale', blueOrbPolicy: 'emergency', reserveEP: 2,
        patterns: {
          OPENING: ['TWIN_LANE_STONE', 'EQUIP_BEST', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['BLUE_ORB_CHECK', 'TWIN_LANE_STONE', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'POW_MED_IF_LOW', 'ORB_MED'],
          DEFEND: ['BLUE_ORB_CHECK', 'ATTACK_BEST', 'TWIN_LANE_STONE', 'SUMMON_PREFERRED', 'RETREAT_HERO', 'POW_MED_IF_LOW', 'ORB_MED']
        }
      }),

      // Rank 3: Vanguard
      vex_kael: buildFSMProfile({
        id: 'vex_kael', hybridSetup: true, name: 'Vex "The Bastion" Kael', blueOrbPolicy: 'emergency', reserveEP: 1,
        patterns: {
          OPENING: ['CONTEST_CENTER', 'ORB_CLIMB', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['CONTEST_CENTER', 'ORB_CLIMB', 'ATTACK_BEST', 'TELEPATHROW_SNIPE', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['CONTEST_CENTER', 'ORB_CLIMB', 'ATTACK_BEST', 'TELEPATHROW_SNIPE', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED']
        }
      }),
      zane_blitz: buildFSMProfile({
        id: 'zane_blitz', hybridSetup: true, name: 'Zane Blitz', blueOrbPolicy: 'emergency', reserveEP: 1,
        quirkCfg: { flankCol: 0 },
        patterns: {
          OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'ATTACK_BEST', 'ADVANCE_TO_TARGET', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['ATTACK_BEST', 'ADVANCE_TO_TARGET', 'TELEPATHROW_SNIPE', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['ATTACK_BEST', 'ADVANCE_TO_TARGET', 'TELEPATHROW_SNIPE', 'CONTEST_CENTER', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'DRAW_BP', 'ORB_MED']
        }
      }),
      sora_takahashi: buildFSMProfile({
        id: 'sora_takahashi', hybridSetup: true, name: 'Sora Takahashi', blueOrbPolicy: 'emergency', reserveEP: 1,
        quirkCfg: { anchorCell: [2, 2] },
        patterns: {
          OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'MOUNT_ADJ', 'ANCHOR_CENTER', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['ATTACK_BEST', 'MOUNT_ADJ', 'TELEPATHROW_SNIPE', 'CONTEST_CENTER', 'ADVANCE_TO_TARGET', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['ATTACK_BEST', 'ADVANCE_TO_TARGET', 'MOUNT_ADJ', 'TELEPATHROW_SNIPE', 'CONTEST_CENTER', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED']
        }
      }),
      lyra_mote: buildFSMProfile({
        id: 'lyra_mote', hybridSetup: true, name: 'Lyra Mote', blueOrbPolicy: 'emergency', reserveEP: 0,
        patterns: {
          OPENING: ['BLUEPRINT_HOARD', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'TWIN_LANE_STONE', 'ORB_MED'],
          SETUP: ['SUMMON_PREFERRED', 'EQUIP_BEST', 'ATTACK_BEST', 'TWIN_LANE_STONE', 'CONTEST_CENTER', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['ATTACK_BEST', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'ADVANCE_TO_TARGET', 'TELEPATHROW_SNIPE', 'CONTEST_CENTER', 'DRAW_BP', 'ORB_MED']
        }
      }),
      cmdr_vance: buildFSMProfile({
        id: 'cmdr_vance', hybridSetup: true, name: 'Commander Vance', blueOrbPolicy: 'emergency', reserveEP: 1,
        patterns: {
          OPENING: ['CONTEST_CENTER', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'],
          SETUP: ['ATTACK_BEST', 'CONTEST_CENTER', 'TELEPATHROW_SNIPE', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'POW_MED_IF_LOW', 'DRAW_BP', 'ORB_MED'],
          ATTACK: ['ATTACK_BEST', 'CONTEST_CENTER', 'TELEPATHROW_SNIPE', 'ADVANCE_TO_TARGET', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'DRAW_BP', 'POW_MED_IF_LOW', 'ORB_MED'],
          DEFEND: ['ATTACK_BEST', 'TELEPATHROW_SNIPE', 'RETREAT_HERO', 'SUMMON_PREFERRED', 'EQUIP_BEST', 'POW_MED_IF_LOW', 'ORB_MED']
        }
      }),

      // Ranks 4–8 Opening-Only FSM wrappers (hand off to Extreme/Master V2/ISMCTS after Round 2)
      opening_center: buildFSMProfile({
        id: 'opening_center', hybridSetup: true, name: 'Center Opener', openingOnly: true, blueOrbPolicy: 'emergency',
        quirkCfg: { anchorCell: [2, 2] },
        patterns: { OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'PLACE_STONE', 'ORB_MED'] }
      }),
      opening_flank: buildFSMProfile({
        id: 'opening_flank', hybridSetup: true, name: 'Flank Opener', openingOnly: true, blueOrbPolicy: 'emergency',
        quirkCfg: { flankCol: 1 },
        patterns: { OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'TWIN_LANE_STONE', 'ORB_MED'] }
      }),
      opening_parasite: buildFSMProfile({
        id: 'opening_parasite', hybridSetup: true, name: 'Parasite Opener', openingOnly: true, blueOrbPolicy: 'none',
        quirkCfg: { fallbackRound: 4, fallbackHp: 12 },
        patterns: { OPENING: ['SUMMON_ON_OPP_STONE', 'ORB_CLIMB', 'DRAW_BP', 'ORB_MED'] }
      }),
      opening_economy: buildFSMProfile({
        id: 'opening_economy', hybridSetup: true, name: 'Economy Opener', openingOnly: true, blueOrbPolicy: 'none',
        patterns: { OPENING: ['BLUEPRINT_HOARD', 'PLACE_STONE', 'ORB_MED'] }
      }),
      opening_duel_bait: buildFSMProfile({
        id: 'opening_duel_bait', hybridSetup: true, name: 'Duel Bait Opener', openingOnly: true, blueOrbPolicy: 'emergency', reserveEP: 1,
        patterns: { OPENING: ['CONTEST_CENTER', 'ORB_CLIMB', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'DRAW_BP', 'ORB_MED'] }
      }),
      opening_red_race: buildFSMProfile({
        id: 'opening_red_race', hybridSetup: true, name: 'Red Race Opener', openingOnly: true, blueOrbPolicy: 'emergency', reserveEP: 1,
        patterns: { OPENING: ['CONTEST_CENTER', 'ORB_CLIMB', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'TELEPATHROW_SNIPE', 'ORB_MED'] }
      }),
      opening_hero_dive: buildFSMProfile({
        id: 'opening_hero_dive', hybridSetup: true, name: 'Hero Dive Opener', openingOnly: true, blueOrbPolicy: 'eager', reserveEP: 0,
        patterns: { OPENING: ['EQUIP_BEST', 'SUMMON_PREFERRED', 'ATTACK_BEST', 'ADVANCE_TO_TARGET', 'TELEPATHROW_SNIPE', 'ORB_MED'] }
      }),
      opening_tech_draw: buildFSMProfile({
        id: 'opening_tech_draw', hybridSetup: true, name: 'Tech Draw Opener', openingOnly: true, blueOrbPolicy: 'none', reserveEP: 1,
        patterns: { OPENING: ['BLUEPRINT_HOARD', 'DRAW_BP', 'EQUIP_BEST', 'SUMMON_PREFERRED', 'POW_MED_IF_LOW', 'ORB_MED'] }
      })
    };

    const RetroFSMEngine = (() => {
      const ENABLE_FSM_TELLS = false; // Flip to true to show arcade phase-shift log tells

      const ensureState = (pid) => {
        if (!G.aiFSM) G.aiFSM = {};
        if (!G.aiFSM[pid]) {
          G.aiFSM[pid] = {
            state: 'SETUP',
            patternStep: 0,
            turnsInState: 0,
            lastTransitionRound: G.round
          };
        }
        return G.aiFSM[pid];
      };

      const shouldCashBlueOrb = (ai, opp, policy, state) => {
        if (countOrbit(ai, 'blue') <= 0 || ai.energyPool >= 18) return false;
        // Always unlock Orbital Meditate at 0 EP if Regen < 6
        if (ai.energyPool === 0 && ai.regen < 6) return true;
        if (policy === 'eager') return ai.energyPool < 4;
        if (policy === 'none') return false;
        if (policy === 'emergency') return ai.hp <= 5 && ai.energyPool < 2;
        if (policy === 'smart') {
          return (state === 'DESPERATION' && ai.energyPool < 4)
            || (ai.hp <= 6 && ai.energyPool < 3)
            || ai.orbit.length >= 8;
        }
        return false;
      };

      // Returns true if the step executed a game action (and ended the turn)
      const runIntent = (intent, ctx, profile) => {
        const { ai, opp, myPlats, oppPlats, fsm } = ctx;
        const pid = ai.id;
        const reserve = fsm.state === 'DESPERATION' ? 0 : (profile.reserveEP || 0);

        switch (intent) {
          case 'BLUE_ORB_CHECK': {
            if (!ai.cashedBlueThisTurn && shouldCashBlueOrb(ai, opp, profile.blueOrbPolicy, fsm.state)) {
              doCashBlueOrbit();
            }
            return false; // Free action: keep executing the turn's next intent
          }

          case 'ATTACK_BEST': {
            // Basic legal attack scan: prefer killable enemy unit, else Hero-ridden unit, else Hero
            const attackers = myPlats.filter(pl => canUsePlatAction(ai, pl));
            for (const pl of attackers) {
              const cost = SHAPE_COST[pl.shape];
              if (ai.energyPool < cost) continue;

              const inRangePlats = oppPlats
                .filter(op => platDist(pl, op.row, op.col) <= getEffectiveRange(pl) || (op.shape === 'rect' && platDist(pl, op.backRow, op.backCol) <= getEffectiveRange(pl)))
                .sort((a, b) => {
                  const aRide = isHeroRiding(opp, a) ? 1 : 0;
                  const bRide = isHeroRiding(opp, b) ? 1 : 0;
                  if (aRide !== bRide) return bRide - aRide;
                  return a.hp - b.hp;
                });

              if (inRangePlats.length > 0) {
                const tgt = inRangePlats[0];
                spendPlatAction(ai, pl);
                if (cost > 0) spendEP(ai, cost);
                resolveCombatAttack(ai, pl, tgt.row, tgt.col, tgt, null);
                return true;
              }
              const oppMounted = oppPlats.some(op => isHeroRiding(opp, op));
              if (!oppMounted && platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl)) {
                spendPlatAction(ai, pl);
                if (cost > 0) spendEP(ai, cost);
                resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
                return true;
              }
            }
            return false;
          }

          case 'MOUNT_ADJ': {
            const alreadyRiding = myPlats.some(pl => isHeroRiding(ai, pl));
            if (alreadyRiding || ai.energyPool < 1) return false;
            const adj = myPlats.find(pl =>
              boardDist(ai.hero.row, ai.hero.col, pl.row, pl.col) === 1 &&
              !oppPlats.some(op => op.row === pl.row && op.col === pl.col)
            );
            if (adj) {
              spendEP(ai, 1);
              ai.hero.row = adj.row;
              ai.hero.col = adj.col;
              SFX.play('click');
              addLog(`${ai.name} mounted ${adj.name} at (${adj.row + 1},${adj.col + 1}).`, 'text-purple-300');
              endActionTurn();
              return true;
            }
            return false;
          }

          case 'CONTEST_CENTER': {
            const nodeKey = '3,2';
            if (!G.nodes[nodeKey] || G.nodes[nodeKey].type !== 'red') return false;
            const dist = getEffectiveNodeDist(ai, 3, 2);
            const cost = 1 + dist;
            if (ai.energyPool >= cost && cost <= 4) {
              spendEP(ai, cost);
              initiateAbsorbOrDuel(ai, nodeKey, 3, 2);
              return true;
            }
            return false;
          }

          case 'SUMMON_PREFERRED': {
            const equipped = getEquippedBays(ai)
              .sort((a, b) => b.blueprint.stars - a.blueprint.stars);
            const cells = (profile.preferredSummonCells || [[1, 3], [1, 2], [2, 2], [0, 3]])
              .map(c => mirrorCell(pid, c));
            for (const bay of equipped) {
              const bp = bay.blueprint;
              if (getPilotLevel(ai) < SHAPE_PILOT_REQ[bp.shape]) continue;
              for (const [r, c] of cells) {
                const cost = getSummonCost(ai, bp, r, c);
                const backCell = canSummonAt(ai, bp, r, c);
                if (backCell && ai.energyPool >= cost) {
                  spendEP(ai, cost);
                  summonFromDockBay(ai, bay, r, c, backCell);
                  SFX.play('stone');
                  addLog(`${ai.name} summoned ${bp.name} at (${r + 1},${c + 1}).`, 'text-purple-300');
                  endActionTurn();
                  return true;
                }
              }
            }
            return false;
          }

          case 'EQUIP_BEST': {
            const bestIdx = ai.hand
              .map((bp, idx) => ({ bp, idx }))
              .filter(({ bp }) =>
                bp.stars <= ai.energyPool &&
                getPilotLevel(ai) >= SHAPE_PILOT_REQ[bp.shape] &&
                !!getEmptyBayForShape(ai, bp.shape)
              )
              .sort((a, b) => b.bp.stars - a.bp.stars)[0];
            if (bestIdx !== undefined) {
              doEquipBlueprint(bestIdx.idx);
              return true;
            }
            return false;
          }

          case 'PLACE_STONE': {
            const hasPool = ai.stonePool > 0;
            const hasOrbitGrey = countOrbit(ai, 'grey') > 0;
            if (!hasPool && !hasOrbitGrey) return false;
            const nodes = (profile.homeAnchorNodes || [[1, 3], [1, 2], [2, 2], [2, 3]])
              .concat([[1, 2], [1, 3], [2, 2], [2, 3], [1, 1], [2, 1], [1, 0], [2, 0]])
              .map(n => mirrorNode(pid, n));
            for (const [nr, nc] of nodes) {
              const k = `${nr},${nc}`;
              if (G.nodes[k] || (nr === 3 && nc === 2)) continue;
              const cost = 1 + getEffectiveNodeDist(ai, nr, nc);
              if (ai.energyPool >= cost + reserve) {
                spendEP(ai, cost);
                if (hasPool) ai.stonePool--;
                else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
                G.nodes[k] = { type: 'grey', owner: pid };
                SFX.play('stone');
                addLog(`${ai.name} placed a Summoning Stone at (${nr},${nc}).`, 'text-purple-300');
                endActionTurn();
                return true;
              }
            }
            return false;
          }

          case 'ADVANCE_TO_TARGET': {
            const target = oppPlats[0] ? { r: oppPlats[0].row, c: oppPlats[0].col } : { r: opp.hero.row, c: opp.hero.col };
            const dir = pid === 2 ? 1 : -1;
            const movers = myPlats
              .filter(pl => canUsePlatAction(ai, pl) && platDist(pl, target.r, target.c) > getEffectiveRange(pl))
              .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0));
            for (const pl of movers) {
              const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
              const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
              const nr = pl.row + dir;
              if (nr < 0 || nr > 5) continue;
              if (ai.energyPool >= cost && canMovePlatformTo(ai, nr, pl.col, pl)) {
                spendPlatAction(ai, pl);
                if (cost > 0) spendEP(ai, cost);
                if (useSlip) pl.slipstreamUsed = true;
                const wasRiding = isHeroRiding(ai, pl);
                pl.row = nr;
                if (pl.shape === 'rect') pl.backRow += dir;
                if (wasRiding) ai.hero.row += dir;
                SFX.play('click');
                addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
                endActionTurn();
                return true;
              }
            }
            return false;
          }

          case 'RETREAT_HERO': {
            const homeRow = pid === 2 ? 0 : 5;
            if (ai.hero.row === homeRow || ai.energyPool < 1) return false;
            const nr = ai.hero.row + (pid === 2 ? -1 : 1);
            const occupied = G.platforms.some(pl => pl.owner !== pid && pl.row === nr && pl.col === ai.hero.col);
            if (!occupied) {
              spendEP(ai, 1);
              ai.hero.row = nr;
              SFX.play('click');
              addLog(`${ai.name} retreated Hero toward home row (${nr + 1},${ai.hero.col + 1}).`, 'text-cyan-300');
              endActionTurn();
              return true;
            }
            return false;
          }

          case 'POW_MED_IF_LOW': {
            if (ai.regen <= 3 && ai.energyPool >= 2) {
              const spend = Math.min(3, ai.energyPool, 6 - ai.regen);
              if (spend >= 2) {
                doPowerMeditate(spend);
                return true;
              }
            }
            return false;
          }

          case 'DRAW_BP': {
            if (ai.hand.length < getHandCap(ai) && ai.deck.length > 0 && ai.energyPool >= 1 + reserve) {
              doDrawBlueprint();
              return true;
            }
            return false;
          }

          case 'ORB_MED': {
            if (ai.energyPool >= 1 && ai.orbit.length < 8) {
              doOrbitalMeditation();
              return true;
            }
            return false;
          }

          case 'SUMMON_ON_OPP_STONE': {
            // The Parasite: summons strictly adjacent to an opponent's Summoning Stone
            const qCfg = profile.quirkCfg || {};
            const fallbackRound = qCfg.fallbackRound || 5;
            const fallbackHp = qCfg.fallbackHp || 10;
            if ((G.round >= fallbackRound && myPlats.length === 0) || ai.hp <= fallbackHp) return false;
            const equipped = getEquippedBays(ai).sort((a, b) => b.blueprint.stars - a.blueprint.stars);
            if (equipped.length === 0) return false;
            const hasOppStoneAdj = (r, c) => spaceNodes(r, c).some(([nr, nc]) => {
              const nd = G.nodes[`${nr},${nc}`];
              return nd && nd.type === 'grey' && nd.owner && nd.owner !== pid;
            });
            for (const bay of equipped) {
              const bp = bay.blueprint;
              if (getPilotLevel(ai) < SHAPE_PILOT_REQ[bp.shape]) continue;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  if (!hasOppStoneAdj(r, c)) continue;
                  const cost = getSummonCost(ai, bp, r, c);
                  const backCell = canSummonAt(ai, bp, r, c);
                  if (backCell && ai.energyPool >= cost) {
                    spendEP(ai, cost);
                    summonFromDockBay(ai, bay, r, c, backCell);
                    SFX.play('stone');
                    addLog(`${ai.name} hijacked an enemy stone to summon ${bp.name} at (${r + 1},${c + 1})!`, 'text-purple-300');
                    endActionTurn();
                    return true;
                  }
                }
              }
            }
            return false;
          }

          case 'PACE_HOME_ROW': {
            // Home-Row Pacer: walks laterally across home row to opposite flank before building
            const qCfg = profile.quirkCfg || {};
            const homeRow = pid === 2 ? 0 : 5;
            const [, targetCol] = mirrorCell(pid, [0, qCfg.flankCol !== undefined ? qCfg.flankCol : 1]);
            if (ai.hero.row === homeRow && ai.hero.col !== targetCol && ai.energyPool >= 1) {
              const step = ai.hero.col < targetCol ? 1 : -1;
              const nc = ai.hero.col + step;
              const blocked = oppPlats.some(op => op.row === homeRow && op.col === nc);
              if (!blocked && nc >= 0 && nc <= 3) {
                spendEP(ai, 1);
                ai.hero.col = nc;
                SFX.play('click');
                addLog(`${ai.name} paced along home row to (${homeRow + 1},${nc + 1}).`, 'text-cyan-300');
                endActionTurn();
                return true;
              }
            }
            return false;
          }

          case 'ANCHOR_CENTER': {
            // Center-Anchor: marches Hero straight to center board and holds position until HP <= 6
            const qCfg = profile.quirkCfg || {};
            if (G.round > 3 || ai.hp <= 6) return false;
            const [ar, ac] = mirrorCell(pid, qCfg.anchorCell || [2, 2]);
            if (ai.hero.row === ar && ai.hero.col === ac) return false;
            if (ai.energyPool < 1) return false;
            const dr = ar === ai.hero.row ? 0 : (ar > ai.hero.row ? 1 : -1);
            const dc = ac === ai.hero.col ? 0 : (ac > ai.hero.col ? 1 : -1);
            const candidates = [];
            if (dr !== 0) candidates.push([ai.hero.row + dr, ai.hero.col]);
            if (dc !== 0) candidates.push([ai.hero.row, ai.hero.col + dc]);
            for (const [nr, nc] of candidates) {
              const blocked = oppPlats.some(op => op.row === nr && op.col === nc);
              if (!blocked && nr >= 0 && nr <= 5 && nc >= 0 && nc <= 3) {
                spendEP(ai, 1);
                ai.hero.row = nr;
                ai.hero.col = nc;
                SFX.play('click');
                addLog(`${ai.name} advanced toward center anchor (${nr + 1},${nc + 1}).`, 'text-cyan-300');
                endActionTurn();
                return true;
              }
            }
            return false;
          }

          case 'TWIN_LANE_STONE': {
            // Twin-Lane Architect: alternates Summoning Stones between left and right flanks
            const hasPool = ai.stonePool > 0;
            const hasOrbitGrey = countOrbit(ai, 'grey') > 0;
            if (!hasPool && !hasOrbitGrey) return false;
            const wantLeft = fsm.lastStoneSide !== 'left';
            const rawNodes = wantLeft ? [[1, 1], [2, 1], [1, 0]] : [[1, 3], [2, 3], [1, 2]];
            for (const raw of rawNodes) {
              const [nr, nc] = mirrorNode(pid, raw);
              const k = `${nr},${nc}`;
              if (G.nodes[k] || (nr === 3 && nc === 2)) continue;
              const cost = 1 + getEffectiveNodeDist(ai, nr, nc);
              if (ai.energyPool >= cost + reserve) {
                spendEP(ai, cost);
                if (hasPool) ai.stonePool--;
                else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
                G.nodes[k] = { type: 'grey', owner: pid };
                fsm.lastStoneSide = wantLeft ? 'left' : 'right';
                SFX.play('stone');
                addLog(`${ai.name} placed a flank Summoning Stone at (${nr},${nc}).`, 'text-purple-300');
                endActionTurn();
                return true;
              }
            }
            return false;
          }

          case 'TELEPATHROW_SNIPE': {
            // Telepathrow Artillery: throws a Red Orbit stone at an unmounted Hero when affordable
            if (countOrbit(ai, 'red') <= 0 || typeof resolveTelepathrow !== 'function') return false;
            if (countOrbit(ai, 'red') >= (RED_WIN_TARGET - 2) && opp.hp > 5) return false;
            const oppMounted = oppPlats.some(op => isHeroRiding(opp, op));
            if (oppMounted) return false;
            const dist = boardDist(ai.hero.row, ai.hero.col, opp.hero.row, opp.hero.col);
            const forceEP = Math.min(2, ai.energyPool - 1 - dist);
            if (forceEP >= 1 && ai.energyPool >= 1 + dist + forceEP) {
              const rIdx = ai.orbit.indexOf('red');
              if (rIdx === -1) return false;
              ai.orbit.splice(rIdx, 1);
              spendEP(ai, 1 + dist + forceEP);
              resolveTelepathrow(ai, forceEP, dist, opp.hero.row, opp.hero.col, null, opp, { fromOrbit: true });
              return true;
            }
            return false;
          }

          case 'ORB_CLIMB': {
            // Orbit Collector: prioritizes absorbing Red Telepastones or Orbital Meditating to climb Pilot Lv
            if (G.nodes['3,2'] && G.nodes['3,2'].type === 'red') {
              const cost = 1 + getEffectiveNodeDist(ai, 3, 2);
              if (ai.energyPool >= cost) {
                spendEP(ai, cost);
                initiateAbsorbOrDuel(ai, '3,2', 3, 2);
                return true;
              }
            }
            if (ai.energyPool >= 1 && ai.orbit.length < 6) {
              doOrbitalMeditation();
              return true;
            }
            return false;
          }

          case 'BLUEPRINT_HOARD': {
            // Blueprint Hoarder: fills hand to cap during Rounds 1–2 before deploying
            if (G.round <= 2 && ai.hand.length < getHandCap(ai) && ai.deck.length > 0 && ai.energyPool >= 1) {
              doDrawBlueprint();
              return true;
            }
            return false;
          }

          default:
            return false;
        }
      };

      // Main entry point called from runAITurn()
      const takeTurn = (profile = NORMAL_FSM_PROFILE) => {
        const pid = G.activePlayer;
        const oppId = pid === 1 ? 2 : 1;
        const ai = G.players[pid];
        const opp = G.players[oppId];
        const myPlats = G.platforms.filter(pl => pl.owner === pid);
        const oppPlats = G.platforms.filter(pl => pl.owner === oppId);
        const fsm = ensureState(pid);

        const ctx = { ai, opp, myPlats, oppPlats, round: G.round, curState: fsm.state, fsm };
        const nextState = profile.evaluateTransition(ctx);

        if (nextState !== fsm.state) {
          fsm.state = nextState;
          fsm.patternStep = 0;
          fsm.turnsInState = 0;
          fsm.lastTransitionRound = G.round;
          if (ENABLE_FSM_TELLS && profile.stateLabels && profile.stateLabels[nextState]) {
            addLog(`${ai.name} shifts to ${profile.stateLabels[nextState]}!`, 'text-amber-300 font-semibold');
          }
        } else {
          fsm.turnsInState++;
        }

        // Never execute openingOnly wrapper scripts; hand off immediately to live evaluation
        if (profile.openingOnly) return false;
        // Hybrid profiles hand off to search once in ATTACK/DEFEND/DESPERATION
        if (profile.hybridSetup && fsm.state !== 'OPENING' && fsm.state !== 'SETUP') {
          return false;
        }

        const pattern = (profile.patterns && profile.patterns[fsm.state]) || [];
        if (pattern.length === 0) return false;

        // Pass 1: try all non-closing actions first so ORB_MED never prematurely passes a round with usable EP
        for (let tried = 0; tried < pattern.length; tried++) {
          const idx = (fsm.patternStep + tried) % pattern.length;
          const intent = pattern[idx];
          if (intent === 'ORB_MED') continue;
          const acted = runIntent(intent, ctx, profile);
          if (acted) {
            fsm.patternStep = (idx + 1) % pattern.length;
            return true;
          }
        }
        // Pass 2: if no non-closing action was legal, allow ORB_MED as the closing move
        if (pattern.includes('ORB_MED') && runIntent('ORB_MED', ctx, profile)) {
          fsm.patternStep = 0;
          return true;
        }

        // Safety valve: no pattern step was legal — return false so runAITurn() falls back
        return false;
      };

      // Updates FSM phase state without overriding high-tier ISMCTS moves (Ranks 7–8)
      const syncPhaseOnly = (profile = NORMAL_FSM_PROFILE) => {
        const pid = G.activePlayer;
        const oppId = pid === 1 ? 2 : 1;
        const ai = G.players[pid];
        const opp = G.players[oppId];
        const myPlats = G.platforms.filter(pl => pl.owner === pid);
        const oppPlats = G.platforms.filter(pl => pl.owner === oppId);
        const fsm = ensureState(pid);
        const ctx = { ai, opp, myPlats, oppPlats, round: G.round, curState: fsm.state, fsm };
        const nextState = profile.evaluateTransition(ctx);
        if (nextState !== fsm.state) {
          fsm.state = nextState;
          fsm.turnsInState = 0;
          fsm.lastTransitionRound = G.round;
          if (ENABLE_FSM_TELLS && profile.stateLabels && profile.stateLabels[nextState]) {
            addLog(`${ai.name} shifts to ${profile.stateLabels[nextState]}!`, 'text-amber-300 font-semibold');
          }
        } else {
          fsm.turnsInState++;
        }
        return fsm.state;
      };

      return { takeTurn, syncPhaseOnly, ensureState, shouldCashBlueOrb };
    })();

    // =========================================================================
    // SHARED AI ACTION & SEARCH-SCHEDULING HELPERS
    // Consolidates duplicated live-board action handlers and async search wrappers.
    // =========================================================================
    const AIActionHelpers = {
      tryKineticSiphon(ai, opp, spendableEP, respectHomeBase = false) {
        if (ai.orbit.length >= 8 || spendableEP < 2) return false;
        const sov = G.platforms.find(x => x.owner === ai.id && hasBpAbility(x, 'kinetic_siphon'));
        if (!sov) return false;
        const oppHomeRow = opp.id === 1 ? 5 : 0;
        const redKeys = Object.keys(G.nodes).filter(k => G.nodes[k].type === 'red');
        for (const k of redKeys) {
          const [nr, nc] = k.split(',').map(Number);
          if (respectHomeBase && hasHomeBaseAdvantage(opp) && (nr === oppHomeRow || nr === oppHomeRow + 1)) continue;
          const dMin = Math.min(...platCells(sov).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc)));
          if (dMin <= 2) {
            const ksStartXY = CombatFX.nodeXY(nr, nc);
            const ksEndXY = CombatFX.platXY(sov);
            spendEP(ai, 2);
            delete G.nodes[k];
            ai.orbit.push('red');
            SFX.play('orbit_gain');
            addLog(`${ai.name} used Kinetic Siphon to pull Red Telepastone (${nr},${nc}) into Orbit!`, 'text-purple-300 font-bold');
            render();
            CombatFX.playRedStoneSequence(ksStartXY, ksEndXY, 'catch', ai.id, () => {
              spawnCombatFloat(sov.row, sov.col, 'ABSORBED', 'heal');
              endActionTurn();
            });
            return true;
          }
        }
        return false;
      },
      tryPointDefenseBasic(ai, opp) {
        if (ai.energyPool < 2) return false;
        const lev = G.platforms.find(x => x.owner === ai.id && hasBpAbility(x, 'point_defense'));
        if (!lev) return false;
        const nearEnemy = G.platforms.find(x => x.owner === opp.id && platDist(lev, x.row, x.col) <= 1);
        if (!nearEnemy) return false;
        spendEP(ai, 2);
        const roll = d(4);
        const dmg = roll >= 3 ? 1 : 0;
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('attack', { r: lev.row, c: lev.col }, { r: nearEnemy.row, c: nearEnemy.col }, ai.id);
        }
        CombatFX.playPds(ai.id, lev, nearEnemy.row, nearEnemy.col);
        if (dmg > 0) CombatFX.playHitImpact(nearEnemy.row, nearEnemy.col, ai.id, false);
        SFX.play(dmg > 0 ? 'hit' : 'miss');
        spawnCombatFloat(nearEnemy.row, nearEnemy.col, dmg > 0 ? `-${dmg}` : 'MISS', dmg > 0 ? 'dmg' : 'blk');
        spawnD4RollChip(nearEnemy.row, nearEnemy.col, [roll], 'atk', 'PDS');
        addLog(`${ai.name} Point-Defense Swarm (d4=${roll}) deals ${dmg} dmg to ${nearEnemy.name}!`, 'text-purple-300');
        if (dmg > 0) { nearEnemy.hp -= dmg; if (nearEnemy.hp <= 0) destroyPlatform(nearEnemy, ai, opp); }
        endActionTurn();
        return true;
      },
      executeShrapnelMortar(ai, opp, sentinel, tr, tc) {
        spendEP(ai, 3);
        const roll = d(4);
        if (typeof setLastActionHighlight === 'function') {
          setLastActionHighlight('attack', { r: sentinel.row, c: sentinel.col }, { r: tr, c: tc }, ai.id);
        }
        CombatFX.playMortar(ai.id, sentinel, tr, tc, roll >= 3);
        spawnD4RollChip(tr, tc, [roll], 'atk', 'MRT');
        if (roll >= 3) {
          SFX.play('hit');
          spawnCombatFloat(tr, tc, '-1 SPLASH', 'dmg');
          addLog(`${ai.name} fired Shrapnel Mortar (d4=${roll}) at (${tr + 1},${tc + 1})!`, 'text-purple-300 font-bold');
          G.platforms.filter(x => x.owner === opp.id && platDist(x, tr, tc) <= 1).forEach(tp => {
            tp.hp -= Math.max(0, 1 - getEffectiveArmor(tp));
            if (tp.hp <= 0) destroyPlatform(tp, ai, opp, { skipApexDrain: true });
          });
          if (boardDist(opp.hero.row, opp.hero.col, tr, tc) <= 1 && !platformAt(opp.hero.row, opp.hero.col)) {
            opp.hp = Math.max(0, opp.hp - 1);
          }
        } else {
          SFX.play('miss');
          spawnCombatFloat(tr, tc, 'MISS', 'blk');
          addLog(`${ai.name}'s Shrapnel Mortar (d4=${roll}) missed!`, 'text-slate-400');
        }
        endActionTurn();
        return true;
      },
      scheduleUpperSearchTurn({ statusText, errorLabel, economyMode, delayMs = 40, run }) {
        const aiId = G.activePlayer;
        const oppId = aiId === 1 ? 2 : 1;
        const ai = G.players[aiId];
        const opp = G.players[oppId];
        if (!ai || ai.passed || !ai.isAI || G.winner) return;
        EngineBridge.setThinkingStatus(statusText);
        MatchTimer.after(delayMs, () => {
          try {
            if (!ai || ai.passed || !ai.isAI || G.winner) return;
            if (economyMode && runUpperAIPreSearchEconomy(ai, opp, economyMode)) return;
            run(aiId, oppId, ai, opp);
          } catch (err) {
            console.error(errorLabel, err);
            doPass();
          }
        }, { tag: 'ai' });
      }
    };

    function executeAIPendingHangarLaunch() {
      if (!isPendingHangarLaunch(G.activePlayer)) return false;
      const ai = G.players[G.activePlayer];
      const opp = G.players[G.activePlayer === 1 ? 2 : 1];
      const tp = G.platforms.find(x => x.id === G.pendingHangarLaunch.platId);
      if (!ai || !opp || !tp) {
        G.pendingHangarLaunch = null;
        return false;
      }
      const effRng = getEffectiveRange(tp, G);
      const atkTargets = [];
      for (const en of G.platforms) {
        if (en.owner === ai.id) continue;
        const cells = platCells(en).filter(([er, ec]) => platDist(tp, er, ec) >= 1 && platDist(tp, er, ec) <= effRng);
        if (cells.length > 0) {
          const [er, ec] = cells[0];
          const riding = isHeroRiding(opp, en);
          const pri = (en.hp <= tp.atk ? 120 : 60) + (riding ? 40 : 0) + (en.stars || 1) * 8;
          atkTargets.push({ r: er, c: ec, pri });
        }
      }
      if (platDist(tp, opp.hero.row, opp.hero.col) >= 1 && platDist(tp, opp.hero.row, opp.hero.col) <= effRng) {
        atkTargets.push({ r: opp.hero.row, c: opp.hero.col, pri: opp.hp <= tp.atk + 2 ? 200 : 110 });
      }
      if (atkTargets.length > 0) {
        atkTargets.sort((a, b) => b.pri - a.pri);
        UIState.fxPaused = false;
        G.actionMode = { type: 'attack', platId: tp.id, splitMode: false };
        onCellClick(atkTargets[0].r, atkTargets[0].c, true);
        return true;
      }
      const moveTargets = [];
      const enemyRef = G.platforms.find(x => x.owner !== ai.id) || opp.hero;
      for (let mr = 0; mr < 6; mr++) {
        for (let mc = 0; mc < 4; mc++) {
          const dMove = boardDist(tp.row, tp.col, mr, mc);
          if (dMove <= 0 || dMove > tp.move || !canMovePlatformTo(ai, mr, mc, tp)) continue;
          const distToEnemy = boardDist(mr, mc, enemyRef.row, enemyRef.col);
          const pri = 100 - distToEnemy * 10 - Math.abs(mr - 2.5) * 4;
          moveTargets.push({ r: mr, c: mc, pri });
        }
      }
      if (moveTargets.length > 0) {
        moveTargets.sort((a, b) => b.pri - a.pri);
        UIState.fxPaused = false;
        G.actionMode = { type: 'move_platform', platId: tp.id };
        onCellClick(moveTargets[0].r, moveTargets[0].c, true);
        return true;
      }
      G.pendingHangarLaunch = null;
      tp.freeBonusAction = false;
      endActionTurn();
      return true;
    }

    function runAITurn() {
      if (G.winner || UIState.menuPaused) return;
      if (isPendingHangarLaunch(G.activePlayer)) {
        executeAIPendingHangarLaunch();
        return;
      }
      const lvl = getPlayerAILevel(G.activePlayer);
      const activePers = G.aiPersonalities && G.aiPersonalities[G.activePlayer];
      if (lvl === 'normal_fsm') {
        if (RetroFSMEngine.takeTurn(NORMAL_FSM_PROFILE)) return;
      }
      const _fsmProf = activePers && (activePers.fsmProfile || (activePers.fsmProfileId && FSM_PROFILES[activePers.fsmProfileId]));
      if (_fsmProf) {
        if (lvl === 'very_hard' || lvl === 'extreme' || lvl === 'master' || lvl === 'masochist' || lvl === 'grandmaster' || lvl === 'final_boss' || lvl === 'alphatron') {
          RetroFSMEngine.syncPhaseOnly(_fsmProf);
        } else if (RetroFSMEngine.takeTurn(_fsmProf)) {
          return;
        }
      }
      if (activePers && activePers.archetype && (lvl === 'easy' || lvl === 'medium' || lvl === 'hard')) {
        if (ArchetypeAI.trySignatureMove(G, G.activePlayer, activePers.archetype)) return;
      }
      if (typeof BGM !== 'undefined' && BGM.playing) {
        BGM.prebuffer((lvl === 'alphatron' || lvl === 'final_boss' || lvl === 'masochist' || lvl === 'grandmaster' || lvl === 'master') ? 2.8 : 2.0);
      }
      if (lvl === 'easy') { runEasyAITurn(); return; }
      if (lvl === 'medium') { runMediumAITurn(); return; }
      if (lvl === 'hard') { runHardAITurn(); return; }
      if (lvl === 'very_hard') { runVeryHardAITurn(); return; }
      if (lvl === 'extreme') { runMasterAITurn(); return; }
      if (lvl === 'master') { runMasterV2AITurn(); return; }
      if (lvl === 'grandmaster') { runGrandmasterAITurn(); return; }
      if (lvl === 'masochist') { runMasochistAITurn(); return; }
      if (lvl === 'final_boss') { runFinalBossAITurn(); return; }
      if (lvl === 'alphatron') { runAlphatronAITurn(); return; }
      const ai = G.players[2];
      const opp = G.players[1];
      if (ai.passed || G.activePlayer !== 2) return;

      for (const pl of G.platforms.filter(x => x.owner === 2 && canUsePlatAction(ai, x))) {
        const cost = SHAPE_COST[pl.shape];
        if (ai.energyPool >= cost) {
          const enemyPlats = G.platforms.filter(x => x.owner === 1 && platDist(pl, x.row, x.col) <= getEffectiveRange(pl));
          if (enemyPlats.length > 0) {
            const t = enemyPlats[0];
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, t.row, t.col, t, null);
            return;
          }
          if (platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl)) {
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
            return;
          }
        }
      }

      for (const bay of getEquippedBays(ai)) {
          const bp = bay.blueprint;
          for (let r = 0; r <= 4; r++) {
            for (let c = 0; c < 4; c++) {
              const cost = getSummonCost(ai, bp, r, c);
              const backCell = canSummonAt(ai, bp, r, c);
              if (ai.energyPool >= cost && backCell) {
                spendEP(ai, cost);
                summonFromDockBay(ai, bay, r, c, backCell);
                SFX.play('stone');
                addLog(`${ai.name} summoned ${bp.name} at (${r + 1},${c + 1})!`, 'text-purple-300');
                endActionTurn();
                return;
              }
            }
          }
        }

        if (ai.hand.length > 0) {
          const affordableIdx = ai.hand.findIndex(b => b.stars <= ai.energyPool && getPilotLevel(ai) >= SHAPE_PILOT_REQ[b.shape] && !!getEmptyBayForShape(ai, b.shape));
          if (affordableIdx !== -1) {
            doEquipBlueprint(affordableIdx);
            return;
          }
        }

        if (ai.stonePool > 0 && ai.energyPool >= 2) {
          const targetR = Math.min(5, ai.hero.row + 1);
          for (const [nr, nc] of spaceNodes(targetR, ai.hero.col)) {
            const k = `${nr},${nc}`;
            if (!G.nodes[k] && !(nr === 3 && nc === 2)) {
              const cost = 1 + getEffectiveNodeDist(ai, nr, nc);
              if (ai.energyPool >= cost) {
                spendEP(ai, cost);
                ai.stonePool--;
                G.nodes[k] = { type: 'grey', owner: ai.id };
                SFX.play('stone');
                addLog(`${ai.name} placed a Summoning Stone at (${nr},${nc}).`, 'text-purple-300');
                endActionTurn();
                return;
              }
            }
          }
        }

      for (const pl of G.platforms.filter(x => x.owner === 2 && canUsePlatAction(ai, x))) {
        const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
        const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
        if (ai.energyPool >= cost && pl.row < 5 && canMovePlatformTo(ai, pl.row + 1, pl.col, pl)) {
          spendPlatAction(ai, pl);
          if (cost > 0) spendEP(ai, cost);
          if (useSlip) pl.slipstreamUsed = true;
          pl.row += 1;
          if (pl.shape === 'rect') pl.backRow += 1;
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          endActionTurn();
          return;
        }
      }

      if (ai.hand.length < getHandCap(ai) && ai.deck.length > 0 && ai.energyPool >= 1) {
        doDrawBlueprint();
        return;
      }

      if (ai.orbit.length < 6 && ai.energyPool >= 1 && ai.stonePool > 0) {
        doOrbitalMeditation();
        return;
      }

      doPass();
    }

    function runEasyAITurn() {
      const aiId = G.activePlayer;
      const oppId = aiId === 1 ? 2 : 1;
      const ai = G.players[aiId];
      const opp = G.players[oppId];
      if (ai.passed || G.winner) return;

      // 0. Cash Orbit Blue Stone according to personality blueOrbPolicy (eager retired after Opp 2)
      const _persEasy = G.aiPersonalities && G.aiPersonalities[ai.id];
      const _orbPolicyEasy = (_persEasy && _persEasy.blueOrbPolicy) ? _persEasy.blueOrbPolicy : 'eager';
      if (!ai.cashedBlueThisTurn && RetroFSMEngine.shouldCashBlueOrb(ai, opp, _orbPolicyEasy, 'SETUP')) {
        doCashBlueOrbit();
      }

      // 1. Prioritize lethal or high-value platform attacks (target lowest HP / highest tier)
      const readyPlats = G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0) || b.atk - a.atk);
      for (const pl of readyPlats) {
        const cost = SHAPE_COST[pl.shape];
        if (ai.energyPool >= cost) {
          const enemyPlats = G.platforms.filter(x => x.owner === oppId && platDist(pl, x.row, x.col) <= getEffectiveRange(pl))
            .sort((a, b) => a.hp - b.hp || b.stars - a.stars);
          if (enemyPlats.length > 0) {
            const t = enemyPlats[0];
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, t.row, t.col, t, null);
            return;
          }
          if (platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl)) {
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
            return;
          }
        }
      }

      // 2. Use Tectonic Sovereign Kinetic Siphon (2 EP) to pull Range-2 Red Telepastone into Orbit
      if (AIActionHelpers.tryKineticSiphon(ai, opp, ai.energyPool, false)) return;

      // 3. Use Judgement Leviathan Point-Defense Swarm (2 EP)
      if (AIActionHelpers.tryPointDefenseBasic(ai, opp)) return;

      // 4. Telepathrow finisher/snipe from Orbit when holding Red TJ and target is within effective range
      if (countOrbit(ai, 'red') > 0 && (countOrbit(ai, 'red') < (RED_WIN_TARGET - 2) || opp.hp <= 5) && ai.energyPool >= 4) {
        const lowPlat = G.platforms.filter(x => x.owner === oppId && x.hp <= 3).sort((a, b) => a.hp - b.hp)[0];
        const oppExposed = !G.platforms.some(x => x.owner === oppId && isHeroRiding(opp, x));
        if (lowPlat || (oppExposed && opp.hp <= 5)) {
          const forceEP = Math.min(3, ai.energyPool - 1);
          const tr = lowPlat ? lowPlat.row : opp.hero.row;
          const tc = lowPlat ? lowPlat.col : opp.hero.col;
          const throwDist = boardDist(ai.hero.row, ai.hero.col, tr, tc);
          if (forceEP * 2.5 - throwDist >= 1) {
            spendEP(ai, 1 + forceEP);
            ai.orbit.splice(ai.orbit.indexOf('red'), 1);
            resolveTelepathrow(ai, forceEP, throwDist, tr, tc, lowPlat || null, lowPlat ? null : opp);
            return;
          }
        }
      }

      // 5. Absorb nearby Red Telepastone on board to climb Pilot Level / Orbit win
      if (ai.orbit.length < 8 && ai.energyPool >= 2) {
        const oppHomeRow = oppId === 1 ? 5 : 0;
        const redTargets = Object.entries(G.nodes)
          .filter(([k, v]) => v.type === 'red')
          .map(([k]) => {
            const [nr, nc] = k.split(',').map(Number);
            return { k, nr, nc, cost: 1 + getEffectiveNodeDist(ai, nr, nc) };
          })
          .filter(t => (!hasHomeBaseAdvantage(opp) || (t.nr !== oppHomeRow && t.nr !== oppHomeRow + 1)) && t.cost <= ai.energyPool && t.cost <= 5)
          .sort((a, b) => a.cost - b.cost);
        if (redTargets.length > 0) {
          const t = redTargets[0];
          spendEP(ai, t.cost);
          initiateAbsorbOrDuel(ai, t.k, t.nr, t.nc);
          return;
        }
      }

      // 6. Summon strongest equipped Blueprint on the forwardmost legal space (P1/P2 symmetrical)
      const sortedRes = [...getEquippedBays(ai)].sort((a, b) => b.blueprint.stars - a.blueprint.stars);
      const summonRows = aiId === 2 ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5];
      for (const bay of sortedRes) {
        const bp = bay.blueprint;
        for (const r of summonRows) {
          for (let c = 0; c < 4; c++) {
            const cost = getSummonCost(ai, bp, r, c);
            const backCell = canSummonAt(ai, bp, r, c);
            if (ai.energyPool >= cost && backCell) {
              spendEP(ai, cost);
              summonFromDockBay(ai, bay, r, c, backCell);
              SFX.play('summon');
              addLog(`${ai.name} summoned ${bp.name} at (${r + 1},${c + 1})!`, 'text-purple-300 font-bold');
              endActionTurn();
              return;
            }
          }
        }
      }

      // 7. Equip best summonable card in hand to an empty Dock bay
      if (ai.hand.length > 0) {
        const pilotLv = getPilotLevel(ai);
        const candidates = ai.hand
          .map((b, idx) => ({ b, idx }))
          .filter(x => x.b.stars <= ai.energyPool && pilotLv >= SHAPE_PILOT_REQ[x.b.shape] && !!getEmptyBayForShape(ai, x.b.shape))
          .sort((a, b) => b.b.stars - a.b.stars);
        if (candidates.length > 0) {
          doEquipBlueprint(candidates[0].idx);
          return;
        }
      }

      // 8. Place Summoning Stone forward to enable summoning (P1/P2 symmetrical)
      if (ai.stonePool > 0 && ai.energyPool >= 2) {
        const stoneRows = aiId === 2
          ? Array.from({ length: Math.min(5, ai.hero.row + 2) + 1 }, (_, i) => Math.min(5, ai.hero.row + 2) - i).filter(r => r >= 0 && r <= 5)
          : Array.from({ length: 6 - Math.max(0, ai.hero.row - 2) }, (_, i) => Math.max(0, ai.hero.row - 2) + i).filter(r => r >= 0 && r <= 5);
        for (const r of stoneRows) {
          for (const [nr, nc] of spaceNodes(r, ai.hero.col)) {
            const k = `${nr},${nc}`;
            if (!G.nodes[k] && !(nr === 3 && nc === 2)) {
              const cost = 1 + getEffectiveNodeDist(ai, nr, nc);
              if (ai.energyPool >= cost && cost <= 3) {
                spendEP(ai, cost);
                ai.stonePool--;
                G.nodes[k] = { type: 'grey', owner: ai.id };
                SFX.play('stone');
                addLog(`${ai.name} placed a Summoning Stone at (${nr},${nc}).`, 'text-purple-300');
                endActionTurn();
                return;
              }
            }
          }
        }
      }

      // 9. Advance platforms toward nearest enemy platform or Hero
      for (const pl of G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))) {
        const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
        const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
        if (ai.energyPool < cost) continue;
        const nearestEnemyPlat = G.platforms
          .filter(x => x.owner === oppId)
          .sort((a, b) => platDist(pl, a.row, a.col) - platDist(pl, b.row, b.col))[0];
        const target = nearestEnemyPlat || { row: opp.hero.row, col: opp.hero.col };
        let bestMove = null;
        let bestDist = platDist(pl, target.row, target.col);
        for (let r = 0; r <= 5; r++) {
          for (let c = 0; c < 4; c++) {
            const mDist = boardDist(pl.row, pl.col, r, c);
            if (mDist > 0 && mDist <= pl.move && canMovePlatformTo(ai, r, c, pl)) {
              const dToT = boardDist(r, c, target.row, target.col);
              if (dToT < bestDist) { bestDist = dToT; bestMove = [r, c]; }
            }
          }
        }
        if (bestMove) {
          const oldR = pl.row, oldC = pl.col;
          const wasRiding = isHeroRiding(ai, pl);
          const dr = bestMove[0] - pl.row, dc = bestMove[1] - pl.col;
          spendPlatAction(ai, pl);
          if (cost > 0) spendEP(ai, cost);
          if (useSlip) pl.slipstreamUsed = true;
          pl.row = bestMove[0]; pl.col = bestMove[1];
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasRiding) { ai.hero.row += dr; ai.hero.col += dc; }
          G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? ai.id : null, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: oldR, c: oldC }, { r: pl.row, c: pl.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
          endActionTurn();
          return;
        }
      }

      // 10. Draw blueprint if hand has room and no affordable cards
      if (ai.hand.length < getHandCap(ai) && ai.deck.length > 0 && ai.energyPool >= 2) {
        doDrawBlueprint();
        return;
      }

      // 12. Power Meditate if Regen <= 3 and 3+ EP left, else Orbital Meditation
      if (ai.regen <= 3 && ai.energyPool >= 3) {
        spendEP(ai, 3);
        ai.regen = Math.min(6, ai.regen + 2);
        ai.passed = true;
        SFX.play('meditate');
        addLog(`${ai.name} used Power Meditate (3 EP, Closing Action): Regen ${ai.regen} & Turn Passed.`, 'text-purple-300');
        endActionTurn();
        return;
      }
      if (ai.orbit.length < 8 && ai.energyPool >= 1 && (ai.stonePool > 0 || ai.energyBank > 0)) {
        doOrbitalMeditation();
        return;
      }

      doPass();
    }

    function runMediumAITurn() {
      const aiId = G.activePlayer;
      const oppId = aiId === 1 ? 2 : 1;
      const ai = G.players[aiId];
      const opp = G.players[oppId];
      if (ai.passed || !ai.isAI || G.winner) return;

      const aiRiding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
      const oppRiding = G.platforms.find(x => x.owner === oppId && isHeroRiding(opp, x));

      // 0. Cash Orbit Blue Stone according to personality blueOrbPolicy (no eager cashing by default)
      const _persMed = G.aiPersonalities && G.aiPersonalities[ai.id];
      const _orbPolicyMed = (_persMed && _persMed.blueOrbPolicy) ? _persMed.blueOrbPolicy : 'emergency';
      if (!ai.cashedBlueThisTurn && RetroFSMEngine.shouldCashBlueOrb(ai, opp, _orbPolicyMed, 'SETUP')) {
        doCashBlueOrbit();
      }

      // 1. Prioritize attacks: target killable units or the platform opp is riding!
      const readyPlats = G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0) || b.atk - a.atk);
      for (const pl of readyPlats) {
        const cost = SHAPE_COST[pl.shape];
        if (ai.energyPool >= cost) {
          const enemyPlats = G.platforms.filter(x => x.owner === oppId && platDist(pl, x.row, x.col) <= getEffectiveRange(pl))
            .sort((a, b) => {
              const aShield = (oppRiding && a.id === oppRiding.id) ? -10 : 0;
              const bShield = (oppRiding && b.id === oppRiding.id) ? -10 : 0;
              return (aShield + a.hp) - (bShield + b.hp) || b.stars - a.stars;
            });
          if (enemyPlats.length > 0) {
            const t = enemyPlats[0];
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, t.row, t.col, t, null);
            return;
          }
          if (platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl)) {
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
            return;
          }
        }
      }

      // 2. Mount adjacent friendly platform if Hero is unmounted (for Platform Shield + unlimited piloted actions!)
      if (!aiRiding && ai.energyPool >= 1) {
        const adjPlat = G.platforms
          .filter(x => x.owner === aiId && boardDist(ai.hero.row, ai.hero.col, x.row, x.col) === 1)
          .sort((a, b) => b.hp - a.hp)[0];
        if (adjPlat) {
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
          spendEP(ai, 1);
          ai.hero.row = adjPlat.row;
          ai.hero.col = adjPlat.col;
          G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} mounted ${adjPlat.name} at (${adjPlat.row + 1},${adjPlat.col + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      }

      // 3. Tectonic Sovereign Kinetic Siphon (2 EP)
      if (AIActionHelpers.tryKineticSiphon(ai, opp, ai.energyPool, false)) return;

      // 4. Leviathan Point-Defense Swarm (2 EP)
      if (AIActionHelpers.tryPointDefenseBasic(ai, opp)) return;

      // 5. Telepathrow finisher/snipe targeting oppRiding, enemy platform, or opp Hero within effective range
      if (countOrbit(ai, 'red') > 0 && (countOrbit(ai, 'red') < (RED_WIN_TARGET - 2) || opp.hp <= 5) && ai.energyPool >= 4) {
        const targetP = oppRiding || G.platforms.filter(x => x.owner === oppId).sort((a, b) => a.hp - b.hp)[0];
        if (targetP || !oppRiding) {
          const forceEP = Math.min(ai.energyPool >= 10 ? 5 : 4, ai.energyPool - 1);
          const tr = targetP ? targetP.row : opp.hero.row;
          const tc = targetP ? targetP.col : opp.hero.col;
          const throwDist = boardDist(ai.hero.row, ai.hero.col, tr, tc);
          if (forceEP * 2.5 - throwDist >= 1) {
            spendEP(ai, 1 + forceEP);
            ai.orbit.splice(ai.orbit.indexOf('red'), 1);
            resolveTelepathrow(ai, forceEP, throwDist, tr, tc, targetP || null, targetP ? null : opp);
            return;
          }
        }
      }

      // 6. Absorb reachable Red Telepastone (up to 6 EP) to control center & climb Pilot Lv
      if (ai.orbit.length < 8 && ai.energyPool >= 2) {
        const oppHomeRow = oppId === 1 ? 5 : 0;
        const redTargets = Object.entries(G.nodes)
          .filter(([k, v]) => v.type === 'red')
          .map(([k]) => {
            const [nr, nc] = k.split(',').map(Number);
            return { k, nr, nc, cost: 1 + getEffectiveNodeDist(ai, nr, nc) };
          })
          .filter(t => (!hasHomeBaseAdvantage(opp) || (t.nr !== oppHomeRow && t.nr !== oppHomeRow + 1)) && t.cost <= ai.energyPool)
          .sort((a, b) => a.cost - b.cost);
        if (redTargets.length > 0) {
          const t = redTargets[0];
          spendEP(ai, t.cost);
          initiateAbsorbOrDuel(ai, t.k, t.nr, t.nc);
          return;
        }
      }

      // 7. Protect Regen Floor: if Regen <= 3 and EP >= 2, rebuild Regen before over-summoning
      if (ai.regen <= 3 && ai.energyPool >= 2) {
        const boost = Math.min(6 - ai.regen, Math.min(3, ai.energyPool));
        doPowerMeditate(boost);
        return;
      }

      // 8. Summon strongest equipped Blueprint (preferring Hero's current space for free mount, or forward toward center)
      const sortedRes = [...getEquippedBays(ai)].sort((a, b) => b.blueprint.stars - a.blueprint.stars);
      for (const bay of sortedRes) {
        const bp = bay.blueprint;
        if (ai.regen - SHAPE_STONES[bp.shape] < 2) continue;
        const candidates = [];
        for (let r = 4; r >= 0; r--) {
          for (let c = 0; c < 4; c++) {
            const cost = getSummonCost(ai, bp, r, c);
            const backCell = canSummonAt(ai, bp, r, c);
            if (ai.energyPool >= cost && backCell) {
              const onHero = (r === ai.hero.row && c === ai.hero.col) ? -10 : 0;
              const distToOpp = boardDist(r, c, opp.hero.row, opp.hero.col) * 0.4;
              const centerScore = Math.abs(r - 2.5) + Math.abs(c - 1.5);
              candidates.push({ r, c, cost, backCell, score: onHero + distToOpp + centerScore * 0.5 });
            }
          }
        }
        candidates.sort((a, b) => a.score - b.score);
        if (candidates.length > 0) {
          const best = candidates[0];
          spendEP(ai, best.cost);
          summonFromDockBay(ai, bay, best.r, best.c, best.backCell);
          SFX.play('summon');
          addLog(`${ai.name} summoned ${bp.name} at (${best.r + 1},${best.c + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      }

      // 9. Equip best summonable card in hand
      if (ai.hand.length > 0) {
        const pilotLv = getPilotLevel(ai);
        const candidates = ai.hand
          .map((b, idx) => ({ b, idx }))
          .filter(x => x.b.stars <= ai.energyPool && pilotLv >= SHAPE_PILOT_REQ[x.b.shape] && !!getEmptyBayForShape(ai, x.b.shape))
          .sort((a, b) => b.b.stars - a.b.stars);
        if (candidates.length > 0) {
          doEquipBlueprint(candidates[0].idx);
          return;
        }
      }

      // 10. Place Summoning Stone (from Pool or Orbit) forward across any column to unlock summons
      const hasGreyOrbit = countOrbit(ai, 'grey') > 0;
      if ((ai.stonePool > 0 || hasGreyOrbit) && ai.energyPool >= 2) {
        const stoneCandidates = [];
        const maxStoneCost = ai.energyPool >= 10 ? 5 : 3;
        for (let r = 4; r >= 0; r--) {
          for (let c = 0; c < 4; c++) {
            for (const [nr, nc] of spaceNodes(r, c)) {
              const k = `${nr},${nc}`;
              if (!G.nodes[k] && !(nr === 3 && nc === 2)) {
                const cost = 1 + getEffectiveNodeDist(ai, nr, nc);
                if (ai.energyPool >= cost && cost <= maxStoneCost) {
                  const existingAdj = spaceNodes(r, c).filter(([ar, ac]) => G.nodes[`${ar},${ac}`]).length;
                  const score = cost - existingAdj * 1.5 - nr * 0.25;
                  stoneCandidates.push({ nr, nc, cost, score });
                }
              }
            }
          }
        }
        stoneCandidates.sort((a, b) => a.score - b.score);
        if (stoneCandidates.length > 0) {
          const st = stoneCandidates[0];
          spendEP(ai, st.cost);
          if (ai.stonePool > 0) ai.stonePool--;
          else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
          G.nodes[`${st.nr},${st.nc}`] = { type: 'grey', owner: ai.id };
          SFX.play('stone');
          addLog(`${ai.name} placed a Summoning Stone at (${st.nr},${st.nc}).`, 'text-purple-300');
          endActionTurn();
          return;
        }
      }

      // 11. Advance platforms (especially piloted platform!) toward nearest enemy platform or Hero
      const movable = G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0));
      for (const pl of movable) {
        const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
        const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
        if (ai.energyPool < cost) continue;
        const nearestOppPlat = G.platforms.filter(x => x.owner === oppId).sort((a, b) => platDist(pl, a.row, a.col) - platDist(pl, b.row, b.col))[0];
        const target = oppRiding || nearestOppPlat || { row: opp.hero.row, col: opp.hero.col };
        let bestMove = null;
        let bestDist = platDist(pl, target.row, target.col);
        const sumRows = aiId === 1 ? [5,4,3,2,1] : [0,1,2,3,4];
          for (const r of sumRows) {
          for (let c = 0; c < 4; c++) {
            const mDist = boardDist(pl.row, pl.col, r, c);
            if (mDist > 0 && mDist <= pl.move && canMovePlatformTo(ai, r, c, pl)) {
              const dr = r - pl.row, dc = c - pl.col;
              const dToT = pl.shape === 'rect'
                ? Math.min(boardDist(r, c, target.row, target.col), boardDist(pl.backRow + dr, pl.backCol + dc, target.row, target.col))
                : boardDist(r, c, target.row, target.col);
              if (dToT < bestDist) { bestDist = dToT; bestMove = [r, c]; }
            }
          }
        }
        if (bestMove) {
          const oldR = pl.row, oldC = pl.col;
          const wasRiding = isHeroRiding(ai, pl);
          const dr = bestMove[0] - pl.row, dc = bestMove[1] - pl.col;
          spendPlatAction(ai, pl);
          if (cost > 0) spendEP(ai, cost);
          if (useSlip) pl.slipstreamUsed = true;
          pl.row = bestMove[0]; pl.col = bestMove[1];
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasRiding) { ai.hero.row += dr; ai.hero.col += dc; }
          G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? ai.id : null, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: oldR, c: oldC }, { r: pl.row, c: pl.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
          endActionTurn();
          return;
        }
      }

      // 12. If unmounted and has spare EP (>= 3), walk Hero toward friendly platform, Telepastone, or enemy Hero
      if (!aiRiding && ai.energyPool >= 3) {
        const ownPlat = G.platforms.filter(x => x.owner === aiId).sort((a, b) => boardDist(ai.hero.row, ai.hero.col, a.row, a.col) - boardDist(ai.hero.row, ai.hero.col, b.row, b.col))[0];
        const goal = ownPlat ? { row: ownPlat.row, col: ownPlat.col } : { row: opp.hero.row, col: opp.hero.col };
        const curD = boardDist(ai.hero.row, ai.hero.col, goal.row, goal.col);
        const dirs = [[1,0],[0,-1],[0,1],[-1,0]];
        let bestStep = null;
        let bestStepD = curD;
        for (const [dr, dc] of dirs) {
          const nr = ai.hero.row + dr, nc = ai.hero.col + dc;
          if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
            const occ = platformAt(nr, nc);
            const eh = heroAt(nr, nc);
            if ((!occ || occ.owner === aiId) && (!eh || eh.id === aiId)) {
              const dGoal = boardDist(nr, nc, goal.row, goal.col);
              if (dGoal < bestStepD) { bestStepD = dGoal; bestStep = [nr, nc]; }
            }
          }
        }
        if (bestStep) {
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
          spendEP(ai, 1);
          ai.hero.row = bestStep[0]; ai.hero.col = bestStep[1];
          G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} advanced Hero to (${bestStep[0] + 1},${bestStep[1] + 1}) for 1 EP.`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, bestStep[0], bestStep[1], null);
          endActionTurn();
          return;
        }
      }

      // 13. Draw blueprint if hand has room
      if (ai.hand.length < getHandCap(ai) && ai.deck.length > 0 && ai.energyPool >= 2) {
        doDrawBlueprint();
        return;
      }

      // 14. Closing Orbital Meditation if Orbit < 8
      if (ai.orbit.length < 8 && ai.energyPool >= 1 && (ai.stonePool > 0 || ai.energyBank > 0)) {
        doOrbitalMeditation();
        return;
      }

      doPass();
    }

    function runHardAITurn() {
      const aiId = G.activePlayer;
      const oppId = aiId === 1 ? 2 : 1;
      const ai = G.players[aiId];
      const opp = G.players[oppId];
      if (ai.passed || !ai.isAI || G.winner) return;

      const aiRiding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
      const oppRiding = G.platforms.find(x => x.owner === oppId && isHeroRiding(opp, x));
      const oppHasThreat = countOrbit(opp, 'red') > 0 || G.platforms.some(x => x.owner === oppId);
      const reserveEP = opp.hp <= 6 ? 0 : (oppHasThreat ? 2 : 1);
      const spendableEP = Math.max(0, ai.energyPool - reserveEP);
      const pilotLv = getPilotLevel(ai);

      if (!ai.cashedBlueThisTurn && ai.energyPool < 10 && countOrbit(ai, 'blue') > 0 && ai.energyPool < 18) {
        doCashBlueOrbit();
      }

      // 1. High-value attacks & special abilities (Obliteration Beam, Combat Attack, Blitz, Mortar, Swarm)
      const readyPlats = G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0) || b.atk - a.atk);

      for (const pl of readyPlats) {
        const cost = SHAPE_COST[pl.shape];
        if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound && ai.energyPool >= cost && platDist(pl, opp.hero.row, opp.hero.col) >= 1 && platDist(pl, opp.hero.row, opp.hero.col) <= pl.range) {
          if (spendableEP >= cost || opp.hp <= 6) {
            pl.obliteratedThisRound = true;
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp, null, true);
            return;
          }
        }
        if (ai.energyPool >= cost) {
          const enemyPlats = G.platforms.filter(x => x.owner === oppId && platDist(pl, x.row, x.col) <= getEffectiveRange(pl))
            .sort((a, b) => {
              const aKill = a.hp <= Math.ceil(pl.atk * 0.6) ? -12 : 0;
              const bKill = b.hp <= Math.ceil(pl.atk * 0.6) ? -12 : 0;
              const aShield = (oppRiding && a.id === oppRiding.id) ? -6 : 0;
              const bShield = (oppRiding && b.id === oppRiding.id) ? -6 : 0;
              return (aKill + aShield + a.hp) - (bKill + bShield + b.hp) || b.stars - a.stars;
            });
          if (enemyPlats.length > 0 && (spendableEP >= cost || enemyPlats[0].hp <= pl.atk)) {
            const t = enemyPlats[0];
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, t.row, t.col, t, null);
            return;
          }
          if (platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl) && (spendableEP >= cost || opp.hp <= pl.atk)) {
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
            return;
          }
        }
        // Shock Vanguard Blitz (2 EP): move up to 2 & attack adjacent enemy
        if (hasBpAbility(pl, 'shock_vanguard') && ai.energyPool >= 2 + cost) {
          const nearestBlitzPlat = G.platforms.filter(x => x.owner === oppId).sort((a, b) => platDist(pl, a.row, a.col) - platDist(pl, b.row, b.col))[0];
          const blitzTarget = oppRiding || nearestBlitzPlat || opp.hero;
          const tRow = blitzTarget.row !== undefined ? blitzTarget.row : opp.hero.row;
          const tCol = blitzTarget.col !== undefined ? blitzTarget.col : opp.hero.col;
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 4; c++) {
              const md = boardDist(pl.row, pl.col, r, c);
              if (md > 0 && md <= pl.move && canMovePlatformTo(ai, r, c, pl) && boardDist(r, c, tRow, tCol) <= 1) {
                const wasRiding = isHeroRiding(ai, pl);
                spendPlatAction(ai, pl);
                spendEP(ai, 2 + cost);
                pl.row = r; pl.col = c;
                if (wasRiding) { ai.hero.row = r; ai.hero.col = c; }
                G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? ai.id : null, ts: Date.now() };
                const tp = platformAt(tRow, tCol);
                const th = heroAt(tRow, tCol);
                resolveCombatAttack(ai, pl, tRow, tCol, tp && tp.owner === oppId ? tp : null, th && th.id === oppId ? th : null);
                return;
              }
            }
          }
        }
      }

      // 0-action special abilities (Mortar / Swarm) when enemy is low or clustered
      if (spendableEP >= 3) {
        // P3 Lower-tier parity: greedy triggers for Nanite Mend, Phase Barrage, Cataclysm Core, Split Focus, and Point-Defense
      for (const pl of G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))) {
        if (hasBpAbility(pl, 'nanite_mend') && !pl.mendedThisRound && ai.energyPool >= 2) {
          const healTgt = G.platforms
            .filter(a => a.owner === aiId && a.hp < a.maxHp && platDist(pl, a.row, a.col) <= 2)
            .sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp) || (b.stars - a.stars))[0];
          if (healTgt && SimEngine.executeBatchAbility(ai, opp, { type: 'nanite_mend', platId: pl.id, targetId: healTgt.id, r: healTgt.row, c: healTgt.col, cost: 2 })) return;
        }
        if (hasBpAbility(pl, 'cataclysm_core') && !pl.cataclysmUsed && ai.energyPool >= 4) {
          let bestZ = null, bestScore = 0;
          for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 3; c++) {
              if (platDist(pl, r, c) > 3) continue;
              const zc = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
              const hits = G.platforms.filter(en => en.owner === oppId && platCells(en).some(([er, ec]) => zc.some(([zr, zc2]) => er === zr && ec === zc2)));
              const kills = hits.filter(en => en.hp <= 2 && !hasTetherWallProtection(en, G)).length;
              const sc = hits.length * 2 + kills * 3;
              if ((hits.length >= 2 || kills >= 1) && sc > bestScore) { bestScore = sc; bestZ = { r, c }; }
            }
          }
          if (bestZ && SimEngine.executeBatchAbility(ai, opp, { type: 'cataclysm_core', platId: pl.id, r: bestZ.r, c: bestZ.c, cost: 4 })) return;
        }
        if (hasBpAbility(pl, 'phase_barrage') && !pl.phaseBarrageUsed && ai.energyPool >= 3) {
          const pbTgt = G.platforms
            .filter(en => en.owner === oppId && platDist(pl, en.row, en.col) <= 3)
            .sort((a, b) => getEffectiveArmor(b) - getEffectiveArmor(a) || a.hp - b.hp)[0];
          if (pbTgt && SimEngine.executeBatchAbility(ai, opp, { type: 'phase_barrage', platId: pl.id, targetId: pbTgt.id, r: pbTgt.row, c: pbTgt.col, cost: 3 })) return;
        }
        if (hasBpAbility(pl, 'split_focus') && ai.energyPool >= 1) {
          const adj = G.platforms.filter(en => en.owner === oppId && platDist(pl, en.row, en.col) <= getEffectiveRange(pl));
          if (adj.length >= 2) {
            spendPlatAction(ai, pl); spendEP(ai, 1);
            resolveCombatAttack(ai, pl, adj[1].row, adj[1].col, adj[1], null, { r: adj[0].row, c: adj[0].col, targetPlat: adj[0], targetHero: null });
            return;
          }
        }
      }
      const pdsLev = G.platforms.find(x => x.owner === aiId && hasBpAbility(x, 'point_defense'));
      if (pdsLev && ai.energyPool >= 2) {
        const adjEn = G.platforms.find(en => en.owner === oppId && platDist(pdsLev, en.row, en.col) === 1 && en.hp <= 1);
        if (adjEn) {
          UIState.fxPaused = false;
          G.actionMode = { type: 'pds', platId: pdsLev.id };
          onCellClick(adjEn.row, adjEn.col, true);
          return;
        }
      }

      const sentinel = G.platforms.find(x => x.owner === aiId && hasBpAbility(x, 'shrapnel_mortar'));
        if (sentinel) {
          const nearestMortarPlat = G.platforms.filter(x => x.owner === oppId).sort((a, b) => platDist(sentinel, a.row, a.col) - platDist(sentinel, b.row, b.col))[0];
          const tgt = oppRiding || nearestMortarPlat || opp.hero;
          const tr = tgt.row !== undefined ? tgt.row : opp.hero.row;
          const tc = tgt.col !== undefined ? tgt.col : opp.hero.col;
          if (platDist(sentinel, tr, tc) === 2) { AIActionHelpers.executeShrapnelMortar(ai, opp, sentinel, tr, tc); return; }
        }
      }

      // 2. Mount best friendly platform (upgrade from unmounted or weaker shape to Rect/Square)
      if (ai.energyPool >= 1) {
        const shapeRank = { rect: 3, square: 2, circle: 1 };
        const curRank = aiRiding ? shapeRank[aiRiding.shape] : 0;
        const adjUpgrade = G.platforms
          .filter(x => x.owner === aiId && boardDist(ai.hero.row, ai.hero.col, x.row, x.col) === 1 && shapeRank[x.shape] > curRank)
          .sort((a, b) => (shapeRank[b.shape] - shapeRank[a.shape]) || b.hp - a.hp)[0];
        if (adjUpgrade) {
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
          spendEP(ai, 1);
          ai.hero.row = adjUpgrade.row;
          ai.hero.col = adjUpgrade.col;
          G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} mounted ${adjUpgrade.name} at (${adjUpgrade.row + 1},${adjUpgrade.col + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
        if (!aiRiding) {
          const targetPlat = G.platforms
            .filter(x => x.owner === aiId)
            .sort((a, b) => (shapeRank[b.shape] - shapeRank[a.shape]) || (boardDist(ai.hero.row, ai.hero.col, a.row, a.col) - boardDist(ai.hero.row, ai.hero.col, b.row, b.col)))[0];
          if (targetPlat) {
            const curD = boardDist(ai.hero.row, ai.hero.col, targetPlat.row, targetPlat.col);
            let bestStep = null;
            let bestStepD = curD;
            for (const [dr, dc] of [[1,0],[0,-1],[0,1],[-1,0]]) {
              const nr = ai.hero.row + dr, nc = ai.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = platformAt(nr, nc);
                const eh = heroAt(nr, nc);
                if ((!occ || occ.owner === aiId) && (!eh || eh.id === aiId)) {
                  const dP = boardDist(nr, nc, targetPlat.row, targetPlat.col);
                  if (dP < bestStepD) { bestStepD = dP; bestStep = [nr, nc]; }
                }
              }
            }
            if (bestStep) {
              const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
              spendEP(ai, 1);
              ai.hero.row = bestStep[0];
              ai.hero.col = bestStep[1];
              G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
              if (typeof setLastActionHighlight === 'function') {
                setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
              }
              SFX.play('click');
              addLog(`${ai.name} moved Hero toward ${targetPlat.name} (${bestStep[0] + 1},${bestStep[1] + 1}) for 1 EP.`, 'text-purple-300');
              triggerRetaliatoryJudgement(ai, bestStep[0], bestStep[1], null);
              endActionTurn();
              return;
            }
          }
        }
      }

      // 3. Absorb Red Telepastones (especially center 3,2)
      if (ai.orbit.length < 8 && ai.energyPool >= 2) {
        const oppHomeRow = oppId === 1 ? 5 : 0;
        const redTargets = Object.entries(G.nodes)
          .filter(([k, v]) => v.type === 'red')
          .map(([k]) => {
            const [nr, nc] = k.split(',').map(Number);
            return { k, nr, nc, cost: 1 + getEffectiveNodeDist(ai, nr, nc) };
          })
          .filter(t => (!hasHomeBaseAdvantage(opp) || (t.nr !== oppHomeRow && t.nr !== oppHomeRow + 1)) && (spendableEP >= t.cost || (t.nr === 3 && t.nc === 2 && ai.energyPool >= t.cost)))
          .filter(t => (ai.energyPool - t.cost) >= opp.energyPool - 2 || spaceToNodeDist(opp.hero.row, opp.hero.col, t.nr, t.nc) > 2)
          .sort((a, b) => a.cost - b.cost);
        if (redTargets.length > 0) {
          const t = redTargets[0];
          spendEP(ai, t.cost);
          initiateAbsorbOrDuel(ai, t.k, t.nr, t.nc);
          return;
        }
      }

      // 4. Tectonic Sovereign Kinetic Siphon (2 EP)
      if (AIActionHelpers.tryKineticSiphon(ai, opp, spendableEP, true)) return;

      // 5. Telepathrow when enemy is low on EP or low HP
      if ((opp.energyPool <= 1 || opp.hp <= 4) && countOrbit(ai, 'red') > 0 && (countOrbit(ai, 'red') < (RED_WIN_TARGET - 2) || opp.hp <= 4) && ai.energyPool >= 3) {
        const targetP = oppRiding || G.platforms.filter(x => x.owner === oppId).sort((a, b) => a.hp - b.hp)[0];
        const tr = targetP ? targetP.row : opp.hero.row;
        const tc = targetP ? targetP.col : opp.hero.col;
        const throwDist = boardDist(ai.hero.row, ai.hero.col, tr, tc);
        const forceEP = Math.min(4, Math.max(1, ai.energyPool - 1));
        if (ai.energyPool >= 1 + forceEP && forceEP * 2.5 - throwDist >= 1.5) {
          spendEP(ai, 1 + forceEP);
          ai.orbit.splice(ai.orbit.indexOf('red'), 1);
          resolveTelepathrow(ai, forceEP, throwDist, tr, tc, targetP || null, targetP ? null : opp);
          return;
        }
      }

      // 6. Summon strongest equipped Blueprint (preferring Hero's space or safe forward spot)
      const sortedRes = [...getEquippedBays(ai)].sort((a, b) => {
        const sOrder = { rect: 3, square: 2, circle: 1 };
        return (sOrder[b.shape] - sOrder[a.shape]) || (b.blueprint.stars - a.blueprint.stars);
      });
      for (const bay of sortedRes) {
        const bp = bay.blueprint;
        const minRegen = G.platforms.filter(x => x.owner === aiId).length === 0 ? 1 : 2;
        if (ai.regen - SHAPE_STONES[bp.shape] < minRegen) continue;
        const candidates = [];
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 4; c++) {
            const dist = boardDist(ai.hero.row, ai.hero.col, r, c);
            const cost = getSummonCost(ai, bp, r, c);
            const backCell = canSummonAt(ai, bp, r, c);
            if ((spendableEP >= cost || (G.platforms.filter(x => x.owner === aiId).length === 0 && ai.energyPool >= cost)) && backCell) {
              const onHero = (r === ai.hero.row && c === ai.hero.col) ? -14 : 0;
              const enemyDist = boardDist(r, c, opp.hero.row, opp.hero.col);
              candidates.push({ r, c, cost, backCell, score: onHero + dist * 1.2 + enemyDist * 0.4 });
            }
          }
        }
        candidates.sort((a, b) => a.score - b.score);
        if (candidates.length > 0) {
          const best = candidates[0];
          spendEP(ai, best.cost);
          summonFromDockBay(ai, bay, best.r, best.c, best.backCell);
          SFX.play('summon');
          addLog(`${ai.name} summoned ${bp.name} at (${best.r + 1},${best.c + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      }

      // 7. Equip playable Blueprints (prioritize shapes matching current Pilot Level)
      if (ai.hand.length > 0) {
        const candidates = ai.hand
          .map((b, idx) => {
            const playableNow = pilotLv >= SHAPE_PILOT_REQ[b.shape];
            const prio = (playableNow ? 100 : 0) + (b.shape === 'rect' ? 20 : (b.shape === 'square' ? 12 : 6)) + b.stars;
            return { b, idx, prio, playableNow };
          })
          .filter(x => x.b.stars <= spendableEP && !!getEmptyBayForShape(ai, x.b.shape) && (x.playableNow || ai.orbit.length >= SHAPE_PILOT_REQ[x.b.shape] * 2 - 1))
          .sort((a, b) => b.prio - a.prio);
        if (candidates.length > 0) {
          doEquipBlueprint(candidates[0].idx);
          return;
        }
      }

      // 8. Place Summoning Stone clustered near Hero / existing stones (rows 0-3, never 3,2)
      const hasGreyOrbit = countOrbit(ai, 'grey') > 0;
      if ((ai.stonePool > 0 || hasGreyOrbit) && spendableEP >= 1) {
        const stoneCandidates = [];
        for (const r of (aiId === 1 ? [5,4,3,2] : [0,1,2,3])) {
          for (let c = 0; c < 4; c++) {
            for (const [nr, nc] of spaceNodes(r, c)) {
              const k = `${nr},${nc}`;
              if (!G.nodes[k] && !(nr === 3 && nc === 2)) {
                const dist = getEffectiveNodeDist(ai, nr, nc);
                const cost = 1 + dist;
                if (spendableEP >= cost && cost <= 3) {
                  const existingAdj = spaceNodes(r, c).filter(([ar, ac]) => G.nodes[`${ar},${ac}`]).length;
                  const onHeroBonus = (r === ai.hero.row && c === ai.hero.col) ? -2.5 : 0;
                  stoneCandidates.push({ nr, nc, cost, score: cost + onHeroBonus - existingAdj * 2.2 });
                }
              }
            }
          }
        }
        stoneCandidates.sort((a, b) => a.score - b.score);
        if (stoneCandidates.length > 0) {
          const st = stoneCandidates[0];
          spendEP(ai, st.cost);
          if (ai.stonePool > 0) ai.stonePool--;
          else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
          G.nodes[`${st.nr},${st.nc}`] = { type: 'grey', owner: aiId };
          SFX.play('stone');
          addLog(`${ai.name} placed a Summoning Stone at (${st.nr},${st.nc}).`, 'text-purple-300');
          endActionTurn();
          return;
        }
      }

      // 9. Advance platforms into attack range of enemy units or enemy Hero (all rows 0-5)
      const movable = G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0));
      for (const pl of movable) {
        const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
        const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
        if (spendableEP < cost) continue;
        const target = oppRiding || G.platforms.filter(x => x.owner === oppId).sort((a, b) => a.hp - b.hp)[0] || opp.hero;
        const tRow = target.row !== undefined ? target.row : opp.hero.row;
        const tCol = target.col !== undefined ? target.col : opp.hero.col;
        const curDist = platDist(pl, tRow, tCol);
        if (curDist <= getEffectiveRange(pl)) continue; // Already in range; don't walk past target
        let bestMove = null;
        let bestDist = curDist;
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 4; c++) {
            const mDist = boardDist(pl.row, pl.col, r, c);
            if (mDist > 0 && mDist <= pl.move && canMovePlatformTo(ai, r, c, pl)) {
              const dr = r - pl.row, dc = c - pl.col;
              const dToT = pl.shape === 'rect'
                ? Math.min(boardDist(r, c, tRow, tCol), boardDist(pl.backRow + dr, pl.backCol + dc, tRow, tCol))
                : boardDist(r, c, tRow, tCol);
              if (dToT < bestDist) { bestDist = dToT; bestMove = [r, c]; }
            }
          }
        }
        if (bestMove) {
          const oldR = pl.row, oldC = pl.col;
          const wasRiding = isHeroRiding(ai, pl);
          const dr = bestMove[0] - pl.row, dc = bestMove[1] - pl.col;
          spendPlatAction(ai, pl);
          if (cost > 0) spendEP(ai, cost);
          if (useSlip) pl.slipstreamUsed = true;
          pl.row = bestMove[0]; pl.col = bestMove[1];
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasRiding) { ai.hero.row += dr; ai.hero.col += dc; }
          G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? ai.id : null, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') {
            setLastActionHighlight('move', { r: oldR, c: oldC }, { r: pl.row, c: pl.col }, ai.id);
          }
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
          endActionTurn();
          return;
        }
      }

      // 10. Draw Blueprint up to Pilot Level hand cap (if deck or discard has cards)
      if (ai.hand.length < getHandCap(ai) && (ai.deck.length > 0 || ai.discard.length > 0) && spendableEP >= 1) {
        doDrawBlueprint();
        return;
      }

      // 11. Power Meditate if Regen <= 3 or Orbital Meditation to climb Pilot Levels & EP economy
      if (ai.regen <= 3 && ai.energyPool >= 2) {
        doPowerMeditate(Math.min(6 - ai.regen, Math.min(3, ai.energyPool)));
        return;
      }
      if (ai.orbit.length < 8 && ai.energyPool >= 1 && (ai.stonePool > 0 || ai.energyBank > 0)) {
        doOrbitalMeditation();
        return;
      }

      doPass();
    }

    function runVeryHardAITurn() {
      const aiId = G.activePlayer;
      const oppId = aiId === 1 ? 2 : 1;
      const ai = G.players[aiId];
      const opp = G.players[oppId];
      if (ai.passed || !ai.isAI || G.winner) return;

      const phase = G.round <= 5 ? 'early' : (G.round <= 10 ? 'mid' : 'late');
      const aiRiding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
      const oppRiding = G.platforms.find(x => x.owner === oppId && isHeroRiding(opp, x));
      const aiPlats = G.platforms.filter(x => x.owner === aiId);
      const oppPlats = G.platforms.filter(x => x.owner === oppId);
      const pilotLv = getPilotLevel(ai);
      const hasOppThreat = countOrbit(opp, 'red') > 0 || oppPlats.length > 0;
      const lethalPush = phase === 'late' || opp.hp <= 8;
      const reserveEP = lethalPush ? 0 : (hasOppThreat ? 2 : 1);
      const spendableEP = Math.max(0, ai.energyPool - reserveEP);

      // 0. Cash Blue Orbit proactively when low on EP or in late-game resource war
      if (!ai.cashedBlueThisTurn && countOrbit(ai, 'blue') > 0 && ai.energyPool < 18 && (ai.energyPool < 9 || phase === 'late')) {
        doCashBlueOrbit();
      }

      // 1. Optimal Combat Attacks & Special Abilities (Obliteration Beam, Focus Fire, Blitz, Mortar)
      const readyPlats = aiPlats.filter(x => canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0) || b.atk - a.atk);
      for (const pl of readyPlats) {
        const cost = SHAPE_COST[pl.shape];
        if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound && ai.energyPool >= cost && platDist(pl, opp.hero.row, opp.hero.col) >= 1 && platDist(pl, opp.hero.row, opp.hero.col) <= pl.range) {
          if (spendableEP >= cost || opp.hp <= 6) {
            pl.obliteratedThisRound = true;
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp, null, true);
            return;
          }
        }
        if (ai.energyPool >= cost) {
          const enemyPlats = oppPlats.filter(x => platDist(pl, x.row, x.col) <= getEffectiveRange(pl))
            .sort((a, b) => {
              const aKill = a.hp <= Math.ceil(pl.atk * 0.65) ? -14 : 0;
              const bKill = b.hp <= Math.ceil(pl.atk * 0.65) ? -14 : 0;
              const aShield = (oppRiding && a.id === oppRiding.id) ? -8 : 0;
              const bShield = (oppRiding && b.id === oppRiding.id) ? -8 : 0;
              return (aKill + aShield + a.hp) - (bKill + bShield + b.hp) || b.stars - a.stars;
            });
          if (enemyPlats.length > 0 && (spendableEP >= cost || enemyPlats[0].hp <= pl.atk || phase === 'late')) {
            const t = enemyPlats[0];
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, t.row, t.col, t, null);
            return;
          }
          if (platDist(pl, opp.hero.row, opp.hero.col) <= getEffectiveRange(pl) && (spendableEP >= cost || opp.hp <= pl.atk || phase === 'late')) {
            spendPlatAction(ai, pl);
            spendEP(ai, cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp);
            return;
          }
        }
        // Shock Vanguard Blitz (2 EP + attack cost): move up to 2 & strike adjacent enemy
        if (hasBpAbility(pl, 'shock_vanguard') && ai.energyPool >= 2 + cost) {
          const blitzTarget = oppRiding || oppPlats.slice().sort((a, b) => a.hp - b.hp)[0] || opp.hero;
          const tRow = blitzTarget.row !== undefined ? blitzTarget.row : opp.hero.row;
          const tCol = blitzTarget.col !== undefined ? blitzTarget.col : opp.hero.col;
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 4; c++) {
              const md = boardDist(pl.row, pl.col, r, c);
              if (md > 0 && md <= pl.move && canMovePlatformTo(ai, r, c, pl) && boardDist(r, c, tRow, tCol) <= 1) {
                const wasRiding = isHeroRiding(ai, pl);
                spendPlatAction(ai, pl);
                spendEP(ai, 2 + cost);
                pl.row = r; pl.col = c;
                if (wasRiding) { ai.hero.row = r; ai.hero.col = c; }
                G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasRiding ? ai.id : null, ts: Date.now() };
                const tp = platformAt(tRow, tCol);
                const th = heroAt(tRow, tCol);
                resolveCombatAttack(ai, pl, tRow, tCol, tp && tp.owner === oppId ? tp : null, th && th.id === oppId ? th : null);
                return;
              }
            }
          }
        }
      }

      // 1b. Siege Sentinel Shrapnel Mortar (3 EP, 0-action)
      if (spendableEP >= 3) {
        // P3 Lower-tier parity: greedy triggers for Nanite Mend, Phase Barrage, Cataclysm Core, Split Focus, and Point-Defense
      for (const pl of G.platforms.filter(x => x.owner === aiId && canUsePlatAction(ai, x))) {
        if (hasBpAbility(pl, 'nanite_mend') && !pl.mendedThisRound && ai.energyPool >= 2) {
          const healTgt = G.platforms
            .filter(a => a.owner === aiId && a.hp < a.maxHp && platDist(pl, a.row, a.col) <= 2)
            .sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp) || (b.stars - a.stars))[0];
          if (healTgt && SimEngine.executeBatchAbility(ai, opp, { type: 'nanite_mend', platId: pl.id, targetId: healTgt.id, r: healTgt.row, c: healTgt.col, cost: 2 })) return;
        }
        if (hasBpAbility(pl, 'cataclysm_core') && !pl.cataclysmUsed && ai.energyPool >= 4) {
          let bestZ = null, bestScore = 0;
          for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 3; c++) {
              if (platDist(pl, r, c) > 3) continue;
              const zc = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
              const hits = G.platforms.filter(en => en.owner === oppId && platCells(en).some(([er, ec]) => zc.some(([zr, zc2]) => er === zr && ec === zc2)));
              const kills = hits.filter(en => en.hp <= 2 && !hasTetherWallProtection(en, G)).length;
              const sc = hits.length * 2 + kills * 3;
              if ((hits.length >= 2 || kills >= 1) && sc > bestScore) { bestScore = sc; bestZ = { r, c }; }
            }
          }
          if (bestZ && SimEngine.executeBatchAbility(ai, opp, { type: 'cataclysm_core', platId: pl.id, r: bestZ.r, c: bestZ.c, cost: 4 })) return;
        }
        if (hasBpAbility(pl, 'phase_barrage') && !pl.phaseBarrageUsed && ai.energyPool >= 3) {
          const pbTgt = G.platforms
            .filter(en => en.owner === oppId && platDist(pl, en.row, en.col) <= 3)
            .sort((a, b) => getEffectiveArmor(b) - getEffectiveArmor(a) || a.hp - b.hp)[0];
          if (pbTgt && SimEngine.executeBatchAbility(ai, opp, { type: 'phase_barrage', platId: pl.id, targetId: pbTgt.id, r: pbTgt.row, c: pbTgt.col, cost: 3 })) return;
        }
        if (hasBpAbility(pl, 'split_focus') && ai.energyPool >= 1) {
          const adj = G.platforms.filter(en => en.owner === oppId && platDist(pl, en.row, en.col) <= getEffectiveRange(pl));
          if (adj.length >= 2) {
            spendPlatAction(ai, pl); spendEP(ai, 1);
            resolveCombatAttack(ai, pl, adj[1].row, adj[1].col, adj[1], null, { r: adj[0].row, c: adj[0].col, targetPlat: adj[0], targetHero: null });
            return;
          }
        }
      }
      const pdsLev = G.platforms.find(x => x.owner === aiId && hasBpAbility(x, 'point_defense'));
      if (pdsLev && ai.energyPool >= 2) {
        const adjEn = G.platforms.find(en => en.owner === oppId && platDist(pdsLev, en.row, en.col) === 1 && en.hp <= 1);
        if (adjEn) {
          UIState.fxPaused = false;
          G.actionMode = { type: 'pds', platId: pdsLev.id };
          onCellClick(adjEn.row, adjEn.col, true);
          return;
        }
      }

      const sentinel = aiPlats.find(x => hasBpAbility(x, 'shrapnel_mortar'));
        if (sentinel) {
          const tgt = oppRiding || oppPlats[0] || opp.hero;
          const tr = tgt.row !== undefined ? tgt.row : opp.hero.row;
          const tc = tgt.col !== undefined ? tgt.col : opp.hero.col;
          if (platDist(sentinel, tr, tc) === 2) { AIActionHelpers.executeShrapnelMortar(ai, opp, sentinel, tr, tc); return; }
        }
      }

      // 2. Mount or Upgrade Ride on Friendly Platforms (never wander aimlessly in the middle)
      if (ai.energyPool >= 1 && aiPlats.length > 0) {
        const shapeRank = phase === 'late' ? { rect: 4, square: 3, circle: 1 } : { square: 4, rect: 3, circle: 1 };
        const curRank = aiRiding ? shapeRank[aiRiding.shape] : 0;
        const adjPlat = aiPlats
          .filter(x => boardDist(ai.hero.row, ai.hero.col, x.row, x.col) === 1 && shapeRank[x.shape] > curRank)
          .sort((a, b) => (shapeRank[b.shape] - shapeRank[a.shape]) || b.hp - a.hp)[0];
        if (adjPlat) {
          spendEP(ai, 1);
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
          ai.hero.row = adjPlat.row;
          ai.hero.col = adjPlat.col;
          G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
          if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          SFX.play('click');
          addLog(`${ai.name} mounted ${adjPlat.name} at (${adjPlat.row + 1},${adjPlat.col + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
        if (!aiRiding) {
          const targetPlat = aiPlats
            .slice()
            .sort((a, b) => (shapeRank[b.shape] - shapeRank[a.shape]) || boardDist(ai.hero.row, ai.hero.col, a.row, a.col) - boardDist(ai.hero.row, ai.hero.col, b.row, b.col))[0];
          if (targetPlat) {
            const curD = boardDist(ai.hero.row, ai.hero.col, targetPlat.row, targetPlat.col);
            let bestStep = null;
            let bestStepD = curD;
            for (const [dr, dc] of [[1,0],[0,-1],[0,1],[-1,0]]) {
              const nr = ai.hero.row + dr, nc = ai.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = platformAt(nr, nc);
                const eh = heroAt(nr, nc);
                if ((!occ || occ.owner === aiId) && (!eh || eh.id === aiId)) {
                  const dP = boardDist(nr, nc, targetPlat.row, targetPlat.col);
                  if (dP < bestStepD) { bestStepD = dP; bestStep = [nr, nc]; }
                }
              }
            }
            if (bestStep) {
              spendEP(ai, 1);
              const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
              ai.hero.row = bestStep[0];
              ai.hero.col = bestStep[1];
              G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
              if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
              SFX.play('click');
              addLog(`${ai.name} moved Hero toward ${targetPlat.name} (${bestStep[0] + 1},${bestStep[1] + 1}) for 1 EP.`, 'text-purple-300');
              triggerRetaliatoryJudgement(ai, bestStep[0], bestStep[1], null);
              endActionTurn();
              return;
            }
          }
        }
      }

      // 2b. Unmounted Hero Survival: retreat toward Home Base once per round if exposed in enemy range
      if (!aiRiding && aiPlats.length === 0 && ai.energyPool >= 1 && oppPlats.length > 0 && ai._lastKiteRound !== G.round) {
        const inDanger = oppPlats.some(p => platDist(p, ai.hero.row, ai.hero.col) <= p.range);
        if (inDanger) {
          const canSummonNow = getEquippedBays(ai).some(bay => {
            const bp = bay.blueprint;
            if (ai.regen - SHAPE_STONES[bp.shape] < 1) return false;
            for (const r of (aiId === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
              for (let c = 0; c < 4; c++) {
                const cost = getSummonCost(ai, bp, r, c);
                if (ai.energyPool >= cost && canSummonAt(ai, bp, r, c)) return true;
              }
            }
            return false;
          });
          if (!canSummonNow) {
            const curMinD = Math.min(...oppPlats.map(p => platDist(p, ai.hero.row, ai.hero.col)));
            let kiteStep = null;
            let bestKiteScore = -999;
            for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
              const nr = ai.hero.row + dr, nc = ai.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && !platformAt(nr, nc) && !heroAt(nr, nc)) {
                const minD = Math.min(...oppPlats.map(p => platDist(p, nr, nc)));
                const retreatDelta = aiId === 1 ? (nr - ai.hero.row) : (ai.hero.row - nr);
                const outOfRange = oppPlats.every(p => platDist(p, nr, nc) > p.range) ? 12 : 0;
                const sc = outOfRange + retreatDelta * 6 + (minD - curMinD) * 4 + ((aiId === 1 ? nr >= 4 : nr <= 1) ? 4 : 0);
                if ((minD > curMinD || retreatDelta > 0) && sc > bestKiteScore) {
                  bestKiteScore = sc;
                  kiteStep = [nr, nc];
                }
              }
            }
            if (kiteStep) {
              ai._lastKiteRound = G.round;
              spendEP(ai, 1);
              const _oldHR = ai.hero.row, _oldHC = ai.hero.col;
              ai.hero.row = kiteStep[0];
              ai.hero.col = kiteStep[1];
              G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() };
              if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
              SFX.play('click');
              addLog(`${ai.name} repositioned Hero to (${kiteStep[0] + 1},${kiteStep[1] + 1}) for 1 EP.`, 'text-purple-300');
              triggerRetaliatoryJudgement(ai, kiteStep[0], kiteStep[1], null);
              endActionTurn();
              return;
            }
          }
        }
      }

      // 3. Summon Strongest Equipped Blueprint before contesting (3,2) Duels
      const sortedRes = [...getEquippedBays(ai)].sort((a, b) => {
        const sOrder = phase === 'late' ? { rect: 4, square: 2, circle: 1 } : { rect: 3, square: 2, circle: 1 };
        return (sOrder[b.shape] - sOrder[a.shape]) || (b.blueprint.stars - a.blueprint.stars);
      });
      for (const bay of sortedRes) {
        const bp = bay.blueprint;
        const minRegen = aiPlats.length === 0 ? 1 : (phase === 'late' ? 1 : 2);
        if (ai.regen - SHAPE_STONES[bp.shape] < minRegen) continue;
        const candidates = [];
        for (const r of (aiId === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
          for (let c = 0; c < 4; c++) {
            const dist = boardDist(ai.hero.row, ai.hero.col, r, c);
            const cost = getSummonCost(ai, bp, r, c);
            const backCell = canSummonAt(ai, bp, r, c);
            if ((spendableEP >= cost || (aiPlats.length === 0 && ai.energyPool >= cost)) && backCell) {
              const onHero = (r === ai.hero.row && c === ai.hero.col) ? -16 : 0;
              const enemyDist = boardDist(r, c, opp.hero.row, opp.hero.col);
              candidates.push({ r, c, cost, backCell, score: onHero + dist * 1.3 + enemyDist * 0.35 });
            }
          }
        }
        candidates.sort((a, b) => a.score - b.score);
        if (candidates.length > 0) {
          const best = candidates[0];
          spendEP(ai, best.cost);
          summonFromDockBay(ai, bay, best.r, best.c, best.backCell);
          SFX.play('summon');
          addLog(`${ai.name} summoned ${bp.name} at (${best.r + 1},${best.c + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      }

      // 4. Contest/Absorb Red Telepastones (R3+) for Orbit & Pilot Level advantage
      if (ai.orbit.length < 8 && ai.energyPool >= 2) {
        const oppHomeRow = oppId === 1 ? 5 : 0;
        const redTargets = Object.entries(G.nodes)
          .filter(([k, v]) => v.type === 'red')
          .map(([k]) => {
            const [nr, nc] = k.split(',').map(Number);
            return { k, nr, nc, cost: 1 + getEffectiveNodeDist(ai, nr, nc) };
          })
          .filter(t => (!hasHomeBaseAdvantage(opp) || (t.nr !== oppHomeRow && t.nr !== oppHomeRow + 1)) && (spendableEP >= t.cost || (t.nr === 3 && t.nc === 2 && ai.energyPool >= t.cost)))
          .filter(t => (ai.energyPool - t.cost) >= opp.energyPool - 1 || spaceToNodeDist(opp.hero.row, opp.hero.col, t.nr, t.nc) > 2 || ai.orbit.length >= 6)
          .sort((a, b) => a.cost - b.cost);
        if (redTargets.length > 0) {
          const t = redTargets[0];
          spendEP(ai, t.cost);
          initiateAbsorbOrDuel(ai, t.k, t.nr, t.nc);
          return;
        }
      }

      // 4b. Kinetic Siphon if holding Tectonic Sovereign
      if (AIActionHelpers.tryKineticSiphon(ai, opp, spendableEP, true)) return;

      // 5. Emergency Equip when board & dock bays are empty so Hard AI doesn't delay deploying defense
      const equippedBaysPre = getEquippedBays(ai);
      if (aiPlats.length === 0 && equippedBaysPre.length === 0 && ai.hand.length > 0) {
        const emEq = ai.hand
          .map((b, idx) => ({ b, idx, playableNow: pilotLv >= SHAPE_PILOT_REQ[b.shape] }))
          .filter(x => x.b.stars <= ai.energyPool && !!getEmptyBayForShape(ai, x.b.shape) && (x.playableNow || ai.orbit.length >= SHAPE_PILOT_REQ[x.b.shape] * 2 - 2))
          .sort((a, b) => (b.playableNow ? 1 : 0) - (a.playableNow ? 1 : 0) || b.b.stars - a.b.stars);
        if (emEq.length > 0) {
          doEquipBlueprint(emEq[0].idx);
          return;
        }
      }

      // 6. Telepathrow: punish low-EP/low-HP opponents or close-range threats without dropping Pilot Lv below equipped bays
      const redCount = countOrbit(ai, 'red');
      const postThrowPilotLv = getPilotLevel({ orbit: ai.orbit.slice(0, Math.max(0, ai.orbit.length - 1)) });
      const dropsPilotReq = opp.hp > 4 && equippedBaysPre.some(b => pilotLv >= SHAPE_PILOT_REQ[b.shape] && postThrowPilotLv < SHAPE_PILOT_REQ[b.shape]);
      const oppThreatPlat = oppPlats
        .filter(p => platDist(p, ai.hero.row, ai.hero.col) <= Math.max(2, p.range))
        .sort((a, b) => (b.stars - a.stars) || (a.hp - b.hp))[0];
      const oppCanEasilyCatch = opp.energyPool >= 4 && opp.hp > 6 && !oppThreatPlat;
      if (redCount > 0 && ai.energyPool >= 4 && !dropsPilotReq && !oppCanEasilyCatch && (opp.energyPool <= 2 || phase === 'late' || opp.hp <= 8 || redCount >= 3 || !!oppThreatPlat)) {
        const targetP = oppThreatPlat || oppRiding || oppPlats.slice().sort((a, b) => a.hp - b.hp)[0];
        if (targetP || !oppRiding) {
          const urgentThrow = phase === 'late' || opp.hp <= 8 || !!oppThreatPlat;
          const avail = urgentThrow ? ai.energyPool : spendableEP;
          const forceEP = Math.min(ai.energyPool >= 9 ? 5 : 4, Math.max(1, avail - 1));
          const tr = targetP ? targetP.row : opp.hero.row;
          const tc = targetP ? targetP.col : opp.hero.col;
          const throwDist = boardDist(ai.hero.row, ai.hero.col, tr, tc);
          if (avail >= 1 + forceEP && forceEP * 2.5 - throwDist >= 2) {
            spendEP(ai, 1 + forceEP);
            ai.orbit.splice(ai.orbit.indexOf('red'), 1);
            resolveTelepathrow(ai, forceEP, throwDist, tr, tc, targetP || null, targetP ? null : opp);
            return;
          }
        }
      }

      // 7. Equip Playable Blueprints Onto Empty Dock Bays (allow full EP when unequipped or no platforms on board)
      const equippedBays = getEquippedBays(ai);
      if (ai.hand.length > 0) {
        const hasRectEq = equippedBays.some(b => b.shape === 'rect');
        const equipBudget = (aiPlats.length === 0 || equippedBays.length === 0) ? ai.energyPool : spendableEP;
        const scoreBP = (bp) => {
          const playableNow = pilotLv >= SHAPE_PILOT_REQ[bp.shape];
          let s = playableNow ? 100 : 0;
          if (phase === 'late' && bp.shape === 'rect') s += 40 + bp.atk * 2;
          else if (bp.shape === 'rect' && !hasRectEq) s += 30 + bp.stars;
          else if (bp.shape === 'square') s += 25 + bp.hp;
          else if (bp.shape === 'rect') s += 18 + bp.stars;
          else s += 8 + bp.stars;
          return s;
        };
        const candidates = ai.hand
          .map((b, idx) => ({ b, idx, prio: scoreBP(b), playableNow: pilotLv >= SHAPE_PILOT_REQ[b.shape] }))
          .filter(x => x.b.stars <= equipBudget && !!getEmptyBayForShape(ai, x.b.shape) && (x.playableNow || ai.orbit.length >= SHAPE_PILOT_REQ[x.b.shape] * 2 - 2))
          .sort((a, b) => b.prio - a.prio);
        if (candidates.length > 0) {
          doEquipBlueprint(candidates[0].idx);
          return;
        }
      }

      // Save EP for an unequipped playable/near-playable blueprint in hand instead of spamming stones
      const savingForEquip = (equippedBays.length === 0 || aiPlats.length === 0) && ai.hand.some(b =>
        !!getEmptyBayForShape(ai, b.shape) &&
        b.stars > ai.energyPool &&
        (pilotLv >= SHAPE_PILOT_REQ[b.shape] || ai.orbit.length >= SHAPE_PILOT_REQ[b.shape] * 2 - 2)
      );

      // 8. Place Summoning Stones Clustered Near Hero & Existing Stones (only when needed, never spam when saving for equip)
      const hasGreyOrbit = countOrbit(ai, 'grey') > 0;
      const aiHalfStoneCount = Object.keys(G.nodes).filter(k => {
        const [nr] = k.split(',').map(Number);
        return (aiId === 1 ? nr >= 3 : nr <= 3) && G.nodes[k].type === 'grey';
      }).length;
      const needsStoneForPlay = equippedBays.length > 0 || aiHalfStoneCount < 3;
      if (!savingForEquip && needsStoneForPlay && (ai.stonePool > 0 || hasGreyOrbit) && spendableEP >= 1) {
        const stoneCandidates = [];
        for (const r of (aiId === 1 ? [5,4,3,2] : [0,1,2,3])) {
          for (let c = 0; c < 4; c++) {
            for (const [nr, nc] of spaceNodes(r, c)) {
              const k = `${nr},${nc}`;
              if (!G.nodes[k] && !(nr === 3 && nc === 2)) {
                const dist = getEffectiveNodeDist(ai, nr, nc);
                const cost = 1 + dist;
                if (spendableEP >= cost && cost <= 3) {
                  const existingAdj = spaceNodes(r, c).filter(([ar, ac]) => G.nodes[`${ar},${ac}`]).length;
                  const onHeroBonus = (r === ai.hero.row && c === ai.hero.col) ? -3.0 : 0;
                  stoneCandidates.push({ nr, nc, cost, score: cost * 1.2 + onHeroBonus - existingAdj * 2.4 });
                }
              }
            }
          }
        }
        stoneCandidates.sort((a, b) => a.score - b.score);
        if (stoneCandidates.length > 0) {
          const st = stoneCandidates[0];
          spendEP(ai, st.cost);
          if (ai.stonePool > 0) ai.stonePool--;
          else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
          G.nodes[`${st.nr},${st.nc}`] = { type: 'grey', owner: aiId };
          SFX.play('stone');
          addLog(`${ai.name} placed a Summoning Stone at (${st.nr},${st.nc}).`, 'text-purple-300');
          endActionTurn();
          return;
        }
      }

      // 9. Advance Platforms Into Attack Range of Enemy Units or Hero (stop once in range!)
      const movable = aiPlats.filter(x => canUsePlatAction(ai, x))
        .sort((a, b) => (isHeroRiding(ai, b) ? 1 : 0) - (isHeroRiding(ai, a) ? 1 : 0));
      for (const pl of movable) {
        const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed;
        const cost = useSlip ? 0 : SHAPE_COST[pl.shape];
        if (spendableEP < cost) continue;
        const target = oppRiding || oppPlats.slice().sort((a, b) => a.hp - b.hp)[0] || opp.hero;
        const tRow = target.row !== undefined ? target.row : opp.hero.row;
        const tCol = target.col !== undefined ? target.col : opp.hero.col;
        const curDist = platDist(pl, tRow, tCol);
        if (curDist <= getEffectiveRange(pl)) continue;
        let bestMove = null;
        let bestDist = curDist;
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 4; c++) {
            const mDist = boardDist(pl.row, pl.col, r, c);
            if (mDist > 0 && mDist <= pl.move && canMovePlatformTo(ai, r, c, pl)) {
              const dr = r - pl.row, dc = c - pl.col;
              const dToT = pl.shape === 'rect'
                ? Math.min(boardDist(r, c, tRow, tCol), boardDist(pl.backRow + dr, pl.backCol + dc, tRow, tCol))
                : boardDist(r, c, tRow, tCol);
              if (dToT < bestDist) { bestDist = dToT; bestMove = [r, c]; }
            }
          }
        }
        if (bestMove) {
          const wasRiding = isHeroRiding(ai, pl);
          const dr = bestMove[0] - pl.row, dc = bestMove[1] - pl.col;
          spendPlatAction(ai, pl);
          if (cost > 0) spendEP(ai, cost);
          if (useSlip) pl.slipstreamUsed = true;
          pl.row = bestMove[0]; pl.col = bestMove[1];
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasRiding) { ai.hero.row += dr; ai.hero.col += dc; }
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
          endActionTurn();
          return;
        }
      }

      // 10. Draw Blueprint up to Pilot Level hand cap (unless saving EP for an immediate equip)
      if (!savingForEquip && ai.hand.length < getHandCap(ai) && (ai.deck.length > 0 || ai.discard.length > 0) && spendableEP >= 1) {
        doDrawBlueprint();
        return;
      }

      // 11. Power Meditate if Regen <= 4 and EP >= 2
      if (ai.regen <= 4 && ai.energyPool >= 2) {
        doPowerMeditate(Math.min(6 - ai.regen, Math.min(3, ai.energyPool)));
        return;
      }

      // 12. Orbital Meditation when opportunity exists (cash Blue Orbit if at 0 EP)
      if (ai.orbit.length < 8 && (ai.stonePool > 0 || ai.energyBank > 0)) {
        if (ai.energyPool === 0 && !ai.cashedBlueThisTurn && countOrbit(ai, 'blue') > 0) {
          doCashBlueOrbit();
        }
        if (ai.energyPool >= 1) {
          doOrbitalMeditation();
          return;
        }
      }

      doPass();
    }

    // Self-Play League Trained Evaluation Genome + 2-Ply Stockfish-style Lookahead
    const MASTER_WEIGHTS = {
      hpDiff: 11.44, epDiff: 1.16, epBank: 0.90, regenDiff: 1.44, redOrb: 24.43, blueOrb: 7.06, greyOrb: 3.49,
      pilotLv: 20.88, homeAdv: 6.99, platHP: 5.95, platATK: 2.31, sqBonus: 11.06, rectBonus: 9.19,
      riding: 9.51, center: 2.37, research: 5.51, handCard: 4.5, stoneCluster: 1.63, threatRange: 5.03
    };

    // =========================================================================
    //  SHARED SIMULATION ENGINE (Phase 1 Cleanup — Unified across AI tiers)
    // =========================================================================
    const SimEngine = (() => {
      const DECK_COPIES = { circle: 3, square: 2, rect: 1 };
      const buildUnseenPool = (ai, opp) => {
        // Pull unseen card pool directly from live deck + hand + unknown opponent cards when available
        const liveDeck = (ai && Array.isArray(ai.deck)) ? ai.deck : null;
        if (liveDeck && liveDeck.length > 0) {
          return liveDeck.map(bp => ({ ...bp }));
        }
        const byId = new Map(BLUEPRINTS.map(bp => [bp.id, bp]));
        const registerKnown = (bp) => { if (bp && bp.id && !byId.has(bp.id)) byId.set(bp.id, bp); };
        const cardCounts = {};
        const aiPers = (ai && ai.deckPersonalityId)
          ? { id: ai.deckPersonalityId }
          : (typeof G !== 'undefined' && G && G.aiPersonalities && ai && G.aiPersonalities[ai.id] ? G.aiPersonalities[ai.id] : null);
        const trueDeckMap = (typeof getDeckMapForPersonality === 'function' && aiPers) ? getDeckMapForPersonality(aiPers) : null;
        if (trueDeckMap) {
          for (const [bpid, qty] of Object.entries(trueDeckMap)) {
            cardCounts[bpid] = Math.max(0, Math.floor(Number(qty) || 0));
          }
        } else {
          for (const [bpid, copies] of Object.entries(STARTER_DECK_99)) {
            cardCounts[bpid] = (cardCounts[bpid] || 0) + copies;
          }
        }
        if (opp && Array.isArray(opp.hand)) opp.hand.forEach(registerKnown);
        if (opp && Array.isArray(opp.dock)) opp.dock.forEach(b => registerKnown(b.blueprint));
        if (opp && Array.isArray(opp.discard)) opp.discard.forEach(registerKnown);
        if (ai && Array.isArray(ai.hand)) ai.hand.forEach(registerKnown);
        if (ai && Array.isArray(ai.dock)) ai.dock.forEach(b => registerKnown(b.blueprint));
        if (ai && Array.isArray(ai.discard)) ai.discard.forEach(registerKnown);
        const markSeen = (bp) => { if (bp && cardCounts[bp.id] > 0) cardCounts[bp.id]--; };
        (ai?.hand || []).forEach(markSeen);
        (ai?.dock || []).forEach(b => markSeen(b.blueprint));
        (ai?.discard || []).forEach(markSeen);
        (opp?.dock || []).forEach(b => markSeen(b.blueprint));
        (opp?.discard || []).forEach(markSeen);
        (typeof G !== 'undefined' && Array.isArray(G.platforms) ? G.platforms : []).forEach(pl => { if (cardCounts[pl.bpId] > 0) cardCounts[pl.bpId]--; });
        const pool = [];
        for (const bp of byId.values()) {
          const n = cardCounts[bp.id] || 0;
          for (let i = 0; i < n; i++) pool.push({ ...bp });
        }
        return pool;
      };

      const cloneSim = (src) => ({
        round: src.round,
        players: {
          1: { id: 1, hp: src.players[1].hp, energyPool: src.players[1].energyPool, regen: src.players[1].regen, stonePool: src.players[1].stonePool, energyBank: src.players[1].energyBank, orbit: [...src.players[1].orbit], hand: src.players[1].hand.map(x => ({ ...x })), dock: src.players[1].dock.map(b => ({ ...b, blueprint: b.blueprint ? { ...b.blueprint } : null })), hero: { ...src.players[1].hero }, passed: src.players[1].passed, deckCount: src.players[1].deck ? src.players[1].deck.length : (src.players[1].deckCount || 0), virtualDraws: src.players[1].virtualDraws || 0, _prevHeroPos: src.players[1]._prevHeroPos ? { ...src.players[1]._prevHeroPos } : null, _heroHistory: Array.isArray(src.players[1]._heroHistory) ? src.players[1]._heroHistory.map(h => ({ ...h })) : [] },
          2: { id: 2, hp: src.players[2].hp, energyPool: src.players[2].energyPool, regen: src.players[2].regen, stonePool: src.players[2].stonePool, energyBank: src.players[2].energyBank, orbit: [...src.players[2].orbit], hand: src.players[2].hand.map(x => ({ ...x })), dock: src.players[2].dock.map(b => ({ ...b, blueprint: b.blueprint ? { ...b.blueprint } : null })), hero: { ...src.players[2].hero }, passed: src.players[2].passed, deckCount: src.players[2].deck ? src.players[2].deck.length : (src.players[2].deckCount || 0), virtualDraws: src.players[2].virtualDraws || 0, _prevHeroPos: src.players[2]._prevHeroPos ? { ...src.players[2]._prevHeroPos } : null, _heroHistory: Array.isArray(src.players[2]._heroHistory) ? src.players[2]._heroHistory.map(h => ({ ...h })) : [] }
        },
        nodes: { ...src.nodes },
        platforms: src.platforms.map(x => ({ ...x, _prevPos: x._prevPos ? { ...x._prevPos } : null, _posHistory: Array.isArray(x._posHistory) ? x._posHistory.map(h => ({ ...h })) : [] })),
        nextPlatId: src.nextPlatId,
        pendingHangarLaunch: src.pendingHangarLaunch ? { ...src.pendingHangarLaunch } : null,
        aiPersonalities: src.aiPersonalities || null
      });

      const simPlatCells = (pl) => pl.shape === 'rect' ? [[pl.row, pl.col], [pl.backRow, pl.backCol]] : [[pl.row, pl.col]];
      const simPlatAt = (st, r, c) => st.platforms.find(pl => simPlatCells(pl).some(([pr, pc]) => pr === r && pc === c)) || null;
      const simHeroAt = (st, r, c) => [st.players[1], st.players[2]].find(p => p.hero.row === r && p.hero.col === c) || null;
      const simRiding = (p, pl) => simPlatCells(pl).some(([pr, pc]) => pr === p.hero.row && pc === p.hero.col);
      const simHomeAdv = (st, p) => {
        const hr = p.id === 1 ? 5 : 0;
        return p.hero.row === hr || st.platforms.some(pl => pl.owner === p.id && simPlatCells(pl).some(([pr]) => pr === hr));
      };
      const computeHeroBurstThreat = (st, pid, op) => {
        const p = st.players[pid];
        let rawThreat = 0;
        let expDmg = 0;
        let maxShots = 0;
        let inImmediateRange = false;
        let enemyCanStrike = false;
        const opEp = op ? (op.energyPool || 0) : 0;
        for (const x of st.platforms) {
          if (x.owner === pid || x.disabledThisRound) continue;
          const cost = SHAPE_COST[x.shape] || 1;
          const riding = simRiding(op, x);
          const maxActs = SHAPE_MAX_ACTIONS[x.shape] || 1;
          const remActs = riding ? 99 : Math.max(0, maxActs - (x.actionsUsedThisRound || 0));
          if (remActs > 0 && opEp >= cost) enemyCanStrike = true;
          const effRange = (typeof getEffectiveRange === 'function') ? getEffectiveRange(x, st) : (x.range || 1);
          const dist = Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, p.hero.row, p.hero.col)));
          const moveStat = Math.max(1, x.move || 1);
          const stepsNeeded = Math.max(0, dist - effRange);
          const moveActs = Math.ceil(stepsNeeded / moveStat);
          if (dist <= effRange) inImmediateRange = true;
          const perShotRaw = (x.atk || 0) + (x.atkBonus || 0) * 0.5 + (hasBpAbility(x, 'focal_flare') ? 0.55 : 0);
          const perShotExp = (x.atk || 0) * 0.52 + (x.atkBonus || 0) * 0.45 + (hasBpAbility(x, 'focal_flare') ? 0.42 : 0);
          let shots = 0;
          if (!op.passed) {
            const epShots = Math.max(0, Math.floor(opEp / cost) - moveActs);
            shots = riding ? epShots : Math.min(epShots, Math.max(0, remActs - moveActs));
          }
          // Account for next-round threat if AI passes/stays unmounted inside 1-move strike range
          if (shots === 0 && (dist <= effRange + moveStat)) {
            shots = (riding && dist <= effRange) ? 2 : 1;
          }
          if (shots > 0) {
            if (shots > maxShots) maxShots = shots;
            // Weight 1st 4 shots full, extra shots 0.75x so multi-attack lethal stays visible
            let shotWeight = 0;
            for (let sIdx = 0; sIdx < shots; sIdx++) shotWeight += sIdx < 4 ? 1.0 : 0.75;
            rawThreat += perShotRaw * shotWeight;
            expDmg += perShotExp * shots;
          }
        }
        const isLethal = expDmg >= p.hp || (rawThreat >= p.hp * 1.45 && (p.energyPool || 0) < 2);
        return { rawThreat, expDmg, isLethal, maxShots, inImmediateRange, enemyCanStrike };
      };
      const simDestroyPlat = (st, tp) => {
        if (!st || !tp) return;
        const ownerP = st.players && st.players[tp.owner];
        const wasRiding = !!(ownerP && simRiding(ownerP, tp));
        st.platforms = st.platforms.filter(x => x.id !== tp.id);
        if (ownerP && Array.isArray(ownerP.dock)) {
          const db = ownerP.dock.find(b => b.id === tp.dockBayId) || ownerP.dock.find(b => b.shape === tp.shape && b.status === 'deployed');
          if (db) { db.status = 'empty'; db.blueprint = null; }
        }
        if (wasRiding) ownerP.hp = Math.max(0, ownerP.hp - 1);
      };
      const simApplyHeroDmg = (st, target, dmg) => {
        if (dmg <= 0) return;
        const rp = st.platforms.find(x => x.owner === target.id && simRiding(target, x));
        if (rp) {
          const old = rp.hp;
          rp.hp -= dmg;
          if (rp.hp <= 0) {
            st.platforms = st.platforms.filter(x => x.id !== rp.id);
            const db = target.dock.find(b => b.id === rp.dockBayId) || target.dock.find(b => b.shape === rp.shape && b.status === 'deployed');
            if (db) { db.status = 'empty'; db.blueprint = null; }
            target.hp = Math.max(0, target.hp - 1);
            const ov = Math.max(0, dmg - old);
            if (ov > 0) target.hp = Math.max(0, target.hp - ov);
          }
        } else {
          target.hp = Math.max(0, target.hp - dmg);
        }
      };
      const simCanSummon = (st, p, bp, r, c) => {
        if (simPlatAt(st, r, c)) return false;
        const eh1 = simHeroAt(st, r, c);
        if (eh1 && eh1.id !== p.id) return false;
        const oppHome = p.id === 1 ? 0 : 5;
        if (r === oppHome) return false;
        if (getPilotLevel(p) < SHAPE_PILOT_REQ[bp.shape] || !p.dock.some(b => b.shape === bp.shape && b.status === 'equipped' && b.blueprint && b.blueprint.id === bp.id)) return false;
        let stones = 0;
        for (const [nr, nc] of spaceNodes(r, c)) if (st.nodes[`${nr},${nc}`]) stones++;
        if (stones < SHAPE_STONES[bp.shape]) {
          if (bp.shape === 'circle') {
            const nearBay = st.platforms.some(ally =>
              ally.owner === p.id && hasBpAbility(ally, 'forward_bay') &&
              ally.backRow !== undefined && ally.backCol !== undefined &&
              boardDist(ally.backRow, ally.backCol, r, c) === 1
            );
            if (nearBay) return [r, c];
          }
          return false;
        }
        if (bp.shape !== 'rect') return [r, c];
        const dirs = p.id === 1 ? [[1,0],[0,1],[0,-1],[-1,0]] : [[-1,0],[0,1],[0,-1],[1,0]];
        for (const [dr, dc] of dirs) {
          const r2 = r + dr, c2 = c + dc;
          const eh2 = (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4) ? simHeroAt(st, r2, c2) : null;
          if (r2 >= 0 && r2 < 6 && c2 >= 0 && c2 < 4 && r2 !== oppHome && !simPlatAt(st, r2, c2) && (!eh2 || eh2.id === p.id)) return [r2, c2];
        }
        return false;
      };
      const simCanMovePlat = (st, p, r, c, pl) => {
        const oppHome = p.id === 1 ? 0 : 5;
        const cells = [[r, c]];
        if (pl.shape === 'rect') {
          const r2 = r + (pl.backRow - pl.row), c2 = c + (pl.backCol - pl.col);
          if (r2 < 0 || r2 >= 6 || c2 < 0 || c2 >= 4) return false;
          cells.push([r2, c2]);
        }
        for (const [cr, cc] of cells) {
          if (cr === oppHome) return false;
          const occ = simPlatAt(st, cr, cc);
          if (occ && occ.id !== pl.id) return false;
          const eh = simHeroAt(st, cr, cc);
          if (eh && eh.id !== p.id) return false;
        }
        if (pl && !pl.phase && boardDist(pl.row, pl.col, r, c) > 1) {
          const dr = r - pl.row, dc = c - pl.col;
          const mids = [];
          if (dr !== 0) mids.push([pl.row + Math.sign(dr), pl.col]);
          if (dc !== 0) mids.push([pl.row, pl.col + Math.sign(dc)]);
          const blocked = (mr, mc) => {
            if (mr < 0 || mr >= 6 || mc < 0 || mc >= 4 || mr === oppHome) return true;
            const o2 = simPlatAt(st, mr, mc);
            if (o2 && o2.owner !== p.id) return true;
            const h2 = simHeroAt(st, mr, mc);
            if (h2 && h2.id !== p.id) return true;
            return false;
          };
          const okMid = mids.some(([mr, mc]) => !blocked(mr, mc) && (pl.shape !== 'rect' || !blocked(mr + (pl.backRow - pl.row), mc + (pl.backCol - pl.col))));
          if (!okMid) return false;
        }
        return true;
      };

      const simAdvanceRound = (st, modelCenterRedSpawn = false) => {
        const sNext = cloneSim(st);
        for (const pid of [1, 2]) {
          const p = sNext.players[pid];
          p.passed = false;
          const homeBonus = simHomeAdv(sNext, p) ? 1 : 0;
          const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
          const capRoom = Math.max(0, 18 - p.energyPool);
          const actualGain = Math.min(epGain, p.energyBank || 18, capRoom);
          p.energyPool += actualGain;
          if (p.stonePool < 4) p.stonePool++;
        }
        sNext.round++;
        if (modelCenterRedSpawn && sNext.round >= 3 && !sNext.nodes['3,2'] && countRedStonesInPlay(sNext) < MAX_RED_STONES_IN_PLAY && Math.random() < 0.5) {
          sNext.nodes['3,2'] = { type: 'red', owner: 0 };
        }
        sNext.pendingHangarLaunch = null;
        sNext.reactionsLocked = false;
        sNext.platforms.forEach(pl => { pl.actionsUsedThisRound = 0; pl.usedThisRound = false; pl.obliteratedThisRound = false; pl.retaliatedThisRound = false; pl.slipstreamUsed = false; pl.refractionUsed = false; pl.siphonedEpThisRound = false; pl.relayEchoUsed = false; pl.phaseBarrageUsed = false; pl.mendedThisRound = false; pl.launchUsed = false; pl.boostUsed = false; pl.bonusActionUsed = false; pl.freeBonusAction = false; pl.eventHorizonUsed = false; pl.cataclysmUsed = false; pl.disabledThisRound = false; pl.sunderedArmor = 0; pl.sunderedDef = 0; });
        return sNext;
      };

      const simGenBatchAbilities = (st, pid, acts, isRoot = true) => {
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
        const oppHome = pid === 1 ? 0 : 5;
        const myPlats = st.platforms.filter(x => x.owner === pid);
        const oppPlats = st.platforms.filter(x => x.owner !== pid);
        for (const pl of myPlats) {
          if (pl.disabledThisRound) continue;
          const canAct = ((pl.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[pl.shape] || 1) || simRiding(p, pl));
          // 1. Phase Barrage (Rift Artillery: 3 EP, 1 Action, 1/Round, range 3, ignores Armor & blocking)
          if (hasBpAbility(pl, 'phase_barrage') && canAct && !pl.phaseBarrageUsed && p.energyPool >= 3) {
            const pCells = simPlatCells(pl);
            const expRaw = pl.atk * 0.5 + (pl.atkBonus || 0) * 0.5;
            const pbTargets = [];
            for (const tp of oppPlats) {
              const td = Math.min(...pCells.flatMap(([pr, pc]) => simPlatCells(tp).map(([tr, tc]) => boardDist(pr, pc, tr, tc))));
              if (td > 0 && td <= 3) {
                const expBlk = op.energyPool >= SHAPE_COST[tp.shape] ? tp.def * 0.25 : 0;
                const hasRefract = !st.reactionsLocked && op.energyPool >= 1 && oppPlats.some(a =>
                  a.id !== tp.id && hasBpAbility(a, 'refraction_catch') && !a.refractionUsed &&
                  simPlatCells(tp).some(([tr, tc]) => simPlatCells(a).some(([ar, ac]) => boardDist(ar, ac, tr, tc) === 1))
                );
                const expNet = Math.max(0, expRaw - expBlk - (hasRefract ? 2 : 0));
                const effArm = getEffectiveArmor(tp, st);
                const armorBypassBonus = effArm > 0 ? (28 + effArm * 24) : -14;
                pbTargets.push({ type: 'phase_barrage', platId: pl.id, targetId: tp.id, r: tp.row, c: tp.col, cost: 3, pri: 114 + expNet * 10 + armorBypassBonus + (expNet >= tp.hp ? 45 : 0) });
              }
            }
            const hd = Math.min(...pCells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col)));
            if (hd > 0 && hd <= 3) {
              const opMounted = oppPlats.some(x => simRiding(op, x));
              pbTargets.push({ type: 'phase_barrage', platId: pl.id, targetId: null, r: op.hero.row, c: op.hero.col, cost: 3, pri: (!opMounted && expRaw >= op.hp) ? 200 : 122 });
            }
            pbTargets.sort((a, b) => b.pri - a.pri);
            for (const a of pbTargets.slice(0, isRoot ? 2 : 1)) acts.push(a);
          }
          // 2. Cataclysm Core (Omega Behemoth: 4 EP, 1 Action, 1/Round, 2x2 zone within range 3, 2 true dmg + locks Reactions)
          if (hasBpAbility(pl, 'cataclysm_core') && canAct && !pl.cataclysmUsed && p.energyPool >= 4 && oppPlats.length > 0) {
            const pCells = simPlatCells(pl);
            const zones = [];
            for (let r = 0; r < 5; r++) {
              for (let c = 0; c < 3; c++) {
                if (Math.min(...pCells.map(([pr, pc]) => boardDist(pr, pc, r, c))) > 3) continue;
                const zc = [[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]];
                let score = 0, hits = 0;
                for (const en of oppPlats) {
                  if (simPlatCells(en).some(([er, ec]) => zc.some(([zr, zc2]) => er === zr && ec === zc2))) {
                    const minHp = hasTetherWallProtection(en, st) ? 1 : 0;
                    const dealt = en.hp - Math.max(minHp, en.hp - 2);
                    if (dealt > 0) {
                      hits++;
                      score += dealt * 22 + (en.hp - dealt <= 0 ? 45 : 0) + (simRiding(op, en) ? 15 : 0);
                    }
                  }
                }
                if (hits > 0) zones.push({ type: 'cataclysm_core', platId: pl.id, r, c, cost: 4, pri: 95 + score + (hits >= 2 ? 30 : 0) });
              }
            }
            zones.sort((a, b) => b.pri - a.pri);
            for (const z of zones.slice(0, isRoot ? 2 : 1)) acts.push(z);
          }
          // 3. Nanite Mend (Pulse Medic: 2 EP, 1 Action, 1/Round, heal 2 HP to ally within range 2)
          if (hasBpAbility(pl, 'nanite_mend') && canAct && !pl.mendedThisRound && p.energyPool >= 2) {
            const pCells = simPlatCells(pl);
            const healTgts = [];
            for (const ally of myPlats) {
              const maxHp = ally.maxHp || ally.hp;
              if (ally.hp >= maxHp) continue;
              const ad = Math.min(...pCells.flatMap(([pr, pc]) => simPlatCells(ally).map(([ar, ac]) => boardDist(pr, pc, ar, ac))));
              if (ad <= 2) {
                const healAmt = Math.min(2, maxHp - ally.hp);
                healTgts.push({ type: 'nanite_mend', platId: pl.id, targetId: ally.id, r: ally.row, c: ally.col, cost: 2, pri: 84 + healAmt * 18 + (ally.stars || 1) * 4 + (simRiding(p, ally) ? 20 : 0) });
              }
            }
            healTgts.sort((a, b) => b.pri - a.pri);
            for (const h of healTgts.slice(0, isRoot ? 2 : 1)) acts.push(h);
          }
          // 4. Hangar Launch (Monolith Carrier: 3 EP, 1 Action, 1/Round, adjacent Circle/Square with legal Move or Attack immediately takes a 0 EP Move or Attack to end turn)
          if (hasBpAbility(pl, 'hangar_launch') && canAct && !pl.launchUsed && p.energyPool >= 3) {
            const pCells = simPlatCells(pl);
            const launchTgts = [];
            for (const ally of myPlats) {
              if (ally.id === pl.id || ally.shape === 'rect' || ally.bonusActionUsed) continue;
              const adj = simPlatCells(ally).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1));
              if (!adj) continue;
              const hasAtk = hasLegalLaunchAttack(p, ally, st);
              const hasMove = (() => {
                for (let mr = 0; mr < 6; mr++) for (let mc = 0; mc < 4; mc++) {
                  const dm = boardDist(ally.row, ally.col, mr, mc);
                  if (dm > 0 && dm <= (ally.move || 0) && simCanMovePlat(st, p, mr, mc, ally)) return true;
                }
                return false;
              })();
              if (!hasAtk && !hasMove) continue;
              if ((ally.actionsUsedThisRound || 0) === 0 && !ally.usedThisRound && !hasAtk) continue;
              launchTgts.push({ type: 'hangar_launch', platId: pl.id, targetId: ally.id, r: ally.row, c: ally.col, cost: 3, pri: 96 + (ally.atk || 1) * 8 + (hasAtk ? 28 : 0) });
            }
            launchTgts.sort((a, b) => b.pri - a.pri);
            if (launchTgts.length > 0) acts.push(launchTgts[0]);
          }
          // 5. Conduit Boost (Overclock Forge: 2 EP, 0-Action, 1/Round, adjacent ally gets +1 action)
          if (hasBpAbility(pl, 'conduit_boost') && !pl.boostUsed && p.energyPool >= 2) {
            const pCells = simPlatCells(pl);
            const boostTgts = [];
            for (const ally of myPlats) {
              if (ally.id === pl.id || ally.bonusActionUsed) continue;
              if ((ally.actionsUsedThisRound || 0) === 0 && !ally.usedThisRound) continue;
              const adj = simPlatCells(ally).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1));
              if (adj) {
                const allyRng = getEffectiveRange(ally, st);
                const hasTgt = oppPlats.some(en => simPlatCells(ally).some(([ar, ac]) => simPlatCells(en).some(([er, ec]) => boardDist(ar, ac, er, ec) <= allyRng)));
                boostTgts.push({ type: 'conduit_boost', platId: pl.id, targetId: ally.id, r: ally.row, c: ally.col, cost: 2, pri: 108 + (ally.atk || 1) * 8 + (hasTgt ? 28 : 0) });
              }
            }
            boostTgts.sort((a, b) => b.pri - a.pri);
            if (boostTgts.length > 0) acts.push(boostTgts[0]);
          }
          // 6. Overcharge Dash (Volt Skirmisher: 2 EP, 1 Action, move up to 3 tiles ignoring blockers)
          if (hasBpAbility(pl, 'overcharge_dash') && canAct && p.energyPool >= 2) {
            const tgt = oppPlats[0] || op.hero;
            const curD = boardDist(pl.row, pl.col, tgt.row, tgt.col);
            const dashes = [];
            for (let r = 0; r < 6; r++) {
              if (r === oppHome) continue;
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md === 0 || md > 3) continue;
                const dCells = [[r, c]];
                if (pl.shape === 'rect') {
                  const r2 = r + (pl.backRow - pl.row), c2 = c + (pl.backCol - pl.col);
                  if (r2 < 0 || r2 >= 6 || c2 < 0 || c2 >= 4) continue;
                  dCells.push([r2, c2]);
                }
                let blocked = false;
                for (const [cr, cc] of dCells) {
                  const occ = simPlatAt(st, cr, cc), eh = simHeroAt(st, cr, cc);
                  if (cr === oppHome || (occ && occ.id !== pl.id) || (eh && eh.id !== pid)) { blocked = true; break; }
                }
                if (blocked) continue;
                const dt = boardDist(r, c, tgt.row, tgt.col);
                if (dt < curD) {
                  dashes.push({ type: 'overcharge_dash', platId: pl.id, r, c, cost: 2, dt, pri: (dt <= getEffectiveRange(pl, st) ? 94 : 74) + (curD - dt) * 6 });
                }
              }
            }
            dashes.sort((a, b) => b.pri - a.pri || a.dt - b.dt);
            for (const dm of dashes.slice(0, isRoot ? 2 : 1)) acts.push({ type: dm.type, platId: dm.platId, r: dm.r, c: dm.c, cost: dm.cost, pri: dm.pri });
          }
          // 7. Tractor Surge (Grav-Puller: 2 EP, 1 Action, pull enemy within range 2 one tile closer)
          if (hasBpAbility(pl, 'tractor_surge') && canAct && p.energyPool >= 2) {
            const pCells = simPlatCells(pl);
            const pullTgts = [];
            for (const tp of oppPlats) {
              if (isDisplacementImmune(tp, st)) continue;
              const td = Math.min(...pCells.flatMap(([pr, pc]) => simPlatCells(tp).map(([tr, tc]) => boardDist(pr, pc, tr, tc))));
              if (td > 1 && td <= 2) {
                const followUp = myPlats.some(a => a.id !== pl.id && ((a.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[a.shape] || 1)) && boardDist(a.row, a.col, tp.row, tp.col) <= getEffectiveRange(a, st) + 1);
                pullTgts.push({ type: 'tractor_surge', platId: pl.id, targetId: tp.id, r: tp.row, c: tp.col, cost: 2, pri: 102 + (tp.stars || 1) * 6 + (simRiding(op, tp) ? 20 : 0) + (followUp ? 22 : 0) });
              }
            }
            pullTgts.sort((a, b) => b.pri - a.pri);
            for (const pt of pullTgts.slice(0, isRoot ? 2 : 1)) acts.push(pt);
          }
          // 8. Event Horizon (Singularity Ark: 4 EP, 0-Action, 1/Round, 2 true dmg + disable all enemies within 2 tiles)
          if (hasBpAbility(pl, 'event_horizon') && !pl.eventHorizonUsed && p.energyPool >= 4) {
            const pCells = simPlatCells(pl);
            const inRange = oppPlats.filter(en =>
              simPlatCells(en).some(([er, ec]) => pCells.some(([pr, pc]) => boardDist(pr, pc, er, ec) <= 2))
            );
            if (inRange.length > 0) {
              const kills = inRange.filter(en => en.hp <= 2 && !hasTetherWallProtection(en, st)).length;
              const freshDisables = inRange.filter(en => en.hp > 2 && !en.disabledThisRound).length;
              acts.push({ type: 'event_horizon', platId: pl.id, cost: 4, pri: 112 + inRange.length * 36 + kills * 45 + freshDisables * 24 });
            }
          }
        }
      };

      const simApplyBatchAbility = (st, pid, act, stochastic = true) => {
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
        const rollDmg = (dice, bonus = 0) => {
          if (!stochastic) return dice * 0.5 + bonus * 0.5;
          let h = bonus;
          for (let i = 0; i < dice; i++) if (d(4) >= 3) h++;
          return h;
        };
        if (act.type === 'phase_barrage') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl && !pl.phaseBarrageUsed) {
            pl.phaseBarrageUsed = true;
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            const raw = rollDmg(pl.atk, pl.atkBonus || 0);
            const tp = act.targetId ? st.platforms.find(x => x.id === act.targetId) : null;
            if (tp) {
              const defBlk = op.energyPool >= SHAPE_COST[tp.shape] ? rollDmg(tp.def, 0) * 0.5 : 0;
              const dmg = tryRefractionCatch(op, tp, Math.max(0, raw - defBlk), true, st);
              tp.hp -= dmg;
              if (tp.hp <= 0) {
                st.platforms = st.platforms.filter(x => x.id !== tp.id);
                const db = op.dock.find(b => b.id === tp.dockBayId) || op.dock.find(b => b.shape === tp.shape && b.status === 'deployed');
                if (db) { db.status = 'empty'; db.blueprint = null; }
                if (simRiding(op, tp)) op.hp = Math.max(0, op.hp - 1);
              }
            } else {
              simApplyHeroDmg(st, op, raw);
            }
          }
          return true;
        }
        if (act.type === 'cataclysm_core') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl && !pl.cataclysmUsed) {
            pl.cataclysmUsed = true;
            st.reactionsLocked = true;
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            const zc = [[act.r, act.c], [act.r, act.c + 1], [act.r + 1, act.c], [act.r + 1, act.c + 1]];
            st.platforms.filter(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => zc.some(([zr, zc2]) => er === zr && ec === zc2))).forEach(en => {
              const minHp = hasTetherWallProtection(en, st) ? 1 : 0;
              en.hp = Math.max(minHp, en.hp - 2);
              if (en.hp <= 0) simDestroyPlat(st, en);
            });
          }
          return true;
        }
        if (act.type === 'nanite_mend') {
          const pl = st.platforms.find(x => x.id === act.platId);
          const tp = st.platforms.find(x => x.id === act.targetId);
          if (pl && tp && !pl.mendedThisRound) {
            pl.mendedThisRound = true;
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            const maxHp = tp.maxHp || tp.hp;
            tp.hp = Math.min(maxHp, tp.hp + 2);
          }
          return true;
        }
        if (act.type === 'hangar_launch') {
          const pl = st.platforms.find(x => x.id === act.platId);
          const tp = st.platforms.find(x => x.id === act.targetId);
          if (pl && tp && !pl.launchUsed && !tp.bonusActionUsed) {
            pl.launchUsed = true;
            tp.bonusActionUsed = true;
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            // Immediately execute launched unit's 0 EP Attack or Move within the same turn
            const effRng = getEffectiveRange(tp, st);
            const oppPlats = st.platforms.filter(x => x.owner !== pid);
            const inRngPlat = oppPlats.find(en => simPlatCells(tp).some(([ar, ac]) => simPlatCells(en).some(([er, ec]) => boardDist(ar, ac, er, ec) <= effRng)));
            const heroInRng = simPlatCells(tp).some(([ar, ac]) => boardDist(ar, ac, op.hero.row, op.hero.col) <= effRng);
            if (inRngPlat) {
              const raw = simComputeRawAtk(st, pid, tp, inRngPlat, stochastic);
              const defBlk = op.energyPool >= SHAPE_COST[inRngPlat.shape] ? rollDmg(inRngPlat.def, 0) * 0.5 : 0;
              const armor = tp.pierce ? 0 : getEffectiveArmor(inRngPlat, st);
              let dmg = Math.max(0, raw - defBlk - armor);
              if (effRng >= 2) dmg = tryRefractionCatch(op, inRngPlat, dmg, true, st);
              inRngPlat.hp -= dmg;
              simApplyOnHitPassives(st, pid, tp, inRngPlat, dmg);
              if (inRngPlat.hp <= 0) {
                st.platforms = st.platforms.filter(x => x.id !== inRngPlat.id);
                const db = op.dock.find(b => b.id === inRngPlat.dockBayId) || op.dock.find(b => b.shape === inRngPlat.shape && b.status === 'deployed');
                if (db) { db.status = 'empty'; db.blueprint = null; }
                if (simRiding(op, inRngPlat)) op.hp = Math.max(0, op.hp - 1);
              }
            } else if (heroInRng) {
              const raw = simComputeRawAtk(st, pid, tp, null, stochastic);
              simApplyHeroDmg(st, op, raw);
            } else {
              const enemyRef = oppPlats[0] || op.hero;
              let bestM = null, bestD = Infinity;
              for (let mr = 0; mr < 6; mr++) for (let mc = 0; mc < 4; mc++) {
                const dm = boardDist(tp.row, tp.col, mr, mc);
                if (dm > 0 && dm <= (tp.move || 0) && simCanMovePlat(st, p, mr, mc, tp)) {
                  const dE = boardDist(mr, mc, enemyRef.row, enemyRef.col);
                  if (dE < bestD) { bestD = dE; bestM = [mr, mc]; }
                }
              }
              if (bestM) {
                const wasR = simRiding(p, tp);
                const dr = bestM[0] - tp.row, dc = bestM[1] - tp.col;
                tp.row = bestM[0]; tp.col = bestM[1];
                if (wasR) { p.hero.row += dr; p.hero.col += dc; }
              }
            }
          }
          return true;
        }
        if (act.type === 'conduit_boost') {
          const pl = st.platforms.find(x => x.id === act.platId);
          const tp = st.platforms.find(x => x.id === act.targetId);
          if (pl && tp && !pl.boostUsed && !tp.bonusActionUsed) {
            pl.boostUsed = true;
            tp.bonusActionUsed = true;
            tp.actionsUsedThisRound = Math.max(0, (tp.actionsUsedThisRound || 0) - 1);
            tp.usedThisRound = tp.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[tp.shape] || 1);
            p.energyPool -= act.cost;
          }
          return true;
        }
        if (act.type === 'overcharge_dash') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl) {
            const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
            if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            pl.row = act.r; pl.col = act.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { p.hero.row += dr; p.hero.col += dc; }
          }
          return true;
        }
        if (act.type === 'tractor_surge') {
          const pl = st.platforms.find(x => x.id === act.platId);
          const tp = st.platforms.find(x => x.id === act.targetId);
          if (pl && tp) {
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            displacePlatform(tp, pl.row, pl.col, 'pull', st);
          }
          return true;
        }
        if (act.type === 'event_horizon') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl && !pl.disabledThisRound && !pl.eventHorizonUsed) {
            pl.eventHorizonUsed = true;
            p.energyPool -= act.cost;
            const pCells = simPlatCells(pl);
            const targets = st.platforms
              .filter(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => pCells.some(([pr, pc]) => boardDist(pr, pc, er, ec) <= 2)));
            for (const en of targets) {
              const minHp = hasTetherWallProtection(en, st) ? 1 : 0;
              en.hp = Math.max(minHp, en.hp - 2);
              if (en.hp <= 0) {
                simDestroyPlat(st, en);
              } else {
                en.disabledThisRound = true;
              }
            }
          }
          return true;
        }
        return false;
      };


      const simComputeRawAtk = (st, pid, pl, tp, stochastic = true) => {
        const p = st.players[pid];
        const dampened = st.platforms.some(en => en.owner !== pid && hasBpAbility(en, 'signal_dampener') &&
          simPlatCells(pl).some(([pr, pc]) => simPlatCells(en).some(([er, ec]) => boardDist(pr, pc, er, ec) <= 2)));
        const refractedBonus = (tp && hasBpAbility(pl, 'refracted_lance') &&
          simPlatCells(tp).some(([tr, tc]) => spaceNodes(tr, tc).some(([nr, nc]) => !!st.nodes[`${nr},${nc}`]))) ? 1 : 0;
        const effBonus = Math.max(0, (pl.atkBonus || 0) + refractedBonus - (dampened ? 1 : 0));
        const isExplosive = !!(pl.explosive || hasBpAbility(pl, 'explosive'));
        let raw = 0;
        let hadBlank = false;
        if (!stochastic) {
          raw = pl.atk * (isExplosive ? 0.75 : 0.5) + effBonus;
        } else {
          raw = effBonus;
          for (let i = 0; i < pl.atk; i++) {
            const r = d(4);
            if (r <= 2) hadBlank = true;
            if (isExplosive && r === 4) raw += 2;
            else if (r >= 3) raw += 1;
          }
        }
        if ((hasBpAbility(pl, 'focal_flare') || hasBpAbility(pl, 'longshot')) && pl.atk > 0) {
          if (!stochastic) {
            raw += (1 - Math.pow(0.5, pl.atk)) * (isExplosive ? 0.75 : 0.5);
          } else if (hadBlank) {
            const rr = d(4);
            if (isExplosive && rr === 4) raw += 2;
            else if (rr >= 3) raw += 1;
          }
        }
        return raw;
      };

      const simApplyOnHitPassives = (st, pid, pl, tp, dmg) => {
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
        if (dmg > 0 && tp) {
          if (hasBpAbility(pl, 'chain_spark')) {
            const arcTgt = st.platforms.find(x => x.owner !== pid && x.id !== tp.id &&
              simPlatCells(x).some(([xr, xc]) => simPlatCells(tp).some(([tr, tc]) => boardDist(xr, xc, tr, tc) === 1)));
            if (arcTgt) {
              const floor = hasTetherWallProtection(arcTgt, st) ? 1 : 0;
              arcTgt.hp = Math.max(floor, arcTgt.hp - 1);
              if (arcTgt.hp <= 0) simDestroyPlat(st, arcTgt);
            }
          }
          if (hasBpAbility(pl, 'energy_tap') && !pl.siphonedEpThisRound && op.energyPool >= 1) {
            pl.siphonedEpThisRound = true;
            op.energyPool -= 1;
            op.energyBank = (op.energyBank || 0) + 1;
            if (p.energyPool < 18 && (p.energyBank || 0) >= 1) {
              p.energyBank -= 1;
              p.energyPool += 1;
            }
          }
          if (hasBpAbility(pl, 'sunder_plating')) {
            if (getEffectiveArmor(tp, st) > 0) tp.sunderedArmor = (tp.sunderedArmor || 0) + 1;
            else tp.sunderedDef = (tp.sunderedDef || 0) + 1;
          }
          if (hasBpAbility(pl, 'polarity_eject') && p.energyPool >= 3 && tp.hp > 0) {
            const canPush = displacePlatform(tp, pl.row, pl.col, 'push', st, true).moved;
            const nonRedIdx = op.orbit.findIndex(s => s !== 'red');
            if (canPush || nonRedIdx !== -1) {
              p.energyPool -= 3;
              p.energyBank = (p.energyBank || 0) + 3;
              displacePlatform(tp, pl.row, pl.col, 'push', st);
              if (nonRedIdx !== -1) {
                const ejected = op.orbit.splice(nonRedIdx, 1)[0];
                if (ejected === 'grey') op.stoneBank = (op.stoneBank || 0) + 1;
                else if (ejected === 'blue') op.energyBank = (op.energyBank || 0) + 1;
              }
            }
          }
        }
        if (tp && hasBpAbility(pl, 'recoil_slide')) {
          const dr = Math.sign(pl.row - tp.row), dc = Math.sign(pl.col - tp.col);
          const nr = pl.row + dr, nc = pl.col + dc;
          if ((dr !== 0 || dc !== 0) && nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && simCanMovePlat(st, p, nr, nc, pl)) {
            const wasR = simRiding(p, pl);
            pl.row = nr; pl.col = nc;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { p.hero.row += dr; p.hero.col += dc; }
          }
        }
      };

      const simEvalBatchAuras = (st, pid) => {
        const p = st.players[pid];
        let bonus = 0;
        const myPlats = st.platforms.filter(x => x.owner === pid);
        const oppPlats = st.platforms.filter(x => x.owner !== pid);
        const hasDockOrHand = p.hand.length > 0 || p.dock.some(b => b.status === 'equipped');
        const hasCircleReady = p.hand.some(c => c.shape === 'circle') || p.dock.some(b => b.status === 'equipped' && b.shape === 'circle');
        const hasRedOrStone = p.stonePool > 0 || Object.values(st.nodes).some(n => n && n.type === 'red');
        const oppRangedCount = oppPlats.filter(e => getEffectiveRange(e, st) >= 2).length;
        for (const pl of myPlats) {
          const pCells = simPlatCells(pl);
          if (hasBpAbility(pl, 'aegis_bastion')) {
            const adj = myPlats.filter(a => a.id !== pl.id && simPlatCells(a).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1))).length;
            bonus += adj * 14;
          }
          if (hasBpAbility(pl, 'refraction_catch') && !pl.refractionUsed && p.energyPool >= 1) {
            const adj = myPlats.filter(a => a.id !== pl.id && simPlatCells(a).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1))).length;
            bonus += adj * (oppRangedCount > 0 ? 13 : 6);
          }
          if (hasBpAbility(pl, 'tether_wall')) {
            const adj = myPlats.filter(a => a.id !== pl.id && simPlatCells(a).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1))).length;
            bonus += adj * 8;
          }
          if (hasBpAbility(pl, 'gravitic_anchor')) {
            const adj = myPlats.filter(a => a.id !== pl.id && simPlatCells(a).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) === 1))).length;
            bonus += adj * 7;
          }
          if (hasBpAbility(pl, 'ley_anchor') && hasDockOrHand) bonus += 10;
          if (pl.shape === 'rect' && hasBpAbility(pl, 'forward_bay') && hasCircleReady) bonus += 10;
          if (hasBpAbility(pl, 'psychic_relay') && hasRedOrStone) bonus += 9;
          if (hasBpAbility(pl, 'relay_echo')) {
            const near = myPlats.filter(a => a.id !== pl.id && simPlatCells(a).some(([ar, ac]) => pCells.some(([pr, pc]) => boardDist(pr, pc, ar, ac) <= 2))).length;
            bonus += near * 9;
          }
          if (hasBpAbility(pl, 'signal_dampener')) {
            const damp = oppPlats.filter(e => simPlatCells(e).some(([er, ec]) => pCells.some(([pr, pc]) => boardDist(pr, pc, er, ec) <= 2))).length;
            bonus += damp * 11;
          }
        }
        return bonus;
      };

      const executeBatchAbility = (ai, opp, chosen) => {
        if (!chosen || !chosen.type) return false;
        const aiId = ai.id;
        if (['phase_barrage', 'cataclysm_core', 'nanite_mend', 'overcharge_dash', 'tractor_surge'].includes(chosen.type)) {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            UIState.fxPaused = false;
            G.actionMode = { type: chosen.type, platId: pl.id };
            onCellClick(chosen.r, chosen.c, true);
            if (!G.winner && G.activePlayer === aiId && !ai.passed && (G.log ? G.log.length : 0) === prevLogLen) doPass();
            return true;
          }
        } else if (chosen.type === 'hangar_launch' || chosen.type === 'conduit_boost') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            UIState.fxPaused = false;
            G.actionMode = { type: chosen.type, platId: pl.id };
            onCellClick(chosen.r, chosen.c, true);
            if (!G.winner && G.activePlayer === aiId && !ai.passed) {
              if ((G.log ? G.log.length : 0) === prevLogLen) doPass();
              else if (chosen.type === 'hangar_launch' && isPendingHangarLaunch(aiId)) executeAIPendingHangarLaunch();
              else maybeTriggerAI(false);
            }
            return true;
          }
        } else if (chosen.type === 'event_horizon') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl && executeEventHorizon(ai, pl)) {
            render();
            if (!G.winner && G.activePlayer === aiId && !ai.passed) maybeTriggerAI(false);
            return true;
          }
        }
        return false;
      };

      const runISMCTSTurn = ({ aiId, oppId, unseenPool, rootState = null, maxIters, timeBudgetMs = 500, maxDepth = 8, rolloutPlies = 8, rolloutBias = 0.78, progBiasWeight = 0.25, ucbC = 1.05, evalScale = 300, modelCenterRedSpawn = false, genActions, applyAction, evaluate }) => {
        const tStart = performance.now();
        const TIME_BUDGET_MS = timeBudgetMs;
        const rootSim = cloneSim(rootState || G);
        const rootActs = genActions(rootSim, aiId, true);
        let bestAct = rootActs[0] || { type: 'pass' };

        if (rootActs.length > 1) {
          const actKey = (a) => `${a.type}:${a.platId||''}:${a.targetId||''}:${a.bayId||''}:${a.idx??''}:${a.r??''},${a.c??''}:${a.key||''}:${a.forceEP||''}:${a.ep||''}`;
          const makeNode = (act, parent, pid) => ({ act, parent, pid, visits: 0, wins: 0, children: new Map() });
          const rootNode = makeNode(null, null, oppId);

          let iters = 0;
          const MAX_ITERS = maxIters;
          while (iters < MAX_ITERS && (performance.now() - tStart) < TIME_BUDGET_MS) {
            iters++;
            let sim = cloneSim(rootSim);
            if (unseenPool.length > 0 && sim.players[oppId].hand.length > 0) {
              const samp = shuffle(unseenPool);
              sim.players[oppId].hand = samp.slice(0, sim.players[oppId].hand.length);
            }

            let node = rootNode;
            let curPid = aiId;
            let depth = 0;

            while (depth < maxDepth) {
              const legal = genActions(sim, curPid, depth === 0);
              const untried = legal.filter(a => !node.children.has(actKey(a)));
              if (untried.length > 0) {
                const chosenA = untried[0];
                const child = makeNode(chosenA, node, curPid);
                node.children.set(actKey(chosenA), child);
                applyAction(sim, curPid, chosenA, true);
                const oppP = curPid === 1 ? 2 : 1;
                curPid = sim.players[oppP].passed ? curPid : oppP;
                if (sim.players[1].passed && sim.players[2].passed) {
                  sim = simAdvanceRound(sim, modelCenterRedSpawn);
                  curPid = aiId;
                }
                node = child;
                depth++;
                break;
              }
              let bestChild = null, bestUCB = -Infinity;
              const logN = Math.log(Math.max(1, node.visits));
              const isMaxNode = curPid === aiId;
              for (const a of legal) {
                const ch = node.children.get(actKey(a));
                if (!ch) continue;
                const q = ch.visits > 0 ? (ch.wins / ch.visits) : 0.5;
                const progBias = progBiasWeight * ((ch.act.pri || 50) / 150) / (1 + ch.visits);
                const ucb = (isMaxNode ? q : (1 - q)) + ucbC * Math.sqrt(logN / Math.max(1, ch.visits)) + progBias;
                if (ucb > bestUCB) { bestUCB = ucb; bestChild = ch; }
              }
              if (!bestChild) break;
              applyAction(sim, curPid, bestChild.act, true);
              const oppP = curPid === 1 ? 2 : 1;
              curPid = sim.players[oppP].passed ? curPid : oppP;
              if (sim.players[1].passed && sim.players[2].passed) {
                sim = simAdvanceRound(sim, modelCenterRedSpawn);
                curPid = aiId;
              }
              node = bestChild;
              depth++;
            }

            let rPlies = 0;
            while (rPlies < rolloutPlies && sim.players[1].hp > 0 && sim.players[2].hp > 0 && countOrbit(sim.players[1], 'red') < RED_WIN_TARGET && countOrbit(sim.players[2], 'red') < RED_WIN_TARGET) {
              const legal = genActions(sim, curPid, false);
              const pickIdx = Math.random() < rolloutBias ? 0 : Math.min(legal.length - 1, Math.floor(Math.random() * Math.min(3, legal.length)));
              applyAction(sim, curPid, legal[pickIdx], true);
              const oppP = curPid === 1 ? 2 : 1;
              curPid = sim.players[oppP].passed ? curPid : oppP;
              if (sim.players[1].passed && sim.players[2].passed) {
                sim = simAdvanceRound(sim, modelCenterRedSpawn);
                curPid = aiId;
              }
              rPlies++;
            }

            const rawScore = evaluate(sim, aiId);
            const winProb = rawScore >= 9000 ? 1 : (rawScore <= -9000 ? 0 : 1 / (1 + Math.exp(-rawScore / evalScale)));
            let bp = node;
            while (bp) {
              bp.visits++;
              bp.wins += winProb;
              bp = bp.parent;
            }
          }

          const _aiRoot = rootSim.players[aiId];
          let maxVisits = -1;
          for (const ch of rootNode.children.values()) {
            let score = ch.visits + (ch.visits > 0 ? (ch.wins / ch.visits) * 1.5 : 0);
            const _a = ch.act;
            if (_a && _a.type === 'move_hero') {
              const _mountsNow = rootSim.platforms.some(x => x.owner === aiId && simPlatCells(x).some(([pr, pc]) => pr === _a.r && pc === _a.c));
              if (!_mountsNow) {
                const _prevH = _aiRoot._prevHeroPos;
                const _inHist = Array.isArray(_aiRoot._heroHistory) && _aiRoot._heroHistory.some(h => h.row === _a.r && h.col === _a.c && h.round >= rootSim.round - 1);
                if (_prevH && _prevH.row === _a.r && _prevH.col === _a.c && _prevH.round >= rootSim.round - 1) score *= 0.32;
                else if (_inHist) score *= 0.58;
              }
            } else if (_a && _a.type === 'move_plat') {
              const _pl = rootSim.platforms.find(x => x.id === _a.platId);
              if (_pl) {
                const _prevP = _pl._prevPos;
                const _inPHist = Array.isArray(_pl._posHistory) && _pl._posHistory.some(h => h.row === _a.r && h.col === _a.c && h.round >= rootSim.round - 1);
                if (_prevP && _prevP.row === _a.r && _prevP.col === _a.c && _prevP.round >= rootSim.round - 1) score *= 0.28;
                else if (_inPHist) score *= 0.55;
              }
            }
            if (score > maxVisits) { maxVisits = score; bestAct = ch.act; }
          }
        }
        return bestAct;
      };

      const executeChosenAction = (ai, opp, chosen) => {
        try { EngineBridge.setThinkingStatus(''); } catch (_) {}
        if (!chosen || !chosen.type) { doPass(); return; }
        const aiId = ai.id, oppId = opp.id;
        if (executeBatchAbility(ai, opp, chosen)) return;
if (chosen.type === 'atk_plat') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          const tp = G.platforms.find(x => x.id === chosen.targetId);
          if (pl && tp) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, tp.row, tp.col, tp, null); return; }
        } else if (chosen.type === 'obliteration') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl && !pl.obliteratedThisRound) {
            pl.obliteratedThisRound = true; spendPlatAction(ai, pl); spendEP(ai, chosen.cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp, null, true);
            return;
          }
        } else if (chosen.type === 'atk_hero') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp); return; }
        } else if (chosen.type === 'blitz') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const wasR = isHeroRiding(ai, pl);
            const dr = chosen.r - pl.row, dc = chosen.c - pl.col;
            spendPlatAction(ai, pl); spendEP(ai, chosen.cost);
            pl.row = chosen.r; pl.col = chosen.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
            G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasR ? ai.id : null, ts: Date.now() };
            const tp = chosen.targetId ? G.platforms.find(x => x.id === chosen.targetId) : null;
            const th = !tp && opp.hero.row === chosen.tr && opp.hero.col === chosen.tc ? opp : null;
            resolveCombatAttack(ai, pl, chosen.tr, chosen.tc, tp, th);
            return;
          }
        } else if (chosen.type === 'mortar') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            UIState.fxPaused = false;
            G.actionMode = { type: 'mortar', platId: pl.id };
            onCellClick(chosen.r, chosen.c, true);
            if (!G.winner && G.activePlayer === aiId && !ai.passed && (G.log ? G.log.length : 0) === prevLogLen) doPass();
            return;
          }
        } else if (chosen.type === 'pds') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          const tp = chosen.targetId ? G.platforms.find(x => x.id === chosen.targetId) : null;
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            UIState.fxPaused = false;
            G.actionMode = { type: 'pds', platId: pl.id };
            onCellClick(tp ? tp.row : opp.hero.row, tp ? tp.col : opp.hero.col, true);
            if (!G.winner && G.activePlayer === aiId && !ai.passed && (G.log ? G.log.length : 0) === prevLogLen) doPass();
            return;
          }
        } else if (chosen.type === 'siphon') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl && G.nodes[chosen.key]) {
            spendEP(ai, 2); delete G.nodes[chosen.key];
            const [nr, nc] = chosen.key.split(',').map(Number);
            captureRedStoneToOrbit(ai, `${ai.name} used Kinetic Siphon (${nr},${nc})!`, () => { endActionTurn(); });
            return;
          }
        } else if (chosen.type === 'split_atk') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const t1 = chosen.t1, t2 = chosen.t2;
            const tp1 = t1.targetId ? G.platforms.find(x => x.id === t1.targetId) : null;
            const tp2 = t2.targetId ? G.platforms.find(x => x.id === t2.targetId) : null;
            const th1 = !tp1 ? opp : null, th2 = !tp2 ? opp : null;
            spendPlatAction(ai, pl); spendEP(ai, chosen.cost);
            resolveCombatAttack(ai, pl, t2.r, t2.c, tp2, th2, { r: t1.r, c: t1.c, targetPlat: tp1, targetHero: th1 });
            return;
          }
        } else if (chosen.type === 'pivot_rect') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            doPivotRectangle(pl);
            if (!G.winner && G.activePlayer === aiId && !ai.passed && (G.log ? G.log.length : 0) === prevLogLen) doPass();
            return;
          }
        } else if (chosen.type === 'move_hero') {
          ai._prevHeroPos = { row: ai.hero.row, col: ai.hero.col, round: G.round };
          ai._heroHistory = Array.isArray(ai._heroHistory) ? ai._heroHistory : [];
          ai._heroHistory.push({ row: ai.hero.row, col: ai.hero.col, round: G.round });
          if (ai._heroHistory.length > 3) ai._heroHistory.shift();
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col; spendEP(ai, 1); ai.hero.row = chosen.r; ai.hero.col = chosen.c; G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() }; if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          SFX.play('click');
          const riding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
          addLog(riding ? `${ai.name} mounted ${riding.name} at (${chosen.r + 1},${chosen.c + 1})!` : `${ai.name} moved Hero to (${chosen.r + 1},${chosen.c + 1}) for 1 EP.`, 'text-rose-300');
          triggerRetaliatoryJudgement(ai, chosen.r, chosen.c, null);
          endActionTurn();
          return;
        } else if (chosen.type === 'absorb') {
          spendEP(ai, chosen.cost);
          render();
          initiateAbsorbOrDuel(ai, chosen.key, chosen.nr, chosen.nc);
          return;
        } else if (chosen.type === 'throw') {
          spendEP(ai, 1 + chosen.forceEP);
          ai.orbit.splice(ai.orbit.indexOf('red'), 1);
          resolveTelepathrow(ai, chosen.forceEP, chosen.dist, opp.hero.row, opp.hero.col, null, opp);
          return;
        } else if (chosen.type === 'research') {
          doEquipBlueprint(chosen.idx);
          return;
        } else if (chosen.type === 'summon') {
          const bay = ai.dock.find(b => b.id === chosen.bayId && b.status === 'equipped' && b.blueprint);
          if (bay) {
            const bp = bay.blueprint;
            spendEP(ai, chosen.cost);
            summonFromDockBay(ai, bay, chosen.r, chosen.c, chosen.bc);
            SFX.play('summon');
            addLog(`${ai.name} summoned ${bp.name} at (${chosen.r + 1},${chosen.c + 1})!`, 'text-rose-300 font-bold');
            endActionTurn();
            return;
          }
        } else if (chosen.type === 'stone') {
          spendEP(ai, chosen.cost);
          if (ai.stonePool > 0) ai.stonePool--; else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
          G.nodes[chosen.key] = { type: 'grey', owner: aiId };
          SFX.play('stone');
          addLog(`${ai.name} placed a Summoning Stone at (${chosen.nr},${chosen.nc}).`, 'text-rose-300');
          endActionTurn();
          return;
        } else if (chosen.type === 'move_plat') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            pl._prevPos = { row: pl.row, col: pl.col, round: G.round };
            pl._posHistory = Array.isArray(pl._posHistory) ? pl._posHistory : [];
            pl._posHistory.push({ row: pl.row, col: pl.col, round: G.round });
            if (pl._posHistory.length > 3) pl._posHistory.shift();
            const wasR = isHeroRiding(ai, pl), dr = chosen.r - pl.row, dc = chosen.c - pl.col;
            const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !platformAt(chosen.r, chosen.c);
            const moveCost = useSlip ? 0 : chosen.cost;
            spendPlatAction(ai, pl); if (moveCost > 0) spendEP(ai, moveCost); if (useSlip) pl.slipstreamUsed = true;
            pl.row = chosen.r; pl.col = chosen.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
            SFX.play('click');
            addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-rose-300');
            triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
            endActionTurn();
            return;
          }
        } else if (chosen.type === 'draw') {
          doDrawBlueprint();
          return;
        } else if (chosen.type === 'pow_med') {
          const pmEP = Math.max(2, Math.min(5, chosen.ep || 3, ai.energyPool, 6 - ai.regen));
          spendEP(ai, pmEP);
          ai.regen = Math.min(6, ai.regen + pmEP);
          ai.passed = true;
          SFX.play('meditate');
          addLog(`${ai.name} used Power Meditate (${pmEP} EP, Closing Action): Regen ${ai.regen} & Turn Passed.`, 'text-rose-300');
          endActionTurn();
          return;
        } else if (chosen.type === 'orb_med') {
          doOrbitalMeditation();
          return;
        }
                doPass();
      };


      const buildWorkerSource = ({ tierKey, genActions, applyAction, evaluate }) => {
        const genomeCode = tierKey === 'grandmaster'
          ? `const GRANDMASTER_GENOME = ${JSON.stringify(GRANDMASTER_GENOME)};\nconst MASTER_V2_GENOME = ${JSON.stringify(MASTER_V2_GENOME)};\nconst SOVEREIGN_ZERO_GENOME = ${JSON.stringify(SOVEREIGN_ZERO_GENOME)};`
          : (tierKey === 'masochist'
              ? `const MASOCHIST_GENOME = ${JSON.stringify(MASOCHIST_GENOME)};`
              : `const FINAL_BOSS_GENOME = ${JSON.stringify(FINAL_BOSS_GENOME)};`);
        return [
          `const BLUEPRINTS = ${JSON.stringify(BLUEPRINTS)};`,
          `const SHAPE_COST = ${JSON.stringify(SHAPE_COST)};`,
          `const SHAPE_MAX_ACTIONS = ${JSON.stringify(SHAPE_MAX_ACTIONS)};`,
          `const SHAPE_STONES = ${JSON.stringify(SHAPE_STONES)};`,
          `const SHAPE_PILOT_REQ = ${JSON.stringify(SHAPE_PILOT_REQ)};`,
          `const STARTER_DECK_99 = ${JSON.stringify(STARTER_DECK_99)};`,
          hasBpAbility.toString(),
          _unitCells.toString(),
          _unitDist.toString(),
          getEffectiveArmor.toString(),
          getEffectiveRange.toString(),
          getSummonCost.toString(),
          isDisplacementImmune.toString(),
          hasTetherWallProtection.toString(),
          getEffectiveNodeDist.toString(),
          displacePlatform.toString(),
          tryRefractionCatch.toString(),
          genomeCode,
          d.toString(),
          shuffle.toString(),
          boardDist.toString(),
          spaceToNodeDist.toString(),
          spaceNodes.toString(),
          getPilotLevel.toString(),
          getHandCap.toString(),
          countOrbit.toString(),
          `const MAX_RED_STONES_IN_PLAY = ${MAX_RED_STONES_IN_PLAY};`,
          countRedStonesInPlay.toString(),
          hasLegalLaunchAttack.toString(),
          `const cloneSim = ${cloneSim.toString()};`,
          `const simPlatCells = ${simPlatCells.toString()};`,
          `const RED_WIN_TARGET = ${typeof RED_WIN_TARGET !== 'undefined' ? RED_WIN_TARGET : 6};`,
          `const simPlatAt = ${simPlatAt.toString()};`,
          `const simHeroAt = ${simHeroAt.toString()};`,
          `const simRiding = ${simRiding.toString()};`,
          `const simHomeAdv = ${simHomeAdv.toString()};`,
          `const computeHeroBurstThreat = ${computeHeroBurstThreat.toString()};`,
          `const simDestroyPlat = ${simDestroyPlat.toString()};`,
          `const simApplyHeroDmg = ${simApplyHeroDmg.toString()};`,
          `const simCanSummon = ${simCanSummon.toString()};`,
          `const simCanMovePlat = ${simCanMovePlat.toString()};`,
          `const simAdvanceRound = ${simAdvanceRound.toString()};`,
          `const simGenBatchAbilities = ${simGenBatchAbilities.toString()};`,
          `const simApplyBatchAbility = ${simApplyBatchAbility.toString()};`,
          `const simComputeRawAtk = ${simComputeRawAtk.toString()};`,
          `const simApplyOnHitPassives = ${simApplyOnHitPassives.toString()};`,
          `const simEvalBatchAuras = ${simEvalBatchAuras.toString()};`,
          `const SimEngine = { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simAdvanceRound, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras };`,
          `const ArchetypeAI = (() => { const scoreStateBonus = ${ArchetypeAI.scoreStateBonus.toString()}; const actionBias = ${ArchetypeAI.actionBias.toString()}; return { scoreStateBonus, actionBias }; })();`,
          `const runISMCTSTurn = ${runISMCTSTurn.toString()};`,
          `self.onmessage = function(e) {`,
          `  try {`,
          `    const { aiId, oppId, unseenPool, rootState, oppModel, maxIters, timeBudgetMs, maxDepth, rolloutPlies, rolloutBias, progBiasWeight, ucbC, evalScale, modelCenterRedSpawn } = e.data;`,
          `    const bossEvalCache = new Map();`,
          `    const evaluateFn = ${evaluate.toString()};`,
          `    const genActionsFn = ${genActions.toString()};`,
          `    const applyActionFn = ${applyAction.toString()};`,
          `    const bestAct = runISMCTSTurn({ aiId, oppId, unseenPool, rootState, maxIters, timeBudgetMs, maxDepth, rolloutPlies, rolloutBias, progBiasWeight, ucbC, evalScale, modelCenterRedSpawn, genActions: genActionsFn, applyAction: applyActionFn, evaluate: evaluateFn });`,
          `    self.postMessage({ ok: true, bestAct });`,
          `  } catch (err) {`,
          `    self.postMessage({ ok: false, error: err && err.message ? err.message : String(err) });`,
          `  }`,
          `};`
        ].join('\n');
      };

      let activeWorker = null;
      let activeCancel = null;
      const runISMCTSAsync = (cfg, onDone, onError) => {
        if (activeCancel) {
          const prevCancel = activeCancel;
          activeCancel = null;
          prevCancel(false);
        }
        const getEpoch = () => (typeof MatchTimer !== 'undefined' ? MatchTimer.epoch : 0);
        const makeTurnToken = () => (G ? `${getEpoch()}|${G.round}|${G.activePlayer}` : '');
        const turnToken = makeTurnToken();
        let settled = false;
        let watchdogId = null;
        let fallbackTimerId = null;
        let activeUrl = null;
        let workerRef = null;
        const clearThinking = () => {
          try { EngineBridge.setThinkingStatus(''); } catch (_) {}
        };
        const cleanup = () => {
          if (watchdogId !== null) { clearTimeout(watchdogId); watchdogId = null; }
          if (fallbackTimerId !== null) { clearTimeout(fallbackTimerId); fallbackTimerId = null; }
          if (workerRef) {
            const w = workerRef;
            workerRef = null;
            try { w.terminate(); } catch (_) {}
            if (activeWorker === w) activeWorker = null;
          }
          if (activeUrl) {
            const u = activeUrl;
            activeUrl = null;
            try { URL.revokeObjectURL(u); } catch (_) {}
          }
        };
        const cancelRun = (shouldClearThinking = true) => {
          settled = true;
          cleanup();
          if (activeCancel === cancelRun) activeCancel = null;
          if (shouldClearThinking) clearThinking();
        };
        activeCancel = cancelRun;
        const runSyncFallback = () => {
          if (settled) return;
          fallbackTimerId = setTimeout(() => {
            fallbackTimerId = null;
            if (settled) return;
            settled = true;
            if (activeCancel === cancelRun) activeCancel = null;
            try {
              if (!G || G.winner || UIState.menuPaused) { clearThinking(); return; }
              const curToken = makeTurnToken();
              if (curToken !== turnToken) { clearThinking(); return; }
              // Cap synchronous main-thread fallback so UI never freezes on file:// or no-Worker browsers
              const _iterCap = (EngineBridge.headless && Number(EngineBridge.headlessMaxIters) > 0) ? Number(EngineBridge.headlessMaxIters) : 120;
              const _timeCap = (EngineBridge.headless && Number(EngineBridge.headlessTimeBudgetMs) > 0) ? Number(EngineBridge.headlessTimeBudgetMs) : 500;
              const safeCfg = {
                ...cfg,
                maxIters: Math.min(cfg.maxIters || _iterCap, _iterCap),
                timeBudgetMs: Math.min(cfg.timeBudgetMs || _timeCap, _timeCap)
              };
              const bestAct = runISMCTSTurn(safeCfg);
              clearThinking();
              onDone(bestAct);
            } catch (err) {
              clearThinking();
              if (onError) onError(err);
            }
          }, 40);
        };
        if (EngineBridge.headless || typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
          runSyncFallback();
          return;
        }
        try {
          if (activeWorker) { try { activeWorker.terminate(); } catch (_) {} activeWorker = null; }
          const src = buildWorkerSource(cfg);
          const blob = new Blob([src], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          activeUrl = url;
          const w = new Worker(url);
          workerRef = w;
          activeWorker = w;
          // Main-thread watchdog prevents indefinite hangs if a Worker stalls or is throttled
          const budget = Math.min(5000, Math.max(100, Number(cfg.timeBudgetMs) || 500));
          watchdogId = setTimeout(() => {
            if (settled) return;
            cleanup();
            runSyncFallback();
          }, budget + 250);
          w.onmessage = (ev) => {
            if (settled) return;
            cleanup();
            const curToken = makeTurnToken();
            if (!G || G.winner || UIState.menuPaused || curToken !== turnToken) {
              settled = true;
              if (activeCancel === cancelRun) activeCancel = null;
              clearThinking();
              return;
            }
            if (ev.data && ev.data.ok) {
              settled = true;
              if (activeCancel === cancelRun) activeCancel = null;
              clearThinking();
              onDone(ev.data.bestAct);
            } else {
              console.warn('ISMCTS worker returned error, falling back:', ev.data && ev.data.error);
              runSyncFallback();
            }
          };
          w.onerror = (err) => {
            if (settled) return;
            console.warn('ISMCTS worker error, falling back:', err && err.message ? err.message : err);
            cleanup();
            runSyncFallback();
          };
          w.postMessage({
            aiId: cfg.aiId,
            oppId: cfg.oppId,
            unseenPool: cfg.unseenPool,
            rootState: cloneSim(G),
            oppModel: cfg.oppModel || {},
            maxIters: cfg.maxIters,
            timeBudgetMs: Math.min(5000, Math.max(100, Number(cfg.timeBudgetMs) || 500)),
            maxDepth: cfg.maxDepth || 8,
            rolloutPlies: cfg.rolloutPlies || 8,
            rolloutBias: cfg.rolloutBias || 0.78,
            progBiasWeight: cfg.progBiasWeight || 0.25,
            ucbC: cfg.ucbC || 1.05,
            evalScale: cfg.evalScale || 300,
            modelCenterRedSpawn: !!cfg.modelCenterRedSpawn
          });
        } catch (err) {
          cleanup();
          runSyncFallback();
        }
      };

      const terminateWorker = () => {
        if (activeCancel) {
          const fn = activeCancel;
          activeCancel = null;
          fn(true);
        } else {
          if (activeWorker) {
            try { activeWorker.terminate(); } catch (_) {}
            activeWorker = null;
          }
          try { EngineBridge.setThinkingStatus(''); } catch (_) {}
        }
      };

      return { buildUnseenPool, cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simAdvanceRound, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility, runISMCTSTurn, buildWorkerSource, runISMCTSAsync, executeChosenAction, terminateWorker };
    })();

    function runMasterAITurn() {
      const aiId = G.activePlayer;
      const oppId = aiId === 1 ? 2 : 1;
      const ai = G.players[aiId];
      const opp = G.players[oppId];
      if (ai.passed || !ai.isAI || G.winner) return;

      // Fast lightweight state helpers for 2-ply minimax search
      const { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility } = SimEngine;

      const evaluate = (st, pid) => {
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1], w = MASTER_WEIGHTS;
        if (op.hp <= 0 || countOrbit(p, 'red') >= RED_WIN_TARGET) return 10000;
        if (p.hp <= 0 || countOrbit(op, 'red') >= RED_WIN_TARGET) return -10000;
        const lateRamp = st.round >= 16 ? Math.min(2.2, 1.0 + (st.round - 15) * 0.12) : 1.0;
        const epDamp = st.round >= 16 ? 0.55 : 1.0;
        let sc = (p.hp - op.hp) * w.hpDiff * lateRamp + (p.energyPool - op.energyPool) * w.epDiff * epDamp + ((p.energyBank || 0) - (op.energyBank || 0)) * (w.epBank || 0) * epDamp + (p.regen - op.regen) * w.regenDiff;
        sc += (countOrbit(p, 'red') - countOrbit(op, 'red')) * w.redOrb + (countOrbit(p, 'blue') - countOrbit(op, 'blue')) * w.blueOrb + (countOrbit(p, 'grey') - countOrbit(op, 'grey')) * w.greyOrb;
        sc += (getPilotLevel(p) - getPilotLevel(op)) * w.pilotLv;
        if (simHomeAdv(st, p)) sc += w.homeAdv;
        if (simHomeAdv(st, op)) sc -= w.homeAdv;
        for (const pl of st.platforms) {
          const sign = pl.owner === pid ? 1 : -1;
          const ownerP = st.players[pl.owner];
          const enemyP = st.players[pl.owner === 1 ? 2 : 1];
          const maxActs = SHAPE_MAX_ACTIONS[pl.shape] || 1;
          const remActs = Math.max(0, maxActs - (pl.actionsUsedThisRound || 0));
          sc += sign * (pl.hp * w.platHP + pl.atk * w.platATK + (pl.shape === 'rect' ? w.rectBonus : pl.shape === 'square' ? w.sqBonus : 0));
          if (pl.armor) sc += sign * 6.0;
          if (hasBpAbility(pl, 'phalanx') && ownerP.energyPool >= 3) sc += sign * 4.0;
          if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) sc += sign * 4.5;
          if (simRiding(ownerP, pl)) {
            const shieldNeed = ownerP.hp <= 12 ? 1.5 : 1.0;
            const actBonus = pl.shape === 'rect' ? 7.0 : (pl.shape === 'square' ? 4.0 : 1.5);
            sc += sign * (w.riding * shieldNeed + actBonus);
          } else if (!ownerP.passed && ownerP.energyPool >= SHAPE_COST[pl.shape] && remActs > 0) {
            sc += sign * remActs * 1.3;
          }
          sc -= sign * Math.abs(pl.row - 2.5) * w.center;
          const _hDist = Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, enemyP.hero.row, enemyP.hero.col)));
          if (_hDist <= pl.range) sc += sign * w.threatRange * lateRamp;
          else if (st.round >= 16) sc -= sign * _hDist * 0.85;
        }
        const pPlats = st.platforms.filter(x => x.owner === pid);
        const pMounted = pPlats.some(x => simRiding(p, x));
        if (pPlats.length === 0 && st.round >= 2) {
          const eqCount = p.dock.filter(b => b.status === 'equipped' && b.blueprint).length;
          sc -= (eqCount === 0 ? 10.0 : 4.0);
        }
        if (!pMounted) {
          const heroThreat = st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, p.hero.row, p.hero.col))) <= x.range).reduce((s, x) => s + x.atk, 0);
          if (heroThreat > 0) sc -= heroThreat * (p.hp <= 10 ? 5.5 : 3.5);
          if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col) <= 4) sc -= (p.hp <= 10 ? 12 : 5);
        }
        const enemyCanStrike = st.platforms.some(x => x.owner !== pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(op, x)) && op.energyPool >= SHAPE_COST[x.shape]);
        if (enemyCanStrike && p.energyPool >= 2 && !p.passed) sc += 3.0;
        if (p.passed && p.energyPool >= 6) sc -= (p.energyPool - 5) * 0.8;
        if (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2)) sc += countOrbit(p, 'red') * 12 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 55 : 0);
        if (countOrbit(op, 'red') >= (RED_WIN_TARGET - 2)) sc -= countOrbit(op, 'red') * 14 + (countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 70 : 0);
        sc -= Math.abs(p.hero.row - 2.5) * (w.center * 0.6);
        sc += p.dock.filter(b => b.status === 'equipped').length * w.research + p.hand.length * w.handCard;
        let myStones = 0;
        for (const v of Object.values(st.nodes)) if (v.type === 'grey' && v.owner === pid) myStones++;
        sc += myStones * w.stoneCluster;
        const hasRectBoard = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
        const lsInDock = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
        const lsOnBoard = st.platforms.find(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'));
        if (st.round <= 5 && !hasRectBoard) {
          if (lsInDock) sc += 14;
          if (lsOnBoard) {
            sc += 24;
            if (simRiding(p, lsOnBoard)) sc += 18;
          }
        }
        if (st.round <= 11 && lsOnBoard && simRiding(p, lsOnBoard)) {
          const meleeEnemies = st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1);
          const minMeleeDist = meleeEnemies.length > 0
            ? Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(lsOnBoard.row, lsOnBoard.col, er, ec))))
            : 99;
          const opMounted = st.platforms.some(en => en.owner !== pid && simRiding(op, en));
          const opHeroDist = boardDist(lsOnBoard.row, lsOnBoard.col, op.hero.row, op.hero.col);
          if (minMeleeDist === 1) {
            sc -= 14;
          } else if (minMeleeDist === 2 || (!opMounted && opHeroDist === 2)) {
            sc += 16;
          } else if (meleeEnemies.length === 0 && !opMounted && opHeroDist === 1 && op.hp > 2) {
            sc -= 9;
          }
        }
        const homeRow = pid === 1 ? 5 : 0;
        if (p.hero.row !== homeRow) {
          const homeCheapAnchors = st.platforms.filter(pl => pl.owner === pid && pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow);
          if (homeCheapAnchors.length > 0) {
            const otherHomeUnit = st.platforms.some(pl => pl.owner === pid && !homeCheapAnchors.includes(pl) && simPlatCells(pl).some(([pr]) => pr === homeRow));
            if (!otherHomeUnit) sc += 14;
            else if (st.round <= 12) sc += 10;
          }
        }
        if (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype) {
          sc += simEvalBatchAuras(st, pid);
          sc += ArchetypeAI.scoreStateBonus(st, pid, st.aiPersonalities[pid].archetype);
        }
        return sc;
      };

      const genSimActions = (st, pid) => {
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
        const acts = [];
        for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
          const cost = SHAPE_COST[pl.shape];
          if (p.energyPool < cost) continue;
          for (const tp of st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= getEffectiveRange(pl, st))) {
            acts.push({ type: 'atk_plat', platId: pl.id, targetId: tp.id, cost });
          }
          if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= getEffectiveRange(pl, st)) {
            if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) {
              acts.push({ type: 'obliteration', platId: pl.id, cost });
            }
            acts.push({ type: 'atk_hero', platId: pl.id, cost });
          }
        }
        if (p.energyPool >= 1) {
          const curMount = st.platforms.find(x => x.owner === pid && simRiding(p, x));
          const isAcePilot = !!(st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype === 'ace_pilot');
          const keepMount = curMount && (
            (isAcePilot && curMount.hp >= 1) ||
            ((curMount.shape === 'rect' || curMount.shape === 'square') && curMount.hp >= 2)
          );
          for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const nr = p.hero.row + dr, nc = p.hero.col + dc;
            if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
              const occ = simPlatAt(st, nr, nc), eh = simHeroAt(st, nr, nc);
              if ((!occ || occ.owner === pid) && (!eh || eh.id === pid)) {
                if (keepMount && (!occ || occ.id !== curMount.id) && (isAcePilot ? (!occ || (occ.stars || 1) <= (curMount.stars || 1)) : op.hp > 4)) continue;
                if (isAcePilot && curMount && occ && occ.id === curMount.id) {
                  const oppHomeAce = pid === 1 ? 0 : 5;
                  const closerToRed = Object.entries(st.nodes).some(([k, v]) => {
                    if (!v || v.type !== 'red') return false;
                    const [rr, rc] = k.split(',').map(Number);
                    if (simHomeAdv(st, op) && (rr === oppHomeAce || rr === oppHomeAce + 1)) return false;
                    return spaceToNodeDist(nr, nc, rr, rc) < spaceToNodeDist(p.hero.row, p.hero.col, rr, rc);
                  });
                  const stagesShipHop = st.platforms.some(x => x.owner === pid && x.id !== curMount.id && (x.stars || 1) > (curMount.stars || 1) && simPlatCells(x).some(([pr, pc]) => boardDist(nr, nc, pr, pc) === 1) && !simPlatCells(x).some(([pr, pc]) => boardDist(p.hero.row, p.hero.col, pr, pc) === 1));
                  if (!closerToRed && !stagesShipHop) continue;
                }
                acts.push({ type: 'move_hero', r: nr, c: nc });
              }
            }
          }
        }
        for (const pl of st.platforms.filter(x => x.owner === pid)) {
          if (!pl.disabledThisRound && hasBpAbility(pl, 'shock_vanguard') && ((pl.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[pl.shape] || 1) || simRiding(p, pl)) && p.energyPool >= 2 + SHAPE_COST[pl.shape]) {
            const tgt = st.platforms.find(x => x.owner !== pid) || op.hero;
            const tr = tgt.row !== undefined ? tgt.row : op.hero.row, tc = tgt.col !== undefined ? tgt.col : op.hero.col;
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl) && boardDist(r, c, tr, tc) <= 1) {
                  const tp = simPlatAt(st, tr, tc);
                  acts.push({ type: 'blitz', platId: pl.id, r, c, tr, tc, targetId: tp && tp.owner !== pid ? tp.id : null, cost: 2 + SHAPE_COST[pl.shape] });
                  break;
                }
              }
              if (acts.some(a => a.type === 'blitz' && a.platId === pl.id)) break;
            }
          }
          if (hasBpAbility(pl, 'shrapnel_mortar') && p.energyPool >= 3) {
            const tgt = st.platforms.find(x => x.owner !== pid && boardDist(pl.row, pl.col, x.row, x.col) === 2);
            if (tgt) acts.push({ type: 'mortar', platId: pl.id, r: tgt.row, c: tgt.col, cost: 3 });
          }
          if (hasBpAbility(pl, 'point_defense') && p.energyPool >= 2) {
            const _cells = simPlatCells(pl);
            const _adjP = st.platforms.find(x => x.owner !== pid && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
            const _opM = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
            const _adjH = !_opM && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1;
            if (_adjP || _adjH) acts.push({ type: 'pds', platId: pl.id, targetId: _adjP ? _adjP.id : null, cost: 2 });
          }
          if (hasBpAbility(pl, 'kinetic_siphon') && p.energyPool >= 2 && p.orbit.length < 8) {
            for (const [k, v] of Object.entries(st.nodes)) {
              if (v.type !== 'red') continue;
              const [nr, nc] = k.split(',').map(Number);
              if (Math.min(...simPlatCells(pl).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 2) {
                acts.push({ type: 'siphon', platId: pl.id, key: k, nr, nc, cost: 2 });
                break;
              }
            }
          }
        }
        if (p.orbit.length < 8 && p.energyPool >= 2) {
          const oppHome = pid === 1 ? 0 : 5;
          for (const [k, v] of Object.entries(st.nodes)) {
            if (v.type !== 'red') continue;
            const [nr, nc] = k.split(',').map(Number);
            if (simHomeAdv(st, op) && (nr === oppHome || nr === oppHome + 1)) continue;
            const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
            if (p.energyPool >= cost) {
              const oppNear = spaceToNodeDist(op.hero.row, op.hero.col, nr, nc) <= 2 || st.platforms.some(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 1);
              if (!oppNear || (p.energyPool - cost) >= op.energyPool - 1) {
                acts.push({ type: 'absorb', key: k, nr, nc, cost });
              }
            }
          }
        }
        if (countOrbit(p, 'red') > 0 && p.energyPool >= 4) {
          const forceEP = Math.min(4, p.energyPool - 1);
          const dist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
          if (forceEP * 2.5 - dist >= 2) acts.push({ type: 'throw', forceEP, dist });
        }
        const homeRowAct = pid === 1 ? 5 : 0;
        const hasRectBoardAct = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
        const longshotRushWindow = st.round <= 5 && !hasRectBoardAct;
        const hasHomePlat = st.platforms.some(x => x.owner === pid && simPlatCells(x).some(([pr]) => pr === homeRowAct));
        p.hand.forEach((bp, idx) => {
          if (p.energyPool >= bp.stars && p.dock.some(b => b.shape === bp.shape && b.status === 'empty')) {
            acts.push({ type: 'research', idx, cost: bp.stars });
          }
        });
        p.dock.forEach((bay) => {
          if (bay.status !== 'equipped' || !bay.blueprint) return;
          const bp = bay.blueprint;
          const isLongshotRushBp = longshotRushWindow && bp.id === 'longshot';
          let best = null;
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 4; c++) {
              const cost = getSummonCost(p, bp, r, c, st);
              const bc = simCanSummon(st, p, bp, r, c);
              if (p.energyPool >= cost && bc) {
                const heroTileBonus = (r === p.hero.row && c === p.hero.col) ? (isLongshotRushBp ? -18 : -10) : 0;
                const homeAnchorSpotBonus = (bp.shape === 'circle' && (bp.stars || 1) <= 2 && r === homeRowAct && !hasHomePlat) ? -3.5 : 0;
                const sc = heroTileBonus + homeAnchorSpotBonus + boardDist(p.hero.row, p.hero.col, r, c) + Math.abs(r - 2.5) * 0.5;
                if (!best || sc < best.sc) best = { r, c, cost, bc, sc };
              }
            }
          }
          if (best) acts.push({ type: 'summon', bayId: bay.id, ...best });
        });
        if ((p.stonePool > 0 || countOrbit(p, 'grey') > 0) && p.energyPool >= 1) {
          const cands = [];
          for (const r of (pid === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
            for (let c = 0; c < 4; c++) {
              for (const [nr, nc] of spaceNodes(r, c)) {
                const k = `${nr},${nc}`;
                if (!st.nodes[k] && !(nr === 3 && nc === 2)) {
                  const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
                  if (p.energyPool >= cost && cost <= 3) {
                    const adj = spaceNodes(r, c).filter(([ar, ac]) => st.nodes[`${ar},${ac}`]).length;
                    cands.push({ key: k, nr, nc, cost, sc: cost - adj * 1.6 + Math.abs(r - 2.5) * 0.3 });
                  }
                }
              }
            }
          }
          cands.sort((a, b) => a.sc - b.sc);
          if (cands[0]) acts.push({ type: 'stone', ...cands[0] });
        }
        for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
          const cost = (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed) ? 0 : SHAPE_COST[pl.shape];
          if (p.energyPool < cost) continue;
          const homeRow = pid === 1 ? 5 : 0;
          const isSoleHomeAnchor = pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow && p.hero.row !== homeRow
            && !st.platforms.some(x => x.owner === pid && x.id !== pl.id && simPlatCells(x).some(([pr]) => pr === homeRow));
          const anchorInKillRange = isSoleHomeAnchor && st.platforms.some(en =>
            en.owner !== pid && !en.disabledThisRound &&
            Math.min(...simPlatCells(en).map(([er, ec]) => boardDist(er, ec, pl.row, pl.col))) <= Math.max(1, getEffectiveRange(en, st)) &&
            (en.atk || 1) >= pl.hp
          );
          const protectHomeAnchor = isSoleHomeAnchor && !anchorInKillRange;
          const isMountedLongshot = st.round <= 11 && (pl.bpId === 'longshot' || pl.id === 'longshot') && simRiding(p, pl);
          const hasLegalRange2Shot = isMountedLongshot && (
            st.platforms.some(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => boardDist(pl.row, pl.col, er, ec) === 2)) ||
            boardDist(pl.row, pl.col, op.hero.row, op.hero.col) === 2
          );
          const meleeEnemies = isMountedLongshot ? st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1) : [];
          const opMountedNow = isMountedLongshot && st.platforms.some(en => en.owner !== pid && simRiding(op, en));
          const minMeleeAt = (tr, tc) => {
            if (meleeEnemies.length > 0) {
              return Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(tr, tc, er, ec))));
            }
            return !opMountedNow ? boardDist(tr, tc, op.hero.row, op.hero.col) : 99;
          };
          const curMinMeleeD = isMountedLongshot ? minMeleeAt(pl.row, pl.col) : 99;
          const _pickClosestLs = (arr) => {
            let _bestEn = null, _bestEd = 99;
            for (const _en of arr) {
              const _ed = Math.min(...simPlatCells(_en).map(([er, ec]) => boardDist(pl.row, pl.col, er, ec)));
              if (_ed < _bestEd) { _bestEd = _ed; _bestEn = _en; }
            }
            return _bestEn;
          };
          const tgt = isMountedLongshot
            ? ((meleeEnemies.length > 0 ? _pickClosestLs(meleeEnemies) : null) || _pickClosestLs(st.platforms.filter(x => x.owner !== pid)) || op.hero)
            : (st.platforms.find(x => x.owner !== pid) || op.hero);
          const tgtDistAt = (tr, tc) => (tgt && tgt.shape ? Math.min(...simPlatCells(tgt).map(([er, ec]) => boardDist(tr, tc, er, ec))) : boardDist(tr, tc, tgt.row, tgt.col));
          const curD = Math.min(...simPlatCells(pl).map(([pr, pc]) => tgtDistAt(pr, pc)));
          let best = null, bestD = isMountedLongshot ? (Math.abs(curD - 2) + (curMinMeleeD <= 1 ? 5 : 0)) : curD;
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 4; c++) {
              if (protectHomeAnchor && r !== homeRow) continue;
              const md = boardDist(pl.row, pl.col, r, c);
              if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl)) {
                const mvMinMelee = isMountedLongshot ? minMeleeAt(r, c) : 99;
                if (isMountedLongshot && hasLegalRange2Shot && mvMinMelee <= 1) continue;
                const dt = tgtDistAt(r, c);
                if (protectHomeAnchor && r === homeRow && dt > getEffectiveRange(pl, st)) continue;
                const mvSc = isMountedLongshot ? (Math.abs(dt - 2) + (mvMinMelee <= 1 ? 5 : 0)) : dt;
                if (mvSc < bestD) { bestD = mvSc; best = [r, c]; }
              }
            }
          }
          if (best) acts.push({ type: 'move_plat', platId: pl.id, r: best[0], c: best[1], cost });
        }
        simGenBatchAbilities(st, pid, acts, true);
        if (p.hand.length < getHandCap(p) && p.energyPool >= 1 && (G.players[pid].deck.length > 0 || G.players[pid].discard.length > 0)) acts.push({ type: 'draw' });
        if (p.regen <= 4 && p.energyPool >= 3) acts.push({ type: 'pow_med' });
        if (p.orbit.length < 8 && p.energyPool >= 1 && (p.stonePool > 0 || p.energyBank > 0) && (p.energyPool <= 3 || acts.length === 0)) acts.push({ type: 'orb_med' });
        acts.push({ type: 'pass' });
        return acts;
      };

      const applySimAction = (st, pid, act) => {
        if (simApplyBatchAbility(st, pid, act, false)) return;
        const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
        if (act.type === 'atk_plat') {
          const pl = st.platforms.find(x => x.id === act.platId), tp = st.platforms.find(x => x.id === act.targetId);
          if (pl && tp) {
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            const isRanged = getEffectiveRange(pl, st) >= 2;
            pl.relayEchoUsed = true;
            const rawAtk = simComputeRawAtk(st, pid, pl, tp, false);
            const effDef = Math.max(1, (tp.def || 1) - (tp.sunderedDef || 0));
            const rawDmg = Math.max(0, rawAtk - (op.energyPool >= SHAPE_COST[tp.shape] ? effDef * 0.25 : 0) - getEffectiveArmor(tp, st));
            const dmg = tryRefractionCatch(op, tp, rawDmg, isRanged, st);
            tp.hp -= dmg;
            simApplyOnHitPassives(st, pid, pl, tp, dmg);
            if (tp.hp <= 0) {
              st.platforms = st.platforms.filter(x => x.id !== tp.id);
              const db = op.dock.find(b => b.id === tp.dockBayId) || op.dock.find(b => b.shape === tp.shape && b.status === 'deployed'); if (db) { db.status = 'empty'; db.blueprint = null; }
              if (simRiding(op, tp)) op.hp = Math.max(0, op.hp - 1);
            }
          }
        } else if (act.type === 'obliteration') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl && !pl.obliteratedThisRound) {
            pl.obliteratedThisRound = true;
            if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost;
            op.hp = Math.max(0, op.hp - pl.atk * 0.5);
          }
        } else if (act.type === 'atk_hero') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl) { if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); } p.energyPool -= act.cost; op.hp = Math.max(0, op.hp - pl.atk * 0.5); }
        } else if (act.type === 'move_hero') {
          p.energyPool -= 1; p.hero.row = act.r; p.hero.col = act.c;
        } else if (act.type === 'absorb') {
          p.energyPool -= act.cost;
          delete st.nodes[act.key];
          p.orbit.push('red');
        } else if (act.type === 'throw') {
          p.energyPool -= (1 + act.forceEP);
          p.orbit.splice(p.orbit.indexOf('red'), 1);
          const ev = Math.max(0, act.forceEP * 2.5 - act.dist - Math.min(2, op.energyPool) * 1.5);
          op.hp = Math.max(0, op.hp - ev);
        } else if (act.type === 'research') {
          const bp = p.hand.splice(act.idx, 1)[0];
          const bay = bp && p.dock.find(b => b.shape === bp.shape && b.status === 'empty');
          if (bp && bay) { p.energyPool -= bp.stars; bay.status = 'equipped'; bay.blueprint = bp; }
        } else if (act.type === 'summon') {
          const bay = p.dock.find(b => b.id === act.bayId && b.status === 'equipped' && b.blueprint);
          if (bay) {
            const bp = bay.blueprint;
            p.energyPool -= act.cost;
            p.regen = Math.max(1, p.regen - SHAPE_STONES[bp.shape]);
            bay.status = 'deployed';
            st.platforms.push({ id: st.nextPlatId++, owner: pid, dockBayId: bay.id, bpId: bp.id, abilityId: bp.abilityId || null, abilityIds: Array.isArray(bp.abilityIds) ? [...bp.abilityIds] : null, shape: bp.shape, stars: bp.stars, hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range, atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def, armor: bp.armor || 0, explosive: !!bp.explosive, phase: !!bp.phase, pierce: !!bp.pierce, row: act.r, col: act.c, backRow: act.bc[0], backCol: act.bc[1], actionsUsedThisRound: 0, usedThisRound: false });
          }
        } else if (act.type === 'stone') {
          p.energyPool -= act.cost;
          if (p.stonePool > 0) p.stonePool--; else p.orbit.splice(p.orbit.indexOf('grey'), 1);
          st.nodes[act.key] = { type: 'grey', owner: pid };
        } else if (act.type === 'move_plat') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl) {
            const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
            if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            if (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && act.cost === 0) pl.slipstreamUsed = true;
            p.energyPool -= act.cost;
            pl.row = act.r; pl.col = act.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { p.hero.row += dr; p.hero.col += dc; }
          }
        } else if (act.type === 'draw') {
          p.energyPool -= 1;
        } else if (act.type === 'pow_med') {
          p.energyPool -= 3; p.regen = Math.min(6, p.regen + 3); p.passed = true;
        } else if (act.type === 'orb_med') {
          p.energyPool -= 1; p.regen = Math.min(6, p.regen + 1);
          if (p.orbit.length < 8 && p.energyBank > 0) { p.energyBank--; p.orbit.push('blue'); }
          if (p.orbit.length < 8 && p.stonePool > 0) { p.stonePool--; p.orbit.push('grey'); }
          p.passed = true;
        } else if (act.type === 'blitz') {
          const pl = st.platforms.find(x => x.id === act.platId);
          if (pl) {
            const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
            if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
            p.energyPool -= act.cost; pl.row = act.r; pl.col = act.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { p.hero.row += dr; p.hero.col += dc; }
            const tp = act.targetId ? st.platforms.find(x => x.id === act.targetId) : null;
            if (tp) { tp.hp -= pl.atk * 0.5; if (tp.hp <= 0) simDestroyPlat(st, tp); }
            else { const rp = st.platforms.find(x => x.owner === op.id && simRiding(op, x)); if (rp) { rp.hp -= pl.atk * 0.5; if (rp.hp <= 0) simDestroyPlat(st, rp); } else op.hp = Math.max(0, op.hp - pl.atk * 0.5); }
          }
        } else if (act.type === 'mortar') {
          p.energyPool -= act.cost;
          st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.r, act.c))) <= 1).forEach(tp => {
            tp.hp -= Math.max(0, 0.5 - getEffectiveArmor(tp, st) * 0.5);
            if (tp.hp <= 0) simDestroyPlat(st, tp);
          });
        } else if (act.type === 'pds') {
          p.energyPool -= act.cost;
          const _srcP = st.platforms.find(x => x.id === act.platId);
          if (_srcP) {
            const _cells = simPlatCells(_srcP);
            const _adjPs = st.platforms.filter(x => x.owner !== pid && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
            for (const _tp of _adjPs) { _tp.hp -= 0.5; if (_tp.hp <= 0) simDestroyPlat(st, _tp); }
            const _opM = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
            if (!_opM && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1) simApplyHeroDmg(st, op, 0.5);
          }
        } else if (act.type === 'siphon') {
          p.energyPool -= act.cost; delete st.nodes[act.key]; p.orbit.push('red');
        } else if (act.type === 'pass') {
          p.passed = true;
        }
      };

      // Cash Blue Orbit first if 0 EP and want to act/meditate
      if (!ai.cashedBlueThisTurn && countOrbit(ai, 'blue') > 0 && ai.energyPool < 4) {
        doCashBlueOrbit();
      }

      // Simulate Round Cleanup + Next Round Opening Phase for 1-Round-Ahead Lookahead
      const simAdvanceToNextRound = (st) => {
        const sNext = cloneSim(st);
        for (const pid of [1, 2]) {
          const p = sNext.players[pid];
          p.passed = false;
          const homeBonus = simHomeAdv(sNext, p) ? 1 : 0;
          const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
          const capRoom = Math.max(0, 18 - p.energyPool);
          const actualGain = Math.min(epGain, p.energyBank || 18, capRoom);
          p.energyPool += actualGain;
          if (p.stoneBuffer > 0) { p.stoneBuffer--; p.stonePool++; }
        }
        sNext.platforms.forEach(pl => { pl.actionsUsedThisRound = 0; pl.usedThisRound = false; pl.obliteratedThisRound = false; pl.disabledThisRound = false; });
        return sNext;
      };

      // Score opponent actions by threat/impact so worst-case replies aren't missed
      const getTopOppReplies = (st, limit) => {
        return genSimActions(st, oppId).map(oa => {
          const sTmp = cloneSim(st);
          applySimAction(sTmp, oppId, oa);
          return { oa, sTmp, v: evaluate(sTmp, aiId) };
        }).sort((a, b) => a.v - b.v).slice(0, limit);
      };

      // Round-Ahead Lookahead: AI Action -> Worst-Case Opp Reply -> Next-Round Transition + AI Follow-Up
      const rootSim = cloneSim(G);
      const candidates = genSimActions(rootSim, aiId).map(act => {
        const s1 = cloneSim(rootSim);
        applySimAction(s1, aiId, act);
        let v1 = evaluate(s1, aiId);
        // Penalize passing while holding usable EP (>= 3) so AI doesn't waste turns
        if (act.type === 'pass' && rootSim.players[aiId].energyPool >= 3) {
          v1 -= rootSim.players[aiId].energyPool * 1.8;
        }
        // Prevent Hero oscillation (e.g. (1,3) <-> (1,4) loops) & pointless non-mounting Hero steps
        if (act.type === 'move_hero') {
          if (ai._prevHeroPos && ai._prevHeroPos.round === G.round && act.r === ai._prevHeroPos.row && act.c === ai._prevHeroPos.col) {
            v1 -= 15;
          }
          const mountsPlat = rootSim.platforms.some(x => x.owner === aiId && simPlatCells(x).some(([pr, pc]) => pr === act.r && pc === act.c));
          const wasInDanger = rootSim.platforms.some(x => x.owner !== aiId && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, ai.hero.row, ai.hero.col))) <= x.range);
          if (!mountsPlat && !wasInDanger) v1 -= 2.0;
        }
        return { act, s1, v1 };
      }).sort((a, b) => b.v1 - a.v1).slice(0, 8);

      let best = candidates[0];
      let bestScore = -Infinity;
      for (const cand of candidates) {
        let score = cand.v1;
        if (score < 9000) {
          const oppReplies = !opp.passed ? getTopOppReplies(cand.s1, 6) : [{ sTmp: cand.s1, v: score }];
          let worstAfterOpp = score;
          let worstNextRound = Infinity;

          for (const rep of oppReplies.slice(0, 3)) {
            if (rep.v < worstAfterOpp) worstAfterOpp = rep.v;
            // Think 1 round ahead: simulate Next Round Opening Phase & AI's best follow-up
            const sNextRnd = simAdvanceToNextRound(rep.sTmp);
            const nextAiActs = genSimActions(sNextRnd, aiId);
            let bestFollowUp = evaluate(sNextRnd, aiId);
            for (const na of nextAiActs.slice(0, 6)) {
              const s3 = cloneSim(sNextRnd);
              applySimAction(s3, aiId, na);
              const v3 = evaluate(s3, aiId);
              if (v3 > bestFollowUp) bestFollowUp = v3;
            }
            if (bestFollowUp < worstNextRound) worstNextRound = bestFollowUp;
          }
          if (worstNextRound === Infinity) worstNextRound = worstAfterOpp;
          score = 0.25 * cand.v1 + 0.40 * worstAfterOpp + 0.35 * worstNextRound;
        }
        if (score > bestScore) { bestScore = score; best = cand; }
      }

      const chosen = best ? best.act : { type: 'pass' };
      if (chosen.type === 'atk_plat') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        const tp = G.platforms.find(x => x.id === chosen.targetId);
        if (pl && tp) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, tp.row, tp.col, tp, null); return; }
      } else if (chosen.type === 'obliteration') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl && !pl.obliteratedThisRound) {
          pl.obliteratedThisRound = true;
          spendPlatAction(ai, pl);
          spendEP(ai, chosen.cost);
          resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp, null, true);
          return;
        }
      } else if (chosen.type === 'atk_hero') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp); return; }
      } else if (chosen.type === 'move_hero') {
        ai._prevHeroPos = { row: ai.hero.row, col: ai.hero.col, round: G.round };
          ai._heroHistory = Array.isArray(ai._heroHistory) ? ai._heroHistory : [];
          ai._heroHistory.push({ row: ai.hero.row, col: ai.hero.col, round: G.round });
          if (ai._heroHistory.length > 3) ai._heroHistory.shift();
        const _oldHR = ai.hero.row, _oldHC = ai.hero.col; spendEP(ai, 1); ai.hero.row = chosen.r; ai.hero.col = chosen.c; G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() }; if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
        SFX.play('click');
        const riding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
        addLog(riding ? `${ai.name} mounted ${riding.name} at (${chosen.r + 1},${chosen.c + 1})!` : `${ai.name} moved Hero to (${chosen.r + 1},${chosen.c + 1}) for 1 EP.`, 'text-purple-300');
        triggerRetaliatoryJudgement(ai, chosen.r, chosen.c, null);
        endActionTurn();
        return;
      } else if (chosen.type === 'absorb') {
        spendEP(ai, chosen.cost);
        initiateAbsorbOrDuel(ai, chosen.key, chosen.nr, chosen.nc);
        return;
      } else if (chosen.type === 'throw') {
        spendEP(ai, 1 + chosen.forceEP);
        ai.orbit.splice(ai.orbit.indexOf('red'), 1);
        resolveTelepathrow(ai, chosen.forceEP, chosen.dist, opp.hero.row, opp.hero.col, null, opp);
        return;
      } else if (chosen.type === 'research') {
        doEquipBlueprint(chosen.idx);
        return;
      } else if (chosen.type === 'summon') {
        const bay = ai.dock.find(b => b.id === chosen.bayId && b.status === 'equipped' && b.blueprint);
        if (bay) {
          const bp = bay.blueprint;
          spendEP(ai, chosen.cost);
          summonFromDockBay(ai, bay, chosen.r, chosen.c, chosen.bc);
          SFX.play('summon');
          addLog(`${ai.name} summoned ${bp.name} at (${chosen.r + 1},${chosen.c + 1})!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      } else if (chosen.type === 'stone') {
        spendEP(ai, chosen.cost);
        if (ai.stonePool > 0) ai.stonePool--; else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
        G.nodes[chosen.key] = { type: 'grey', owner: aiId };
        SFX.play('stone');
        addLog(`${ai.name} placed a Summoning Stone at (${chosen.nr},${chosen.nc}).`, 'text-purple-300');
        endActionTurn();
        return;
      } else if (executeBatchAbility(ai, opp, chosen)) {
        return;
      } else if (chosen.type === 'move_plat') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl) {
          const wasR = isHeroRiding(ai, pl), dr = chosen.r - pl.row, dc = chosen.c - pl.col;
          const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !platformAt(chosen.r, chosen.c);
          const moveCost = useSlip ? 0 : chosen.cost;
          spendPlatAction(ai, pl); if (moveCost > 0) spendEP(ai, moveCost); if (useSlip) pl.slipstreamUsed = true;
          pl.row = chosen.r; pl.col = chosen.c;
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
          SFX.play('click');
          addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
          endActionTurn();
          return;
        }
      } else if (chosen.type === 'draw') {
        doDrawBlueprint();
        return;
      } else if (chosen.type === 'pow_med') {
        spendEP(ai, 3);
        ai.regen = Math.min(6, ai.regen + 2);
        ai.passed = true;
        SFX.play('meditate');
        addLog(`${ai.name} used Power Meditate (3 EP, Closing Action): Regen ${ai.regen} & Turn Passed.`, 'text-purple-300');
        endActionTurn();
        return;
      } else if (chosen.type === 'blitz') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl) {
          const wasR = isHeroRiding(ai, pl);
          const dr = chosen.r - pl.row, dc = chosen.c - pl.col;
          spendPlatAction(ai, pl);
          spendEP(ai, chosen.cost);
          pl.row = chosen.r; pl.col = chosen.c;
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
          G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasR ? ai.id : null, ts: Date.now() };
          const tp = chosen.targetId ? G.platforms.find(x => x.id === chosen.targetId) : null;
          const th = !tp && opp.hero.row === chosen.tr && opp.hero.col === chosen.tc ? opp : null;
          resolveCombatAttack(ai, pl, chosen.tr, chosen.tc, tp, th);
          return;
        }
      } else if (chosen.type === 'mortar') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl) {
          G.actionMode = { type: 'mortar', platId: pl.id };
          onCellClick(chosen.r, chosen.c, true);
          return;
        }
      } else if (chosen.type === 'pds') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        const tp = G.platforms.find(x => x.id === chosen.targetId);
        if (pl && tp) {
          G.actionMode = { type: 'pds', platId: pl.id };
          onCellClick(tp.row, tp.col, true);
          return;
        }
      } else if (chosen.type === 'siphon') {
        const pl = G.platforms.find(x => x.id === chosen.platId);
        if (pl) {
          spendEP(ai, chosen.cost);
          delete G.nodes[chosen.key];
          ai.orbit.push('red');
          SFX.play('orbit_gain');
          addLog(`${ai.name} used Kinetic Siphon (${pl.name}): pulled Red Telepastone into Orbit!`, 'text-purple-300 font-bold');
          endActionTurn();
          return;
        }
      } else if (chosen.type === 'orb_med') {
        doOrbitalMeditation();
        return;
      }

      doPass();
    }

    // =========================================================================
    // UI RENDERING
    // =========================================================================

    // Phase-Aware Self-Play Trained Genome + Time-Budgeted Iterative-Deepening Alpha-Beta Search (Zero Deck Peeking)
    // League + Self-Play Final Form Genome (trained vs Easy/Medium/Hard/Extreme, then Self-Play League)
    const MASTER_V2_GENOME = {
      early: { hpDiff: 11.45, epDiff: 0.94, epBank: 0.75, regenDiff: 1.05, redOrb: 20.49, blueOrb: 4.43, greyOrb: 3.32, pilotLv: 30.04, homeAdv: 7.58, platHP: 4.68, platATK: 4.24, sqBonus: 21.64, rectBonus: 10.47, riding: 10.21, center: 3.29, research: 7.47, handCard: 5.0, stoneCluster: 3.1, threatRange: 6.27 },
      mid:   { hpDiff: 12.68, epDiff: 1.07, epBank: 0.90, regenDiff: 1.3, redOrb: 21.5, blueOrb: 9.6, greyOrb: 3.61, pilotLv: 18.2, homeAdv: 5.79, platHP: 4.48, platATK: 1.68, sqBonus: 13.9, rectBonus: 10.76, riding: 11.8, center: 2.36, research: 11.94, handCard: 4.2, stoneCluster: 2.83, threatRange: 4.64 },
      late:  { hpDiff: 15.22, epDiff: 1.45, epBank: 1.10, regenDiff: 1.5, redOrb: 35.37, blueOrb: 8.08, greyOrb: 4.05, pilotLv: 22.61, homeAdv: 9.5, platHP: 2.33, platATK: 6.1, sqBonus: 14.49, rectBonus: 11.36, riding: 5.19, center: 2.3, research: 16.41, handCard: 3.8, stoneCluster: 1.57, threatRange: 11.05 }
    };

    const GRANDMASTER_GENOME = {
      early: { hpDiff: 13.6, epDiff: 1.45, epBank: 0.90, regenDiff: 1.65, redOrb: 22.2, blueOrb: 5.2, greyOrb: 2.9, pilotLv: 27.5, homeAdv: 9.8, platHP: 5.3, platATK: 6.2, sqBonus: 18.0, rectBonus: 10.6, riding: 11.8, center: 4.1, research: 7.6, handCard: 5.3, stoneCluster: 2.3, threatRange: 8.4 },
      mid:   { hpDiff: 14.8, epDiff: 1.48, epBank: 1.05, regenDiff: 1.68, redOrb: 26.0, blueOrb: 7.9, greyOrb: 3.4, pilotLv: 20.2, homeAdv: 9.0, platHP: 5.0, platATK: 4.3, sqBonus: 15.4, rectBonus: 12.1, riding: 13.1, center: 3.4, research: 12.2, handCard: 4.5, stoneCluster: 2.2, threatRange: 7.5 },
      late:  { hpDiff: 18.2, epDiff: 1.70, epBank: 1.25, regenDiff: 1.50, redOrb: 38.5, blueOrb: 6.8, greyOrb: 3.7, pilotLv: 23.0, homeAdv: 11.5, platHP: 3.3, platATK: 7.7, sqBonus: 15.5, rectBonus: 12.5, riding: 7.2, center: 3.0, research: 16.5, handCard: 4.1, stoneCluster: 1.4, threatRange: 13.2 }
    };

    // Gauntlet-Trained Monster Genome for Sovereign Zero (Grandmaster Gatekeeper)
    // Evolved via headless Node.js gauntlet vs Master AI (score -38.48 -> -8.36, redDiff -0.75 -> +0.50)
    const SOVEREIGN_ZERO_GENOME = {
      early: {"hpDiff": 12.68, "epDiff": 0.77, "epBank": 0.75, "regenDiff": 0.78, "redOrb": 16.84, "blueOrb": 3.67, "greyOrb": 3.32, "pilotLv": 30.04, "homeAdv": 7.58, "platHP": 4.89, "platATK": 3.46, "sqBonus": 21.64, "rectBonus": 11.75, "riding": 6.46, "center": 3.29, "research": 8.82, "handCard": 6.11, "stoneCluster": 3.1, "threatRange": 7.58},
      mid:   {"hpDiff": 13.13, "epDiff": 1.07, "epBank": 1.11, "regenDiff": 1.29, "redOrb": 19.2, "blueOrb": 10.14, "greyOrb": 3.61, "pilotLv": 18.19, "homeAdv": 5.89, "platHP": 4.96, "platATK": 1.35, "sqBonus": 15.47, "rectBonus": 7.58, "riding": 14.58, "center": 2.36, "research": 11.94, "handCard": 6.28, "stoneCluster": 2.83, "threatRange": 4.17},
      late:  {"hpDiff": 17.07, "epDiff": 1.24, "epBank": 1.36, "regenDiff": 1.64, "redOrb": 32.81, "blueOrb": 9.96, "greyOrb": 4.05, "pilotLv": 28.09, "homeAdv": 11.18, "platHP": 2.64, "platATK": 6.1, "sqBonus": 14.49, "rectBonus": 13.76, "riding": 4.2, "center": 2.3, "research": 16.07, "handCard": 3.8, "stoneCluster": 1.57, "threatRange": 13.2}
    };

    // Alphatron V3 Apex Genome (57 phase-aware weights, evolved across 324 headless matches to 85% gauntlet win rate)
    const ALPHATRON_V3_GENOME = {
      early: { hpDiff: 15.78, epDiff: 0.74, epBank: 0.55, regenDiff: 1.65, redOrb: 19.56, blueOrb: 4.44, greyOrb: 2.4, pilotLv: 24, homeAdv: 11.98, platHP: 6.6, platATK: 5, sqBonus: 21.64, rectBonus: 10.94, riding: 12.5, center: 3.29, research: 7.28, handCard: 3.99, stoneCluster: 1.2, threatRange: 9.5 },
      mid:   { hpDiff: 14.81, epDiff: 0.95, epBank: 0.92, regenDiff: 1.42, redOrb: 20.8, blueOrb: 9.81, greyOrb: 3.98, pilotLv: 20.29, homeAdv: 9.6, platHP: 5.14, platATK: 4.89, sqBonus: 14.15, rectBonus: 9.81, riding: 14.37, center: 2.34, research: 10.91, handCard: 3.67, stoneCluster: 2.84, threatRange: 8.6 },
      late:  { hpDiff: 19, epDiff: 1.65, epBank: 1.43, regenDiff: 1.29, redOrb: 39.32, blueOrb: 5.26, greyOrb: 3.6, pilotLv: 20.87, homeAdv: 11.12, platHP: 4.09, platATK: 5.69, sqBonus: 13.74, rectBonus: 12.39, riding: 7.08, center: 4.08, research: 18.58, handCard: 4.25, stoneCluster: 1.94, threatRange: 13.56 }
    };


    function runUpperAIPreSearchEconomy(ai, opp, mode) {
      // Shared Blue-Orb economy hook across Master V2, Grandmaster, Masochist, and Final Boss tiers.
      // Returns true if Orbital Meditation ended the turn immediately.
      if (ai.regen < 6 && ai.energyPool === 0 && !ai.cashedBlueThisTurn && countOrbit(ai, 'blue') > 0 && ai.orbit.length < 8 && (ai.stonePool > 0 || ai.energyBank > 0)) {
        doCashBlueOrbit();
        if (ai.energyPool >= 1) {
          doOrbitalMeditation();
          return true;
        }
      }
      if (ai.cashedBlueThisTurn || countOrbit(ai, 'blue') <= 0) return false;
      if (mode === 'smart') {
        if (ai.energyPool < 18) {
          const ep1 = ai.energyPool + 1;
          const unlocksEquip = ai.hand.some(bp => bp.stars === ep1 && !!getEmptyBayForShape(ai, bp.shape));
          const unlocksSummon = getEquippedBays(ai).some(bay => {
            const bp = bay.blueprint;
            if (getPilotLevel(ai) < SHAPE_PILOT_REQ[bp.shape]) return false;
            for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
              if (canSummonAt(ai, bp, r, c) && getSummonCost(ai, bp, r, c) === ep1) return true;
            }
            return false;
          });
          const unlocksCenterRed = G.nodes['3,2'] && G.nodes['3,2'].type === 'red' && (1 + getEffectiveNodeDist(ai, 3, 2)) === ep1 && ai.orbit.length < 8;
          const isLateFinish = G.round >= 11 && (opp.hp <= 8 || countOrbit(ai, 'red') >= (RED_WIN_TARGET - 2)) && ai.energyPool < 5;
          const isEmergencyCash = ai.hp <= 6 && ai.energyPool < 3;
          const isOrbitFullCash = ai.orbit.length >= 8 && ai.energyPool < 7;
          if (unlocksEquip || unlocksSummon || unlocksCenterRed || isLateFinish || isEmergencyCash || isOrbitFullCash) {
            doCashBlueOrbit();
          }
        }
      } else {
        const isLateFinish = G.round >= 13 && (opp.hp <= 6 || countOrbit(ai, 'red') >= (RED_WIN_TARGET - 2)) && ai.energyPool < 4;
        const isEmergencyCash = ai.hp <= 5 && ai.energyPool < 2;
        const isOrbitFullCash = ai.orbit.length >= 8 && ai.energyPool < 6;
        if (isLateFinish || isEmergencyCash || isOrbitFullCash) {
          doCashBlueOrbit();
        }
      }
      return false;
    }

    function applyUpperSimAction(st, pid, act, stochastic = true) {
      const { simPlatCells, simPlatAt, simRiding, simDestroyPlat, simApplyHeroDmg, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives } = SimEngine;
      if (simApplyBatchAbility(st, pid, act, stochastic)) return;
      const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
      const rollDmg = (dice, bonus = 0) => {
        if (!stochastic) return dice * 0.5 + bonus * 0.5;
        let h = bonus;
        for (let i = 0; i < dice; i++) if (d(4) >= 3) h++;
        return h;
      };
      if (act.type === 'atk_plat') {
        const pl = st.platforms.find(x => x.id === act.platId), tp = st.platforms.find(x => x.id === act.targetId);
        if (pl && tp) {
          if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost;
          const isRanged = getEffectiveRange(pl, st) >= 2;
          pl.relayEchoUsed = true;
          const raw = simComputeRawAtk(st, pid, pl, tp, stochastic);
          const effDef = Math.max(1, (tp.def || 1) - (tp.sunderedDef || 0));
          const defBlk = op.energyPool >= SHAPE_COST[tp.shape] ? rollDmg(effDef, 0) * 0.5 : 0;
          const rawDmg = Math.max(0, raw - defBlk - getEffectiveArmor(tp, st));
          const dmg = tryRefractionCatch(op, tp, rawDmg, isRanged, st);
          tp.hp -= dmg;
          simApplyOnHitPassives(st, pid, pl, tp, dmg);
          if (tp.hp <= 0) {
            st.platforms = st.platforms.filter(x => x.id !== tp.id);
            const db = op.dock.find(b => b.id === tp.dockBayId) || op.dock.find(b => b.shape === tp.shape && b.status === 'deployed');
            if (db) { db.status = 'empty'; db.blueprint = null; }
            if (simRiding(op, tp)) op.hp = Math.max(0, op.hp - 1);
          }
        }
      } else if (act.type === 'obliteration') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl && !pl.obliteratedThisRound) {
          pl.obliteratedThisRound = true;
          if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost;
          op.hp = Math.max(0, op.hp - rollDmg(pl.atk, 0));
        }
      } else if (act.type === 'atk_hero') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl) {
          if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost;
          simApplyHeroDmg(st, op, rollDmg(pl.atk, pl.atkBonus || 0));
        }
      } else if (act.type === 'blitz') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl) {
          const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
          if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost; pl.row = act.r; pl.col = act.c;
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasR) { p.hero.row += dr; p.hero.col += dc; }
          const tp = act.targetId ? st.platforms.find(x => x.id === act.targetId) : null;
          if (tp) { tp.hp -= rollDmg(pl.atk, 0); if (tp.hp <= 0) simDestroyPlat(st, tp); }
          else simApplyHeroDmg(st, op, rollDmg(pl.atk, 0));
        }
      } else if (act.type === 'mortar') {
        p.energyPool -= act.cost;
        if (!stochastic || d(4) >= 3) {
          const mult = stochastic ? 1 : 0.5;
          st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.r, act.c))) <= 1).forEach(tp => {
            tp.hp -= Math.max(0, mult - getEffectiveArmor(tp, st) * mult);
            if (tp.hp <= 0) simDestroyPlat(st, tp);
          });
          if (boardDist(op.hero.row, op.hero.col, act.r, act.c) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) op.hp = Math.max(0, op.hp - mult);
        }
      } else if (act.type === 'pds') {
        p.energyPool -= act.cost;
        const _srcP = st.platforms.find(x => x.id === act.platId);
        if (_srcP) {
          const _cells = simPlatCells(_srcP);
          const _adjPs = st.platforms.filter(x => x.owner !== pid && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
          for (const _tp of _adjPs) {
            const _hit = !stochastic || d(4) >= 3;
            if (_hit) {
              const _mult = stochastic ? 1 : 0.5;
              _tp.hp -= Math.max(0, _mult - getEffectiveArmor(_tp, st) * _mult);
              if (_tp.hp <= 0) simDestroyPlat(st, _tp);
            }
          }
          const _opM = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
          if (!_opM && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1) {
            if (!stochastic || d(4) >= 3) simApplyHeroDmg(st, op, stochastic ? 1 : 0.5);
          }
        }
      } else if (act.type === 'siphon') {
        p.energyPool -= act.cost;
        if (st.nodes[act.key]) { delete st.nodes[act.key]; p.orbit.push('red'); }
      } else if (act.type === 'split_atk') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl) {
          if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost;
          for (const t of [act.t1, act.t2]) {
            const dmg1 = rollDmg(1, 0);
            const tp = t.targetId ? st.platforms.find(x => x.id === t.targetId) : null;
            if (tp) { const d1 = tryRefractionCatch(op, tp, Math.max(0, dmg1 - getEffectiveArmor(tp, st)), getEffectiveRange(pl, st) >= 2, st); tp.hp -= d1; if (tp.hp <= 0) simDestroyPlat(st, tp); }
            else simApplyHeroDmg(st, op, dmg1);
          }
        }
      } else if (act.type === 'pivot_rect') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl && pl.shape === 'rect') {
          if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          p.energyPool -= act.cost;
          const wasBack = p.hero.row === pl.backRow && p.hero.col === pl.backCol;
          pl.backRow = act.nr; pl.backCol = act.nc;
          if (wasBack) { p.hero.row = act.nr; p.hero.col = act.nc; }
          if (hasBpAbility(pl, 'gyro_sweep')) {
            st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.nr, act.nc))) === 1).forEach(tp => {
              const floor = hasTetherWallProtection(tp, st) ? 1 : 0;
              tp.hp = Math.max(floor, tp.hp - 1);
              if (tp.hp <= 0) simDestroyPlat(st, tp);
            });
          }
        }
      } else if (act.type === 'move_hero') {
        p.energyPool -= 1; p.hero.row = act.r; p.hero.col = act.c;
        const lev = st.platforms.find(x => x.owner !== pid && hasBpAbility(x, 'retaliatory_judgement') && !x.retaliatedThisRound && op.energyPool >= 4 && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.r, act.c))) <= x.range);
        if (lev) { lev.retaliatedThisRound = true; op.energyPool -= 4; simApplyHeroDmg(st, p, 4); }
      } else if (act.type === 'absorb') {
        p.energyPool -= act.cost; delete st.nodes[act.key]; p.orbit.push('red');
      } else if (act.type === 'throw') {
        p.energyPool -= (1 + act.forceEP); p.orbit.splice(p.orbit.indexOf('red'), 1);
        let f = 0;
        if (stochastic) { for (let i = 0; i < act.forceEP; i++) f += d(4); } else f = act.forceEP * 2.5;
        const payload = Math.max(0, f - act.dist);
        const catchEP = Math.min(2, op.energyPool);
        const ev = Math.max(0, payload - catchEP * 2.5);
        simApplyHeroDmg(st, op, ev);
      } else if (act.type === 'research') {
        const bp = p.hand.splice(act.idx, 1)[0];
        const bay = bp && p.dock.find(b => b.shape === bp.shape && b.status === 'empty');
        if (bp && bay) { p.energyPool -= bp.stars; bay.status = 'equipped'; bay.blueprint = bp; }
      } else if (act.type === 'summon') {
        const bay = p.dock.find(b => b.id === act.bayId && b.status === 'equipped' && b.blueprint);
        if (bay) {
          const bp = bay.blueprint;
          p.energyPool -= act.cost; p.regen = Math.max(1, p.regen - SHAPE_STONES[bp.shape]); bay.status = 'deployed';
          st.platforms.push({ id: st.nextPlatId++, owner: pid, dockBayId: bay.id, bpId: bp.id, abilityId: bp.abilityId || null, abilityIds: Array.isArray(bp.abilityIds) ? [...bp.abilityIds] : null, shape: bp.shape, stars: bp.stars, hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range, atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def, armor: bp.armor || 0, explosive: !!bp.explosive, phase: !!bp.phase, pierce: !!bp.pierce, row: act.r, col: act.c, backRow: act.bc[0], backCol: act.bc[1], actionsUsedThisRound: 0, usedThisRound: false });
        }
      } else if (act.type === 'stone') {
        p.energyPool -= act.cost;
        if (p.stonePool > 0) p.stonePool--; else p.orbit.splice(p.orbit.indexOf('grey'), 1);
        st.nodes[act.key] = { type: 'grey', owner: pid };
      } else if (act.type === 'move_plat') {
        const pl = st.platforms.find(x => x.id === act.platId);
        if (pl) {
          const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
          if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
          if (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && act.cost === 0) pl.slipstreamUsed = true;
          p.energyPool -= act.cost; pl.row = act.r; pl.col = act.c;
          if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
          if (wasR) { p.hero.row += dr; p.hero.col += dc; }
        }
      } else if (act.type === 'draw') {
        p.energyPool -= 1; p.virtualDraws = (p.virtualDraws || 0) + 1;
      } else if (act.type === 'pow_med') {
        const pmEP = act.ep || Math.min(5, p.energyPool, 6 - p.regen);
        p.energyPool -= pmEP; p.regen = Math.min(6, p.regen + pmEP); p.passed = true;
      } else if (act.type === 'orb_med') {
        p.energyPool -= 1; p.regen = Math.min(6, p.regen + 1);
        if (p.orbit.length < 8 && p.energyBank > 0) { p.energyBank--; p.orbit.push('blue'); }
        if (p.orbit.length < 8 && p.stonePool > 0) { p.stonePool--; p.orbit.push('grey'); }
        p.passed = true;
      } else if (act.type === 'pass') {
        p.passed = true;
      }
    }

    function runMasterV2AITurn(opts = null) {
      const _genome = (opts && opts.genome) || MASTER_V2_GENOME;
      const _statusText = (opts && opts.statusText) || `Master AI is thinking...`;
      const _errorLabel = (opts && opts.errorLabel) || 'Master AI error:';
      AIActionHelpers.scheduleUpperSearchTurn({
        statusText: _statusText,
        errorLabel: _errorLabel,
        economyMode: 'conservative',
        run: (aiId, oppId, ai, opp) => {

        // Note: deck arrays are NEVER copied or inspected — zero deck peeking!
        const { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility } = SimEngine;

        const evaluate = (st, pid) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          if (op.hp <= 0 || countOrbit(p, 'red') >= RED_WIN_TARGET) return 10000;
          if (p.hp <= 0 || countOrbit(op, 'red') >= RED_WIN_TARGET) return -10000;
          let lethalUrgency = 0;
          if (op.hp <= 4) lethalUrgency += (5 - op.hp) * 18;
          if (p.hp <= 4) lethalUrgency -= (5 - p.hp) * 18;
          const w = st.round <= 5 ? _genome.early : (st.round <= 11 ? _genome.mid : _genome.late);
          let sc = lethalUrgency + (p.hp - op.hp) * w.hpDiff + (p.energyPool - op.energyPool) * w.epDiff + ((p.energyBank || 0) - (op.energyBank || 0)) * (w.epBank || 0) + (p.regen - op.regen) * w.regenDiff;
          sc += (countOrbit(p, 'red') - countOrbit(op, 'red')) * w.redOrb + (countOrbit(p, 'blue') - countOrbit(op, 'blue')) * w.blueOrb + (countOrbit(p, 'grey') - countOrbit(op, 'grey')) * w.greyOrb;
          sc += (getPilotLevel(p) - getPilotLevel(op)) * w.pilotLv;
          if (simHomeAdv(st, p)) sc += w.homeAdv;
          if (simHomeAdv(st, op)) sc -= w.homeAdv;
          for (const pl of st.platforms) {
            const sign = pl.owner === pid ? 1 : -1;
            const ownerP = st.players[pl.owner];
            const enemyP = st.players[pl.owner === 1 ? 2 : 1];
            const maxActs = SHAPE_MAX_ACTIONS[pl.shape] || 1;
            const remActs = Math.max(0, maxActs - (pl.actionsUsedThisRound || 0));
            sc += sign * (pl.hp * w.platHP + (pl.atk + (pl.atkBonus || 0) * 0.5) * w.platATK + (pl.shape === 'rect' ? w.rectBonus : pl.shape === 'square' ? w.sqBonus : 0));
            if (pl.armor) sc += sign * 6.5;
            if (hasBpAbility(pl, 'phalanx') && ownerP.energyPool >= 3) sc += sign * 4.5;
            if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) sc += sign * 5.0;
            if (hasBpAbility(pl, 'aegis_battery') && st.platforms.some(x => x.id !== pl.id && x.owner === pl.owner && boardDist(x.row, x.col, pl.row, pl.col) <= 1)) sc += sign * 3.5;
            // Riding a sturdy Square/Rectangle grants shielding + unlimited actions
            if (simRiding(ownerP, pl)) {
              const shieldNeed = ownerP.hp <= 12 ? 1.55 : 1.0;
              const actBonus = pl.shape === 'rect' ? 7.5 : (pl.shape === 'square' ? 4.5 : 1.5);
              sc += sign * (w.riding * shieldNeed + actBonus);
            } else if (!ownerP.passed && ownerP.energyPool >= SHAPE_COST[pl.shape] && remActs > 0) {
              sc += sign * remActs * 1.4;
            }
            sc -= sign * Math.abs(pl.row - 2.5) * w.center;
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, enemyP.hero.row, enemyP.hero.col))) <= pl.range) sc += sign * w.threatRange;
          }
          // Human survival instinct: unmounted Hero in enemy mounted-burst range or Telepathrow danger
          const pMounted = st.platforms.some(x => x.owner === pid && simRiding(p, x));
          if (!pMounted) {
            const _bt = computeHeroBurstThreat(st, pid, op);
            if (_bt.rawThreat > 0) sc -= _bt.rawThreat * (p.hp <= 10 ? 9.5 : 4.2);
            if (_bt.isLethal) sc -= (p.passed || (p.energyPool || 0) < 2) ? 220 : 140;
            if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col) <= 4) sc -= (p.hp <= 10 ? 20 : 6);
          }
          // Human defense reserve: keep >= 2 EP when enemy can attack or Telepathrow
          const enemyCanStrike = st.platforms.some(x => x.owner !== pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(op, x)) && op.energyPool >= SHAPE_COST[x.shape]);
          if (enemyCanStrike && p.energyPool >= 2 && !p.passed) sc += 3.5;
          if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && p.energyPool < 2) sc -= 12;
          const myPlatCount = st.platforms.filter(x => x.owner === pid).length;
          const opPlatCount = st.platforms.filter(x => x.owner !== pid).length;
          if (myPlatCount === 0 && opPlatCount > 0) sc -= 26;
          // Anti-pass waste: humans don't pass a round with 4+ EP sitting idle
          if (p.passed && p.energyPool >= 6) sc -= (p.energyPool - 5) * 0.9;
          // Early-Mid Game Economy Priority: equal or beat enemy EP/round income & preserve Blue Orbs
          const myIncome = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + (simHomeAdv(st, p) ? 1 : 0);
          const opIncome = op.regen + countOrbit(op, 'blue') + countOrbit(op, 'red') * 2 + (simHomeAdv(st, op) ? 1 : 0);
          if (st.round <= 12) {
            sc += (myIncome - opIncome) * 13;
            if (myIncome >= opIncome) sc += 16;
            sc += countOrbit(p, 'blue') * 12;
          }

          // User Playstyle: Rectangle priority, EP banking, Power Meditate to 6 after Rect, chip damage tolerance
          const hasRectPlan = p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const hasRectBoard = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          const enemyThreat = st.platforms.filter(x => x.owner !== pid).reduce((s, x) => s + x.atk, 0);
          if (hasRectPlan && !hasRectBoard && p.hp > 5) {
            const pLv = getPilotLevel(p);
            sc += pLv >= 3 ? 65 : Math.min(6, p.orbit.length) * 11;
            sc += Math.min(10, p.energyPool) * 2.5;
            sc += p.dock.filter(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect').length * 28;
            // Avoid wasting EP on extra Circles while preparing a Rectangle
            const extraCircles = st.platforms.filter(x => x.owner === pid && x.shape === 'circle' && !(st.round <= 5 && (x.bpId === 'longshot' || x.id === 'longshot'))).length
              + p.dock.filter(b => b.shape === 'circle' && b.status === 'equipped' && !(st.round <= 5 && b.blueprint && b.blueprint.id === 'longshot')).length;
            if (extraCircles > 1) sc -= (extraCircles - 1) * 14;
          }
          if (hasRectBoard) {
            sc += 55;
            if (enemyThreat <= 4 && p.energyPool >= 3 && !p.passed) sc += 9;
          }
          if (p.regen <= 3 && p.passed) sc -= (6 - p.regen) * 5.0;
          if (p.hp >= 11) {
            const myBestShape = hasRectBoard ? 3 : (st.platforms.some(x => x.owner === pid && x.shape === 'square') ? 2 : (st.platforms.some(x => x.owner === pid) ? 1 : 0));
            const opBestShape = st.platforms.some(x => x.owner !== pid && x.shape === 'rect') ? 3 : (st.platforms.some(x => x.owner !== pid && x.shape === 'square') ? 2 : (st.platforms.some(x => x.owner !== pid) ? 1 : 0));
            if (myBestShape > opBestShape) sc += 16;
          }
          // User Rule: If no Blue Orb and 1 EP left with Regen < 6, prefer Orbital Meditation over passing
          if (p.passed && countOrbit(p, 'blue') === 0 && p.regen < 6 && p.orbit.length < 8 && (p.stonePool > 0 || p.energyBank > 0)) {
            sc -= 6;
          }
          // Orbit race awareness (closing out 6 Red Stones or stopping opponent)
          if (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2)) sc += countOrbit(p, 'red') * 14 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 60 : 0);
          if (countOrbit(op, 'red') >= (RED_WIN_TARGET - 2)) sc -= countOrbit(op, 'red') * 16 + (countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 75 : 0);
          if ((p.hand.length + (p.virtualDraws || 0)) < 3) sc -= (3 - (p.hand.length + (p.virtualDraws || 0))) * 3.0;
          sc -= Math.abs(p.hero.row - 2.5) * (w.center * 0.6);
          sc += p.dock.filter(b => b.status === 'equipped').length * w.research + (p.hand.length + (p.virtualDraws || 0)) * w.handCard;
          let myStones = 0;
          for (const v of Object.values(st.nodes)) if (v.type === 'grey' && v.owner === pid) myStones++;
          sc += myStones * w.stoneCluster;
          const lsInDock = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const lsOnBoard = st.platforms.find(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'));
          if (st.round <= 5 && !hasRectBoard) {
            if (lsInDock) sc += 14;
            if (lsOnBoard) {
              sc += 24;
              if (simRiding(p, lsOnBoard)) sc += 18;
            }
          }
          if (st.round <= 11 && lsOnBoard && simRiding(p, lsOnBoard)) {
            const meleeEnemies = st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1);
            const minMeleeDist = meleeEnemies.length > 0
              ? Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(lsOnBoard.row, lsOnBoard.col, er, ec))))
              : 99;
            const opMounted = st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const opHeroDist = boardDist(lsOnBoard.row, lsOnBoard.col, op.hero.row, op.hero.col);
            if (minMeleeDist === 1) {
              sc -= 14;
            } else if (minMeleeDist === 2 || (!opMounted && opHeroDist === 2)) {
              sc += 16;
            } else if (meleeEnemies.length === 0 && !opMounted && opHeroDist === 1 && op.hp > 2) {
              sc -= 9;
            }
          }
          const homeRow = pid === 1 ? 5 : 0;
          if (p.hero.row !== homeRow) {
            const homeCheapAnchors = st.platforms.filter(pl => pl.owner === pid && pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow);
            if (homeCheapAnchors.length > 0) {
              const otherHomeUnit = st.platforms.some(pl => pl.owner === pid && !homeCheapAnchors.includes(pl) && simPlatCells(pl).some(([pr]) => pr === homeRow));
              if (!otherHomeUnit) sc += 14;
              else if (st.round <= 12) sc += 10;
            }
          }
          if (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype) {
            sc += simEvalBatchAuras(st, pid);
          sc += ArchetypeAI.scoreStateBonus(st, pid, st.aiPersonalities[pid].archetype);
          }
          return sc;
        };

        const genSimActions = (st, pid, multiBranch = true) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          const acts = [];
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            for (const tp of st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= getEffectiveRange(pl, st))) {
              acts.push({ type: 'atk_plat', platId: pl.id, targetId: tp.id, cost });
            }
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= getEffectiveRange(pl, st)) {
              if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) {
                acts.push({ type: 'obliteration', platId: pl.id, cost });
              }
              acts.push({ type: 'atk_hero', platId: pl.id, cost });
            }
          }
          if (p.energyPool >= 1) {
            const curMount = st.platforms.find(x => x.owner === pid && simRiding(p, x));
            const isAcePilot = !!(st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype === 'ace_pilot');
            const keepMount = curMount && (
              (isAcePilot && curMount.hp >= 1) ||
              ((curMount.shape === 'rect' || curMount.shape === 'square') && curMount.hp >= 2)
            );
            for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const nr = p.hero.row + dr, nc = p.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = simPlatAt(st, nr, nc), eh = simHeroAt(st, nr, nc);
                if ((!occ || occ.owner === pid) && (!eh || eh.id === pid)) {
                  if (keepMount && (!occ || occ.id !== curMount.id) && (isAcePilot ? (!occ || (occ.stars || 1) <= (curMount.stars || 1)) : op.hp > 4)) continue;
                  if (isAcePilot && curMount && occ && occ.id === curMount.id) {
                    const oppHomeAce = pid === 1 ? 0 : 5;
                    const closerToRed = Object.entries(st.nodes).some(([k, v]) => {
                      if (!v || v.type !== 'red') return false;
                      const [rr, rc] = k.split(',').map(Number);
                      if (simHomeAdv(st, op) && (rr === oppHomeAce || rr === oppHomeAce + 1)) return false;
                      return spaceToNodeDist(nr, nc, rr, rc) < spaceToNodeDist(p.hero.row, p.hero.col, rr, rc);
                    });
                    const stagesShipHop = st.platforms.some(x => x.owner === pid && x.id !== curMount.id && (x.stars || 1) > (curMount.stars || 1) && simPlatCells(x).some(([pr, pc]) => boardDist(nr, nc, pr, pc) === 1) && !simPlatCells(x).some(([pr, pc]) => boardDist(p.hero.row, p.hero.col, pr, pc) === 1));
                    if (!closerToRed && !stagesShipHop) continue;
                  }
                  acts.push({ type: 'move_hero', r: nr, c: nc });
                }
              }
            }
          }
          // Shock Vanguard Blitz & 0-action special abilities (Mortar / Siphon / Swarm)
          for (const pl of st.platforms.filter(x => x.owner === pid)) {
            if (!pl.disabledThisRound && hasBpAbility(pl, 'shock_vanguard') && ((pl.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[pl.shape] || 1) || simRiding(p, pl)) && p.energyPool >= 2 + SHAPE_COST[pl.shape]) {
              const tgt = st.platforms.find(x => x.owner !== pid) || op.hero;
              const tr = tgt.row !== undefined ? tgt.row : op.hero.row, tc = tgt.col !== undefined ? tgt.col : op.hero.col;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  const md = boardDist(pl.row, pl.col, r, c);
                  if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl) && boardDist(r, c, tr, tc) <= 1) {
                    const tp = simPlatAt(st, tr, tc);
                    acts.push({ type: 'blitz', platId: pl.id, r, c, tr, tc, targetId: tp && tp.owner !== pid ? tp.id : null, cost: 2 + SHAPE_COST[pl.shape] });
                    break;
                  }
                }
                if (acts.some(a => a.type === 'blitz' && a.platId === pl.id)) break;
              }
            }
            if (hasBpAbility(pl, 'shrapnel_mortar') && p.energyPool >= 3) {
              const tgt = st.platforms.find(x => x.owner !== pid && boardDist(pl.row, pl.col, x.row, x.col) === 2);
              if (tgt) acts.push({ type: 'mortar', platId: pl.id, r: tgt.row, c: tgt.col, cost: 3 });
            }
            if (hasBpAbility(pl, 'point_defense') && p.energyPool >= 2) {
              const _cells = simPlatCells(pl);
              const _adjP = st.platforms.find(x => x.owner !== pid && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
              const _opM = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const _adjH = !_opM && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1;
              if (_adjP || _adjH) acts.push({ type: 'pds', platId: pl.id, targetId: _adjP ? _adjP.id : null, cost: 2 });
            }
            if (hasBpAbility(pl, 'kinetic_siphon') && p.energyPool >= 2 && p.orbit.length < 8) {
              for (const [k, v] of Object.entries(st.nodes)) {
                if (v.type !== 'red') continue;
                const [nr, nc] = k.split(',').map(Number);
                if (Math.min(...simPlatCells(pl).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 2) {
                  acts.push({ type: 'siphon', platId: pl.id, key: k, nr, nc, cost: 2 });
                  break;
                }
              }
            }
          }
          if (p.orbit.length < 8 && p.energyPool >= 2) {
            const oppHome = pid === 1 ? 0 : 5;
            for (const [k, v] of Object.entries(st.nodes)) {
              if (v.type !== 'red') continue;
              const [nr, nc] = k.split(',').map(Number);
              if (simHomeAdv(st, op) && (nr === oppHome || nr === oppHome + 1)) continue;
              const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
              if (p.energyPool >= cost) {
                const aiNodeDist = getEffectiveNodeDist(p, nr, nc, st);
                const oppNear = spaceToNodeDist(op.hero.row, op.hero.col, nr, nc) <= 2 || st.platforms.some(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc))) <= 1);
                const remAfter = p.energyPool - cost;
                const pushRiskHigh = aiNodeDist <= 2 && op.energyPool >= 4 && remAfter < 4;
                if (!pushRiskHigh && (!oppNear || remAfter >= op.energyPool)) {
                  acts.push({ type: 'absorb', key: k, nr, nc, cost });
                }
              }
            }
          }
          if (countOrbit(p, 'red') > 0 && p.energyPool >= 4) {
            const forceEP = Math.min(4, p.energyPool - 1);
            const dist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
            if (forceEP * 2.5 - dist >= 2 && (op.energyPool <= 2 || op.hp <= 6 || st.round >= 12)) {
              acts.push({ type: 'throw', forceEP, dist });
            }
          }
          const homeRowAct = pid === 1 ? 5 : 0;
          const hasRectBoardAct = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          const longshotRushWindow = st.round <= 5 && !hasRectBoardAct;
          const hasHomePlat = st.platforms.some(x => x.owner === pid && simPlatCells(x).some(([pr]) => pr === homeRowAct));
          p.hand.forEach((bp, idx) => {
            if (p.energyPool >= bp.stars && p.dock.some(b => b.shape === bp.shape && b.status === 'empty')) {
              acts.push({ type: 'research', idx, cost: bp.stars });
            }
          });
          p.dock.forEach((bay) => {
            if (bay.status !== 'equipped' || !bay.blueprint) return;
            const bp = bay.blueprint;
            const isLongshotRushBp = longshotRushWindow && bp.id === 'longshot';
            const spots = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const cost = getSummonCost(p, bp, r, c, st);
                const bc = simCanSummon(st, p, bp, r, c);
                if (p.energyPool >= cost && bc) {
                  const heroTileBonus = (r === p.hero.row && c === p.hero.col) ? (isLongshotRushBp ? -18 : -10) : 0;
                  const homeAnchorSpotBonus = (bp.shape === 'circle' && (bp.stars || 1) <= 2 && r === homeRowAct && !hasHomePlat) ? -3.5 : 0;
                  const sc = heroTileBonus + homeAnchorSpotBonus + boardDist(p.hero.row, p.hero.col, r, c) + Math.abs(r - 2.5) * 0.5;
                  spots.push({ r, c, cost, bc, sc });
                }
              }
            }
            spots.sort((a, b) => a.sc - b.sc);
            for (const sp of spots.slice(0, multiBranch ? 3 : 1)) acts.push({ type: 'summon', bayId: bay.id, ...sp });
          });
          if ((p.stonePool > 0 || countOrbit(p, 'grey') > 0) && p.energyPool >= 1) {
            const cands = [];
            const seen = new Set();
            for (const r of (pid === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
              for (let c = 0; c < 4; c++) {
                for (const [nr, nc] of spaceNodes(r, c)) {
                  const k = `${nr},${nc}`;
                  if (!st.nodes[k] && !(nr === 3 && nc === 2) && !seen.has(k)) {
                    seen.add(k);
                    const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
                    if (p.energyPool >= cost && cost <= 3) {
                      const adj = spaceNodes(r, c).filter(([ar, ac]) => st.nodes[`${ar},${ac}`]).length;
                      const neededStones = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect') ? 3 : (p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square') ? 2 : 1);
                      if (adj >= neededStones) continue; // Minimum stones necessary
                      cands.push({ key: k, nr, nc, cost, sc: cost - adj * 2.4 + Math.abs(r - 2.5) * 0.3 });
                    }
                  }
                }
              }
            }
            cands.sort((a, b) => a.sc - b.sc);
            for (const scnd of cands.slice(0, multiBranch ? 3 : 1)) acts.push({ type: 'stone', ...scnd });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed) ? 0 : SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const homeRow = pid === 1 ? 5 : 0;
            const isSoleHomeAnchor = pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow && p.hero.row !== homeRow
              && !st.platforms.some(x => x.owner === pid && x.id !== pl.id && simPlatCells(x).some(([pr]) => pr === homeRow));
            const anchorInKillRange = isSoleHomeAnchor && st.platforms.some(en =>
              en.owner !== pid && !en.disabledThisRound &&
              Math.min(...simPlatCells(en).map(([er, ec]) => boardDist(er, ec, pl.row, pl.col))) <= Math.max(1, getEffectiveRange(en, st)) &&
              (en.atk || 1) >= pl.hp
            );
            const protectHomeAnchor = isSoleHomeAnchor && !anchorInKillRange;
            const isMountedLongshot = st.round <= 11 && (pl.bpId === 'longshot' || pl.id === 'longshot') && simRiding(p, pl);
            const hasLegalRange2Shot = isMountedLongshot && (
              st.platforms.some(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => boardDist(pl.row, pl.col, er, ec) === 2)) ||
              boardDist(pl.row, pl.col, op.hero.row, op.hero.col) === 2
            );
            const meleeEnemies = isMountedLongshot ? st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1) : [];
            const opMountedNow = isMountedLongshot && st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const minMeleeAt = (tr, tc) => {
              if (meleeEnemies.length > 0) {
                return Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(tr, tc, er, ec))));
              }
              return !opMountedNow ? boardDist(tr, tc, op.hero.row, op.hero.col) : 99;
            };
            const _pickClosestLs = (arr) => {
              let _bestEn = null, _bestEd = 99;
              for (const _en of arr) {
                const _ed = Math.min(...simPlatCells(_en).map(([er, ec]) => boardDist(pl.row, pl.col, er, ec)));
                if (_ed < _bestEd) { _bestEd = _ed; _bestEn = _en; }
              }
              return _bestEn;
            };
            const tgt = isMountedLongshot
              ? ((meleeEnemies.length > 0 ? _pickClosestLs(meleeEnemies) : null) || _pickClosestLs(st.platforms.filter(x => x.owner !== pid)) || op.hero)
              : (st.platforms.find(x => x.owner !== pid) || op.hero);
            const tgtDistAt = (tr, tc) => (tgt && tgt.shape ? Math.min(...simPlatCells(tgt).map(([er, ec]) => boardDist(tr, tc, er, ec))) : boardDist(tr, tc, tgt.row, tgt.col));
            const moves = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl)) {
                  const mvMinMelee = isMountedLongshot ? minMeleeAt(r, c) : 99;
                  if (isMountedLongshot && hasLegalRange2Shot && mvMinMelee <= 1) continue;
                  moves.push({ r, c, dt: tgtDistAt(r, c), mvMinMelee });
                }
              }
            }
            if (isMountedLongshot) {
              moves.sort((a, b) => (Math.abs(a.dt - 2) + (a.mvMinMelee <= 1 ? 5 : 0)) - (Math.abs(b.dt - 2) + (b.mvMinMelee <= 1 ? 5 : 0)));
            } else if (protectHomeAnchor) {
              moves.sort((a, b) => (a.dt + (a.r !== homeRow ? 10 : 0)) - (b.dt + (b.r !== homeRow ? 10 : 0)));
            } else {
              moves.sort((a, b) => a.dt - b.dt);
            }
            for (const mv of moves.slice(0, multiBranch ? 2 : 1)) {
              const anchorLateralIdle = protectHomeAnchor && mv.r === homeRow && mv.dt > getEffectiveRange(pl, st);
              if (anchorLateralIdle) continue;
              if (protectHomeAnchor && mv.r !== homeRow && !multiBranch) continue;
              const anchorPri = protectHomeAnchor ? (mv.r !== homeRow ? 10 : 24) : null;
              acts.push({ type: 'move_plat', platId: pl.id, r: mv.r, c: mv.c, cost, ...(anchorPri !== null ? { pri: anchorPri } : {}) });
            }
          }
          simGenBatchAbilities(st, pid, acts, multiBranch);
          if ((p.hand.length + (p.virtualDraws || 0)) < getHandCap(p) && p.energyPool >= 1 && (p.deckCount - (p.virtualDraws || 0)) > 0) acts.push({ type: 'draw' });
          if (p.regen <= 4 && p.energyPool >= 2) {
            const pmEP = Math.min(5, p.energyPool, 6 - p.regen);
            if (pmEP >= 2) acts.push({ type: 'pow_med', ep: pmEP });
          }
          if (p.orbit.length < 8 && p.energyPool >= 1 && (p.stonePool > 0 || p.energyBank > 0)) acts.push({ type: 'orb_med' });
          if (p.energyPool === 0 || p.orbit.length >= 8 || (p.stonePool === 0 && p.energyBank === 0) || p.energyPool <= 5) {
            acts.push({ type: 'pass' });
          }
          return acts;
        };

        const applySimAction = (st, pid, act) => {
          if (simApplyBatchAbility(st, pid, act, false)) return;
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          if (act.type === 'atk_plat') {
            const pl = st.platforms.find(x => x.id === act.platId), tp = st.platforms.find(x => x.id === act.targetId);
            if (pl && tp) {
              if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
              p.energyPool -= act.cost;
              const react = hasBpAbility(tp, 'reactive_plating') && op.energyPool >= 2 ? 0.5 : 0;
              const phalanxOv = hasBpAbility(tp, 'phalanx') && op.energyPool >= 3 && pl.atk >= 4 ? 2.0 : (op.energyPool >= SHAPE_COST[tp.shape] ? tp.def * 0.25 : 0);
              const isRanged = getEffectiveRange(pl, st) >= 2;
              pl.relayEchoUsed = true;
              const armor = getEffectiveArmor(tp, st);
              const rawAtk = simComputeRawAtk(st, pid, pl, tp, false);
              const rawDmg = Math.max(0, rawAtk - phalanxOv - react - armor);
              const dmg = tryRefractionCatch(op, tp, rawDmg, isRanged, st);
              tp.hp -= dmg;
              simApplyOnHitPassives(st, pid, pl, tp, dmg);
              if (tp.hp <= 0) {
                st.platforms = st.platforms.filter(x => x.id !== tp.id);
                const db = op.dock.find(b => b.id === tp.dockBayId) || op.dock.find(b => b.shape === tp.shape && b.status === 'deployed'); if (db) { db.status = 'empty'; db.blueprint = null; }
                if (simRiding(op, tp)) op.hp = Math.max(0, op.hp - 1);
                if (hasBpAbility(tp, 'vanguard')) {
                  if (boardDist(tp.row, tp.col, op.hero.row, op.hero.col) <= 1) simApplyHeroDmg(st, op, 1);
                  if (boardDist(tp.row, tp.col, p.hero.row, p.hero.col) <= 1) simApplyHeroDmg(st, p, 1);
                }
              }
            }
          } else if (act.type === 'obliteration') {
            const pl = st.platforms.find(x => x.id === act.platId);
            if (pl && !pl.obliteratedThisRound) {
              pl.obliteratedThisRound = true;
              if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
              p.energyPool -= act.cost;
              op.hp = Math.max(0, op.hp - pl.atk * 0.5);
            }
          } else if (act.type === 'atk_hero') {
            const pl = st.platforms.find(x => x.id === act.platId);
            if (pl) { if (!simRiding(p, pl)) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); } p.energyPool -= act.cost; simApplyHeroDmg(st, op, pl.atk * 0.5 + (pl.atkBonus || 0) * 0.5); }
          } else if (act.type === 'move_hero') {
            p.energyPool -= 1; p.hero.row = act.r; p.hero.col = act.c;
            const lev = st.platforms.find(x => x.owner !== pid && hasBpAbility(x, 'retaliatory_judgement') && !x.retaliatedThisRound && op.energyPool >= 4 && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.r, act.c))) <= x.range);
            if (lev) { lev.retaliatedThisRound = true; op.energyPool -= 4; simApplyHeroDmg(st, p, 4); }
          } else if (act.type === 'absorb') {
            p.energyPool -= act.cost; delete st.nodes[act.key]; p.orbit.push('red');
          } else if (act.type === 'throw') {
            p.energyPool -= (1 + act.forceEP); p.orbit.splice(p.orbit.indexOf('red'), 1);
            const ev = Math.max(0, act.forceEP * 2.5 - act.dist - Math.min(2, op.energyPool) * 1.5);
            simApplyHeroDmg(st, op, ev);
          } else if (act.type === 'research') {
            const bp = p.hand.splice(act.idx, 1)[0];
            const bay = bp && p.dock.find(b => b.shape === bp.shape && b.status === 'empty');
            if (bp && bay) { p.energyPool -= bp.stars; bay.status = 'equipped'; bay.blueprint = bp; }
          } else if (act.type === 'summon') {
            const bay = p.dock.find(b => b.id === act.bayId && b.status === 'equipped' && b.blueprint);
            if (bay) {
              const bp = bay.blueprint;
              p.energyPool -= act.cost; p.regen = Math.max(1, p.regen - SHAPE_STONES[bp.shape]); bay.status = 'deployed';
              st.platforms.push({ id: st.nextPlatId++, owner: pid, dockBayId: bay.id, bpId: bp.id, abilityId: bp.abilityId || null, abilityIds: Array.isArray(bp.abilityIds) ? [...bp.abilityIds] : null, shape: bp.shape, stars: bp.stars, hp: bp.hp, maxHp: bp.hp, move: bp.move, range: bp.range, atk: bp.atk, atkBonus: bp.atkBonus || 0, def: bp.def, armor: bp.armor || 0, explosive: !!bp.explosive, phase: !!bp.phase, pierce: !!bp.pierce, row: act.r, col: act.c, backRow: act.bc[0], backCol: act.bc[1], actionsUsedThisRound: 0, usedThisRound: false });
            }
          } else if (act.type === 'stone') {
            p.energyPool -= act.cost;
            if (p.stonePool > 0) p.stonePool--; else p.orbit.splice(p.orbit.indexOf('grey'), 1);
            st.nodes[act.key] = { type: 'grey', owner: pid };
          } else if (act.type === 'move_plat') {
            const pl = st.platforms.find(x => x.id === act.platId);
            if (pl) {
              const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
              if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
              if (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && act.cost === 0) pl.slipstreamUsed = true;
              p.energyPool -= act.cost; pl.row = act.r; pl.col = act.c;
              if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
              if (wasR) { p.hero.row += dr; p.hero.col += dc; }
              const lev = st.platforms.find(x => x.owner !== pid && hasBpAbility(x, 'retaliatory_judgement') && !x.retaliatedThisRound && op.energyPool >= 4 && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, pl.row, pl.col))) <= x.range);
              if (lev) { lev.retaliatedThisRound = true; op.energyPool -= 4; pl.hp -= 4; if (pl.hp <= 0) simDestroyPlat(st, pl); }
            }
          } else if (act.type === 'draw') {
            p.energyPool -= 1; p.virtualDraws = (p.virtualDraws || 0) + 1;
          } else if (act.type === 'pow_med') {
            const pmEP = act.ep || Math.min(5, p.energyPool, 6 - p.regen);
            p.energyPool -= pmEP; p.regen = Math.min(6, p.regen + pmEP); p.passed = true;
          } else if (act.type === 'orb_med') {
            p.energyPool -= 1; p.regen = Math.min(6, p.regen + 1);
            if (p.orbit.length < 8 && p.energyBank > 0) { p.energyBank--; p.orbit.push('blue'); }
            if (p.orbit.length < 8 && p.stonePool > 0) { p.stonePool--; p.orbit.push('grey'); }
            p.passed = true;
          } else if (act.type === 'blitz') {
            const pl = st.platforms.find(x => x.id === act.platId);
            if (pl) {
              const wasR = simRiding(p, pl), dr = act.r - pl.row, dc = act.c - pl.col;
              if (!wasR) { pl.actionsUsedThisRound = (pl.actionsUsedThisRound || 0) + 1; pl.usedThisRound = pl.actionsUsedThisRound >= (SHAPE_MAX_ACTIONS[pl.shape] || 1); }
              p.energyPool -= act.cost; pl.row = act.r; pl.col = act.c;
              if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
              if (wasR) { p.hero.row += dr; p.hero.col += dc; }
              const tp = act.targetId ? st.platforms.find(x => x.id === act.targetId) : null;
              if (tp) { tp.hp -= pl.atk * 0.5; if (tp.hp <= 0) simDestroyPlat(st, tp); }
              else { const rp = st.platforms.find(x => x.owner === op.id && simRiding(op, x)); if (rp) { rp.hp -= pl.atk * 0.5; if (rp.hp <= 0) simDestroyPlat(st, rp); } else op.hp = Math.max(0, op.hp - pl.atk * 0.5); }
            }
          } else if (act.type === 'mortar') {
            p.energyPool -= act.cost;
            st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, act.r, act.c))) <= 1).forEach(tp => {
              tp.hp -= Math.max(0, 0.5 - getEffectiveArmor(tp, st) * 0.5);
              if (tp.hp <= 0) simDestroyPlat(st, tp);
            });
          } else if (act.type === 'pds') {
            p.energyPool -= act.cost;
            const _srcP = st.platforms.find(x => x.id === act.platId);
            if (_srcP) {
              const _cells = simPlatCells(_srcP);
              const _adjPs = st.platforms.filter(x => x.owner !== pid && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
              for (const _tp of _adjPs) { _tp.hp -= 0.5; if (_tp.hp <= 0) simDestroyPlat(st, _tp); }
              const _opM = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              if (!_opM && Math.min(..._cells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1) simApplyHeroDmg(st, op, 0.5);
            }
          } else if (act.type === 'siphon') {
            p.energyPool -= act.cost; delete st.nodes[act.key]; p.orbit.push('red');
          } else if (act.type === 'pass') {
            p.passed = true;
          }
        };

        // Time-budgeted Iterative-Deepening Alpha-Beta Search (max 450ms, async-chunked)
        const tStart = performance.now();
        const _mLvl = getPlayerAILevel(aiId);
        const TIME_BUDGET_MS = (opts && Number.isFinite(opts.timeBudgetMs)) ? opts.timeBudgetMs : (_mLvl === 'extreme' ? 85 : 105);
        const maxDepth = (opts && Number.isFinite(opts.maxDepth)) ? opts.maxDepth : 3;
        const turnToken = `${typeof MatchTimer !== 'undefined' ? MatchTimer.epoch : 0}|${G.round}|${G.activePlayer}`;
        let timedOut = false;

        const simAdvanceRoundV2 = (st) => {
          const sNext = cloneSim(st);
          for (const pid of [1, 2]) {
            const p = sNext.players[pid];
            p.passed = false;
            const homeBonus = simHomeAdv(sNext, p) ? 1 : 0;
            const epGain = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + homeBonus;
            const capRoom = Math.max(0, 18 - p.energyPool);
            const actualGain = Math.min(epGain, p.energyBank || 18, capRoom);
            p.energyPool += actualGain;
            if (p.stonePool < 4) p.stonePool++;
          }
          sNext.round++;
          sNext.platforms.forEach(pl => { pl.actionsUsedThisRound = 0; pl.usedThisRound = false; pl.obliteratedThisRound = false; pl.disabledThisRound = false; });
          return sNext;
        };

        const tt = new Map();
        const ttKey = (st, activePid, rl) => {
          const p1 = st.players[1], p2 = st.players[2];
          const pKey = (p) => `${p.hp},${p.energyPool},${p.energyBank||0},${p.regen},${p.stonePool||0},${p.orbit.map(o => o[0]).join('')},${p.hero.row}${p.hero.col},${p.passed?1:0},${p.virtualDraws||0},${p.hand.map(b => b.id||b.shape).join(',')},${p.dock.map(b => b.status === 'empty' ? '' : `${b.status[0]}:${b.blueprint?b.blueprint.id:''}`).join(',')}`;
          const nKey = Object.keys(st.nodes).sort().map(k => { const nd = st.nodes[k]; return `${k}:${nd&&nd.type?`${nd.type[0]}${nd.owner||0}`:''}`; }).join(';');
          return `${st.round}|${activePid}|${rl}|${pKey(p1)}|${pKey(p2)}|${st.platforms.map(x => `${x.owner}:${x.bpId||x.id||x.shape}:${x.hp}@${x.row},${x.col}${x.shape==='rect'?`:${x.backRow},${x.backCol}`:''}:${x.actionsUsedThisRound||0}${x.disabledThisRound?'d':''}`).join(';')}${'|'}${nKey}`;
        };

        const alphabeta = (st, depth, alpha, beta, activePid, roundLookahead = 0) => {
          if (performance.now() - tStart > TIME_BUDGET_MS) { timedOut = true; return evaluate(st, aiId); }
          const ev = evaluate(st, aiId);
          if (depth === 0 || Math.abs(ev) >= 9000) return ev;

          const key = ttKey(st, activePid, roundLookahead);
          const cached = tt.get(key);
          if (cached && cached.depth >= depth) {
            if (cached.flag === 0) return cached.val;
            if (cached.flag === 1 && cached.val >= beta) return cached.val;
            if (cached.flag === -1 && cached.val <= alpha) return cached.val;
          }

          const acts = genSimActions(st, activePid, depth >= 4);
          const oppId = activePid === 1 ? 2 : 1;
          const isMax = activePid === aiId;
          const origAlpha = alpha, origBeta = beta;
          let bestVal = isMax ? -Infinity : Infinity;
          for (const act of acts) {
            let sNext = cloneSim(st);
            applySimAction(sNext, activePid, act);
            let nextPid = sNext.players[oppId].passed ? activePid : oppId;
            let rl = roundLookahead;
            if (sNext.players[1].passed && sNext.players[2].passed && rl < 3) {
              sNext = simAdvanceRoundV2(sNext);
              rl++;
              nextPid = activePid;
            }
            const val = alphabeta(sNext, depth - 1, alpha, beta, nextPid, rl);
            if (isMax) {
              if (val > bestVal) bestVal = val;
              if (bestVal > alpha) alpha = bestVal;
            } else {
              if (val < bestVal) bestVal = val;
              if (bestVal < beta) beta = bestVal;
            }
            if (beta <= alpha || timedOut) break;
          }
          if (!timedOut && tt.size < 40000) {
            const flag = bestVal <= origAlpha ? -1 : (bestVal >= origBeta ? 1 : 0);
            tt.set(key, { depth, flag, val: bestVal });
          }
          return bestVal;
        };

        const rootSim = cloneSim(G);
        let rootActs = genSimActions(rootSim, aiId, true);
        let bestAct = rootActs[0] || { type: 'pass' };

        const finishMasterTurn = () => {
          try { EngineBridge.setThinkingStatus(''); } catch (_) {}
          if (!G || G.winner || UIState.menuPaused || ai.passed || !ai.isAI) return;
          if (`${typeof MatchTimer !== 'undefined' ? MatchTimer.epoch : 0}|${G.round}|${G.activePlayer}` !== turnToken) return;
          if (typeof BGM !== 'undefined' && BGM.playing) BGM.scheduleAhead(2.0);
          const chosen = bestAct || { type: 'pass' };
        if (chosen.type === 'atk_plat') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          const tp = G.platforms.find(x => x.id === chosen.targetId);
          if (pl && tp) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, tp.row, tp.col, tp, null); return; }
        } else if (chosen.type === 'obliteration') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl && !pl.obliteratedThisRound) {
            pl.obliteratedThisRound = true;
            spendPlatAction(ai, pl);
            spendEP(ai, chosen.cost);
            resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp, null, true);
            return;
          }
        } else if (chosen.type === 'atk_hero') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) { spendPlatAction(ai, pl); spendEP(ai, chosen.cost); resolveCombatAttack(ai, pl, opp.hero.row, opp.hero.col, null, opp); return; }
        } else if (chosen.type === 'blitz') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const wasR = isHeroRiding(ai, pl);
            const dr = chosen.r - pl.row, dc = chosen.c - pl.col;
            spendPlatAction(ai, pl);
            spendEP(ai, chosen.cost);
            pl.row = chosen.r; pl.col = chosen.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
            G.recentAnim = { kind: 'move_plat', platId: pl.id, heroPid: wasR ? ai.id : null, ts: Date.now() };
            const tp = chosen.targetId ? G.platforms.find(x => x.id === chosen.targetId) : null;
            const th = !tp && opp.hero.row === chosen.tr && opp.hero.col === chosen.tc ? opp : null;
            resolveCombatAttack(ai, pl, chosen.tr, chosen.tc, tp, th);
            return;
          }
        } else if (chosen.type === 'mortar') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) { G.actionMode = { type: 'mortar', platId: pl.id }; onCellClick(chosen.r, chosen.c, true); return; }
        } else if (chosen.type === 'pds') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          const tp = chosen.targetId ? G.platforms.find(x => x.id === chosen.targetId) : null;
          if (pl && (tp || (!chosen.targetId))) {
            G.actionMode = { type: 'pds', platId: pl.id };
            onCellClick(tp ? tp.row : opp.hero.row, tp ? tp.col : opp.hero.col, true);
            return;
          }
        } else if (chosen.type === 'siphon') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl && G.nodes[chosen.key]) {
            spendEP(ai, 2);
            delete G.nodes[chosen.key];
            const [nr, nc] = chosen.key.split(',').map(Number);
            captureRedStoneToOrbit(ai, `${ai.name} used Kinetic Siphon (${nr},${nc})!`, () => { endActionTurn(); });
            return;
          }
        } else if (chosen.type === 'split_atk') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const t1 = chosen.t1, t2 = chosen.t2;
            const tp1 = t1.targetId ? G.platforms.find(x => x.id === t1.targetId) : null;
            const tp2 = t2.targetId ? G.platforms.find(x => x.id === t2.targetId) : null;
            const th1 = !tp1 ? opp : null, th2 = !tp2 ? opp : null;
            spendPlatAction(ai, pl);
            spendEP(ai, chosen.cost);
            resolveCombatAttack(ai, pl, t2.r, t2.c, tp2, th2, { r: t1.r, c: t1.c, targetPlat: tp1, targetHero: th1 });
            return;
          }
        } else if (chosen.type === 'pivot_rect') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            const prevLogLen = G.log ? G.log.length : 0;
            doPivotRectangle(pl);
            if (!G.winner && G.activePlayer === aiId && !ai.passed && (G.log ? G.log.length : 0) === prevLogLen) doPass();
            return;
          }
        } else if (chosen.type === 'move_hero') {
          ai._prevHeroPos = { row: ai.hero.row, col: ai.hero.col, round: G.round };
          ai._heroHistory = Array.isArray(ai._heroHistory) ? ai._heroHistory : [];
          ai._heroHistory.push({ row: ai.hero.row, col: ai.hero.col, round: G.round });
          if (ai._heroHistory.length > 3) ai._heroHistory.shift();
          const _oldHR = ai.hero.row, _oldHC = ai.hero.col; spendEP(ai, 1); ai.hero.row = chosen.r; ai.hero.col = chosen.c; G.recentAnim = { kind: 'move_hero', heroPid: ai.id, ts: Date.now() }; if (typeof setLastActionHighlight === 'function') setLastActionHighlight('move', { r: _oldHR, c: _oldHC }, { r: ai.hero.row, c: ai.hero.col }, ai.id);
          SFX.play('click');
          const riding = G.platforms.find(x => x.owner === aiId && isHeroRiding(ai, x));
          addLog(riding ? `${ai.name} mounted ${riding.name} at (${chosen.r + 1},${chosen.c + 1})!` : `${ai.name} moved Hero to (${chosen.r + 1},${chosen.c + 1}) for 1 EP.`, 'text-purple-300');
          triggerRetaliatoryJudgement(ai, chosen.r, chosen.c, null);
          endActionTurn();
          return;
        } else if (chosen.type === 'absorb') {
          spendEP(ai, chosen.cost);
          render();
          initiateAbsorbOrDuel(ai, chosen.key, chosen.nr, chosen.nc);
          return;
        } else if (chosen.type === 'throw') {
          spendEP(ai, 1 + chosen.forceEP);
          ai.orbit.splice(ai.orbit.indexOf('red'), 1);
          resolveTelepathrow(ai, chosen.forceEP, chosen.dist, opp.hero.row, opp.hero.col, null, opp);
          return;
        } else if (chosen.type === 'research') {
          doEquipBlueprint(chosen.idx);
          return;
        } else if (chosen.type === 'summon') {
          const bay = ai.dock.find(b => b.id === chosen.bayId && b.status === 'equipped' && b.blueprint);
          if (bay) {
            const bp = bay.blueprint;
            spendEP(ai, chosen.cost);
            summonFromDockBay(ai, bay, chosen.r, chosen.c, chosen.bc);
            SFX.play('summon');
            addLog(`${ai.name} summoned ${bp.name} at (${chosen.r + 1},${chosen.c + 1})!`, 'text-purple-300 font-bold');
            endActionTurn();
            return;
          }
        } else if (chosen.type === 'stone') {
          spendEP(ai, chosen.cost);
          if (ai.stonePool > 0) ai.stonePool--; else ai.orbit.splice(ai.orbit.indexOf('grey'), 1);
          G.nodes[chosen.key] = { type: 'grey', owner: ai.id };
          SFX.play('stone');
          addLog(`${ai.name} placed a Summoning Stone at (${chosen.nr},${chosen.nc}).`, 'text-purple-300');
          endActionTurn();
          return;
        } else if (executeBatchAbility(ai, opp, chosen)) {
          return;
        } else if (chosen.type === 'move_plat') {
          const pl = G.platforms.find(x => x.id === chosen.platId);
          if (pl) {
            pl._prevPos = { row: pl.row, col: pl.col, round: G.round };
            pl._posHistory = Array.isArray(pl._posHistory) ? pl._posHistory : [];
            pl._posHistory.push({ row: pl.row, col: pl.col, round: G.round });
            if (pl._posHistory.length > 3) pl._posHistory.shift();
            const wasR = isHeroRiding(ai, pl), dr = chosen.r - pl.row, dc = chosen.c - pl.col;
            const useSlip = hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed && !platformAt(chosen.r, chosen.c);
            const moveCost = useSlip ? 0 : chosen.cost;
            spendPlatAction(ai, pl); if (moveCost > 0) spendEP(ai, moveCost); if (useSlip) pl.slipstreamUsed = true;
            pl.row = chosen.r; pl.col = chosen.c;
            if (pl.shape === 'rect') { pl.backRow += dr; pl.backCol += dc; }
            if (wasR) { ai.hero.row += dr; ai.hero.col += dc; }
            SFX.play('click');
            addLog(`${ai.name} advanced ${pl.name} to (${pl.row + 1},${pl.col + 1}).`, 'text-purple-300');
            triggerRetaliatoryJudgement(ai, pl.row, pl.col, pl);
            endActionTurn();
            return;
          }
        } else if (chosen.type === 'draw') {
          doDrawBlueprint();
          return;
        } else if (chosen.type === 'pow_med') {
          const pmEP = Math.max(2, Math.min(5, chosen.ep || 3, ai.energyPool, 6 - ai.regen));
          spendEP(ai, pmEP);
          ai.regen = Math.min(6, ai.regen + pmEP);
          ai.passed = true;
          SFX.play('meditate');
          addLog(`${ai.name} used Power Meditate (${pmEP} EP, Closing Action): Regen ${ai.regen} & Turn Passed.`, 'text-purple-300');
          endActionTurn();
          return;
        } else if (chosen.type === 'orb_med') {
          doOrbitalMeditation();
          return;
        }
        doPass();
        };

        // Async chunked iterative deepening (depth 2..7) so UI buttons stay responsive
        let curDepth = 2;
        let actIdx = 0;
        let iterBestAct = rootActs[0];
        let iterBestScore = -Infinity;
        let scoredRoot = [];

        const runMasterChunk = () => {
          try {
            if (!G || G.winner || UIState.menuPaused || ai.passed || !ai.isAI) return;
            if (`${typeof MatchTimer !== 'undefined' ? MatchTimer.epoch : 0}|${G.round}|${G.activePlayer}` !== turnToken) return;
            const chunkStart = performance.now();
            while (curDepth <= maxDepth && !timedOut && (performance.now() - tStart) < TIME_BUDGET_MS) {
              if (actIdx < rootActs.length) {
                const act = rootActs[actIdx++];
                let s1 = cloneSim(rootSim);
                applySimAction(s1, aiId, act);
                let nextPid = s1.players[oppId].passed ? aiId : oppId;
                let rl = 0;
                if (s1.players[1].passed && s1.players[2].passed) {
                  s1 = simAdvanceRoundV2(s1);
                  rl = 1;
                  nextPid = aiId;
                }
                let val = alphabeta(s1, curDepth - 1, iterBestScore, Infinity, nextPid, rl);
                if (act.type === 'move_hero') {
                  const _prevH = ai._prevHeroPos;
                  const _inHHist = Array.isArray(ai._heroHistory) && ai._heroHistory.some(h => h.row === act.r && h.col === act.c && h.round >= G.round - 1);
                  if (_prevH && _prevH.round >= G.round - 1 && act.r === _prevH.row && act.c === _prevH.col) val -= 24;
                  else if (_inHHist) val -= 12;
                }
                if (act.type === 'move_plat') {
                  const origPl = G.platforms.find(x => x.id === act.platId);
                  if (origPl) {
                    const _prevP = origPl._prevPos;
                    const _inPHist = Array.isArray(origPl._posHistory) && origPl._posHistory.some(h => h.row === act.r && h.col === act.c && h.round >= G.round - 1);
                    if (_prevP && _prevP.round >= G.round - 1 && act.r === _prevP.row && act.c === _prevP.col) val -= 32;
                    else if (_inPHist) val -= 16;
                  }
                }
                scoredRoot.push({ act, val });
                if (val > iterBestScore) { iterBestScore = val; iterBestAct = act; }
                // Yield back to browser event loop after ~28ms chunk so clicks remain snappy
                if (performance.now() - chunkStart >= 28 && !timedOut && (performance.now() - tStart) < TIME_BUDGET_MS) {
                  MatchTimer.after(0, runMasterChunk, { tag: 'ai' });
                  return;
                }
              } else {
                if (!timedOut) {
                  bestAct = iterBestAct;
                  scoredRoot.sort((a, b) => b.val - a.val);
                  rootActs = scoredRoot.map(x => x.act);
                }
                curDepth++;
                actIdx = 0;
                iterBestAct = rootActs[0];
                iterBestScore = -Infinity;
                scoredRoot = [];
                if (curDepth <= maxDepth && (performance.now() - tStart) < TIME_BUDGET_MS) {
                  MatchTimer.after(0, runMasterChunk, { tag: 'ai' });
                  return;
                }
              }
            }
            finishMasterTurn();
          } catch (err) {
            console.error(_errorLabel, err);
            doPass();
          }
        };
        MatchTimer.after(0, runMasterChunk, { tag: 'ai' });
        }
      });
    }

    function runAlphatronAITurn() {
      return runMasterV2AITurn({
        genome: ALPHATRON_V3_GENOME,
        statusText: `Alphatron is thinking...`,
        errorLabel: 'Alphatron AI error:',
        timeBudgetMs: 145,
        maxDepth: 5
      });
    }


    // =========================================================================
    // GRANDMASTER AI: Hybrid ISMCTS + Opening/Blueprint Discipline + Opp Model
    // =========================================================================
    function runGrandmasterAITurn() {
      AIActionHelpers.scheduleUpperSearchTurn({
        statusText: `Grandmaster AI is calculating (ISMCTS)...`,
        errorLabel: 'Grandmaster AI error:',
        economyMode: 'conservative',
        run: (aiId, oppId, ai, opp) => {

        // Build unseen card pool for ISMCTS Determinization (zero deck peeking!)
        const unseenPool = SimEngine.buildUnseenPool(ai, opp);
        const { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility } = SimEngine;

        const oppModel = (G.oppModel && G.oppModel[oppId]) || { duelTotal: 0, dangerPush: 0, dangerTotal: 0, telepaThrows: 0 };

        const evaluateGM = (st, pid) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          if (op.hp <= 0 || countOrbit(p, 'red') >= RED_WIN_TARGET) return 10000;
          if (p.hp <= 0 || countOrbit(op, 'red') >= RED_WIN_TARGET) return -10000;
          const _isSZ = st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].id === 'sovereign_zero';
          const _gmGen = (_isSZ && typeof SOVEREIGN_ZERO_GENOME !== 'undefined') ? SOVEREIGN_ZERO_GENOME : GRANDMASTER_GENOME;
          const w = st.round <= 5 ? _gmGen.early : (st.round <= 11 ? _gmGen.mid : _gmGen.late);
          let sc = 0;
          if (op.hp <= 6) sc += (7 - op.hp) * 28;
          if (p.hp <= 6) sc -= (7 - p.hp) * 32;
          const myRed = countOrbit(p, 'red');
          const opRed = countOrbit(op, 'red');
          if (myRed >= (RED_WIN_TARGET - 2)) sc += (myRed - (RED_WIN_TARGET - 3)) * 34 + (myRed >= (RED_WIN_TARGET - 1) ? 45 : 0);
          if (opRed >= (RED_WIN_TARGET - 2)) sc -= (opRed - (RED_WIN_TARGET - 3)) * 42 + (opRed >= (RED_WIN_TARGET - 1) ? 55 : 0);
          sc += (p.hp - op.hp) * w.hpDiff + (p.energyPool - op.energyPool) * w.epDiff + ((p.energyBank || 0) - (op.energyBank || 0)) * (w.epBank || 0) + (p.regen - op.regen) * w.regenDiff;
          sc += (countOrbit(p, 'red') - countOrbit(op, 'red')) * w.redOrb + (countOrbit(p, 'blue') - countOrbit(op, 'blue')) * w.blueOrb + (countOrbit(p, 'grey') - countOrbit(op, 'grey')) * w.greyOrb;
          sc += (getPilotLevel(p) - getPilotLevel(op)) * w.pilotLv;
          if (simHomeAdv(st, p)) sc += w.homeAdv;
          if (simHomeAdv(st, op)) sc -= w.homeAdv;

          const myIncome = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + (simHomeAdv(st, p) ? 1 : 0);
          const opIncome = op.regen + countOrbit(op, 'blue') + countOrbit(op, 'red') * 2 + (simHomeAdv(st, op) ? 1 : 0);
          if (st.round <= 14) {
            sc += (myIncome - opIncome) * 15;
            if (myIncome >= opIncome) sc += 18;
            if (myIncome > opIncome) sc += 10;
            sc += countOrbit(p, 'blue') * 14;
          }
          if (!op.passed && op.energyPool <= 1) sc += 10;

          for (const pl of st.platforms) {
            const sign = pl.owner === pid ? 1 : -1;
            const ownerP = st.players[pl.owner];
            const enemyP = st.players[pl.owner === 1 ? 2 : 1];
            const maxActs = SHAPE_MAX_ACTIONS[pl.shape] || 1;
            const remActs = Math.max(0, maxActs - (pl.actionsUsedThisRound || 0));
            sc += sign * (pl.hp * w.platHP + (pl.atk + (pl.atkBonus || 0) * 0.5) * w.platATK + (pl.shape === 'rect' ? w.rectBonus * 1.2 : pl.shape === 'square' ? w.sqBonus * 1.1 : 0));
            if (pl.armor) sc += sign * 7.5;
            if (hasBpAbility(pl, 'phalanx') && ownerP.energyPool >= 3) sc += sign * 4.5;
            if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) sc += sign * 6.0;
            if (simRiding(ownerP, pl)) {
              const shieldNeed = ownerP.hp <= 12 ? 1.6 : 1.0;
              const actBonus = pl.shape === 'rect' ? 8.5 : (pl.shape === 'square' ? 5.0 : 1.5);
              sc += sign * (w.riding * shieldNeed + actBonus);
            } else if (!ownerP.passed && ownerP.energyPool >= SHAPE_COST[pl.shape] && remActs > 0) {
              sc += sign * remActs * 1.5;
            }
            sc -= sign * Math.abs(pl.row - 2.5) * w.center;
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, enemyP.hero.row, enemyP.hero.col))) <= pl.range) sc += sign * w.threatRange;
          }

          const myPlatCount = st.platforms.filter(x => x.owner === pid).length;
          const opPlatCount = st.platforms.filter(x => x.owner !== pid).length;
          if (myPlatCount === 0 && opPlatCount > 0) sc -= 28;

          const pMounted = st.platforms.some(x => x.owner === pid && simRiding(p, x));
          if (!pMounted) {
            const _btGm = computeHeroBurstThreat(st, pid, op);
            if (_btGm.rawThreat > 0) sc -= _btGm.rawThreat * (p.hp <= 10 ? 10.5 : 4.5);
            if (_btGm.isLethal) sc -= (p.passed || (p.energyPool || 0) < 2) ? 240 : 155;
            if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col) <= 4) sc -= (p.hp <= 10 ? 22 : 7);
          }

          const hasRectPlan = p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const hasRectBoard = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          if (hasRectPlan && !hasRectBoard && p.hp >= 9 && p.hp > op.hp - 4) {
            sc += getPilotLevel(p) >= 3 ? 52 : Math.min(6, p.orbit.length) * 10;
            sc += Math.min(10, p.energyPool) * 2.2;
            sc += p.dock.filter(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect').length * 24;
          }
          if (hasRectBoard) {
            sc += 58;
            if (p.energyPool >= 3 && !p.passed) sc += 8;
          }
          if (p.regen <= 3 && p.passed) sc -= (6 - p.regen) * 5.5;
          if (p.passed && p.energyPool >= 4 && p.orbit.length < 8 && (p.stonePool > 0 || p.energyBank > 0)) sc -= 8;
          if (p.passed && p.energyPool >= 6) sc -= (p.energyPool - 5) * 0.9;
          if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && p.energyPool < 2) sc -= 12;
          if (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2)) sc += countOrbit(p, 'red') * 14;
          if (countOrbit(op, 'red') >= (RED_WIN_TARGET - 2)) sc -= countOrbit(op, 'red') * 16;
          const enemyCanStrikeGM = st.platforms.some(x => x.owner !== pid && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(op, x)) && op.energyPool >= SHAPE_COST[x.shape]);
          if (enemyCanStrikeGM && p.energyPool >= 2 && !p.passed) sc += 4.5;
          sc -= Math.abs(p.hero.row - 2.5) * (w.center * 0.6);
          sc += p.dock.filter(b => b.status === 'equipped').length * w.research;
          sc += (p.hand.length + (p.virtualDraws || 0)) * w.handCard;
          if ((p.hand.length + (p.virtualDraws || 0)) < 3) sc -= (3 - (p.hand.length + (p.virtualDraws || 0))) * 3.0;
          const lsInDock = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const lsOnBoard = st.platforms.find(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'));
          if (st.round <= 5 && !hasRectBoard) {
            if (lsInDock) sc += 14;
            if (lsOnBoard) {
              sc += 24;
              if (simRiding(p, lsOnBoard)) sc += 18;
            }
          }
          if (st.round <= 11 && lsOnBoard && simRiding(p, lsOnBoard)) {
            const meleeEnemies = st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1);
            const minMeleeDist = meleeEnemies.length > 0
              ? Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(lsOnBoard.row, lsOnBoard.col, er, ec))))
              : 99;
            const opMounted = st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const opHeroDist = boardDist(lsOnBoard.row, lsOnBoard.col, op.hero.row, op.hero.col);
            if (minMeleeDist === 1) {
              sc -= 14;
            } else if (minMeleeDist === 2 || (!opMounted && opHeroDist === 2)) {
              sc += 16;
            } else if (meleeEnemies.length === 0 && !opMounted && opHeroDist === 1 && op.hp > 2) {
              sc -= 9;
            }
          }
          const homeRow = pid === 1 ? 5 : 0;
          if (p.hero.row !== homeRow) {
            const homeCheapAnchors = st.platforms.filter(pl => pl.owner === pid && pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow);
            if (homeCheapAnchors.length > 0) {
              const otherHomeUnit = st.platforms.some(pl => pl.owner === pid && !homeCheapAnchors.includes(pl) && simPlatCells(pl).some(([pr]) => pr === homeRow));
              if (!otherHomeUnit) sc += 14;
              else if (st.round <= 12) sc += 10;
            }
          }
          if (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype && typeof ArchetypeAI !== 'undefined') {
            sc += simEvalBatchAuras(st, pid);
          sc += ArchetypeAI.scoreStateBonus(st, pid, st.aiPersonalities[pid].archetype);
          }
          return sc;
        };

        const genGMActions = (st, pid, isRoot = false) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          const acts = [];
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const expRaw = pl.atk * 0.5 + (pl.atkBonus || 0) * 0.5;
            for (const tp of st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(pl).flatMap(([pr, pc]) => simPlatCells(x).map(([tr, tc]) => boardDist(pr, pc, tr, tc)))) <= getEffectiveRange(pl, st))) {
              const expBlk = op.energyPool >= SHAPE_COST[tp.shape] ? tp.def * 0.25 : 0;
              const expNet = Math.max(0, expRaw - expBlk - getEffectiveArmor(tp, st));
              const _opPassAtkBonus = op.passed ? 18 : 0;
              const platPri = expNet < 0.7 ? (op.passed ? 42 : 25) : (110 + _opPassAtkBonus + expNet * 10 + (expNet >= tp.hp ? 45 : 0) + (simRiding(op, tp) ? 15 : 0));
              acts.push({ type: 'atk_plat', platId: pl.id, targetId: tp.id, cost, pri: platPri });
            }
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= getEffectiveRange(pl, st)) {
              const opMounted = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const isLethal = !opMounted && expRaw >= op.hp;
              if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) {
                acts.push({ type: 'obliteration', platId: pl.id, cost, pri: (pl.atk * 0.5 >= op.hp) ? 200 : 128 });
              }
              acts.push({ type: 'atk_hero', platId: pl.id, cost, pri: isLethal ? 200 : ((opMounted ? 95 : 120 + pl.atk * 3) + (op.passed ? 22 : 0)) });
            }
          }
          const homeRowAct = pid === 1 ? 5 : 0;
          const hasRectBoardAct = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          const longshotRushWindow = st.round <= 5 && !hasRectBoardAct;
          const hasLsEquippedOrBoard = st.platforms.some(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'))
            || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const hasHomePlat = st.platforms.some(x => x.owner === pid && simPlatCells(x).some(([pr]) => pr === homeRowAct));
          p.dock.forEach((bay) => {
            if (bay.status !== 'equipped' || !bay.blueprint) return;
            const bp = bay.blueprint;
            const isLongshotRushBp = longshotRushWindow && bp.id === 'longshot';
            const spots = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const cost = getSummonCost(p, bp, r, c, st);
                const bc = simCanSummon(st, p, bp, r, c);
                if (p.energyPool >= cost && bc) {
                  const heroTileBonus = (r === p.hero.row && c === p.hero.col) ? (isLongshotRushBp ? -18 : -10) : 0;
                  const homeAnchorSpotBonus = (bp.shape === 'circle' && (bp.stars || 1) <= 2 && r === homeRowAct && !hasHomePlat) ? -3.5 : 0;
                  const sc = heroTileBonus + homeAnchorSpotBonus + boardDist(p.hero.row, p.hero.col, r, c) + Math.abs(r - 2.5) * 0.5;
                  spots.push({ r, c, cost, bc, sc });
                }
              }
            }
            spots.sort((a, b) => a.sc - b.sc);
            for (const sp of spots.slice(0, isRoot ? 3 : 1)) {
              const lsSummonBoost = isLongshotRushBp ? (22 + (sp.r === p.hero.row && sp.c === p.hero.col ? 18 : 0)) : 0;
              acts.push({ type: 'summon', bayId: bay.id, ...sp, pri: 105 + bp.stars * 7 + (sp.r === p.hero.row && sp.c === p.hero.col ? 20 : 0) + lsSummonBoost });
            }
          });
          const opPlats = st.platforms.filter(x => x.owner !== pid).length;
          const myPlats = st.platforms.filter(x => x.owner === pid).length;
          p.hand.forEach((bp, idx) => {
            if (p.energyPool >= bp.stars && p.dock.some(b => b.shape === bp.shape && b.status === 'empty')) {
              const lsResBoost = (longshotRushWindow && bp.id === 'longshot' && !hasLsEquippedOrBoard) ? 24 : 0;
              acts.push({ type: 'research', idx, cost: bp.stars, pri: 92 + bp.stars * 6 + lsResBoost });
            }
          });
          if (p.orbit.length < 8 && p.energyPool >= 2) {
            const oppHome = pid === 1 ? 0 : 5;
            for (const [k, v] of Object.entries(st.nodes)) {
              if (v.type !== 'red') continue;
              const [nr, nc] = k.split(',').map(Number);
              if (simHomeAdv(st, op) && (nr === oppHome || nr === oppHome + 1)) continue;
              const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
              if (p.energyPool >= cost) {
                const oppDistToNode = spaceToNodeDist(op.hero.row, op.hero.col, nr, nc);
                const oppCanContest = op.energyPool >= (1 + oppDistToNode);
                const pushRisk = oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : 0.5;
                const gmMyRed = countOrbit(p, 'red');
                const gmOpRed = countOrbit(op, 'red');
                if (gmMyRed >= (RED_WIN_TARGET - 2) || gmOpRed >= (RED_WIN_TARGET - 1) || !oppCanContest || (p.energyPool - cost) >= op.energyPool - (pushRisk > 0.6 ? 0 : 1)) {
                  const absPri = gmMyRed >= (RED_WIN_TARGET - 1) ? 225 : (gmOpRed >= (RED_WIN_TARGET - 1) ? 210 : (gmMyRed >= (RED_WIN_TARGET - 2) ? 195 : (gmMyRed >= (RED_WIN_TARGET - 3) ? 145 : (gmMyRed >= 2 ? 118 : Math.max(88, 106 - cost * 4)))));
                  acts.push({ type: 'absorb', key: k, nr, nc, cost, pri: absPri });
                }
              }
            }
          }
          if (countOrbit(p, 'red') > 0 && p.energyPool >= 3) {
            const forceEP = Math.min(4, p.energyPool - 1);
            const dist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
            const expDmg = forceEP * 2.5 - dist;
            if (expDmg >= 1.5 && (expDmg >= op.hp || op.energyPool <= 3 || op.hp <= 7 || st.round >= 10)) {
              const throwPri = expDmg >= op.hp ? 215 : (op.hp <= 6 && expDmg >= 2 ? 155 : (op.energyPool <= 2 && expDmg >= 3 ? 138 : 95 + Math.round(expDmg * 6)));
              acts.push({ type: 'throw', forceEP, dist, pri: throwPri });
            }
          }
          if ((p.stonePool > 0 || countOrbit(p, 'grey') > 0) && p.energyPool >= 1) {
            const cands = [];
            const seen = new Set();
            for (const r of (pid === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
              for (let c = 0; c < 4; c++) {
                for (const [nr, nc] of spaceNodes(r, c)) {
                  const k = `${nr},${nc}`;
                  if (!st.nodes[k] && !(nr === 3 && nc === 2) && !seen.has(k)) {
                    seen.add(k);
                    const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
                    if (p.energyPool >= cost && cost <= 3) {
                      const adj = spaceNodes(r, c).filter(([ar, ac]) => st.nodes[`${ar},${ac}`]).length;
                      const neededStones = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect') ? 3 : (p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square') ? 2 : 1);
                      if (adj >= neededStones) continue;
                      cands.push({ key: k, nr, nc, cost, sc: cost - adj * 2.5 + Math.abs(r - 2.5) * 0.3 });
                    }
                  }
                }
              }
            }
            cands.sort((a, b) => a.sc - b.sc);
            for (const scnd of cands.slice(0, isRoot ? 3 : 1)) acts.push({ type: 'stone', ...scnd, pri: 65 });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed) ? 0 : SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const homeRow = pid === 1 ? 5 : 0;
            const isSoleHomeAnchor = pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow && p.hero.row !== homeRow
              && !st.platforms.some(x => x.owner === pid && x.id !== pl.id && simPlatCells(x).some(([pr]) => pr === homeRow));
            const anchorInKillRange = isSoleHomeAnchor && st.platforms.some(en =>
              en.owner !== pid && !en.disabledThisRound &&
              Math.min(...simPlatCells(en).map(([er, ec]) => boardDist(er, ec, pl.row, pl.col))) <= Math.max(1, getEffectiveRange(en, st)) &&
              (en.atk || 1) >= pl.hp
            );
            const protectHomeAnchor = isSoleHomeAnchor && !anchorInKillRange;
            const isMountedLongshot = st.round <= 11 && (pl.bpId === 'longshot' || pl.id === 'longshot') && simRiding(p, pl);
            const hasLegalRange2Shot = isMountedLongshot && (
              st.platforms.some(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => boardDist(pl.row, pl.col, er, ec) === 2)) ||
              boardDist(pl.row, pl.col, op.hero.row, op.hero.col) === 2
            );
            const meleeEnemies = isMountedLongshot ? st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1) : [];
            const opMountedNow = isMountedLongshot && st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const minMeleeAt = (tr, tc) => {
              if (meleeEnemies.length > 0) {
                return Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(tr, tc, er, ec))));
              }
              return !opMountedNow ? boardDist(tr, tc, op.hero.row, op.hero.col) : 99;
            };
            const curMinMeleeD = isMountedLongshot ? minMeleeAt(pl.row, pl.col) : 99;
            const _pickClosestLs = (arr) => {
              let _bestEn = null, _bestEd = 99;
              for (const _en of arr) {
                const _ed = Math.min(...simPlatCells(_en).map(([er, ec]) => boardDist(pl.row, pl.col, er, ec)));
                if (_ed < _bestEd) { _bestEd = _ed; _bestEn = _en; }
              }
              return _bestEn;
            };
            const tgt = isMountedLongshot
              ? ((meleeEnemies.length > 0 ? _pickClosestLs(meleeEnemies) : null) || _pickClosestLs(st.platforms.filter(x => x.owner !== pid)) || op.hero)
              : (st.platforms.find(x => x.owner !== pid) || op.hero);
            const tgtDistAt = (tr, tc) => (tgt && tgt.shape ? Math.min(...simPlatCells(tgt).map(([er, ec]) => boardDist(tr, tc, er, ec))) : boardDist(tr, tc, tgt.row, tgt.col));
            const moves = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl)) {
                  const mvMinMelee = isMountedLongshot ? minMeleeAt(r, c) : 99;
                  if (isMountedLongshot && hasLegalRange2Shot && mvMinMelee <= 1) continue;
                  moves.push({ r, c, dt: tgtDistAt(r, c), mvMinMelee });
                }
              }
            }
            if (isMountedLongshot) {
              moves.sort((a, b) => (Math.abs(a.dt - 2) + (a.mvMinMelee <= 1 ? 5 : 0)) - (Math.abs(b.dt - 2) + (b.mvMinMelee <= 1 ? 5 : 0)));
            } else if (protectHomeAnchor) {
              moves.sort((a, b) => (a.dt + (a.r !== homeRow ? 10 : 0)) - (b.dt + (b.r !== homeRow ? 10 : 0)));
            } else {
              moves.sort((a, b) => a.dt - b.dt);
            }
            const alreadyInRange = Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, tgt.row, tgt.col))) <= getEffectiveRange(pl, st);
            for (const mv of moves.slice(0, isRoot ? 2 : 1)) {
              let movePri = alreadyInRange ? 32 : 82;
              if (protectHomeAnchor) {
                if (mv.r === homeRow && mv.dt > getEffectiveRange(pl, st)) continue;
                movePri = mv.r !== homeRow ? 10 : 24;
              } else if (isMountedLongshot) {
                if (curMinMeleeD <= 1 && mv.mvMinMelee >= 2 && mv.dt === 2) movePri = 76;
                else if (hasLegalRange2Shot) movePri = 16;
                else if (mv.mvMinMelee <= 1) movePri = 14;
              }
              acts.push({ type: 'move_plat', platId: pl.id, r: mv.r, c: mv.c, cost, pri: movePri });
            }
          }
          if (p.energyPool >= 1) {
            const curMount = st.platforms.find(x => x.owner === pid && simRiding(p, x));
            const isAcePilot = !!(st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype === 'ace_pilot');
            const keepMount = curMount && (
              (isAcePilot && curMount.hp >= 1) ||
              ((curMount.shape === 'rect' || curMount.shape === 'square') && curMount.hp >= 2)
            );
            for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const nr = p.hero.row + dr, nc = p.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = simPlatAt(st, nr, nc), eh = simHeroAt(st, nr, nc);
                if ((!occ || occ.owner === pid) && (!eh || eh.id === pid)) {
                  if (keepMount && (!occ || occ.id !== curMount.id) && (isAcePilot ? (!occ || (occ.stars || 1) <= (curMount.stars || 1)) : op.hp > 4)) continue;
                  if (isAcePilot && curMount && occ && occ.id === curMount.id) {
                    const oppHomeAce = pid === 1 ? 0 : 5;
                    const closerToRed = Object.entries(st.nodes).some(([k, v]) => {
                      if (!v || v.type !== 'red') return false;
                      const [rr, rc] = k.split(',').map(Number);
                      if (simHomeAdv(st, op) && (rr === oppHomeAce || rr === oppHomeAce + 1)) return false;
                      return spaceToNodeDist(nr, nc, rr, rc) < spaceToNodeDist(p.hero.row, p.hero.col, rr, rc);
                    });
                    const stagesShipHop = st.platforms.some(x => x.owner === pid && x.id !== curMount.id && (x.stars || 1) > (curMount.stars || 1) && simPlatCells(x).some(([pr, pc]) => boardDist(nr, nc, pr, pc) === 1) && !simPlatCells(x).some(([pr, pc]) => boardDist(p.hero.row, p.hero.col, pr, pc) === 1));
                    if (!closerToRed && !stagesShipHop) continue;
                  }
                  acts.push({ type: 'move_hero', r: nr, c: nc, pri: (occ && occ.owner === pid) ? 96 : 28 });
                }
              }
            }
          }
          if ((p.hand.length + (p.virtualDraws || 0)) < getHandCap(p) && p.energyPool >= 1 && (p.deckCount - (p.virtualDraws || 0)) > 0) acts.push({ type: 'draw', pri: p.hand.length < 4 ? 95 : 78 });
          if (p.regen <= 4 && p.energyPool >= 2) {
            const pmEP = Math.min(5, p.energyPool, 6 - p.regen);
            if (pmEP >= 2) acts.push({ type: 'pow_med', ep: pmEP, pri: p.regen <= 3 ? 94 : 45 });
          }
          if (p.orbit.length < 8 && p.energyPool >= 1 && (p.stonePool > 0 || p.energyBank > 0)) {
            const _needsSq = (p.hand.some(b => b.shape === 'square') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square')) && p.orbit.length < 3;
            const _needsRect = (p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect')) && p.orbit.length < 6;
            const _lvUpSoon = (_needsSq && p.orbit.length >= 2) || (_needsRect && p.orbit.length >= 5);
            const _orbPri = _lvUpSoon ? 126 : ((_needsSq || _needsRect) && p.energyPool <= 2 ? 106 : (p.regen < 6 && p.energyPool === 1 ? 102 : 52));
            acts.push({ type: 'orb_med', pri: _orbPri });
          }
          // Special Abilities: Blitz, Shrapnel Mortar, Point-Defense Swarm, Kinetic Siphon, Split Focus, Pivot 90
          for (const pl of st.platforms.filter(x => x.owner === pid)) {
            const canAct = (x => (x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x))(pl);
            if (hasBpAbility(pl, 'shock_vanguard') && canAct && p.energyPool >= 2 + SHAPE_COST[pl.shape]) {
              const tgt = st.platforms.find(x => x.owner !== pid) || op.hero;
              const tr = tgt.row !== undefined ? tgt.row : op.hero.row, tc = tgt.col !== undefined ? tgt.col : op.hero.col;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  const md = boardDist(pl.row, pl.col, r, c);
                  if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl) && boardDist(r, c, tr, tc) <= 1) {
                    acts.push({ type: 'blitz', platId: pl.id, r, c, tr, tc, targetId: tgt.id || null, cost: 2 + SHAPE_COST[pl.shape], pri: 118 });
                    break;
                  }
                }
                if (acts.some(a => a.type === 'blitz' && a.platId === pl.id)) break;
              }
            }
            if (hasBpAbility(pl, 'shrapnel_mortar') && p.energyPool >= 3) {
              let bestM = null, bestMScore = 0;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  if (boardDist(pl.row, pl.col, r, c) !== 2) continue;
                  const splashPlats = st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, r, c))) <= 1);
                  const dmgPlats = splashPlats.reduce((sum, tp) => sum + Math.max(0, 1 - getEffectiveArmor(tp, st)) * (tp.hp <= 1 ? 2.2 : 1), 0);
                  const heroSplash = (boardDist(op.hero.row, op.hero.col, r, c) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) ? (op.hp <= 3 ? 3.5 : 1.5) : 0;
                  const mScore = dmgPlats + heroSplash;
                  if (mScore > bestMScore) { bestMScore = mScore; bestM = { r, c, mScore }; }
                }
              }
              if (bestM) acts.push({ type: 'mortar', platId: pl.id, r: bestM.r, c: bestM.c, cost: 3, pri: 96 + bestM.mScore * 10 });
            }
            if (hasBpAbility(pl, 'point_defense') && p.energyPool >= 2) {
              const _plCells = simPlatCells(pl);
              const _adjPlats = st.platforms.filter(x => x.owner !== pid && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
              const _opMountedOnPlat = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const _adjHero = !_opMountedOnPlat && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1;
              const _tCount = _adjPlats.length + (_adjHero ? 1 : 0);
              if (_tCount > 0) {
                const _killBonus = _adjPlats.filter(x => x.hp <= 1).length * 22;
                const _heroBonus = _adjHero ? (op.hp <= 2 ? 38 : 16) : 0;
                const _aoeBonus = (_tCount - 1) * 28;
                const _firstTgt = _adjPlats[0] || null;
                acts.push({ type: 'pds', platId: pl.id, targetId: _firstTgt ? _firstTgt.id : null, cost: 2, pri: 98 + _aoeBonus + _killBonus + _heroBonus });
              }
            }
            if (hasBpAbility(pl, 'kinetic_siphon') && p.energyPool >= 2 && p.orbit.length < 8) {
              for (const [k, v] of Object.entries(st.nodes)) {
                if (v.type !== 'red') continue;
                const [nr, nc] = k.split(',').map(Number);
                if (simPlatCells(pl).some(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc) <= 2)) {
                  acts.push({ type: 'siphon', platId: pl.id, key: k, cost: 2, pri: 112 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 75 : (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2) || countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 48 : 0)) });
                  break;
                }
              }
            }
            if (hasBpAbility(pl, 'twin_needle') && canAct && p.energyPool >= 1) {
              const adjTgts = [];
              for (const tp of st.platforms.filter(x => x.owner !== pid && boardDist(pl.row, pl.col, x.row, x.col) <= 1)) {
                adjTgts.push({ r: tp.row, c: tp.col, targetId: tp.id, isHero: false, low: tp.hp <= 1 });
              }
              if (boardDist(pl.row, pl.col, op.hero.row, op.hero.col) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) {
                adjTgts.push({ r: op.hero.row, c: op.hero.col, targetId: null, isHero: true, low: op.hp <= 1 });
              }
              if (adjTgts.length >= 2) {
                acts.push({ type: 'split_atk', platId: pl.id, t1: adjTgts[0], t2: adjTgts[1], cost: 1, pri: (adjTgts[0].low || adjTgts[1].low) ? 124 : 98 });
              }
            }
            const pivotCost = hasBpAbility(pl, 'gyro_sweep') ? 2 : 1;
            if (pl.shape === 'rect' && canAct && p.energyPool >= pivotCost) {
              const dr = pl.backRow - pl.row, dc = pl.backCol - pl.col;
              const nr = pl.row + dc, nc = pl.col - dr;
              const oppHome = pid === 1 ? 0 : 5;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && nr !== oppHome && !simPlatAt(st, nr, nc)) {
                const eh = simHeroAt(st, nr, nc);
                if (!eh || eh.id === pid) {
                  const gyroHits = hasBpAbility(pl, 'gyro_sweep') ? st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, nr, nc))) === 1).length : 0;
                  acts.push({ type: 'pivot_rect', platId: pl.id, nr, nc, cost: pivotCost, pri: 42 + gyroHits * 44 });
                }
              }
            }
          }
          if (p.energyPool === 0 || p.orbit.length >= 8 || (p.stonePool === 0 && p.energyBank === 0) || (p.energyPool <= 3 && st.round > 2)) {
            acts.push({ type: 'pass', pri: 5 });
          }
          if (acts.length === 0) acts.push({ type: 'pass', pri: 10 });
          simGenBatchAbilities(st, pid, acts, isRoot);
          const _archId = (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype) || null;
          if (_archId && typeof ArchetypeAI !== 'undefined' && ArchetypeAI.actionBias) {
            for (const _a of acts) _a.pri = (_a.pri || 0) + ArchetypeAI.actionBias(_a, st, pid, _archId);
          }
          acts.sort((a, b) => b.pri - a.pri);
          return acts;
        };

        const applyGMAction = applyUpperSimAction;

        const _gmPhase = (typeof RetroFSMEngine !== 'undefined' && G.aiFSM && G.aiFSM[aiId]) ? G.aiFSM[aiId].state : 'ATTACK';
        const _gmDesp = _gmPhase === 'DESPERATION';
        return SimEngine.runISMCTSAsync({
          tierKey: 'grandmaster', oppModel,
          aiId, oppId, unseenPool,
          maxIters: _gmDesp ? 3200 : 2800,
          timeBudgetMs: 620,
          maxDepth: 8,
          rolloutPlies: _gmDesp ? 9 : 8,
          rolloutBias: 0.96,
          progBiasWeight: 0.66,
          ucbC: 0.60,
          evalScale: 158,
          modelCenterRedSpawn: true,
          genActions: genGMActions,
          applyAction: applyGMAction,
          evaluate: evaluateGM
        }, (bestAct) => {
          if (ai.passed || !ai.isAI || G.winner) return;
          SimEngine.executeChosenAction(ai, opp, bestAct);
        }, (err) => {
          console.error('Grandmaster AI error:', err);
          doPass();
        });
        }
      });
    }


    // =========================================================================
    // FINAL BOSS AI ("Grandmaster Slayer" - Secret Boss Tier)
    // Exploits:
    //  1) Transposition-Cached ISMCTS (up to 2,800 rollouts, 20-ply horizon)
    //  2) Anti-Meta Tempo / Orbit / EP-Denial Leaf Evaluator (targets MASTER_V2_GENOME)
    //  3) Adaptive Ensemble Modes (Tempo Breaker vs Orbit Control vs Apex)
    //  4) Deceptive Mixed-Equilibrium Duels (in getAIDuelBid)
    // =========================================================================
    const MASOCHIST_GENOME = {
      early: { hpDiff: 12.8, epDiff: 1.35, epBank: 0.85, regenDiff: 1.55, redOrb: 22.5, blueOrb: 6.2, greyOrb: 3.5, pilotLv: 31.0, homeAdv: 9.5, platHP: 4.9, platATK: 5.1, sqBonus: 23.0, rectBonus: 11.5, riding: 11.0, center: 3.8, research: 8.2, handCard: 5.2, stoneCluster: 3.4, threatRange: 7.4 },
      mid:   { hpDiff: 14.2, epDiff: 1.40, epBank: 1.00, regenDiff: 1.65, redOrb: 25.5, blueOrb: 8.8, greyOrb: 3.8, pilotLv: 20.5, homeAdv: 8.5, platHP: 4.7, platATK: 3.4, sqBonus: 15.8, rectBonus: 12.2, riding: 12.6, center: 3.1, research: 12.8, handCard: 4.4, stoneCluster: 3.1, threatRange: 6.5 },
      late:  { hpDiff: 17.5, epDiff: 1.65, epBank: 1.20, regenDiff: 1.50, redOrb: 38.0, blueOrb: 7.5, greyOrb: 4.2, pilotLv: 24.0, homeAdv: 11.0, platHP: 3.0, platATK: 7.2, sqBonus: 15.5, rectBonus: 12.5, riding: 6.5, center: 2.8, research: 17.0, handCard: 4.0, stoneCluster: 1.8, threatRange: 12.5 }
    };

    function runMasochistAITurn() {
      AIActionHelpers.scheduleUpperSearchTurn({
        statusText: `Masochist AI is calculating (Deep ISMCTS)...`,
        errorLabel: 'Masochist AI error:',
        economyMode: 'smart',
        run: (aiId, oppId, ai, opp) => {

        // Build unseen card pool for ISMCTS Determinization (zero deck peeking!)
        const unseenPool = SimEngine.buildUnseenPool(ai, opp);
        const { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility } = SimEngine;

        const oppModel = (G.oppModel && G.oppModel[oppId]) || { duelTotal: 0, dangerPush: 0, dangerTotal: 0, telepaThrows: 0 };
        const bossEvalCache = new Map();

        const evaluateBoss = (st, pid) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          if (op.hp <= 0 || countOrbit(p, 'red') >= RED_WIN_TARGET) return 10000;
          if (p.hp <= 0 || countOrbit(op, 'red') >= RED_WIN_TARGET) return -10000;

          const _nodesCk = Object.keys(st.nodes).sort().map(k => { const nd = st.nodes[k]; return `${k}:${nd&&nd.type?`${nd.type[0]}${nd.owner||0}`:''}`; }).join(';');
          const _pHandCk = p.hand.map(b => b.id || b.shape).sort().join(',');
          const _opHandCk = op.hand.map(b => b.id || b.shape).sort().join(',');
          const ck = `${st.round}|${p.hp},${p.energyPool},${p.energyBank||0},${p.regen},${p.stonePool||0},${p.orbit.join('')},${p.hero.row}${p.hero.col},${p.passed?1:0},${p.hand.length+(p.virtualDraws||0)},${_pHandCk}|${op.hp},${op.energyPool},${op.energyBank||0},${op.regen},${op.stonePool||0},${op.orbit.join('')},${op.hero.row}${op.hero.col},${op.passed?1:0},${op.hand.length+(op.virtualDraws||0)},${_opHandCk}|${st.platforms.map(x => `${x.owner}:${x.bpId||x.id||x.shape}:${Number(x.hp).toFixed(1)}@${x.row},${x.col}${x.shape==='rect'?`:${x.backRow},${x.backCol}`:''}:${x.actionsUsedThisRound||0}${x.disabledThisRound?'d':''}`).join(';')}${'|'}${_nodesCk}|${p.dock.map(b => (b.status === 'equipped' && b.blueprint ? b.blueprint.id : '')).join(',')}${'|'}${op.dock.map(b => (b.status === 'equipped' && b.blueprint ? b.blueprint.id : '')).join(',')}`;
          const hit = bossEvalCache.get(ck);
          if (hit !== undefined) return hit;

          const w = st.round <= 5 ? MASOCHIST_GENOME.early : (st.round <= 11 ? MASOCHIST_GENOME.mid : MASOCHIST_GENOME.late);
          const opHasRectPlan = op.hand.some(b => b.shape === 'rect') || op.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const opOrbitRace = countOrbit(op, 'red') >= (RED_WIN_TARGET - 3);
          const aggroMult = (opHasRectPlan && !st.platforms.some(x => x.owner !== pid && x.shape === 'rect')) ? 1.28 : 1.0;
          const orbitMult = opOrbitRace ? 1.25 : 1.0;

          let sc = 0;
          if (op.hp <= 5) sc += (6 - op.hp) * 22;
          if (p.hp <= 5) sc -= (6 - p.hp) * 22;
          sc += (p.hp - op.hp) * w.hpDiff * aggroMult + (p.energyPool - op.energyPool) * w.epDiff + ((p.energyBank || 0) - (op.energyBank || 0)) * (w.epBank || 0) + (p.regen - op.regen) * w.regenDiff;
          sc += (countOrbit(p, 'red') - countOrbit(op, 'red')) * w.redOrb * orbitMult + (countOrbit(p, 'blue') - countOrbit(op, 'blue')) * w.blueOrb + (countOrbit(p, 'grey') - countOrbit(op, 'grey')) * w.greyOrb;
          sc += (getPilotLevel(p) - getPilotLevel(op)) * w.pilotLv;

          // Home Base Advantage + Denial
          if (simHomeAdv(st, p)) sc += w.homeAdv;
          if (simHomeAdv(st, op)) sc -= w.homeAdv * 1.25;

          // EP Starvation Penalty on Opponent (punish Grandmaster's key thresholds: < 2 EP cannot contest Duels/Defend)
          if (!op.passed && op.energyPool <= 1) sc += 14;
          else if (!op.passed && op.energyPool === 2) sc += 6;

          const myIncome = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + (simHomeAdv(st, p) ? 1 : 0);
          const opIncome = op.regen + countOrbit(op, 'blue') + countOrbit(op, 'red') * 2 + (simHomeAdv(st, op) ? 1 : 0);
          if (st.round <= 12) {
            sc += (myIncome - opIncome) * 15;
            if (myIncome >= opIncome) sc += 18;
            sc += countOrbit(p, 'blue') * 12;
          }

          for (const pl of st.platforms) {
            const sign = pl.owner === pid ? 1 : -1;
            const ownerP = st.players[pl.owner];
            const enemyP = st.players[pl.owner === 1 ? 2 : 1];
            const maxActs = SHAPE_MAX_ACTIONS[pl.shape] || 1;
            const remActs = Math.max(0, maxActs - (pl.actionsUsedThisRound || 0));
            sc += sign * (pl.hp * w.platHP + (pl.atk + (pl.atkBonus || 0) * 0.5) * w.platATK * (sign > 0 ? aggroMult : 1) + (pl.shape === 'rect' ? w.rectBonus * 1.25 : pl.shape === 'square' ? w.sqBonus * 1.15 : 0));
            if (pl.armor) sc += sign * 8.0;
            if (hasBpAbility(pl, 'phalanx') && ownerP.energyPool >= 3) sc += sign * 4.8;
            if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) sc += sign * 6.5;
            if (hasBpAbility(pl, 'apex')) sc += sign * 4.0;
            if (simRiding(ownerP, pl)) {
              const shieldNeed = ownerP.hp <= 12 ? 1.65 : 1.0;
              const actBonus = pl.shape === 'rect' ? 9.0 : (pl.shape === 'square' ? 5.5 : 1.5);
              sc += sign * (w.riding * shieldNeed + actBonus);
            } else if (!ownerP.passed && ownerP.energyPool >= SHAPE_COST[pl.shape] && remActs > 0) {
              sc += sign * remActs * 1.6;
            }
            sc -= sign * Math.abs(pl.row - 2.5) * w.center;
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, enemyP.hero.row, enemyP.hero.col))) <= pl.range) {
              sc += sign * w.threatRange * (sign > 0 ? aggroMult : 1);
            }
          }

          const myPlatCount = st.platforms.filter(x => x.owner === pid).length;
          const opPlatCount = st.platforms.filter(x => x.owner !== pid).length;
          if (myPlatCount === 0 && opPlatCount > 0) sc -= 30;

          const pMounted = st.platforms.some(x => x.owner === pid && simRiding(p, x));
          const _btMaso = computeHeroBurstThreat(st, pid, op);
          if (!pMounted) {
            if (_btMaso.rawThreat > 0) sc -= _btMaso.rawThreat * (p.hp <= 10 ? 10.5 : 4.5);
            if (_btMaso.isLethal) sc -= (p.passed || (p.energyPool || 0) < 2) ? 230 : 150;
            if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col) <= 4) sc -= (p.hp <= 10 ? 24 : 8);
          }
          if (_btMaso.enemyCanStrike && p.energyPool >= 2 && !p.passed) sc += 4.0;

          // Reward Grey Stone cluster readiness (long-horizon setup for Square/Rect drops)
          let clusterBonus = 0;
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 4; c++) {
              let ownStones = 0;
              for (const [nr, nc] of spaceNodes(r, c)) {
                const nd = st.nodes[`${nr},${nc}`];
                if (nd && nd.type === 'grey' && nd.owner === pid) ownStones++;
              }
              if (ownStones >= 2) clusterBonus += ownStones * 2.2;
            }
          }
          sc += clusterBonus;

          const hasRectPlan = p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const hasRectBoard = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          if (hasRectPlan && !hasRectBoard && p.hp > 5) {
            sc += getPilotLevel(p) >= 3 ? 70 : Math.min(6, p.orbit.length) * 12;
            sc += Math.min(10, p.energyPool) * 2.5;
            sc += p.dock.filter(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect').length * 30;
          }
          if (hasRectBoard) {
            sc += 62;
            if (p.energyPool >= 3 && !p.passed) sc += 8;
          }
          if (p.regen <= 3 && p.passed) sc -= (6 - p.regen) * 5.8;
          if (p.passed && p.energyPool >= 4 && p.orbit.length < 8 && (p.stonePool > 0 || p.energyBank > 0)) sc -= 8;
          if (p.passed && p.energyPool >= 6) sc -= (p.energyPool - 5) * 1.0;
          if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && p.energyPool < 2) sc -= 14;
          if (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2)) sc += countOrbit(p, 'red') * 16 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 65 : 0);
          if (countOrbit(op, 'red') >= (RED_WIN_TARGET - 2)) sc -= countOrbit(op, 'red') * 18 + (countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 80 : 0);
          sc += (p.hand.length + (p.virtualDraws || 0)) * w.handCard;
          if ((p.hand.length + (p.virtualDraws || 0)) < 3) sc -= (3 - (p.hand.length + (p.virtualDraws || 0))) * 3.0;
          const lsInDock = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const lsOnBoard = st.platforms.find(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'));
          if (st.round <= 5 && !hasRectBoard) {
            if (lsInDock) sc += 14;
            if (lsOnBoard) {
              sc += 24;
              if (simRiding(p, lsOnBoard)) sc += 18;
            }
          }
          if (st.round <= 11 && lsOnBoard && simRiding(p, lsOnBoard)) {
            const meleeEnemies = st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1);
            const minMeleeDist = meleeEnemies.length > 0
              ? Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(lsOnBoard.row, lsOnBoard.col, er, ec))))
              : 99;
            const opMounted = st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const opHeroDist = boardDist(lsOnBoard.row, lsOnBoard.col, op.hero.row, op.hero.col);
            if (minMeleeDist === 1) {
              sc -= 14;
            } else if (minMeleeDist === 2 || (!opMounted && opHeroDist === 2)) {
              sc += 16;
            } else if (meleeEnemies.length === 0 && !opMounted && opHeroDist === 1 && op.hp > 2) {
              sc -= 9;
            }
          }
          const homeRow = pid === 1 ? 5 : 0;
          if (p.hero.row !== homeRow) {
            const homeCheapAnchors = st.platforms.filter(pl => pl.owner === pid && pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow);
            if (homeCheapAnchors.length > 0) {
              const otherHomeUnit = st.platforms.some(pl => pl.owner === pid && !homeCheapAnchors.includes(pl) && simPlatCells(pl).some(([pr]) => pr === homeRow));
              if (!otherHomeUnit) sc += 14;
              else if (st.round <= 12) sc += 10;
            }
          }

          if (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype && typeof ArchetypeAI !== 'undefined') {
            sc += simEvalBatchAuras(st, pid);
          sc += ArchetypeAI.scoreStateBonus(st, pid, st.aiPersonalities[pid].archetype);
          }
          if (bossEvalCache.size < 30000) bossEvalCache.set(ck, sc);
          return sc;
        };

        const genBossActions = (st, pid, isRoot = false) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          const acts = [];
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const expRaw = pl.atk * 0.5 + (pl.atkBonus || 0) * 0.5;
            for (const tp of st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(pl).flatMap(([pr, pc]) => simPlatCells(x).map(([tr, tc]) => boardDist(pr, pc, tr, tc)))) <= getEffectiveRange(pl, st))) {
              const expBlk = op.energyPool >= SHAPE_COST[tp.shape] ? tp.def * 0.25 : 0;
              const expNet = Math.max(0, expRaw - expBlk - getEffectiveArmor(tp, st));
              const _opPassAtkBonus = op.passed ? 18 : 0;
              const platPri = expNet < 0.7 ? (op.passed ? 42 : 25) : (114 + _opPassAtkBonus + expNet * 11 + (expNet >= tp.hp ? 48 : 0) + (simRiding(op, tp) ? 18 : 0));
              acts.push({ type: 'atk_plat', platId: pl.id, targetId: tp.id, cost, pri: platPri });
            }
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= getEffectiveRange(pl, st)) {
              const opMounted = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const isLethal = !opMounted && expRaw >= op.hp;
              if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) {
                acts.push({ type: 'obliteration', platId: pl.id, cost, pri: (pl.atk * 0.5 >= op.hp) ? 210 : 134 });
              }
              acts.push({ type: 'atk_hero', platId: pl.id, cost, pri: isLethal ? 210 : ((opMounted ? 98 : 124 + pl.atk * 3.2) + (op.passed ? 22 : 0)) });
            }
          }
          const homeRowAct = pid === 1 ? 5 : 0;
          const hasRectBoardAct = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          const longshotRushWindow = st.round <= 5 && !hasRectBoardAct;
          const hasLsEquippedOrBoard = st.platforms.some(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'))
            || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const hasHomePlat = st.platforms.some(x => x.owner === pid && simPlatCells(x).some(([pr]) => pr === homeRowAct));
          p.dock.forEach((bay) => {
            if (bay.status !== 'equipped' || !bay.blueprint) return;
            const bp = bay.blueprint;
            const isLongshotRushBp = longshotRushWindow && bp.id === 'longshot';
            const spots = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const cost = getSummonCost(p, bp, r, c, st);
                const bc = simCanSummon(st, p, bp, r, c);
                if (p.energyPool >= cost && bc) {
                  const heroTileBonus = (r === p.hero.row && c === p.hero.col) ? (isLongshotRushBp ? -18 : -11) : 0;
                  const homeAnchorSpotBonus = (bp.shape === 'circle' && (bp.stars || 1) <= 2 && r === homeRowAct && !hasHomePlat) ? -3.5 : 0;
                  const sc = heroTileBonus + homeAnchorSpotBonus + boardDist(p.hero.row, p.hero.col, r, c) + Math.abs(r - 2.5) * 0.5;
                  spots.push({ r, c, cost, bc, sc });
                }
              }
            }
            spots.sort((a, b) => a.sc - b.sc);
            for (const sp of spots.slice(0, isRoot ? 3 : 1)) {
              const lsSummonBoost = isLongshotRushBp ? (22 + (sp.r === p.hero.row && sp.c === p.hero.col ? 18 : 0)) : 0;
              acts.push({ type: 'summon', bayId: bay.id, ...sp, pri: 108 + bp.stars * 7.5 + (sp.r === p.hero.row && sp.c === p.hero.col ? 22 : 0) + lsSummonBoost });
            }
          });
          const opPlats = st.platforms.filter(x => x.owner !== pid).length;
          const myPlats = st.platforms.filter(x => x.owner === pid).length;
          p.hand.forEach((bp, idx) => {
            if (p.energyPool >= bp.stars && p.dock.some(b => b.shape === bp.shape && b.status === 'empty')) {
              const lsResBoost = (longshotRushWindow && bp.id === 'longshot' && !hasLsEquippedOrBoard) ? 24 : 0;
              acts.push({ type: 'research', idx, cost: bp.stars, pri: 95 + bp.stars * 6.2 + lsResBoost });
            }
          });
          if (p.orbit.length < 8 && p.energyPool >= 2) {
            const oppHome = pid === 1 ? 0 : 5;
            for (const [k, v] of Object.entries(st.nodes)) {
              if (v.type !== 'red') continue;
              const [nr, nc] = k.split(',').map(Number);
              if (simHomeAdv(st, op) && (nr === oppHome || nr === oppHome + 1)) continue;
              const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
              if (p.energyPool >= cost) {
                const oppDistToNode = spaceToNodeDist(op.hero.row, op.hero.col, nr, nc);
                const oppCanContest = op.energyPool >= (1 + oppDistToNode);
                const pushRisk = oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : 0.5;
                const mMyRed = countOrbit(p, 'red');
                const mOpRed = countOrbit(op, 'red');
                if (mMyRed >= (RED_WIN_TARGET - 2) || mOpRed >= (RED_WIN_TARGET - 1) || !oppCanContest || (p.energyPool - cost) >= op.energyPool - (pushRisk > 0.6 ? 0 : 1)) {
                  const mAbsPri = mMyRed >= (RED_WIN_TARGET - 1) ? 205 : (mOpRed >= (RED_WIN_TARGET - 1) ? 195 : (mMyRed >= (RED_WIN_TARGET - 2) ? 175 : (mMyRed >= (RED_WIN_TARGET - 3) ? 128 : 88)));
                  acts.push({ type: 'absorb', key: k, nr, nc, cost, pri: mAbsPri });
                }
              }
            }
          }
          if (countOrbit(p, 'red') > 0 && p.energyPool >= 4) {
            const forceEP = Math.min(4, p.energyPool - 1);
            const dist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
            if (forceEP * 2.5 - dist >= 2 && (op.energyPool <= 2 || op.hp <= 6 || st.round >= 11)) {
              acts.push({ type: 'throw', forceEP, dist, pri: (op.hp <= 4 && op.energyPool <= 1) ? 195 : 88 });
            }
          }
          if ((p.stonePool > 0 || countOrbit(p, 'grey') > 0) && p.energyPool >= 1) {
            const cands = [];
            const seen = new Set();
            for (const r of (pid === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
              for (let c = 0; c < 4; c++) {
                for (const [nr, nc] of spaceNodes(r, c)) {
                  const k = `${nr},${nc}`;
                  if (!st.nodes[k] && !(nr === 3 && nc === 2) && !seen.has(k)) {
                    seen.add(k);
                    const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
                    if (p.energyPool >= cost && cost <= 3) {
                      const adj = spaceNodes(r, c).filter(([ar, ac]) => st.nodes[`${ar},${ac}`]).length;
                      const neededStones = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect') ? 3 : (p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square') ? 2 : 1);
                      if (adj >= neededStones) continue;
                      cands.push({ key: k, nr, nc, cost, sc: cost - adj * 2.6 + Math.abs(r - 2.5) * 0.3 });
                    }
                  }
                }
              }
            }
            cands.sort((a, b) => a.sc - b.sc);
            for (const scnd of cands.slice(0, isRoot ? 3 : 1)) acts.push({ type: 'stone', ...scnd, pri: 68 });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed) ? 0 : SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const homeRow = pid === 1 ? 5 : 0;
            const isSoleHomeAnchor = pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow && p.hero.row !== homeRow
              && !st.platforms.some(x => x.owner === pid && x.id !== pl.id && simPlatCells(x).some(([pr]) => pr === homeRow));
            const anchorInKillRange = isSoleHomeAnchor && st.platforms.some(en =>
              en.owner !== pid && !en.disabledThisRound &&
              Math.min(...simPlatCells(en).map(([er, ec]) => boardDist(er, ec, pl.row, pl.col))) <= Math.max(1, getEffectiveRange(en, st)) &&
              (en.atk || 1) >= pl.hp
            );
            const protectHomeAnchor = isSoleHomeAnchor && !anchorInKillRange;
            const isMountedLongshot = st.round <= 11 && (pl.bpId === 'longshot' || pl.id === 'longshot') && simRiding(p, pl);
            const hasLegalRange2Shot = isMountedLongshot && (
              st.platforms.some(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => boardDist(pl.row, pl.col, er, ec) === 2)) ||
              boardDist(pl.row, pl.col, op.hero.row, op.hero.col) === 2
            );
            const meleeEnemies = isMountedLongshot ? st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1) : [];
            const opMountedNow = isMountedLongshot && st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const minMeleeAt = (tr, tc) => {
              if (meleeEnemies.length > 0) {
                return Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(tr, tc, er, ec))));
              }
              return !opMountedNow ? boardDist(tr, tc, op.hero.row, op.hero.col) : 99;
            };
            const curMinMeleeD = isMountedLongshot ? minMeleeAt(pl.row, pl.col) : 99;
            const _pickClosestLs = (arr) => {
              let _bestEn = null, _bestEd = 99;
              for (const _en of arr) {
                const _ed = Math.min(...simPlatCells(_en).map(([er, ec]) => boardDist(pl.row, pl.col, er, ec)));
                if (_ed < _bestEd) { _bestEd = _ed; _bestEn = _en; }
              }
              return _bestEn;
            };
            const tgt = isMountedLongshot
              ? ((meleeEnemies.length > 0 ? _pickClosestLs(meleeEnemies) : null) || _pickClosestLs(st.platforms.filter(x => x.owner !== pid)) || op.hero)
              : (st.platforms.find(x => x.owner !== pid) || op.hero);
            const tgtDistAt = (tr, tc) => (tgt && tgt.shape ? Math.min(...simPlatCells(tgt).map(([er, ec]) => boardDist(tr, tc, er, ec))) : boardDist(tr, tc, tgt.row, tgt.col));
            const moves = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl)) {
                  const mvMinMelee = isMountedLongshot ? minMeleeAt(r, c) : 99;
                  if (isMountedLongshot && hasLegalRange2Shot && mvMinMelee <= 1) continue;
                  moves.push({ r, c, dt: tgtDistAt(r, c), mvMinMelee });
                }
              }
            }
            if (isMountedLongshot) {
              moves.sort((a, b) => (Math.abs(a.dt - 2) + (a.mvMinMelee <= 1 ? 5 : 0)) - (Math.abs(b.dt - 2) + (b.mvMinMelee <= 1 ? 5 : 0)));
            } else if (protectHomeAnchor) {
              moves.sort((a, b) => (a.dt + (a.r !== homeRow ? 10 : 0)) - (b.dt + (b.r !== homeRow ? 10 : 0)));
            } else {
              moves.sort((a, b) => a.dt - b.dt);
            }
            const alreadyInRange = Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, tgt.row, tgt.col))) <= getEffectiveRange(pl, st);
            for (const mv of moves.slice(0, isRoot ? 2 : 1)) {
              let movePri = alreadyInRange ? 32 : 85;
              if (protectHomeAnchor) {
                if (mv.r === homeRow && mv.dt > getEffectiveRange(pl, st)) continue;
                movePri = mv.r !== homeRow ? 10 : 24;
              } else if (isMountedLongshot) {
                if (curMinMeleeD <= 1 && mv.mvMinMelee >= 2 && mv.dt === 2) movePri = 76;
                else if (hasLegalRange2Shot) movePri = 16;
                else if (mv.mvMinMelee <= 1) movePri = 14;
              }
              acts.push({ type: 'move_plat', platId: pl.id, r: mv.r, c: mv.c, cost, pri: movePri });
            }
          }
          if (p.energyPool >= 1) {
            const curMount = st.platforms.find(x => x.owner === pid && simRiding(p, x));
            const isAcePilot = !!(st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype === 'ace_pilot');
            const keepMount = curMount && (
              (isAcePilot && curMount.hp >= 1) ||
              ((curMount.shape === 'rect' || curMount.shape === 'square') && curMount.hp >= 2)
            );
            for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const nr = p.hero.row + dr, nc = p.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = simPlatAt(st, nr, nc), eh = simHeroAt(st, nr, nc);
                if ((!occ || occ.owner === pid) && (!eh || eh.id === pid)) {
                  if (keepMount && (!occ || occ.id !== curMount.id) && (isAcePilot ? (!occ || (occ.stars || 1) <= (curMount.stars || 1)) : op.hp > 4)) continue;
                  if (isAcePilot && curMount && occ && occ.id === curMount.id) {
                    const oppHomeAce = pid === 1 ? 0 : 5;
                    const closerToRed = Object.entries(st.nodes).some(([k, v]) => {
                      if (!v || v.type !== 'red') return false;
                      const [rr, rc] = k.split(',').map(Number);
                      if (simHomeAdv(st, op) && (rr === oppHomeAce || rr === oppHomeAce + 1)) return false;
                      return spaceToNodeDist(nr, nc, rr, rc) < spaceToNodeDist(p.hero.row, p.hero.col, rr, rc);
                    });
                    const stagesShipHop = st.platforms.some(x => x.owner === pid && x.id !== curMount.id && (x.stars || 1) > (curMount.stars || 1) && simPlatCells(x).some(([pr, pc]) => boardDist(nr, nc, pr, pc) === 1) && !simPlatCells(x).some(([pr, pc]) => boardDist(p.hero.row, p.hero.col, pr, pc) === 1));
                    if (!closerToRed && !stagesShipHop) continue;
                  }
                  acts.push({ type: 'move_hero', r: nr, c: nc, pri: (occ && occ.owner === pid) ? 99 : 26 });
                }
              }
            }
          }
          if ((p.hand.length + (p.virtualDraws || 0)) < getHandCap(p) && p.energyPool >= 1 && (p.deckCount - (p.virtualDraws || 0)) > 0) acts.push({ type: 'draw', pri: p.hand.length < 4 ? 96 : 80 });
          if (p.regen <= 4 && p.energyPool >= 2) {
            const pmEP = Math.min(5, p.energyPool, 6 - p.regen);
            if (pmEP >= 2) acts.push({ type: 'pow_med', ep: pmEP, pri: p.regen <= 3 ? 96 : 46 });
          }
          if (p.orbit.length < 8 && p.energyPool >= 1 && (p.stonePool > 0 || p.energyBank > 0)) {
            const _needsSq = (p.hand.some(b => b.shape === 'square') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square')) && p.orbit.length < 3;
            const _needsRect = (p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect')) && p.orbit.length < 6;
            const _lvUpSoon = (_needsSq && p.orbit.length >= 2) || (_needsRect && p.orbit.length >= 5);
            const _orbPri = _lvUpSoon ? 128 : ((_needsSq || _needsRect) && p.energyPool <= 2 ? 108 : (p.regen < 6 && p.energyPool === 1 ? 104 : 54));
            acts.push({ type: 'orb_med', pri: _orbPri });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid)) {
            const canAct = (x => (x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x))(pl);
            if (hasBpAbility(pl, 'shock_vanguard') && canAct && p.energyPool >= 2 + SHAPE_COST[pl.shape]) {
              const tgt = st.platforms.find(x => x.owner !== pid) || op.hero;
              const tr = tgt.row !== undefined ? tgt.row : op.hero.row, tc = tgt.col !== undefined ? tgt.col : op.hero.col;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  const md = boardDist(pl.row, pl.col, r, c);
                  if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl) && boardDist(r, c, tr, tc) <= 1) {
                    acts.push({ type: 'blitz', platId: pl.id, r, c, tr, tc, targetId: tgt.id || null, cost: 2 + SHAPE_COST[pl.shape], pri: 122 });
                    break;
                  }
                }
                if (acts.some(a => a.type === 'blitz' && a.platId === pl.id)) break;
              }
            }
            if (hasBpAbility(pl, 'shrapnel_mortar') && p.energyPool >= 3) {
              let bestM = null, bestMScore = 0;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  if (boardDist(pl.row, pl.col, r, c) !== 2) continue;
                  const splashPlats = st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, r, c))) <= 1);
                  const dmgPlats = splashPlats.reduce((sum, tp) => sum + Math.max(0, 1 - getEffectiveArmor(tp, st)) * (tp.hp <= 1 ? 2.2 : 1), 0);
                  const heroSplash = (boardDist(op.hero.row, op.hero.col, r, c) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) ? (op.hp <= 3 ? 3.5 : 1.5) : 0;
                  const mScore = dmgPlats + heroSplash;
                  if (mScore > bestMScore) { bestMScore = mScore; bestM = { r, c, mScore }; }
                }
              }
              if (bestM) acts.push({ type: 'mortar', platId: pl.id, r: bestM.r, c: bestM.c, cost: 3, pri: 98 + bestM.mScore * 10 });
            }
            if (hasBpAbility(pl, 'point_defense') && p.energyPool >= 2) {
              const _plCells = simPlatCells(pl);
              const _adjPlats = st.platforms.filter(x => x.owner !== pid && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
              const _opMountedOnPlat = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const _adjHero = !_opMountedOnPlat && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1;
              const _tCount = _adjPlats.length + (_adjHero ? 1 : 0);
              if (_tCount > 0) {
                const _killBonus = _adjPlats.filter(x => x.hp <= 1).length * 22;
                const _heroBonus = _adjHero ? (op.hp <= 2 ? 38 : 16) : 0;
                const _aoeBonus = (_tCount - 1) * 28;
                const _firstTgt = _adjPlats[0] || null;
                acts.push({ type: 'pds', platId: pl.id, targetId: _firstTgt ? _firstTgt.id : null, cost: 2, pri: 102 + _aoeBonus + _killBonus + _heroBonus });
              }
            }
            if (hasBpAbility(pl, 'kinetic_siphon') && p.energyPool >= 2 && p.orbit.length < 8) {
              for (const [k, v] of Object.entries(st.nodes)) {
                if (v.type !== 'red') continue;
                const [nr, nc] = k.split(',').map(Number);
                if (simPlatCells(pl).some(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc) <= 2)) {
                  acts.push({ type: 'siphon', platId: pl.id, key: k, cost: 2, pri: 118 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 75 : (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2) || countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 48 : 0)) });
                  break;
                }
              }
            }
            if (hasBpAbility(pl, 'twin_needle') && canAct && p.energyPool >= 1) {
              const adjTgts = [];
              for (const tp of st.platforms.filter(x => x.owner !== pid && boardDist(pl.row, pl.col, x.row, x.col) <= 1)) {
                adjTgts.push({ r: tp.row, c: tp.col, targetId: tp.id, isHero: false, low: tp.hp <= 1 });
              }
              if (boardDist(pl.row, pl.col, op.hero.row, op.hero.col) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) {
                adjTgts.push({ r: op.hero.row, c: op.hero.col, targetId: null, isHero: true, low: op.hp <= 1 });
              }
              if (adjTgts.length >= 2) {
                acts.push({ type: 'split_atk', platId: pl.id, t1: adjTgts[0], t2: adjTgts[1], cost: 1, pri: (adjTgts[0].low || adjTgts[1].low) ? 128 : 100 });
              }
            }
            const pivotCost = hasBpAbility(pl, 'gyro_sweep') ? 2 : 1;
            if (pl.shape === 'rect' && canAct && p.energyPool >= pivotCost) {
              const dr = pl.backRow - pl.row, dc = pl.backCol - pl.col;
              const nr = pl.row + dc, nc = pl.col - dr;
              const oppHome = pid === 1 ? 0 : 5;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && nr !== oppHome && !simPlatAt(st, nr, nc)) {
                const eh = simHeroAt(st, nr, nc);
                if (!eh || eh.id === pid) {
                  const gyroHits = hasBpAbility(pl, 'gyro_sweep') ? st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, nr, nc))) === 1).length : 0;
                  acts.push({ type: 'pivot_rect', platId: pl.id, nr, nc, cost: pivotCost, pri: 44 + gyroHits * 44 });
                }
              }
            }
          }
          if (p.energyPool === 0 || p.orbit.length >= 8 || (p.stonePool === 0 && p.energyBank === 0) || (p.energyPool <= 3 && st.round > 2)) {
            acts.push({ type: 'pass', pri: 5 });
          }
          if (acts.length === 0) acts.push({ type: 'pass', pri: 10 });
          simGenBatchAbilities(st, pid, acts, isRoot);
          const _archId = (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype) || null;
          if (_archId && typeof ArchetypeAI !== 'undefined' && ArchetypeAI.actionBias) {
            for (const _a of acts) _a.pri = (_a.pri || 0) + ArchetypeAI.actionBias(_a, st, pid, _archId);
          }
          acts.sort((a, b) => b.pri - a.pri);
          return acts;
        };

        const applyBossAction = applyUpperSimAction;

        return SimEngine.runISMCTSAsync({
          tierKey: 'masochist', oppModel,
          aiId, oppId, unseenPool,
          maxIters: 2200,
          timeBudgetMs: 520,
          maxDepth: 7,
          rolloutPlies: 7,
          rolloutBias: 0.93,
          progBiasWeight: 0.58,
          ucbC: 0.68,
          evalScale: 175,
          modelCenterRedSpawn: true,
          genActions: genBossActions,
          applyAction: applyBossAction,
          evaluate: evaluateBoss
        }, (bestAct) => {
          if (ai.passed || !ai.isAI || G.winner) return;
          SimEngine.executeChosenAction(ai, opp, bestAct);
        }, (err) => {
          console.error('Masochist AI error:', err);
          doPass();
        });
        }
      });
    }

    const FINAL_BOSS_GENOME = {
      early: { hpDiff: 14.5, epDiff: 1.55, epBank: 0.95, regenDiff: 1.80, redOrb: 22.0, blueOrb: 4.0, greyOrb: 2.2, pilotLv: 24.0, homeAdv: 10.0, platHP: 5.8, platATK: 7.4, sqBonus: 12.5, rectBonus: 9.5, riding: 12.5, center: 4.5, research: 7.0, handCard: 5.5, stoneCluster: 1.2, threatRange: 9.5 },
      mid:   { hpDiff: 15.5, epDiff: 1.55, epBank: 1.10, regenDiff: 1.70, redOrb: 27.0, blueOrb: 7.0, greyOrb: 3.0, pilotLv: 20.0, homeAdv: 9.5, platHP: 5.2, platATK: 5.2, sqBonus: 15.0, rectBonus: 12.0, riding: 13.5, center: 3.8, research: 11.5, handCard: 4.6, stoneCluster: 1.4, threatRange: 8.5 },
      late:  { hpDiff: 19.0, epDiff: 1.75, epBank: 1.30, regenDiff: 1.50, redOrb: 39.0, blueOrb: 6.0, greyOrb: 3.2, pilotLv: 22.0, homeAdv: 12.0, platHP: 3.6, platATK: 8.2, sqBonus: 15.5, rectBonus: 12.5, riding: 8.0, center: 3.2, research: 16.0, handCard: 4.2, stoneCluster: 1.0, threatRange: 14.0 }
    };

    function runFinalBossAITurn() {
      AIActionHelpers.scheduleUpperSearchTurn({
        statusText: `Final Boss is calculating (Deep ISMCTS)...`,
        errorLabel: 'Final Boss AI error:',
        economyMode: 'smart',
        run: (aiId, oppId, ai, opp) => {

        // Build unseen card pool for ISMCTS Determinization (zero deck peeking!)
        const unseenPool = SimEngine.buildUnseenPool(ai, opp);
        const { cloneSim, simPlatCells, simPlatAt, simHeroAt, simRiding, simHomeAdv, computeHeroBurstThreat, simDestroyPlat, simApplyHeroDmg, simCanSummon, simCanMovePlat, simGenBatchAbilities, simApplyBatchAbility, simComputeRawAtk, simApplyOnHitPassives, simEvalBatchAuras, executeBatchAbility } = SimEngine;

        const oppModel = (G.oppModel && G.oppModel[oppId]) || { duelTotal: 0, dangerPush: 0, dangerTotal: 0, telepaThrows: 0 };
        const bossEvalCache = new Map();

        const evaluateBoss = (st, pid) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          if (op.hp <= 0 || countOrbit(p, 'red') >= RED_WIN_TARGET) return 10000;
          if (p.hp <= 0 || countOrbit(op, 'red') >= RED_WIN_TARGET) return -10000;

          const _nodesCk = Object.keys(st.nodes).sort().map(k => { const nd = st.nodes[k]; return `${k}:${nd&&nd.type?`${nd.type[0]}${nd.owner||0}`:''}`; }).join(';');
          const _pHandCk = p.hand.map(b => b.id || b.shape).sort().join(',');
          const _opHandCk = op.hand.map(b => b.id || b.shape).sort().join(',');
          const ck = `${st.round}|${p.hp},${p.energyPool},${p.energyBank||0},${p.regen},${p.stonePool||0},${p.orbit.join('')},${p.hero.row}${p.hero.col},${p.passed?1:0},${p.hand.length+(p.virtualDraws||0)},${_pHandCk}|${op.hp},${op.energyPool},${op.energyBank||0},${op.regen},${op.stonePool||0},${op.orbit.join('')},${op.hero.row}${op.hero.col},${op.passed?1:0},${op.hand.length+(op.virtualDraws||0)},${_opHandCk}|${st.platforms.map(x => `${x.owner}:${x.bpId||x.id||x.shape}:${Number(x.hp).toFixed(1)}@${x.row},${x.col}${x.shape==='rect'?`:${x.backRow},${x.backCol}`:''}:${x.actionsUsedThisRound||0}${x.disabledThisRound?'d':''}`).join(';')}${'|'}${_nodesCk}|${p.dock.map(b => (b.status === 'equipped' && b.blueprint ? b.blueprint.id : '')).join(',')}${'|'}${op.dock.map(b => (b.status === 'equipped' && b.blueprint ? b.blueprint.id : '')).join(',')}`;
          const hit = bossEvalCache.get(ck);
          if (hit !== undefined) return hit;

          const w = st.round <= 5 ? FINAL_BOSS_GENOME.early : (st.round <= 11 ? FINAL_BOSS_GENOME.mid : FINAL_BOSS_GENOME.late);
          const opHasRectPlan = op.hand.some(b => b.shape === 'rect') || op.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const opOrbitRace = countOrbit(op, 'red') >= (RED_WIN_TARGET - 3);
          const aggroMult = (opHasRectPlan && !st.platforms.some(x => x.owner !== pid && x.shape === 'rect')) ? 1.28 : 1.0;
          const orbitMult = opOrbitRace ? 1.25 : 1.0;

          let sc = 0;
          if (op.hp <= 5) sc += (6 - op.hp) * 22;
          if (p.hp <= 5) sc -= (6 - p.hp) * 22;
          sc += (p.hp - op.hp) * w.hpDiff * aggroMult + (p.energyPool - op.energyPool) * w.epDiff + ((p.energyBank || 0) - (op.energyBank || 0)) * (w.epBank || 0) + (p.regen - op.regen) * w.regenDiff;
          sc += (countOrbit(p, 'red') - countOrbit(op, 'red')) * w.redOrb * orbitMult + (countOrbit(p, 'blue') - countOrbit(op, 'blue')) * w.blueOrb + (countOrbit(p, 'grey') - countOrbit(op, 'grey')) * w.greyOrb;
          sc += (getPilotLevel(p) - getPilotLevel(op)) * w.pilotLv;

          // Home Base Advantage + Denial
          if (simHomeAdv(st, p)) sc += w.homeAdv;
          if (simHomeAdv(st, op)) sc -= w.homeAdv * 1.25;

          // EP Starvation Penalty on Opponent (punish Grandmaster's key thresholds: < 2 EP cannot contest Duels/Defend)
          if (!op.passed && op.energyPool <= 1) sc += 14;
          else if (!op.passed && op.energyPool === 2) sc += 6;

          const myIncome = p.regen + countOrbit(p, 'blue') + countOrbit(p, 'red') * 2 + (simHomeAdv(st, p) ? 1 : 0);
          const opIncome = op.regen + countOrbit(op, 'blue') + countOrbit(op, 'red') * 2 + (simHomeAdv(st, op) ? 1 : 0);
          if (st.round <= 12) {
            sc += (myIncome - opIncome) * 15;
            if (myIncome >= opIncome) sc += 18;
            sc += countOrbit(p, 'blue') * 4.5;
          }

          for (const pl of st.platforms) {
            const sign = pl.owner === pid ? 1 : -1;
            const ownerP = st.players[pl.owner];
            const enemyP = st.players[pl.owner === 1 ? 2 : 1];
            const maxActs = SHAPE_MAX_ACTIONS[pl.shape] || 1;
            const remActs = Math.max(0, maxActs - (pl.actionsUsedThisRound || 0));
            sc += sign * (pl.hp * w.platHP + (pl.atk + (pl.atkBonus || 0) * 0.5) * w.platATK * (sign > 0 ? aggroMult : 1) + (pl.shape === 'rect' ? w.rectBonus * 1.25 : pl.shape === 'square' ? w.sqBonus * 1.15 : 0));
            if (pl.armor) sc += sign * 8.0;
            if (hasBpAbility(pl, 'phalanx') && ownerP.energyPool >= 3) sc += sign * 4.8;
            if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) sc += sign * 6.5;
            if (hasBpAbility(pl, 'apex')) sc += sign * 4.0;
            if (simRiding(ownerP, pl)) {
              const shieldNeed = ownerP.hp <= 12 ? 1.65 : 1.0;
              const actBonus = pl.shape === 'rect' ? 9.0 : (pl.shape === 'square' ? 5.5 : 1.5);
              sc += sign * (w.riding * shieldNeed + actBonus);
            } else if (!ownerP.passed && ownerP.energyPool >= SHAPE_COST[pl.shape] && remActs > 0) {
              sc += sign * remActs * 1.6;
            }
            sc -= sign * Math.abs(pl.row - 2.5) * w.center;
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, enemyP.hero.row, enemyP.hero.col))) <= pl.range) {
              sc += sign * w.threatRange * (sign > 0 ? aggroMult : 1);
            }
          }

          const myPlatCount = st.platforms.filter(x => x.owner === pid).length;
          const opPlatCount = st.platforms.filter(x => x.owner !== pid).length;
          if (myPlatCount === 0 && opPlatCount > 0) sc -= 30;

          const pMounted = st.platforms.some(x => x.owner === pid && simRiding(p, x));
          if (!pMounted) {
            const _btFb = computeHeroBurstThreat(st, pid, op);
            if (_btFb.rawThreat > 0) sc -= _btFb.rawThreat * (p.hp <= 14 ? 13.5 : 6.8);
            if (_btFb.isLethal) sc -= (p.passed || (p.energyPool || 0) < 2) ? 260 : 170;
            if (st.platforms.some(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, p.hero.row, p.hero.col))) <= 2)) sc -= 18;
            if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col) <= 4) sc -= (p.hp <= 10 ? 24 : 8);
          }

          // Fast Grey Stone readiness + Board Unit Parity + Anti-Rush
          const myPlats = st.platforms.filter(x => x.owner === pid).length;
          const opPlats = st.platforms.filter(x => x.owner !== pid).length;
          sc += (myPlats - opPlats) * (st.round <= 6 ? 26 : 16);
          if (myPlats > 0 && opPlats === 0) sc += 38;
          if (st.round <= 6 && myPlats === 0 && opPlats > 0) sc -= 42;
          if (st.round <= 4 && p.regen >= 6) sc += 16;
          let ownGrey = 0;
          for (const nd of Object.values(st.nodes)) if (nd && nd.type === 'grey' && nd.owner === pid) ownGrey++;
          sc += ownGrey * w.stoneCluster;

          const hasRectPlan = p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect');
          const hasRectBoard = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          if (hasRectPlan && !hasRectBoard && p.hp > 7 && (myPlats >= opPlats || st.round >= 6)) {
            sc += getPilotLevel(p) >= 3 ? 24 : Math.min(5, p.orbit.length) * 4.5;
            sc += Math.min(8, p.energyPool) * 1.2;
            sc += p.dock.filter(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect').length * 12;
          }
          if (hasRectBoard) {
            sc += 62;
            if (p.energyPool >= 3 && !p.passed) sc += 8;
          }
          if (p.regen <= 3 && p.passed) sc -= (6 - p.regen) * 5.8;
          if (p.passed && p.energyPool >= 4 && p.orbit.length < 8 && (p.stonePool > 0 || p.energyBank > 0)) sc -= 8;
          if (p.passed && p.energyPool >= 6) sc -= (p.energyPool - 5) * 1.0;
          if (countOrbit(op, 'red') > 0 && op.energyPool >= 4 && p.energyPool < 2) sc -= 14;
          if (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2)) sc += countOrbit(p, 'red') * 16 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 65 : 0);
          if (countOrbit(op, 'red') >= (RED_WIN_TARGET - 2)) sc -= countOrbit(op, 'red') * 18 + (countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 80 : 0);
          sc += (p.hand.length + (p.virtualDraws || 0)) * w.handCard;
          if ((p.hand.length + (p.virtualDraws || 0)) < 3) sc -= (3 - (p.hand.length + (p.virtualDraws || 0))) * 3.0;
          const lsInDock = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const lsOnBoard = st.platforms.find(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'));
          if (st.round <= 5 && !hasRectBoard) {
            if (lsInDock) sc += 14;
            if (lsOnBoard) {
              sc += 24;
              if (simRiding(p, lsOnBoard)) sc += 18;
            }
          }
          if (st.round <= 11 && lsOnBoard && simRiding(p, lsOnBoard)) {
            const meleeEnemies = st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1);
            const minMeleeDist = meleeEnemies.length > 0
              ? Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(lsOnBoard.row, lsOnBoard.col, er, ec))))
              : 99;
            const opMounted = st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const opHeroDist = boardDist(lsOnBoard.row, lsOnBoard.col, op.hero.row, op.hero.col);
            if (minMeleeDist === 1) {
              sc -= 14;
            } else if (minMeleeDist === 2 || (!opMounted && opHeroDist === 2)) {
              sc += 16;
            } else if (meleeEnemies.length === 0 && !opMounted && opHeroDist === 1 && op.hp > 2) {
              sc -= 9;
            }
          }
          const homeRow = pid === 1 ? 5 : 0;
          if (p.hero.row !== homeRow) {
            const homeCheapAnchors = st.platforms.filter(pl => pl.owner === pid && pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow);
            if (homeCheapAnchors.length > 0) {
              const otherHomeUnit = st.platforms.some(pl => pl.owner === pid && !homeCheapAnchors.includes(pl) && simPlatCells(pl).some(([pr]) => pr === homeRow));
              if (!otherHomeUnit) sc += 14;
              else if (st.round <= 12) sc += 10;
            }
          }

          if (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype && typeof ArchetypeAI !== 'undefined') {
            sc += simEvalBatchAuras(st, pid);
          sc += ArchetypeAI.scoreStateBonus(st, pid, st.aiPersonalities[pid].archetype);
          }
          if (bossEvalCache.size < 30000) bossEvalCache.set(ck, sc);
          return sc;
        };

        const genBossActions = (st, pid, isRoot = false) => {
          const p = st.players[pid], op = st.players[pid === 1 ? 2 : 1];
          const acts = [];
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const expRaw = pl.atk * 0.5 + (pl.atkBonus || 0) * 0.5;
            for (const tp of st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(pl).flatMap(([pr, pc]) => simPlatCells(x).map(([tr, tc]) => boardDist(pr, pc, tr, tc)))) <= getEffectiveRange(pl, st))) {
              const expBlk = op.energyPool >= SHAPE_COST[tp.shape] ? tp.def * 0.25 : 0;
              const expNet = Math.max(0, expRaw - expBlk - getEffectiveArmor(tp, st));
              const _opPassAtkBonus = op.passed ? 18 : 0;
              const platPri = expNet < 0.7 ? (op.passed ? 42 : 25) : (114 + _opPassAtkBonus + expNet * 11 + (expNet >= tp.hp ? 48 : 0) + (simRiding(op, tp) ? 18 : 0));
              acts.push({ type: 'atk_plat', platId: pl.id, targetId: tp.id, cost, pri: platPri });
            }
            if (Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= getEffectiveRange(pl, st)) {
              const opMounted = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const isLethal = !opMounted && expRaw >= op.hp;
              if (hasBpAbility(pl, 'obliteration_beam') && !pl.obliteratedThisRound) {
                acts.push({ type: 'obliteration', platId: pl.id, cost, pri: (pl.atk * 0.5 >= op.hp) ? 210 : 134 });
              }
              acts.push({ type: 'atk_hero', platId: pl.id, cost, pri: isLethal ? 210 : ((opMounted ? 98 : 124 + pl.atk * 3.2) + (op.passed ? 22 : 0)) });
            }
          }
          const homeRowAct = pid === 1 ? 5 : 0;
          const hasRectBoardAct = st.platforms.some(x => x.owner === pid && x.shape === 'rect');
          const longshotRushWindow = st.round <= 5 && !hasRectBoardAct;
          const hasLsEquippedOrBoard = st.platforms.some(x => x.owner === pid && (x.bpId === 'longshot' || x.id === 'longshot'))
            || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.id === 'longshot');
          const hasHomePlat = st.platforms.some(x => x.owner === pid && simPlatCells(x).some(([pr]) => pr === homeRowAct));
          p.dock.forEach((bay) => {
            if (bay.status !== 'equipped' || !bay.blueprint) return;
            const bp = bay.blueprint;
            const isLongshotRushBp = longshotRushWindow && bp.id === 'longshot';
            const spots = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const cost = getSummonCost(p, bp, r, c, st);
                const bc = simCanSummon(st, p, bp, r, c);
                if (p.energyPool >= cost && bc) {
                  const heroTileBonus = (r === p.hero.row && c === p.hero.col) ? (isLongshotRushBp ? -18 : -11) : 0;
                  const homeAnchorSpotBonus = (bp.shape === 'circle' && (bp.stars || 1) <= 2 && r === homeRowAct && !hasHomePlat) ? -3.5 : 0;
                  const sc = heroTileBonus + homeAnchorSpotBonus + boardDist(p.hero.row, p.hero.col, r, c) + Math.abs(r - 2.5) * 0.5;
                  spots.push({ r, c, cost, bc, sc });
                }
              }
            }
            spots.sort((a, b) => a.sc - b.sc);
            for (const sp of spots.slice(0, isRoot ? 3 : 1)) {
              const lsSummonBoost = isLongshotRushBp ? (22 + (sp.r === p.hero.row && sp.c === p.hero.col ? 18 : 0)) : 0;
              acts.push({ type: 'summon', bayId: bay.id, ...sp, pri: 108 + bp.stars * 7.5 + (sp.r === p.hero.row && sp.c === p.hero.col ? 22 : 0) + lsSummonBoost });
            }
          });
          const opPlats = st.platforms.filter(x => x.owner !== pid).length;
          const myPlats = st.platforms.filter(x => x.owner === pid).length;
          p.hand.forEach((bp, idx) => {
            if (p.energyPool >= bp.stars && p.dock.some(b => b.shape === bp.shape && b.status === 'empty')) {
              const lsResBoost = (longshotRushWindow && bp.id === 'longshot' && !hasLsEquippedOrBoard) ? 24 : 0;
              acts.push({ type: 'research', idx, cost: bp.stars, pri: 95 + bp.stars * 6.2 + lsResBoost });
            }
          });
          if (p.orbit.length < 8 && p.energyPool >= 2) {
            const oppHome = pid === 1 ? 0 : 5;
            for (const [k, v] of Object.entries(st.nodes)) {
              if (v.type !== 'red') continue;
              const [nr, nc] = k.split(',').map(Number);
              if (simHomeAdv(st, op) && (nr === oppHome || nr === oppHome + 1)) continue;
              const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
              if (p.energyPool >= cost) {
                const oppDistToNode = spaceToNodeDist(op.hero.row, op.hero.col, nr, nc);
                const oppCanContest = op.energyPool >= (1 + oppDistToNode);
                const pushRisk = oppModel.dangerTotal > 0 ? oppModel.dangerPush / oppModel.dangerTotal : 0.5;
                const fbMyRed = countOrbit(p, 'red');
                const fbOpRed = countOrbit(op, 'red');
                if (fbMyRed >= (RED_WIN_TARGET - 2) || fbOpRed >= (RED_WIN_TARGET - 1) || !oppCanContest || (p.energyPool - cost) >= op.energyPool - (pushRisk > 0.6 ? 0 : 1)) {
                  const fbAbsPri = fbMyRed >= (RED_WIN_TARGET - 1) ? 235 : (fbOpRed >= (RED_WIN_TARGET - 1) ? 220 : (fbMyRed >= (RED_WIN_TARGET - 2) ? 205 : (fbMyRed >= (RED_WIN_TARGET - 3) ? 155 : (fbMyRed >= 2 ? 124 : Math.max(92, 110 - cost * 3)))));
                  acts.push({ type: 'absorb', key: k, nr, nc, cost, pri: fbAbsPri });
                }
              }
            }
          }
          if (countOrbit(p, 'red') > 0 && p.energyPool >= 3) {
            const forceEP = Math.min(4, p.energyPool - 1);
            const dist = boardDist(p.hero.row, p.hero.col, op.hero.row, op.hero.col);
            const expDmg = forceEP * 2.5 - dist;
            if (expDmg >= 1.5 && (expDmg >= op.hp || op.energyPool <= 3 || op.hp <= 7 || st.round >= 10)) {
              const opCatchEP = Math.min(4, op.energyPool);
              const feedsCatch = opCatchEP >= 2 && op.orbit.length < 8 && expDmg <= opCatchEP * 2.5 + 0.5 && expDmg < op.hp;
              const fbThrowPri = expDmg >= op.hp ? 225 : (feedsCatch ? 6 : (op.hp <= 6 && expDmg >= 2 ? 165 : (op.energyPool <= 2 && expDmg >= 3 ? 145 : 98 + Math.round(expDmg * 6))));
              acts.push({ type: 'throw', forceEP, dist, pri: fbThrowPri });
            }
          }
          if ((p.stonePool > 0 || countOrbit(p, 'grey') > 0) && p.energyPool >= 1) {
            const cands = [];
            const seen = new Set();
            for (const r of (pid === 1 ? [5,4,3,2,1] : [0,1,2,3,4])) {
              for (let c = 0; c < 4; c++) {
                for (const [nr, nc] of spaceNodes(r, c)) {
                  const k = `${nr},${nc}`;
                  if (!st.nodes[k] && !(nr === 3 && nc === 2) && !seen.has(k)) {
                    seen.add(k);
                    const cost = 1 + getEffectiveNodeDist(p, nr, nc, st);
                    if (p.energyPool >= cost && cost <= 3) {
                      const adj = spaceNodes(r, c).filter(([ar, ac]) => st.nodes[`${ar},${ac}`]).length;
                      const neededStones = p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect') ? 3 : (p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square') ? 2 : 1);
                      if (adj >= neededStones) continue;
                      cands.push({ key: k, nr, nc, cost, sc: cost - adj * 2.6 + Math.abs(r - 2.5) * 0.3 });
                    }
                  }
                }
              }
            }
            cands.sort((a, b) => a.sc - b.sc);
            for (const scnd of cands.slice(0, isRoot ? 3 : 1)) acts.push({ type: 'stone', ...scnd, pri: 68 });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid && !x.disabledThisRound && ((x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x)))) {
            const cost = (hasBpAbility(pl, 'slipstream') && !pl.slipstreamUsed) ? 0 : SHAPE_COST[pl.shape];
            if (p.energyPool < cost) continue;
            const homeRow = pid === 1 ? 5 : 0;
            const isSoleHomeAnchor = pl.shape === 'circle' && (pl.stars || 1) <= 2 && pl.row === homeRow && p.hero.row !== homeRow
              && !st.platforms.some(x => x.owner === pid && x.id !== pl.id && simPlatCells(x).some(([pr]) => pr === homeRow));
            const anchorInKillRange = isSoleHomeAnchor && st.platforms.some(en =>
              en.owner !== pid && !en.disabledThisRound &&
              Math.min(...simPlatCells(en).map(([er, ec]) => boardDist(er, ec, pl.row, pl.col))) <= Math.max(1, getEffectiveRange(en, st)) &&
              (en.atk || 1) >= pl.hp
            );
            const protectHomeAnchor = isSoleHomeAnchor && !anchorInKillRange;
            const isMountedLongshot = st.round <= 11 && (pl.bpId === 'longshot' || pl.id === 'longshot') && simRiding(p, pl);
            const hasLegalRange2Shot = isMountedLongshot && (
              st.platforms.some(en => en.owner !== pid && simPlatCells(en).some(([er, ec]) => boardDist(pl.row, pl.col, er, ec) === 2)) ||
              boardDist(pl.row, pl.col, op.hero.row, op.hero.col) === 2
            );
            const meleeEnemies = isMountedLongshot ? st.platforms.filter(en => en.owner !== pid && getEffectiveRange(en, st) === 1) : [];
            const opMountedNow = isMountedLongshot && st.platforms.some(en => en.owner !== pid && simRiding(op, en));
            const minMeleeAt = (tr, tc) => {
              if (meleeEnemies.length > 0) {
                return Math.min(...meleeEnemies.flatMap(en => simPlatCells(en).map(([er, ec]) => boardDist(tr, tc, er, ec))));
              }
              return !opMountedNow ? boardDist(tr, tc, op.hero.row, op.hero.col) : 99;
            };
            const curMinMeleeD = isMountedLongshot ? minMeleeAt(pl.row, pl.col) : 99;
            const _pickClosestLs = (arr) => {
              let _bestEn = null, _bestEd = 99;
              for (const _en of arr) {
                const _ed = Math.min(...simPlatCells(_en).map(([er, ec]) => boardDist(pl.row, pl.col, er, ec)));
                if (_ed < _bestEd) { _bestEd = _ed; _bestEn = _en; }
              }
              return _bestEn;
            };
            const tgt = isMountedLongshot
              ? ((meleeEnemies.length > 0 ? _pickClosestLs(meleeEnemies) : null) || _pickClosestLs(st.platforms.filter(x => x.owner !== pid)) || op.hero)
              : (st.platforms.find(x => x.owner !== pid) || op.hero);
            const tgtDistAt = (tr, tc) => (tgt && tgt.shape ? Math.min(...simPlatCells(tgt).map(([er, ec]) => boardDist(tr, tc, er, ec))) : boardDist(tr, tc, tgt.row, tgt.col));
            const moves = [];
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 4; c++) {
                const md = boardDist(pl.row, pl.col, r, c);
                if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl)) {
                  const mvMinMelee = isMountedLongshot ? minMeleeAt(r, c) : 99;
                  if (isMountedLongshot && hasLegalRange2Shot && mvMinMelee <= 1) continue;
                  moves.push({ r, c, dt: tgtDistAt(r, c), mvMinMelee });
                }
              }
            }
            if (isMountedLongshot) {
              moves.sort((a, b) => (Math.abs(a.dt - 2) + (a.mvMinMelee <= 1 ? 5 : 0)) - (Math.abs(b.dt - 2) + (b.mvMinMelee <= 1 ? 5 : 0)));
            } else if (protectHomeAnchor) {
              moves.sort((a, b) => (a.dt + (a.r !== homeRow ? 10 : 0)) - (b.dt + (b.r !== homeRow ? 10 : 0)));
            } else {
              moves.sort((a, b) => a.dt - b.dt);
            }
            const alreadyInRange = Math.min(...simPlatCells(pl).map(([pr, pc]) => boardDist(pr, pc, tgt.row, tgt.col))) <= getEffectiveRange(pl, st);
            for (const mv of moves.slice(0, isRoot ? 2 : 1)) {
              let movePri = alreadyInRange ? 32 : 85;
              if (protectHomeAnchor) {
                if (mv.r === homeRow && mv.dt > getEffectiveRange(pl, st)) continue;
                movePri = mv.r !== homeRow ? 10 : 24;
              } else if (isMountedLongshot) {
                if (curMinMeleeD <= 1 && mv.mvMinMelee >= 2 && mv.dt === 2) movePri = 76;
                else if (hasLegalRange2Shot) movePri = 16;
                else if (mv.mvMinMelee <= 1) movePri = 14;
              }
              acts.push({ type: 'move_plat', platId: pl.id, r: mv.r, c: mv.c, cost, pri: movePri });
            }
          }
          if (p.energyPool >= 1) {
            const curMount = st.platforms.find(x => x.owner === pid && simRiding(p, x));
            const isAcePilot = !!(st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype === 'ace_pilot');
            const keepMount = curMount && (
              (isAcePilot && curMount.hp >= 1) ||
              ((curMount.shape === 'rect' || curMount.shape === 'square') && curMount.hp >= 2)
            );
            for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              const nr = p.hero.row + dr, nc = p.hero.col + dc;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4) {
                const occ = simPlatAt(st, nr, nc), eh = simHeroAt(st, nr, nc);
                if ((!occ || occ.owner === pid) && (!eh || eh.id === pid)) {
                  if (keepMount && (!occ || occ.id !== curMount.id) && (isAcePilot ? (!occ || (occ.stars || 1) <= (curMount.stars || 1)) : op.hp > 4)) continue;
                  if (isAcePilot && curMount && occ && occ.id === curMount.id) {
                    const oppHomeAce = pid === 1 ? 0 : 5;
                    const closerToRed = Object.entries(st.nodes).some(([k, v]) => {
                      if (!v || v.type !== 'red') return false;
                      const [rr, rc] = k.split(',').map(Number);
                      if (simHomeAdv(st, op) && (rr === oppHomeAce || rr === oppHomeAce + 1)) return false;
                      return spaceToNodeDist(nr, nc, rr, rc) < spaceToNodeDist(p.hero.row, p.hero.col, rr, rc);
                    });
                    const stagesShipHop = st.platforms.some(x => x.owner === pid && x.id !== curMount.id && (x.stars || 1) > (curMount.stars || 1) && simPlatCells(x).some(([pr, pc]) => boardDist(nr, nc, pr, pc) === 1) && !simPlatCells(x).some(([pr, pc]) => boardDist(p.hero.row, p.hero.col, pr, pc) === 1));
                    if (!closerToRed && !stagesShipHop) continue;
                  }
                  acts.push({ type: 'move_hero', r: nr, c: nc, pri: (occ && occ.owner === pid) ? 99 : 26 });
                }
              }
            }
          }
          if ((p.hand.length + (p.virtualDraws || 0)) < getHandCap(p) && p.energyPool >= 1 && (p.deckCount - (p.virtualDraws || 0)) > 0) acts.push({ type: 'draw', pri: p.hand.length < 4 ? 96 : 80 });
          if (p.regen <= 4 && p.energyPool >= 2) {
            const pmEP = Math.min(5, p.energyPool, 6 - p.regen);
            if (pmEP >= 2) acts.push({ type: 'pow_med', ep: pmEP, pri: p.regen <= 3 ? 96 : 46 });
          }
          if (p.orbit.length < 8 && p.energyPool >= 1 && (p.stonePool > 0 || p.energyBank > 0)) {
            const _needsSq = (p.hand.some(b => b.shape === 'square') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'square')) && p.orbit.length < 3;
            const _needsRect = (p.hand.some(b => b.shape === 'rect') || p.dock.some(b => b.status === 'equipped' && b.blueprint && b.blueprint.shape === 'rect')) && p.orbit.length < 6;
            const _lvUpSoon = (_needsSq && p.orbit.length >= 2) || (_needsRect && p.orbit.length >= 5);
            const _orbPri = _lvUpSoon ? 128 : ((_needsSq || _needsRect) && p.energyPool <= 2 ? 108 : (p.regen < 6 && p.energyPool === 1 ? 104 : 54));
            acts.push({ type: 'orb_med', pri: _orbPri });
          }
          for (const pl of st.platforms.filter(x => x.owner === pid)) {
            const canAct = (x => (x.actionsUsedThisRound || 0) < (SHAPE_MAX_ACTIONS[x.shape] || 1) || simRiding(p, x))(pl);
            if (hasBpAbility(pl, 'shock_vanguard') && canAct && p.energyPool >= 2 + SHAPE_COST[pl.shape]) {
              const tgt = st.platforms.find(x => x.owner !== pid) || op.hero;
              const tr = tgt.row !== undefined ? tgt.row : op.hero.row, tc = tgt.col !== undefined ? tgt.col : op.hero.col;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  const md = boardDist(pl.row, pl.col, r, c);
                  if (md > 0 && md <= pl.move && simCanMovePlat(st, p, r, c, pl) && boardDist(r, c, tr, tc) <= 1) {
                    acts.push({ type: 'blitz', platId: pl.id, r, c, tr, tc, targetId: tgt.id || null, cost: 2 + SHAPE_COST[pl.shape], pri: 122 });
                    break;
                  }
                }
                if (acts.some(a => a.type === 'blitz' && a.platId === pl.id)) break;
              }
            }
            if (hasBpAbility(pl, 'shrapnel_mortar') && p.energyPool >= 3) {
              let bestM = null, bestMScore = 0;
              for (let r = 0; r < 6; r++) {
                for (let c = 0; c < 4; c++) {
                  if (boardDist(pl.row, pl.col, r, c) !== 2) continue;
                  const splashPlats = st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, r, c))) <= 1);
                  const dmgPlats = splashPlats.reduce((sum, tp) => sum + Math.max(0, 1 - getEffectiveArmor(tp, st)) * (tp.hp <= 1 ? 2.2 : 1), 0);
                  const heroSplash = (boardDist(op.hero.row, op.hero.col, r, c) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) ? (op.hp <= 3 ? 3.5 : 1.5) : 0;
                  const mScore = dmgPlats + heroSplash;
                  if (mScore > bestMScore) { bestMScore = mScore; bestM = { r, c, mScore }; }
                }
              }
              if (bestM) acts.push({ type: 'mortar', platId: pl.id, r: bestM.r, c: bestM.c, cost: 3, pri: 98 + bestM.mScore * 10 });
            }
            if (hasBpAbility(pl, 'point_defense') && p.energyPool >= 2) {
              const _plCells = simPlatCells(pl);
              const _adjPlats = st.platforms.filter(x => x.owner !== pid && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, x.row, x.col))) <= 1);
              const _opMountedOnPlat = st.platforms.some(x => x.owner !== pid && simRiding(op, x));
              const _adjHero = !_opMountedOnPlat && Math.min(..._plCells.map(([pr, pc]) => boardDist(pr, pc, op.hero.row, op.hero.col))) <= 1;
              const _tCount = _adjPlats.length + (_adjHero ? 1 : 0);
              if (_tCount > 0) {
                const _killBonus = _adjPlats.filter(x => x.hp <= 1).length * 22;
                const _heroBonus = _adjHero ? (op.hp <= 2 ? 38 : 16) : 0;
                const _aoeBonus = (_tCount - 1) * 28;
                const _firstTgt = _adjPlats[0] || null;
                acts.push({ type: 'pds', platId: pl.id, targetId: _firstTgt ? _firstTgt.id : null, cost: 2, pri: 102 + _aoeBonus + _killBonus + _heroBonus });
              }
            }
            if (hasBpAbility(pl, 'kinetic_siphon') && p.energyPool >= 2 && p.orbit.length < 8) {
              for (const [k, v] of Object.entries(st.nodes)) {
                if (v.type !== 'red') continue;
                const [nr, nc] = k.split(',').map(Number);
                if (simPlatCells(pl).some(([pr, pc]) => spaceToNodeDist(pr, pc, nr, nc) <= 2)) {
                  acts.push({ type: 'siphon', platId: pl.id, key: k, cost: 2, pri: 118 + (countOrbit(p, 'red') >= (RED_WIN_TARGET - 1) ? 75 : (countOrbit(p, 'red') >= (RED_WIN_TARGET - 2) || countOrbit(op, 'red') >= (RED_WIN_TARGET - 1) ? 48 : 0)) });
                  break;
                }
              }
            }
            if (hasBpAbility(pl, 'twin_needle') && canAct && p.energyPool >= 1) {
              const adjTgts = [];
              for (const tp of st.platforms.filter(x => x.owner !== pid && boardDist(pl.row, pl.col, x.row, x.col) <= 1)) {
                adjTgts.push({ r: tp.row, c: tp.col, targetId: tp.id, isHero: false, low: tp.hp <= 1 });
              }
              if (boardDist(pl.row, pl.col, op.hero.row, op.hero.col) <= 1 && !simPlatAt(st, op.hero.row, op.hero.col)) {
                adjTgts.push({ r: op.hero.row, c: op.hero.col, targetId: null, isHero: true, low: op.hp <= 1 });
              }
              if (adjTgts.length >= 2) {
                acts.push({ type: 'split_atk', platId: pl.id, t1: adjTgts[0], t2: adjTgts[1], cost: 1, pri: (adjTgts[0].low || adjTgts[1].low) ? 128 : 100 });
              }
            }
            const pivotCost = hasBpAbility(pl, 'gyro_sweep') ? 2 : 1;
            if (pl.shape === 'rect' && canAct && p.energyPool >= pivotCost) {
              const dr = pl.backRow - pl.row, dc = pl.backCol - pl.col;
              const nr = pl.row + dc, nc = pl.col - dr;
              const oppHome = pid === 1 ? 0 : 5;
              if (nr >= 0 && nr < 6 && nc >= 0 && nc < 4 && nr !== oppHome && !simPlatAt(st, nr, nc)) {
                const eh = simHeroAt(st, nr, nc);
                if (!eh || eh.id === pid) {
                  const gyroHits = hasBpAbility(pl, 'gyro_sweep') ? st.platforms.filter(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, nr, nc))) === 1).length : 0;
                  acts.push({ type: 'pivot_rect', platId: pl.id, nr, nc, cost: pivotCost, pri: 44 + gyroHits * 44 });
                }
              }
            }
          }
          const underThreat = st.platforms.some(x => x.owner !== pid && Math.min(...simPlatCells(x).map(([pr, pc]) => boardDist(pr, pc, p.hero.row, p.hero.col))) <= (x.move + x.range));
          if (p.energyPool === 0 || p.orbit.length >= 8 || (p.stonePool === 0 && p.energyBank === 0) || (p.energyPool <= 4 && st.round > 2)) {
            acts.push({ type: 'pass', pri: underThreat && p.energyPool > 0 ? 1 : 5 });
          }
          if (acts.length === 0) acts.push({ type: 'pass', pri: 10 });
          simGenBatchAbilities(st, pid, acts, isRoot);
          const _archId = (st.aiPersonalities && st.aiPersonalities[pid] && st.aiPersonalities[pid].archetype) || null;
          if (_archId && typeof ArchetypeAI !== 'undefined' && ArchetypeAI.actionBias) {
            for (const _a of acts) _a.pri = (_a.pri || 0) + ArchetypeAI.actionBias(_a, st, pid, _archId);
          }
          acts.sort((a, b) => b.pri - a.pri);
          return acts;
        };

        const applyBossAction = applyUpperSimAction;

        const _fbPhase = (typeof RetroFSMEngine !== 'undefined' && G.aiFSM && G.aiFSM[aiId]) ? G.aiFSM[aiId].state : 'ATTACK';
        const _fbDesp = _fbPhase === 'DESPERATION';
        return SimEngine.runISMCTSAsync({
          tierKey: 'final_boss', oppModel,
          aiId, oppId, unseenPool,
          maxIters: _fbDesp ? 3800 : 3400,
          timeBudgetMs: 700,
          maxDepth: 9,
          rolloutPlies: _fbDesp ? 10 : 9,
          rolloutBias: 0.98,
          progBiasWeight: 0.74,
          ucbC: _fbDesp ? 0.48 : 0.54,
          evalScale: 145,
          modelCenterRedSpawn: true,
          genActions: genBossActions,
          applyAction: applyBossAction,
          evaluate: evaluateBoss
        }, (bestAct) => {
          if (ai.passed || !ai.isAI || G.winner) return;
          SimEngine.executeChosenAction(ai, opp, bestAct);
        }, (err) => {
          console.error('Final Boss AI error:', err);
          doPass();
        });
        }
      });
    }

