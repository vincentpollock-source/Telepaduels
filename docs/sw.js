const CACHE_NAME = 'telepaduels-v74';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png?v=9',
  './icons/icon-512.png?v=9',
  './assets/welcome-desktop.jpg',
  './assets/welcome-mobile.jpg',
  './board-bg.jpg',
  './assets/art/plat_forge_core_obliteration_beam.png',
  './assets/art/plat_forge_core_point_defense.png',
  './assets/art/plat_forge_core_retaliatory_judgement.png',
  './assets/art/plat_forge_core_cataclysm_core.png',
  './assets/art/plat_forge_core_focal_flare.png',
  './assets/art/plat_forge_core_refracted_lance.png',
  './assets/art/plat_forge_core_phase_barrage.png',
  './assets/art/plat_forge_core_relay_echo.png',
  './assets/art/plat_forge_core_static_discharge.png',
  './assets/art/plat_forge_core_terrifying_presence.png',
  './assets/art/plat_forge_core_shrapnel_mortar.png',
  './assets/art/plat_forge_core_chain_spark.png',
  './assets/art/plat_forge_core_energy_tap.png',
  './assets/art/plat_forge_core_sunder_plating.png',
  './assets/art/plat_forge_core_polarity_eject.png',
  './assets/art/plat_forge_core_gyro_sweep.png',
  './assets/art/plat_forge_core_aegis_overdrive.png',
  './assets/art/plat_forge_core_heavy_plating.png',
  './assets/art/plat_forge_core_reactive_plating.png',
  './assets/art/plat_forge_core_tether_wall.png',
  './assets/art/plat_forge_core_aegis_bastion.png',
  './assets/art/plat_forge_core_signal_dampener.png',
  './assets/art/plat_forge_core_nanite_mend.png',
  './assets/art/plat_forge_core_refraction_catch.png',
  './assets/art/plat_forge_core_gravitic_anchor.png',
  './assets/art/plat_forge_core_recoil_slide.png',
  './assets/art/plat_forge_core_blitz_maneuver.png',
  './assets/art/plat_forge_core_spatial_phase.png',
  './assets/art/plat_forge_core_kinetic_siphon.png',
  './assets/art/plat_forge_core_ley_anchor.png',
  './assets/art/plat_forge_core_overcharge_dash.png',
  './assets/art/plat_forge_core_psychic_relay.png',
  './assets/art/plat_forge_core_forward_bay.png',
  './assets/art/plat_forge_core_hangar_launch.png',
  './assets/art/plat_forge_core_tractor_surge.png',
  './assets/art/plat_forge_core_conduit_boost.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return (await caches.match('./index.html')) || (await caches.match('./'));
        }
        return Response.error();
      })
  );
});
