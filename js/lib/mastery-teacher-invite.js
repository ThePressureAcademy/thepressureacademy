/** Parent receipts and invitation links stay in memory until the family chooses to copy or share. */
async function send(payload) {
  const response = await fetch('/api/mastery-audit', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    cache: 'no-store', credentials: 'omit', body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    if (payload.action === 'scorecard' && response.status === 503 && data.code === 'ordinary-intake') return { ordinaryIntake: true };
    throw new Error('The audit request could not be confirmed.');
  }
  return data;
}

export async function saveParentScorecard(formData, requestId) {
  const data = await send({ action: 'scorecard', requestId, ...Object.fromEntries(formData) });
  if (data.ordinaryIntake) return null;
  if (data.received !== true || typeof data.receipt !== 'string' || !data.receipt) throw new Error('The audit could not be confirmed.');
  return data.receipt;
}

export async function requestTeacherInvite(formData, requestId) {
  return readInvitation(await send({ action: 'parent', requestId, ...Object.fromEntries(formData) }));
}

export async function inviteAfterResults(receipt) {
  return readInvitation(await send({ action: 'invite', receipt }));
}

function readInvitation({ auditRef, invitePath, expiresAt }) {
  const url = new URL(invitePath, location.origin);
  const expires = new Date(expiresAt);
  if (!auditRef || !Number.isFinite(expires.getTime()) || url.origin !== location.origin ||
      url.pathname !== '/mastery-method/teacher-input/' || url.search ||
      !new URLSearchParams(url.hash.slice(1)).get('invite')) {
    throw new Error('The teacher invitation could not be verified.');
  }
  return { url: url.href, expires };
}

export function displayTeacherInvite({ url, expires }) {
  const field = document.getElementById('teacher-link');
  const status = document.getElementById('teacher-action-status');
  const share = document.getElementById('share-teacher-link');
  field.value = url;
  document.getElementById('teacher-expires').textContent =
    'Link expires ' + new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeStyle: 'short' }).format(expires) + ' (your local time).';
  function selectLink() {
    field.focus();
    field.select();
    status.textContent = 'Link selected. Use your device’s Copy option.';
  }
  document.getElementById('copy-teacher-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied. You can paste it into your message to the teacher.';
    } catch {
      selectLink();
    }
  };
  if (typeof navigator.share === 'function') {
    share.hidden = false;
    share.onclick = async () => {
      try {
        await navigator.share({ title: 'Mastery Method classroom observations', text: 'Could you add your classroom observations for our learning audit?', url });
      } catch (error) {
        if (error.name !== 'AbortError') selectLink();
      }
    };
  }
  document.getElementById('teacher-invite').hidden = false;
}
