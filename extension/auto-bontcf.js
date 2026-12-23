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

  // Identify the active question even when its answer is not yet revealed.
  // Only inspect visible option text containers and their public question IDs.
  function currentQuestionKey(doc) {
    const ids = new Set();
    for (const french of doc.querySelectorAll('.ew-options .ew-opt .ew-opt-header .ew-opt-fr')) {
      if (!french.getClientRects().length || french.closest('[hidden],[aria-hidden="true"]')) continue;
      const css = doc.defaultView.getComputedStyle(french);
      if (css.visibility !== 'visible' || css.display === 'none' || Number(css.opacity) === 0) continue;
      const id = french.querySelector('[data-canonical-id]')?.getAttribute('data-canonical-id');
      if (id) ids.add(id);
    }
    return ids.size === 1 ? 'question:'+ids.values().next().value : null;
  }

  // The explicit Show Answer button is only present in the concealed state.
  // A temporarily missing correct option due to a redraw is not sufficient.
  function isShowAnswerButton(button, doc) {
    if (!button || normalize(button.textContent) !== '显示答案' ||
        button.closest('[hidden],[aria-hidden="true"]') || !button.getClientRects().length) return false;
    const css = doc.defaultView.getComputedStyle(button);
    return css.visibility === 'visible' && css.display !== 'none' && Number(css.opacity) !== 0;
  }
  function answerIsConcealed(doc) {
    const buttons = [...doc.querySelectorAll('button,[role="button"]')];
    return buttons.filter(b => isShowAnswerButton(b,doc)).length === 1;
  }

  function createReader(speak, onError = () => {}) {
    let activeKey = null, spoken = false;
    let enabled = false;
    return {
      mode(value) { enabled = value === true; },
      async observe(answer, visible = true, questionKey = null, concealed = false) {
        if (!enabled || !visible) return false;
        const key = questionKey || answer?.key;
        // A different question starts a new visit, including when it is unanswered.
        // A temporarily missing answer or DOM redraw does not reset the visit.
        if (key && key !== activeKey) {
          activeKey = key;
          spoken = false;
        }
        // Reset only on a confirmed concealed state for the active question.
        // Missing answer nodes during a redraw do not by themselves rearm playback.
        if (!answer && concealed && key && key === activeKey) spoken = false;
        if (!answer || spoken) return false;
        // Reserve before async playback; mutations can't double-trigger.
        spoken = true;
        try { await speak(answer.text); }
        catch (error) { onError(error); }
        return true;
      }
    };
  }

  // Allows the deterministic detector/duplicate guard to be tested without a browser.
  if (typeof module === 'object' && module.exports) {
    module.exports = {currentAnswer, currentQuestionKey, isShowAnswerButton, answerIsConcealed, createReader};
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
    const answer = currentAnswer(document);
    reader.observe(answer, true, currentQuestionKey(document), !answer && answerIsConcealed(document));
  };
  // Throttle rapid updates while BonTCF highlights text or redraws overlays.
  const schedule = () => {
    if (!enabled || pending !== null) return;
    pending = setTimeout(scan,120);
  };
  // Capture the user's explicit Show Answer click before BonTCF updates its DOM.
  // This also handles a quick hide/show cycle between two throttled scans.
  document.addEventListener('click', event => {
    if (!enabled || !event.isTrusted || document.visibilityState !== 'visible' ||
        !/^\/practice\/reading\/dedupe(?:\/|$)/.test(location.pathname)) return;
    const button = event.target?.closest?.('button,[role="button"]');
    if (!isShowAnswerButton(button,document) || currentAnswer(document)) return;
    reader.observe(null,true,currentQuestionKey(document),true);
    schedule();
  },true);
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
