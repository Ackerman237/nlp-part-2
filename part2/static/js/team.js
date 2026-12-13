export const TEAM_DATA = {
  groupName: "Kelompok 6",
  institution: "Teknik Informatika · UIN Alauddin Makassar · 2026",
  supervisors: [
    "Nur Khofifah Sirajuddin, S.Kom.",
    "A. Eka Reski Wahyunengsi",
  ],
  members: [
    {
      num: "01",
      name: "Sausan",
      fullName: "Maharani Sausan Salsabilah",
      role: "Data Preparation & LSTM Developer",
      nim: "60200124012",
      photo: "/team-photo/sausan.jpeg",
      lockedPhoto: true,
      program: "Teknik Informatika",
      campus: "UIN Alauddin Makassar",
      focus: "Model 1 · Bi-LSTM",
      tools: ["Python", "PyTorch", "Bi-LSTM", "Tokenisasi & Stemming", "Split 70/15/15"],
      bio: "Menyiapkan pembersihan teks, tokenisasi dan stemming untuk Model 1 (Bi-LSTM), serta pembagian data 70/15/15 dan pelatihannya.",
    },
    {
      num: "02",
      name: "Abdul",
      fullName: "Muhamad Syukron Abdullah",
      role: "UI Developer & Model Integration",
      nim: "60200124038",
      photo: "/team-photo/abdul.jpeg",
      program: "Teknik Informatika",
      campus: "UIN Alauddin Makassar",
      focus: "Frontend, API & Integrasi",
      tools: ["Flask REST API", "HTML5 & CSS3", "ES Modules", "Explainability"],
      bio: "Merancang antarmuka interaktif, membangun layanan Flask API, serta mengintegrasikan kedua model ke dalam demo web beserta explainability.",
    },
    {
      num: "03",
      name: "Dirham",
      fullName: "Dirham Raihan",
      role: "Transformer Developer",
      nim: "60200124045",
      photo: "/team-photo/dirham.jpeg",
      program: "Teknik Informatika",
      campus: "UIN Alauddin Makassar",
      focus: "Model 2 · IndoBERT",
      tools: ["Python", "PyTorch", "IndoBERT", "Transformer", "Evaluasi Model"],
      bio: "Mengembangkan, melatih (fine-tuning), dan mengevaluasi Model 2 berbasis Transformer (IndoBERT) pada data keluhan warga.",
    },
  ],
};

function createMemberPhotoSlot(member) {
  const slot = document.createElement("div");
  slot.className = "member-photo-slot";
  if (member.photo) {
    const img = document.createElement("img");
    img.src = member.photo;
    img.alt = `Foto ${member.name}`;
    img.className = "member-photo-img";
    img.loading = "lazy";
    slot.appendChild(img);
  } else {
    slot.classList.add("is-empty");
    slot.setAttribute("aria-label", `Placeholder foto ${member.name}`);
    slot.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`;
  }
  return slot;
}

export const FALLBACK_ROTATION_PHOTOS = [
  "/team-photo/abdul.jpeg",
  "/team-photo/dirham.jpeg",
  "/team-photo/dika-mulet.jpg",
  "/team-photo/gojo-mewing.jpg",
  "/team-photo/king-ceking.jpg",
  "/team-photo/mewing.jpg",
  "/team-photo/pak-vincent.jpg",
  "/team-photo/suki-wlee.jpg",
  "/team-photo/sukuna.jpg",
  "/team-photo/tupai-mewing.jpg",
  "/team-photo/uni-bakwan.jpg",
  "/team-photo/yohanes.jpg",
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function loadTeamPhotoPool() {
  try {
    const res = await fetch("/api/team-photos");
    if (!res.ok) throw new Error("Failed");
    const data = await res.json();
    const list = (data.photos || []).filter((p) => !p.endsWith("/sausan.jpeg"));
    if (list.length >= 2) return list;
  } catch {
    // Fallback ke daftar lokal
  }
  return [...FALLBACK_ROTATION_PHOTOS];
}

export function createPhotoShuffler(pool) {
  const base = (pool || []).filter((p) => !p.endsWith("/sausan.jpeg"));
  let bag = [];

  function draw(exclude) {
    if (!base.length) return null;
    if (bag.length === 0) {
      bag = shuffleArray(base);
    }
    let idx = bag.findIndex((p) => p !== exclude);
    if (idx === -1) {
      bag = shuffleArray(base);
      idx = bag.findIndex((p) => p !== exclude);
      if (idx === -1) idx = 0;
    }
    const [picked] = bag.splice(idx, 1);
    return picked;
  }

  return { draw };
}

export function renderTeamSection(container, { showPhoto = true } = {}) {
  if (!container) return;
  container.replaceChildren();

  const supCol = document.createElement("div");
  supCol.className = "reveal is-visible";
  const supHead = document.createElement("h2");
  supHead.className = "label-caps team-heading";
  supHead.textContent = "Dibimbing oleh";
  const supList = document.createElement("div");
  supList.className = "supervisor-list";
  TEAM_DATA.supervisors.forEach((name) => {
    const item = document.createElement("div");
    item.className = "supervisor-name";
    item.textContent = name;
    supList.appendChild(item);
  });
  supCol.append(supHead, supList);

  const memCol = document.createElement("div");
  memCol.className = "reveal is-visible";
  const memHead = document.createElement("h2");
  memHead.className = "label-caps team-heading";
  memHead.textContent = `Disusun oleh ${TEAM_DATA.groupName}`;
  const memList = document.createElement("div");
  memList.className = "member-list";
  TEAM_DATA.members.forEach((m) => {
    const row = document.createElement("div");
    row.className = "member-row";

    const num = document.createElement("span");
    num.className = "member-num";
    num.textContent = m.num;

    const info = document.createElement("div");
    const nameEl = document.createElement("div");
    nameEl.className = "member-name";
    nameEl.textContent = m.name;
    const roleEl = document.createElement("div");
    roleEl.className = "member-role";
    roleEl.textContent = m.role;
    info.append(nameEl, roleEl);

    const nim = document.createElement("span");
    nim.className = "member-nim";
    nim.textContent = m.nim;

    if (showPhoto) {
      row.append(createMemberPhotoSlot(m), info, nim);
    } else {
      row.append(num, info, nim);
    }
    memList.appendChild(row);
  });
  memCol.append(memHead, memList);

  container.append(supCol, memCol);
}
