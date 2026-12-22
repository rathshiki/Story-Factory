/**
 * Pure helper for deleting a scene/shot and optionally carrying over
 * its narration and on-screen keyword into the adjacent scene.
 */
export function mergeAndRemoveScene(
  scenes,
  index,
  {moveNarration = false, moveKeyword = false} = {},
) {
  if (!Array.isArray(scenes) || scenes.length <= 1) return scenes;
  if (index < 0 || index >= scenes.length) return scenes;

  const target = scenes[index];
  const hasNext = index + 1 < scenes.length;
  const neighborIdx = hasNext ? index + 1 : index - 1;
  const delNarr = String(target?.narration || '').trim();
  const delKw = String(target?.on_screen_keyword || '').trim();

  const updated = scenes.map((sc, i) => {
    if (i !== neighborIdx) return sc;
    const nextPatch = {...sc};
    if (moveNarration && delNarr) {
      const curNarr = String(sc.narration || '').trim();
      nextPatch.narration = hasNext
        ? [delNarr, curNarr].filter(Boolean).join(' ')
        : [curNarr, delNarr].filter(Boolean).join(' ');
    }
    if (moveKeyword && delKw) {
      const curKw = String(sc.on_screen_keyword || '').trim();
      if (!curKw) {
        nextPatch.on_screen_keyword = delKw;
      } else if (curKw !== delKw) {
        nextPatch.on_screen_keyword = hasNext ? `${delKw} • ${curKw}` : `${curKw} • ${delKw}`;
      }
    }
    return nextPatch;
  });

  return updated.filter((_, i) => i !== index);
}
