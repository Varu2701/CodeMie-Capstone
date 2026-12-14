const API = 'http://localhost:4000/api/tasks';

const form = document.getElementById('task-form');
const idInput = document.getElementById('task-id');
const titleInput = document.getElementById('title');
const descInput = document.getElementById('description');
const statusInput = document.getElementById('status');
const priorityInput = document.getElementById('priority');
const submitBtn = document.getElementById('submit-btn');
const cancelBtn = document.getElementById('cancel-btn');
const formTitle = document.getElementById('form-title');
const errorEl = document.getElementById('error');
const body = document.getElementById('task-body');
const emptyEl = document.getElementById('empty');

const LABELS = { TODO: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done', LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };

let tasks = [];

function showError(msg) {
  errorEl.textContent = msg || '';
  errorEl.hidden = !msg;
}

async function loadTasks() {
  try {
    const res = await fetch(API);
    tasks = await res.json();
    render();
  } catch (e) {
    showError('Cannot reach the API. Is the backend running on port 4000?');
  }
}

function render() {
  body.innerHTML = '';
  emptyEl.hidden = tasks.length > 0;
  for (const t of tasks) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong></strong><div class="muted"></div></td>
      <td><span class="badge ${t.status}">${LABELS[t.status]}</span></td>
      <td><span class="badge ${t.priority}">${LABELS[t.priority]}</span></td>
      <td>${t.created_at.split(' ')[0]}</td>
      <td class="actions"></td>`;
    tr.querySelector('strong').textContent = t.title;
    tr.querySelector('.muted').textContent = t.description || '';

    const actions = tr.querySelector('.actions');
    const edit = document.createElement('button');
    edit.textContent = 'Edit';
    edit.className = 'small';
    edit.onclick = () => startEdit(t);
    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.className = 'small danger';
    del.onclick = () => removeTask(t.id);
    actions.append(edit, del);
    body.appendChild(tr);
  }
}

function startEdit(t) {
  idInput.value = t.id;
  titleInput.value = t.title;
  descInput.value = t.description || '';
  statusInput.value = t.status;
  priorityInput.value = t.priority;
  formTitle.textContent = 'Edit Task';
  submitBtn.textContent = 'Save Changes';
  cancelBtn.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetForm() {
  form.reset();
  idInput.value = '';
  formTitle.textContent = 'Add Task';
  submitBtn.textContent = 'Add Task';
  cancelBtn.hidden = true;
  showError('');
}

async function removeTask(id) {
  if (!confirm('Delete this task?')) return;
  await fetch(`${API}/${id}`, { method: 'DELETE' });
  loadTasks();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  const payload = {
    title: titleInput.value,
    description: descInput.value,
    status: statusInput.value,
    priority: priorityInput.value,
  };
  const id = idInput.value;
  const res = await fetch(id ? `${API}/${id}` : API, {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    return showError(data.error || 'Something went wrong');
  }
  resetForm();
  loadTasks();
});

cancelBtn.addEventListener('click', resetForm);

loadTasks();
