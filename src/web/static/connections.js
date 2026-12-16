// Connections form: switching the client updates the URL example, the version note and which login
// fields are shown. The server renders the same for the saved client, so this only handles changes.
const select = document.querySelector('[data-client-select]');

if (select) {
  const { form } = select;
  const url = form.elements.namedItem('url');
  const hint = form.querySelector('[data-client-hint]');

  select.addEventListener('change', () => {
    const { placeholder, hint: note } = select.selectedOptions[0].dataset;
    url.placeholder = placeholder;
    hint.textContent = note;
    for (const field of form.querySelectorAll('[data-clients]')) {
      field.hidden = !field.dataset.clients.split(' ').includes(select.value);
    }
  });
}
