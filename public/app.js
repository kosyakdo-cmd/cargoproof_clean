const API = 'http://localhost:3000/api';

// 🔐 TOKEN
function getToken() {
  return localStorage.getItem('token');
}

// 📥 LOAD DRIVERS
async function loadDrivers() {
  try {
    const res = await fetch(API + '/users/drivers', {
      headers: {
        Authorization: 'Bearer ' + getToken()
      }
    });

    if (!res.ok) {
      console.error('Помилка завантаження водіїв');
      return;
    }

    const data = await res.json();

    const table = document.getElementById('driversTable');
    if (!table) return;

    table.innerHTML = '';

    data.forEach(d => {
      table.innerHTML += `
        <tr id="row-${d.id}">
          <td>${d.id}</td>

          <td><input id="email-${d.id}" value="${d.email}"></td>
          <td><input id="first-${d.id}" value="${d.first_name || ''}"></td>
          <td><input id="last-${d.id}" value="${d.last_name || ''}"></td>
          <td><input id="phone-${d.id}" value="${d.phone || ''}"></td>

          <td>
            <button onclick="updateDriver(${d.id})">💾</button>
            <button onclick="deleteDriver(${d.id})">❌</button>
          </td>
        </tr>
      `;
    });

  } catch (err) {
    console.error('LOAD ERROR:', err);
  }
}

// ➕ CREATE DRIVER
async function createDriver() {
  try {
    const body = {
      email: document.getElementById('email').value,
      password: document.getElementById('password').value,
      first_name: document.getElementById('first_name').value,
      last_name: document.getElementById('last_name').value,
      phone: document.getElementById('phone').value
    };

    await fetch(API + '/users/create-driver', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + getToken()
      },
      body: JSON.stringify(body)
    });

    loadDrivers();

  } catch (err) {
    console.error('CREATE ERROR:', err);
  }
}

// ✏️ UPDATE DRIVER
async function updateDriver(id) {
  try {
    const body = {
      email: document.getElementById(`email-${id}`).value,
      first_name: document.getElementById(`first-${id}`).value,
      last_name: document.getElementById(`last-${id}`).value,
      phone: document.getElementById(`phone-${id}`).value
    };

    await fetch(API + '/users/drivers/' + id, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + getToken()
      },
      body: JSON.stringify(body)
    });

    alert('Збережено ✅');

  } catch (err) {
    console.error('UPDATE ERROR:', err);
  }
}

// ❌ DELETE DRIVER
async function deleteDriver(id) {
  const ok = confirm('Точно видалити водія?');
  if (!ok) return;

  try {
    await fetch(API + '/users/drivers/' + id, {
      method: 'DELETE',
      headers: {
        Authorization: 'Bearer ' + getToken()
      }
    });

    loadDrivers();

  } catch (err) {
    console.error('DELETE ERROR:', err);
  }
}

// 🔍 SEARCH
const searchInput = document.getElementById('search');

if (searchInput) {
  searchInput.addEventListener('input', function () {
    const value = this.value.toLowerCase();
    const rows = document.querySelectorAll('#driversTable tr');

    rows.forEach(row => {
      row.style.display = row.innerText.toLowerCase().includes(value)
        ? ''
        : 'none';
    });
  });
}

// 📍 GPS
function getLocation() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      position => {
        const coords = position.coords.latitude + ',' + position.coords.longitude;
        resolve(coords);
      },
      err => reject(err)
    );
  });
}

// 📸 UPLOAD PHOTO
async function uploadPhoto() {
  try {
    const file = document.getElementById('photo')?.files[0];
    const container = document.getElementById('container')?.value;
    const inspection_id = document.getElementById('inspection')?.value;
    const side = document.getElementById('side')?.value;

    if (!file) {
      alert('Вибери фото');
      return;
    }

    let location = null;

    try {
      location = await getLocation();
    } catch (e) {
      console.log('GPS не дозволений');
    }

    const formData = new FormData();

    formData.append('photo', file);
    formData.append('container', container);
    formData.append('inspection_id', inspection_id);
    formData.append('side', side);
    formData.append('location', location);

    await fetch(API + '/upload', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + getToken()
      },
      body: formData
    });

    alert('Фото завантажено ✅');

  } catch (err) {
    console.error('UPLOAD ERROR:', err);
  }
}

// 🔁 NAVIGATION
function goHome() {
  window.location.href = 'index.html';
}

// 🚀 AUTO LOAD
if (window.location.pathname.includes('drivers')) {
  loadDrivers();
}