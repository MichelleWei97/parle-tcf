(() => {
  const select = document.getElementById('readingMode');
  const hint = document.getElementById('modeHint');
  function render() {
    hint.textContent = select.value === 'auto'
      ? '自动朗读 BonTCF 阅读去重题库已显示的正确答案，以及阅读/听力闪卡选择后公布的正确选项。闪卡每次作答只触发一次；手动朗读也可用。'
      : '手动模式：划线、快捷键或右键朗读。';
  }
  chrome.storage.local.get({readingMode:'manual'}).then(s => {
    select.value = s.readingMode === 'auto' ? 'auto' : 'manual';
    render();
  }).catch(() => {hint.textContent='无法读取模式设置，请重新打开插件。';});
  select.addEventListener('change', async () => {
    try {
      await chrome.storage.local.set({readingMode:select.value});
      render();
      hint.textContent += ' 已保存。';
    } catch (err) {
      hint.textContent = '保存失败，请重试。';
    }
  });
})();
