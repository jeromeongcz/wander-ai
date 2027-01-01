let context, buffer, source;
const dbName = 'wander-studio-media';
function database() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('media');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function stored(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('media', mode);
    const req = operation(tx.objectStore('media'));
    let result;
    if (req) req.onsuccess = () => { result = req.result; };
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
function ctx() { return context ||= new AudioContext(); }
export async function loadAudio(id) {
  stopAudio(); buffer = null;
  try {
    const item = await stored('readonly', s => s.get('track-' + id));
    if (item) { buffer = await ctx().decodeAudioData(await item.blob.arrayBuffer()); return item.name; }
  } catch { /* Audio is optional. */ }
  return '';
}
export async function setAudio(file, id) {
  const decoded = await ctx().decodeAudioData(await file.arrayBuffer());
  buffer = decoded;
  await stored('readwrite', s => s.put({ blob: file, name: file.name }, 'track-' + id));
  return file.name;
}
export async function clearAudio(id) {
  stopAudio(); buffer = null;
  await stored('readwrite', s => s.delete('track-' + id));
}
export async function copyAudio(fromId, toId) {
  const item = await stored('readonly', s => s.get('track-' + fromId));
  if (item) await stored('readwrite', s => s.put(item, 'track-' + toId));
}
export function stopAudio() {
  if (source) { try { source.stop(); } catch {} source.disconnect(); source = null; }
}
export async function audioDestination() {
  const c = ctx(); await c.resume();
  return c.createMediaStreamDestination();
}
export async function playAudio(offset, destination) {
  stopAudio();
  if (!buffer || offset >= buffer.duration) return;
  const c = ctx(); await c.resume();
  source = c.createBufferSource(); source.buffer = buffer;
  source.connect(c.destination);
  if (destination) source.connect(destination);
  source.start(0, offset);
}
