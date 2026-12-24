// Išorinės Authentik (bendro kondev SSO) vietos: registracija ir paskyros nustatymai.
// REGISTRACIJA LAIKINAI UŽDARYTA (2026-12-24). Vienintelis jungiklis: false = mygtukai veda į
// pranešimą, o prisijungti gali tik jau turintys paskyrą dienoraštyje. Įjungti vėl - true.
export const REGISTRATION_OPEN: boolean = false;
export const REGISTRATION_CLOSED_PATH = "/registracija";
export const ENROLL_URL = REGISTRATION_OPEN
  ? "https://auth.kondev.app/if/flow/enroll/"
  : REGISTRATION_CLOSED_PATH;
export const ACCOUNT_URL = "https://auth.kondev.app/if/user/#/settings";
