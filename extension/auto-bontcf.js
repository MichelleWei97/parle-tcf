/* BonTCF automatic reading: only the visibly revealed, marked correct answer.
 * It does not answer questions, fetch question data, or read hidden solutions. */
(function () {
  'use strict';
  const normalize = text => String(text || '').replace(/\s+/gu, ' ').trim();
  const correctSelector = '.ew-options .ew-opt.ew-correct';
  // This is the rendered structure observed on the user's BonTCF reading page.
  function currentAnswer(doc) {
    const options = [...doc.querySelectorAll(correctSelector)];
    const visible = options.filter(option => {
      if (option.classList.contains('ew-wrong') || option.closest('[hidden],[aria-hidden="true"]')) return false;
      const css = doc.defaultView.getComputedStyle(option);
      if (css.visibility !== 'visible' || css.display === 'none' || Number(css.opacity) === 0 || !option.getClientRects().length) return false;
      const verdict = option.querySelector('.ew-opt-header .ew-opt-verdict');
      return verdict && normalize(verdict.textContent) === '✓' && verdict.getClientRects().length > 0;
    });
    // Fail closed when the page has no unique displayed correct answer.
    if (visible.length !== 1) return null;
    const french = visible[0].querySelector('.ew-opt-header .ew-opt-fr');
    if (!french || !french.getClientRects().length || doc.defaultView.getComputedStyle(french).visibility !== 'visible') return null;
    const text = normalize(french.textContent);
    if (!text || text.length > 1000 || /[\p{Script=Han}]/u.test(text)) return null;
    const canonical = french.querySelector('[data-canonical-id]')?.getAttribute('data-canonical-id');
    // Different option order still belongs to the same question.
    const key = canonical ? 'question:'+canonical : 'answer:'+text;
    return {key, text};
  }

  function createReader(speak, onError = () => {}) {
    const seen = new Set();
    let enabled = false;
    return {
      mode(value) { enabled = value === true; },
      async observe(answer, visible = true) {
        if (!enabled || !visible || !answer || seen.has(answer.key)) return false;
        // Reserve before async playback; mutations from the website and extension can't double-trigger.
        seen.add(answer.key);
        try { await speak(answer.text); }
        catch (error) { onError(error); }
        return true;
      }
    };
  }

  // Allows the deterministic detector/duplicate guard to be tested without a browser.
  if (typeof module === 'object' && module.exports) {
    module.exports = {currentAnswer, createReader};
    return;
  }

  if (!['www.bontcf.com','bontcf.com'].includes(location.hostname) ||
      !/^\/practice\/reading\/dedupe(?:\/|$)/.test(location.pathname)) return;
  const reader = createReader(async text => {
    const reply = await chrome.runtime.sendMessage({type:'parle-speak', text});
    if (!reply?.ok) throw Error(reply?.error || '无法朗读正确答案');
  }, error => {
    console.warn('[Parle TCF 自动朗读]', error.message);
    // Show a compact status only on error, with no additional API requests.
    const notice = document.createElement('div');
    notice.textContent = 'Parle：'+error.message;
    notice.setAttribute('role','status');
    notice.style.cssText = 'position:fixed;bottom:18px;right:18px;max-width:300px;padding:10px 14px;border-radius:8px;background:#203e37;color:#fff;font:13px system-ui;z-index:2147483647;pointer-events:none;';
    document.documentElement.appendChild(notice);
    setTimeout(()=>notice.remove(),5000);
  });

  let enabled = false, pending = null, configGeneration = 0;
  const scan = () => {
    pending = null;
    if (!enabled || document.visibilityState !== 'visible' ||
        !/^\/practice\/reading\/dedupe(?:\/|$)/.test(location.pathname)) return;
    reader.observe(currentAnswer(document), true);
  };
  // Throttle rapid updates while BonTCF highlights text or redraws overlays.
  const schedule = () => {
    if (!enabled || pending !== null) return;
    pending = setTimeout(scan,120);
  };
  const observer = new MutationObserver(schedule);
  function setMode(value) {
    enabled = value === true;
    reader.mode(enabled);
    if (enabled) {
      observer.observe(document.documentElement, {subtree:true, childList:true, characterData:true, attributes:true,
        attributeFilter:['class','hidden','aria-hidden','data-canonical-id','style']});
      schedule();
    } else {
      observer.disconnect();
      clearTimeout(pending);
      pending = null;
    }
  }
  chrome.runtime.onMessage.addListener(message => {
    if (message.type === 'parle-auto-mode') {
      ++configGeneration;
      setMode(message.enabled);
    }
  });
  chrome.runtime.sendMessage({type:'parle-auto-config'}).then(reply => {
    if (configGeneration === 0) setMode(reply?.enabled);
  }).catch(() => {});
  document.addEventListener('visibilitychange',schedule);
})();
