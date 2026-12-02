const form = document.getElementById('inquiry');
const status = document.getElementById('draft-status');
form.hidden = false;
form.addEventListener('submit', event => {
  event.preventDefault();
  const topic = document.getElementById('topic').value;
  const summary = document.getElementById('summary').value.trim();
  if (!summary) {
    status.textContent = 'Enter a short description of your inquiry.';
    document.getElementById('summary').focus();
    return;
  }
  const subject = encodeURIComponent('Numina Labs — ' + topic);
  status.textContent = 'Send the draft in your email app. If it did not open, use the email address below.';
  window.location.href = 'mailto:skott34@numinalabs.xyz?subject=' + subject + '&body=' + encodeURIComponent(summary);
});
