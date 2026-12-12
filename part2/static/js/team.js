export const TEAM_DATA = {
  groupName: "Kelompok 6",
  institution: "Teknik Informatika · UIN Alauddin Makassar · 2026",
  supervisors: [
    "Nur Khofifah Sirajuddin, S.Kom.",
    "A. Eka Reski Wahyunengsi",
  ],
  members: [
    { num: "01", name: "Maharani", role: "Desain UI & Frontend", nim: "60200124038" },
    { num: "02", name: "Syukron", role: "Pipeline Data & Training Model", nim: "60200124045" },
    { num: "03", name: "Dirham", role: "Backend API, Inferensi & Optimasi", nim: "60200124012" },
  ],
};

export function renderTeamSection(container) {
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

    row.append(num, info, nim);
    memList.appendChild(row);
  });
  memCol.append(memHead, memList);

  container.append(supCol, memCol);
}
