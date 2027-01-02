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

  function pageMode(path) {
    if (/^\/practice\/reading\/dedupe(?:\/|$)/.test(path)) return 'dedupe';
    if (/^\/practice\/(reading|listening)\/flashcards(?:\/|$)/.test(path)) return 'flashcards';
    return null;
  }
  function visibleElement(el,doc) {
    if (!el || !el.getClientRects().length) return false;
    for (let n=el;n && n.nodeType===1;n=n.parentElement) {
      if (n.hidden || n.getAttribute('aria-hidden')==='true') return false;
      const css=doc.defaultView.getComputedStyle(n);
      if(css.visibility!=='visible'||css.display==='none'||Number(css.opacity)===0) return false;
    }
    return true;
  }
  function flashText(el,doc) {
    if (!visibleElement(el,doc)) return '';
    const text=normalize(el.innerText ?? el.textContent);
    return /\p{Script=Han}/u.test(text) ? '' : text;
  }
  function flashcardState(doc) {
    const cards=[...doc.querySelectorAll('.card-stack .card')].filter(card=>visibleElement(card,doc));
    if(cards.length!==1) return null;
    const card=cards[0];
    const rows=[...card.querySelectorAll('.zone-options .option-row')].filter(row=>visibleElement(row,doc));
    if(rows.length!==4) return null;
    const opts=rows.map(row=>({
      row,label:flashText(row.querySelector('.option-letter'),doc),
      text:flashText(row.querySelector('.option-text[data-field="fr"]'),doc)
    }));
    if(opts.map(x=>x.label).join('')!=='ABCD' || opts.some(x=>!x.text)) return null;
    const question=[...card.querySelectorAll('.question [data-field="fr"]')].map(el=>flashText(el,doc)).filter(Boolean).join(' ');
    // A stable signature from only displayed text, independent of option shuffling.
    const key='flashcard:'+JSON.stringify([card.getAttribute('data-kind')||'',question,opts.map(x=>x.text).sort()]);
    const revealed=card.classList.contains('answered');
    // The site uses .card.answered .option-row[data-answer="correct"] to color
    // the correct row. Never inspect data-answer on an un-answered card.
    if(!revealed) return {key,card,revealed:false,answer:null};
    const correct=opts.filter(x=>x.row.getAttribute('data-answer')==='correct');
    const answer=correct.length===1 && correct[0].text.length<=1000 ?
      {key,text:correct[0].text} : null;
    return {key,card,revealed:true,answer};
  }
  function createFlashcardReader(speak,onError=()=>{}) {
    let enabled=false, pendingKey=null;
    return {
      mode(value){enabled=value===true;pendingKey=null;},
      reset(){pendingKey=null;},
      // Only a real option interaction on a still-concealed card can arm a read.
      // Do not autoplay a card left open, a restored card, or a mere redraw.
      arm(state) {
        if(enabled && state && !state.revealed) pendingKey=state.key;
      },
      async observe(state,visible=true) {
        if(!enabled||!visible||!state||!pendingKey) return false;
        if(state.key!==pendingKey){pendingKey=null;return false;}
        if(!state.revealed||!state.answer) return false;
        // Clear before awaiting speech so that duplicate mutations/readbacks
        // and asynchronous failures cannot generate repeat requests.
        pendingKey=null;
        try{await speak(state.answer.text);}catch(error){onError(error);}
        return true;
      }
    };
  }

  // Allows the deterministic detector/duplicate guard to be tested without a browser.
  if (typeof module === 'object' && module.exports) {
    module.exports = {currentAnswer, currentQuestionKey, isShowAnswerButton, answerIsConcealed, createReader, pageMode, flashcardState, createFlashcardReader};
    return;
  }

  if (!['www.bontcf.com','bontcf.com'].includes(location.hostname)) return;
  const speak = async text => {
    const reply = await chrome.runtime.sendMessage({type:'parle-speak', text});
    if (!reply?.ok) throw Error(reply?.error || '无法朗读正确答案');
  };
  const onError = error => {
    if(/Extension context invalidated/i.test(error?.message||'')) return;
    console.warn('[Parle TCF 自动朗读]', error.message);
    // Show a compact status only on error, with no additional API requests.
    const notice = document.createElement('div');
    notice.textContent = 'Parle：'+error.message;
    notice.setAttribute('role','status');
    notice.style.cssText = 'position:fixed;bottom:18px;right:18px;max-width:300px;padding:10px 14px;border-radius:8px;background:#203e37;color:#fff;font:13px system-ui;z-index:2147483647;pointer-events:none;';
    document.documentElement.appendChild(notice);
    setTimeout(()=>notice.remove(),5000);
  };
  const reader=createReader(speak,onError);
  const flashReader=createFlashcardReader(speak,onError);

  let enabled = false, pending = null, configGeneration = 0;
  const scan = () => {
    pending = null;
    if (!enabled || document.visibilityState !== 'visible') return;
    const mode=pageMode(location.pathname);
    if(mode==='flashcards'){
      flashReader.observe(flashcardState(document));
      return;
    }
    flashReader.reset();
    if(mode!=='dedupe') return;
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
        pageMode(location.pathname)!=='dedupe') return;
    const button = event.target?.closest?.('button,[role="button"]');
    if (!isShowAnswerButton(button,document) || currentAnswer(document)) return;
    reader.observe(null,true,currentQuestionKey(document),true);
    schedule();
  },true);
  // Capture actual selection intent before BonTCF's event handlers mark the
  // card answered. Pointer + click cover mouse/touch and accessible activation.
  function armFlashcard(event) {
    if(!enabled||!event.isTrusted||document.visibilityState!=='visible'||
       pageMode(location.pathname)!=='flashcards') return;
    const state=flashcardState(document);
    if(!state || state.revealed) return;
    if(event.type==='keydown'){
      if(event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||
         !/^[a-d]$/i.test(event.key) ||
         event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    } else {
      if(event.type==='pointerdown'&&event.button!==0) return;
      const row=event.target?.closest?.('.zone-options .option-row');
      if(!row || row.closest('.card')!==state.card) return;
    }
    flashReader.arm(state);
    schedule();
  }
  window.addEventListener('pointerdown',armFlashcard,true);
  window.addEventListener('click',armFlashcard,true);
  window.addEventListener('keydown',armFlashcard,true);
  const observer = new MutationObserver(schedule);
  function setMode(value) {
    enabled = value === true;
    reader.mode(enabled);
    flashReader.mode(enabled);
    if (enabled) {
      observer.observe(document.documentElement, {subtree:true, childList:true, characterData:true, attributes:true,
        attributeFilter:['class','hidden','aria-hidden','data-canonical-id','data-answer','data-kind','style']});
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
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState!=='visible')flashReader.reset();
    schedule();
  });
})();
