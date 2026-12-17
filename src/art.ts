import type { Good, Project, Station } from './game';

const egg = `<path fill="#ffeed1" d="M31 6C19 6 10 29 10 39c0 26 44 26 44 0C54 27 42 6 31 6Z"/>
  <path fill="#eaba88" stroke="none" d="M15 45c17 10 32-6 28-25C62 46 34 70 15 45"/>
  <path stroke="#fff" fill="none" stroke-width="6" d="M21 31q2-8 6-11"/>`;
const coin = `<circle fill="#e88a10" cx="32" cy="34" r="26"/><circle fill="#ffdb39" cx="32" cy="30" r="25"/>
  <path fill="none" stroke="#fff9a6" stroke-width="4" d="M11 31A21 21 0 0 1 31 9"/>
  <circle fill="#ffa616" stroke="#d07c05" cx="32" cy="31" r="17"/>
  <path fill="#fff377" stroke="#e2880e" d="m32 15 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z"/>`;
const clover = `<path fill="none" stroke="#357333" stroke-width="6" d="M32 31Q35 50 49 58"/>
  ${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 31 30)">
  <path fill="#69c747" stroke="#225e3a" d="M31 32C-8 10 22-7 31 7 42-6 65 10 31 32Z"/>
  <path fill="#aff361" stroke="none" d="M30 27Q11 14 20 8q8-4 10 7Z"/></g>`).join('')}
  <circle cx="31" cy="30" r="6" fill="#ffcf2f" stroke="#605323"/>`;

function portrait(who: string) {
  const pip = who === 'Pip', bea = who === 'Bea';
  const coat = pip ? '#297a9a' : bea ? '#59a650' : '#fffbdf';
  const hair = pip ? '#6d3d29' : bea ? '#c35a25' : '#653a29';
  const skin = pip ? '#ffbf83' : bea ? '#995831' : '#f5ad72';
  return `<circle fill="${pip ? '#91d7e1' : bea ? '#fcd65f' : '#a7db82'}" stroke="#f8ce70" cx="32" cy="32" r="30"/>
  <path fill="${coat}" d="M10 55Q14 43 32 44q22 1 23 11-21 16-45 0"/>
  <circle fill="${hair}" cx="32" cy="30" r="22"/>
  ${bea ? `<circle fill="${hair}" cx="12" cy="44" r="9"/><circle fill="${hair}" cx="52" cy="44" r="9"/>` : ''}
  <path fill="${skin}" d="M15 29Q6 25 9 37q1 4 7 3C21 58 46 57 50 40q7 0 7-7-1-7-7-4L47 16H18Z"/>
  <path fill="${hair}" d="M13 31Q24 28 27 19q4 6 24 11l-3-17-34 1Z"/>
  ${[24, 41].map(x => `<ellipse fill="#38291f" cx="${x}" cy="34" rx="2.25" ry="3.7" stroke="none"/><circle cx="${x + .45}" cy="32.6" r=".93" stroke="none" fill="#fff"/>
    <ellipse fill="#fb7755" opacity=".72" stroke="none" cx="${x < 30 ? 20 : 45}" cy="40" rx="4" ry="2.5"/>`).join('')}
  <path fill="none" d="M28 43q4 5 9-1"/>
  ${pip ? `<path fill="#247397" d="M11 23C-3 7 26 4 38 4q23 0 17 17Z"/><path fill="#163b58" d="M11 20q25-7 43 0-8 9-26 4l-16 2Z"/>
  <circle fill="#ffd14e" cx="34" cy="13" r="5"/><path fill="#e95032" d="M24 51l14 3-6 8Z"/>`
    : bea ? `<path fill="#f2a533" d="M13 19Q17-1 37 3q14 1 15 16"/><path fill="#e95a43" d="M12 14q23 1 40-3l1 8-42 4Z"/>
      <path fill="#ffda63" d="M3 20Q9 14 53 16q18 2 3 8-52 6-53-4Z"/><circle fill="#fff6d3" cx="49" cy="13" r="7"/><circle fill="#ff9d22" cx="49" cy="13" r="3"/>`
    : `<path fill="#fffbee" d="M14 23V18Q-2 3 21 5q10-10 21 0 23-2 10 15l-1 5q-10-5-37-2Z"/>
      <path fill="${hair}" d="M32 42Q22 38 19 46q7 4 13-1 9 5 14 0-3-7-14-3Z"/>`}`;
}

const drawings = {
  furniture: `<path fill="#d77d39" d="M11 8q9-8 35 0v28l9 3v17h-7V45l-11 4v11h-7V49l-13-6v12h-7Z"/>
    <path fill="#ffd281" d="M17 12q11-4 23 0v16l-23 2Z"/><path fill="#f6b353" d="m10 34 33-3 13 8-24 7-22-7Z"/>
    <path fill="none" d="M24 11v17m9-17v17"/>`,
  fish: `<path fill="#68b6d4" d="M47 27 61 14l-3 17 3 17-15-12C36 52 11 50 3 32q12-23 44-5Z"/>
    <path fill="#297b97" d="M18 19Q29 2 42 13l-4 8M20 46l14 7 3-10"/>
    <path fill="#d4f5ec" d="M7 37q17 6 39-4-8 21-39 4Z"/><circle fill="#173e53" cx="16" cy="29" r="3"/>
    <path stroke="#2b6381" fill="none" d="M24 22q6 11-1 18m9-14q6 4-1 8m8-7q6 4-1 7"/>`,
  iron: `<path fill="#73929e" d="m3 42 8-18 22-9 18 3 10 19-27 14Z"/><path fill="#e2f3ee" d="m11 24 22-10 18 3-23 11Z"/>
    <path fill="#aec9d0" d="m28 28 23-11 10 20-27 14Z"/><path d="m39 31 10-6m-5 11 9-5" stroke="#e9feff"/>`,
  syrup: `<path fill="#a95420" d="M21 8h21v10l10 8 3 26q-13 13-45 3l2-28 9-7Z"/><path fill="#ffbf46" d="M12 28q17 6 39 0l2 21q-21 6-42 1Z"/>
    <path fill="#e65327" stroke="none" d="m32 30 4 6 8-2-5 8 3 3-9-1v5h-3v-5l-8 1 2-4-5-7 9 2Z"/>
    <rect x="18" y="4" width="27" height="9" rx="3" fill="#e44629"/>`,
  cloth: `<path fill="#b889d9" d="M6 45V17q3-14 20-8l31 9v34q-8 9-24 4Z"/>
    <path fill="#e5b0dd" d="M6 17Q3 3 24 7l28 8q14 5 4 15L18 19Z"/>
    <path fill="#733d80" d="M39 31c-9-22 27-23 18-3l-5 2q6-12-5-6l1 7Z"/>
    <path stroke="#fff1a7" fill="none" stroke-width="5" d="m13 22 1 20m12-15v21"/>`,
  chowder: `<path fill="#387fa3" d="M4 29q7 28 28 28 23 0 28-28Z"/><ellipse cx="32" cy="28" rx="28" ry="10" fill="#ffe29e"/>
    <path stroke="#fff9ec" fill="none" stroke-width="4" d="M17 43q12 10 30 1M27 18Q14 10 28 4m10 12q-7-5 0-11"/>
    <path stroke="#799538" d="m15 27 6-1m14 5 7-3"/><path stroke="#f67a21" d="m25 28 6-1m10-4h5"/>`,
  tools: `<g transform="rotate(38 32 32)"><rect x="26" y="14" width="12" height="49" rx="4" fill="#d48038"/>
    <path fill="#95b8c9" d="M9 24Q10 5 34 6h18v15H31l-6-5Z"/><path stroke="#efffff" d="M28 11h19"/></g>
    <path fill="#f69f24" d="m9 7 12 8-3 7-12-9Zm13 17 11 8-4 5-13-13Z"/><path fill="#e04534" d="M28 37q1-9 10-8l21 20-9 10Z"/>`,
  waffles: `<path fill="#cf7226" d="m3 34 30-20 28 13-4 13L28 56 3 43Z"/>
    <path fill="#ffc346" d="M3 34 34 9l27 16-33 22Z"/><path fill="none" stroke="#be621c" d="m12 28 24 12M19 21l23 14M27 15l22 15M12 37l29-23M20 41l29-22"/>
    <path fill="#fff197" d="m22 22 10-8 11 5-9 10Z"/>`,
  lantern: `<path fill="none" stroke-width="4" d="M22 16C18-2 47-2 42 16"/><path fill="#34746a" d="M10 23 23 12h17l13 11-6 26 5 7-42 2 6-10Z"/>
    <path fill="#ffcf36" d="M17 25h30l-4 21H21Z"/><path fill="#fff5b1" d="M34 27q-17 14-2 17 10-1 2-17Z"/>
    <path stroke="#96d7a0" d="M23 52h19"/>`,
  atlas: `<path fill="#ffd281" d="m3 15 19-9 19 9 20-9v44l-20 8-19-9-19 8Z"/>
    <path fill="#a6ce65" d="M5 18 21 9l18 10v13l-13 9-10-2-11 7Z"/>
    <path fill="#6bcedd" stroke="#237f98" d="M4 35q15-19 27-12t27 3v10q-20-1-30-7T4 45Z"/>
    <path stroke="#955931" fill="none" d="M22 6v43m19-34v43"/>
    <path fill="#ed5233" d="M44 40C40 34 31 24 31 16 31-1 57-2 57 16q0 10-13 24Z"/>
    <circle cx="44" cy="15" r="5.5" fill="#fff4c7"/>`,
  lock: `<path fill="none" stroke="#4c493e" stroke-width="8" d="M18 29V17C18 0 46 0 46 17v12"/>
    <rect fill="#ffcb57" x="9" y="23" rx="6" width="46" height="34"/><path d="M32 38v10" stroke-width="7"/><circle cx="32" cy="36" r="5"/>`,
  wheat: `<g transform="rotate(32 32 32)" fill="#ffce25" stroke="#965215">
    <path fill="none" stroke-width="5" d="M31 61V14"/>
    <path fill="#96cc39" stroke="#47682b" d="M31 58Q8 56 8 38q21 4 23 20m1-4q8-20 22-20-1 18-22 20"/>
    ${[0, 12, 24].map(y => `<path transform="translate(0 ${y})" d="M31 24Q14 23 16 7q16 5 15 17m1 0Q49 23 47 7 32 12 32 24Z"/>`).join('')}
    <path fill="#fff180" d="M32 17Q23 8 32 0q9 8 0 17Z"/></g>`,
  carrot: `<path fill="#82ce3b" stroke="#39642a" d="M34 24Q20 5 31 4q8-1 9 11Q44-2 53 4q8 5-5 14 17-2 14 8-5 8-22 3Z"/>
    <path fill="#ff841b" d="M7 57Q11 36 23 19q9-9 22 2t-1 20Q27 54 10 60Z"/>
    <path fill="#ffb837" stroke="none" d="M11 53q14-42 27-32-7 4-27 32"/>
    <path stroke="#b65317" fill="none" d="m21 25 8 5m5 5 8 6M14 43l6 3"/>`,
  berry: `<path fill="#ed304f" d="M8 29Q12 12 32 17q23-4 24 13 1 13-20 29C26 65 6 39 8 29Z"/>
    <path fill="#ff6471" stroke="none" d="M16 22q-10 15 8 25-4-17 14-24Z"/>
    <path fill="#7fcc36" stroke="#34582f" d="M32 17Q22 3 9 11l10 7-13 8 19-1 5 9 8-10 17 4-9-11 9-5q-10-5-19 2l5-10-7-1Z"/>
    <path stroke="#ffdf81" stroke-width="3.7" d="M20 33v2m11 6v2m12-10v2M32 51v1"/>`,
  egg, coins: coin, clover,
  flour: `<path fill="#ffedbc" d="m20 18-6-11 29-3-2 15q15 12 14 31-4 12-26 10Q7 60 9 48q-1-17 11-30Z"/>
    <path fill="#f6b66a" d="M18 13h25v7H17Z"/><path fill="#ca7343" d="M19 30q14-4 26-1v20l-26 2Z"/>
    <path stroke="#fff6a9" stroke-width="3" d="M32 47V32m-5 5 5 5 6-6"/>`,
  milk: `<path fill="#e7f9ff" d="M22 9h19v13q11 7 10 15v17q-2 9-39 3V36q1-9 10-14Z"/>
    <path fill="#68c9df" d="M13 36q15 6 37 0v15q-23 5-37 1Z"/>
    <rect x="19" y="4" width="25" height="9" rx="3" fill="#ec543f"/><path stroke="#fff" stroke-width="4" d="M30 17v9"/>`,
  bread: `<path fill="#d8832b" d="m4 37Q2 19 28 11q25-8 32 13 6 21-23 28Q6 61 4 37Z"/>
    <path fill="#ffb641" stroke="none" d="M8 36Q6 22 30 14q23-7 26 8-3 12-21 17T8 36"/>
    <path d="m17 20 6 10m5-16 7 10m6-13 6 9" stroke-linecap="round" stroke="#ffed9b" stroke-width="6"/>`,
  cake: `<path fill="#ffa74b" d="M5 32 54 14l4 33L6 58Z"/><path fill="#fff0d2" d="M5 39 57 27v10L5 48Z"/>
    <path fill="#fff" d="M5 32 39 12q17 0 19 13L5 39Z"/><path fill="#e9364e" d="M29 15Q30 6 42 7q12 10-3 17-7 0-10-9Z"/>
    <path fill="#6ebb34" d="m36 9 4-7 3 4 7-1-5 7Z"/>`,
  wood: `<g transform="rotate(-21 32 32)">${[0, 13, 26].map((v, i) => `<g transform="translate(${i % 2 ? 4 : -1} ${v})">
    <rect x="7" y="9" width="46" height="17" fill="#bd7038" rx="6"/><ellipse fill="#ffce77" cx="49" cy="17" rx="8" ry="8"/>
    <path stroke="#8e5227" fill="none" d="M19 14h15m-3 6h7m13-3q-5-6-5 1 2 4 6 0"/></g>`).join('')}</g>`,
  tickets: `<g transform="rotate(-23 32 32)"><path fill="#ff8460" d="M4 13h56v12q-11 7 0 14v12H4V39q11-7 0-14Z"/>
    <path fill="#ffe3a7" stroke="#af4b27" d="M13 18h37v28H13Z"/><path fill="#fc7431" stroke="#c14b21" d="m29 21 4 7 8 1-6 6 1 7-7-4-7 4 1-8-5-5 8-1Z"/>
    <path fill="none" stroke-dasharray="3 4" d="M45 14v36"/></g>`,
  barn: `<path fill="#e64635" d="M8 25 17 11 32 6l17 7 8 14v30H8Z"/><path fill="#2b6371" d="m2 28 9-19L32 2l21 8 9 18-6 4-9-17-15-5-15 5-8 17Z"/>
    <path fill="#922c2b" stroke="#fff6d9" stroke-width="4" d="M19 57V33h26v24Zm0-24 26 24M19 57l26-24"/>
    <path fill="#338b9b" stroke="#ffe4a6" d="M26 16h12v10H26Z"/><path stroke="#ffefb7" d="M10 29h44"/>`,
  orders: `<g transform="rotate(9 32 32)"><rect x="10" y="8" width="44" height="53" rx="6" fill="#ad5c27"/>
    <rect x="15" y="10" width="36" height="45" rx="4" fill="#fff5cb"/>
    <path fill="#f9b92c" d="M22 15V7h6q4-11 9 0h6v8Z"/>
    <path fill="none" stroke="#ad7e47" stroke-width="3" d="M21 23h22M21 29h15M21 35h10"/>
    <circle cx="44" cy="44" r="14" fill="#6dc338"/><path fill="none" stroke="#fff" stroke-width="5" d="m37 44 5 5 10-11"/></g>`,
  make: `<path fill="#ffedb2" d="M14 59 22 18h20l8 41Z"/><path fill="#d14733" d="M13 22 32 3l19 19Z"/>
    <path fill="#3c786f" d="M26 59V46q6-8 12 0v13Z"/>
    ${[35,125,215,305].map(a => `<path fill="#ffe499" transform="rotate(${a} 32 28)" d="M31 28V2h9v20h-7v6Z"/>`).join('')}
    <circle fill="#fcaf31" cx="32" cy="28" r="6"/>`,
  build: `<path fill="#fbcd75" d="M5 31 23 14l22 16v28H5Z"/><path fill="#e74630" d="M1 29 24 8l24 20-5 7-19-15L6 36Z"/>
    <path d="M13 56V39h12v17" fill="#587e87"/><g transform="rotate(28 43 32)">
    <rect fill="#b66529" x="39" y="18" width="10" height="42" rx="4"/>
    <path fill="#adc6ce" d="M24 21q2-15 18-15h15v15H44l-7-6Z"/><path stroke="#f4ffff" d="M40 10h13"/></g>`,
  train: `<path fill="#163f5e" d="M6 35h50v17H6Z"/><path fill="#ee503c" d="M9 15h25v29H9Z"/>
    <path fill="#63cee0" d="M14 20h13v13H14Z"/><path fill="#225469" d="M5 10h31v7H5Zm37 6h10l-2 12h-6Z"/>
    <path fill="#ffae24" d="M33 27h19q8 1 6 16H33Z"/><path stroke="#c6462a" stroke-width="5" d="M7 45h50"/>
    <path fill="#ffcf33" d="M40 12h15v6H40Z"/>
    ${[18,44].map(x=>`<circle fill="#2b4652" cx="${x}" cy="51" r="10"/><circle fill="#ffca42" cx="${x}" cy="51" r="5"/>`).join('')}
    <path stroke="#e6d5b9" stroke-width="4" d="M19 52h26"/>`,
  gear: `<path fill="#f8efce" d="M25 4h14l2 8 6 2 7-3 7 12-7 6v6l7 6-7 12-8-4-5 3-2 8H25l-2-8-6-3-7 4-7-12 7-6v-6l-7-6 7-12 8 3 5-2Z"/>
    <circle fill="#439a91" cx="32" cy="32" r="11"/>`,
  basket: `<path fill="none" stroke="#704129" stroke-width="7" d="M15 35C10-2 52-2 49 35"/>
    <path fill="#8ed138" d="M27 35Q3 27 4 11q21 0 23 24Z"/><circle fill="#ff5639" cx="36" cy="26" r="12"/><circle fill="#ffbf29" cx="48" cy="30" r="10"/>
    <path fill="#d89036" d="M6 34h52l-7 23H13Z"/><path stroke="#8d5927" stroke-width="3" d="m18 35 4 20m10-20v20m14-20-4 20"/>
    <rect x="3" y="30" width="58" height="9" rx="4" fill="#ffd471"/>`,
  sow: `<path fill="#be7534" d="M5 44q23-11 54 0v10H5Z"/>
    <path fill="none" stroke="#387837" stroke-width="5" d="M32 45V23"/>
    <path fill="#a3d935" stroke="#33602b" d="M32 32Q7 32 4 10q24-1 28 22M32 27Q34 4 60 6 57 28 32 27"/>`,
  water: `<path fill="#45c5f1" d="M32 3Q25 14 14 33C0 67 64 67 50 33Z"/><path d="M20 38q-1 6 6 9" stroke="white" fill="none" stroke-width="5"/>`,
  fair: `<path fill="#e74d30" d="M32 4v13l17-7Z"/><path fill="#ffca43" d="M6 35 32 16l26 19v24H6Z"/>
    <path fill="#e85340" d="M5 34 32 15 18 36v23H6Zm54 0L32 15l14 21v23h12Z"/><path fill="#714537" d="M23 59l9-24 10 24Z"/>`,
  cottage: `<path fill="#ffdf95" d="M10 30 32 9l22 21v27H10Z"/><path fill="#477bb1" d="M3 28 32 3l29 25-6 7-23-20L9 35Z"/>
    <path fill="#b95837" d="M21 57V38h15v19Z"/><path fill="#70c9cb" d="M36 30h12v12H36Z"/>`,
  sun: `<path fill="#ffd432" d="m32 2 6 13 15-5-4 15 13 7-13 6 4 15-15-4-6 13-7-13-15 4 5-15-13-6 13-7-5-15 15 5Z"/>
    <circle cx="32" cy="32" r="15" fill="#ffb42f"/>`,
  check: `<path fill="none" stroke="currentColor" stroke-width="9" d="m12 32 14 15 27-32"/>`,
  close: `<path stroke="currentColor" stroke-width="9" d="m15 15 34 34m0-34L15 49"/>`,
  minus: `<path stroke="currentColor" stroke-width="8" d="M11 32h42"/>`,
  plus: `<path stroke="currentColor" stroke-width="8" d="M11 32h42M32 11v42"/>`,
  home: `<path fill="none" stroke="currentColor" stroke-width="5" d="M24 10h-9q-5 0-5 6v8m30-14h9q5 0 5 6v8m-44 16v9q0 5 6 5h8m30-14v9q0 5-6 5h-8"/><circle fill="currentColor" stroke="none" cx="32" cy="32" r="9"/>`,
  arrow: `<path stroke="currentColor" stroke-width="8" fill="none" d="m23 13 20 19-20 19"/>`,
  star: `<path fill="#ffdf3e" d="m32 4 9 17 19 4-14 14 2 20-16-10-18 9 3-20L4 24l19-3Z"/>`,
  Pip: portrait('Pip'), Bea: portrait('Bea'), Otto: portrait('Otto')
};

export type Icon = keyof typeof drawings;
export const projectArt: Record<Project | Station, Icon> = {
  bakery: 'bread', dairy: 'milk', cottage: 'cottage', fields: 'sow', fair: 'fair', coop: 'egg', mill: 'make',
  kitchen: 'chowder', forge: 'tools'
};

export const sprites = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="sprites" aria-hidden="true">
  <defs>${Object.entries(drawings).map(([name, data]) =>
    `<symbol id="i-${name}" viewBox="0 0 64 64"><g stroke="#613a22" stroke-width="2.55" stroke-linejoin="round" stroke-linecap="round">${data}</g></symbol>`).join('')}</defs></svg>`;

export function icon(name: Icon | Good, extra = '') {
  return `<svg class="icon ${extra}" aria-hidden="true" viewBox="0 0 64 64"><use href="#i-${name}"/></svg>`;
}

export function die(n: number) {
  const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][n - 1];
  return `<svg viewBox="0 0 50 50" class="die" role="img" aria-label="${n} stops">
    <rect x="2" y="2" width="46" height="46" rx="10" fill="#fffae1" stroke="#714023" stroke-width="3"/>
    ${pips.map(p => `<circle cx="${13 + p % 3 * 12}" cy="${13 + Math.floor(p / 3) * 12}" r="4" fill="#254954"/>`).join('')}</svg>`;
}
