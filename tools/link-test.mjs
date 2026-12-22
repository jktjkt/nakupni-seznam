// Prints a message with links in various formats, to see which ones a messaging app recognizes up to the END. Run: node tools/link-test.mjs
const base = 'https://nakup.kundratovi.cz/';
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
let seed = 1;
const data = length => Array.from({ length }, () => alphabet[(seed = seed * 48271 % 2147483647) % 62]).join('') + 'END';
const links = { A: '#t' + data(200), B: '#t' + data(400), C: '#t' + data(800), D: '#t=' + data(200), E: '?t=' + data(400) };
console.log(Object.entries(links).map(([name, rest]) => name + ':\n' + base + rest).join('\n\n'));
