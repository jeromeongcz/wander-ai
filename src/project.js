export const ACTIONS = ['watch', 'eat', 'cry', 'talk', 'surprise', 'rest'];
export const CAMERAS = ['wide', 'medium', 'close'];
export const STORAGE_KEY = 'wander-studio-project-v1';

export const sampleProject = () => ({
  version: 1,
  title: 'Watching the Movie',
  premise: 'A character watches a sad movie on the couch, eats popcorn, and starts to cry.',
  language: 'Tagalog',
  aspect: '16:9',
  voice: 'Filipino male',
  targetDuration: null,
  scenes: [
    { id: 'opening', title: 'Settling in', action: 'watch', camera: 'wide', duration: 5, narration: '', dialogue: '', caption: '' },
    { id: 'popcorn', title: 'A handful of popcorn', action: 'eat', camera: 'medium', duration: 5, narration: '', dialogue: '', caption: '' },
    { id: 'reaction', title: 'The emotional moment', action: 'cry', camera: 'close', duration: 5, narration: '', dialogue: '', caption: '' }
  ]
});

export function validateProject(input) {
  if (!input || input.version !== 1 || typeof input.title !== 'string' || !input.title.trim()) throw new Error('A version 1 project with a title is required.');
  if (!['16:9', '9:16'].includes(input.aspect)) throw new Error('Aspect must be 16:9 or 9:16.');
  if (!Array.isArray(input.scenes) || !input.scenes.length || input.scenes.length > 120) throw new Error('Provide 1–120 scenes.');
  const scenes = input.scenes.map((s, i) => {
    if (!s || !ACTIONS.includes(s.action) || !CAMERAS.includes(s.camera)) throw new Error('Unsupported action or camera in scene ' + (i + 1));
    if (!Number.isFinite(s.duration) || s.duration < 2 || s.duration > 30) throw new Error('Scene duration must be 2–30 seconds.');
    return { id: 'scene-' + (i + 1), title: String(s.title || 'Scene ' + (i + 1)).slice(0, 120), action: s.action, camera: s.camera, duration: s.duration,
      cast: s.cast === 2 ? 2 : 1, speaker: s.speaker === 'secondary' ? 'secondary' : 'primary',
      setting: s.setting === 'family-drama' ? 'family-drama' : 'living-room',
      prop: ['hidden', 'reveal', 'writing'].includes(s.prop) ? s.prop : 'none',
      propEnter: s.propEnter === true, focus: s.focus === 'prop' ? 'prop' : 'speaker',
      emotion: ['worried', 'sad', 'relieved'].includes(s.emotion) ? s.emotion : 'neutral',
      secondaryEmotion: ['worried', 'sad', 'relieved'].includes(s.secondaryEmotion) ? s.secondaryEmotion : 'neutral',
      narration: String(s.narration || ''), dialogue: String(s.dialogue || ''), caption: String(s.caption || '') };
  });
  if (scenes.reduce((n, s) => n + s.duration, 0) > 900) throw new Error('Project duration must be at most 15 minutes.');
  const targetDuration = Number.isFinite(input.targetDuration) && input.targetDuration >= 2 && input.targetDuration <= 900 ? input.targetDuration : null;
  return { version: 1, title: input.title.trim().slice(0, 120), premise: String(input.premise || ''), language: String(input.language || 'Tagalog'), aspect: input.aspect, voice: String(input.voice || 'Filipino male'), targetDuration, scenes };
}

export function sceneAt(project, time) {
  let start = 0;
  for (let index = 0; index < project.scenes.length; index++) {
    const scene = project.scenes[index];
    if (time < start + scene.duration || index === project.scenes.length - 1) return { scene, index, start, progress: Math.max(0, Math.min(1, (time - start) / scene.duration)) };
    start += scene.duration;
  }
}
export const totalDuration = project => project.scenes.reduce((n, s) => n + s.duration, 0);
export const sceneStart = (project, index) => project.scenes.slice(0, index).reduce((n, s) => n + s.duration, 0);
export function formatTime(time) {
  const seconds = Math.max(0, Math.floor(time));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export function makeDirectorPrompt(project) {
  return `Write a compelling animated drama scene plan for Wander Studio.
Title: ${project.title}
Premise: ${project.premise}
Language: ${project.language}
Aspect: ${project.aspect}
Build a hook, relationships, conflict, doubts, clues, an earned reveal and emotional resolution. Use natural dialogue and narration. ${project.targetDuration ? 'Match the requested duration of ' + project.targetDuration + ' seconds approximately.' : 'Choose an appropriate total duration based on the story and emotional pacing. Keep targetDuration null to preserve AI-selected duration. The total must be at most 900 seconds.'} Each scene must last 2–30 seconds.
The current renderer supports one or two seated characters in a living room with a TV and popcorn. Set cast to 1 or 2 and speaker to primary or secondary. Actions: ${ACTIONS.join(', ')}. Cameras: ${CAMERAS.join(', ')}. Stage scenes within these capabilities. Do not invent other locations or actions.
Return only a JSON object matching this example. Include narration, dialogue and caption as strings, even when empty.
${JSON.stringify({ ...project, scenes: [project.scenes[0]] }, null, 2)}`;
}
