for (const button of document.querySelectorAll('[data-copy]')) {
  if (!navigator.clipboard?.writeText) break;

  const command = button.previousElementSibling.textContent;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(command);
      button.textContent = 'Copiado';
    } catch {
      button.textContent = 'Selecione o texto';
    }
    reset = setTimeout(() => { button.textContent = 'Copiar'; }, 2200);
  });
}
