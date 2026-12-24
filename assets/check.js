export function interpolate(table, x) {
  if (!(x >= table[0][0] && x <= table.at(-1)[0])) return null;
  const i = Math.max(1, table.findIndex(([k]) => k >= x));
  const [[x0, y0], [x1, y1]] = [table[i - 1], table[i]];
  return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
}
const round = (n) => Math.round(n * 100) / 100;

export function evaluate(params, mode, input, langelier) {
  const v = { ...input };
  if (v.free != null && v.total != null) v.combined = round(v.total - v.free);
  if (params.active?.min[mode] != null && v.free != null && v.ph != null && v.temp != null) {
    const k = v.temp + 273.15;
    v.active = round(v.free / (1 + 10 ** (v.ph - (3000 / k - 10.0686 + 0.0253 * k))));
  }
  if (params.isl && v.ph != null) {
    const parts = ["temp", "hardness", "alk"].map((k) => (v[k] == null ? null : interpolate(langelier[k], v[k])));
    if (!parts.includes(null)) v.isl = round(v.ph + parts[0] + parts[1] + parts[2] - 12.1);
  }
  return Object.entries(params).flatMap(([key, p]) => {
    const min = p.min[mode], max = p.max[mode], value = v[key];
    if (value == null || (min == null && max == null)) return [];
    const state = min != null && value < min ? "low" : max != null && value > max ? "high" : "ok";
    return [{ key, value, min, max, state, close: (p.closeMin != null && value < p.closeMin) || (p.closeMax != null && value > p.closeMax) }];
  });
}

if (typeof document !== "undefined") {
  const form = document.querySelector("#check"), out = document.querySelector("#result");
  const { params, langelier, ui, lang } = JSON.parse(document.querySelector("#limits").textContent);
  const nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const label = (k) => (ui[k] ?? k).replace(/ \(.*/, "");
  const range = ({ min, max }) => (min == null ? `${ui.to} ${nf.format(max)}` : max == null ? `${ui.from} ${nf.format(min)}` : `${nf.format(min)} ${ui.and} ${nf.format(max)}`);
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  const update = () => {
    const input = {};
    for (const i of form.querySelectorAll("input")) {
      const n = Number(i.value.trim().replace(",", "."));
      if (i.value.trim() && Number.isFinite(n) && n >= 0) input[i.name] = n;
    }
    const rows = evaluate(params, Number(form.elements.mode.value), input, langelier);
    const ready = input.ph != null && rows.length;
    const bad = rows.some((r) => r.state !== "ok"), close = rows.some((r) => r.close);
    const list = document.createElement("ul");
    for (const r of rows) {
      const li = el("li", r.state === "ok" ? "ok" : "bad", "");
      li.append(el("span", "", label(r.key)), el("b", "", nf.format(r.value)), el("small", "", `${ui[r.state]} · ${ui.limit} ${range(r)}`));
      list.append(li);
    }
    out.replaceChildren(el("p", !ready ? "verdict" : bad ? "verdict bad" : "verdict ok", !ready ? ui.empty : close && ui.closing ? ui.closing : bad ? ui.someout : ui.allok), list);
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", (e) => e.preventDefault());
  form.hidden = false;
  update();
}
