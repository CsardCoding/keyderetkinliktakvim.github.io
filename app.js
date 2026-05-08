import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

/* =========================
   FIREBASE CONFIG
========================= */

const firebaseConfig = {
  apiKey: "AIzaSyBuY6tOeLxQyJ361pUv20umbmQ3hWtSEl8",
  authDomain: "keyder-etkinlik.firebaseapp.com",
  projectId: "keyder-etkinlik",
  storageBucket: "keyder-etkinlik.firebasestorage.app",
  messagingSenderId: "270198595633",
  appId: "1:270198595633:web:1a9a863d61869b9d767510"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

/* =========================
   STATE
========================= */

let allEvents = [];
let editId = null;

/* =========================
   HASH PASSWORD
========================= */

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return btoa(hashArray.map(b => String.fromCharCode(b)).join(""));
}

/* =========================
   TYPE MAP
========================= */

const typeMap = {
  "Düğün": "dugun",
  "Sünnet": "sunnet",
  "Yemek Daveti": "yemek",
  "Nişan": "nisan",
  "Doğum Günü": "dogum"
};

/* =========================
   FORM SUBMIT (CREATE + UPDATE)
========================= */

document.getElementById("appointmentForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const type = document.getElementById("eventType").value;
  const title = document.getElementById("title").value;
  const date = document.getElementById("date").value;
  const description = document.getElementById("description").value;
  const password = document.getElementById("eventPassword").value;
  const imageFile = document.getElementById("imageInput").files[0];

  let bride = "";
  let groom = "";

  if (type === "Düğün") {
    bride = document.getElementById("bride").value;
    groom = document.getElementById("groom").value;
  }

  if (!type || !title || !date || (!imageFile && !editId) || !password) {
    alert("Eksik alan var");
    return;
  }

  try {

    let imageUrl = null;
    let imagePath = null;

    const hashedPassword = await hashPassword(password);

    /* =========================
       CREATE
    ========================= */

    if (!editId) {

      imagePath = `events/${Date.now()}-${imageFile.name}`;
      const imageRef = ref(storage, imagePath);

      await uploadBytes(imageRef, imageFile);
      imageUrl = await getDownloadURL(imageRef);

      await addDoc(collection(db, "events"), {
        type,
        title,
        date,
        description,
        bride,
        groom,
        image: imageUrl,
        imagePath,
        password: hashedPassword
      });

      alert("Etkinlik eklendi!");
    }

    /* =========================
       UPDATE
    ========================= */

    else {

      const event = allEvents.find(x => x.id === editId);

      const updateData = {
        type,
        title,
        date,
        description,
        bride,
        groom,
        password: hashedPassword
      };

      // 🔥 yeni resim varsa eskiyi sil
      if (imageFile) {

        console.log("Silinecek imagePath:", event.imagePath);

        if (event.imagePath) {
          try {
            await deleteObject(ref(storage, event.imagePath));
            console.log("Eski resim silindi");
          } catch (err) {
            console.log("Silme hatası:", err);
          }
        }

        imagePath = `events/${Date.now()}-${imageFile.name}`;
        const imageRef = ref(storage, imagePath);

        await uploadBytes(imageRef, imageFile);
        imageUrl = await getDownloadURL(imageRef);

        updateData.image = imageUrl;
        updateData.imagePath = imagePath;
      }

      await updateDoc(doc(db, "events", editId), updateData);

      editId = null;
      alert("Güncellendi!");
    }

    document.getElementById("appointmentForm").reset();
    loadEvents();

  } catch (err) {
    console.error(err);
    alert("Hata oluştu");
  }
});

/* =========================
   LOAD EVENTS
========================= */

async function loadEvents() {

  const list = document.getElementById("list");
  list.innerHTML = "Yükleniyor...";

  const snap = await getDocs(collection(db, "events"));

  allEvents = snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));

  renderEvents();
}

/* =========================
   RENDER EVENTS
========================= */

function renderEvents() {

  const list = document.getElementById("list");
  const filter = document.getElementById("filterType").value;

  let events = [...allEvents];

  if (filter) {
    events = events.filter(e => e.type === filter);
  }

  events.sort((a, b) => new Date(a.date) - new Date(b.date));

  list.innerHTML = "";

  events.forEach(data => {

    const typeClass = typeMap[data.type] || "";

    const card = document.createElement("div");
    card.className = `card ${typeClass}`;

    card.innerHTML = `
      <img src="${data.image}">

      <div class="card-info">
        <h3 class="${typeClass}">${data.title}</h3>

        <p>📅 ${data.date}</p>
        <p>🏷 ${data.type}</p>

        ${data.type === "Düğün" ? `<p>💍 ${data.bride} ❤️ ${data.groom}</p>` : ""}

        <div class="btn-group">

          <button class="edit-btn" data-id="${data.id}">
            Düzenle
          </button>

          <button class="delete-btn"
            data-id="${data.id}"
            data-pass="${data.password}">
            Sil
          </button>

        </div>
      </div>

      <div class="card-desc">
        ${data.description || ""}
      </div>
    `;

    list.appendChild(card);
  });
}

/* =========================
   FILTER
========================= */

document.getElementById("filterType").addEventListener("change", renderEvents);

/* =========================
   EDIT
========================= */

document.getElementById("list").addEventListener("click", (e) => {

  if (e.target.classList.contains("edit-btn")) {

    const id = e.target.dataset.id;
    const event = allEvents.find(x => x.id === id);

    editId = id;

    document.getElementById("eventType").value = event.type;
    document.getElementById("title").value = event.title;
    document.getElementById("date").value = event.date;
    document.getElementById("description").value = event.description;

    if (event.type === "Düğün") {
      document.getElementById("bride").value = event.bride;
      document.getElementById("groom").value = event.groom;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });

    alert("Düzenleme modu aktif");
  }
});

/* =========================
   DELETE
========================= */

document.getElementById("list").addEventListener("click", async (e) => {

  if (!e.target.classList.contains("delete-btn")) return;

  const pass = prompt("Şifre:");

  const hashed = await hashPassword(pass);

  if (hashed === e.target.dataset.pass) {

    const id = e.target.dataset.id;
    const event = allEvents.find(x => x.id === id);

    // 🔥 storage silme güvenli
    if (event.imagePath) {
      try {
        await deleteObject(ref(storage, event.imagePath));
        console.log("Resim silindi");
      } catch (err) {
        console.log("Resim silinemedi:", err);
      }
    }

    await deleteDoc(doc(db, "events", id));

    loadEvents();

  } else {
    alert("Şifre yanlış");
  }
});

/* =========================
   INIT
========================= */

loadEvents();