// الترحيب: مع أول لمسة في الصفحة الرئيسية (المتصفحات تمنع الصوت قبلها)، مرة واحدة في الزيارة، والجملة مكتوبة معه.
// لا يعمل لمن بدأ بقسم أو برمز QR لقسم ثم رجع إلى هنا، ولا على لمسة تنقل إلى مكان آخر. والصوت المكتوم يبقى مكتومًا.
const TEXT = 'أهلًا وسهلًا بكم في الموسوعة العلمية التفاعلية', KEY = 'welcomed', root = new URL('..', import.meta.url).href;
const seen = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } }, mark = () => { try { sessionStorage.setItem(KEY, '1'); } catch {} };
const muted = () => { try { return localStorage.getItem('muted') === '1'; } catch { return false; } }, focus = level => dispatchEvent(new CustomEvent('sound-focus', { detail: { level } }));
const TAPS = ['pointerup', 'touchend', 'click', 'keydown'];

export function welcome() {
  if (document.referrer.startsWith(root) || location.hash.length > 1) mark();
  if (seen()) return { stop() {} };
  const line = document.createElement('p'); line.id = 'welcome'; line.setAttribute('role', 'status'); document.getElementById('head').append(line);
  const audio = new Audio(new URL('welcome.mp3?v=1', import.meta.url).href); audio.preload = 'auto'; let trying = false, on = false, timer = 0;
  const show = sec => { line.textContent = TEXT; line.classList.add('on'); clearTimeout(timer); timer = setTimeout(hide, sec * 1000); }, hide = () => line.classList.remove('on');
  const off = () => { for (const e of TAPS) removeEventListener(e, tap, true); mark(); };
  const quiet = () => { if (!on) return; on = false; audio.pause(); focus(0); };
  async function tap(e) {
    if (trying || e.target.closest?.('a,.qr,dialog,#hush-all,[aria-current=true]')) return;
    if (muted()) { off(); show(4.5); return; }
    trying = true;
    try { await audio.play(); on = true; off(); if (muted() || document.hidden || document.body.classList.contains('leave')) return stop(); focus(2); show(6); }
    catch (err) { if (err.name !== 'NotAllowedError') off(); }          // منعه المتصفح: ننتظر اللمسة التالية
    finally { trying = false; }
  }
  function stop() { off(); quiet(); hide(); }
  audio.onended = quiet; for (const e of TAPS) addEventListener(e, tap, { capture: true, passive: true });
  addEventListener('sound-mute', e => { if (e.detail?.on) quiet(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); }); addEventListener('pagehide', stop);
  return { stop };
}
