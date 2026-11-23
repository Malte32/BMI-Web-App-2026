const tableBody = document.querySelector("#bmi-table-body");
const tableCard = document.querySelector("#table-card");
const message = document.querySelector("#message");
const display = (value) => value === undefined || value === null || value === '' ? '–' : value;
const decimal = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const categoryClass = {
  Untergewicht: 'cat--under',
  Normalgewicht: 'cat--normal',
  Übergewicht: 'cat--over',
  Adipositas: 'cat--obese',
};
function addCell(row, value, className = '') {
  const cell = document.createElement("td");
  cell.textContent = display(value);
  if (className) cell.className = className;
  row.appendChild(cell);
  return cell;
}
function addCategoryCell(row, category) {
  const cell = document.createElement("td");
  if (categoryClass[category]) {
    const label = document.createElement("span");
    label.className = `cat ${categoryClass[category]}`;
    label.textContent = category;
    cell.appendChild(label);
  } else {
    cell.textContent = display(category);
  }
  row.appendChild(cell);
}
async function render() {
  tableBody.replaceChildren();
  message.textContent = 'Daten werden geladen …';
  try {
    const entries = await BmiStorage.getEntries();
    message.textContent = entries.length
      ? `${entries.length} ${entries.length === 1 ? 'Eintrag' : 'Einträge'}`
      : 'Noch keine Einträge vorhanden';
    tableCard.hidden = !entries.length;
    entries.forEach((entry) => {
      const row = document.createElement('tr');
      const date = new Date(entry.createdAt);
      const bmi = Number(entry.bmi);
      addCell(row, entry.id, 'cell-id').title = display(entry.id);
      addCell(row, entry.name || entry.username);
      addCell(row, entry.heightCm ? `${entry.heightCm} cm` : '–', 'num muted');
      addCell(row, Number.isFinite(Number(entry.weightKg)) ? `${decimal.format(entry.weightKg)} kg` : `${entry.weightKg} kg`, 'num');
      addCell(row, entry.bmi != null && Number.isFinite(bmi) ? decimal.format(bmi) : '–', 'num');
      addCategoryCell(row, entry.category);
      addCell(row, Number.isNaN(date.getTime())
        ? '–'
        : date.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      'num muted');
      tableBody.appendChild(row);
    });
  } catch (error) {
    tableCard.hidden = true;
    message.textContent = `Laden fehlgeschlagen: ${error.message}`;
  }
}
window.addEventListener('storage', render);
render();
