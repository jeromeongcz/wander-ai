import { createStage } from './stage.js';
import { ACTIONS, CAMERAS, STORAGE_KEY, sampleProject, validateProject, sceneAt, sceneStart, totalDuration, formatTime, makeDirectorPrompt } from './project.js';
import { icon } from './icons.js';
import { loadAudio, setAudio, clearAudio, copyAudio, playAudio, stopAudio, audioDestination } from './audio.js';

const app = document.querySelector('#app');
const canvas = document.createElement('canvas');
canvas.setAttribute('aria-label', 'Three-dimensional cartoon preview');
let stage, stageError = '';
try { stage = createStage(canvas); } catch (error) { stageError = 'WebGL is unavailable. Enable hardware acceleration and reload.'; console.error(error); }
let project;
try { project = validateProject(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch { project = sampleProject(); }
const LIBRARY_KEY = 'wander-studio-library-v1', ACTIVE_KEY = 'wander-studio-active-v1';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
let library = [], activeId;
try {
  library = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]').filter(item => {
    try { validateProject(item.project); return typeof item.id === 'string'; } catch { return false; }
  });
  activeId = localStorage.getItem(ACTIVE_KEY);
} catch {}
activeId ||= newId();
let page = 'produce', time = 0, playing = false, last = 0, audioName = '', recording = false, toastTimer;
let planning = false, pendingPlan = null, savingDraft = false;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const btn = (action, label, ico, cls = '') => `<button type="button" class="${cls}" data-action="${action}">${ico ? icon(ico, 17) : ''}<span>${label}</span></button>`;
const options = (list, selected) => list.map(v => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(v[0].toUpperCase() + v.slice(1))}</option>`).join('');
function save() {
  try {
    const index = library.findIndex(item => item.id === activeId);
    const item = { ...library[index], id: activeId, project: structuredClone(project) };
    if (index < 0) library.push(item); else library[index] = item;
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    localStorage.setItem(ACTIVE_KEY, activeId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch { toast('Could not save to browser storage. Download project JSON to keep a copy.'); }
}
function toast(message) {
  let el = document.querySelector('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3500);
}
const steps = [['story', 'book', 'Story', 'Premise & script'], ['produce', 'film', 'Produce', 'Scenes & direction'], ['review', 'export', 'Review & export', 'Finish your cartoon']];
function shell(content) {
  return `<header class="topbar">
    <div class="brand"><div class="brandmark">${icon('spark', 24)}</div><div><strong>Wander</strong><span>STUDIO</span></div></div>
    <div class="topmeta"><span class="save-dot"></span> Saved locally</div>
    <div class="header-actions">${btn('save-draft', 'Save as draft', 'folder', 'secondary')}${btn('review', 'Review & export', 'export', 'primary top-export')}</div>
  </header>
  <div class="layout">
    <aside class="sidebar">
      <div class="side-label">WORKSPACE</div>
      <nav aria-label="Production workflow">${steps.map(([id, ico, title, sub], i) => `<button class="nav-item ${page === id ? 'active' : ''}" data-action="page-${id}" ${page === id ? 'aria-current="page"' : ''}>
        <span class="nav-icon">${icon(ico)}</span><span class="nav-text"><strong>${title}</strong><small>${sub}</small></span><span class="step-num">0${i + 1}</span></button>`).join('')}</nav>
      <div class="side-project"><div class="side-label">CURRENT PROJECT</div><div class="project-mini">${icon('folder', 19)}<span>${esc(project.title)}</span></div>
      <div class="project-meta">${formatTime(totalDuration(project))} · ${esc(project.aspect)}</div>
      ${library.length > 1 ? `<select data-library aria-label="Open saved project">${library.map(item => `<option value="${esc(item.id)}" ${item.id === activeId ? 'selected' : ''}>${esc(item.project.title)}${item.kind === 'draft' ? ' · Draft ' + esc(new Date(item.savedAt).toLocaleString()) : ''}</option>`).join('')}</select>` : ''}
      ${btn('new-project', 'New project', 'plus', 'quiet')}</div>
      <div class="side-bottom">Wander Studio <span>v0.1</span></div>
    </aside>
    <main>${content}</main>
  </div>
  <input type="file" id="project-file" accept=".json,application/json" hidden />
  <input type="file" id="audio-file" accept="audio/*" hidden />`;
}
function heading(kicker, title, subtitle) {
  return `<div class="heading"><div class="eyebrow">${kicker}</div><h1>${esc(title)}</h1><p>${subtitle}</p></div>`;
}
function preview() {
  return `<div class="preview-card">
    <div class="card-head"><div class="card-title">${icon('film', 18)} Preview</div><span class="pill">${icon('cube', 14)} Three.js</span></div>
    <div class="stage-wrap ${project.aspect === '9:16' ? 'portrait' : ''}"><div class="canvas-slot"><div class="preview-caption"></div></div>${stageError ? `<div class="stage-error">${stageError}</div>` : ''}</div>
    <div class="transport">
      <button class="icon-btn" data-action="restart" title="Restart" aria-label="Restart">${icon('back', 18)}</button>
      <button class="play-btn" data-action="play" aria-label="Play or pause preview">${icon(playing ? 'pause' : 'play', 19)}</button>
      <span class="timecode" id="current-time">${formatTime(time)}</span>
      <input id="scrub" aria-label="Preview position" type="range" min="0" max="${totalDuration(project)}" step=".05" value="${time}" />
      <span class="timecode muted">${formatTime(totalDuration(project))}</span>
    </div>
  </div>`;
}
function timeline() {
  const current = sceneAt(project, time).index;
  return `<section class="timeline"><div class="section-head"><div><div class="card-title">${icon('film', 18)} Scene timeline</div><p>Select a scene to adjust its performance.</p></div>${btn('add-scene', 'Add scene', 'plus', 'secondary compact')}</div>
    <div class="scene-list">${project.scenes.map((s, i) => `<button class="scene-tile ${i === current ? 'selected' : ''}" data-scene="${i}">
      <div class="tile-top"><span>SCENE ${String(i + 1).padStart(2, '0')}</span><span>${s.duration}s</span></div>
      <strong>${esc(s.title)}</strong><small>${esc(s.camera)} · ${esc(s.action)}</small></button>`).join('')}</div></section>`;
}
function inspector() {
  const { scene, index } = sceneAt(project, time);
  return `<section class="inspector"><div class="section-head"><div class="card-title">${icon('sliders', 18)} Scene controls</div></div>
    <div class="inspector-body"><div class="eyebrow">SCENE ${String(index + 1).padStart(2, '0')}</div>
    <label>Scene name<input data-field="title" value="${esc(scene.title)}" maxlength="120" /></label>
    <label>Character action<select data-field="action">${options(ACTIONS, scene.action)}</select></label>
    <label>Camera framing<select data-field="camera">${options(CAMERAS, scene.camera)}</select></label>
    <label>Set<select data-field="setting"><option value="living-room" ${scene.setting !== 'family-drama' ? 'selected' : ''}>Movie room</option><option value="family-drama" ${scene.setting === 'family-drama' ? 'selected' : ''}>Family drama</option></select></label>
    ${scene.setting === 'family-drama' ? `<label>Notebook<select data-field="prop">${options(['none','hidden','reveal','writing'], scene.prop || 'none')}</select></label>
      <label>Daughter's emotion<select data-field="emotion">${options(['neutral','worried','sad','relieved'], scene.emotion || 'neutral')}</select></label>
      <label>Mother's emotion<select data-field="secondaryEmotion">${options(['neutral','worried','sad','relieved'], scene.secondaryEmotion || 'neutral')}</select></label>` : ''}
    <label>Characters<select data-field="cast"><option value="1" ${scene.cast !== 2 ? 'selected' : ''}>One</option><option value="2" ${scene.cast === 2 ? 'selected' : ''}>Two</option></select></label>
    ${scene.cast === 2 ? `<label>Speaker<select data-field="speaker">${options(['primary','secondary'], scene.speaker || 'primary')}</select></label>` : ''}
    <label>Duration <span class="unit">seconds</span><input data-field="duration" type="number" min="2" max="30" value="${scene.duration}" /></label>
    <label>Caption <span class="unit">optional</span><textarea data-field="caption" rows="2" placeholder="Text shown in the video">${esc(scene.caption)}</textarea></label>
    <details><summary>Script notes</summary>
    <label>Narration<textarea data-field="narration" rows="3">${esc(scene.narration)}</textarea></label>
    <label>Dialogue<textarea data-field="dialogue" rows="3">${esc(scene.dialogue)}</textarea></label>
    <p class="hint">Script notes are saved in the project. Add a recorded audio track in Review & export.</p></details>
    ${btn('delete-scene', 'Remove scene', 'trash', 'quiet')}</div></section>`;
}
function producePage() {
  return heading('PRODUCTION / 02', project.title, 'Direct the performance and preview your cartoon in real time.') +
    `<div class="production-grid"><div class="primary-column">${preview()}${timeline()}</div>${inspector()}</div>`;
}
function storyPage() {
  return heading('CREATIVE STUDIO / 01', 'Story setup', 'Define your premise and prepare a scene plan for the studio.') +
    `<div class="story-grid"><section class="panel"><div class="card-title">${icon('book', 18)} Project details</div>
    <div class="form-body">
      <label>Project title<input data-project="title" value="${esc(project.title)}" maxlength="120" /></label>
      <label>Story premise<textarea data-project="premise" rows="5">${esc(project.premise)}</textarea></label>
      <div class="form-row"><label>Language<input data-project="language" value="${esc(project.language)}" /></label>
      <label>Aspect ratio<select data-project="aspect">${['16:9','9:16'].map(v => `<option ${v === project.aspect ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <label>Narrator preference<input data-project="voice" value="${esc(project.voice)}" /></label>
      <label>Target duration<select data-duration-mode><option value="auto" ${project.targetDuration == null ? 'selected' : ''}>AI decide</option><option value="custom" ${project.targetDuration != null ? 'selected' : ''}>Set duration</option></select></label>
      ${project.targetDuration != null ? `<label>Duration <span class="unit">seconds</span><input data-project="targetDuration" type="number" min="2" max="900" value="${project.targetDuration}" /></label>` : '<p class="hint">The AI chooses the total length based on the story and pacing.</p>'}
      ${btn('page-produce', 'Continue to production', 'film', 'primary')}
    </div></section>
    <section class="panel"><div class="card-title">${icon('spark', 18)} AI scene planning</div><div class="form-body">
    <p>Generate a scene plan with your local Codex CLI, then review it before replacing the timeline.</p>
    <p class="hint">This prototype supports up to two seated characters, a living room, a TV, popcorn, and five actions.</p>
    ${btn('generate-plan', planning ? 'Generating plan…' : 'Generate with Codex', 'spark', 'primary')}
    ${pendingPlan ? `<div class="hint">Proposed plan · ${pendingPlan.scenes.length} scenes · ${formatTime(totalDuration(pendingPlan))}</div>
      <details><summary>Review proposed scenes</summary><ol class="proposal-list">${pendingPlan.scenes.map(s => `<li><strong>${esc(s.title)}</strong> · ${s.duration}s · ${esc(s.action)}<p>${esc(s.narration || s.dialogue)}</p></li>`).join('')}</ol></details>
      ${btn('apply-plan', 'Replace timeline with plan', 'check', 'secondary')}${btn('dismiss-plan', 'Discard proposal', null, 'quiet')}` : ''}
    <p class="hint">Alternatively, copy the prompt into ChatGPT and import the returned JSON.</p>
    ${btn('copy-prompt', 'Copy director prompt', 'copy', 'secondary')}
    ${btn('import', 'Import scene plan', 'upload', 'secondary')}
    ${btn('save-json', 'Download project JSON', 'export', 'quiet')}
    </div></section>
    ${library.some(item => item.kind === 'draft') ? `<section class="panel"><div class="card-title">${icon('folder', 18)} Saved drafts</div><div class="form-body">
      ${library.filter(item => item.kind === 'draft').slice().reverse().map(item => `<button class="secondary draft-entry" data-draft="${esc(item.id)}"><strong>${esc(item.project.title)}</strong><small>${esc(new Date(item.savedAt).toLocaleString())}</small></button>`).join('')}
    </div></section>` : ''}</div>`;
}
function reviewPage() {
  return heading('FINISHING / 03', 'Review & export', 'Watch the full sequence and export a browser-rendered video.') +
    `<div class="production-grid"><div class="primary-column">${preview()}${timeline()}</div>
    <section class="inspector"><div class="section-head"><div class="card-title">${icon('export', 18)} Export settings</div></div><div class="inspector-body">
    <div class="detail"><span>Resolution</span><strong>${project.aspect === '9:16' ? '720 × 1280' : '1280 × 720'}</strong></div>
    <div class="detail"><span>Duration</span><strong>${formatTime(totalDuration(project))}</strong></div>
    <div class="detail"><span>Format</span><strong>WebM</strong></div>
    <label>Audio track<span class="audio-name">${esc(audioName || 'No track loaded')}</span></label>
    ${btn('load-audio', 'Add audio file', 'audio', 'secondary')}
    ${audioName ? btn('clear-audio', 'Remove audio', 'trash', 'quiet') : ''}
    <p class="hint">Export records in real time. Keep this tab open until it finishes. Captions are included.</p>
    ${btn('record', recording ? 'Recording…' : 'Export video', 'export', 'primary')}
    ${recording ? btn('cancel-record', 'Cancel export', null, 'quiet') : ''}
    ${btn('save-json', 'Download project JSON', 'export', 'quiet')}
    </div></section></div>`;
}
function renderUI() {
  app.innerHTML = shell(page === 'story' ? storyPage() : page === 'review' ? reviewPage() : producePage());
  document.querySelector('.canvas-slot')?.prepend(canvas);
  draw();
}
function draw() {
  const current = sceneAt(project, time);
  if (stage) stage.render(current.scene, current.progress, time, project.aspect);
  const range = document.querySelector('#scrub'); if (range) range.value = time;
  const label = document.querySelector('#current-time'); if (label) label.textContent = formatTime(time);
  const caption = document.querySelector('.preview-caption'); if (caption) caption.textContent = current.scene.caption;
}

function stop() { playing = false; last = 0; stopAudio(); }
function selectPage(next) { if (recording) return; stop(); page = next; renderUI(); }
function selectScene(index) { stop(); time = sceneStart(project, index); renderUI(); }
function animate(now) {
  if (playing) {
    if (!last) last = now;
    const previous = sceneAt(project, time).index;
    time = Math.min(totalDuration(project), time + (now - last) / 1000); last = now;
    if (time >= totalDuration(project)) {
      stop();
      if (recording && recorder?.state === 'recording') recorder.stop();
      else renderUI();
    } else if (sceneAt(project, time).index !== previous && page !== 'story' && !recording) renderUI();
    draw();
    if (recording) paintExport();
  }
  requestAnimationFrame(animate);
}
function togglePlay() {
  if (recording || page === 'story') return;
  if (playing) { stop(); renderUI(); return; }
  if (time >= totalDuration(project)) time = 0;
  playing = true; last = 0; playAudio(time).catch(() => toast('Audio playback unavailable.'));
  renderUI();
}
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function filename() { return project.title.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '') || 'wander-project'; }
function saveJson() { download(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), filename() + '.json'); }
async function copyPrompt() {
  const prompt = makeDirectorPrompt(project);
  try { await navigator.clipboard.writeText(prompt); toast('Director prompt copied.'); }
  catch {
    const box = document.createElement('textarea'); box.value = prompt; box.className = 'copy-fallback';
    document.body.append(box); box.select();
    const copied = document.execCommand('copy'); box.remove();
    toast(copied ? 'Director prompt copied.' : 'Clipboard unavailable.');
  }
}
let recorder, exportCanvas, exportContext, exportStreams = [], cancelled = false;
function paintExport() {
  if (!exportContext) return;
  const ctx = exportContext, w = exportCanvas.width, h = exportCanvas.height;
  ctx.drawImage(canvas, 0, 0, w, h);
  const caption = sceneAt(project, time).scene.caption.trim();
  if (caption) {
    const size = Math.round(w * .032); ctx.font = '600 ' + size + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const words = caption.split(/\s+/), lines = []; let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > w * .85 && line) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    const shown = lines.slice(-4), lh = size * 1.35, bottom = h * .93;
    ctx.fillStyle = 'rgba(12,15,22,.72)'; ctx.fillRect(w * .05, bottom - shown.length * lh - 10, w * .9, shown.length * lh + 20);
    ctx.fillStyle = '#fff'; shown.forEach((l, i) => ctx.fillText(l, w / 2, bottom - (shown.length - i - .5) * lh));
  }
}
async function recordVideo() {
  if (recording) return;
  if (!stage || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('Video recording is unavailable in this browser.'); return; }
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!mime) { toast('WebM recording is unavailable in this browser.'); return; }
  stop(); time = 0; cancelled = false;
  exportCanvas = document.createElement('canvas');
  exportCanvas.width = project.aspect === '9:16' ? 720 : 1280; exportCanvas.height = project.aspect === '9:16' ? 1280 : 720;
  exportContext = exportCanvas.getContext('2d');
  const stream = exportCanvas.captureStream(30); exportStreams = [stream];
  try {
    let dest;
    if (audioName) { dest = await audioDestination(); exportStreams.push(dest.stream); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); }
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stop(); recording = false; exportStreams.forEach(s => s.getTracks().forEach(t => t.stop())); exportStreams = []; exportContext = null;
      if (!cancelled && chunks.length) { download(new Blob(chunks, { type: 'video/webm' }), filename() + '.webm'); toast('Video exported.'); }
      else toast('Export cancelled.');
      renderUI();
    };
    recorder.onerror = () => { cancelled = true; if (recorder.state !== 'inactive') recorder.stop(); };
    recording = true; draw(); paintExport(); recorder.start(250);
    playing = true; last = 0; await playAudio(0, dest); renderUI();
  } catch (error) {
    stop(); recording = false; exportStreams.forEach(s => s.getTracks().forEach(t => t.stop())); exportContext = null;
    toast('Export failed: ' + error.message); renderUI();
  }
}
function addScene() {
  if (project.scenes.length >= 120 || totalDuration(project) + 5 > 900) { toast('Project scene or duration limit reached.'); return; }
  project.scenes.push({ id: 'scene-' + Date.now(), title: 'New scene', action: 'rest', camera: 'medium', duration: 5, narration: '', dialogue: '', caption: '' });
  save(); selectScene(project.scenes.length - 1);
}
async function switchProject(id, fresh = false) {
  stop(); save();
  if (fresh) {
    activeId = newId();
    project = { ...sampleProject(), title: 'Untitled cartoon', premise: '', targetDuration: null,
      scenes: [{ id: 'opening', title: 'Opening', action: 'watch', camera: 'wide', duration: 5, narration: '', dialogue: '', caption: '' }] };
  } else {
    const item = library.find(entry => entry.id === id);
    if (!item) return;
    activeId = id; project = validateProject(item.project);
  }
  time = 0; audioName = ''; pendingPlan = null; page = fresh ? 'story' : 'produce'; save(); renderUI();
  const selected = activeId;
  const name = await loadAudio(selected);
  if (selected === activeId) { audioName = name; if (page === 'review') renderUI(); }
}
async function saveDraft() {
  if (savingDraft) return;
  savingDraft = true;
  const entry = { id: newId(), kind: 'draft', savedAt: new Date().toISOString(), project: structuredClone(project) };
  const sourceId = activeId;
  try {
    save();
    await copyAudio(sourceId, entry.id);
    const next = [...library, entry];
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
    library = next;
    toast('Draft saved. Open it from Story → Saved drafts.');
    renderUI();
  } catch { toast('Could not save the draft. Check browser storage availability.'); }
  finally { savingDraft = false; }
}
async function generatePlan() {
  if (planning) return;
  const snapshot = JSON.stringify(project);
  planning = true; pendingPlan = null; renderUI();
  try {
    const response = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(project) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Codex planning failed.');
    if (JSON.stringify(project) !== snapshot) throw new Error('Project changed while planning. Generate a new proposal.');
    pendingPlan = validateProject(result.project);
    toast('Plan ready for review.');
  } catch (error) { toast(error.message || 'Could not reach the local Codex planner.'); }
  finally { planning = false; if (page === 'story') renderUI(); }
}
app.addEventListener('click', async e => {
  const draftButton = e.target.closest('[data-draft]');
  if (draftButton && !recording) return switchProject(draftButton.dataset.draft);
  const sceneButton = e.target.closest('[data-scene]');
  if (sceneButton && !recording) { selectScene(Number(sceneButton.dataset.scene)); return; }
  const action = e.target.closest('[data-action]')?.dataset.action; if (!action) return;
  if (recording && action !== 'cancel-record') return;
  if (action.startsWith('page-')) return selectPage(action.slice(5));
  switch (action) {
    case 'review': return selectPage('review');
    case 'play': return togglePlay();
    case 'restart': stop(); time = 0; return renderUI();
    case 'add-scene': return addScene();
    case 'new-project': return switchProject('', true);
    case 'save-draft': return saveDraft();
    case 'delete-scene': {
      if (project.scenes.length === 1) return toast('Keep at least one scene.');
      const i = sceneAt(project, time).index; project.scenes.splice(i, 1); save(); return selectScene(Math.min(i, project.scenes.length - 1));
    }
    case 'copy-prompt': return copyPrompt();
    case 'generate-plan': return generatePlan();
    case 'apply-plan':
      if (pendingPlan) { stop(); project = pendingPlan; pendingPlan = null; time = 0; save(); page = 'produce'; renderUI(); toast('Scene plan applied.'); }
      return;
    case 'dismiss-plan': pendingPlan = null; return renderUI();
    case 'import': return document.querySelector('#project-file').click();
    case 'save-json': return saveJson();
    case 'load-audio': return document.querySelector('#audio-file').click();
    case 'clear-audio': await clearAudio(activeId); audioName = ''; return renderUI();
    case 'record': return recordVideo();
    case 'cancel-record': cancelled = true; stop(); if (recorder?.state === 'recording') recorder.stop(); return;
  }
});
app.addEventListener('input', e => {
  if (e.target.id === 'scrub' && !recording) {
    const previous = sceneAt(project, time).index;
    time = Number(e.target.value); last = 0;
    if (playing) playAudio(time).catch(() => {});
    if (sceneAt(project, time).index !== previous) renderUI(); else draw();
  }
});
app.addEventListener('change', async e => {
  const el = e.target;
  if (recording) return;
  if (el.hasAttribute('data-library')) return switchProject(el.value);
  if (el.hasAttribute('data-duration-mode')) {
    project.targetDuration = el.value === 'auto' ? null : 120;
    pendingPlan = null; save(); renderUI(); return;
  }
  if (el.id === 'project-file' && el.files[0]) {
    try {
      const next = validateProject(JSON.parse(await el.files[0].text()));
      stop(); project = next; time = 0; save(); page = 'produce'; renderUI(); toast('Scene plan imported.');
    } catch (error) { toast('Import failed: ' + error.message); }
    el.value = ''; return;
  }
  if (el.id === 'audio-file' && el.files[0]) {
    try { audioName = await setAudio(el.files[0], activeId); toast('Audio track added.'); renderUI(); }
    catch { toast('Could not decode or save this audio file.'); }
    el.value = ''; return;
  }
  if (el.dataset.project) {
    if (el.dataset.project === 'title' && !el.value.trim()) { el.value = project.title; return; }
    if (el.dataset.project === 'targetDuration') {
      const value = Number(el.value);
      if (!Number.isFinite(value) || value < 2 || value > 900) { el.value = project.targetDuration || totalDuration(project); return toast('Use 2–900 seconds.'); }
      project.targetDuration = value;
    } else project[el.dataset.project] = el.value;
    pendingPlan = null; save(); return;
  }
  if (el.dataset.field) {
    const { scene } = sceneAt(project, time), field = el.dataset.field;
    if (field === 'duration') {
      const value = Number(el.value);
      if (!Number.isFinite(value) || value < 2 || value > 30 || totalDuration(project) - scene.duration + value > 900) {
        el.value = scene.duration; toast('Use 2–30 seconds per scene, up to 15 minutes total.'); return;
      }
      scene.duration = value; time = sceneStart(project, project.scenes.indexOf(scene));
    } else if (field === 'cast') { scene.cast = Number(el.value); if (scene.cast === 1) scene.speaker = 'primary'; }
    else scene[field] = el.value;
    save(); renderUI();
  }
});
save();
loadAudio(activeId).then(name => { audioName = name; if (name && page === 'review') renderUI(); });
renderUI(); requestAnimationFrame(animate);
