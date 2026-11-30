const form = document.querySelector('#login-form');
const submit = form.querySelector('button');
const errorBox = document.querySelector('#login-error');
let needsSetup = false;

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

async function initialize() {
  try {
    const response = await fetch('/api/session');
    if (!response.ok) throw new Error('No se pudo consultar la sesión.');
    const session = await response.json();
    if (session.username) {
      location.replace('/');
      return;
    }
    needsSetup = session.needsSetup;
    if (needsSetup) {
      document.querySelector('#access-title').textContent = 'Crea tu cuenta';
      document.querySelector('#access-description').textContent =
        'Primera visita. Elige un usuario y una contraseña de al menos 10 caracteres.';
      form.elements.password.autocomplete = 'new-password';
      form.elements.password.minLength = 10;
      form.elements.username.minLength = 3;
      submit.textContent = 'Crear cuenta y entrar';
    }
    submit.disabled = false;
  } catch (error) {
    showError(error.message + ' Recarga la página para intentar de nuevo.');
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  submit.disabled = true;
  errorBox.hidden = true;
  try {
    const { username, password } = Object.fromEntries(new FormData(form));
    const response = await fetch(needsSetup ? '/api/setup' : '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    location.replace('/');
  } catch (error) {
    showError(error.message);
    submit.disabled = false;
  }
});

void initialize();
