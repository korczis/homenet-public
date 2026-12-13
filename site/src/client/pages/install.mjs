// Install / join: copy the one-line installer. The steps, the flow and the highlighted source
// are rendered at build time from public/install.sh.
export function init() {
  const button = document.getElementById('install-copy');
  const cmd = document.getElementById('install-cmd').textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('install-cmd'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = 'Selected: press Ctrl+C';
    }
    button.dataset.copied = 'true';
  });
  return { redraw() {} };
}
